/* eslint-disable @typescript-eslint/no-explicit-any */
// ============================================================================
// Recebimentos de NF-e pendentes (impacto no CMC) + dar entrada (concluir).
// Portado de server.js (obterRecebimentosPendentes, /api/dar-entrada-recebimento).
//
// NOTA: a sugestão automática de categoria/departamento (sugerirCatDeptoRecebimento)
// depende da infra de categorias/contas — fica para a Fase 3. Aqui o "dar entrada"
// aceita codCategoria/codDepartamento opcionais vindos do front, mas não sugere.
// ============================================================================

import type { Conta } from './conta';
import { supabase } from './supabase';
import * as cache from './cache';
import { getConfig } from './config';
import { analisarRecebimentosPendentes } from './analise';
import { alterarRecebimentoItens, alterarRecebimentoCabec, concluirRecebimento, obterPosicaoEstoqueProduto, listarRecebimentos, formatarCfopEntrada, consultarObservacaoReceb, omieRequest, consultarRecebimentoFinanceiro } from './omie';
import { payloadProdutoProprio, validarLista, normalizarCodigo, codigoIntegracao, type ProdutoProprio } from './produto-proprio-recebimento';
import type { AlterarCabecArgs } from './omie';
import { hoje, addDias, fmtBR, parseAnyDate } from './dates';
import { agruparCorrecoes, ehCte } from './recebimento-regras';
import { notaDaCargaPorFrete, conferirFrete } from './frete-vinculo-server';
import { aplicarPrecosVenda, type PrecoPedido, type PrecoResultado } from '@/lib/estoque/preco-venda-entrada-server';

// Janela "grande" fixa: pendentes desde 01/11/2022 ate hoje (pedido do usuario).
export const JANELA_INICIAL_BR = '01/11/2022';
// Janela recomputada a cada atualizacao DIARIA (o resto do historico fica congelado
// no snapshot). Cobre NFs que chegam com emissao de algumas semanas atras.
function diasRecentes(): number {
  const n = parseInt(process.env.RECEBIMENTO_DIAS_RECENTES || '', 10);
  return Number.isFinite(n) && n > 0 ? n : 60;
}

// conta_omie nas tabelas recebimento_* e MINUSCULO ('nova'/'castro'); a Conta do
// modulo /ajustes e MAIUSCULA. Esta ponte e obrigatoria p/ casar com recebimento_meta.
function contaLow(c: Conta): string {
  return String(c).toLowerCase();
}

/** Data+hora atual no fuso de São Paulo, formato "DD/MM/AAAA HH:mm" (p/ carimbo Omie). */
function agoraBR(): string {
  const p = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('day')}/${g('month')}/${g('year')} ${g('hour')}:${g('minute')}`;
}

/** Grava log interno (Supabase) de uma acao desta tela. Best-effort, nao bloqueia. */
export function logEntradaReceb(row: {
  conta: Conta;
  idReceb?: number | string | null;
  numeroNFe?: string | null;
  tipo?: string | null;
  acao: 'dar_entrada' | 'correcao_cmc' | 'reversao';
  userId?: string | null;
  userNome?: string | null;
  payload?: any;
  resultado?: any;
}): void {
  supabase
    .from('recebimento_entrada_log')
    .insert({
      conta_omie: contaLow(row.conta),
      id_receb: row.idReceb != null && row.idReceb !== '' ? Number(row.idReceb) || null : null,
      numero_nfe: row.numeroNFe ?? null,
      tipo: row.tipo ?? null,
      acao: row.acao,
      user_id: row.userId ?? null,
      user_nome: row.userNome ?? null,
      payload: row.payload ?? null,
      resultado: row.resultado ?? null,
    })
    .then(({ error }: any) => {
      if (error) console.warn('[receb] recebimento_entrada_log:', error.message);
    });
}

// Lista o histórico de ações desta tela (dar entrada / correção de custo) a partir de
// recebimento_entrada_log, enriquecido com o espelho recebimentos_nfe (fornecedor/valor/
// emissão/chave) para exibição. userId presente = só as do usuário (escopo "minhas").
export interface EntradaLogRow {
  id: number; idReceb: number | null; numeroNFe: string | null; serie: string | null;
  tipo: string | null; acao: string; userNome: string | null; createdAt: string;
  fornecedor: string | null; valor: number | null; emissao: string | null;
  chaveNFe: string | null; status: string | null; descStatus: string | null;
  /** correção de custo: as peças corrigidas juntas (antes era uma linha por peça) */
  itens: Array<{ codigo: string | null; descricao: string | null; qtdSaldo: number | null; cmcAnterior: number | null; cmcAplicado: number | null }>;
}
export async function listarEntradasLog(args: {
  conta: Conta; userId?: string | null; de?: string | null; ate?: string | null;
}): Promise<EntradaLogRow[]> {
  const low = contaLow(args.conta);
  let q = supabase
    .from('recebimento_entrada_log')
    .select('id,id_receb,numero_nfe,tipo,acao,user_id,user_nome,payload,resultado,created_at')
    .eq('conta_omie', low)
    .in('acao', ['dar_entrada', 'correcao_cmc', 'reversao'])
    .order('created_at', { ascending: false })
    .limit(500);
  if (args.userId) q = q.eq('user_id', args.userId);
  if (args.de) q = q.gte('created_at', args.de);
  if (args.ate) q = q.lte('created_at', `${args.ate}T23:59:59`);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const logs = (data || []) as any[];

  // Enriquecer com o espelho por id_receb (fornecedor/valor/emissão/chave/status).
  const ids = Array.from(new Set(logs.map((l) => l.id_receb).filter((x) => x != null)));
  const esp: Record<string, any> = {};
  if (ids.length) {
    const { data: recs } = await supabase
      .from('recebimentos_nfe')
      .select('id_receb,numero_nfe,serie_nfe,chave_nfe,fornecedor_razao,fornecedor,total_nfe,emissao_nfe,status')
      .eq('conta_omie', low)
      .in('id_receb', ids);
    for (const r of (recs || []) as any[]) esp[String(r.id_receb)] = r;
  }

  // Peças das correções de custo (payload.codigoProduto = id do produto na Omie).
  const idsProd = Array.from(new Set(logs.map((l) => Number(l.payload?.codigoProduto)).filter((x) => x > 0)));
  const prod: Record<string, { codigo: string | null; descricao: string | null }> = {};
  if (idsProd.length) {
    const { data: ps } = await supabase.from('produtos').select('codigo_produto,codigo,descricao').in('codigo_produto', idsProd);
    for (const p of (ps || []) as any[]) prod[String(p.codigo_produto)] = { codigo: p.codigo ?? null, descricao: p.descricao ?? null };
  }

  return agruparCorrecoes(logs).map(({ linha: l, itens }) => {
    const e = l.id_receb != null ? esp[String(l.id_receb)] : null;
    return {
      id: l.id,
      idReceb: l.id_receb ?? null,
      numeroNFe: l.numero_nfe ?? (e?.numero_nfe ?? null),
      serie: e?.serie_nfe ?? null,
      tipo: l.tipo ?? null,
      acao: l.acao,
      userNome: l.user_nome ?? null,
      createdAt: l.created_at,
      fornecedor: e?.fornecedor_razao || e?.fornecedor || null,
      valor: e?.total_nfe ?? null,
      emissao: e?.emissao_nfe ?? null,
      chaveNFe: e?.chave_nfe ?? null,
      status: e?.status ?? null,
      descStatus: l.resultado?.descStatus ?? null,
      itens: itens.map((i: any) => {
        const pr = prod[String(i.payload?.codigoProduto)] || null;
        return {
          codigo: pr?.codigo ?? (i.payload?.codigoProduto != null ? String(i.payload.codigoProduto) : null),
          descricao: pr?.descricao ?? null,
          qtdSaldo: i.resultado?.qtdSaldo ?? null,
          cmcAnterior: i.resultado?.cmcAnterior ?? null,
          cmcAplicado: i.resultado?.cmcAplicado ?? i.payload?.novoCMC ?? null,
        };
      }),
    };
  });
}

/**
 * Transferencia: grava o responsavel (usuario real do Portal) de um recebimento
 * em recebimento_meta (upsert por conta_omie,id_receb). userId null = desatribui.
 */
export async function setResponsavelReceb(
  conta: Conta,
  idReceb: number,
  userId: string | null,
  userNome: string | null,
): Promise<void> {
  if (!idReceb || !Number.isFinite(idReceb)) throw new Error('idReceb invalido');
  const { error } = await supabase
    .from('recebimento_meta')
    .upsert(
      {
        conta_omie: contaLow(conta),
        id_receb: idReceb,
        responsavel_user_id: userId,
        responsavel: userNome,
      },
      { onConflict: 'conta_omie,id_receb' },
    );
  if (error) throw new Error(error.message);
}

/**
 * Enriquece (uncached) cada recebimento com o responsavel resolvido:
 *  - atribuicao manual (recebimento_meta.responsavel_user_id), se houver;
 *  - senao o padrao do mapa tipo->usuario (recebimento_tipo_responsavel).
 * Marca responsavelAutomatico = true quando veio do mapa por tipo.
 */
export async function enriquecerResponsaveis(conta: Conta, recebimentos: any[]): Promise<void> {
  if (!Array.isArray(recebimentos) || recebimentos.length === 0) return;
  const low = contaLow(conta);

  // mapa padrao tipo -> { userId, nome }
  const mapaTipo: Record<string, { userId: string | null; nome: string | null }> = {};
  {
    const { data } = await supabase
      .from('recebimento_tipo_responsavel')
      .select('tipo,responsavel_user_id,responsavel_nome')
      .eq('conta_omie', low);
    (data || []).forEach((m: any) => {
      mapaTipo[m.tipo] = { userId: m.responsavel_user_id || null, nome: m.responsavel_nome || null };
    });
  }

  // atribuicoes manuais por id_receb
  const ids = recebimentos.map((r) => Number(r.idReceb)).filter((n) => Number.isFinite(n) && n > 0);
  const manual: Record<number, { userId: string | null; nome: string | null }> = {};
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await supabase
      .from('recebimento_meta')
      .select('id_receb,responsavel_user_id,responsavel')
      .eq('conta_omie', low)
      .in('id_receb', ids.slice(i, i + 300));
    (data || []).forEach((m: any) => {
      if (m.responsavel_user_id) manual[m.id_receb] = { userId: m.responsavel_user_id, nome: m.responsavel || null };
    });
  }

  for (const r of recebimentos) {
    const id = Number(r.idReceb);
    const m = Number.isFinite(id) ? manual[id] : undefined;
    if (m && m.userId) {
      r.responsavelUserId = m.userId;
      r.responsavelNome = m.nome;
      r.responsavelAutomatico = false;
    } else {
      // Frete sem responsável próprio cadastrado continua com quem recebe Peças (como antes do tipo existir)
      const padrao = (r.tipo && mapaTipo[r.tipo]) || (r.tipo === 'frete' ? mapaTipo.pecas : null) || null;
      r.responsavelUserId = padrao ? padrao.userId : null;
      r.responsavelNome = padrao ? padrao.nome : null;
      r.responsavelAutomatico = !!(padrao && padrao.userId);
    }
  }

  // Frete (CT-e) sem responsável escolhido à mão herda o da NOTA DE PRODUTO da carga
  // (decisão 27/11/2026): a ligada na aba Frete, senão a única candidata do remetente.
  const fretes = recebimentos.filter((r) => ehCte(r.chaveNFe) && !manual[Number(r.idReceb)]?.userId);
  if (fretes.length) {
    const nfDe = await notaDaCargaPorFrete(low, fretes.map((r) => ({
      idReceb: Number(r.idReceb), remetenteCnpj: r.remetenteCnpj ?? null, chave: r.chaveNFe ?? null,
      emissao: r.dataEmissao ?? r.emissao ?? null,
    })));
    const nfIds = [...new Set(nfDe.values())];
    if (nfIds.length) {
      const { data } = await supabase.from('recebimento_meta').select('id_receb,tipo,responsavel_user_id,responsavel')
        .eq('conta_omie', low).in('id_receb', nfIds);
      const meta = new Map(((data || []) as any[]).map((m) => [Number(m.id_receb), m]));
      for (const r of fretes) {
        const nf = nfDe.get(Number(r.idReceb));
        if (!nf) continue;
        const m = meta.get(nf);
        const resp = m?.responsavel_user_id
          ? { userId: m.responsavel_user_id, nome: m.responsavel || null }
          : mapaTipo[m?.tipo || 'pecas'] || mapaTipo.pecas || null;
        if (!resp?.userId) continue;
        r.responsavelUserId = resp.userId;
        r.responsavelNome = resp.nome;
        r.responsavelAutomatico = true;
        r.notaDaCarga = nf;
      }
    }
  }
}

/** Flags de "custo de estoque" do recebimento (env RECEBIMENTO_CUSTO_ESTOQUE). */
export function montarCustoEstoque(): Record<string, 'S' | 'N'> {
  const lista = String(process.env.RECEBIMENTO_CUSTO_ESTOQUE || 'ICMS,ICMS_ST,IPI,PIS,COFINS')
    .toUpperCase()
    .split(/[,\s]+/)
    .filter(Boolean);
  const has = (k: string): 'S' | 'N' => (lista.includes(k) ? 'S' : 'N');
  // OBS: 'OUTRAS' nao tem tag valida no itensCustoEstoque do Omie
  // (cOutrasDespCusto e' rejeitada). Opcoes validas: ICMS, ICMS_ST, IPI, PIS, COFINS, FRETE, SEGURO.
  return {
    cIcmsCusto: has('ICMS'),
    cIcmsStCusto: has('ICMS_ST'),
    cIpiCusto: has('IPI'),
    cPisCusto: has('PIS'),
    cCofinsCusto: has('COFINS'),
    cFreteCusto: has('FRETE'),
    cSeguroCusto: has('SEGURO'),
  };
}

// ---------------------------------------------------------------------------
// Snapshot PERSISTENTE dos pendentes (Supabase). Substitui o cache em memoria
// como fonte que sobrevive a redeploy. A tela abre a partir daqui (instantaneo);
// o cron de prewarm regrava com force=1. Migration: sql/recebimento-pendentes-cache.sql.
// ---------------------------------------------------------------------------
async function lerSnapshotPendentes(
  conta: Conta,
  dataDeBR: string,
  dataAteBR: string,
): Promise<{ payload: any; geradoEm: string } | null> {
  const { data, error } = await supabase
    .from('recebimento_pendentes_cache')
    .select('payload,gerado_em')
    .eq('conta_omie', contaLow(conta))
    .eq('janela_de', dataDeBR)
    .eq('janela_ate', dataAteBR)
    .maybeSingle();
  if (error) { console.warn('[receb] lerSnapshotPendentes:', error.message); return null; }
  if (!data || !data.payload) return null;
  return { payload: data.payload, geradoEm: data.gerado_em };
}

function salvarSnapshotPendentes(conta: Conta, dataDeBR: string, dataAteBR: string, payload: any): void {
  supabase
    .from('recebimento_pendentes_cache')
    .upsert(
      {
        conta_omie: contaLow(conta),
        janela_de: dataDeBR,
        janela_ate: dataAteBR,
        payload,
        duracao_ms: payload?.duracaoMs ?? null,
        gerado_em: new Date().toISOString(),
      },
      { onConflict: 'conta_omie,janela_de,janela_ate' },
    )
    .then(({ error }: any) => {
      if (error) console.warn('[receb] salvarSnapshotPendentes:', error.message);
    });
}

/** Lê o snapshot MAIS RECENTE de uma conta (qualquer janela) — usado pela tela e pelo
 *  merge incremental. Robusto à virada do dia (janela_ate muda mas servimos o último bom). */
async function lerSnapshotAtual(conta: Conta): Promise<{ payload: any; geradoEm: string; janelaDe: string; janelaAte: string } | null> {
  const { data, error } = await supabase
    .from('recebimento_pendentes_cache')
    .select('payload,gerado_em,janela_de,janela_ate')
    .eq('conta_omie', contaLow(conta))
    .order('gerado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) { console.warn('[receb] lerSnapshotAtual:', error.message); return null; }
  if (!data || !data.payload) return null;
  return { payload: data.payload, geradoEm: data.gerado_em, janelaDe: data.janela_de, janelaAte: data.janela_ate };
}

/** Remove linhas antigas do conta, mantendo só a de gerado_em mais recente. */
async function limparSnapshotsAntigos(conta: Conta): Promise<void> {
  const { data } = await supabase
    .from('recebimento_pendentes_cache')
    .select('id')
    .eq('conta_omie', contaLow(conta))
    .order('gerado_em', { ascending: false });
  const ids = (data || []).map((r: any) => r.id).slice(1); // tira a mais recente
  if (ids.length === 0) return;
  const { error } = await supabase.from('recebimento_pendentes_cache').delete().in('id', ids);
  if (error) console.warn('[receb] limparSnapshotsAntigos:', error.message);
}

function tsEmiss(r: any): number { const d = parseAnyDate(r?.dataEmissao); return d ? d.getTime() : 0; }

/** Recalcula os KPIs de pendentes a partir da lista mesclada. totalRecebimentos (inclui
 *  processados) NAO e' recomputavel incrementalmente — herda do base (KPI "periodo", aprox). */
function recomputarTotaisPendentes(recebimentos: any[], totalRecebimentosBase: number): any {
  const comSinal = recebimentos.filter((r) => r.temSinalGarantia);
  let totalItensRisco = 0;
  for (const r of recebimentos) for (const it of (r.itens || [])) if (it.alerta) totalItensRisco++;
  return {
    totalRecebimentos: totalRecebimentosBase,
    totalNaoProcessados: recebimentos.length,
    totalComSinalGarantia: comSinal.length,
    totalItensRisco,
  };
}

/** Snapshot COMPLETO (seed / reconciliação): recomputa 01/11/2022→hoje e grava. Pesado
 *  (fire-and-forget pelo chamador). Reusa o caminho force de obterRecebimentosPendentes. */
export async function recomputarSnapshotCompleto(conta: Conta): Promise<any> {
  const ateBR = fmtBR(hoje());
  const payload = await analisarRecebimentosPendentes(conta, {
    dataDeBR: JANELA_INICIAL_BR, dataAteBR: ateBR,
    onProgress: (m: string) => console.log(`[receb-seed ${conta}] ${m}`),
  });
  salvarSnapshotPendentes(conta, JANELA_INICIAL_BR, ateBR, payload);
  await limparSnapshotsAntigos(conta);
  return { modo: 'completo', total: payload.totalNaoProcessados, duracaoMs: payload.duracaoMs };
}

/** Atualização DIÁRIA incremental: recomputa só a janela recente e faz merge no snapshot
 *  guardado (histórico antigo permanece congelado). Se não houver base, faz o seed completo. */
export async function atualizarSnapshotIncremental(conta: Conta): Promise<any> {
  const base = await lerSnapshotAtual(conta);
  if (!base || !Array.isArray(base.payload?.recebimentos)) {
    return recomputarSnapshotCompleto(conta); // seed
  }
  const dias = diasRecentes();
  const ate = hoje();
  const corte = addDias(ate, -dias);
  const ateBR = fmtBR(ate);
  const recente = await analisarRecebimentosPendentes(conta, {
    dataDeBR: fmtBR(corte), dataAteBR: ateBR,
    onProgress: (m: string) => console.log(`[receb-dia ${conta}] ${m}`),
  });
  const corteTs = corte.getTime();
  // antigos (emissão < corte) do base + todos os recentes; dedupe por idReceb (recente vence)
  const antigos = (base.payload.recebimentos as any[]).filter((r) => tsEmiss(r) < corteTs);
  const vistos = new Set<string>();
  const merged: any[] = [];
  for (const r of [...(recente.recebimentos as any[]), ...antigos]) {
    const k = String(r.idReceb ?? r.chaveNFe ?? r.numeroNFe);
    if (vistos.has(k)) continue;
    vistos.add(k);
    merged.push(r);
  }
  // ordena: garantia/risco primeiro, depois emissão desc (mesma regra da análise)
  merged.sort((a, b) => {
    if (!!a.temSinalGarantia !== !!b.temSinalGarantia) return a.temSinalGarantia ? -1 : 1;
    if (!!a.temItemRisco !== !!b.temItemRisco) return a.temItemRisco ? -1 : 1;
    return tsEmiss(b) - tsEmiss(a);
  });
  const totais = recomputarTotaisPendentes(merged, Number(base.payload.totalRecebimentos) || merged.length);
  const payload = {
    ...base.payload,
    ...totais,
    dataDeBR: JANELA_INICIAL_BR, dataAteBR: ateBR,
    geradoEm: new Date().toISOString(),
    recebimentos: merged,
    modo: 'incremental',
  };
  salvarSnapshotPendentes(conta, JANELA_INICIAL_BR, ateBR, payload);
  await limparSnapshotsAntigos(conta);
  return { modo: 'incremental', diasRecentes: dias, total: merged.length, recentes: recente.recebimentos.length };
}

/** Remove UMA NF do snapshot guardado (após dar entrada) sem recompute pesado. */
export async function removerNfDoSnapshot(conta: Conta, idReceb: number | string | null, chaveNFe?: string | null): Promise<void> {
  const base = await lerSnapshotAtual(conta);
  if (!base || !Array.isArray(base.payload?.recebimentos)) return;
  const alvo = idReceb != null ? String(idReceb) : (chaveNFe ? String(chaveNFe) : null);
  if (!alvo) return;
  const restantes = (base.payload.recebimentos as any[]).filter(
    (r) => String(r.idReceb ?? '') !== alvo && String(r.chaveNFe ?? '') !== alvo,
  );
  if (restantes.length === (base.payload.recebimentos as any[]).length) return; // nada removido
  const totais = recomputarTotaisPendentes(restantes, Number(base.payload.totalRecebimentos) || restantes.length);
  const payload = { ...base.payload, ...totais, geradoEm: new Date().toISOString(), recebimentos: restantes };
  salvarSnapshotPendentes(conta, base.janelaDe, base.janelaAte, payload);
}

/**
 * Descarta os snapshots persistidos de uma conta (após dar entrada — a lista mudou).
 * AWAITED de propósito: garante que o DELETE commitou antes de a chamada retornar,
 * senão um reload (não-force) logo após o dar-entrada leria o snapshot L2 velho e a
 * NF recém-processada reapareceria na lista. Best-effort quanto a erro (só loga).
 */
export async function invalidarSnapshotPendentes(conta: Conta): Promise<void> {
  const { error } = await supabase
    .from('recebimento_pendentes_cache')
    .delete()
    .eq('conta_omie', contaLow(conta));
  if (error) console.warn('[receb] invalidarSnapshotPendentes:', error.message);
}

// ---------------------------------------------------------------------------
// Mapa aprendido CFOP-saida(fornecedor) -> CFOP-entrada (o "Painel do Contador" do
// portal). Aprende com entradas CONCLUIDAS (CFOP aceito pela Omie); pré-preenche a
// próxima. Migration: sql/recebimento-cfop-entrada-map.sql.
// ---------------------------------------------------------------------------
function soDig(s: unknown): string { return String(s ?? '').replace(/\D/g, ''); }

// chave do mapa = "<ncm>|<cfop_saida>" (ncm pode ser '' = geral, fallback só por saída)
function chaveCfop(ncm: unknown, cfopSaida: unknown): string { return `${soDig(ncm)}|${soDig(cfopSaida)}`; }

/** Conjunto de chaves (ncm|cfop_saida) marcadas como 'manual' (não sobrescrever). */
async function chavesManuaisCfop(low: string): Promise<Set<string>> {
  const { data } = await supabase
    .from('cfop_entrada_map').select('ncm,cfop_saida').eq('conta_omie', low).eq('origem', 'manual');
  const set = new Set<string>();
  for (const r of (data || []) as any[]) set.add(chaveCfop(r.ncm, r.cfop_saida));
  return set;
}

/** Upsert (best-effort) dos pares (ncm, CFOP-saida) -> CFOP-entrada que a Omie aceitou. */
export async function aprenderCfopEntrada(
  conta: Conta,
  pares: Array<{ cfopSaida: string; cfopEntrada: string; ncm?: string | null; qtd?: number }>,
  userId: string | null,
): Promise<void> {
  const low = contaLow(conta);
  const mapa = new Map<string, { ncm: string; cfop_saida: string; cfop_entrada: string; qtd: number }>();
  for (const p of pares) {
    const s = soDig(p.cfopSaida), e = soDig(p.cfopEntrada), n = soDig(p.ncm);
    if (s.length >= 4 && e.length >= 4) mapa.set(chaveCfop(n, s), { ncm: n, cfop_saida: s, cfop_entrada: e, qtd: p.qtd || 1 });
  }
  if (mapa.size === 0) return;
  const manuais = await chavesManuaisCfop(low);
  const rows = [...mapa].filter(([k]) => !manuais.has(k)).map(([, v]) => ({
    conta_omie: low, ncm: v.ncm, cfop_saida: v.cfop_saida, cfop_entrada: v.cfop_entrada, qtd: v.qtd,
    origem: 'aprendido', atualizado_em: new Date().toISOString(), atualizado_por: userId,
  }));
  if (rows.length === 0) return;
  const { error } = await supabase.from('cfop_entrada_map').upsert(rows, { onConflict: 'conta_omie,ncm,cfop_saida' });
  if (error) console.warn('[receb] aprenderCfopEntrada:', error.message);
}

/** Mapa { "<ncm>|<cfop_saida>": cfop_entrada } aprendido/configurado para a conta. */
export async function obterMapaCfopEntrada(conta: Conta): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from('cfop_entrada_map').select('ncm,cfop_saida,cfop_entrada').eq('conta_omie', contaLow(conta));
  if (error) { console.warn('[receb] obterMapaCfopEntrada:', error.message); return {}; }
  const out: Record<string, string> = {};
  for (const r of (data || []) as any[]) out[chaveCfop(r.ncm, r.cfop_saida)] = formatarCfopEntrada(r.cfop_entrada);
  return out;
}

/**
 * Minera os recebimentos JÁ CONCLUÍDOS (na Omie) e aprende (ncm, cfop_saida) -> cfop_entrada
 * por VOTO MAJORITÁRIO. É a forma de aprender das entradas feitas direto na Omie (não só pelo
 * portal). Preserva linhas origem='manual'. Read-heavy (ListarRecebimentos) -> fire-and-forget.
 */
export async function minerarCfopDeConcluidos(conta: Conta, dataDeBR: string, dataAteBR: string): Promise<{ chaves: number; itens: number }> {
  const recs = await listarRecebimentos(conta, dataDeBR, dataAteBR, {});
  // votos[chave] = Map<cfop_entrada, contagem>
  const votos = new Map<string, Map<string, number>>();
  let itens = 0;
  for (const r of recs) {
    if (!r.recebido || r.cancelada) continue;
    for (const it of (r.itens || [])) {
      const saida = soDig(it.cfop), ent = soDig(it.cfopEntrada), ncm = soDig(it.ncm);
      if (saida.length < 4 || ent.length < 4) continue;
      itens++;
      const k = chaveCfop(ncm, saida);
      let m = votos.get(k); if (!m) { m = new Map(); votos.set(k, m); }
      m.set(ent, (m.get(ent) || 0) + 1);
    }
  }
  if (votos.size === 0) return { chaves: 0, itens };
  const pares: Array<{ cfopSaida: string; cfopEntrada: string; ncm: string; qtd: number }> = [];
  for (const [k, m] of votos) {
    const [ncm, saida] = k.split('|');
    let melhor = '', max = 0;
    for (const [ent, n] of m) if (n > max) { max = n; melhor = ent; }
    if (melhor) pares.push({ ncm, cfopSaida: saida, cfopEntrada: melhor, qtd: max });
  }
  await aprenderCfopEntrada(conta, pares, null);
  return { chaves: pares.length, itens };
}

/** Recebimentos pendentes (com cache) + projeção de impacto no CMC. */
export async function obterRecebimentosPendentes(
  conta: Conta,
  dataDeBR: string,
  dataAteBR: string,
  force = false,
  ttlSeg?: number,
): Promise<any> {
  const chave = `pendentes:${conta}:${dataDeBR}:${dataAteBR}`;
  if (!force) {
    // L1: cache em memoria (mesmo processo, mais rapido)
    const hit = cache.get<any>(chave);
    if (hit) return { ...hit.valor, fonte: 'cache', cachedEm: hit.gravadoEm };
    // L2: snapshot persistente no Supabase (sobrevive a redeploy). Sem TTL rigido:
    // a tela mostra o horario ("cache de HH:MM") e o usuario pode "Atualizar".
    const snap = await lerSnapshotPendentes(conta, dataDeBR, dataAteBR);
    if (snap) {
      cache.set(chave, snap.payload, ttlSeg || getConfig().cacheTtlSeg);
      return { ...snap.payload, fonte: 'cache', cachedEm: snap.geradoEm };
    }
    // L3: qualquer snapshot recente da conta (virada do dia: janela_ate mudou mas o
    // último snapshot bom ainda serve). Evita compute pesado num load normal.
    const atual = await lerSnapshotAtual(conta);
    if (atual) {
      cache.set(chave, atual.payload, ttlSeg || getConfig().cacheTtlSeg);
      return { ...atual.payload, fonte: 'cache', cachedEm: atual.geradoEm };
    }
  }
  // Sem snapshot. Num load de USUARIO (nao force) NAO computamos a janela grande inteira
  // (34 meses = minutos): limitamos a janela recente. O snapshot COMPLETO vem do seed
  // (cron/atualizar-dia sem base, ou botao "Atualizar" = force).
  let deComputeBR = dataDeBR;
  if (!force) {
    const deReq = parseAnyDate(dataDeBR);
    const teto = addDias(hoje(), -Math.max(diasRecentes(), 190)); // ~6 meses de teto no read
    if (deReq && deReq.getTime() < teto.getTime()) deComputeBR = fmtBR(teto);
  }
  const parcial = deComputeBR !== dataDeBR;
  const payload = await analisarRecebimentosPendentes(conta, {
    dataDeBR: deComputeBR,
    dataAteBR,
    onProgress: (m: string) => console.log(`[pendentes ${conta}] ${m}`),
  });
  cache.set(chave, payload, ttlSeg || getConfig().cacheTtlSeg);
  // so persiste quando computou a janela pedida por inteiro (nao um recorte parcial),
  // p/ o cron continuar enxergando "sem base" e fazer o seed completo.
  if (!parcial) salvarSnapshotPendentes(conta, dataDeBR, dataAteBR, payload);
  return { ...payload, fonte: parcial ? 'omie-parcial' : 'omie' };
}

/** Item associado a um produto existente: impacto no CMC projetado (pre-entrada). */
export interface AssociadoInfo {
  nSequencia: number | string;
  idProduto: number;
  descricaoProduto?: string | null;
  cmcAtual: number | null;
  saldoAtual: number | null;
  cmcProjetado: number | null;
  impactoCMC: number | null;
  impactoPct: number | null;
  alerta: boolean;
  precoUnit?: number | null;
}

export interface DarEntradaArgs {
  conta: Conta;
  idReceb?: number | string | null;
  chaveNFe?: string | null;
  itens?: Array<{
    nSequencia: number | string;
    cAcao?: string;
    cfopEntrada?: string;
    /** CFOP do fornecedor (NF de saída dele) — p/ aprender o mapa saída→entrada. */
    cfopForn?: string | null;
    /** NCM do item — desambigua o CFOP de entrada (chave do mapa). */
    ncm?: string | null;
    /** id Omie do produto a associar (item que viria como "produto novo"). */
    associarIdProduto?: number | null;
    /** so p/ projetar o impacto no CMC do produto associado */
    qtde?: number | null;
    precoUnit?: number | null;
    descricaoProduto?: string | null;
    /** "Criar com meu código": o portal cria o produto (sem lote) e associa a linha a ele. */
    criarProduto?: ProdutoProprio | null;
    unidade?: string | null;
  }>;
  naoGerarFinanceiro?: boolean;
  naoGerarMovEstoque?: boolean;
  codCategoria?: string | null;
  codDepartamento?: string | null;
  /** Campos financeiros de CABECALHO gravados via AlterarRecebimento (Fase 3). */
  infoAdicionais?: AlterarCabecArgs['infoAdicionais'];
  observacoes?: string | null;
  parcelas?: AlterarCabecArgs['parcelasEditar'];
  criadoPor?: string;
  userId?: string | null;   // financeiro_usu.id de quem deu entrada (log interno)
  userNome?: string | null;
  tipo?: string | null;     // tipo do recebimento (log interno)
  /** preço de venda escolhido na janela (máquina ×1,20, peça ×2); grava só se subir */
  precosVenda?: PrecoPedido[] | null;
  numeroNFe?: string | null;
  /** CT-e: CFOP de entrada do cabeçalho (padrão CFOP_CTE_PADRAO). */
  cfopCte?: string | null;
  /** CT-e: notas de produto da carga (idReceb) escolhidas na janela; sem elas vale o que está salvo. */
  freteNfes?: number[] | null;
  /** CT-e sem nota de produto no portal: o motivo (mín. 5 letras). */
  freteSemNota?: string | null;
}

/** CFOP de entrada que a equipe usa nos CT-e (frete) recebidos. */
export const CFOP_CTE_PADRAO = '1.350';

/**
 * Passe 1 do "dar entrada": liga itens que viriam como PRODUTO NOVO a produtos ja
 * cadastrados (cAcao=ASSOCIAR-PRODUTO). Vai numa chamada SEPARADA porque o Omie
 * recusa itensAjustes (onde vai o cCFOPEntrada) quando cAcao != 'EDITAR' - o CFOP
 * desses mesmos itens vai no passe 2, junto com o resto.
 *
 * Antes de associar, projeta o impacto no CMC do produto escolhido (PosicaoEstoque
 * ainda e' a de ANTES da entrada), para a tela oferecer a correcao de custo depois:
 * associar uma peca barata a um SKU caro derruba o CMC igual a NF de garantia.
 */
async function associarProdutosExistentes(
  conta: Conta,
  idReceb: number | string | null,
  chaveNFe: string | null,
  itens: NonNullable<DarEntradaArgs['itens']>,
): Promise<{ resposta: any; associados: AssociadoInfo[] }> {
  const associados: AssociadoInfo[] = [];
  for (const it of itens) {
    const idProduto = Number(it.associarIdProduto);
    const qtde = Number(it.qtde) || 0;
    const precoUnit = Number(it.precoUnit) || 0;
    const info: AssociadoInfo = {
      nSequencia: it.nSequencia,
      idProduto,
      descricaoProduto: it.descricaoProduto ?? null,
      cmcAtual: null, saldoAtual: null, cmcProjetado: null,
      impactoCMC: null, impactoPct: null, alerta: false,
      precoUnit: precoUnit || null,
    };
    try {
      const pos = await obterPosicaoEstoqueProduto(conta, idProduto, { codigoLocalEstoque: 0 });
      const saldo = Number(pos.saldo) || 0;
      const cmc = Number(pos.cmc) || 0;
      info.saldoAtual = saldo;
      info.cmcAtual = cmc;
      if (saldo + qtde > 0 && precoUnit >= 0) {
        const proj = (saldo * cmc + qtde * precoUnit) / (saldo + qtde);
        info.cmcProjetado = proj;
        info.impactoCMC = cmc > 0 ? proj - cmc : null;
        info.impactoPct = cmc > 0 ? (proj - cmc) / cmc : null;
        info.alerta = cmc > 0 && proj < cmc * 0.97; // mesmo criterio da analise (queda > 3%)
      }
    } catch (e: any) {
      console.warn(`[receb] PosicaoEstoque prod ${idProduto}:`, e?.message);
    }
    associados.push(info);
  }

  const resposta = await alterarRecebimentoItens(conta, {
    idReceb, chaveNFe,
    itens: itens.map((it) => ({
      nSequencia: it.nSequencia,
      cAcao: 'ASSOCIAR-PRODUTO',
      nIdProdutoExistente: Number(it.associarIdProduto),
    })),
  });
  return { resposta, associados };
}

export interface ProdutoCriadoInfo { nSequencia: number | string; idProduto: number; codigo: string; descricao: string; codigoFamilia: number | null; qtde: number | null; reaproveitado: boolean }

const msgOmie = (e: any) => String(e?.faultstring || e?.message || e);

/**
 * Passe 0 do "dar entrada": itens com `criarProduto` ganham o produto criado PELO PORTAL
 * (código e descrição escolhidos, sem controle de lote) e viram associação (passe 1).
 * Reexecutar acha o mesmo produto pelo código de integração RCB-<idReceb>-<seq>.
 * Se a entrada falhar depois, o produto fica cadastrado (a próxima tentativa o reaproveita).
 */
async function criarProdutosProprios(
  conta: Conta,
  idReceb: number | string | null,
  itens: NonNullable<DarEntradaArgs['itens']>,
): Promise<ProdutoCriadoInfo[]> {
  const erros = validarLista(itens.map((it) => ({ ...(it.criarProduto as ProdutoProprio), rotulo: `Item ${it.nSequencia}` })));
  if (erros.length) throw new Error(erros.join(' '));
  if (idReceb == null) throw new Error('criar produto com meu código exige o id do recebimento');
  const criados: ProdutoCriadoInfo[] = [];
  for (const it of itens) {
    const cp = it.criarProduto as ProdutoProprio;
    const codigo = normalizarCodigo(cp.codigo);
    const integ = codigoIntegracao(idReceb, it.nSequencia);
    // o código já existe? só serve se for o produto desta mesma linha (reexecução)
    let existente: any = null;
    try { existente = await omieRequest('/geral/produtos/', 'ConsultarProduto', { codigo }, conta); }
    catch (e) { if (!/n[aã]o (cadastrad|encontrad)|n[aã]o existe/i.test(msgOmie(e))) throw e; }
    let id = 0;
    let reaproveitado = false;
    if (existente && Number(existente.codigo_produto) > 0) {
      if (String(existente.codigo_produto_integracao || '') !== integ) {
        throw new Error(`Já existe na Omie um produto com o código ${codigo} (${existente.descricao || ''}). Use outro código ou "Associar a um existente".`);
      }
      id = Number(existente.codigo_produto);
      reaproveitado = true;
    } else {
      const payload = payloadProdutoProprio({ ...cp, idReceb, nSequencia: it.nSequencia, unidade: it.unidade, ncm: it.ncm });
      try {
        const r = await omieRequest('/geral/produtos/', 'IncluirProduto', payload, conta);
        id = Number(r?.codigo_produto) || 0;
      } catch (e) {
        if (!/j[aá] (cadastrad|existe)|duplicad/i.test(msgOmie(e))) throw new Error(`A Omie recusou criar o produto ${codigo}: ${msgOmie(e)}`);
      }
      if (!id) {
        const r = await omieRequest('/geral/produtos/', 'ConsultarProduto', { codigo_produto_integracao: integ }, conta);
        id = Number(r?.codigo_produto) || 0;
        reaproveitado = true;
      }
      if (!id) throw new Error(`o produto ${codigo} não foi criado na Omie`);
    }
    it.associarIdProduto = id;
    it.descricaoProduto = `${codigo} — ${cp.descricao}`;
    criados.push({
      nSequencia: it.nSequencia, idProduto: id, codigo, descricao: String(cp.descricao).trim(),
      codigoFamilia: Number(cp.codigoFamilia) > 0 ? Number(cp.codigoFamilia) : null, qtde: Number(it.qtde) || null, reaproveitado,
    });
  }
  return criados;
}

/**
 * Dá entrada (conclui) um recebimento de NF-e. SEMPRE chama AlterarRecebimento
 * quando há itens (para forçar nosso set de "custo de estoque"), depois ConcluirRecebimento.
 * Itens com `associarIdProduto` levam antes um AlterarRecebimento só de associação.
 * Portado de /api/dar-entrada-recebimento (server.js:1491).
 */
export async function darEntradaRecebimento(b: DarEntradaArgs): Promise<any> {
  const conta = b.conta;
  const idReceb = b.idReceb ?? null;
  const chaveNFe = b.chaveNFe ?? null;
  if (idReceb == null && !chaveNFe) throw new Error('informe idReceb ou chaveNFe');

  let alterado: any = null;
  const itensIn = Array.isArray(b.itens) ? b.itens : [];
  const custoEstoque = montarCustoEstoque();
  const codCategoria = b.codCategoria != null ? String(b.codCategoria) : null;
  const codDepartamento = b.codDepartamento != null ? String(b.codDepartamento) : null;

  // passe 0: "criar com meu código" -> cria o produto (sem lote) e vira associação
  const aCriar = itensIn.filter((it) => it.criarProduto && String(it.cAcao || '').toUpperCase() !== 'IGNORAR');
  const produtosCriados = aCriar.length ? await criarProdutosProprios(conta, idReceb, aCriar) : [];

  // passe 1: associacoes (item "produto novo" -> produto ja cadastrado)
  const aAssociar = itensIn.filter((it) => Number(it.associarIdProduto) > 0);
  let associados: AssociadoInfo[] = [];
  let respAssociar: any = null;
  if (aAssociar.length > 0) {
    const r1 = await associarProdutosExistentes(conta, idReceb, chaveNFe, aAssociar);
    respAssociar = r1.resposta;
    associados = r1.associados;
  }

  // passe 2: CFOP de entrada + flags de custo de estoque (inclusive nos associados).
  // Vai como EDITAR para TODOS os itens, inclusive os que serão ignorados: a Omie exige
  // CFOP de entrada até no item ignorado ("O item N está sem o CFOP para o Recebimento"
  // — NF 17091 AUTO POSTO 2001, 01/12/2026; recebida à mão com os 2 itens ignorados e
  // CFOP 1.653 nos dois), e IGNORAR não aceita itensAjustes. Por isso o IGNORAR vem
  // depois, numa chamada só dele (passe 2b).
  const ehIgnorar = (it: { cAcao?: string }) => String(it.cAcao || '').toUpperCase() === 'IGNORAR';
  if (itensIn.length > 0) {
    const itensEditar = itensIn.map((it) => ({
      nSequencia: it.nSequencia,
      cAcao: 'EDITAR',
      cCFOPEntrada: it.cfopEntrada || undefined,
      cNaoGerarFinanceiro: b.naoGerarFinanceiro != null ? (b.naoGerarFinanceiro ? 'S' : 'N') : undefined,
      cNaoGerarMovEstoque: b.naoGerarMovEstoque != null ? (b.naoGerarMovEstoque ? 'S' : 'N') : undefined,
      cCodCategoria: codCategoria || undefined,
      cCodDepartamento: codDepartamento || undefined,
      custoEstoque,
    }));
    alterado = await alterarRecebimentoItens(conta, { idReceb, chaveNFe, itens: itensEditar });
    // passe 2b: agora sim ignora (o CFOP gravado no passe 2 continua no item)
    const aIgnorar = itensIn.filter(ehIgnorar);
    if (aIgnorar.length > 0) {
      const semCfop = aIgnorar.filter((it) => !it.cfopEntrada).map((it) => it.nSequencia);
      if (semCfop.length) {
        throw new Error(`A Omie exige o CFOP de entrada até no item ignorado. Preencha o CFOP do(s) item(ns) ${semCfop.join(', ')}.`);
      }
      await alterarRecebimentoItens(conta, {
        idReceb, chaveNFe,
        itens: aIgnorar.map((it) => ({ nSequencia: it.nSequencia, cAcao: 'IGNORAR' })),
      });
    }
  }

  // Carimbo "quem deu entrada" na OBSERVACAO do Omie (o portal já registra em
  // recebimento_entrada_log; no Omie a conclusão via API aparece só como "WEBSERVICE").
  // ANEXA ao que já existe (lê a observação atual e concatena), sem duplicar.
  let observacoesFinal: string | null = b.observacoes ?? null;
  const quemEntrada = (b.userNome ?? b.criadoPor ?? '').trim();
  if (quemEntrada) {
    const carimbo = `Entrada dada por ${quemEntrada} (portal) em ${agoraBR()}`;
    let obsAtual: string | null = null;
    try { obsAtual = await consultarObservacaoReceb(conta, { idReceb, chaveNFe }); } catch { /* best-effort */ }
    // idempotência: se já houver um carimbo deste mesmo usuário, não anexa de novo.
    if (!(obsAtual && obsAtual.includes(`Entrada dada por ${quemEntrada} (portal)`))) {
      observacoesFinal = [obsAtual, b.observacoes, carimbo].filter((s) => s && String(s).trim()).join('\n');
    } else {
      observacoesFinal = [obsAtual, b.observacoes].filter((s) => s && String(s).trim()).join('\n') || null;
    }
  }

  // passe 3: campos de CABECALHO (categoria/conta/data, observacoes, parcelas) numa
  // chamada SEPARADA (validado: AlterarRecebimento aceita infoAdicionais/observacoes/
  // parcelasEditar sem itensRecebimentoEditar). infoAdicionais e' all-or-nothing.
  // CT-e (frete, chave modelo 57): não tem itens; a Omie exige o CFOP de entrada no
  // cabeçalho. 1.350 é o que a equipe usa (45 de 48 CT-e recebidos à mão, NOVA e CASTRO,
  // de SP e de fora — lido em 26/11/2026). Falhar aqui = parar: sem ele o concluir é recusado.
  const cfopCte = ehCte(chaveNFe) ? (b.cfopCte || CFOP_CTE_PADRAO) : null;
  // CT-e só entra DEPOIS da nota de produto da carga, e com data de registro ≥ a dela
  // (a Omie soma o frete no custo pela data de registro; antes da NF, com estoque zerado, some).
  let infoAdicionaisFinal = b.infoAdicionais ?? null;
  let freteTrava: any = null;
  if (cfopCte) {
    if (idReceb == null) throw new Error('CT-e: informe o idReceb');
    freteTrava = await conferirFrete(conta, Number(idReceb), {
      nfes: b.freteNfes ?? null, semNotaMotivo: b.freteSemNota ?? null,
      dRegistroCte: b.infoAdicionais?.dRegistro || null,
      autor: { nome: b.userNome ?? b.criadoPor ?? null, id: b.userId ?? null },
    });
    if (!freteTrava.ok) throw new Error(freteTrava.erro);
    if (freteTrava.ajustada) {
      // infoAdicionais é tudo-ou-nada: categoria + conta + data. Sem elas na janela, usa as do CT-e.
      let base = infoAdicionaisFinal;
      if (!base?.cCategCompra || !base?.nIdConta) {
        const fin = await consultarRecebimentoFinanceiro(conta, idReceb);
        base = { ...(base || {}), cCategCompra: base?.cCategCompra || fin.categoria || '', nIdConta: base?.nIdConta || fin.nIdConta || 0, dRegistro: '' } as any;
      }
      if (!base?.cCategCompra || !base?.nIdConta) {
        throw new Error(`A data de registro do frete precisa ser ${freteTrava.dRegistro} (a da nota da carga), e a Omie só aceita trocar a data junto com categoria e conta corrente: preencha as duas em "Financeiro / Classificação".`);
      }
      infoAdicionaisFinal = { ...(base as any), dRegistro: freteTrava.dRegistro };
    }
  }
  if (cfopCte) {
    await alterarRecebimentoCabec(conta, { idReceb, chaveNFe, cteCfopEntrada: cfopCte });
  }

  let cabecAlterado: any = null;
  if (infoAdicionaisFinal || observacoesFinal != null || b.parcelas) {
    try {
      cabecAlterado = await alterarRecebimentoCabec(conta, {
        idReceb, chaveNFe,
        infoAdicionais: infoAdicionaisFinal,
        observacoes: observacoesFinal ?? null,
        parcelasEditar: b.parcelas ?? null,
      });
    } catch (e: any) {
      // nao aborta a entrada por causa dos campos financeiros; propaga aviso no retorno
      cabecAlterado = { ok: false, erro: e?.message || String(e) };
    }
  }
  // frete: a data de registro ajustada é a trava — sem ela, não conclui
  if (freteTrava?.ajustada && cabecAlterado?.ok === false) {
    throw new Error(`Não deu para mudar a data de registro do frete para ${freteTrava.dRegistro} (a da nota da carga): ${cabecAlterado.erro}`);
  }

  const r = await concluirRecebimento(conta, { idReceb, chaveNFe });
  cache.invalidatePrefix(`analise:${conta}:`);
  cache.invalidatePrefix(`pendentes:${conta}:`);
  // remove SO esta NF do snapshot guardado (mantem o historico congelado, sem recompute pesado)
  await removerNfDoSnapshot(conta, idReceb, chaveNFe);

  // aprende o mapa CFOP-saida(fornecedor) -> CFOP-entrada com o que a Omie ACEITOU nesta
  // entrada concluida (best-effort). So itens EDITAR com os dois CFOPs preenchidos.
  void aprenderCfopEntrada(conta, itensIn
    .filter((it) => String(it.cAcao || '').toUpperCase() !== 'IGNORAR' && it.cfopForn && it.cfopEntrada)
    .map((it) => ({ cfopSaida: it.cfopForn as string, cfopEntrada: it.cfopEntrada as string, ncm: it.ncm ?? null })), b.userId ?? null);

  supabase
    .from('cmc_sync_log')
    .insert({
      conta_omie: conta,
      fim: new Date().toISOString(),
      status: 'recebimento_concluido',
      parametros: {
        idReceb,
        chaveNFe,
        naoGerarFinanceiro: b.naoGerarFinanceiro,
        naoGerarMovEstoque: b.naoGerarMovEstoque,
        cfops: itensIn.map((i) => ({ s: i.nSequencia, c: i.cfopEntrada })),
        associacoes: aAssociar.map((i) => ({ s: i.nSequencia, idProduto: i.associarIdProduto })),
        produtosCriados,
        respAssociar,
        respAlterar: alterado,
        respConcluir: r.rawResponse,
      },
    })
    .then(({ error }: any) => {
      if (error) console.warn('[cmc] cmc_sync_log:', error.message);
    });

  // preço de venda (depois de concluir: o produto novo já existe). Não desfaz a entrada.
  let precos: PrecoResultado[] = [];
  let precosErro: string | null = null;
  if (Array.isArray(b.precosVenda) && b.precosVenda.length && (r.idReceb ?? idReceb) != null) {
    try { precos = await aplicarPrecosVenda(conta, (r.idReceb ?? idReceb) as number | string, b.precosVenda); }
    catch (e: any) { precosErro = e?.message || String(e); }
  }

  // log interno nosso (Supabase) da entrada
  logEntradaReceb({
    conta,
    idReceb,
    numeroNFe: b.numeroNFe ?? null,
    tipo: b.tipo ?? null,
    acao: 'dar_entrada',
    userId: b.userId ?? null,
    userNome: b.userNome ?? b.criadoPor ?? null,
    payload: {
      chaveNFe,
      naoGerarFinanceiro: b.naoGerarFinanceiro,
      naoGerarMovEstoque: b.naoGerarMovEstoque,
      cfops: itensIn.map((i) => ({ s: i.nSequencia, c: i.cfopEntrada })),
      associacoes: associados.map((a) => ({
        s: a.nSequencia, idProduto: a.idProduto, desc: a.descricaoProduto,
        cmcAtual: a.cmcAtual, cmcProjetado: a.cmcProjetado, alerta: a.alerta,
      })),
      precosVenda: precos.length ? precos : undefined,
      precosErro: precosErro || undefined,
      produtosCriados: produtosCriados.length ? produtosCriados : undefined,
    },
    resultado: { idReceb: r.idReceb, descStatus: r.descStatus, ajustado: !!alterado, associados: associados.length, cabec: cabecAlterado },
  });

  return { ok: true, idReceb: r.idReceb, descStatus: r.descStatus, ajustado: !!alterado, associados, cabec: cabecAlterado, precos, precosErro, produtosCriados, frete: freteTrava ? { dRegistro: freteTrava.dRegistro, ajustada: freteTrava.ajustada, notas: freteTrava.ligadas.map((n: any) => n.numero || n.idReceb) } : null };
}
