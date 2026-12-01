// Lê o histórico de cada processo no banco e devolve o processo minerado (aba "Processos" de
// /atividades). Uma função por processo; a regra de cada fonte mora em adaptadores.ts (pura).
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { paginar } from '@/lib/db/paginar';
import { PHASES } from '@/lib/pos/constants';
import { atorDe, eventosDasOS, minerarProcesso, ordemFasesOS, type EventoProcesso, type LinhaLogOS, type ResumoProcesso } from './mineracao';
import { processoInfo, type ProcessoId } from './catalogo';
import {
  eventosDeHistorico, marcasLogPPV, marcasLogPVM, eventosDeAudit, marcasDeAudit, juntarSemRepetir, ladoHistGenerico,
  eventosSC, eventosTickets, eventosVendaMaquina, noPeriodo, type LinhaAudit, type LinhaEventoTicket,
} from './adaptadores';

export interface ResultadoProcesso extends ResumoProcesso {
  processo: ProcessoId;
  linhasLidas: number;
  avisos: string[];
}

interface Ctx {
  de: string | null;
  ate: string | null;
  nomes: Record<string, string>;
  nomesPorId: Record<string, string>;
  avisos: string[];
  lidas: number;
}

/** Desde quando a venda de máquina tem datas reais (antes disso, criado_em é o backfill de 21/08/2026). */
export const VENDA_DESDE = '2026-08-22T00:00:00-03:00';

const MSG_HIST = 'O histórico de fase deste quadro ainda não está ligado no banco (falta aplicar sql/processos-status-hist.sql). Por enquanto aparecem só os movimentos que o registro de atividades guardou.';
const faltaTabela = (e: { message?: string; code?: string } | null) => !!e && (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache/i.test(e.message || ''));

function erro(e: { message: string } | null, onde: string) {
  if (e) throw new Error(`${onde}: ${e.message}`);
}

async function lerTudo<T>(onde: string, consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, ctx: Ctx): Promise<T[]> {
  const { data, error } = await paginar<T>(consulta, { max: 300_000 });
  erro(error, onde);
  ctx.lidas += data.length;
  return data;
}

async function carregarNomes(): Promise<{ nomes: Record<string, string>; nomesPorId: Record<string, string> }> {
  const { data } = await supabaseAdmin.from('financeiro_usu').select('id,nome,email');
  const nomes: Record<string, string> = {}, nomesPorId: Record<string, string> = {};
  for (const u of data || []) {
    if (u.email && u.nome) nomes[String(u.email).toLowerCase()] = String(u.nome);
    if (u.id && u.nome) nomesPorId[String(u.id)] = String(u.nome);
  }
  return { nomes, nomesPorId };
}

// Histórico genérico gravado por trigger (Requisições, Financeiro). Tabela ausente = aviso, não erro.
async function histGenerico(processo: string, ctx: Ctx): Promise<EventoProcesso[]> {
  type L = { caso: string; status_de: string | null; status_para: string; usuario_id: string | null; usuario_email: string | null; criado_em: string };
  const { data, error } = await paginar<L>((a, b) => supabaseAdmin.from('processos_status_hist')
    .select('caso,status_de,status_para,usuario_id,usuario_email,criado_em').eq('processo', processo).order('id').range(a, b));
  if (error) {
    if (faltaTabela(error as { message: string; code?: string })) { ctx.avisos.push(MSG_HIST); return []; }
    erro(error, 'processos_status_hist');
  }
  ctx.lidas += data.length;
  return ladoHistGenerico(data, ctx.nomesPorId, ctx.nomes);
}

async function auditMovimentos(sistema: string, entidade: string, ctx: Ctx): Promise<LinhaAudit[]> {
  return lerTudo<LinhaAudit>(`audit_log ${sistema}`, (a, b) => supabaseAdmin.from('audit_log')
    .select('entidade_id,user_nome,acao,detalhes,created_at').eq('sistema', sistema).eq('acao', 'mover_status').eq('entidade', entidade)
    .order('id').range(a, b), ctx);
}

// ---------------- um carregador por processo ----------------

async function os(ctx: Ctx) {
  const linhas = await lerTudo<LinhaLogOS>('logs_ppo', (a, b) => {
    let q = supabaseAdmin.from('logs_ppo').select('Id_ppo,UsuEmail,acao,Status_Anterior,Status_Atual,created_at')
      .not('Status_Atual', 'is', null).neq('Status_Atual', '').order('id').range(a, b);
    if (ctx.de) q = q.gte('created_at', `${ctx.de}T00:00:00-03:00`);
    if (ctx.ate) q = q.lte('created_at', `${ctx.ate}T23:59:59-03:00`);
    return q;
  }, ctx);
  // Robôs ficam no fluxo (separados por tipo): tirá-los abriria buracos no caminho das OS.
  return { eventos: eventosDasOS(linhas, ctx.nomes), ordem: ordemFasesOS(PHASES), fasesReais: PHASES as string[], jaFiltrado: true };
}

async function ppv(ctx: Ctx) {
  type H = { id_pedido: string; status_de: string | null; status_para: string; criado_em: string };
  type Lg = { id_ppv: string | null; acao: string | null; usuario_email: string | null; data_hora: string | null };
  const [hist, logs] = await Promise.all([
    lerTudo<H>('pedidos_status_hist', (a, b) => supabaseAdmin.from('pedidos_status_hist').select('id_pedido,status_de,status_para,criado_em').like('id_pedido', 'PPV-%').order('id').range(a, b), ctx),
    lerTudo<Lg>('logs_ppv', (a, b) => supabaseAdmin.from('logs_ppv').select('id_ppv,acao,usuario_email,data_hora').like('id_ppv', 'PPV-%').order('id').range(a, b), ctx),
  ]);
  // logs com data de minuto ("01/12/2026 08:19"): janela de 3 min
  return { eventos: eventosDeHistorico(hist.map((h) => ({ caso: h.id_pedido, de: h.status_de, para: h.status_para, em: h.criado_em })), marcasLogPPV(logs, ctx.nomes), 3 * 60000, marcasLogPPV(logs, ctx.nomes, true)) };
}

async function garantias(ctx: Ctx) {
  type G = { garantia_id: string; status_anterior: string | null; status_novo: string; ator: string | null; created_at: string };
  const linhas = await lerTudo<G>('garantia_eventos', (a, b) => supabaseAdmin.from('garantia_eventos')
    .select('garantia_id,status_anterior,status_novo,ator,created_at').not('status_novo', 'is', null).order('created_at').order('id').range(a, b), ctx);
  return { eventos: eventosDeHistorico(linhas.map((l) => ({ caso: l.garantia_id, de: l.status_anterior, para: l.status_novo, em: l.created_at, ator: atorDe(l.ator, ctx.nomes) }))) };
}

async function eventosDeTickets(tipo: string, ctx: Ctx): Promise<LinhaEventoTicket[]> {
  const linhas = await lerTudo<LinhaEventoTicket & { tickets?: unknown }>(`tickets_eventos ${tipo}`, (a, b) => supabaseAdmin.from('tickets_eventos')
    .select('ticket_id,autor_id,tipo,payload,created_at,tickets!inner(tipo)').eq('tickets.tipo', tipo)
    .in('tipo', ['criacao', 'status', 'sc_criada', 'qtd_alterada', 'parecer_financeiro', 'pc_emitido'])
    .order('created_at').order('id').range(a, b), ctx);
  return linhas.map(({ tickets: _t, ...l }) => l);
}

async function sc(ctx: Ctx) {
  return { eventos: eventosSC(await eventosDeTickets('compras', ctx), ctx.nomesPorId) };
}

async function tickets(ctx: Ctx) {
  return { eventos: eventosTickets(await eventosDeTickets('generico', ctx), ctx.nomesPorId) };
}

async function pedidosMaquinas(ctx: Ctx) {
  type H = { pedido_id: number; status_de: string | null; status_para: string; criado_em: string };
  type Lg = { pedido_id: number; acao: string | null; usuario: string | null; criado_em: string };
  const [hist, logs] = await Promise.all([
    lerTudo<H>('pedidos_maquinas_status_hist', (a, b) => supabaseAdmin.from('pedidos_maquinas_status_hist').select('pedido_id,status_de,status_para,criado_em').order('id').range(a, b), ctx),
    lerTudo<Lg>('pedidos_maquinas_logs', (a, b) => supabaseAdmin.from('pedidos_maquinas_logs').select('pedido_id,acao,usuario,criado_em').order('id').range(a, b), ctx),
  ]);
  return { eventos: eventosDeHistorico(hist.map((h) => ({ caso: String(h.pedido_id), de: h.status_de, para: h.status_para, em: h.criado_em })), marcasLogPVM(logs, ctx.nomes), 2 * 60000) };
}

async function eventosPropostas(ctx: Ctx): Promise<EventoProcesso[]> {
  type H = { registro_id: number; status_de: string | null; status_para: string; criado_em: string };
  const [hist, audit] = await Promise.all([
    lerTudo<H>('proposta_status_hist', (a, b) => supabaseAdmin.from('proposta_status_hist').select('registro_id,status_de,status_para,criado_em').eq('entidade', 'cliente').order('id').range(a, b), ctx),
    lerTudo<LinhaAudit>('audit_log propostas', (a, b) => supabaseAdmin.from('audit_log').select('entidade_id,user_nome,acao,detalhes,created_at')
      .eq('sistema', 'Proposta Comercial').in('acao', ['mover_status', 'criar']).order('id').range(a, b), ctx),
  ]);
  return eventosDeHistorico(hist.map((h) => ({ caso: String(h.registro_id), de: h.status_de, para: h.status_para, em: h.criado_em })), marcasDeAudit(audit, ctx.nomes), 2 * 60000);
}

async function propostas(ctx: Ctx) {
  return { eventos: await eventosPropostas(ctx) };
}

async function vendaMaquina(ctx: Ctx) {
  type P = { id: number; criado_em: string | null; id_fabrica_ref: string | null };
  type F = { id: number; criado_em: string | null; criado_por: string | null };
  type V = { id: number; proposta_id: number | null; status: string; criado_em: string | null; criado_por: string | null; enviado_omie_em: string | null; faturado_omie_em: string | null; faturado_por: string | null; status_desde: string | null };
  type T = { id: string; created_at: string; solicitante_id: string | null; payload: Record<string, unknown> | null };
  const [props, evProp, fabs, pvms, scsTk, scsEv] = await Promise.all([
    lerTudo<P>('Formulario', (a, b) => supabaseAdmin.from('Formulario').select('id,criado_em,id_fabrica_ref').is('deleted_at', null).order('id').range(a, b), ctx),
    eventosPropostas(ctx),
    lerTudo<F>('Proposta_Fabrica', (a, b) => supabaseAdmin.from('Proposta_Fabrica').select('id,criado_em,criado_por').is('deleted_at', null).order('id').range(a, b), ctx),
    lerTudo<V>('pedidos_maquinas', (a, b) => supabaseAdmin.from('pedidos_maquinas')
      .select('id,proposta_id,status,criado_em,criado_por,enviado_omie_em,faturado_omie_em,faturado_por,status_desde').order('id').range(a, b), ctx).catch((e) => {
      ctx.avisos.push(`Pedidos de Máquinas não foram lidos (${(e as Error).message}).`); return [] as V[];
    }),
    lerTudo<T>('tickets compras', (a, b) => supabaseAdmin.from('tickets').select('id,created_at,solicitante_id,payload').eq('tipo', 'compras').order('id').range(a, b), ctx),
    eventosDeTickets('compras', ctx),
  ]);
  const pcs = new Map<string, LinhaEventoTicket>();
  for (const e of scsEv) if (e.tipo === 'pc_emitido' && !pcs.has(e.ticket_id)) pcs.set(e.ticket_id, e);
  const nomeId = (id: string | null) => (id ? { quem: ctx.nomesPorId[id] || 'Usuário sem cadastro', tipo: 'pessoa' as const } : { quem: 'Automático do portal', tipo: 'robo' as const });
  const num = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const eventos = eventosVendaMaquina({
    propostas: props, eventosProposta: evProp, fabricas: fabs, pvms, desde: VENDA_DESDE,
    scs: scsTk.map((t) => {
      const pc = pcs.get(t.id);
      return {
        id: t.id, criado_em: t.created_at, criado_por: nomeId(t.solicitante_id),
        pedido_fabrica_id: num(t.payload?.pedido_fabrica_id), pedido_maquina_id: num(t.payload?.pedido_maquina_id),
        pc_em: pc?.created_at || null, pc_por: pc ? nomeId(pc.autor_id) : null,
      };
    }),
  }, ctx.nomes);
  return { eventos };
}

async function financeiro(sistemaEntidade: string, processo: string, ctx: Ctx) {
  const [audit, hist] = await Promise.all([auditMovimentos('financeiro', sistemaEntidade, ctx), histGenerico(processo, ctx)]);
  return { eventos: juntarSemRepetir(eventosDeAudit(audit, ctx.nomes), hist) };
}

async function requisicoes(ctx: Ctx) {
  const [hist, audit] = await Promise.all([histGenerico('requisicoes', ctx), auditMovimentos('requisicoes', 'requisicao', ctx)]);
  return { eventos: juntarSemRepetir(hist, eventosDeAudit(audit, ctx.nomes)) };
}

const CARREGADORES: Record<ProcessoId, (ctx: Ctx) => Promise<{ eventos: EventoProcesso[]; ordem?: string[]; fasesReais?: string[]; jaFiltrado?: boolean }>> = {
  os, ppv, garantias, sc, tickets, propostas,
  'pedidos-maquinas': pedidosMaquinas,
  'venda-maquina': vendaMaquina,
  'financeiro-receber': (ctx) => financeiro('Chamado_NF', 'financeiro-receber', ctx),
  'financeiro-pagar': (ctx) => financeiro('finan_pagar', 'financeiro-pagar', ctx),
  requisicoes,
};

export async function carregarProcesso(id: ProcessoId, filtro: { de: string | null; ate: string | null }): Promise<ResultadoProcesso> {
  const info = processoInfo(id);
  const ctx: Ctx = { ...filtro, ...(await carregarNomes()), avisos: [], lidas: 0 };
  const r = await CARREGADORES[id](ctx);
  const eventos = r.jaFiltrado ? r.eventos : noPeriodo(r.eventos, filtro.de, filtro.ate);
  const resumo = minerarProcesso(eventos, { ordem: r.ordem || info.ordem, finais: info.finais, maxCaminhos: 12, fasesReais: r.fasesReais });
  return { processo: id, linhasLidas: ctx.lidas, avisos: ctx.avisos, ...resumo };
}
