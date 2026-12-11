// =============================================
// DESCONTO COM MOTIVO NO PPV / OS — servidor. Plano: docs/ppv-preco-motivo-plano.md
//
// ppv_descontos = o desconto do pedido (cortesias + valor + %), com motivo — fonte da verdade.
// pedidos.desconto_percentual é gravado a partir dele (o que já lia a coluna segue certo).
// ppv_itens_preco_ajuste = peça com o PREÇO trocado para baixo da tabela/custo, com motivo.
// Sem a migration (sql/ppv-descontos.sql) as leituras devolvem "nada" e o PPV segue como antes.
// =============================================

import { supabaseFetch } from "./supabase";
import { TBL_PEDIDOS } from "./constants";
import { buscarPPVPorId, registrarLog } from "./queries";
import { referenciasDePreco } from "./precos-server";
import {
  descontoDosItens, distribuirDesconto, exigenciasDoPreco, itensDistribuiveis, motivoValido, pecasAbaixo,
  percentualEquivalente, podeAbaixoCusto, resumoDesconto, valorDoDesconto,
  type Cortesia, type Distribuicao, type ItemDesconto, type PecaAbaixo, type PrecoReferencia, type RegistroDesconto,
} from "./desconto-regras";
import type { PPVDetalhes } from "./types";
import { registrarAuditLog } from "@/lib/server/audit-notify";

export const TBL_DESCONTOS = "ppv_descontos";
export const TBL_PRECO_AJUSTE = "ppv_itens_preco_ajuste";

export class ErroDesconto extends Error {
  constructor(msg: string, public status = 400, public extra: Record<string, unknown> = {}) { super(msg); }
}

export interface UsuarioDesconto { id?: string; nome: string; isAdmin: boolean; modulos: readonly string[] }

export interface AjustePreco { precoTabela: number | null; precoCobrado: number; custo: number | null; motivo: string; por?: string; em?: string }

const faltaTabela = (e: unknown) => /PGRST205|42P01|does not exist|Could not find the table/i.test(String((e as Error)?.message || e));

/** Registro do desconto do PPV. `tabela:false` = migration ainda não aplicada. */
export async function lerRegistroDesconto(id: string): Promise<{ reg: RegistroDesconto | null; tabela: boolean }> {
  try {
    const r = await supabaseFetch<Record<string, unknown>[]>(`${TBL_DESCONTOS}?id_ppv=eq.${encodeURIComponent(id)}&select=*`);
    const l = r?.[0];
    if (!l) return { reg: null, tabela: true };
    const cort = Array.isArray(l.cortesias) ? (l.cortesias as Cortesia[]) : [];
    return {
      tabela: true,
      reg: {
        cortesias: cort.map((c) => ({ codigo: String(c.codigo), quantidade: Number(c.quantidade) || 0 })),
        valor: Number(l.valor) || 0, percentual: Number(l.percentual) || 0,
        motivo: String(l.motivo || ""), por: String(l.por || ""), em: String(l.em || ""),
      },
    };
  } catch (e) {
    if (faltaTabela(e)) return { reg: null, tabela: false };
    throw e;
  }
}

export async function lerAjustesPreco(id: string): Promise<Record<string, AjustePreco>> {
  try {
    const r = await supabaseFetch<Record<string, unknown>[]>(`${TBL_PRECO_AJUSTE}?id_ppv=eq.${encodeURIComponent(id)}&select=*`);
    const out: Record<string, AjustePreco> = {};
    for (const l of r || []) out[String(l.cod_produto)] = {
      precoTabela: l.preco_tabela == null ? null : Number(l.preco_tabela), precoCobrado: Number(l.preco_cobrado) || 0,
      custo: l.custo == null ? null : Number(l.custo), motivo: String(l.motivo || ""), por: String(l.por || ""), em: String(l.em || ""),
    };
    return out;
  } catch (e) {
    if (faltaTabela(e)) return {};
    throw e;
  }
}

/** Peças do PPV com saldo (saídas − devoluções), por código. */
export function itensDoPPV(d: Pick<PPVDetalhes, "produtos" | "devolucoes">): (ItemDesconto & { empresa?: string })[] {
  const m = new Map<string, ItemDesconto & { empresa?: string }>();
  for (const p of d.produtos) {
    const x = m.get(p.codigo) || { codigo: p.codigo, descricao: p.descricao, quantidade: 0, preco: Number(p.preco) || 0, empresa: p.empresa };
    x.quantidade += Number(p.quantidade) || 0;
    m.set(p.codigo, x);
  }
  for (const v of d.devolucoes) { const x = m.get(v.codigo); if (x) x.quantidade -= Number(v.quantidade) || 0; }
  return Array.from(m.values()).map((x) => ({ ...x, quantidade: Math.round(x.quantidade * 1000) / 1000 })).filter((x) => x.quantidade > 0.0005);
}

/** Desconto de cada peça do PPV (registro com motivo ou, sem ele, o % antigo do pedido). */
export async function descontoDoPPV(d: PPVDetalhes): Promise<{ reg: RegistroDesconto | null; dist: Distribuicao; itens: ItemDesconto[] }> {
  const { reg } = await lerRegistroDesconto(d.id);
  const itens = itensDoPPV(d);
  return { reg, dist: descontoDosItens(itens, reg, d.desconto), itens };
}

function bloqueio(d: PPVDetalhes): string | null {
  if (/cancel/i.test(d.status || "")) return "Este pedido está cancelado.";
  if (d.faturadoOmieEm) return "Este pedido já foi faturado — o desconto não muda mais.";
  if (/remessa/i.test(d.tipoPedido || "")) return "Remessa não tem cobrança — não leva desconto.";
  return null;
}

/** Grava `pedidos.desconto_percentual` a partir do registro (chamado quando as peças mudam). */
export async function sincronizarPercentual(id: string, detalhes?: PPVDetalhes | null): Promise<void> {
  const { reg, tabela } = await lerRegistroDesconto(id);
  if (!tabela || !reg) return;
  const d = detalhes || (await buscarPPVPorId(id));
  if (!d || d.faturadoOmieEm) return;
  const itens = itensDoPPV(d);
  const v = valorDoDesconto(itens, reg);
  const perc = Math.min(99.99, percentualEquivalente(v.total, v.desconto));
  if (Math.abs((d.desconto || 0) - perc) < 1e-6) return;
  await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(id)}`, "PATCH", { desconto_percentual: perc });
}

export interface PreviaDesconto {
  itens: (ItemDesconto & { desconto: number; liquidoUn: number; precoCadastro: number | null; custo: number | null })[];
  total: number; desconto: number; cortesia: number; valor: number; percentual: number;
  abaixo: PecaAbaixo[]; erro?: string; podeAbaixoCusto: boolean;
}

/** Prévia: como o desconto fica em cada peça (também a resposta do GET). */
export async function previaDesconto(d: PPVDetalhes, reg: Pick<RegistroDesconto, "cortesias" | "valor" | "percentual">, user: UsuarioDesconto, refs?: Record<string, PrecoReferencia>): Promise<PreviaDesconto> {
  const itens = itensDoPPV(d);
  const v = valorDoDesconto(itens, reg);
  const dist = distribuirDesconto(itens, v.desconto);
  const r = refs || await referenciasDePreco(itens);
  const base = itensDistribuiveis(itens);
  return {
    itens: itens.map((i) => {
      const desconto = dist.porItem[i.codigo] || 0;
      return { ...i, desconto, liquidoUn: i.quantidade > 0 ? Math.round(((i.quantidade * i.preco - desconto) / i.quantidade) * 100) / 100 : 0, precoCadastro: r[i.codigo]?.precoCadastro ?? null, custo: r[i.codigo]?.custo ?? null };
    }),
    total: v.total, desconto: v.desconto, cortesia: v.cortesia, valor: v.valor, percentual: v.percentual,
    abaixo: dist.erro ? [] : pecasAbaixo(base, dist.porItem, r),
    erro: dist.erro, podeAbaixoCusto: podeAbaixoCusto(user.isAdmin, user.modulos),
  };
}

export async function salvarDesconto(a: { id: string; cortesias: Cortesia[]; valor: number; percentual: number; motivo: string; user: UsuarioDesconto }): Promise<PPVDetalhes | null> {
  const d = await buscarPPVPorId(a.id);
  if (!d) throw new ErroDesconto("Pedido não encontrado.", 404);
  const b = bloqueio(d);
  if (b) throw new ErroDesconto(b, 409);
  const { tabela, reg: anterior } = await lerRegistroDesconto(a.id);
  if (!tabela) throw new ErroDesconto("Falta aplicar a migration sql/ppv-descontos.sql no banco.", 503, { migracaoFaltando: true });

  const itens = itensDoPPV(d);
  const codigos = new Set(itens.map((i) => i.codigo));
  const cortesias = (a.cortesias || [])
    .map((c) => ({ codigo: String(c.codigo || "").trim(), quantidade: Math.max(0, Number(c.quantidade) || 0) }))
    .filter((c) => c.codigo && c.quantidade > 0 && codigos.has(c.codigo));
  const novo: RegistroDesconto = {
    cortesias, valor: Math.max(0, Number(a.valor) || 0), percentual: Math.min(99.99, Math.max(0, Number(a.percentual) || 0)),
    motivo: String(a.motivo || "").trim(),
  };
  const prev = await previaDesconto(d, novo, a.user);
  if (prev.desconto <= 0) return removerDesconto({ id: a.id, user: a.user });
  if (!motivoValido(novo.motivo)) throw new ErroDesconto("Diga o motivo do desconto.");
  if (prev.erro) throw new ErroDesconto(prev.erro);
  const custo = prev.abaixo.filter((x) => x.abaixoCusto);
  if (custo.length && !prev.podeAbaixoCusto) {
    throw new ErroDesconto(`O desconto deixa ${custo.length} peça(s) abaixo do custo (${custo.map((x) => x.codigo).join(", ")}). Só quem tem a permissão "Vender peça abaixo do custo" pode salvar.`, 403, { abaixoCusto: custo });
  }

  const linha = { id_ppv: a.id, cortesias: novo.cortesias, valor: novo.valor, percentual: novo.percentual, motivo: novo.motivo, por: a.user.nome, em: new Date().toISOString() };
  await supabaseFetch(`${TBL_DESCONTOS}?on_conflict=id_ppv`, "POST", [linha], { Prefer: "resolution=merge-duplicates,return=minimal" });
  await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(a.id)}`, "PATCH", { desconto_percentual: Math.min(99.99, percentualEquivalente(prev.total, prev.desconto)) });

  const texto = resumoDesconto(itens, novo);
  await registrarLog(a.id, texto + (custo.length ? ` · ${custo.length} peça(s) abaixo do custo` : ""), a.user.nome);
  await registrarAuditLog({
    userId: a.user.id, userName: a.user.nome, sistema: "ppv", acao: "desconto",
    entidade: "pedido", entidadeId: a.id, entidadeLabel: `PPV ${a.id}`,
    detalhes: { anterior, novo, desconto: prev.desconto, total: prev.total, porItem: Object.fromEntries(prev.itens.map((i) => [i.codigo, i.desconto])), abaixoTabela: prev.abaixo.filter((x) => x.abaixoTabela).map((x) => x.codigo), abaixoCusto: custo.map((x) => x.codigo) },
  });
  const { recalcularOSDoPPV } = await import("@/lib/pos/valor-total");
  await recalcularOSDoPPV(a.id).catch(() => {});
  return buscarPPVPorId(a.id);
}

export async function removerDesconto(a: { id: string; user: UsuarioDesconto }): Promise<PPVDetalhes | null> {
  const d = await buscarPPVPorId(a.id);
  if (!d) throw new ErroDesconto("Pedido não encontrado.", 404);
  const b = bloqueio(d);
  if (b) throw new ErroDesconto(b, 409);
  const { tabela, reg } = await lerRegistroDesconto(a.id);
  if (tabela) await supabaseFetch(`${TBL_DESCONTOS}?id_ppv=eq.${encodeURIComponent(a.id)}`, "DELETE");
  if ((d.desconto || 0) > 0 || reg) {
    await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(a.id)}`, "PATCH", { desconto_percentual: 0 });
    await registrarLog(a.id, "Desconto do pedido removido", a.user.nome);
    await registrarAuditLog({ userId: a.user.id, userName: a.user.nome, sistema: "ppv", acao: "desconto_removido", entidade: "pedido", entidadeId: a.id, entidadeLabel: `PPV ${a.id}`, detalhes: { anterior: reg, percentualAnterior: d.desconto || 0 } });
    const { recalcularOSDoPPV } = await import("@/lib/pos/valor-total");
    await recalcularOSDoPPV(a.id).catch(() => {});
  }
  return buscarPPVPorId(a.id);
}

/**
 * Troca de preço de uma peça: abaixo da tabela pede motivo; abaixo do custo pede também a
 * permissão. Grava/apaga o ajuste. Devolve o texto extra do log ("— motivo: …").
 */
export async function conferirTrocaDePreco(a: { id: string; codigo: string; preco: number; motivo?: string; user: UsuarioDesconto | null; empresa?: string }): Promise<{ textoLog: string }> {
  const refs = await referenciasDePreco([{ codigo: a.codigo, empresa: a.empresa }]);
  const ref = refs[a.codigo] || { precoCadastro: null, custo: null };
  const e = exigenciasDoPreco(a.preco, ref);
  const motivo = String(a.motivo || "").trim();
  if (!e.precisaMotivo) {
    await supabaseFetch(`${TBL_PRECO_AJUSTE}?id_ppv=eq.${encodeURIComponent(a.id)}&cod_produto=eq.${encodeURIComponent(a.codigo)}`, "DELETE").catch(() => {});
    return { textoLog: "" };
  }
  // chamada de sistema (Tratorilson, catálogo) não tem pessoa: não trava, mas não fica sem rastro
  if (!a.user) return { textoLog: " (pelo sistema, abaixo da tabela)" };
  if (!motivoValido(motivo)) {
    throw new ErroDesconto(`O preço fica abaixo da ${e.abaixoCusto ? "tabela e do custo" : "tabela"} — diga o motivo.`, 400, { precisaMotivo: true, precoCadastro: ref.precoCadastro, custo: ref.custo, abaixoCusto: e.abaixoCusto });
  }
  if (e.abaixoCusto && !podeAbaixoCusto(a.user.isAdmin, a.user.modulos)) {
    throw new ErroDesconto("O preço fica abaixo do custo. Só quem tem a permissão \"Vender peça abaixo do custo\" pode salvar.", 403, { abaixoCusto: true, custo: ref.custo });
  }
  try {
    await supabaseFetch(`${TBL_PRECO_AJUSTE}?on_conflict=id_ppv,cod_produto`, "POST", [{
      id_ppv: a.id, cod_produto: a.codigo, preco_tabela: ref.precoCadastro, preco_cobrado: a.preco, custo: ref.custo, motivo, por: a.user.nome, em: new Date().toISOString(),
    }], { Prefer: "resolution=merge-duplicates,return=minimal" });
  } catch (err) {
    if (!faltaTabela(err)) throw err; // sem a migration o motivo fica só no log
  }
  await registrarAuditLog({
    userId: a.user.id, userName: a.user.nome, sistema: "ppv", acao: "preco_abaixo_tabela",
    entidade: "pedido", entidadeId: a.id, entidadeLabel: `PPV ${a.id}`,
    detalhes: { codigo: a.codigo, preco: a.preco, precoCadastro: ref.precoCadastro, custo: ref.custo, abaixoCusto: e.abaixoCusto, motivo },
  });
  return { textoLog: ` (tabela ${ref.precoCadastro ?? "—"}${e.abaixoCusto ? `, abaixo do custo ${ref.custo}` : ""}) — motivo: ${motivo}` };
}

export interface PendenciaPreco extends PecaAbaixo { porDesconto: boolean }

/**
 * Peças que sairiam na nota abaixo da tabela/custo SEM motivo registrado (preço trocado antes
 * desta regra, entrada por fora, ou o desconto antigo em % sem motivo). Faturar exige o motivo.
 */
export async function pendenciasDePreco(d: PPVDetalhes): Promise<PendenciaPreco[]> {
  const [{ reg, dist, itens }, ajustes] = await Promise.all([descontoDoPPV(d), lerAjustesPreco(d.id)]);
  const base = itensDistribuiveis(itens);
  if (!base.length) return [];
  const refs = await referenciasDePreco(itensDoPPV(d));
  const out: PendenciaPreco[] = [];
  for (const it of base) {
    const ref = refs[it.codigo] || { precoCadastro: null, custo: null };
    const desc = dist.porItem[it.codigo] || 0;
    const liquidoUn = Math.round(((it.quantidade * it.preco - desc) / it.quantidade) * 100) / 100;
    const brutoPend = exigenciasDoPreco(it.preco, ref).precisaMotivo && !ajustes[it.codigo];
    const eLiq = exigenciasDoPreco(liquidoUn, ref);
    const descPend = !reg && desc > 0 && eLiq.precisaMotivo;
    if (!brutoPend && !descPend) continue;
    out.push({ codigo: it.codigo, descricao: it.descricao, quantidade: it.quantidade, preco: it.preco, liquidoUn, precoCadastro: ref.precoCadastro, custo: ref.custo, abaixoTabela: eLiq.abaixoTabela, abaixoCusto: eLiq.abaixoCusto, porDesconto: descPend && !brutoPend });
  }
  return out;
}

/** Grava o motivo dado na hora de faturar para as pendências (preço trocado e/ou desconto antigo). */
export async function registrarMotivoDasPendencias(d: PPVDetalhes, pend: PendenciaPreco[], motivo: string, user: UsuarioDesconto): Promise<void> {
  if (!pend.length) return;
  if (!motivoValido(motivo)) throw new ErroDesconto("Diga o motivo das peças abaixo da tabela.", 400, { precosPendentes: pend });
  const custo = pend.filter((p) => p.abaixoCusto);
  if (custo.length && !podeAbaixoCusto(user.isAdmin, user.modulos)) {
    throw new ErroDesconto(`${custo.length} peça(s) saem abaixo do custo. Só quem tem a permissão "Vender peça abaixo do custo" pode faturar assim.`, 403, { precosPendentes: pend });
  }
  const ajustes = await lerAjustesPreco(d.id);
  const brutas = pend.filter((p) => !p.porDesconto && !ajustes[p.codigo]);
  if (brutas.length) {
    try {
      await supabaseFetch(`${TBL_PRECO_AJUSTE}?on_conflict=id_ppv,cod_produto`, "POST", brutas.map((p) => ({
        id_ppv: d.id, cod_produto: p.codigo, preco_tabela: p.precoCadastro, preco_cobrado: p.preco, custo: p.custo, motivo: motivo.trim(), por: user.nome, em: new Date().toISOString(),
      })), { Prefer: "resolution=merge-duplicates,return=minimal" });
    } catch (e) { if (!faltaTabela(e)) throw e; }
  }
  const { reg, tabela } = await lerRegistroDesconto(d.id);
  if (tabela && !reg && (d.desconto || 0) > 0) {
    await supabaseFetch(`${TBL_DESCONTOS}?on_conflict=id_ppv`, "POST", [{
      id_ppv: d.id, cortesias: [], valor: 0, percentual: Math.min(99.99, d.desconto), motivo: motivo.trim(), por: user.nome, em: new Date().toISOString(),
    }], { Prefer: "resolution=merge-duplicates,return=minimal" });
  }
  await registrarLog(d.id, `Motivo das ${pend.length} peça(s) abaixo da tabela (dado ao faturar): ${motivo.trim()}`, user.nome);
  await registrarAuditLog({
    userId: user.id, userName: user.nome, sistema: "ppv", acao: "preco_abaixo_tabela_faturar",
    entidade: "pedido", entidadeId: d.id, entidadeLabel: `PPV ${d.id}`,
    detalhes: { motivo: motivo.trim(), pecas: pend },
  });
}
