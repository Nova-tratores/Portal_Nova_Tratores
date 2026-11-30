// Tickets internos — regras de negócio no SERVIDOR (uso exclusivo nas rotas
// /api/tickets/*, via service role). O browser só LÊ (RLS); toda mutação passa
// por aqui para garantir transições válidas, timeline imutável e notificações.
import { temCentral } from '@/lib/trabalho/modulo'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { filtrarDestinatarios, type PrefsDestinatario } from '@/lib/notif/prefs'
import { detalhesCurtos, registrarAtividade } from '@/lib/atividades/registrar'
import type { Autenticado } from '@/lib/auth/server'
import type { Ticket, TicketParticipante, TicketStatus, EventoTipo } from './constantes'
import { STATUS_FINAIS, statusDisponiveis } from './constantes'
import {
  COLS_REQ_RESUMO, normalizarCotacoes, resumoRequisicao,
  type RequisicaoResumo, type TicketVinculo, type TicketVinculoEnriquecido,
} from './vinculos'

// Acesso ao módulo (espelha temAcesso do usePermissoes, no servidor).
export function temModuloTickets(auth: Autenticado): boolean {
  if (auth.isAdmin) return true
  return temCentral(auth.modulos)
}

export interface TicketCarregado {
  ticket: Ticket
  participantes: TicketParticipante[]
}

export async function carregarTicket(id: string): Promise<TicketCarregado | null> {
  // Ticket e participantes juntos (uma ida ao banco a menos em toda rota).
  const [{ data: ticket }, { data: participantes }] = await Promise.all([
    supabaseAdmin.from('tickets').select('*').eq('id', id).maybeSingle(),
    supabaseAdmin.from('tickets_participantes').select('*').eq('ticket_id', id).order('created_at'),
  ])
  if (!ticket) return null
  return { ticket: ticket as Ticket, participantes: (participantes || []) as TicketParticipante[] }
}

export function ehParticipanteAtivo(participantes: TicketParticipante[], userId: string): boolean {
  return participantes.some((p) => p.user_id === userId && !p.removido_em)
}

// Quem pode VER (espelha a função SQL tickets_pode_ver, pro server decidir 403/404).
// Em quadro, a visibilidade do QUADRO manda (sql/tickets-quadros.sql): esta
// versão síncrona responde só pelo que não depende do quadro — use podeVerTicket.
export function podeVer(t: Ticket, participantes: TicketParticipante[], auth: Autenticado): boolean {
  if (auth.isAdmin) return true
  if (t.solicitante_id === auth.userId || t.responsavel_id === auth.userId) return true
  if (ehParticipanteAtivo(participantes, auth.userId)) return true
  return !t.quadro_id && t.visibilidade === 'publico'
}

// Quem pode VER, incluindo quem enxerga o quadro (bloco) do ticket.
// Bloco é de quem recebeu: ticket PRIVADO num bloco fica só com os envolvidos;
// "publico" num bloco = compartilhado com quem vê o bloco (sql/tickets-blocos.sql).
export async function podeVerTicket(t: Ticket, participantes: TicketParticipante[], auth: Autenticado): Promise<boolean> {
  if (podeVer(t, participantes, auth)) return true
  if (!t.quadro_id || t.visibilidade !== 'publico') return false
  const { data: q } = await supabaseAdmin
    .from('tickets_quadros').select('visibilidade, criado_por').eq('id', t.quadro_id).maybeSingle()
  if (!q) return false
  if (q.visibilidade === 'publico' || q.criado_por === auth.userId) return true
  const { data: m } = await supabaseAdmin
    .from('tickets_quadro_membros').select('user_id').eq('quadro_id', t.quadro_id).eq('user_id', auth.userId).maybeSingle()
  return !!m
}

// Envolvidos "ativos" de um ticket (para notificar): solicitante + responsável
// + participantes não removidos.
export function envolvidos(t: Ticket, participantes: TicketParticipante[]): string[] {
  const ids = new Set<string>([t.solicitante_id, t.responsavel_id])
  for (const p of participantes) if (!p.removido_em) ids.add(p.user_id)
  return [...ids]
}

// Garante presença na tabela de participantes (insere ou "revive" removido).
// Regra de ouro (ADR-002): entrar é fácil; ninguém sai como efeito colateral.
export async function garantirParticipante(ticketId: string, userId: string, adicionadoPor: string | null) {
  const { data: existente } = await supabaseAdmin
    .from('tickets_participantes')
    .select('id, removido_em')
    .eq('ticket_id', ticketId)
    .eq('user_id', userId)
    .maybeSingle()
  if (!existente) {
    await supabaseAdmin.from('tickets_participantes').insert({
      ticket_id: ticketId, user_id: userId, adicionado_por: adicionadoPor,
    })
  } else if (existente.removido_em) {
    await supabaseAdmin.from('tickets_participantes').update({ removido_em: null }).eq('id', existente.id)
  }
}

// Timeline append-only + carimbo de última atividade.
export async function registrarEvento(
  ticketId: string,
  autorId: string | null,
  tipo: EventoTipo,
  payload: Record<string, unknown> = {},
): Promise<string | null> {
  const { error } = await supabaseAdmin.from('tickets_eventos').insert({
    ticket_id: ticketId, autor_id: autorId, tipo, payload,
  })
  if (error) return error.message
  await supabaseAdmin
    .from('tickets')
    .update({ ultima_atividade_em: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', ticketId)
  void auditarEvento(ticketId, autorId, tipo, payload)
  return null
}

// Sistema da aba Atividades pelo tipo do ticket. POP fica de fora: as rotas
// /api/pops/* registram as ações do POP com nome próprio.
const SISTEMA_DO_TIPO: Record<string, string> = {
  generico: 'tickets', reuniao: 'reunioes', compras: 'solicitacao-compras', war_room: 'war-room',
}

// Cada evento feito por uma PESSOA também vai para o audit_log (aba Atividades).
// Robô (autor nulo) não entra. Ticket privado: só o número, sem título nem valores.
async function auditarEvento(ticketId: string, autorId: string | null, tipo: EventoTipo, payload: Record<string, unknown>) {
  if (!autorId) return
  try {
    const { data: t } = await supabaseAdmin.from('tickets')
      .select('numero, titulo, tipo, visibilidade').eq('id', ticketId).maybeSingle()
    if (!t || t.tipo === 'pop' || t.tipo === 'pop_revisao') return
    const privado = t.visibilidade === 'privado'
    const nomeTipo = t.tipo === 'reuniao' ? 'Reunião' : t.tipo === 'compras' ? 'SC' : 'Ticket'
    const detalhes = detalhesCurtos(payload)
    await registrarAtividade({
      userId: autorId,
      sistema: SISTEMA_DO_TIPO[t.tipo as string] ?? 'tickets',
      acao: tipo,
      entidade: t.tipo as string,
      entidadeId: ticketId,
      entidadeLabel: privado ? `${nomeTipo} privado #${t.numero}` : `#${t.numero} ${t.titulo}`,
      detalhes: privado ? (detalhes.campo ? { campo: detalhes.campo } : {}) : detalhes,
    })
  } catch { /* melhor esforço */ }
}

// Notifica via portal_notificacoes (sino do portal). Nunca notifica o autor;
// respeita as preferências de silenciamento (módulo 'tickets').
// `variante` vai na coluna `icone` e dá ao aviso ícone/cor próprios no sino
// (PortalLayout → NOTIF_ICONS); sem variante = ícone padrão de tickets.
// 'ticket_entregue' = alguém CONCLUIU (resolvido) — além do sino, abre um modal na tela de quem recebe (AvisoTarefaConcluida).
export type VarianteNotifTicket = 'tarefa_nova' | 'tarefa_feita' | 'ticket_resposta' | 'ticket_concluido' | 'ticket_entregue'

export async function notificarTicket(
  t: Ticket,
  destinatarios: string[],
  autorId: string | null,
  titulo: string,
  descricao?: string,
  variante?: VarianteNotifTicket,
  /** Outro destino para o clique (ex.: /reunioes/:id). Padrão: /tickets/:id. */
  link?: string,
) {
  const alvo = [...new Set(destinatarios)].filter((id) => id && id !== autorId)
  if (alvo.length === 0) return
  const { data: prefs } = await supabaseAdmin
    .from('portal_permissoes')
    .select('user_id, categoria, notif_silenciado')
    .in('user_id', alvo)
  const porPrefs = new Set(filtrarDestinatarios('tickets', (prefs || []) as PrefsDestinatario[]))
  // Quem não tem linha em portal_permissoes recebe mesmo assim (sem prefs = sem silêncio)
  const comLinha = new Set((prefs || []).map((p: { user_id: string }) => p.user_id))
  const finais = alvo.filter((id) => !comLinha.has(id) || porPrefs.has(id))
  if (finais.length === 0) return
  await supabaseAdmin.from('portal_notificacoes').insert(
    finais.map((user_id) => ({
      user_id,
      tipo: 'tickets',
      titulo,
      descricao: descricao || null,
      link: link || `/tickets/${t.id}`,
      icone: variante || null,
    })),
  )
}

// Devolve mensagem de erro ou null se a transição é permitida para este ator.
// (Mapa de transições em constantes.ts — compartilhado com a UI.)
export function validarTransicao(
  t: Ticket,
  para: TicketStatus,
  auth: Autenticado,
): string | null {
  if (para === t.status) return 'O ticket já está neste status.'
  // Mesma regra dos botões da tela (statusDisponiveis) — os dois nunca discordam.
  const souResponsavel = t.responsavel_id === auth.userId
  const souSolicitante = t.solicitante_id === auth.userId
  if (statusDisponiveis(t.status, souResponsavel, souSolicitante, auth.isAdmin).includes(para)) return null
  if (STATUS_FINAIS.includes(t.status)) return 'Ticket já encerrado — só um admin reabre.'
  if (para === 'fechado') return 'Só o solicitante confirma o fechamento (após resolvido).'
  if (para === 'cancelado') return 'Só o solicitante pode cancelar o ticket.'
  return 'Você não pode fazer esta mudança de status.'
}

// ---------------------------------------------------------------------
// Vínculos (tickets_vinculos) — sql/tickets-vinculos.sql
// ---------------------------------------------------------------------
export async function buscarRequisicaoResumo(id: number): Promise<RequisicaoResumo | null> {
  if (!Number.isFinite(id) || id <= 0) return null
  const { data } = await supabaseAdmin
    .from('Requisicao')
    .select(COLS_REQ_RESUMO)
    .eq('id', id)
    .maybeSingle()
  return data ? resumoRequisicao(data as Record<string, unknown>) : null
}

// Vínculos do ticket ENRIQUECIDOS: resumo da requisição + cotações normalizadas
// (req_cotacao é 1:1, PK = id da requisição). Valor nunca é somado em SQL —
// valor_despeza/valorN são TEXT BR/US misto; o parse é na lib pura.
export async function carregarVinculos(ticketId: string): Promise<TicketVinculoEnriquecido[]> {
  const { data } = await supabaseAdmin
    .from('tickets_vinculos')
    .select('*')
    .eq('ticket_id', ticketId)
    .order('created_at')
  const vinculos = (data || []) as TicketVinculo[]
  if (vinculos.length === 0) return []

  const idsReq = vinculos
    .filter((v) => v.vinculo_tipo === 'requisicao' && /^\d+$/.test(v.vinculo_ref))
    .map((v) => Number(v.vinculo_ref))

  const reqs = new Map<number, RequisicaoResumo>()
  const cots = new Map<number, Record<string, unknown>>()
  if (idsReq.length > 0) {
    const [r, c] = await Promise.all([
      supabaseAdmin.from('Requisicao').select(COLS_REQ_RESUMO).in('id', idsReq),
      supabaseAdmin.from('req_cotacao').select('*').in('id', idsReq),
    ])
    for (const row of (r.data || []) as Record<string, unknown>[]) {
      const resumo = resumoRequisicao(row)
      reqs.set(resumo.id, resumo)
    }
    for (const row of (c.data || []) as Record<string, unknown>[]) cots.set(Number(row.id), row)
  }

  // Anexo da cotação: path no bucket público `requisicoes` (idioma de foto_nf).
  const urlAnexo = (p: string) =>
    p.startsWith('http') ? p : supabaseAdmin.storage.from('requisicoes').getPublicUrl(p).data.publicUrl

  return vinculos.map((v) => {
    const id = Number(v.vinculo_ref)
    const requisicao = reqs.get(id)
    return {
      ...v,
      existe: !!requisicao,
      requisicao,
      cotacoes: requisicao ? normalizarCotacoes(cots.get(id), urlAnexo) : [],
    }
  })
}

// Campos derivados de uma mudança de status.
export function camposDoStatus(para: TicketStatus): Partial<Ticket> {
  const agora = new Date().toISOString()
  if (para === 'resolvido') return { status: para, resolvido_em: agora }
  if (para === 'fechado') return { status: para, fechado_em: agora }
  if (para === 'cancelado') return { status: para, fechado_em: agora }
  // voltou para uma fase ativa (inclusive reaberto por admin): limpa as datas de fim
  return { status: para, resolvido_em: null, fechado_em: null }
}
