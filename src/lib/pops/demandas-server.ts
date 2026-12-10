// POPs — Demandas de redação: banco (service role). SERVER-ONLY.
// Regras puras em ./demandas.ts. A situação é derivada das versões do POP; esta casca
// grava o que mudou, anda a fila de cada pessoa, cria/fecha o ticket de quem escreve e avisa.
// Chamado pela rota GET /api/pops/demandas, logo depois de enviar/decidir uma revisão
// (rotas /api/pops/[id]/acoes e /api/pops/revisao) e pelo agendador (tarefa 'pops-demandas', 15 min).
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { migrationFaltou } from '@/lib/marketing/erros'
import { feriadosExtras, feriadosNacionais } from '@/lib/assistente/horario'
import { camposDoStatus, garantirParticipante, notificarTicket, registrarEvento } from '@/lib/tickets/server'
import type { Ticket } from '@/lib/tickets/constantes'
import { rpc } from './server'
import {
  diaSP, planejar, somarDiasUteis,
  type DemandaBase, type EstadoVersaoDemanda, type Prioridade, type SituacaoDemanda,
} from './demandas'

export const MSG_MIGRATION_DEMANDAS = 'Falta aplicar sql/pops-demandas.sql no SQL Editor do Supabase.'

export interface DemandaRow extends DemandaBase {
  area_id: string
  titulo: string
  prioridade: Prioridade
  modelo_codigo: string | null
  origem: string | null
  quem_executa: string | null
  tarefas: string | null
  publicada_em: string | null
  devolucoes: number
  ticket_id: string | null
  cancelada_motivo: string | null
  criado_por: string | null
  criado_em: string
}

function ok<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error
  return r.data
}

function feriados(): Set<string> {
  const ano = new Date().getFullYear()
  return new Set([...feriadosNacionais(ano), ...feriadosNacionais(ano + 1), ...feriadosExtras()])
}

export function prazoDe(inicio: Date): Date {
  return somarDiasUteis(inicio, 1, feriados())
}

export async function carregarDemandas(): Promise<DemandaRow[]> {
  const { data, error } = await supabaseAdmin.from('pops_demandas').select('*').order('ordem')
  if (error) throw error
  return (data || []) as DemandaRow[]
}

/** Estado da ÚLTIMA versão de cada POP. */
async function estadosDosPops(popIds: string[]): Promise<Record<string, EstadoVersaoDemanda>> {
  const r: Record<string, EstadoVersaoDemanda> = {}
  if (!popIds.length) return r
  const { data, error } = await supabaseAdmin.from('pops_versoes')
    .select('pop_id, numero, estado').in('pop_id', popIds).order('numero', { ascending: false })
  if (error) throw error
  for (const v of (data || []) as { pop_id: string; estado: EstadoVersaoDemanda }[]) {
    if (!(v.pop_id in r)) r[v.pop_id] = v.estado
  }
  return r
}

// ---------------------------------------------------------------------------
// POP e ticket da demanda que começou
// ---------------------------------------------------------------------------
async function garantirPop(d: DemandaRow, autor: string): Promise<string> {
  if (d.pop_id) return d.pop_id
  let criado: { pop_id: string }
  const modelo = d.modelo_codigo
    ? ((await supabaseAdmin.from('pops').select('id').eq('codigo', d.modelo_codigo).maybeSingle()).data as { id: string } | null)
    : null
  if (modelo) {
    criado = await rpc('pops_duplicar', { p_origem: modelo.id, p_area: d.area_id, p_dono: d.escritor_id, p_autor: autor, p_titulo: d.titulo })
  } else {
    criado = await rpc('pops_criar', { p_area: d.area_id, p_titulo: d.titulo, p_dono: d.escritor_id, p_autor: autor, p_template_tipo: null, p_periodicidade: 365 })
  }
  ok(await supabaseAdmin.from('pops_demandas').update({ pop_id: criado.pop_id, atualizado_em: new Date().toISOString() }).eq('id', d.id).select('id'))
  d.pop_id = criado.pop_id
  return criado.pop_id
}

function descricaoTicket(d: DemandaRow, codigo: string, prazo: Date): string {
  const quando = prazo.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  return [
    `Escrever o POP ${codigo} — ${d.titulo}.`,
    `Prazo: ${quando} (1 dia útil). Quando enviar para revisão, este ticket fecha sozinho e começa o próximo POP da sua fila.`,
    d.tarefas ? `Tarefas que ele cobre: ${d.tarefas}.` : '',
    d.quem_executa ? `Quem executa no dia a dia: ${d.quem_executa}.` : '',
    `Abrir para escrever: /pops/${d.pop_id}/editar`,
  ].filter(Boolean).join('\n')
}

async function abrirTicket(d: DemandaRow, prazo: Date): Promise<void> {
  if (d.ticket_id || !d.pop_id) return
  const { data: pop } = await supabaseAdmin.from('pops').select('codigo').eq('id', d.pop_id).maybeSingle()
  const codigo = (pop as { codigo: string } | null)?.codigo || ''
  const solicitante = d.criado_por || d.escritor_id
  const t = ok(await supabaseAdmin.from('tickets').insert({
    tipo: 'generico', status: 'em_andamento', titulo: `Escrever POP ${codigo}: ${d.titulo}`.slice(0, 200),
    descricao: descricaoTicket(d, codigo, prazo), categoria: 'Outros', prazo: diaSP(prazo),
    visibilidade: 'privado', solicitante_id: solicitante, responsavel_id: d.escritor_id, aceite: 'ok',
    payload: { origem: 'pop_demanda', demanda_id: d.id, pop_id: d.pop_id },
  }).select('*').single()) as Ticket
  await garantirParticipante(t.id, d.escritor_id, null)
  if (solicitante !== d.escritor_id) await garantirParticipante(t.id, solicitante, null)
  await registrarEvento(t.id, null, 'criacao', { titulo: t.titulo, responsavel_id: d.escritor_id, origem: 'pop_demanda' })
  ok(await supabaseAdmin.from('pops_demandas').update({ ticket_id: t.id }).eq('id', d.id).select('id'))
  d.ticket_id = t.id
  await notificarTicket(t, [d.escritor_id], null, `POP para escrever hoje: ${codigo} ${d.titulo}`,
    `Você tem 1 dia útil. Ao enviar para revisão, começa o próximo da sua fila.`, 'tarefa_nova', `/pops/${d.pop_id}/editar`)
}

async function mudarTicket(ticketId: string | null, para: 'fechado' | 'em_andamento' | 'cancelado', extra: Record<string, unknown> = {}) {
  if (!ticketId) return
  const { data } = await supabaseAdmin.from('tickets').select('status').eq('id', ticketId).maybeSingle()
  const de = (data as { status: string } | null)?.status
  if (!de || de === para) return
  await supabaseAdmin.from('tickets').update({ ...camposDoStatus(para), ...extra }).eq('id', ticketId)
  await registrarEvento(ticketId, null, 'status', { de, para, origem: 'pop_demanda' })
}

// ---------------------------------------------------------------------------
// Sincronizar (anda a fila)
// ---------------------------------------------------------------------------
export interface ResultadoSync { iniciadas: number; entregues: number; devolvidas: number; publicadas: number; atrasadas: number; erros: string[]; pulado?: string }

let rodando: Promise<ResultadoSync> | null = null

export function sincronizarDemandas(): Promise<ResultadoSync> {
  if (!rodando) rodando = rodar().finally(() => { rodando = null })
  return rodando
}

async function rodar(): Promise<ResultadoSync> {
  const r: ResultadoSync = { iniciadas: 0, entregues: 0, devolvidas: 0, publicadas: 0, atrasadas: 0, erros: [] }
  let demandas: DemandaRow[]
  try { demandas = await carregarDemandas() } catch (e) {
    if (migrationFaltou(e)) return { ...r, pulado: 'sem a migration sql/pops-demandas.sql' }
    throw e
  }
  if (!demandas.length) return { ...r, pulado: 'nenhuma demanda' }
  const ativas = demandas.filter((d) => d.situacao !== 'cancelada')
  const estados = await estadosDosPops([...new Set(ativas.map((d) => d.pop_id).filter(Boolean) as string[])])
  const agora = new Date()
  const plano = planejar(ativas, estados, agora)
  const porId = new Map(ativas.map((d) => [d.id, d]))
  const tentar = async (id: string, fn: (d: DemandaRow) => Promise<void>) => {
    const d = porId.get(id)
    if (!d) return
    try { await fn(d) } catch (e) { r.erros.push(`${d.titulo}: ${(e as Error).message}`) }
  }
  const agoraISO = agora.toISOString()

  for (const id of plano.entregues) await tentar(id, async (d) => {
    ok(await supabaseAdmin.from('pops_demandas').update({ entregue_em: agoraISO, atualizado_em: agoraISO }).eq('id', d.id).select('id'))
    await mudarTicket(d.ticket_id, 'fechado')
    r.entregues++
  })
  for (const id of plano.devolvidas) await tentar(id, async (d) => {
    const prazo = prazoDe(agora)
    ok(await supabaseAdmin.from('pops_demandas').update({
      entregue_em: null, prazo: prazo.toISOString(), atraso_avisado_em: null, devolucoes: (d.devolucoes || 0) + 1, atualizado_em: agoraISO,
    }).eq('id', d.id).select('id'))
    await mudarTicket(d.ticket_id, 'em_andamento', { prazo: diaSP(prazo) })
    const { data: t } = d.ticket_id ? await supabaseAdmin.from('tickets').select('*').eq('id', d.ticket_id).maybeSingle() : { data: null }
    if (t) await notificarTicket(t as Ticket, [d.escritor_id], null, `POP devolvido pelo aprovador: ${d.titulo}`,
      'Veja o motivo na revisão, ajuste e envie de novo. Você tem mais 1 dia útil.', 'ticket_resposta', `/pops/${d.pop_id}/editar`)
    r.devolvidas++
  })
  for (const id of plano.publicadas) await tentar(id, async (d) => {
    ok(await supabaseAdmin.from('pops_demandas').update({ publicada_em: agoraISO, atualizado_em: agoraISO }).eq('id', d.id).select('id'))
    r.publicadas++
  })
  // Situações novas (menos as que vão começar agora: essas passam pela trava abaixo)
  for (const [id, s] of Object.entries(plano.mudou)) {
    if (plano.iniciar.includes(id)) continue
    await tentar(id, async (d) => {
      ok(await supabaseAdmin.from('pops_demandas').update({ situacao: s, atualizado_em: agoraISO }).eq('id', d.id).select('id'))
      d.situacao = s as SituacaoDemanda
    })
  }
  // Começar a próxima da fila — trava: só quem ainda não tinha começado (dois processos não começam a mesma)
  for (const id of plano.iniciar) await tentar(id, async (d) => {
    const prazo = prazoDe(agora)
    const ganhou = ok(await supabaseAdmin.from('pops_demandas').update({
      situacao: 'escrevendo', iniciada_em: agoraISO, prazo: prazo.toISOString(), atualizado_em: agoraISO,
    }).eq('id', d.id).is('iniciada_em', null).select('id')) as unknown[]
    if (!ganhou?.length) return
    d.situacao = 'escrevendo'; d.iniciada_em = agoraISO; d.prazo = prazo.toISOString()
    await garantirPop(d, d.criado_por || d.escritor_id)
    await abrirTicket(d, prazo)
    r.iniciadas++
  })
  // Conserto: escrevendo sem POP ou sem ticket (falha numa rodada anterior)
  for (const d of ativas) {
    if (d.situacao !== 'escrevendo' || d.entregue_em || plano.iniciar.includes(d.id)) continue
    if (d.pop_id && d.ticket_id) continue
    await tentar(d.id, async (x) => {
      await garantirPop(x, x.criado_por || x.escritor_id)
      await abrirTicket(x, x.prazo ? new Date(x.prazo) : prazoDe(agora))
    })
  }
  for (const id of plano.atrasadas) await tentar(id, async (d) => {
    ok(await supabaseAdmin.from('pops_demandas').update({ atraso_avisado_em: agoraISO }).eq('id', d.id).select('id'))
    const { data: t } = d.ticket_id ? await supabaseAdmin.from('tickets').select('*').eq('id', d.ticket_id).maybeSingle() : { data: null }
    if (t) await notificarTicket(t as Ticket, [d.escritor_id, d.criado_por || ''], null, `POP atrasado: ${d.titulo}`,
      'O dia para escrever este POP acabou. Envie para revisão para liberar o próximo da fila.', undefined, `/pops/demandas`)
    r.atrasadas++
  })
  return r
}

export function resumoSync(r: ResultadoSync): string {
  return `começaram ${r.iniciadas} · entregues ${r.entregues} · devolvidas ${r.devolvidas} · publicadas ${r.publicadas} · atraso avisado ${r.atrasadas}${r.erros.length ? ` · ${r.erros.length} erro(s)` : ''}`
}

// ---------------------------------------------------------------------------
// Ações da tela (admin do módulo)
// ---------------------------------------------------------------------------
export interface NovaDemanda {
  area_id: string
  titulo: string
  escritor_id: string
  prioridade: Prioridade
  modelo_codigo?: string | null
  pop_id?: string | null
  origem?: string | null
  quem_executa?: string | null
  tarefas?: string | null
  ordem?: number
}

export async function criarDemanda(n: NovaDemanda, autor: string): Promise<DemandaRow> {
  let ordem = n.ordem
  if (ordem === undefined) {
    const { data } = await supabaseAdmin.from('pops_demandas').select('ordem').eq('escritor_id', n.escritor_id)
      .order('ordem', { ascending: false }).limit(1)
    ordem = ((data?.[0] as { ordem: number } | undefined)?.ordem ?? 0) + 1
  }
  return ok(await supabaseAdmin.from('pops_demandas').insert({
    area_id: n.area_id, titulo: n.titulo.trim(), escritor_id: n.escritor_id, prioridade: n.prioridade,
    modelo_codigo: n.modelo_codigo || null, pop_id: n.pop_id || null, origem: n.origem || 'Manual',
    quem_executa: n.quem_executa || null, tarefas: n.tarefas || null, ordem, criado_por: autor,
  }).select('*').single()) as DemandaRow
}

export async function carregarDemanda(id: string): Promise<DemandaRow | null> {
  const { data, error } = await supabaseAdmin.from('pops_demandas').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as DemandaRow | null
}

export async function cancelarDemanda(d: DemandaRow, motivo: string): Promise<void> {
  const agora = new Date().toISOString()
  ok(await supabaseAdmin.from('pops_demandas').update({
    situacao: 'cancelada', cancelada_em: agora, cancelada_motivo: motivo, atualizado_em: agora,
  }).eq('id', d.id).select('id'))
  await mudarTicket(d.ticket_id, 'cancelado')
}

export async function trocarEscritor(d: DemandaRow, para: string, autor: string): Promise<void> {
  ok(await supabaseAdmin.from('pops_demandas').update({ escritor_id: para, atualizado_em: new Date().toISOString() }).eq('id', d.id).select('id'))
  if (d.ticket_id) {
    await supabaseAdmin.from('tickets').update({ responsavel_id: para, aceite: 'ok' }).eq('id', d.ticket_id)
    await garantirParticipante(d.ticket_id, para, autor)
    await registrarEvento(d.ticket_id, autor, 'transferencia', { de: d.escritor_id, para })
  }
  if (d.pop_id && d.situacao === 'escrevendo') await supabaseAdmin.from('pops').update({ dono_id: para }).eq('id', d.pop_id)
}

/** Sobe/desce na fila da MESMA pessoa (troca a ordem com a vizinha que ainda não começou). */
export async function moverNaFila(d: DemandaRow, direcao: -1 | 1): Promise<boolean> {
  const { data } = await supabaseAdmin.from('pops_demandas').select('id, ordem')
    .eq('escritor_id', d.escritor_id).eq('situacao', 'na_fila').order('ordem')
  const fila = (data || []) as { id: string; ordem: number }[]
  const i = fila.findIndex((x) => x.id === d.id)
  const j = i + direcao
  if (i < 0 || j < 0 || j >= fila.length) return false
  const a = fila[i], b = fila[j]
  const ordemA = a.ordem === b.ordem ? b.ordem + direcao : b.ordem
  ok(await supabaseAdmin.from('pops_demandas').update({ ordem: ordemA }).eq('id', a.id).select('id'))
  ok(await supabaseAdmin.from('pops_demandas').update({ ordem: a.ordem }).eq('id', b.id).select('id'))
  return true
}
