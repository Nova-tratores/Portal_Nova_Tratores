// Inspetor do Portal — tela dentro da máquina "Inspetor do Portal" na Casa de Máquinas.
// GET  /api/inspetor            -> achados (últimos 400), rodadas (últimas 20) e as etapas da jornada. Admin ou Dev.
// POST /api/inspetor { id, acao: 'aceitar' | 'feito' | 'descartar' | 'reabrir', motivo? } -> Admin ou Dev.
// Descartar com motivo ensina o robô: ele recebe a lista de descartados e não sugere de novo.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { registrarAuditLog } from '@/lib/server/audit-notify'
import { nomeDoUsuario } from '@/lib/agro/server'
import { frentesComOutros, type Frente } from '@/lib/inspetor/frentes'
import { pastasDoPortal, planejarCodigo } from '@/lib/inspetor/coletar-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = { tarefa: 'aceito', aceitar: 'aceito', feito: 'feito', descartar: 'descartado', reabrir: 'aberto' }

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  if (!auth.isAdmin && !auth.isDev) return NextResponse.json({ error: 'Só admin vê o Inspetor.' }, { status: 403 })
  const [a, r, pastas] = await Promise.all([
    sb.from('portal_inspetor_achados').select('*').order('ultima_vez', { ascending: false }).limit(400),
    sb.from('portal_inspetor_rodadas').select('*').order('iniciado_em', { ascending: false }).limit(20),
    pastasDoPortal(),
  ])
  if (a.error) {
    const falta = /does not exist|schema cache/i.test(a.error.message)
    return NextResponse.json({ error: falta ? 'Falta rodar sql/inspetor-portal.sql no Supabase.' : a.error.message, migracaoFaltando: falta }, { status: falta ? 200 : 500 })
  }
  const frentes = frentesComOutros(pastas)
  const lidas = await sb.from('portal_inspetor_rodadas').select('etapa, assinatura').is('erro', null).not('assinatura', 'is', null).limit(5000)
  const jaLido = new Set(((lidas.data || []) as { etapa: string; assinatura: string }[]).map((x) => `${x.etapa}|${x.assinatura}`))
  const planos = await planosEmCache(frentes)
  const etapas = frentes.map((f) => {
    const p = planos.get(f.id) || []
    return { id: f.id, nome: f.nome, descricao: f.descricao, total: p.length, lidos: p.filter((s) => jaLido.has(`${f.id}|${s}`)).length }
  })
  return NextResponse.json({ achados: a.data || [], rodadas: r.data || [], etapas })
}

// Assinaturas dos pedaços de cada etapa. Calcular lê todos os arquivos do portal (alguns MB): guarda 10 min
// (o código só muda com publicação nova, que reinicia o servidor e limpa isto).
let cache: { em: number; planos: Map<string, string[]> } | null = null
async function planosEmCache(frentes: Frente[]): Promise<Map<string, string[]>> {
  if (cache && Date.now() - cache.em < 10 * 60_000) return cache.planos
  const planos = new Map<string, string[]>()
  for (const f of frentes) {
    const p = await planejarCodigo(f).catch(() => null)
    planos.set(f.id, p?.temCodigo ? p.pedacos.map((x) => x.assinatura) : ['sem-codigo'])
  }
  cache = { em: Date.now(), planos }
  return planos
}

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  if (!auth.isAdmin && !auth.isDev) return NextResponse.json({ error: 'Só admin mexe no Inspetor.' }, { status: 403 })
  const body = await req.json().catch(() => ({})) as { id?: unknown; acao?: unknown; motivo?: unknown; ticket_id?: unknown }
  const id = Number(body.id)
  const status = STATUS[String(body.acao || '')]
  if (!id || !status) return NextResponse.json({ error: 'Informe o achado e a ação.' }, { status: 400 })
  const quem = await nomeDoUsuario(auth)
  // 'tarefa': virou ticket na Central de Trabalho (a tela abre o FormTicket e manda o id do ticket criado)
  const ticket = String(body.ticket_id || '').replace(/[^0-9a-f-]/gi, '').slice(0, 64)
  if (body.acao === 'tarefa' && !ticket) return NextResponse.json({ error: 'Faltou o ticket criado.' }, { status: 400 })
  const motivo = body.acao === 'tarefa' ? `Virou tarefa na Central de Trabalho (ticket ${ticket})` : String(body.motivo || '').trim().slice(0, 500) || null
  const { data, error } = await sb.from('portal_inspetor_achados')
    .update({ status, status_motivo: status === 'aberto' ? null : motivo, status_por: quem, status_em: new Date().toISOString() })
    .eq('id', id).select('titulo').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await registrarAuditLog({ userId: auth.userId, userName: quem, sistema: 'agendamentos', acao: `inspetor-${status}`, entidade: 'inspetor_achado', entidadeId: String(id), entidadeLabel: String(data?.titulo || id), detalhes: { motivo } })
  return NextResponse.json({ ok: true })
}
