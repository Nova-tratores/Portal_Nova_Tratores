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
import {
  eventosDeMarcos, combinarComHistorico, marcosRecebimentos, marcosPecas, marcosRemessas, marcosFrota, marcosFeedbacks,
  marcosCriacaoESituacao, marcosOpas,
} from './marcos';
import { atividadesDeAudit, atividadesDeTexto, categoriaTexto, resumirAtividades, type Atividade, type LinhaAuditAtividade, type ResumoAtividades } from './atividades';

export interface ResultadoProcesso extends ResumoProcesso {
  processo: ProcessoId;
  linhasLidas: number;
  avisos: string[];
  /** O que os logs registram além das trocas de fase (só quando pedido). */
  atividades?: ResumoAtividades | null;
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

// ---------------- módulos por marcos (datas soltas) ----------------

type Resposta<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
// colunas montadas em texto: o tipo do Supabase não sabe o formato da linha, então a leitura diz qual é
const ler = <T,>(ctx: Ctx, tabela: string, colunas: string, ordem: string, filtro?: (q: any) => any) => // eslint-disable-line @typescript-eslint/no-explicit-any
  lerTudo<T>(tabela, (a, b) => {
    let q = supabaseAdmin.from(tabela).select(colunas);
    if (filtro) q = filtro(q);
    return q.order(ordem).range(a, b) as unknown as Resposta<T>;
  }, ctx);

async function recebimentos(ctx: Ctx) {
  const l = await ler<Parameters<typeof marcosRecebimentos>[0][number]>(ctx, 'recebimentos_nfe', 'id_receb,emissao_nfe,recebido_em,status,criado_em', 'id_receb');
  return { eventos: eventosDeMarcos(marcosRecebimentos(l)) };
}

async function pecasSemEstoque(ctx: Ctx) {
  const l = await ler<Parameters<typeof marcosPecas>[0][number]>(ctx, 'pni_itens', 'id,criado_em,criado_por,verificado_em,verificado_por,decidido_em,decidido_por,encerrado_em,encerrado_por', 'id', (q) => q.is('deleted_at', null));
  return { eventos: eventosDeMarcos(marcosPecas(l, ctx.nomes, ctx.nomesPorId)) };
}

async function remessas(ctx: Ctx) {
  const [l, hist] = await Promise.all([
    ler<Parameters<typeof marcosRemessas>[0][number]>(ctx, 'remessas', 'id_remessa,conta_omie,emissao,status,atualizado_em', 'id_remessa'),
    histGenerico('remessas', ctx),
  ]);
  return { eventos: combinarComHistorico(eventosDeMarcos(marcosRemessas(l)), hist) };
}

async function frotaPendencias(ctx: Ctx) {
  const l = await ler<Parameters<typeof marcosFrota>[0][number]>(ctx, 'frota_pendencias', 'id,aberta_em,criado_em,aberta_por,status,resolvida_em,resolvida_por', 'id');
  return { eventos: eventosDeMarcos(marcosFrota(l, ctx.nomes, ctx.nomesPorId)) };
}

async function feedbacks(ctx: Ctx) {
  const [l, ch] = await Promise.all([
    ler<Parameters<typeof marcosFeedbacks>[0][number]>(ctx, 'feedback_registros', 'id,aberto_em,criado_em,status_atendimento,concluido_em,atualizado_em,atendente_nome', 'id'),
    ler<Parameters<typeof marcosFeedbacks>[1][number]>(ctx, 'feedback_chamada', 'feedback_id,iniciada_em,atendente_nome', 'id'),
  ]);
  return { eventos: eventosDeMarcos(marcosFeedbacks(l, ch, ctx.nomes)) };
}

async function criacaoESituacao(tabela: string, processo: string, faseInicial: string, colunas: string, ctx: Ctx) {
  const [l, hist] = await Promise.all([
    ler<Parameters<typeof marcosCriacaoESituacao>[0][number]>(ctx, tabela, colunas, 'id'),
    histGenerico(processo, ctx),
  ]);
  return { eventos: combinarComHistorico(eventosDeMarcos(marcosCriacaoESituacao(l, faseInicial, ctx.nomes, ctx.nomesPorId)), hist) };
}

async function opas(ctx: Ctx) {
  const [l, hist] = await Promise.all([
    ler<Parameters<typeof marcosOpas>[0][number]>(ctx, 'portal_opas', 'id,created_at,criado_por_nome,status,resolvido_at,resolvido_por_nome', 'id'),
    histGenerico('opas', ctx),
  ]);
  return { eventos: combinarComHistorico(eventosDeMarcos(marcosOpas(l, ctx.nomes)), hist) };
}

const CARREGADORES: Record<ProcessoId, (ctx: Ctx) => Promise<{ eventos: EventoProcesso[]; ordem?: string[]; fasesReais?: string[]; jaFiltrado?: boolean }>> = {
  os, ppv, garantias, sc, tickets, propostas,
  'pedidos-maquinas': pedidosMaquinas,
  'venda-maquina': vendaMaquina,
  'financeiro-receber': (ctx) => financeiro('Chamado_NF', 'financeiro-receber', ctx),
  'financeiro-pagar': (ctx) => financeiro('finan_pagar', 'financeiro-pagar', ctx),
  requisicoes,
  recebimentos,
  'pecas-sem-estoque': pecasSemEstoque,
  remessas,
  'frota-pendencias': frotaPendencias,
  feedbacks,
  orcamentos: (ctx) => criacaoESituacao('orcamentos', 'orcamentos', 'em_aberto', 'id,created_at,updated_at,status,criado_por', ctx),
  'crm-negocios': (ctx) => criacaoESituacao('negocios', 'crm-negocios', 'prospeccao', 'id,created_at,updated_at,status', ctx),
  opas,
};

// ---------------- atividades (o que os logs registram além das trocas de fase) ----------------

async function auditDe(ctx: Ctx, sistema: string, entidade: string, so?: string[]): Promise<LinhaAuditAtividade[]> {
  return lerTudo<LinhaAuditAtividade>(`audit_log ${sistema}`, (a, b) => {
    let q = supabaseAdmin.from('audit_log').select('entidade_id,user_nome,acao,detalhes,created_at').eq('sistema', sistema).eq('entidade', entidade);
    if (so) q = q.in('acao', so);
    return q.order('id').range(a, b);
  }, ctx);
}

const ROTULO_TICKET: Record<string, string> = {
  comentario: 'Comentou', edicao: 'Editou', anexo: 'Anexou arquivo', transferencia: 'Transferiu para outra pessoa',
  participante_adicionado: 'Incluiu participante', participante_removido: 'Tirou participante', pedido_atualizacao: 'Pediu atualização',
  vinculo_adicionado: 'Ligou uma requisição', vinculo_removido: 'Desligou uma requisição',
};
const ROTULO_GARANTIA: Record<string, string> = {
  checklist_salvo: 'Salvou o checklist', sincronizada_os: 'Atualizada a partir da OS', peca_forma: 'Definiu se a peça é reposta ou paga',
  retorno_fabrica: 'Anexou o retorno da fábrica', nota_vinculada: 'Ligou nota fiscal', nota_descartada: 'Descartou nota sugerida',
  nota_desfeita: 'Desfez a ligação da nota', sg_textos_formatados: 'Formatou os textos da SG', sg_enviado: 'Enviou a SG à fábrica',
  cobranca_nao_cobrar: 'Marcou requisição como não cobrada', cobranca_definir: 'Definiu a cobrança da requisição',
  pecas_importadas: 'Importou as peças da OS', localizacao: 'Registrou onde as peças estão', email_recebido: 'E-mail recebido', valores_recalculados: 'Recalculou os valores', anexo: 'Anexou arquivo',
  comentario: 'Comentou', devolucao_baixada: 'Baixou a devolução de peças', guarda_descartada: 'Descartou as peças guardadas',
};
const FASE_TICKET = new Set(['criacao', 'status', 'sc_criada', 'qtd_alterada', 'parecer_financeiro', 'pc_emitido']);

async function atividadesTickets(tipo: string, ctx: Ctx): Promise<Atividade[]> {
  type L = { ticket_id: string; autor_id: string | null; tipo: string; created_at: string };
  const l = await lerTudo<L>(`tickets_eventos ${tipo}`, (a, b) => supabaseAdmin.from('tickets_eventos')
    .select('ticket_id,autor_id,tipo,created_at,tickets!inner(tipo)').eq('tickets.tipo', tipo).order('created_at').order('id').range(a, b), ctx);
  return l.filter((e) => !FASE_TICKET.has(e.tipo)).map((e) => ({
    caso: e.ticket_id, em: e.created_at, acao: ROTULO_TICKET[e.tipo] || categoriaTexto(e.tipo),
    ...(e.autor_id ? { quem: ctx.nomesPorId[e.autor_id] || 'Usuário sem cadastro', tipo: 'pessoa' as const } : { quem: 'Automático do portal', tipo: 'robo' as const }),
  }));
}

const ATIVIDADES: Partial<Record<ProcessoId, (ctx: Ctx) => Promise<Atividade[]>>> = {
  os: async (ctx) => {
    type L = { Id_ppo: string | null; acao: string | null; UsuEmail: string | null; Status_Anterior: string | null; Status_Atual: string | null; created_at: string };
    const [logs, audit] = await Promise.all([
      lerTudo<L>('logs_ppo (ações)', (a, b) => supabaseAdmin.from('logs_ppo').select('Id_ppo,acao,UsuEmail,Status_Anterior,Status_Atual,created_at').order('id').range(a, b), ctx),
      auditDe(ctx, 'pos', 'ordem_servico', ['enviar_omie', 'pendencia_detectada']), // faturar já vem no log da OS
    ]);
    // linha que só muda de fase já está no fluxograma; "Ordem Criada" é a entrada na 1ª fase
    const acoes = logs.filter((l) => !(l.Status_Atual && l.Status_Anterior && l.Status_Anterior !== l.Status_Atual) && !/^ordem criada/i.test(String(l.acao || '')));
    return [...atividadesDeTexto(acoes.map((l) => ({ caso: l.Id_ppo, acao: l.acao, usuario: l.UsuEmail, em: l.created_at })), ctx.nomes), ...atividadesDeAudit(audit, ctx.nomes)];
  },
  ppv: async (ctx) => atividadesDeAudit(await auditDe(ctx, 'ppv', 'pedido'), ctx.nomes),
  requisicoes: async (ctx) => atividadesDeAudit(await auditDe(ctx, 'requisicoes', 'requisicao'), ctx.nomes),
  'financeiro-receber': async (ctx) => atividadesDeAudit(await auditDe(ctx, 'financeiro', 'Chamado_NF'), ctx.nomes),
  'financeiro-pagar': async (ctx) => atividadesDeAudit(await auditDe(ctx, 'financeiro', 'finan_pagar'), ctx.nomes),
  propostas: async (ctx) => atividadesDeAudit(await auditDe(ctx, 'Proposta Comercial', 'proposta'), ctx.nomes),
  garantias: async (ctx) => {
    type L = { garantia_id: string; tipo: string; ator: string | null; created_at: string };
    const l = await lerTudo<L>('garantia_eventos (ações)', (a, b) => supabaseAdmin.from('garantia_eventos').select('garantia_id,tipo,ator,created_at').is('status_novo', null).order('created_at').order('id').range(a, b), ctx);
    return atividadesDeTexto(l.map((e) => ({ caso: e.garantia_id, acao: ROTULO_GARANTIA[e.tipo] || e.tipo, usuario: e.ator, em: e.created_at })), ctx.nomes);
  },
  sc: (ctx) => atividadesTickets('compras', ctx),
  tickets: (ctx) => atividadesTickets('generico', ctx),
  'pedidos-maquinas': async (ctx) => {
    type L = { pedido_id: number; acao: string | null; usuario: string | null; criado_em: string };
    const l = await lerTudo<L>('pedidos_maquinas_logs (ações)', (a, b) => supabaseAdmin.from('pedidos_maquinas_logs').select('pedido_id,acao,usuario,criado_em').order('id').range(a, b), ctx);
    return atividadesDeTexto(l.filter((x) => !/^fase:/i.test(String(x.acao || ''))).map((x) => ({ caso: x.pedido_id, acao: x.acao, usuario: x.usuario, em: x.criado_em })), ctx.nomes);
  },
  remessas: async (ctx) => {
    type L = { id_remessa: number; tipo: string; user_nome: string | null; criado_em: string };
    const l = await lerTudo<L>('remessas_eventos', (a, b) => supabaseAdmin.from('remessas_eventos').select('id_remessa,tipo,user_nome,criado_em').order('id').range(a, b), ctx);
    return atividadesDeTexto(l.map((x) => ({ caso: x.id_remessa, acao: x.tipo, usuario: x.user_nome, em: x.criado_em })), ctx.nomes);
  },
  feedbacks: async (ctx) => {
    type L = { feedback_id: string | null; desfecho: string | null; atendente_nome: string | null; iniciada_em: string | null };
    const l = await lerTudo<L>('feedback_chamada (ligações)', (a, b) => supabaseAdmin.from('feedback_chamada').select('feedback_id,desfecho,atendente_nome,iniciada_em').order('id').range(a, b), ctx);
    return atividadesDeTexto(l.map((x) => ({ caso: x.feedback_id, acao: x.desfecho ? `Ligação ${x.desfecho}` : 'Ligação sem desfecho', usuario: x.atendente_nome, em: x.iniciada_em })), ctx.nomes);
  },
};

/** Nome legível dos casos que deram mais trabalho (GAR-0070, SC #12, PVM-0003…). */
async function rotularCasos(id: ProcessoId, a: ResumoAtividades) {
  const ids = a.maisTrabalhosos.map((x) => x.caso);
  if (!ids.length) return;
  const mapa = new Map<string, string>();
  try {
    if (id === 'garantias') {
      const { data } = await supabaseAdmin.from('garantias').select('id,numero').in('id', ids);
      for (const g of data || []) mapa.set(String(g.id), String(g.numero || ''));
    } else if (id === 'sc' || id === 'tickets') {
      const { data } = await supabaseAdmin.from('tickets').select('id,numero,titulo').in('id', ids);
      for (const t of data || []) mapa.set(String(t.id), `${id === 'sc' ? 'SC' : 'Ticket'} #${t.numero}${t.titulo ? ` · ${String(t.titulo).slice(0, 40)}` : ''}`);
    } else if (id === 'pedidos-maquinas') {
      const { data } = await supabaseAdmin.from('pedidos_maquinas').select('id,id_pedido').in('id', ids.map(Number));
      for (const p of data || []) mapa.set(String(p.id), String(p.id_pedido));
    }
  } catch { /* sem rótulo: fica o id */ }
  for (const x of a.maisTrabalhosos) x.rotulo = mapa.get(x.caso) || (/^\d+$/.test(x.caso) ? `#${x.caso}` : x.caso);
}

export function temAtividades(id: ProcessoId): boolean { return !!ATIVIDADES[id]; }

export async function carregarProcesso(id: ProcessoId, filtro: { de: string | null; ate: string | null }, opts: { atividades?: boolean } = {}): Promise<ResultadoProcesso> {
  const info = processoInfo(id);
  const ctx: Ctx = { ...filtro, ...(await carregarNomes()), avisos: [], lidas: 0 };
  const carregarAtiv = opts.atividades ? ATIVIDADES[id] : undefined;
  const [r, ativ] = await Promise.all([
    CARREGADORES[id](ctx),
    carregarAtiv ? carregarAtiv(ctx).catch((e) => { ctx.avisos.push(`Atividades: ${(e as Error).message}`); return null; }) : Promise.resolve(null),
  ]);
  const eventos = r.jaFiltrado ? r.eventos : noPeriodo(r.eventos, filtro.de, filtro.ate);
  const resumo = minerarProcesso(eventos, { ordem: r.ordem || info.ordem, finais: info.finais, maxCaminhos: 12, fasesReais: r.fasesReais });
  let atividades: ResumoAtividades | null = null;
  if (ativ) {
    const ini = filtro.de ? Date.parse(`${filtro.de}T00:00:00-03:00`) : -Infinity;
    const fim = filtro.ate ? Date.parse(`${filtro.ate}T23:59:59.999-03:00`) : Infinity;
    atividades = resumirAtividades(ativ.filter((a) => { const t = Date.parse(a.em); return t >= ini && t <= fim; }), eventos, info.finais);
    await rotularCasos(id, atividades);
  }
  return { processo: id, linhasLidas: ctx.lidas, avisos: ctx.avisos, ...resumo, atividades };
}

