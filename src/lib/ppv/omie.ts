// =============================================
// INTEGRAÇÃO OMIE — PEDIDO DE VENDA (PPV)
// Suporte a múltiplas contas Omie por empresa
// =============================================

import { refOSNoPedido, ehCastro } from "@/lib/pos/pedido-cliente";
import { impostoCst60, cfopPadrao, semCfop } from "./cst60";
import { fiscalItemGarantia, divergenciasItemGarantia, freteCerto, FRETE_GARANTIA, type ItemRemessaLido } from "./remessa-garantia";
import { FRETE_PADRAO_REMESSA } from "./remessa-omie";
import { supabaseFetch } from "./supabase";
import { diasDoNumParcelas } from "@/lib/ppv/parcelas-condicao";
import { resolverContaCorrente, resolverDepartamentos, type ContaDestino, type DeptoDestino } from "./conta-corrente";
import { TBL_PEDIDOS, TBL_ITENS, TBL_CLIENTES, TBL_LOGS, TBL_PRODUTOS, TBL_OS } from "./constants";
import { portalBase } from "@/lib/portal-url";
import { buscarPPVPorId, registrarLog } from "./queries";
import { contaOmie } from "@/lib/omie/contas";
import { aplicarUnidadesDoPPV } from "@/lib/pecas/ppv-vinculo";
import { statusOmieErro, descricaoOmie } from "./omie-status";

import { omie, comRobosPausados } from "@/lib/omie/porta";

/** pedido de peças faturado: o Centro do Pós-Vendas atualiza na hora (José, 21/10/2026) */
function avisarPosVendas(idPPV: string) { import("@/lib/mecanicos/ao-vivo-server").then((m) => m.atualizarPosVendasDepois(`pedido ${idPPV} faturado`)).catch(() => {}); }

// A OS vinculada é interna? (usado pra mandar o PPV como Remessa automaticamente)
/** Nº da OS no OMIE (sem zeros à esquerda) — vai no "Nº do pedido do cliente" do pedido (José, 13/10/2026). */
async function numeroOSOmieDe(osId: string): Promise<string> {
  if (!osId) return "";
  try {
    const res = await supabaseFetch<Record<string, unknown>[]>(`${TBL_OS}?Id_Ordem=eq.${encodeURIComponent(osId)}&select=Ordem_Omie&limit=1`);
    return String(res?.[0]?.Ordem_Omie || "").trim().replace(/^0+(?=\d)/, "");
  } catch { return ""; }
}

/** OS de garantia: Tipo_Servico "Garantia" OU garantia vinculada (mesma regra do faturamento da OS). */
async function osEhGarantia(osId: string): Promise<boolean> {
  if (!osId) return false;
  try {
    const os = await supabaseFetch<Record<string, unknown>[]>(`${TBL_OS}?Id_Ordem=eq.${encodeURIComponent(osId)}&select=Tipo_Servico&limit=1`);
    if (String(os?.[0]?.Tipo_Servico || "").toLowerCase().trim() === "garantia") return true;
    const g = await supabaseFetch<Record<string, unknown>[]>(`garantias?id_ordem=eq.${encodeURIComponent(osId)}&select=id&limit=1`);
    return !!g?.length;
  } catch { return false; }
}

/** UF do cliente no Omie (decide 5.949 × 6.949). "" = não deu para ler (vale SP). */
async function ufDoClienteOmie(nCodCli: number, acc: OmieAccount): Promise<string> {
  if (!nCodCli) return "";
  try {
    const c = await omieCall<{ estado?: string }>("/geral/clientes/", "ConsultarCliente", { codigo_cliente_omie: nCodCli }, acc.key, acc.secret);
    return String(c?.estado || "").trim().toUpperCase();
  } catch { return ""; }
}

/** OS interna (José, 15/10/2026): a remessa das peças espelha a OS — contrato, projeto e previsão. */
async function dadosDaOSParaRemessa(osId: string, acc: OmieAccount): Promise<{ contrato: string; nCodProj: number; previsao: string } | null> {
  if (!osId) return null;
  try {
    const res = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_OS}?Id_Ordem=eq.${encodeURIComponent(osId)}&select=Omie_Espelho,Projeto,Previsao_Faturamento,Servico_Interno&limit=1`
    );
    const os = res?.[0];
    if (!os) return null;
    const esp = (os.Omie_Espelho && typeof os.Omie_Espelho === "object" ? os.Omie_Espelho : {}) as { info?: { contrato?: string } };
    const contrato = String(esp.info?.contrato || (os.Servico_Interno ? "Interno" : "")).trim();
    // projeto: cada empresa tem os seus códigos — acha pelo nome na conta da remessa (cria se não existir)
    const nCodProj = os.Projeto ? await projetoNaConta(String(os.Projeto), acc).catch(() => 0) : 0;
    return { contrato, nCodProj, previsao: String(os.Previsao_Faturamento || "").slice(0, 10) };
  } catch { return null; }
}

/** Projeto pelo NOME na conta (Nova ou Castro); cria na conta se não existir. 0 = sem projeto. */
const cacheProjConta = new Map<string, number>();
export async function projetoNaConta(nome: string, acc: OmieAccount, criar = true): Promise<number> {
  const alvo = String(nome || "").trim();
  if (!alvo) return 0;
  const chave = `${acc.name}|${alvo.toUpperCase()}`;
  if (cacheProjConta.has(chave)) return cacheProjConta.get(chave)!;
  const norm = (x: unknown) => String(x || "").trim().toUpperCase().replace(/\s+/g, " ");
  try {
    const r = await omieCall<{ cadastro?: Array<{ codigo: number; nome: string; inativo?: string }> }>(
      "/geral/projetos/", "ListarProjetos", { pagina: 1, registros_por_pagina: 50, apenas_importado_api: "N", nome_projeto: alvo }, acc.key, acc.secret);
    const lista = (r.cadastro || []).filter((p) => p.inativo !== "S");
    const achado = lista.find((p) => norm(p.nome) === norm(alvo));
    if (achado) { cacheProjConta.set(chave, achado.codigo); return achado.codigo; }
  } catch { /* "não encontrado" cai aqui */ }
  if (!criar) return 0;
  try {
    const r = await omieCall<{ codigo?: number }>("/geral/projetos/", "IncluirProjeto",
      { codInt: `PRT${Date.now().toString(36)}`.slice(0, 20), nome: alvo.slice(0, 70), inativo: "N" }, acc.key, acc.secret);
    const cod = Number(r.codigo || 0);
    if (cod) { cacheProjConta.set(chave, cod); console.log(`[Omie] projeto "${alvo}" criado na ${acc.name} (${cod})`); }
    return cod;
  } catch (e) { console.warn(`[Omie] não criei o projeto "${alvo}" na ${acc.name}: ${(e as Error).message}`); return 0; }
}

/**
 * Remessa de OS interna espelhando a OS (José, 15/10/2026): contrato, projeto, previsão e
 * "Nº do pedido do cliente". Confere no Omie e corrige o que estiver diferente (enquanto a
 * remessa não foi faturada). Devolve o que mudou ou o motivo de não mexer.
 */
export async function alinharRemessaDaOS(idPPV: string): Promise<{ mudou: string[]; aviso?: string }> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab || String(cab.Tipo_Pedido || "") !== "Remessa") return { mudou: [] };
  const st = await statusRemessaPPV(idPPV, (cab.omie_empresa as string) || null);
  if (!st) return { mudou: [], aviso: `${idPPV}: remessa não achada no Omie.` };
  if (st.st.faturada === "S" || st.st.cancelada === "S") return { mudou: [] };
  const acc = st.acc;
  const detalhes = await buscarPPVPorId(idPPV);
  const osId = String(detalhes?.osId || cab.Id_Os || "");
  const daOS = await dadosDaOSParaRemessa(osId, acc);
  if (!daOS) return { mudou: [] };
  const numOS = osId ? (await numeroOSOmieDe(osId)) || "" : "";
  const rc = await omieCall<{ cabec?: { nCodRem?: number; nCodCli?: number; dPrevisao?: string }; infAdic?: { cNumCtr?: string; nCodProj?: number; cPedido?: string }; frete?: { cTpFrete?: string } & Record<string, unknown>; produtos?: Array<ItemRemessaLido & { cCodItInt?: string }> }>(
    "/produtos/remessa/", "ConsultarRemessa", { cCodIntRem: `RM-${idPPV}` }, acc.key, acc.secret);
  const nCodRem = Number(rc.cabec?.nCodRem || 0);
  if (!nCodRem) return { mudou: [], aviso: `${idPPV}: não li a remessa no Omie.` };
  const esperado = {
    cNumCtr: daOS.contrato.slice(0, 20),
    nCodProj: daOS.nCodProj,
    cPedido: numOS ? refOSNoPedido(numOS, acc.name) : "",
    dPrevisao: daOS.previsao ? isoParaBR(daOS.previsao) : "",
  };
  const mudou: string[] = [];
  const infAdic: Record<string, unknown> = {};
  // o Omie exige o cliente na alteração (Client-202 sem ele)
  const cabec: Record<string, unknown> = { nCodRem, nCodCli: Number(rc.cabec?.nCodCli || 0) };
  if (esperado.cNumCtr && String(rc.infAdic?.cNumCtr || "") !== esperado.cNumCtr) { infAdic.cNumCtr = esperado.cNumCtr; mudou.push(`contrato "${esperado.cNumCtr}"`); }
  if (esperado.nCodProj && Number(rc.infAdic?.nCodProj || 0) !== esperado.nCodProj) { infAdic.nCodProj = esperado.nCodProj; mudou.push("projeto"); }
  if (esperado.cPedido && String(rc.infAdic?.cPedido || "") !== esperado.cPedido) { infAdic.cPedido = esperado.cPedido; mudou.push(`nº do pedido do cliente "${esperado.cPedido}"`); }
  if (esperado.dPrevisao && String(rc.cabec?.dPrevisao || "") !== esperado.dPrevisao) { cabec.dPrevisao = esperado.dPrevisao; mudou.push(`previsão ${esperado.dPrevisao}`); }
  // garantia: CFOP 5.949/6.949, CST 60 sem benefício fiscal e frete por conta do remetente
  let frete: Record<string, unknown> | null = null;
  let produtos: Record<string, unknown>[] | null = null;
  if (await osEhGarantia(osId)) {
    const uf = await ufDoClienteOmie(Number(rc.cabec?.nCodCli || 0), acc);
    const cfopEsc = detalhes?.remessaOmie?.cfop || "";
    // manda o frete INTEIRO (peso/volumes que já estão lá) e troca só o tipo
    if (!freteCerto(rc.frete?.cTpFrete)) { frete = { ...(rc.frete || {}), cTpFrete: FRETE_GARANTIA }; mudou.push("frete por conta do remetente"); }
    const itens = rc.produtos || [];
    if (itens.some((i) => divergenciasItemGarantia(i, uf, cfopEsc).length)) {
      const f = fiscalItemGarantia(uf, cfopEsc);
      // manda TODOS os itens (com o nCodIt) para nenhum sumir na alteração
      produtos = itens.map((i) => ({
        nCodIt: i.nCodIt, ...(i.cCodItInt ? { cCodItInt: i.cCodItInt } : {}), nCodProd: i.nCodProd, nQtde: i.nQtde, nValUnit: i.nValUnit,
        cCFOP: f.cCFOP, ICMS: { ...(i.ICMS || {}), ...f.ICMS }, infAdicItem: { ...(i.infAdicItem || {}), ...f.infAdicItem },
      }));
      mudou.push(`peças de garantia em CFOP ${f.cCFOP} / CST 60`);
    }
  }
  if (!mudou.length) return { mudou };
  try {
    await omieCall("/produtos/remessa/", "AlterarRemessa", { cabec, ...(Object.keys(infAdic).length ? { infAdic } : {}), ...(frete ? { frete } : {}), ...(produtos ? { produtos } : {}) }, acc.key, acc.secret);
  } catch (e) { return { mudou: [], aviso: `${idPPV}: o Omie não aceitou ajustar a remessa (${(e as Error).message}).` }; }
  await registrarLog(idPPV, `Remessa ajustada igual à OS: ${mudou.join(", ")}.`).catch(() => {});
  return { mudou };
}

/**
 * FATURA a remessa no Omie (emite a NF-e de remessa) — José, 15/10/2026: as peças da OS
 * interna saem junto com o recibo, pelo portal. /produtos/remessafat/: ConferirRemessa
 * (valida) → ConcluirRemessa (uma chamada, sem repetir) → espera a NF-e no StatusRemessa.
 */
async function faturarRemessaPPVSemPausa(idPPV: string, usuario = "Portal"): Promise<{ ok: boolean; nf?: string | null; erro?: string; jaFaturada?: boolean }> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { ok: false, erro: "PPV não encontrado." };
  if (String(cab.Tipo_Pedido || "") !== "Remessa") return { ok: false, erro: "Este PPV não é remessa." };
  const st0 = await statusRemessaPPV(idPPV, (cab.omie_empresa as string) || null);
  if (!st0) return { ok: false, erro: "Remessa não encontrada no Omie." };
  const sem0 = (x: unknown) => String(x || "").replace(/^0+(?=\d)/, "");
  const nfDe = (st: typeof st0.st) => { const l = st.ListaNfe || []; const n = l[l.length - 1]; return n?.cNumNFe ? sem0(n.cNumNFe) : null; };
  if (st0.st.cancelada === "S") return { ok: false, erro: "A remessa está cancelada no Omie." };
  const marcar = async (nf: string | null) => {
    await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", {
      faturado_omie_em: new Date().toISOString(), status: "Concluída", ...(nf ? { nf_numero: nf } : {}),
    }).catch(() => {});
    avisarPosVendas(idPPV);
  };
  if (st0.st.faturada === "S") { const nf = nfDe(st0.st); if (!cab.faturado_omie_em) await marcar(nf); return { ok: true, nf, jaFaturada: true }; }
  const acc = st0.acc;
  // dado fiscal faltando: avisa com o nome do produto antes de pedir a nota ao Omie
  // contrato/projeto/previsão iguais à OS (e, na garantia, CFOP/CST/frete) ANTES de conferir
  await alinharRemessaDaOS(idPPV).catch(() => null);
  const pend = await pendenciasFiscaisRemessa(idPPV).catch(() => [] as string[]);
  if (pend.length) return { ok: false, erro: pend.join(" ") };
  const rc = await omieCall<{ cabec?: { nCodRem?: number } }>("/produtos/remessa/", "ConsultarRemessa", { cCodIntRem: `RM-${idPPV}` }, acc.key, acc.secret);
  const nCodRem = Number(rc.cabec?.nCodRem || 0);
  if (!nCodRem) return { ok: false, erro: "Não li a remessa no Omie." };
  try { await omieCall("/produtos/remessafat/", "ConferirRemessa", { nCodRem }, acc.key, acc.secret); }
  catch (e) { return { ok: false, erro: `O Omie não validou a remessa: ${(e as Error).message}` }; }
  try {
    const r = await omieCall<{ cCodStatus?: string; cDescStatus?: string }>("/produtos/remessafat/", "ConcluirRemessa", { nCodRem }, acc.key, acc.secret);
    if (r?.cCodStatus && r.cCodStatus !== "0") return { ok: false, erro: `O Omie não faturou a remessa: ${r.cDescStatus || r.cCodStatus}` };
  } catch (e) {
    // Resposta perdida / erro ambíguo: a NF-e pode ter saído mesmo assim. Olha a situação
    // de novo antes de dizer "não faturou" (senão a tela mentia e a OS via a remessa como falha).
    let faturou = false;
    for (let i = 0; i < 3 && !faturou; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const st = await statusRemessaPPV(idPPV, acc.name).catch(() => null);
      faturou = st?.st.faturada === "S";
    }
    if (!faturou) return { ok: false, erro: `O Omie não faturou a remessa: ${(e as Error).message}` };
    await registrarLog(idPPV, `ConcluirRemessa voltou com erro (${(e as Error).message}), mas a remessa consta faturada no Omie.`).catch(() => {});
  }
  // a NF-e leva alguns segundos para aparecer
  let nf: string | null = null;
  for (let i = 0; i < 6 && !nf; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    const st = await statusRemessaPPV(idPPV, acc.name).catch(() => null);
    if (st) nf = nfDe(st.st);
  }
  await marcar(nf);
  await registrarLog(idPPV, `Remessa faturada pelo portal${nf ? ` — NF-e de remessa ${nf}` : " (NF-e ainda sendo gerada)"} (${usuario}).`).catch(() => {});
  return { ok: true, nf };
}

/**
 * Confere, SÓ LENDO a remessa no Omie, o que faria a NF-e de remessa ser recusada —
 * para avisar ANTES de faturar a OS com recibo (caso OS-0821, 19/10/2026: o recibo saiu e
 * a remessa travou em "falta preencher a Situação Tribut. do ICMS do produto PRO 10p").
 * Devolve a lista de problemas (vazia = pode faturar). Remessa já faturada/cancelada ou
 * que não deu para ler não gera aviso aqui (o faturamento trata).
 */
export async function pendenciasFiscaisRemessa(idPPV: string): Promise<string[]> {
  const cab = await lerCabecalhoPPV(idPPV).catch(() => null);
  if (!cab || String(cab.Tipo_Pedido || "") !== "Remessa") return [];
  const st = await statusRemessaPPV(idPPV, (cab.omie_empresa as string) || null).catch(() => null);
  if (!st || st.st.faturada === "S" || st.st.cancelada === "S") return [];
  type ItemRem = ItemRemessaLido & { cNCM?: string; ICMS_SN?: { cSitTribSN?: string } };
  let itens: ItemRem[] = [];
  let nCodCli = 0, tpFrete: unknown = "";
  try {
    const rc = await omieCall<{ produtos?: ItemRem[]; cabec?: { nCodCli?: number }; frete?: { cTpFrete?: string } }>("/produtos/remessa/", "ConsultarRemessa", { cCodIntRem: `RM-${idPPV}` }, st.acc.key, st.acc.secret);
    itens = rc.produtos || [];
    nCodCli = Number(rc.cabec?.nCodCli || 0); tpFrete = rc.frete?.cTpFrete;
  } catch { return []; }
  const osIdRem = String(cab.Id_Os || "");
  const garantia = await osEhGarantia(osIdRem);
  const ufCli = garantia ? await ufDoClienteOmie(nCodCli, st.acc) : "";
  const cfopEscRem = garantia ? ((await buscarPPVPorId(idPPV).catch(() => null))?.remessaOmie?.cfop || "") : "";
  const conta = /castro/i.test(st.acc.name) ? "castro" : "nova";
  const empresa = /castro/i.test(st.acc.name) ? "Castro" : "Nova";
  const nomes = new Map<number, string>();
  const ids = [...new Set(itens.map((i) => Number(i.nCodProd || 0)).filter(Boolean))];
  if (ids.length) {
    const rows = await supabaseFetch<Array<{ codigo_produto: number; codigo?: string; descricao?: string }>>(
      `produtos?conta_omie=eq.${conta}&codigo_produto=in.(${ids.join(",")})&select=codigo_produto,codigo,descricao`,
    ).catch(() => null);
    for (const r of rows || []) nomes.set(Number(r.codigo_produto), `${r.codigo || r.codigo_produto}${r.descricao ? ` — ${String(r.descricao).slice(0, 50)}` : ""}`);
  }
  const problemas: string[] = [];
  for (const i of itens) {
    const nome = nomes.get(Number(i.nCodProd || 0)) || `produto ${i.nCodProd}`;
    const falta: string[] = [];
    if (!String(i.ICMS?.cSitTrib || "").trim() && !String(i.ICMS_SN?.cSitTribSN || "").trim()) falta.push("a Situação Tributária do ICMS");
    if (!String(i.cNCM || "").trim()) falta.push("o NCM");
    if (!String(i.cCFOP || "").trim()) falta.push("o CFOP");
    if (falta.length) problemas.push(`Remessa ${sem0Rem(st.st.cNumeroRemessa) || idPPV} (${empresa}), "${nome}": falta ${falta.join(", ")} no cadastro do produto no Omie.`);
    else if (garantia) {
      const d = divergenciasItemGarantia(i, ufCli, cfopEscRem);
      if (d.length) problemas.push(`Remessa de garantia ${sem0Rem(st.st.cNumeroRemessa) || idPPV} (${empresa}), "${nome}": ${d.join(", ")} — o Omie não aceitou o ajuste automático; corrija o item na remessa do Omie.`);
    }
  }
  if (garantia && itens.length && !freteCerto(tpFrete)) problemas.push(`Remessa de garantia ${sem0Rem(st.st.cNumeroRemessa) || idPPV}: o frete deveria ser "Transporte próprio por conta do remetente".`);
  return problemas;
}
const sem0Rem = (x: unknown) => String(x || "").replace(/^0+(?=\d)/, "");

/** Remessa no Omie: situação + NF-e (StatusRemessa pelo código de integração RM-<PPV>). */
export async function statusRemessaPPV(idPPV: string, empresa: string | null): Promise<{ acc: OmieAccount; st: { faturada?: string; cancelada?: string; cNumeroRemessa?: string; ListaNfe?: Array<{ cNumNFe?: string; cChaveNFe?: string; cDanfe?: string; dtEmissao?: string; cStatusNFe?: string }> } } | null> {
  const contas = empresa ? [getAccount(empresa)].filter(Boolean) as OmieAccount[] : [];
  for (const nome of ["Nova Tratores", "Castro Peças"]) { const a = getAccount(nome); if (a && !contas.some((c) => c.name === a.name)) contas.push(a); }
  for (const acc of contas) {
    try {
      const st = await omieCall<Record<string, unknown>>("/produtos/remessa/", "StatusRemessa", { cCodIntRem: `RM-${idPPV}` }, acc.key, acc.secret);
      if (st && (st.nCodRem || st.cNumeroRemessa)) return { acc, st: st as never };
    } catch { /* tenta a outra conta */ }
  }
  return null;
}

async function osEhInterna(osId: string): Promise<boolean> {
  if (!osId) return false;
  try {
    const res = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_OS}?Id_Ordem=eq.${encodeURIComponent(osId)}&select=Servico_Interno&limit=1`
    );
    return !!(res && res.length > 0 && res[0].Servico_Interno);
  } catch { return false; }
}


// --- Contas Omie ---
interface OmieAccount {
  name: string;
  key: string;
  secret: string;
  codCC?: number; // codigo_conta_corrente (específico por conta)
  cenarioRemessa?: number; // codigo_cenario_impostos da operação de Remessa (não fatura)
}

const OMIE_ACCOUNTS: OmieAccount[] = [
  // cenarioRemessa: preencher com o código do Cenário Fiscal de "Remessa" de cada conta no Omie
  { name: "Nova Tratores", ...contaOmie("Nova Tratores"), codCC: 1969919780 },
  { name: "Castro Peças", ...contaOmie("Castro Peças"), codCC: 5335855842 },
];

// Base do portal, pra montar os links de acesso na observação do pedido no Omie.
const PORTAL_BASE = portalBase();

// Links de acesso (POS da OS vinculada, este PPV e as requisições da OS).
async function montarLinksPPV(idPPV: string, osId: string): Promise<string> {
  const links: string[] = [`PPV ${idPPV}: ${PORTAL_BASE}/ppv?id=${encodeURIComponent(idPPV)}`];
  if (osId) {
    links.push(`OS ${osId}: ${PORTAL_BASE}/pos?id=${encodeURIComponent(osId)}`);
    try {
      const reqs = await supabaseFetch<{ id: string | number; status?: string }[]>(
        `Requisicao?ordem_servico=eq.${encodeURIComponent(osId)}&select=id,status`
      );
      for (const r of reqs || []) {
        if (/lixeira|cancel/i.test(String(r.status || ""))) continue;
        links.push(`Requisição ${r.id}: ${PORTAL_BASE}/requisicoes?req=${encodeURIComponent(String(r.id))}`);
      }
    } catch { /* segue sem os links de requisição */ }
  }
  return "Acesso no portal:\n" + links.join("\n");
}

// --- Constantes Omie ---
const OMIE_COD_CATEG_VENDA = "1.01.03";
// CFOP dos itens de REMESSA (Remessa em Bonificação, Doação ou Brinde).
const OMIE_CFOP_REMESSA = "5.910";
// Faturar no Omie é um caminho de DUAS etapas (o Omie recusa pular direto p/ a
// final): primeiro move pra "50" (Faturar), depois pra "60" (Faturado) — e é ao
// ENTRAR na 60 que o faturador roda e EMITE a NF-e (confirmado: arrastar p/
// "Faturado" no Omie gera a nota; pular 10→60 direto é rejeitado e volta p/ 10).
const OMIE_ETAPA_FATURAR = "50";   // intermediária "Faturar"
const OMIE_ETAPA_FATURADO = "60";  // final "Faturado" (dispara a emissão)

// --- Client genérico Omie (aceita credenciais) ---
// Passa pela PORTA ÚNICA da Omie (src/lib/omie/porta.ts): fila com prioridade, freio,
// disjuntor de bloqueio, espera no HTTP 429/consumo redundante. Em gravação
// (IncluirPedido, AlterarPedidoVenda, FaturarPedidoVenda, CancelarPedidoVenda…)
// nunca reenvia às cegas — sem resposta clara vira OmieIncertoError, e o fluxo de
// faturamento já confere a NF antes de refazer.
async function omieCall<T>(
  endpoint: string,
  call: string,
  param: Record<string, unknown>,
  appKey: string,
  appSecret: string
): Promise<T> {
  const rotulo = appKey && appKey === process.env.OMIE_APP_KEY_CASTRO ? "Castro Pecas" : "Nova Tratores";
  const data = await omie<Record<string, unknown>>(
    { appKey, appSecret, rotulo }, endpoint, call, param,
    { tentativas: 3, maxEsperaMs: 60_000, lancarFault: false },
  );
  if (data?.faultstring) {
    throw new Error(`Omie [${data.faultcode}]: ${data.faultstring}`);
  }
  return data as T;
}

// --- Helpers ---
function normalizarCnpj(cnpj: string): string {
  return cnpj.replace(/\D/g, "");
}

function formatarDataOmie(): string {
  const d = new Date();
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

// "2026-10-15" -> "15/10/2026" (formato do Omie). Vazio -> hoje.
export function isoParaBR(iso?: string): string {
  const s = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return formatarDataOmie();
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}
function baseMaisDiasBR(previsaoISO: string, dias: number): string {
  const s = String(previsaoISO || "").slice(0, 10);
  const base = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00") : new Date();
  base.setDate(base.getDate() + dias);
  const dd = String(base.getDate()).padStart(2, "0"), mm = String(base.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${base.getFullYear()}`;
}
// Parcelamento -> bloco de parcelas do Omie (igual ao que o portal mostra).
export function montarParcelasOmie(numParcelas: string, previsaoISO: string, total: number): { codigo_parcela: string; qtde_parcelas: number; lista_parcelas?: { parcela: Record<string, unknown>[] } } {
  const dias = diasDoNumParcelas(numParcelas);
  const n = dias.length;
  if (n === 1 && dias[0] === 0) return { codigo_parcela: "000", qtde_parcelas: 1 }; // à vista
  const base = Math.floor((total / n) * 100) / 100;
  const parcela = dias.map((d, i) => {
    const ultima = i === n - 1;
    const valor = ultima ? Math.round((total - base * (n - 1)) * 100) / 100 : base;
    // percentual: a última parcela fica com a sobra para fechar 100% (3 × 33,33 = 99,99 o Omie recusa)
    const basePct = total > 0 ? Math.round((base / total) * 10000) / 100 : Math.floor((100 / n) * 100) / 100;
    const percentual = ultima ? Math.round((100 - basePct * (n - 1)) * 100) / 100 : basePct;
    return { numero_parcela: i + 1, data_vencimento: baseMaisDiasBR(previsaoISO, d), quantidade_dias: d, percentual, valor };
  });
  return { codigo_parcela: "999", qtde_parcelas: n, lista_parcelas: { parcela } };
}
// Bloco fiscal do item a partir do perfil salvo (produto_fiscal). null = deixa o
// Omie calcular pelo Cenário Fiscal (não força nada).
/** Peso da remessa pelo cadastro do Omie (peso do produto × quantidade). null = nenhum produto tem peso. */
async function pesoDosItensNoOmie(acc: OmieAccount, itens: Array<{ codigoProdutoOmie: number; qtde: number }>): Promise<{ liq: number; bruto: number } | null> {
  let liq = 0, bruto = 0;
  for (const it of itens) {
    const p = await omieCall<{ peso_liq?: number; peso_bruto?: number }>("/geral/produtos/", "ConsultarProduto", { codigo_produto: it.codigoProdutoOmie }, acc.key, acc.secret).catch(() => null);
    liq += (Number(p?.peso_liq) || 0) * it.qtde;
    bruto += (Number(p?.peso_bruto) || 0) * it.qtde;
  }
  return liq || bruto ? { liq, bruto } : null;
}

async function impostoDoProdutoFiscal(conta: string, codigoProduto: number): Promise<{ cfop?: string; imposto?: Record<string, Record<string, unknown>> } | null> {
  try {
    const rows = await supabaseFetch<Record<string, unknown>[]>(
      `produto_fiscal?conta_omie=eq.${conta.toLowerCase()}&codigo_produto=eq.${codigoProduto}&limit=1`,
    );
    const r = rows?.[0];
    if (!r) return null;
    const nn = (v: unknown) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; };
    const ss = (v: unknown) => (v == null ? undefined : String(v));
    return {
      cfop: ss(r.cfop),
      imposto: {
        icms: { cod_sit_trib_icms: ss(r.icms_cst), origem_icms: ss(r.icms_origem), modalidade_icms: ss(r.icms_modalidade), aliq_icms: nn(r.icms_aliquota), base_icms: nn(r.icms_base), perc_red_base_icms: nn(r.icms_perc_red_base) },
        icms_st: { cod_sit_trib_icms_st: ss(r.icmsst_cst), modalidade_icms_st: ss(r.icmsst_modalidade), aliq_icms_st: nn(r.icmsst_aliquota), aliq_icms_opprop: nn(r.icmsst_aliq_op_prop), base_icms_st: nn(r.icmsst_base), margem_icms_st: nn(r.icmsst_margem), perc_red_base_icms_op: nn(r.icmsst_perc_red_base_op), perc_red_base_icms_st: nn(r.icmsst_perc_red_base_st), cest: ss(r.icmsst_cest) },
        ipi: { cod_sit_trib_ipi: ss(r.ipi_cst), enquadramento_ipi: ss(r.ipi_enquadramento), aliq_ipi: nn(r.ipi_aliquota), base_ipi: nn(r.ipi_base) },
        pis_padrao: { cod_sit_trib_pis: ss(r.pis_cst), aliq_pis: nn(r.pis_aliquota), base_pis: nn(r.pis_base) },
        cofins_padrao: { cod_sit_trib_cofins: ss(r.cofins_cst), aliq_cofins: nn(r.cofins_aliquota), base_cofins: nn(r.cofins_base) },
      },
    };
  } catch (e) {
    console.error(`[Omie envio] impostoDoProdutoFiscal (${codigoProduto}/${conta}): ${(e as Error).message}`);
    return null;
  }
}

function getAccount(empresa: string): OmieAccount {
  // sem acento: "Castro Pecas" (grafia canônica do portal) também é a Castro
  const norm = (x: string) => (x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const acc = OMIE_ACCOUNTS.find((a) => norm(a.name) === norm(empresa));
  return acc || OMIE_ACCOUNTS[0]; // fallback para Nova Tratores
}

// Contas correntes de cada empresa no Omie (cache 1 h) e a conta certa do pedido
// na empresa de destino (lib/ppv/conta-corrente.ts).
const cacheContasCC = new Map<string, { em: number; contas: ContaDestino[] }>();
async function contasCorrentesDe(acc: OmieAccount): Promise<ContaDestino[]> {
  const c = cacheContasCC.get(acc.name);
  if (c && Date.now() - c.em < 3600_000) return c.contas;
  const r = await omieCall<{ ListarContasCorrentes?: Array<{ nCodCC: number; descricao: string; inativo?: string }> }>(
    "/geral/contacorrente/", "ListarContasCorrentes", { pagina: 1, registros_por_pagina: 200, apenas_importado_api: "N" }, acc.key, acc.secret);
  const contas = (r.ListarContasCorrentes || []).map((x) => ({ nCodCC: Number(x.nCodCC), descricao: String(x.descricao || ""), inativo: x.inativo === "S" }));
  cacheContasCC.set(acc.name, { em: Date.now(), contas });
  return contas;
}
const cacheDeptos = new Map<string, { em: number; deps: DeptoDestino[] }>();
async function departamentosDe(acc: OmieAccount): Promise<DeptoDestino[]> {
  const c = cacheDeptos.get(acc.name);
  if (c && Date.now() - c.em < 3600_000) return c.deps;
  const r = await omieCall<{ departamentos?: Array<{ codigo: string | number; descricao: string; inativo?: string }> }>(
    "/geral/departamentos/", "ListarDepartamentos", { pagina: 1, registros_por_pagina: 200 }, acc.key, acc.secret);
  const deps = (r.departamentos || []).map((d) => ({ codigo: String(d.codigo), descricao: String(d.descricao || ""), inativo: d.inativo === "S" }));
  cacheDeptos.set(acc.name, { em: Date.now(), deps });
  return deps;
}
/** Distribuição por departamento convertida para a empresa de destino (a lista do PPV é a da Nova). */
export async function departamentosDoPedido(acc: OmieAccount, deps: Array<{ codigo: string; perc: number }>): Promise<{ deps: Array<{ codigo: string; perc: number }>; aviso: string | null }> {
  if (!deps.length) return { deps, aviso: null };
  let destino: DeptoDestino[];
  try { destino = await departamentosDe(acc); } catch { return { deps, aviso: null }; }
  let nomes: Record<string, string> = {};
  try {
    const rows = await supabaseFetch<Array<{ codigo: string; descricao: string }>>(`departamento?codigo=in.(${deps.map((d) => `"${String(d.codigo).replace(/"/g, "")}"`).join(",")})&select=codigo,descricao`);
    nomes = Object.fromEntries((rows || []).map((r) => [String(r.codigo), String(r.descricao || "")]));
  } catch { /* sem nomes: só o código que já existir lá */ }
  return resolverDepartamentos(deps, nomes, destino);
}
export async function contaCorrenteDoPedido(acc: OmieAccount, escolhido: string | number | null | undefined): Promise<{ codigo: number | undefined; aviso: string | null }> {
  const cod = Number(escolhido) || null;
  if (!cod) return { codigo: acc.codCC || undefined, aviso: null };
  let contas: ContaDestino[];
  try { contas = await contasCorrentesDe(acc); } catch { return { codigo: cod, aviso: null }; } // sem lista: manda como está
  let descricao: string | null = null;
  try {
    const rows = await supabaseFetch<Array<{ descricao?: string }>>(`conta_corrente?codigo=eq.${encodeURIComponent(String(cod))}&select=descricao&limit=1`);
    descricao = rows?.[0]?.descricao || null;
  } catch { /* sem nome: cai na padrão se não existir lá */ }
  const r = resolverContaCorrente({ escolhido: cod, descricaoEscolhido: descricao, contasDestino: contas, padrao: acc.codCC || null });
  return { codigo: r.codigo, aviso: r.trocada ? r.motivo : null };
}

// --- Lookup de cliente pelo CNPJ (por conta) ---
const cacheClientes = new Map<string, number>();

export async function buscarNcodCli(cnpjOriginal: string, acc: OmieAccount): Promise<number> {
  const cacheKey = `${acc.name}:${normalizarCnpj(cnpjOriginal)}`;
  if (cacheClientes.has(cacheKey)) return cacheClientes.get(cacheKey)!;

  // Sempre busca direto na API Omie da conta correta (evita usar id_omie do Supabase que pode ser de outra empresa)
  console.log(`[Omie ${acc.name}] Buscando cliente por CNPJ: ${cnpjOriginal}`);
  const result = await omieCall<{ clientes_cadastro?: Array<{ codigo_cliente_omie: number }> }>(
    "/geral/clientes/",
    "ListarClientes",
    { pagina: 1, registros_por_pagina: 1, clientesFiltro: { cnpj_cpf: cnpjOriginal } },
    acc.key,
    acc.secret
  );

  const nCodCli = result?.clientes_cadastro?.[0]?.codigo_cliente_omie;
  if (!nCodCli) {
    throw new Error(`Cliente não encontrado no Omie (${acc.name}) para CNPJ: ${cnpjOriginal}`);
  }

  console.log(`[Omie ${acc.name}] Cliente encontrado: codigo_cliente_omie = ${nCodCli}`);
  cacheClientes.set(cacheKey, nCodCli);
  return nCodCli;
}

// --- Lookup de vendedor (técnico, por conta) ---
const cacheVendedoresPorConta = new Map<string, Array<{ codigo: number; nome: string }>>();
const cacheVendedores = new Map<string, number>();

async function carregarVendedores(acc: OmieAccount): Promise<Array<{ codigo: number; nome: string }>> {
  if (cacheVendedoresPorConta.has(acc.name)) return cacheVendedoresPorConta.get(acc.name)!;

  const lista: Array<{ codigo: number; nome: string }> = [];
  let pagina = 1;
  let totalPaginas = 1;
  while (pagina <= totalPaginas) {
    const result = await omieCall<{
      cadastro?: Array<{ codigo: number; nome: string; inativo: string }>;
      total_de_paginas?: number;
    }>("/geral/vendedores/", "ListarVendedores", {
      pagina,
      registros_por_pagina: 50,
    }, acc.key, acc.secret);
    if (pagina === 1 && result.total_de_paginas) totalPaginas = result.total_de_paginas;
    for (const v of result.cadastro || []) {
      if (v.inativo !== "S") lista.push({ codigo: v.codigo, nome: v.nome });
    }
    pagina++;
    if (pagina > 1) await new Promise((r) => setTimeout(r, 400));
  }

  cacheVendedoresPorConta.set(acc.name, lista);
  return lista;
}

export async function buscarNcodVend(tecnico: string, acc: OmieAccount): Promise<number> {
  const t = (tecnico || "").trim();
  if (!t) return 0;
  const cacheKey = `${acc.name}:${t}`;
  if (cacheVendedores.has(cacheKey)) return cacheVendedores.get(cacheKey)!;

  const vendedores = await carregarVendedores(acc);
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nt = norm(t);

  // Tira o prefixo "Técnico(s): / Motorista:" pra comparar só o nome.
  const limpar = (nome: string) => norm(nome).replace(/^t[e]cnicos?:\s*/, "").replace(/^motorista:\s*/, "").trim();
  const combinado = (nome: string) => /\/\/|\se\s/.test(norm(nome)); // "Fulano // Beltrano" / "Fulano e Beltrano"

  // Prioridade: (1) EXATO de um técnico só (sem "//"); (2) substring de um técnico
  // só; (3) qualquer substring. Assim "Danilo de Souza" pega "Técnico: Danilo de
  // Souza" e NÃO "Técnicos: Danilo de Souza // Fernando Leonel".
  // (4) por PALAVRAS: "Matheus Mello" (portal) = "Técnico: Matheus de Melo" (Omie) —
  // ignora de/da/do/dos/das e letra dobrada (REM-0013, 24/11/2026: foi sem vendedor).
  const palavras = (s: string) => s.replace(/[^a-z ]/g, " ").split(/\s+/)
    .filter((w) => w && !["de", "da", "do", "dos", "das", "e"].includes(w)).map((w) => w.replace(/(.)\1+/g, "$1"));
  const pt = palavras(nt);
  const achado =
    vendedores.find((v) => !combinado(v.nome) && limpar(v.nome) === nt) ||
    vendedores.find((v) => !combinado(v.nome) && limpar(v.nome).includes(nt)) ||
    vendedores.find((v) => norm(v.nome).includes(nt)) ||
    (pt.length >= 2 ? vendedores.find((v) => { const pv = palavras(limpar(v.nome)); return !combinado(v.nome) && pv[0] === pt[0] && pt.every((w) => pv.includes(w)); }) : undefined);

  if (achado) {
    cacheVendedores.set(cacheKey, achado.codigo);
    console.log(`[Omie ${acc.name}] Vendedor "${t}" -> "${achado.nome}" (${achado.codigo})`);
    return achado.codigo;
  }

  console.warn(`[Omie ${acc.name}] Vendedor não encontrado para: ${t}`);
  return 0;
}

// --- Lookup de produto no Omie (por conta) ---
const cacheProdutos = new Map<string, number>();

export async function buscarCodigoProdutoOmie(codigoInterno: string, acc: OmieAccount): Promise<number> {
  const cacheKey = `${acc.name}:${codigoInterno}`;
  if (cacheProdutos.has(cacheKey)) return cacheProdutos.get(cacheKey)!;

  // 1º o espelho `produtos` (código exato na conta, ativo): sem ir ao Omie. Antes a 1ª tentativa era o
  // código de INTEGRAÇÃO, que quase nenhuma peça tem — cada peça dava um "não cadastrado", que a Omie conta
  // como erro (10 seguidos travam o ConsultarProduto por 30 min). 28/10/2026.
  try {
    const conta = acc.name.toLowerCase().startsWith("castro") ? "castro" : "nova";
    const linhas = await supabaseFetch<Array<{ codigo_produto: number }>>(
      `produtos?select=codigo_produto&conta_omie=eq.${conta}&codigo=eq.${encodeURIComponent(codigoInterno)}&inativo=is.false&limit=2`,
    );
    if (linhas?.length === 1 && Number(linhas[0].codigo_produto) > 0) {
      cacheProdutos.set(cacheKey, Number(linhas[0].codigo_produto));
      return Number(linhas[0].codigo_produto);
    }
  } catch { /* segue para o Omie */ }

  // Pelo campo "codigo" (código do produto no Omie) — é o que acha quase sempre
  try {
    const r2 = await omieCall<{ codigo_produto?: number }>(
      "/geral/produtos/",
      "ConsultarProduto",
      { codigo: codigoInterno },
      acc.key,
      acc.secret
    );
    if (r2?.codigo_produto) {
      cacheProdutos.set(cacheKey, r2.codigo_produto);
      return r2.codigo_produto;
    }
  } catch { /* tenta próximo método */ }

  // Por último o código de integração (produto criado pelo portal)
  try {
    const r1 = await omieCall<{ codigo_produto?: number }>(
      "/geral/produtos/",
      "ConsultarProduto",
      { codigo_produto_integracao: codigoInterno },
      acc.key,
      acc.secret
    );
    if (r1?.codigo_produto) {
      cacheProdutos.set(cacheKey, r1.codigo_produto);
      return r1.codigo_produto;
    }
  } catch { /* não achou */ }

  throw new Error(`Produto "${codigoInterno}" não encontrado no Omie (${acc.name})`);
}


// --- Buscar empresa dos produtos via Supabase (trata duplicatas) ---
async function buscarEmpresasProdutos(codigos: string[]): Promise<Record<string, string[]>> {
  const empresaMap: Record<string, string[]> = {};
  if (codigos.length === 0) return empresaMap;

  try {
    const filter = codigos.map((c) => `Codigo_Produto.eq.${encodeURIComponent(c)}`).join(",");
    const res = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_PRODUTOS}?or=(${filter})&select=Codigo_Produto,Empresa`
    );
    if (res) {
      res.forEach((p) => {
        const cod = String(p.Codigo_Produto || "").trim();
        const emp = String(p.Empresa || "").trim();
        if (cod && emp) {
          if (!empresaMap[cod]) empresaMap[cod] = [];
          if (!empresaMap[cod].includes(emp)) empresaMap[cod].push(emp);
        }
      });
    }
  } catch { /* não crítico */ }

  return empresaMap;
}

// =============================================
// FUNÇÃO PRINCIPAL: Enviar PPV para Omie
// Agrupa produtos por empresa e cria um pedido por empresa
// =============================================
export async function enviarPPVParaOmie(idPPV: string, opcoes?: { remessa?: boolean; numeroOSOmie?: string }): Promise<{ sucesso: boolean; numeroPedido?: string; erro?: string }> {
  // 1. Busca detalhes do PPV
  const detalhes = await buscarPPVPorId(idPPV);
  if (!detalhes) {
    return { sucesso: false, erro: "PPV não encontrado" };
  }

  // Decide se vai como Remessa: o chamador (POS) pode forçar; senão detecta automático
  // pelo tipo do pedido (Remessa) ou se a OS vinculada é interna.
  let isRemessa: boolean;
  if (opcoes?.remessa !== undefined) {
    isRemessa = !!opcoes.remessa;
  } else {
    isRemessa = detalhes.tipoPedido === "Remessa" || (await osEhInterna(detalhes.osId));
  }

  // 2. Validações — permite faturar em qualquer status (igual ao card do POS)
  if (detalhes.pedidoOmie) {
    return { sucesso: false, erro: `PPV já possui pedido Omie: ${detalhes.pedidoOmie}` };
  }

  if (!detalhes.cliente) {
    return { sucesso: false, erro: "Cliente não informado" };
  }

  // 3. CNPJ/CPF do cliente.
  // PRIORIDADE: o documento gravado no pedido. Buscar pelo NOME é furado — há clientes
  // HOMÔNIMOS com CNPJs diferentes (um ativo, um inativo) e o `limit=1` pegava o primeiro,
  // mandando o pedido pro cliente ERRADO no Omie.
  let cnpjCliente = String(detalhes.clienteDocumento || "").trim();
  if (!cnpjCliente) {
    try {
      const res = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_CLIENTES}?or=(nome_fantasia.eq.${encodeURIComponent(detalhes.cliente)},razao_social.eq.${encodeURIComponent(detalhes.cliente)})&select=cnpj_cpf&limit=1`
      );
      if (res && res.length > 0) {
        cnpjCliente = String(res[0].cnpj_cpf || "").trim();
      }
    } catch { /* continua */ }
  }

  if (!cnpjCliente) {
    try {
      const query = encodeURIComponent(detalhes.cliente.replace(/ /g, "%"));
      const res = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_CLIENTES}?or=(nome_fantasia.ilike.*${query}*,razao_social.ilike.*${query}*)&select=cnpj_cpf&limit=1`
      );
      if (res && res.length > 0) {
        cnpjCliente = String(res[0].cnpj_cpf || "").trim();
      }
    } catch { /* continua */ }
  }

  if (!cnpjCliente) {
    return { sucesso: false, erro: `CNPJ/CPF não encontrado para o cliente "${detalhes.cliente}"` };
  }

  // Peça "não gerar cobrança": pedido de VENDA não vai com ela (iria a R$ 0 e seria faturada
  // junto). Remessa vai, no preço original (a NF-e de remessa precisa de valor; não cobra).
  if (!isRemessa) {
    const { itensSemCobrancaAtivos, avisoSemCobranca } = await import("./sem-cobranca-regras");
    const marcadas = itensSemCobrancaAtivos(detalhes);
    if (marcadas.length) return { sucesso: false, erro: avisoSemCobranca(idPPV, marcadas.length) };
  }

  // 4. Agrega produtos (saídas - devoluções)
  const resumo: Record<string, { descricao: string; qtde: number; preco: number; empresa?: string }> = {};
  for (const p of detalhes.produtos) {
    const preco = isRemessa && p.semCobranca ? p.semCobranca.precoOriginal : p.preco;
    if (!resumo[p.codigo]) resumo[p.codigo] = { descricao: p.descricao, qtde: 0, preco, empresa: p.empresa };
    resumo[p.codigo].qtde += p.quantidade;
  }
  for (const d of detalhes.devolucoes) {
    if (resumo[d.codigo]) resumo[d.codigo].qtde -= d.quantidade;
  }

  const produtosFinais = Object.entries(resumo).filter(([, p]) => p.qtde > 0);
  if (produtosFinais.length === 0) {
    return { sucesso: false, erro: "Todos os produtos foram devolvidos, nada para faturar" };
  }

  // 5. Buscar empresa dos produtos que não têm empresa definida
  const codigosSemEmpresa = produtosFinais.filter(([, p]) => !p.empresa).map(([cod]) => cod);
  if (codigosSemEmpresa.length > 0) {
    const empresasProd = await buscarEmpresasProdutos(codigosSemEmpresa);
    for (const [cod, prod] of produtosFinais) {
      if (!prod.empresa && empresasProd[cod]) {
        // Se o produto existe em múltiplas empresas, será resolvido abaixo
        prod.empresa = empresasProd[cod].length === 1 ? empresasProd[cod][0] : undefined;
      }
    }
  }

  // 6. Determinar empresa majoritária (ignora produtos que existem em ambas)
  const contEmpresa: Record<string, number> = {};
  for (const [, prod] of produtosFinais) {
    if (prod.empresa) {
      contEmpresa[prod.empresa] = (contEmpresa[prod.empresa] || 0) + 1;
    }
  }
  const empresaMajoritaria = Object.entries(contEmpresa).sort((a, b) => b[1] - a[1])[0]?.[0] || "Nova Tratores";

  // Verificar se há REALMENTE produtos exclusivos de empresas diferentes
  // (produtos que existem em ambas empresas NÃO são conflito)
  const empresasExclusivas = new Set<string>();
  for (const [, prod] of produtosFinais) {
    if (prod.empresa) {
      empresasExclusivas.add(prod.empresa);
    }
    // Se não tem empresa definida, é porque existe em ambas — sem conflito
  }

  if (empresasExclusivas.size > 1) {
    // Há produtos exclusivos de empresas diferentes — bloqueia.
    // Mostra os CÓDIGOS (e descrição) de cada empresa pra saber o que separar.
    const detalhesEmpresas = Array.from(empresasExclusivas).map((e) => {
      const itens = produtosFinais
        .filter(([, p]) => p.empresa === e)
        .map(([cod, p]) => `${cod}${p.descricao ? ` (${p.descricao})` : ""}`);
      return `${e}: ${itens.join(", ")}`;
    }).join(" | ");
    return {
      sucesso: false,
      erro: `Produtos de empresas diferentes (o Omie não aceita num pedido só) → ${detalhesEmpresas}. Separe em PPVs distintos por empresa antes de enviar.`,
    };
  }

  // Atribuir empresa majoritária aos produtos sem empresa definida (duplicatas)
  for (const [, prod] of produtosFinais) {
    if (!prod.empresa) prod.empresa = empresaMajoritaria;
  }

  // 7. Conta do pedido: confere no Omie se TODOS os produtos existem na empresa escolhida.
  //    Se faltar algum e todos existirem na outra, o pedido/remessa vai pela outra
  //    (José, 15/10/2026: "se não achar na Nova, tem que procurar na Castro").
  let empresaNome = empresaMajoritaria;
  let acc = getAccount(empresaNome);
  const codigosOmie = new Map<string, number>();
  {
    const tentar = async (a: OmieAccount) => {
      const m = new Map<string, number>(); const faltam: string[] = [];
      for (const [cod] of produtosFinais) {
        try { m.set(cod, await buscarCodigoProdutoOmie(cod, a)); } catch { faltam.push(cod); }
      }
      return { m, faltam };
    };
    const r1 = await tentar(acc);
    let achou = r1;
    if (r1.faltam.length) {
      const outraNome = ehCastro(acc.name) ? "Nova Tratores" : "Castro Peças";
      const outra = getAccount(outraNome);
      const r2 = outra.name !== acc.name ? await tentar(outra) : r1;
      if (r2.faltam.length) {
        return { sucesso: false, erro: `Produto não encontrado no Omie — na ${acc.name}: ${r1.faltam.join(", ")}; na ${outra.name}: ${r2.faltam.join(", ")}. Cadastre o produto ou separe o PPV por empresa.` };
      }
      console.log(`[Omie PPV] ${idPPV} → ${r1.faltam.join(", ")} não existe na ${acc.name}; vai pela ${outra.name}`);
      empresaNome = outra.name; acc = outra; achou = r2;
      for (const [, p] of produtosFinais) p.empresa = outra.name;
    }
    achou.m.forEach((v, k) => codigosOmie.set(k, v));
  }
  console.log(`[Omie PPV] ${idPPV} → Empresa: ${empresaNome} (${acc.name}), ${produtosFinais.length} produto(s)`);
  const produtos = produtosFinais;

  try {
    const nCodCli = await buscarNcodCli(cnpjCliente, acc);
    const nCodVend = await buscarNcodVend(detalhes.tecnico, acc);

    // Resolve o código Omie + o fiscal de cada produto (compartilhado pelos dois fluxos).
    // Desconto do pedido (com motivo — ppv_descontos; ou o % antigo) repartido entre as peças: cada item vai com
    // o preço de tabela + o desconto dele, e o total/parcelas/departamentos usam o líquido (11/12/2026). Antes o
    // pedido nascia com o preço cheio e só a conferência antes de faturar aplicava o desconto.
    const descItem: Record<string, number> = {};
    if (!isRemessa) {
      const { lerRegistroDesconto } = await import("./descontos-server");
      const { descontoDosItens } = await import("./desconto-regras");
      const { reg } = await lerRegistroDesconto(idPPV).catch(() => ({ reg: null }));
      const dist = descontoDosItens(produtos.map(([cod, p]) => ({ codigo: cod, quantidade: p.qtde, preco: p.preco })), reg, detalhes.desconto || 0);
      if (dist.erro) return { sucesso: false, erro: dist.erro };
      Object.assign(descItem, dist.porItem);
    }
    const r2d = (v: number) => Math.round(v * 100) / 100;
    const totalPedido = r2d(produtos.reduce((s, [cod, p]) => s + p.qtde * p.preco - (descItem[cod] || 0), 0));
    const itens: Array<{ codInt: string; codigoProdutoOmie: number; qtde: number; preco: number; desconto?: number; fiscal: { cfop?: string; imposto?: Record<string, Record<string, unknown>> } | null }> = [];
    for (let i = 0; i < produtos.length; i++) {
      const [cod, prod] = produtos[i];
      const codigoProdutoOmie = codigosOmie.get(cod) ?? await buscarCodigoProdutoOmie(cod, acc);
      const contaProd = /castro|primari/i.test(prod.empresa || "") ? "castro" : "nova";
      const fiscal = await impostoDoProdutoFiscal(contaProd, codigoProdutoOmie);
      itens.push({ codInt: `${idPPV}-${i + 1}`, codigoProdutoOmie, qtde: prod.qtde, preco: prod.preco, desconto: descItem[cod] || 0, fiscal });
    }

    const tipoLabel = isRemessa ? "Remessa" : "Pedido de Venda";
    const linksBase = await montarLinksPPV(idPPV, String(detalhes.osId || ""));
    // "Nº do pedido do cliente" = nº da OS NO OMIE (não o OS-xxxx do portal); sem OS no Omie, fica o do portal
    const refOSNum = detalhes.osId ? (String(opcoes?.numeroOSOmie || "").replace(/^0+(?=\d)/, "") || (await numeroOSOmieDe(String(detalhes.osId))) || String(detalhes.osId)) : "";
    // OS é sempre da Nova: pedido/remessa na Castro leva "NOVA <nº>" (José, 15/10/2026)
    const refOS = refOSNoPedido(refOSNum, acc.name);
    const obsVenda = detalhes.dadosNF ? `${detalhes.dadosNF}\n\n${linksBase}` : linksBase;
    const dataPrevisao = isoParaBR(detalhes.previsaoFaturamento);

    let numPedido = "";
    if (isRemessa) {
      const daOS = await dadosDaOSParaRemessa(String(detalhes.osId || ""), acc);
      // garantia: CFOP 5.949 (SP) / 6.949 (fora), CST 60 sem benefício fiscal, frete por conta do remetente
      const garantia = await osEhGarantia(String(detalhes.osId || ""));
      const ufCli = await ufDoClienteOmie(nCodCli, acc);
      const fiscalGar = garantia ? fiscalItemGarantia(ufCli) : null;
      // remessa normal: 5.910 dentro de SP, 6.910 fora (antes ia sempre 5.910 — UF desconhecida vale SP)
      const cfopRemessa = ufCli && ufCli !== "SP" ? "6.910" : OMIE_CFOP_REMESSA;
      // O que a pessoa escolheu na tela (CFOP + frete). Vazio = automático.
      const esc = detalhes.remessaOmie || {};
      const cfopEscolhido = String(esc.cfop || "").trim();
      // Frete SEMPRE vai (antes só na garantia; sem ele o Omie punha o padrão dele).
      // Garantia continua forçando o "3" (regra do José); fora dela vale o escolhido, padrão "3".
      let pesoLiq = Number(esc.pesoLiq) || 0, pesoBruto = Number(esc.pesoBruto) || 0;
      if (!pesoLiq && !pesoBruto) {
        const p = await pesoDosItensNoOmie(acc, itens).catch(() => null);
        if (p) { pesoLiq = p.liq; pesoBruto = p.bruto; }
      }
      const frete: Record<string, unknown> = {
        cTpFrete: fiscalGar ? FRETE_GARANTIA : (String(esc.tipoFrete || "").trim() || FRETE_PADRAO_REMESSA),
        ...(pesoLiq ? { nPesoLiq: Math.round(pesoLiq * 1000) / 1000 } : {}),
        ...(pesoBruto ? { nPesoBruto: Math.round(pesoBruto * 1000) / 1000 } : {}),
        ...(Number(esc.qtdVol) ? { nQtdVol: Number(esc.qtdVol) } : {}),
        ...(esc.especie ? { cEspVol: String(esc.especie).slice(0, 60) } : {}),
      };
      // Observações do portal (aba Observações) vão nas "Observações da Remessa", antes dos links
      const obsRemessa = [String(detalhes.observacao || "").trim(), obsVenda].filter(Boolean).join("\n\n");
      // ── REMESSA de verdade (/produtos/remessa/ IncluirRemessa) ──
      // Itens de remessa vão com CFOP 5.910 (Remessa em Bonificação/Doação/Brinde).
      const remessaPayload: Record<string, unknown> = {
        cabec: {
          cCodIntRem: `RM-${idPPV}`,
          dPrevisao: (daOS?.previsao && isoParaBR(daOS.previsao)) || dataPrevisao,
          nCodCli,
          ...(nCodVend ? { nCodVend: String(nCodVend) } : {}),
        },
        infAdic: {
          cCodCateg: detalhes.categoriaPedido || OMIE_COD_CATEG_VENDA,
          cConsFinal: detalhes.consumoFinal ? "S" : "N",
          // contrato e projeto IGUAIS aos da OS (antes ia o nº do PPV — remessa 3786 saiu "PPV-0450")
          cNumCtr: (daOS?.contrato || detalhes.numContrato || idPPV).slice(0, 20),
          ...(daOS?.nCodProj ? { nCodProj: daOS.nCodProj } : {}),
          ...(refOS ? { cPedido: refOS } : {}),
          ...(detalhes.contato ? { cContato: detalhes.contato } : {}),
          ...(detalhes.dadosNF ? { cDadosAdic: detalhes.dadosNF } : {}),
        },
        obs: { cObs: obsRemessa },
        frete,
        produtos: itens.map((it) => ({
          cCodItInt: it.codInt,
          nCodProd: it.codigoProdutoOmie,
          nQtde: it.qtde,
          nValUnit: it.preco,
          cCFOP: cfopRemessa,
          ...(fiscalGar || {}),
          // CFOP escolhido na tela manda sobre o automático (e sobre o da garantia)
          ...(cfopEscolhido ? { cCFOP: cfopEscolhido } : {}),
        })),
      };
      // Se o IncluirRemessa falhar (resposta perdida, "já cadastrada"…), a remessa RM-<PPV> pode
      // EXISTIR no Omie sem o portal saber — antes o PPV ficava travado (cada nova tentativa batia
      // no código repetido). Agora procura pelo código e ADOTA a remessa que já está lá.
      let resp: Record<string, unknown>;
      try {
        resp = await omieCall<Record<string, unknown>>("/produtos/remessa/", "IncluirRemessa", remessaPayload, acc.key, acc.secret);
      } catch (e) {
        const ja = await omieCall<Record<string, unknown>>("/produtos/remessa/", "ConsultarRemessa", { cCodIntRem: `RM-${idPPV}` }, acc.key, acc.secret).catch(() => null);
        const cabJa = (ja?.cabec || {}) as Record<string, unknown>;
        if (!Number(cabJa.nCodRem)) throw e;
        console.warn(`[Omie PPV] ${idPPV} → IncluirRemessa falhou (${(e as Error).message}), mas a remessa RM-${idPPV} já existe: adotando.`);
        resp = { nCodRem: cabJa.nCodRem };
      }
      console.log(`[Omie PPV] ${idPPV} → IncluirRemessa resp:`, JSON.stringify(resp).slice(0, 200));
      // A resposta traz só { nCodRem, cCodIntRem }. Consulta pra pegar o número amigável.
      const nCodRem = Number(resp.nCodRem) || 0;
      numPedido = String(nCodRem || "");
      if (nCodRem) {
        try {
          const cr = await omieCall<Record<string, unknown>>("/produtos/remessa/", "ConsultarRemessa", { nCodRem }, acc.key, acc.secret);
          const cab = (cr?.cabec || cr?.cabecalho || {}) as Record<string, unknown>;
          // o número da remessa no Omie vem em cNumeroRemessa (nCodRem é o código interno)
          const num = cab.cNumeroRemessa || cab.nNumero || cab.numero || cab.cNumero;
          if (num) numPedido = String(num);
          console.log(`[Omie PPV] ${idPPV} → ConsultarRemessa cabec:`, JSON.stringify(cab).slice(0, 220));
        } catch (e) { console.warn(`[Omie PPV] ${idPPV} → ConsultarRemessa falhou: ${(e as Error).message}`); }
      }
    } else {
      // ── PEDIDO DE VENDA (/produtos/pedido/ IncluirPedido) ──
      const det = itens.map((it) => {
        const produtoObj: Record<string, unknown> = { codigo_produto: it.codigoProdutoOmie, quantidade: it.qtde, valor_unitario: it.preco };
        if (it.desconto && it.desconto > 0) { produtoObj.tipo_desconto = "V"; produtoObj.valor_desconto = it.desconto; }
        if (it.fiscal?.cfop) produtoObj.cfop = it.fiscal.cfop;
        return { ide: { codigo_item_integracao: it.codInt }, produto: produtoObj, ...(it.fiscal?.imposto ? { imposto: it.fiscal.imposto } : {}) };
      });
      const parc = montarParcelasOmie(detalhes.numParcelas || "30 dias", detalhes.previsaoFaturamento || "", totalPedido);
      // conta corrente da EMPRESA DE DESTINO (a lista do PPV é a da Nova; na Castro troca pela de mesmo nome)
      const cc = await contaCorrenteDoPedido(acc, detalhes.contaCorrente);
      if (cc.aviso) console.info(`[PPV→Omie] ${idPPV} (${acc.name}): ${cc.aviso} → ${cc.codigo}`);
      // departamentos da EMPRESA DE DESTINO (mesma troca por nome da conta corrente)
      const depR = await departamentosDoPedido(acc, (detalhes.departamentos || []).map((d) => ({ codigo: String(d.codigo), perc: Number(d.perc) || 0 })));
      if (depR.aviso) console.info(`[PPV→Omie] ${idPPV} (${acc.name}): ${depR.aviso}`);
      const dep = depR.deps;
      const payload: Record<string, unknown> = {
        cabecalho: {
          codigo_pedido_integracao: `PV-${idPPV}`,
          codigo_cliente: nCodCli,
          data_previsao: dataPrevisao,
          etapa: "10",
          quantidade_itens: det.length,
          codigo_parcela: parc.codigo_parcela,
          qtde_parcelas: parc.qtde_parcelas,
          ...(detalhes.cenarioFiscal ? { codigo_cenario_impostos: detalhes.cenarioFiscal } : {}),
        },
        informacoes_adicionais: {
          codigo_categoria: detalhes.categoriaPedido || OMIE_COD_CATEG_VENDA,
          codigo_conta_corrente: cc.codigo,
          codVend: nCodVend || undefined,
          numero_contrato: detalhes.numContrato || idPPV,
          ...(refOS ? { numero_pedido_cliente: refOS } : {}),
          consumidor_final: "S", // sempre consumo final (José, 14/10/2026) — e as peças ficam no CST 60 (garantirCst60)
          ...(detalhes.contato ? { contato: detalhes.contato } : {}),
        },
        observacoes: { obs_venda: obsVenda },
        det,
        ...(parc.lista_parcelas ? { lista_parcelas: parc.lista_parcelas } : {}),
        ...(dep.length > 0
          ? { departamentos: dep.map((d) => ({ cCodDepto: String(d.codigo), nPerc: d.perc, nValor: Math.round(totalPedido * d.perc) / 100, nValorFixo: "N" })) }
          : {}),
      };
      let resposta: { numero_pedido?: string; codigo_pedido?: number };
      try {
        resposta = await omieCall<{ numero_pedido?: string; codigo_pedido?: number }>(
          "/produtos/pedido/", "IncluirPedido", payload, acc.key, acc.secret,
        );
      } catch (e) {
        // O pedido pode ter entrado na Omie sem o portal saber (resposta perdida, timeout,
        // falha ao gravar o nº no PPV): o reenvio levava "já cadastrado" e o PPV travava.
        const adotado = await adotarPedidoJaCriado(acc, idPPV, nCodCli, e);
        if (!adotado) throw e;
        resposta = adotado;
      }
      numPedido = (resposta.numero_pedido || String(resposta.codigo_pedido || "")).trim();
      // consumo final faz o Omie pôr o ICMS no CST 51; o certo para as peças é o 60
      try {
        const cst = await garantirCst60(acc, { codigo_pedido_integracao: `PV-${idPPV}` });
        if (cst.trocados) console.log(`[Omie PPV] ${idPPV}: ${cst.trocados} item(ns) voltaram para o CST 60`);
        if (cst.erro) console.warn(`[Omie PPV] ${idPPV}: CST 60 — ${cst.erro}`);
      } catch (e) { console.warn(`[Omie PPV] ${idPPV}: CST 60 falhou:`, e instanceof Error ? e.message : e); }
    }

    console.log(`[Omie PPV] ${idPPV} → ${tipoLabel} nº ${numPedido} (${acc.name})`);

    // Atualiza PPV: salva pedido_omie + empresa + move pra fase "Enviado Omie".
    // Só vira "Concluída" depois de FATURADO (ver faturarPPVNoOmie). Não sobrescreve
    // se já estiver Concluída/Cancelada (evita "voltar" a fase por um reenvio).
    // Foi como remessa (OS interna)? O PPV VIRA "Remessa" no portal também —
    // é esse campo que as travas de faturamento leem ("Remessa não é faturada").
    const statusAtual = String(detalhes.status || "");
    const manter = ["Concluída", "Cancelada"].includes(statusAtual);
    await supabaseFetch(
      `${TBL_PEDIDOS}?id_pedido=eq.${idPPV}`,
      "PATCH",
      {
        pedido_omie: numPedido,
        omie_empresa: empresaNome,
        ...(isRemessa ? { Tipo_Pedido: "Remessa" } : {}),
        ...(manter ? {} : { status: "Enviado Omie" }),
      }
    );

    await registrarLog(idPPV, `${tipoLabel} Omie nº ${numPedido} criado (${acc.name}). Aguardando faturamento.`);

    // Remessa nunca fatura — a peça sai com a nota de remessa: aplica as
    // unidades rastreadas liberadas agora (best-effort; sobras aparecem na
    // conferência liberado × faturado).
    if (isRemessa) {
      try { await aplicarUnidadesDoPPV(idPPV, { origem: "remessa", pedidoOmie: numPedido }); } catch { /* best-effort */ }
    }

    return { sucesso: true, numeroPedido: numPedido };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Omie PPV] ${idPPV}: ${msg}`);
    return { sucesso: false, erro: msg };
  }
}

// =============================================
// FATURAMENTO DO PEDIDO DE VENDA (NF-e)
// Faturar = TrocarEtapaPedido → etapa "50", que emite a NF-e no Omie.
// O pedido é achado por codigo_pedido_integracao = "PV-{idPPV}" (gravado no
// envio). A categoria (regra fiscal) é escolhida pelo usuário e aplicada via
// AlterarPedidoVenda antes de faturar.
// =============================================

export interface OmieDetItem {
  ide?: { codigo_item?: number; codigo_item_integracao?: string; simples_nacional?: string };
  produto?: {
    codigo_produto?: number; codigo?: string; descricao?: string; cfop?: string; ncm?: string;
    quantidade?: number; valor_unitario?: number; valor_total?: number; unidade?: string;
  };
  // Bloco fiscal cru do Omie (mantido inteiro pra reenviar sem perder campos).
  imposto?: Record<string, Record<string, unknown>>;
}

interface OmiePedidoConsulta {
  cabecalho?: { codigo_pedido?: number; numero_pedido?: string; etapa?: string; codigo_pedido_integracao?: string; codigo_cliente?: number };
  total_pedido?: { valor_total_pedido?: number; valor_mercadorias?: number };
  informacoes_adicionais?: { codigo_categoria?: string };
  det?: OmieDetItem[];
}

const codIntPV = (idPPV: string) => `PV-${idPPV}`;

/** Envio que falhou com "já cadastrado" ou resposta incerta: o pedido PV-<PPV> pode já
 *  estar na Omie. Adota se for do mesmo cliente, não cancelado e não faturado (molde da
 *  OS em lib/pos/omie.ts). Devolve null quando não há o que adotar — o chamador relança
 *  o erro original. Pedido de outro cliente/cancelado vira erro claro (não cria outro). */
async function adotarPedidoJaCriado(
  acc: OmieAccount, idPPV: string, nCodCli: number, erro: unknown,
): Promise<{ numero_pedido?: string; codigo_pedido?: number } | null> {
  const msg = erro instanceof Error ? erro.message : String(erro);
  const jaCadastrado = /j[aá]\s+cadastrad|Client-10[23]\b/i.test(msg);
  const incerto = !!(erro as { incerto?: boolean })?.incerto;
  if (!jaCadastrado && !incerto) return null;
  const ped = await consultarPedidoOmie(codIntPV(idPPV), acc);
  if (!ped?.cabecalho?.codigo_pedido) {
    if (jaCadastrado) {
      throw new Error(`A Omie diz que o pedido ${codIntPV(idPPV)} já existe, mas não foi possível consultá-lo agora. Nada foi criado de novo. Espere alguns segundos e envie outra vez.`);
    }
    return null; // incerto e não apareceu: o erro original já pede para conferir antes de refazer
  }
  const cab = ped.cabecalho;
  const info = (ped as unknown as { infoCadastro?: { cancelado?: string; faturado?: string } }).infoCadastro;
  const num = String(cab.numero_pedido || cab.codigo_pedido);
  if (Number(cab.codigo_cliente) !== Number(nCodCli)) {
    throw new Error(`Já existe na Omie o pedido nº ${num} com o código ${codIntPV(idPPV)}, mas de OUTRO cliente. Confira na Omie antes de enviar de novo.`);
  }
  if (info?.cancelado === "S" || info?.faturado === "S" || Number(cab.etapa || 0) >= 50) {
    throw new Error(`Já existe na Omie o pedido nº ${num} com o código ${codIntPV(idPPV)}, mas ele está ${info?.cancelado === "S" ? "cancelado" : "faturado"}. Confira na Omie antes de enviar de novo.`);
  }
  console.log(`[Omie PPV] ${idPPV}: pedido já estava na Omie (nº ${num}) — adotado, sem criar outro`);
  return { numero_pedido: cab.numero_pedido, codigo_pedido: cab.codigo_pedido };
}

// Consulta o Pedido de Venda no Omie por código de integração (ou por outra
// chave: { numero_pedido } / { codigo_pedido }). Devolve null se não existir
// naquela conta (a Omie responde faultstring nesse caso).
async function consultarPedidoOmie(codInt: string | Record<string, unknown>, acc: OmieAccount): Promise<OmiePedidoConsulta | null> {
  return (await consultarPedidoDet(codInt, acc)).pedido;
}

/** "não cadastrado" (o pedido não está nesta conta) × falha passageira (pausa, consumo redundante, rede) */
const ehNaoCadastrado = (msg: string) => /n[ãa]o\s+(cadastrad|encontrad|existe)|not\s+found/i.test(msg);
async function consultarPedidoDet(codInt: string | Record<string, unknown>, acc: OmieAccount): Promise<{ pedido: OmiePedidoConsulta | null; falha?: string }> {
  try {
    const r = await omieCall<{ pedido_venda_produto?: OmiePedidoConsulta }>(
      "/produtos/pedido/",
      "ConsultarPedido",
      typeof codInt === "string" ? { codigo_pedido_integracao: codInt } : codInt,
      acc.key,
      acc.secret,
    );
    return { pedido: r?.pedido_venda_produto || null };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { pedido: null, ...(ehNaoCadastrado(msg) ? {} : { falha: msg }) };
  }
}

const semZerosNum = (n: unknown) => String(n ?? "").trim().replace(/^0+(?=\d)/, "");

// Descobre em qual conta Omie o pedido do PPV vive. Usa omie_empresa (gravado no
// envio) e, como fallback pra pedidos antigos, sonda as duas contas.
// O pedido do PPV é o do NÚMERO gravado em pedidos.pedido_omie: depois de uma
// SUBSTITUIÇÃO (13/10/2026) o código "PV-<PPV>" continua no pedido cancelado e
// o novo só é achado pelo número — então o código só vale se o número bater.
export async function resolverContaDoPedido(
  idPPV: string,
  empresaSalva?: string | null,
  /** começar pelo nº do pedido: a prévia/conferência acabou de ler pelo código "PV-…" e a mesma consulta em
   *  seguida leva "consumo redundante" (item 3 de docs/omie-otimizacao-pos-ppv.md) */
  opts: { porNumero?: boolean } = {},
): Promise<{ acc: OmieAccount; pedido: OmiePedidoConsulta } | null> {
  const codInt = codIntPV(idPPV);
  const cab = await lerCabecalhoPPV(idPPV).catch(() => null);
  const numero = semZerosNum(cab?.pedido_omie);
  const contas = empresaSalva
    ? [getAccount(empresaSalva), ...OMIE_ACCOUNTS.filter((a) => a.name.toLowerCase() !== String(empresaSalva).toLowerCase())]
    : OMIE_ACCOUNTS;
  // achou: grava a empresa no PPV — da próxima vez vai direto na conta certa (236 de 245 PPVs
  // abertos estavam sem empresa em 28/10/2026 e cada busca errava na outra conta)
  const achou = async (acc: OmieAccount, pedido: OmiePedidoConsulta) => {
    naoEstaNaConta.delete(`${acc.name}|${idPPV}`);
    if (String(cab?.omie_empresa || "") !== acc.name) {
      await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", { omie_empresa: acc.name }).catch(() => {});
    }
    return { acc, pedido };
  };
  falhaAoResolver.delete(idPPV);
  let falha = "";
  for (const acc of contas) {
    // "não cadastrado" é ERRO para a Omie (10 seguidos travam o ConsultarPedido por 30 min — CASTRO, 28/10/2026):
    // conta onde o pedido não estava há pouco não é perguntada de novo
    const marca = `${acc.name}|${idPPV}`;
    if ((naoEstaNaConta.get(marca) ?? 0) > Date.now()) continue;
    // PPV-0570 (13/11/2026): uma pausa da Omie virava "não está na conta" por 10 min e a conferência dizia
    // "Não achei este pedido no Omie" com o pedido lá. Só marca a conta quando a Omie disse "não cadastrado".
    let passageira = "";
    const consultar = async (p: string | Record<string, unknown>) => {
      const r = await consultarPedidoDet(p, acc);
      if (r.falha) passageira = r.falha;
      return r.pedido;
    };
    if (opts.porNumero && numero) {
      const primeiro = await consultar({ numero_pedido: numero });
      if (primeiro) return achou(acc, primeiro);
    }
    const pedido = await consultar(codInt);
    if (pedido && (!numero || semZerosNum(pedido.cabecalho?.numero_pedido) === numero)) return achou(acc, pedido);
    if (numero) {
      const porNumero = await consultar({ numero_pedido: numero });
      if (porNumero) return achou(acc, porNumero);
    }
    if (passageira) falha = passageira;
    else naoEstaNaConta.set(marca, Date.now() + NAO_ESTA_NA_CONTA_MS);
  }
  if (falha) falhaAoResolver.set(idPPV, falha);
  return null;
}
/** a última busca do pedido não achou porque a Omie falhou (e não porque o pedido não existe) */
const falhaAoResolver = new Map<string, string>();
export function falhaAoResolverPedido(idPPV: string): string | null { return falhaAoResolver.get(idPPV) || null; }
const NAO_ESTA_NA_CONTA_MS = 10 * 60_000;
const naoEstaNaConta = new Map<string, number>();

/** Chamada ao Omie na conta do pedido (usada pela substituição de pedido/OS). */
export function omieNaConta<T>(acc: OmieAccount, endpoint: string, call: string, param: Record<string, unknown>): Promise<T> {
  return omieCall<T>(endpoint, call, param, acc.key, acc.secret);
}
export { consultarPedidoOmie, getAccount };
export type { OmieAccount, OmiePedidoConsulta };

// Lê o pedido do PPV no Supabase (id_pedido, pedido_omie, omie_empresa, faturado).
async function lerCabecalhoPPV(idPPV: string): Promise<Record<string, unknown> | null> {
  const res = await supabaseFetch<Record<string, unknown>[]>(
    `${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}&select=id_pedido,pedido_omie,omie_empresa,faturado_omie_em,Tipo_Pedido,Id_Os&limit=1`,
  );
  return res && res.length ? res[0] : null;
}

export interface PrevisaoFaturamento {
  ok: boolean;
  erro?: string;
  jaFaturado?: boolean;
  etapaAtual?: string;
  categoriaAtual?: string | null;
  total?: number;
  empresa?: string;
  itens?: Array<{ descricao: string; quantidade: number; valorUnitario: number; valorTotal: number }>;
}

// Preview seguro (NÃO emite nada): consulta o pedido no Omie e devolve itens,
// total, etapa atual e categoria atual, pra confirmação antes de faturar.
export async function simularFaturamentoPPV(idPPV: string): Promise<PrevisaoFaturamento> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { ok: false, erro: "PPV não encontrado." };
  if (!cab.pedido_omie) return { ok: false, erro: "Este PPV ainda não foi enviado ao Omie." };
  if (String(cab.Tipo_Pedido || "Pedido") === "Remessa") return { ok: false, erro: "Remessa não é faturada." };

  const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
  if (!achado) return { ok: false, erro: "Pedido não encontrado no Omie (ConsultarPedido)." };

  const { acc, pedido } = achado;
  const etapa = String(pedido.cabecalho?.etapa || "");
  const jaFaturado = !!cab.faturado_omie_em || (Number(etapa) >= Number(OMIE_ETAPA_FATURADO));
  const itens = (pedido.det || []).map((d) => ({
    descricao: String(d.produto?.descricao || ""),
    quantidade: Number(d.produto?.quantidade || 0),
    valorUnitario: Number(d.produto?.valor_unitario || 0),
    valorTotal: Number(d.produto?.valor_total || (Number(d.produto?.quantidade || 0) * Number(d.produto?.valor_unitario || 0))),
  }));
  return {
    ok: true,
    jaFaturado,
    etapaAtual: etapa,
    categoriaAtual: pedido.informacoes_adicionais?.codigo_categoria || null,
    total: Number(pedido.total_pedido?.valor_total_pedido || 0),
    empresa: acc.name,
    itens,
  };
}

export interface ResultadoFaturamentoPPV {
  sucesso: boolean;
  erro?: string;
  jaFaturado?: boolean;
  pendente?: boolean; // faturamento acionado no Omie, mas NF-e ainda não autorizada
  aguardandoSefaz?: boolean; // faturado (Concluída), NF-e ainda em autorização na SEFAZ
  numeroPedido?: string;
  nfNumero?: string | null;
  etapa?: string;
  empresa?: string;
}

// Nº "limpo" da NF a partir do bloco ide da NF (sem zeros à esquerda).
function numeroNfDe(nf: Record<string, unknown> | null): string | undefined {
  const ide = (nf?.ide || {}) as Record<string, string>;
  const n = String(ide.nNF || "").replace(/^0+/, "");
  return n || (ide.nNF ? String(ide.nNF) : undefined);
}

// Fatura o Pedido de Venda no Omie: (opcional) troca a categoria e avança a
// etapa pra "50" (emite a NF-e). Idempotente/anti-duplicidade via etapa atual.
async function faturarPPVNoOmieSemPausa(
  idPPV: string,
  opts: {
    categoria?: string;
    /** pedido que quem chamou ACABOU de ler no Omie (a OS grava as parcelas e fatura em seguida) — não procura de novo */
    jaLido?: { acc: OmieAccount; pedido: OmiePedidoConsulta };
    /** parcelas que quem chamou acabou de gravar: o acerto do CST regrava as parcelas e o `jaLido` é de antes delas */
    parcelas?: { codigo_parcela: string; qtde_parcelas: number; lista_parcelas?: unknown };
  } = {},
): Promise<ResultadoFaturamentoPPV> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { sucesso: false, erro: "PPV não encontrado." };
  if (!cab.pedido_omie) return { sucesso: false, erro: "Este PPV ainda não foi enviado ao Omie." };
  if (String(cab.Tipo_Pedido || "Pedido") === "Remessa") return { sucesso: false, erro: "Remessa não é faturada." };
  if (cab.faturado_omie_em) return { sucesso: false, jaFaturado: true, erro: "Este pedido já foi faturado." };

  // Peça "não gerar cobrança" não fatura junto: desmarcar ou separar em remessa (vale para PPV e OS)
  {
    const det = await buscarPPVPorId(idPPV);
    const { itensSemCobrancaAtivos, avisoSemCobranca } = await import("./sem-cobranca-regras");
    const marcadas = det ? itensSemCobrancaAtivos(det) : [];
    if (marcadas.length) return { sucesso: false, erro: avisoSemCobranca(idPPV, marcadas.length) };
  }

  const achado = opts.jaLido || await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null, { porNumero: true });
  if (!achado) return { sucesso: false, erro: "Pedido não encontrado no Omie (ConsultarPedido)." };
  const { acc, pedido } = achado;
  const codInt = String(pedido.cabecalho?.codigo_pedido_integracao || "");
  const chavePedido = pedido.cabecalho?.codigo_pedido ? { codigo_pedido: pedido.cabecalho.codigo_pedido } : { codigo_pedido_integracao: codIntPV(idPPV) };

  // Anti-duplicidade: se o pedido já está na etapa de faturamento (50), só é
  // "faturado" DE VERDADE se a NF-e existir. Etapa 50 SEM NF = emissão falhou /
  // pendente — NÃO marca faturado (era esse o bug: marcava sem checar a NF).
  const etapaAtual = String(pedido.cabecalho?.etapa || "");
  if (Number(etapaAtual) >= Number(OMIE_ETAPA_FATURADO)) {
    const nfExist = await buscarNFdoPedido(acc, Number(pedido.cabecalho?.codigo_pedido) || 0, Number(pedido.cabecalho?.codigo_cliente) || undefined, String(cab.faturado_omie_em || "") || undefined);
    if (nfExist) {
      const numeroNf = numeroNfDe(nfExist);
      await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", {
        faturado_omie_em: new Date().toISOString(), status: "Concluída", omie_empresa: acc.name, nf_numero: numeroNf || null,
      });
    avisarPosVendas(idPPV);
      // faturado por fora (direto no Omie) e o portal só carimbou agora — as
      // unidades rastreadas liberadas também precisam ser aplicadas
      try { await aplicarUnidadesDoPPV(idPPV, { origem: "faturamento", pedidoOmie: String(pedido.cabecalho?.numero_pedido || cab.pedido_omie || "") }); } catch { /* best-effort */ }
      return { sucesso: true, jaFaturado: true, numeroPedido: String(pedido.cabecalho?.numero_pedido || cab.pedido_omie || ""), etapa: etapaAtual, empresa: acc.name, nfNumero: numeroNf || null };
    }
    console.error(`[Omie PPV faturar] ${idPPV}: etapa ${etapaAtual} SEM NF-e — não marco faturado.`);
    return { sucesso: false, pendente: true, empresa: acc.name, erro: `O pedido está na etapa ${etapaAtual} (faturamento) no Omie, mas a NF-e não foi autorizada. Verifique o erro fiscal no Omie e reemita (ou volte o pedido pra etapa anterior e refature).` };
  }

  try {
    // 0) peças no CST 60 com consumo final (o Omie troca para 51 sozinho)
    const cst = await garantirCst60(acc, chavePedido, opts.parcelas, pedido);
    if (cst.erro) return { sucesso: false, empresa: acc.name, erro: `Não consegui deixar as peças no CST 60 antes de faturar: ${cst.erro}` };

    // 1) Troca a categoria (regra fiscal) se veio uma diferente da atual.
    const categoria = String(opts.categoria || "").trim();
    if (categoria && categoria !== (pedido.informacoes_adicionais?.codigo_categoria || "")) {
      await omieCall(
        "/produtos/pedido/",
        "AlterarPedidoVenda",
        { cabecalho: chavePedido, informacoes_adicionais: { codigo_categoria: categoria } },
        acc.key,
        acc.secret,
      );
    }

    // cCodIntPed vazio o Omie recusa ("tag [cCodIntPed] incorreto") — pedido duplicado no Omie não tem código
    // de integração (PPV-0359, pedido 7816, 23/10/2026): só vai quando existe.
    // 2) FATURA de verdade: FaturarPedidoVenda no endpoint /produtos/pedidovendafat/.
    //    É ESTE método que roda o faturador e EMITE a NF-e (o TrocarEtapaPedido só
    //    mudava a fase, sem emitir). Precisa do nCodPed (código interno do pedido).
    const nCodPed = Number(pedido.cabecalho?.codigo_pedido) || 0;
    if (!nCodPed) return { sucesso: false, erro: "Não consegui o código interno do pedido no Omie (nCodPed) pra faturar.", empresa: acc.name };

    // 1b) ValidarPedidoVenda: o próprio Omie diz se o pedido PODE faturar (CFOP vazio, parcela vencida…) — não
    //     emite nada. O FaturarPedidoVenda RESPONDE "ok" mesmo quando recusa (cCodStatus "1" no corpo) e o portal
    //     marcava faturado sem NF-e (PPV-0505 pedido 7808 e PPV-0526 pedido 7796, 20–22/10/2026).
    try {
      const v = await omieCall<Record<string, unknown>>("/produtos/pedidovendafat/", "ValidarPedidoVenda", { nCodPed }, acc.key, acc.secret);
      if (statusOmieErro(v)) return { sucesso: false, empresa: acc.name, erro: `O Omie não deixa faturar este pedido: ${descricaoOmie(v)}` };
    } catch (e) {
      // validação sem resposta não impede: o FaturarPedidoVenda e a conferência abaixo seguram
      console.warn(`[Omie PPV faturar] ${idPPV}: ValidarPedidoVenda falhou: ${e instanceof Error ? e.message : e}`);
    }

    try {
      const resp = await omieCall<Record<string, unknown>>(
        "/produtos/pedidovendafat/", "FaturarPedidoVenda",
        { nCodPed, ...(codInt ? { cCodIntPed: codInt } : {}) }, acc.key, acc.secret,
      );
      console.log(`[Omie PPV faturar] ${idPPV}: FaturarPedidoVenda ->`, JSON.stringify(resp).slice(0, 250));
      if (statusOmieErro(resp)) return { sucesso: false, empresa: acc.name, erro: `O Omie recusou o faturamento: ${descricaoOmie(resp)}` };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[Omie PPV faturar] ${idPPV}: FaturarPedidoVenda FALHOU: ${msg}`);
      // SEM RESPOSTA não é recusa (item 9 do doc da otimização): a NF-e PODE ter saído. Espera, confere a etapa
      // no Omie (por outra chave) e só diz "recusou" quando o Omie recusou de verdade.
      if (/sem resposta|incert|AbortError|timeout/i.test(`${e instanceof Error ? e.name : ""} ${msg}`)) {
        await new Promise((ok) => setTimeout(ok, 10_000));
        const depois = await consultarPedidoOmie({ codigo_pedido: nCodPed }, acc).catch(() => null);
        if (!depois || Number(depois.cabecalho?.etapa || 0) < Number(OMIE_ETAPA_FATURADO)) {
          return { sucesso: false, pendente: true, empresa: acc.name, erro: "O Omie não respondeu ao faturar e ainda não dá para saber se a NF-e saiu. NÃO fature de novo agora: confira em alguns minutos (o portal confere sozinho e avisa)." };
        }
        // foi para a etapa de faturamento: segue como faturado (a NF-e vem da SEFAZ)
      } else {
        return { sucesso: false, empresa: acc.name, erro: `O Omie recusou o faturamento: ${msg}` };
      }
    }

    // 3) FaturarPedidoVenda foi ACEITO → o Omie está emitindo. Marca "Concluída"
    //    JÁ (otimista) e tenta pegar o nº da NF numa consulta rápida (SEM poll
    //    longo, pra fechar o modal na hora). Se a SEFAZ ainda não devolveu o nº,
    //    fica "aguardando" e o número/DANFE são preenchidos depois (aba SEFAZ /
    //    botão Atualizar).
    // A resposta do FaturarPedidoVenda sozinha não prova nada: confere no Omie (~20 s) que o pedido foi para
    // faturado. Sem isso NÃO marca — o pedido fica "pendente" e a próxima tentativa acha o estado real.
    let confirmado = false;
    // chave diferente em cada consulta: a mesma chamada repetida em segundos dá "consumo redundante"
    // (23/10/2026) começa pelo nº do pedido — o garantirCst60 pode ter acabado de ler pelo codigo_pedido — e
    // espera menos (1,5 + 4 + 8 s em vez de 3 + 6 + 10 s); pedido duplicado não tem código de integração.
    const chaves: Record<string, unknown>[] = [{ numero_pedido: String(pedido.cabecalho?.numero_pedido || cab.pedido_omie || "") }, { codigo_pedido: nCodPed },
      codInt ? { codigo_pedido_integracao: codInt } : { numero_pedido: String(pedido.cabecalho?.numero_pedido || cab.pedido_omie || "") }];
    for (const [i, ms] of [1500, 4000, 8000].entries()) {
      await new Promise((ok) => setTimeout(ok, ms));
      const depois = await consultarPedidoOmie(chaves[i], acc).catch(() => null);
      const info = (depois as unknown as { infoCadastro?: { faturado?: string } } | null)?.infoCadastro;
      if (depois && (Number(depois.cabecalho?.etapa || 0) >= Number(OMIE_ETAPA_FATURADO) || info?.faturado === "S")) { confirmado = true; break; }
    }
    if (!confirmado) {
      await registrarLog(idPPV, `FaturarPedidoVenda aceito, mas o pedido nº ${String(pedido.cabecalho?.numero_pedido || cab.pedido_omie || "")} continua sem faturar no Omie — NÃO marcado como faturado.`);
      return { sucesso: false, pendente: true, empresa: acc.name, erro: "O Omie aceitou o pedido de faturamento, mas o pedido ainda não aparece faturado lá. Não marquei como faturado: confira no Omie em alguns minutos — se continuar aberto, veja o erro no pedido e fature de novo." };
    }

    const numeroPedido = String(pedido.cabecalho?.numero_pedido || cab.pedido_omie || "");
    const codigoClienteInterno = Number(pedido.cabecalho?.codigo_cliente) || undefined;
    const nf = await buscarNFdoPedido(acc, nCodPed, codigoClienteInterno); // 1 tentativa rápida
    const numeroNf = nf ? numeroNfDe(nf) : undefined;

    await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", {
      faturado_omie_em: new Date().toISOString(),
      status: "Concluída", // faturado = concluído (o auto-sync respeita "Concluída")
      categoria_faturamento: categoria || (pedido.informacoes_adicionais?.codigo_categoria || null),
      omie_empresa: acc.name,
      ...(numeroNf ? { nf_numero: numeroNf } : {}),
    });
    avisarPosVendas(idPPV);
    await registrarLog(idPPV, `Faturado no Omie (FaturarPedidoVenda) — pedido nº ${numeroPedido}${numeroNf ? `, NF-e ${numeroNf}` : " (NF-e em autorização na SEFAZ)"} (${acc.name}). PPV concluída.`);

    // NF-e emitida (FaturarPedidoVenda aceito): aplica as unidades rastreadas
    // LIBERADAS deste PPV (gravando o preço de venda); reservas nunca
    // liberadas viram alerta. Best-effort — a NF já saiu, falha aqui não
    // desfaz nada; sobras ficam visíveis na conferência liberado × faturado.
    try { await aplicarUnidadesDoPPV(idPPV, { origem: "faturamento", pedidoOmie: numeroPedido }); } catch { /* best-effort */ }

    return { sucesso: true, numeroPedido, etapa: OMIE_ETAPA_FATURADO, empresa: acc.name, nfNumero: numeroNf || null, aguardandoSefaz: !numeroNf };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Omie PPV faturar] ${idPPV}: ${msg}`);
    return { sucesso: false, erro: msg, empresa: acc.name };
  }
}

// =============================================
// CANCELAMENTO DO PEDIDO DE VENDA
// Cancela o pedido no Omie (CancelarPedidoVenda no /produtos/pedidovendafat/) e
// marca a PPV como "Cancelada" com o motivo. Se o PPV nunca foi enviado ao Omie,
// só marca no portal. O motivo é obrigatório (pedido antes de tudo na UI).
// =============================================
export async function cancelarPedidoVendaOmie(
  idPPV: string, motivo: string, userName?: string,
): Promise<{ sucesso: boolean; erro?: string; empresa?: string }> {
  const mot = String(motivo || "").trim();
  if (!mot) return { sucesso: false, erro: "Informe o motivo do cancelamento." };

  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { sucesso: false, erro: "PPV não encontrado." };
  const { bloqueioCancelamento, falhaNaResposta } = await import("./cancelamento");
  const jaFaturado = bloqueioCancelamento({ faturadoEm: (cab.faturado_omie_em as string) || null });
  if (jaFaturado) return { sucesso: false, erro: jaFaturado };

  let empresa: string | undefined;
  // Se já existe no Omie, cancela lá primeiro (se falhar, NÃO marca cancelado aqui).
  if (cab.pedido_omie) {
    const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
    if (!achado) return { sucesso: false, erro: "Pedido não encontrado no Omie (ConsultarPedido)." };
    const { acc, pedido } = achado;
    empresa = acc.name;
    const nCodPed = Number(pedido.cabecalho?.codigo_pedido) || 0;
    if (!nCodPed) return { sucesso: false, empresa, erro: "Não consegui o código interno do pedido no Omie (nCodPed)." };
    const faturadoLa = bloqueioCancelamento({ etapaOmie: pedido.cabecalho?.etapa });
    if (faturadoLa) return { sucesso: false, empresa, erro: faturadoLa };
    try {
      const resp = await omieCall<Record<string, unknown>>(
        "/produtos/pedidovendafat/", "CancelarPedidoVenda",
        { nCodPed, ...(pedido.cabecalho?.codigo_pedido_integracao ? { cCodIntPed: String(pedido.cabecalho.codigo_pedido_integracao) } : {}) }, acc.key, acc.secret,
      );
      console.log(`[Omie PPV cancelar] ${idPPV}: CancelarPedidoVenda ->`, JSON.stringify(resp).slice(0, 200));
      // a Omie responde 200 com cCodStatus ≠ "0" quando recusa: aí NÃO marca cancelado aqui
      const recusa = falhaNaResposta(resp as { cCodStatus?: unknown; cDescStatus?: unknown });
      if (recusa) return { sucesso: false, empresa, erro: `O Omie recusou o cancelamento: ${recusa}` };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[Omie PPV cancelar] ${idPPV}: CancelarPedidoVenda FALHOU: ${msg}`);
      return { sucesso: false, empresa, erro: `O Omie recusou o cancelamento: ${msg}` };
    }
  }

  // Marca a PPV como Cancelada no portal (com o motivo).
  await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", {
    status: "Cancelada", motivo_cancelamento: mot,
  });
  await registrarLog(idPPV, `Pedido cancelado${cab.pedido_omie ? " no Omie" : ""} — motivo: ${mot} (${userName || "?"}).`);
  return { sucesso: true, empresa };
}

// =============================================
// COMUNICAÇÃO COM A SEFAZ (aba do pedido faturado)
// A API do Omie NÃO expõe o log literal "Comunicação com a SEFAZ" da tela dele.
// O que dá pra ler é a NF-e via /produtos/nfconsultar/ ListarNF: nº, série,
// chave de acesso, emissão, ambiente, id interno (p/ DANFE) e a ligação com o
// pedido (compl.nIdPedido = cabecalho.codigo_pedido). A partir disso montamos
// uma linha do tempo de eventos no mesmo estilo do Omie. Cacheamos em
// pedidos.nf_sefaz (jsonb) pra não bater no Omie toda vez que a aba abre.
// =============================================

export interface EventoSefaz { data: string; hora: string; descricao: string; usuario: string; ok: boolean }
export interface ComunicacaoSefaz {
  faturado: boolean;
  semNF?: boolean;
  numero?: string; serie?: string; modelo?: string; chave?: string;
  nCodNF?: number; nIdPedido?: number; ambiente?: "producao" | "homologacao";
  emitidaEm?: string; canceladaEm?: string; denegada?: boolean;
  empresa?: string;
  /** PPV que foi como REMESSA (OS interna): a nota é a NF-e de remessa */
  remessa?: boolean; numeroRemessa?: string; danfeUrl?: string;
  eventos: EventoSefaz[];
  atualizadoEm?: string;
  erro?: string;
  /** nº do protocolo da SEFAZ: só existe quando a nota foi AUTORIZADA de verdade */
  protocolo?: string;
  /** a SEFAZ recusou a nota (a chave existe, mas a nota não vale) — motivo em motivoRejeicao */
  rejeitada?: boolean;
  motivoRejeicao?: string;
  /** nota criada no Omie, mas a SEFAZ ainda não respondeu */
  aguardandoSefaz?: boolean;
}

/**
 * Situação REAL da NF-e na SEFAZ, pelo StatusPedido (/produtos/pedido/).
 * A chave de acesso o Omie cria ANTES de transmitir — nota rejeitada também tem chave.
 * O que prova a autorização é o PROTOCOLO (> 0). Sem protocolo e com mensagem = rejeitada.
 * (11/12/2026: NF-e 8681–8684 rejeitadas — 999 / 806 CEST — apareciam como "emitida" e o
 * Imprimir abria /none.)
 */
async function situacaoSefazDoPedido(acc: OmieAccount, codigoPedido: number, numeroNF?: string): Promise<
  { autorizada: boolean; rejeitada: boolean; motivo?: string; protocolo?: string; numero?: string; dataFatura?: string; horaFatura?: string } | null
> {
  try {
    const r = await omieCall<{ ListaNfe?: Array<Record<string, unknown>> }>("/produtos/pedido/", "StatusPedido", { codigo_pedido: codigoPedido }, acc.key, acc.secret);
    const lista = r?.ListaNfe || [];
    const sem0 = (x: unknown) => String(x ?? "").replace(/^0+(?=\d)/, "");
    const nf = (numeroNF ? lista.find((n) => sem0(n.numero_nfe) === sem0(numeroNF)) : null) || lista[lista.length - 1];
    if (!nf) return null;
    const protocolo = Number(nf.protocolo) || 0;
    const msgs = (Array.isArray(nf.mensagens) ? nf.mensagens : []) as Array<{ cCodigo?: string; cDescricao?: string }>;
    const motivo = msgs.map((m) => [m.cCodigo, m.cDescricao].filter(Boolean).join(" - ")).filter(Boolean).join(" · ") || undefined;
    // status_nfe "ENV" = retransmitida, esperando a SEFAZ (a mensagem da rejeição antiga continua na lista)
    const enviando = /^[a-z]+$/i.test(String(nf.status_nfe || ""));
    return {
      autorizada: protocolo > 0,
      rejeitada: protocolo <= 0 && !!motivo && !enviando,
      motivo, protocolo: protocolo > 0 ? String(protocolo) : undefined,
      numero: sem0(nf.numero_nfe) || undefined, dataFatura: String(nf.data_fatura || "") || undefined, horaFatura: String(nf.hora_fatura || "") || undefined,
    };
  } catch (e) {
    console.error(`[Omie SEFAZ] StatusPedido (${acc.name}, pedido ${codigoPedido}): ${(e as Error).message}`);
    return null;
  }
}

// Data DD/MM/YYYY a partir de uma referência ISO (ou agora) + offset em dias.
function brDataOffset(refISO: string | undefined, dias: number): string {
  const base = refISO ? new Date(refISO) : new Date();
  const d = new Date(base.getTime() + dias * 86400000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// Acha a NF-e do pedido (por compl.nIdPedido). ATENÇÃO: o ListarNF devolve da NF
// mais ANTIGA pra mais nova — sem filtro, a página 1 traz notas de anos atrás.
// Por isso filtramos por uma JANELA de data (ao redor do faturamento) + cliente.
export async function buscarNFdoPedido(acc: OmieAccount, codigoPedido: number, codigoCliente?: number, refDataISO?: string): Promise<Record<string, unknown> | null> {
  const param: Record<string, unknown> = {
    pagina: 1, registros_por_pagina: 100, tpNF: 1, apenas_importado_api: "N",
    dEmiInicial: brDataOffset(refDataISO, -7), dEmiFinal: brDataOffset(refDataISO, +3),
  };
  if (codigoCliente) param.nIdCliente = codigoCliente; // filtra pelo cliente (bem menos NFs)
  try {
    const r = await omieCall<Record<string, unknown>>("/produtos/nfconsultar/", "ListarNF", param, acc.key, acc.secret);
    const lista = (r?.nfCadastro || r?.nf_cadastro || r?.nota_fiscal || r?.lista || r?.cadastros || []) as Record<string, unknown>[];
    const achada = lista.find((nf) => Number((nf?.compl as Record<string, unknown>)?.nIdPedido) === Number(codigoPedido));
    return achada || null;
  } catch (e) {
    console.error(`[Omie SEFAZ] ListarNF (${acc.name}, pedido ${codigoPedido}): ${(e as Error).message}`);
    return null;
  }
}

function montarComunicacao(nf: Record<string, unknown>, empresa: string): ComunicacaoSefaz {
  const ide = (nf.ide || {}) as Record<string, string>;
  const compl = (nf.compl || {}) as Record<string, unknown>;
  const info = (nf.info || {}) as Record<string, string>;
  const numero = String(ide.nNF || "").replace(/^0+/, "") || String(ide.nNF || "");
  const serie = String(ide.serie || "");
  const chave = String(compl.cChaveNFe || "");
  const denegada = String(ide.cDeneg || "N") === "S";
  const ambiente: "producao" | "homologacao" = String(ide.tpAmb) === "1" ? "producao" : "homologacao";
  const usuario = "Integração";
  const eventos: EventoSefaz[] = [];

  // Emissão da NF-e
  if (ide.dEmi) eventos.push({ data: ide.dEmi, hora: ide.hEmi || "", descricao: `NF-e ${numero} emitida (série ${serie}, modelo ${ide.mod || "55"}).`, usuario, ok: true });
  // Autorização (implícita: tem chave de acesso e não foi denegada)
  if (chave && !denegada) eventos.push({ data: ide.dReg || info.dInc || ide.dEmi || "", hora: info.hInc || ide.hEmi || "", descricao: `NF-e ${numero} autorizada. Chave: ${chave}`, usuario, ok: true });
  if (denegada) eventos.push({ data: ide.dReg || ide.dEmi || "", hora: ide.hEmi || "", descricao: `NF-e ${numero} DENEGADA pela SEFAZ.`, usuario, ok: false });
  // Cancelamento (só quando há indício real de cancelamento)
  const cancelada = String(ide.dCan || "") && String(nf.nfStatus || "").toUpperCase().includes("CANCEL");
  if (cancelada) eventos.push({ data: String(ide.dCan), hora: "", descricao: `NF-e ${numero} cancelada.`, usuario, ok: false });
  // Aviso de ambiente de teste (homologação não vale fiscalmente)
  if (ambiente === "homologacao") eventos.push({ data: ide.dEmi || "", hora: ide.hEmi || "", descricao: "Emitida em ambiente de HOMOLOGAÇÃO (teste — sem valor fiscal).", usuario, ok: false });

  // Ordena por data+hora desc (mais recente no topo, como o Omie)
  const chaveOrd = (e: EventoSefaz) => {
    const [d, m, a] = (e.data || "").split("/");
    return `${a || "0000"}${m || "00"}${d || "00"}${(e.hora || "").replace(/\D/g, "")}`;
  };
  eventos.sort((x, y) => chaveOrd(y).localeCompare(chaveOrd(x)));

  return {
    faturado: true,
    numero, serie, modelo: String(ide.mod || "55"), chave,
    nCodNF: Number(compl.nIdNF) || undefined, nIdPedido: Number(compl.nIdPedido) || undefined,
    ambiente, emitidaEm: ide.dEmi ? `${ide.dEmi} ${ide.hEmi || ""}`.trim() : undefined,
    canceladaEm: cancelada ? String(ide.dCan) : undefined, denegada,
    empresa, eventos, atualizadoEm: new Date().toISOString(),
  };
}

// Retorna a comunicação com a SEFAZ do PPV. Cache-first (pedidos.nf_sefaz);
// com refresh=true (ou sem cache) consulta o Omie e regrava o cache.
export async function obterComunicacaoSefaz(idPPV: string, opts: { refresh?: boolean } = {}): Promise<ComunicacaoSefaz> {
  // Cache-first. Se a coluna nf_sefaz ainda não existe (SQL não rodado), o select
  // com nf_sefaz dá 400 — nesse caso refaz SEM a coluna e segue (sem cache).
  const base = `id_pedido,pedido_omie,omie_empresa,faturado_omie_em,Tipo_Pedido`;
  let temColunaCache = true;
  let rows: Record<string, unknown>[] | null = null;
  try {
    rows = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}&select=${base},nf_sefaz&limit=1`,
    );
  } catch (e) {
    if (/nf_sefaz/.test((e as Error).message)) {
      temColunaCache = false;
      console.warn(`[Omie SEFAZ] coluna nf_sefaz ausente — rode sql/ppv-nf-sefaz.sql (segue sem cache).`);
      rows = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}&select=${base}&limit=1`,
      );
    } else { throw e; }
  }
  const cab = rows?.[0];
  if (!cab) return { faturado: false, eventos: [], erro: "PPV não encontrado." };
  if (!cab.pedido_omie) return { faturado: false, eventos: [], erro: "Este PPV ainda não foi enviado ao Omie." };

  if (String(cab.Tipo_Pedido || "") === "Remessa") {
    const r = await statusRemessaPPV(idPPV, cab.omie_empresa as string | null);
    if (!r) return { faturado: false, remessa: true, eventos: [], erro: "Remessa não encontrada no Omie." };
    const nfs = r.st.ListaNfe || [];
    const nf = nfs[nfs.length - 1];
    const sem0 = (x: unknown) => String(x || "").replace(/^0+(?=\d)/, "");
    const iso = (d?: string) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || "")); return m ? `${m[3]}-${m[2]}-${m[1]}T12:00:00-03:00` : undefined; };
    return {
      faturado: r.st.faturada === "S" && !!nf, remessa: true, numeroRemessa: sem0(r.st.cNumeroRemessa), empresa: r.acc.name,
      ...(nf ? { numero: sem0(nf.cNumNFe), chave: nf.cChaveNFe, emitidaEm: iso(nf.dtEmissao), danfeUrl: nf.cDanfe } : { semNF: true }),
      ...(r.st.cancelada === "S" ? { canceladaEm: new Date().toISOString() } : {}),
      eventos: [], atualizadoEm: new Date().toISOString(),
    };
  }

  // cache só vale para nota CONFERIDA como autorizada (tem protocolo). Rejeitada / aguardando /
  // cache antigo (sem protocolo) consulta o Omie de novo — assim pega a retransmissão.
  const cache = cab.nf_sefaz && typeof cab.nf_sefaz === "object" ? cab.nf_sefaz as unknown as ComunicacaoSefaz : null;
  if (!opts.refresh && cache && (cache.protocolo || cache.canceladaEm)) return cache;

  const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
  if (!achado) return { faturado: false, eventos: [], erro: "Pedido não encontrado no Omie (ConsultarPedido)." };
  const { acc, pedido } = achado;
  const etapa = String(pedido.cabecalho?.etapa || "");
  const faturado = Number(etapa) >= Number(OMIE_ETAPA_FATURADO) || !!cab.faturado_omie_em;
  const codigoPedido = Number(pedido.cabecalho?.codigo_pedido) || 0;
  const codigoCliente = Number(pedido.cabecalho?.codigo_cliente) || undefined;

  if (!faturado) return { faturado: false, semNF: true, empresa: acc.name, eventos: [] };

  const nf = codigoPedido ? await buscarNFdoPedido(acc, codigoPedido, codigoCliente, String(cab.faturado_omie_em || "") || undefined) : null;
  if (!nf) {
    const semNF: ComunicacaoSefaz = { faturado: true, semNF: true, empresa: acc.name, eventos: [], atualizadoEm: new Date().toISOString(), erro: "Faturado, mas não localizei a NF-e no Omie (ListarNF)." };
    return semNF;
  }

  const com = montarComunicacao(nf, acc.name);
  // situação real na SEFAZ (protocolo / rejeição). Se o Omie não responder, fica como antes, sem cachear.
  const sit = codigoPedido ? await situacaoSefazDoPedido(acc, codigoPedido, com.numero) : null;
  if (!sit) return com;
  if (sit.autorizada) {
    com.protocolo = sit.protocolo;
  } else {
    // tira o "autorizada" que o montarComunicacao deduziu só pela chave
    com.eventos = com.eventos.filter((e) => !/ autorizada\./.test(e.descricao));
    if (sit.rejeitada) {
      com.rejeitada = true; com.motivoRejeicao = sit.motivo;
      com.eventos.unshift({ data: "", hora: "", descricao: `NF-e ${com.numero} REJEITADA pela SEFAZ: ${sit.motivo}. Transmita de novo no Omie (pedido ${String(cab.pedido_omie).replace(/^0+(?=\d)/, "")}).`, usuario: "SEFAZ", ok: false });
    } else {
      com.aguardandoSefaz = true;
      com.eventos.unshift({ data: "", hora: "", descricao: `NF-e ${com.numero} aguardando a autorização da SEFAZ.`, usuario: "SEFAZ", ok: false });
    }
  }
  // Cacheia — best-effort. Se a coluna nf_sefaz não existe, grava só o nf_numero.
  try {
    await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH",
      temColunaCache ? { nf_sefaz: com, nf_numero: com.numero || null } : { nf_numero: com.numero || null },
    );
  } catch (e) {
    console.error(`[Omie SEFAZ] cache nf_sefaz (${idPPV}): ${(e as Error).message}`);
  }
  return com;
}

// URL temporária do DANFE (PDF) a partir do nCodNF (compl.nIdNF).
export async function obterUrlDanfePPV(idPPV: string): Promise<{ url: string } | { erro: string }> {
  const com = await obterComunicacaoSefaz(idPPV);
  if (com.remessa) return com.danfeUrl ? { url: com.danfeUrl } : { erro: com.erro || "A remessa ainda não tem NF-e." };
  if (!com.nCodNF) return { erro: com.erro || "Sem NF-e para gerar o DANFE." };
  if (com.rejeitada) return { erro: `A NF-e ${com.numero} foi REJEITADA pela SEFAZ (${com.motivoRejeicao}). Não existe PDF: transmita a nota de novo no Omie.` };
  if (com.aguardandoSefaz) return { erro: `A NF-e ${com.numero} ainda está aguardando a autorização da SEFAZ. Tente de novo em alguns minutos.` };
  // A nota já diz de qual empresa é: não precisa achar o PEDIDO de novo no Omie
  // (13/10/2026: PPV-0518 da Castro dava "Pedido não encontrado" com a NF-e 9360 emitida).
  let accNF: OmieAccount | null = com.empresa ? getAccount(com.empresa) : null;
  if (!accNF) {
    const achado = await resolverContaDoPedido(idPPV, null);
    if (!achado) return { erro: "Não consegui descobrir de qual empresa é a nota no Omie." };
    accNF = achado.acc;
  }
  try {
    const r = await omieCall<Record<string, unknown>>("/produtos/notafiscalutil/", "GetUrlDanfe", { nCodNF: com.nCodNF }, accNF.key, accNF.secret);
    const url = (r?.cUrlDanfe || r?.cUrlDANFE || r?.url) as string | undefined;
    // sem PDF o Omie responde a palavra "none" (não vazio) — virava o endereço /none
    if (!url || !/^https?:\/\//i.test(String(url))) return { erro: `O Omie ainda não gerou o PDF da NF-e ${com.numero || ""}. Tente de novo em alguns minutos.`.replace("  ", " ") };
    return { url: String(url) };
  } catch (e) {
    console.error(`[Omie SEFAZ] GetUrlDanfe (${idPPV}): ${(e as Error).message}`);
    return { erro: (e as Error).message };
  }
}

// Detecta se o pedido já foi FATURADO no Omie (etapa >= 60), mesmo que o
// faturamento tenha sido feito direto no Omie (fora do portal). Se sim, marca a
// PPV como "Concluída" + grava a NF. Usado ao abrir um pedido "Enviado Omie".
export async function sincronizarFaturamentoPPV(idPPV: string): Promise<{ faturado: boolean; numero?: string }> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab || !cab.pedido_omie) return { faturado: false };
  if (cab.faturado_omie_em) return { faturado: true };
  if (String(cab.Tipo_Pedido || "") === "Remessa") return { faturado: false };
  const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
  if (!achado) return { faturado: false };
  const etapa = String(achado.pedido.cabecalho?.etapa || "");
  if (Number(etapa) < Number(OMIE_ETAPA_FATURADO)) return { faturado: false }; // ainda não faturado
  const codPed = Number(achado.pedido.cabecalho?.codigo_pedido) || 0;
  const codCli = Number(achado.pedido.cabecalho?.codigo_cliente) || undefined;
  const nf = codPed ? await buscarNFdoPedido(achado.acc, codPed, codCli) : null;
  // o ListarNF só olha 1 semana em volta de HOJE: nota antiga não aparece — o StatusPedido traz nº e data
  const st = !nf && codPed ? await situacaoSefazDoPedido(achado.acc, codPed) : null;
  const numeroNf = nf ? numeroNfDe(nf) : st?.numero;
  // data da NOTA (não a de agora): o vigia pode achar dias depois (PPV-0618, NF-e 8656 de 04/12 achada em 11/12)
  const ide = (nf?.ide || {}) as Record<string, string>;
  const dia = String(ide.dEmi || st?.dataFatura || ""), hora = String(ide.hEmi || st?.horaFatura || "");
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dia);
  const quando = m ? `${m[3]}-${m[2]}-${m[1]}T${/^\d{2}:\d{2}(:\d{2})?$/.test(hora) ? hora : "12:00:00"}-03:00` : new Date().toISOString();
  await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", {
    faturado_omie_em: quando, status: "Concluída", omie_empresa: achado.acc.name,
    ...(numeroNf ? { nf_numero: numeroNf } : {}),
  });
  avisarPosVendas(idPPV);
  await registrarLog(idPPV, `Faturamento detectado no Omie (etapa ${etapa}${numeroNf ? `, NF-e ${numeroNf}` : ""}) — marcado como Faturado.`);
  await atualizarOSdoPedidoFaturado(idPPV, numeroNf || null);
  return { faturado: true, numero: numeroNf };
}

/**
 * Pedido de peças faturado FORA do faturamento da OS (tela do PPV, direto no Omie, vigia): a OS guarda o
 * resultado de cada pedido (faturamento_pecas) — troca o erro antigo por "faturado" e conclui a OS se era
 * só isso que faltava (OS-0949 ficou com "Falta o pedido de peças" com a NF-e 8656 emitida).
 */
export async function atualizarOSdoPedidoFaturado(idPPV: string, nf: string | null): Promise<void> {
  try {
    const cab = await lerCabecalhoPPV(idPPV);
    const osId = String(cab?.Id_Os || "");
    if (!osId) return;
    const { marcarPecaFaturadaNaOS } = await import("@/lib/pos/faturamento");
    await marcarPecaFaturadaNaOS(osId, idPPV, { pedidoOmie: String(cab?.pedido_omie || ""), nf });
  } catch (e) { console.error(`[Omie PPV] ${idPPV}: atualizar a OS do pedido: ${(e as Error).message}`); }
}

// PDF do PEDIDO DE VENDA no Omie (o documento do pedido, não a NF-e).
// /produtos/dfedocs/ ObterPedVenda { nIdPed } → cPdfPed.
export async function obterPdfPedidoOmie(idPPV: string): Promise<{ url: string } | { erro: string }> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { erro: "PPV não encontrado." };
  if (!cab.pedido_omie) return { erro: "Este PPV ainda não foi enviado ao Omie." };
  const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
  if (!achado) return { erro: "Pedido não encontrado no Omie (ConsultarPedido)." };
  const nIdPed = Number(achado.pedido.cabecalho?.codigo_pedido) || 0;
  if (!nIdPed) return { erro: "Não consegui o código interno do pedido (nIdPed)." };
  try {
    const r = await omieCall<Record<string, unknown>>("/produtos/dfedocs/", "ObterPedVenda", { nIdPed }, achado.acc.key, achado.acc.secret);
    const url = String(r?.cPdfPed || "");
    if (!url) return { erro: "O Omie não retornou o PDF do pedido de venda." };
    return { url };
  } catch (e) {
    console.error(`[Omie PDF pedido] ${idPPV}: ${(e as Error).message}`);
    return { erro: (e as Error).message };
  }
}

// =============================================
// EDITOR FISCAL POR ITEM ("Item de Orçamento")
// Lê (ConsultarPedido) e escreve (AlterarPedidoVenda) o bloco `imposto` de cada
// item do Pedido de Venda. Os nomes dos campos foram confirmados contra um
// pedido real do Omie (PV 7505): ICMS cod_sit_trib_icms/origem_icms/..., IPI
// cod_sit_trib_ipi/enquadramento_ipi, PIS pis_padrao.*, COFINS cofins_padrao.*.
// A escrita só é permitida ANTES de faturar (etapa < 50) — depois o Omie trava.
// =============================================

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown): string => (v == null ? "" : String(v));

// Um bloco fiscal do item, normalizado pro que a tela edita (nomes amigáveis).
export interface ItemFiscal {
  codigoItem: number;              // ide.codigo_item (id Omie do item)
  codigoItemIntegracao: string;    // ide.codigo_item_integracao (ex: PPV-0385-1)
  codigoProduto: number;
  codigo: string;                  // SKU
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  cfop: string;
  ncm: string;
  unidade: string;
  icms: { cst: string; origem: string; modalidade: string; aliquota: number; base: number; percRedBase: number; valor: number };
  icmsSt: { cst: string; modalidade: string; aliquota: number; aliqOpProp: number; base: number; margem: number; percRedBaseOp: number; percRedBaseSt: number; cest: string; valor: number };
  ipi: { cst: string; enquadramento: string; aliquota: number; base: number; valor: number };
  pis: { cst: string; aliquota: number; base: number; valor: number };
  cofins: { cst: string; aliquota: number; base: number; valor: number };
}

function mapImpostoParaItem(d: OmieDetItem): ItemFiscal {
  const imp = d.imposto || {};
  const icms = imp.icms || {};
  const icmsSt = imp.icms_st || {};
  const ipi = imp.ipi || {};
  const pis = imp.pis_padrao || {};
  const cofins = imp.cofins_padrao || {};
  const p = d.produto || {};
  return {
    codigoItem: num(d.ide?.codigo_item),
    codigoItemIntegracao: str(d.ide?.codigo_item_integracao),
    codigoProduto: num(p.codigo_produto),
    codigo: str(p.codigo),
    descricao: str(p.descricao),
    quantidade: num(p.quantidade),
    valorUnitario: num(p.valor_unitario),
    valorTotal: num(p.valor_total),
    cfop: str(p.cfop),
    ncm: str(p.ncm),
    unidade: str(p.unidade),
    icms: {
      cst: str(icms.cod_sit_trib_icms), origem: str(icms.origem_icms), modalidade: str(icms.modalidade_icms),
      aliquota: num(icms.aliq_icms), base: num(icms.base_icms), percRedBase: num(icms.perc_red_base_icms), valor: num(icms.valor_icms),
    },
    icmsSt: {
      cst: str(icmsSt.cod_sit_trib_icms_st), modalidade: str(icmsSt.modalidade_icms_st), aliquota: num(icmsSt.aliq_icms_st),
      aliqOpProp: num(icmsSt.aliq_icms_opprop), base: num(icmsSt.base_icms_st), margem: num(icmsSt.margem_icms_st),
      percRedBaseOp: num(icmsSt.perc_red_base_icms_op), percRedBaseSt: num(icmsSt.perc_red_base_icms_st), cest: str(icmsSt.cest), valor: num(icmsSt.valor_icms_st),
    },
    ipi: { cst: str(ipi.cod_sit_trib_ipi), enquadramento: str(ipi.enquadramento_ipi), aliquota: num(ipi.aliq_ipi), base: num(ipi.base_ipi), valor: num(ipi.valor_ipi) },
    pis: { cst: str(pis.cod_sit_trib_pis), aliquota: num(pis.aliq_pis), base: num(pis.base_pis), valor: num(pis.valor_pis) },
    cofins: { cst: str(cofins.cod_sit_trib_cofins), aliquota: num(cofins.aliq_cofins), base: num(cofins.base_cofins), valor: num(cofins.valor_cofins) },
  };
}

export interface ConsultaItensFiscais {
  ok: boolean;
  erro?: string;
  empresa?: string;
  etapa?: string;
  jaFaturado?: boolean;
  itens?: ItemFiscal[];
}

// LEITURA (segura, não altera nada): itens + bloco fiscal de cada um.
export async function consultarItensFiscaisPPV(idPPV: string): Promise<ConsultaItensFiscais> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { ok: false, erro: "PPV não encontrado." };
  if (!cab.pedido_omie) return { ok: false, erro: "Este PPV ainda não foi enviado ao Omie (envie antes de editar os impostos)." };

  const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
  if (!achado) {
    console.error(`[Omie fiscal] ${idPPV}: pedido não encontrado no Omie (ConsultarPedido) — empresa salva: ${cab.omie_empresa || "?"}`);
    return { ok: false, erro: "Pedido não encontrado no Omie (ConsultarPedido)." };
  }
  const { acc, pedido } = achado;
  const etapa = str(pedido.cabecalho?.etapa);
  const jaFaturado = !!cab.faturado_omie_em || (Number(etapa) >= Number(OMIE_ETAPA_FATURADO));
  const itens = (pedido.det || []).map(mapImpostoParaItem);
  console.log(`[Omie fiscal] ${idPPV}: ${itens.length} item(ns) lido(s) da conta ${acc.name}, etapa ${etapa}${jaFaturado ? " (já faturado)" : ""}.`);
  return { ok: true, empresa: acc.name, etapa, jaFaturado, itens };
}

// Patch fiscal vindo da tela (nomes amigáveis; só o que mudou).
/** CST do ICMS que as peças devem ter na NF-e (consumo final, ICMS já cobrado por ST). */
export const CST_ICMS_PECAS = "60";

/**
 * Pedido sempre "consumo final" e peças no CST 60 (José, 14/10/2026): ligando o
 * consumo final o Omie joga o ICMS para 51. Reenvia o det INTEIRO (o Omie apaga
 * o item que não vier) com o imposto cru de cada item e só o CST trocado.
 */
/** `parcelas`: o plano que tem que ficar no pedido (José, 21/10/2026: "coloco 30/60/90 e no Omie fica 30 dias") — esta
 *  2ª alteração ia SEM parcelas e o Omie voltava à condição padrão. Sem `parcelas`, reenvia as que o pedido já tem. */
export async function garantirCst60(acc: OmieAccount, chave: Record<string, unknown>, parcelas?: { codigo_parcela: string; qtde_parcelas: number; lista_parcelas?: unknown }, jaLido?: OmiePedidoConsulta | null): Promise<{ trocados: number; erro?: string; pedido?: OmiePedidoConsulta }> {
  // `jaLido`: o pedido que o faturar acabou de ler — não consulta de novo (item 4 do doc da otimização)
  const pedido = jaLido || await consultarPedidoOmie(chave, acc);
  if (!pedido) return { trocados: 0, erro: "pedido não encontrado no Omie" };
  const det = pedido.det || [];
  const errados = det.filter((d) => String(d.imposto?.icms?.cod_sit_trib_icms ?? "") !== CST_ICMS_PECAS);
  const info = (pedido as { informacoes_adicionais?: { consumidor_final?: string } }).informacoes_adicionais;
  // CFOP vazio também trava o faturamento ("O CFOP do produto … não está preenchido" — PPV-0505, 22/10/2026)
  const vazios = det.filter(semCfop);
  const cfop = cfopPadrao(det);
  if (!errados.length && !vazios.length && info?.consumidor_final === "S") return { trocados: 0, pedido };
  const detNovo = det.map((d) => {
    const produto: Record<string, unknown> = { codigo_produto: d.produto?.codigo_produto, quantidade: d.produto?.quantidade, valor_unitario: d.produto?.valor_unitario };
    produto.cfop = semCfop(d) ? cfop : d.produto?.cfop;
    const p = d.produto as Record<string, unknown> | undefined;
    if (p?.tipo_desconto) { produto.tipo_desconto = p.tipo_desconto; produto.percentual_desconto = p.percentual_desconto; produto.valor_desconto = p.valor_desconto; }
    return {
      ide: { codigo_item_integracao: str(d.ide?.codigo_item_integracao) || undefined, codigo_item: d.ide?.codigo_item },
      produto,
      imposto: impostoCst60((d.imposto || {}) as Record<string, Record<string, unknown>>, CST_ICMS_PECAS),
    };
  });
  const cabAtual = (pedido.cabecalho || {}) as Record<string, unknown>
  const listaAtual = (pedido as { lista_parcelas?: unknown }).lista_parcelas
  const plano = parcelas || (cabAtual.codigo_parcela ? { codigo_parcela: String(cabAtual.codigo_parcela), qtde_parcelas: Number(cabAtual.qtde_parcelas) || 1, lista_parcelas: listaAtual } : null)
  const enviar = () => omieCall("/produtos/pedido/", "AlterarPedidoVenda", {
    cabecalho: {
      ...(pedido.cabecalho?.codigo_pedido ? { codigo_pedido: pedido.cabecalho.codigo_pedido } : chave),
      ...(plano ? { codigo_parcela: plano.codigo_parcela, qtde_parcelas: plano.qtde_parcelas } : {}),
    },
    ...(plano?.lista_parcelas ? { lista_parcelas: plano.lista_parcelas } : {}),
    informacoes_adicionais: { consumidor_final: "S" },
    det: detNovo,
  }, acc.key, acc.secret);
  // "sem resposta" do Omie NÃO é recusa: a troca pode ter sido feita (PPV-0498, 22/10/2026 — travava a
  // conferência com "recusou" e o CST continuava 51 na tela). Espera, relê e, se ainda estiver 51, manda
  // de novo UMA vez — trocar o CST é a mesma alteração repetida, não duplica nada.
  const semResposta = (e: unknown) => /sem resposta|incert|AbortError|timeout/i.test(e instanceof Error ? `${e.name} ${e.message}` : String(e));
  let incerto = false;
  try { await enviar(); } catch (e) {
    if (!semResposta(e)) return { trocados: 0, erro: e instanceof Error ? e.message : String(e) };
    incerto = true;
    await new Promise((ok) => setTimeout(ok, 10_000));
  }
  // confere: o Omie aceita a alteração e às vezes deixa o CST como estava
  // (PPV-0494, 16/10/2026 — ficou 51 e ninguém foi avisado)
  // relê por OUTRA chave (nº do pedido): a mesma consulta de segundos antes leva "Consumo redundante"
  const numPed = (pedido.cabecalho as { numero_pedido?: unknown } | undefined)?.numero_pedido
  const codPed = (pedido.cabecalho as { codigo_pedido?: unknown } | undefined)?.codigo_pedido
  const reler = () => consultarPedidoOmie(jaLido && codPed ? { codigo_pedido: codPed } : numPed ? { numero_pedido: numPed } : chave, acc).catch(() => null);
  const errados2 = (p: OmiePedidoConsulta | null) => (p?.det || []).filter((d) => String(d.imposto?.icms?.cod_sit_trib_icms ?? "") !== CST_ICMS_PECAS || semCfop(d));
  let depois = await reler();
  if (incerto && depois && errados2(depois).length) {
    try { await enviar(); } catch (e) {
      if (!semResposta(e)) return { trocados: 0, erro: e instanceof Error ? e.message : String(e), pedido: depois };
      await new Promise((ok) => setTimeout(ok, 10_000));
    }
    // relê pela outra chave (a de cima acabou de ser usada)
    depois = await consultarPedidoOmie(jaLido && numPed ? { numero_pedido: numPed } : codPed ? { codigo_pedido: codPed } : chave, acc).catch(() => null);
  }
  if (!depois) return { trocados: 0, erro: incerto ? "o Omie demorou a responder a troca do CST e não deu para conferir — clique em \"Conferir de novo\" em 1 minuto" : "não deu para conferir o CST no Omie depois da troca" };
  const aindaErrados = errados2(depois);
  if (aindaErrados.length) {
    const lista = aindaErrados.slice(0, 5).map((d) => `${d.produto?.codigo || "?"} (${semCfop(d) ? "sem CFOP" : `CST ${d.imposto?.icms?.cod_sit_trib_icms ?? "?"}`})`).join(", ");
    return { trocados: errados.length - aindaErrados.length, erro: `o Omie não aceitou CST ${CST_ICMS_PECAS} e CFOP preenchido em ${aindaErrados.length} peça(s): ${lista}. Acerte no Omie antes de faturar.`, pedido: depois };
  }
  return { trocados: errados.length, pedido: depois };
}

export interface PatchFiscalItem {
  cfop?: string;
  icms?: Partial<{ cst: string; origem: string; modalidade: string; aliquota: number; base: number; percRedBase: number }>;
  icmsSt?: Partial<{ cst: string; modalidade: string; aliquota: number; aliqOpProp: number; base: number; margem: number; percRedBaseOp: number; percRedBaseSt: number; cest: string }>;
  ipi?: Partial<{ cst: string; enquadramento: string; aliquota: number; base: number }>;
  pis?: Partial<{ cst: string; aliquota: number; base: number }>;
  cofins?: Partial<{ cst: string; aliquota: number; base: number }>;
}

// Aplica o patch (nomes amigáveis) sobre o bloco `imposto` CRU do Omie, sem
// perder nenhum campo que já existia (só sobrescreve os editados).
function aplicarPatchNoImpostoCru(impostoCru: Record<string, Record<string, unknown>>, patch: PatchFiscalItem): Record<string, Record<string, unknown>> {
  const imp: Record<string, Record<string, unknown>> = { ...impostoCru };
  const setar = (bloco: string, campo: string, valor: unknown) => {
    if (valor === undefined) return;
    imp[bloco] = { ...(imp[bloco] || {}), [campo]: valor };
  };
  if (patch.icms) {
    setar("icms", "cod_sit_trib_icms", patch.icms.cst);
    setar("icms", "origem_icms", patch.icms.origem);
    setar("icms", "modalidade_icms", patch.icms.modalidade);
    setar("icms", "aliq_icms", patch.icms.aliquota);
    setar("icms", "base_icms", patch.icms.base);
    setar("icms", "perc_red_base_icms", patch.icms.percRedBase);
  }
  if (patch.icmsSt) {
    setar("icms_st", "cod_sit_trib_icms_st", patch.icmsSt.cst);
    setar("icms_st", "modalidade_icms_st", patch.icmsSt.modalidade);
    setar("icms_st", "aliq_icms_st", patch.icmsSt.aliquota);
    setar("icms_st", "aliq_icms_opprop", patch.icmsSt.aliqOpProp);
    setar("icms_st", "base_icms_st", patch.icmsSt.base);
    setar("icms_st", "margem_icms_st", patch.icmsSt.margem);
    setar("icms_st", "perc_red_base_icms_op", patch.icmsSt.percRedBaseOp);
    setar("icms_st", "perc_red_base_icms_st", patch.icmsSt.percRedBaseSt);
    setar("icms_st", "cest", patch.icmsSt.cest);
  }
  if (patch.ipi) {
    setar("ipi", "cod_sit_trib_ipi", patch.ipi.cst);
    setar("ipi", "enquadramento_ipi", patch.ipi.enquadramento);
    setar("ipi", "aliq_ipi", patch.ipi.aliquota);
    setar("ipi", "base_ipi", patch.ipi.base);
  }
  if (patch.pis) {
    setar("pis_padrao", "cod_sit_trib_pis", patch.pis.cst);
    setar("pis_padrao", "aliq_pis", patch.pis.aliquota);
    setar("pis_padrao", "base_pis", patch.pis.base);
  }
  if (patch.cofins) {
    setar("cofins_padrao", "cod_sit_trib_cofins", patch.cofins.cst);
    setar("cofins_padrao", "aliq_cofins", patch.cofins.aliquota);
    setar("cofins_padrao", "base_cofins", patch.cofins.base);
  }
  return imp;
}

export interface ResultadoAlterarFiscal { ok: boolean; erro?: string; empresa?: string }

// ESCRITA: altera o bloco fiscal de UM item, preservando todos os outros itens e
// todos os campos não editados. Reenvia o `det` INTEIRO (cada item com ide +
// produto + imposto cru) pra AlterarPedidoVenda não apagar itens.
// ⚠️ SÓ funciona antes de faturar (etapa < 50). Emite log detalhado em cada passo.
export async function alterarItemFiscalPPV(
  idPPV: string,
  codigoItemIntegracao: string,
  patch: PatchFiscalItem,
): Promise<ResultadoAlterarFiscal> {
  const cab = await lerCabecalhoPPV(idPPV);
  if (!cab) return { ok: false, erro: "PPV não encontrado." };
  if (!cab.pedido_omie) return { ok: false, erro: "Este PPV ainda não foi enviado ao Omie." };
  if (cab.faturado_omie_em) return { ok: false, erro: "Pedido já faturado — impostos não podem mais ser alterados." };

  const achado = await resolverContaDoPedido(idPPV, cab.omie_empresa as string | null);
  if (!achado) return { ok: false, erro: "Pedido não encontrado no Omie (ConsultarPedido)." };
  const { acc, pedido } = achado;
  const codInt = String(pedido.cabecalho?.codigo_pedido_integracao || "");
  const chavePedido = pedido.cabecalho?.codigo_pedido ? { codigo_pedido: pedido.cabecalho.codigo_pedido } : { codigo_pedido_integracao: codIntPV(idPPV) };

  const etapa = str(pedido.cabecalho?.etapa);
  if (Number(etapa) >= Number(OMIE_ETAPA_FATURADO)) {
    console.error(`[Omie fiscal alterar] ${idPPV}: pedido na etapa ${etapa} (faturado) — bloqueado.`);
    return { ok: false, erro: `Pedido já está na etapa ${etapa} (faturado). Impostos não podem ser alterados.`, empresa: acc.name };
  }

  const det = pedido.det || [];
  // Casa por código de integração, id do item, OU código (SKU) do produto — assim
  // dá pra empurrar a alteração passando só o SKU (fluxo do produto_fiscal).
  const idAlvo = codigoItemIntegracao.trim().toUpperCase();
  const alvo = det.find((d) =>
    str(d.ide?.codigo_item_integracao) === codigoItemIntegracao ||
    String(d.ide?.codigo_item) === codigoItemIntegracao ||
    str(d.produto?.codigo).trim().toUpperCase() === idAlvo,
  );
  if (!alvo) {
    console.error(`[Omie fiscal alterar] ${idPPV}: item "${codigoItemIntegracao}" não encontrado no pedido (${det.length} itens).`);
    return { ok: false, erro: `Item ${codigoItemIntegracao} não encontrado no pedido.`, empresa: acc.name };
  }

  // Reconstrói o det inteiro: item alvo com o patch aplicado no imposto cru; os
  // demais com o imposto cru original. Mantém ide + produto de todos.
  const detNovo = det.map((d) => {
    const ehAlvo = d === alvo;
    const impostoCru = d.imposto || {};
    const imposto = ehAlvo ? aplicarPatchNoImpostoCru(impostoCru, patch) : impostoCru;
    const produto: Record<string, unknown> = {
      codigo_produto: d.produto?.codigo_produto,
      quantidade: d.produto?.quantidade,
      valor_unitario: d.produto?.valor_unitario,
    };
    if (ehAlvo && patch.cfop !== undefined) produto.cfop = patch.cfop;
    else if (d.produto?.cfop) produto.cfop = d.produto.cfop;
    return {
      ide: { codigo_item_integracao: str(d.ide?.codigo_item_integracao) || undefined, codigo_item: d.ide?.codigo_item },
      produto,
      imposto,
    };
  });

  try {
    console.log(`[Omie fiscal alterar] ${idPPV}: alterando item "${codigoItemIntegracao}" (${acc.name}). Campos: ${JSON.stringify(patch)}`);
    await omieCall(
      "/produtos/pedido/",
      "AlterarPedidoVenda",
      { cabecalho: chavePedido, det: detNovo },
      acc.key,
      acc.secret,
    );
    await registrarLog(idPPV, `Impostos do item ${codigoItemIntegracao} alterados no Omie (${acc.name}).`);
    console.log(`[Omie fiscal alterar] ${idPPV}: item "${codigoItemIntegracao}" alterado com sucesso.`);
    return { ok: true, empresa: acc.name };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Omie fiscal alterar] ${idPPV}: FALHA ao alterar item "${codigoItemIntegracao}" — ${msg}`);
    return { ok: false, erro: msg, empresa: acc.name };
  }
}

// Faturar / atualizar o Omie com os robôs do Omie PARADOS (José, 21/10/2026: "se precisar, para tudo para
// realizar o faturamento") — ver comRobosPausados em src/lib/omie/porta.ts.
/**
 * Trava: só um faturamento por pedido por vez (pedidos.faturando_desde, lease de 10 min — sql/ppv-faturando-desde.sql).
 * O faturar é chamado pela rota, pelo faturamento da OS, por "refaturar peças" e pela reconciliação; sem a trava
 * duas execuções juntas passavam (item 9 do doc da otimização). Sem a coluna, fatura sem trava, como antes.
 */
async function comTravaPPV<T extends { sucesso: boolean; erro?: string }>(idPPV: string, fn: () => Promise<T>): Promise<T> {
  const limite = new Date(Date.now() - 10 * 60_000).toISOString();
  let travou = true;
  try {
    const r = await supabaseFetch<unknown[]>(
      `${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}&faturado_omie_em=is.null&or=(faturando_desde.is.null,faturando_desde.lt."${limite}")`,
      "PATCH", { faturando_desde: new Date().toISOString() },
    );
    if (!Array.isArray(r) || !r.length) {
      return { sucesso: false, erro: "Já existe um faturamento deste pedido em andamento (ou ele acabou de ser faturado). Atualize a tela." } as T;
    }
  } catch (e) {
    if (!/faturando_desde/.test(e instanceof Error ? e.message : String(e))) throw e;
    travou = false; // SQL ainda não rodado: segue sem trava
  }
  try { return await fn(); }
  finally {
    if (travou) await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(idPPV)}`, "PATCH", { faturando_desde: null }).catch(() => {});
  }
}

// Todo erro de faturamento avisa o T.I. no sino (José, 22/10/2026) — lib/faturamento/alerta-ti.ts.
async function vigiadoPPV<T>(id: string, oque: string, rodar: () => Promise<T>, erroDe: (r: T) => string | null): Promise<T> {
  const { avisarTI } = await import("@/lib/faturamento/alerta-ti");
  try {
    const r = await rodar();
    const e = erroDe(r);
    if (e) void avisarTI(id, oque, e, `/ppv?id=${id}`);
    return r;
  } catch (e) {
    void avisarTI(id, oque, e instanceof Error ? e.message : String(e), `/ppv?id=${id}`);
    throw e;
  }
}
export const faturarPPVNoOmie: typeof faturarPPVNoOmieSemPausa = (...a) => vigiadoPPV(a[0], "o pedido de peças",
  () => comRobosPausados('faturar PPV', () => comTravaPPV(a[0], () => faturarPPVNoOmieSemPausa(...a))),
  (r) => (r.sucesso ? null : r.erro || "não faturado"));
// Remessa também com a trava por pedido: a tela do PPV, o bloco de notas da OS e o
// faturamento da OS interna podiam faturar a MESMA remessa ao mesmo tempo.
async function faturarRemessaComTrava(idPPV: string, usuario?: string): ReturnType<typeof faturarRemessaPPVSemPausa> {
  type R = Awaited<ReturnType<typeof faturarRemessaPPVSemPausa>>;
  let res: R | null = null;
  const t = await comTravaPPV(idPPV, async () => { res = await faturarRemessaPPVSemPausa(idPPV, usuario); return { sucesso: res.ok, erro: res.erro }; });
  if (res) return res;
  // trava recusou: ou já foi faturada (aí está tudo certo) ou outro faturamento está rodando
  const cab = await lerCabecalhoPPV(idPPV).catch(() => null);
  if (cab?.faturado_omie_em) return { ok: true, jaFaturada: true, nf: (cab.nf_numero as string) || null };
  return { ok: false, erro: t.erro || "Já existe um faturamento desta remessa em andamento." };
}
export const faturarRemessaPPV: typeof faturarRemessaPPVSemPausa = (...a) => vigiadoPPV(a[0], "a remessa",
  () => comRobosPausados('faturar remessa', () => faturarRemessaComTrava(...a)),
  (r) => (r.ok ? null : r.erro || "não faturada"));
