// Inspetor do Portal — tela dentro da máquina "Inspetor do Portal" na Casa de Máquinas.
// GET  /api/inspetor            -> achados (últimos 400), rodadas (últimas 20) e as etapas da jornada. Admin ou Dev.
// POST /api/inspetor { id, acao: 'aceitar' | 'feito' | 'descartar' | 'reabrir', motivo? } -> Admin ou Dev.
// Descartar com motivo ensina o robô: ele recebe a lista de descartados e não sugere de novo.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { registrarAuditLog } from '@/lib/server/audit-notify'
import { nomeDoUsuario } from '@/lib/agro/server'
import { frentesComOutros } from '@/lib/inspetor/frentes'
import { pastasDoPortal } from '@/lib/inspetor/coletar-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = { aceitar: 'aceito', feito: 'feito', descartar: 'descartado', reabrir: 'aberto' }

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
  const etapas = frentesComOutros(pastas).map((f) => ({ id: f.id, nome: f.nome, descricao: f.descricao }))
  return NextResponse.json({ achados: a.data || [], rodadas: r.data || [], etapas })
}

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  if (!auth.isAdmin && !auth.isDev) return NextResponse.json({ error: 'Só admin mexe no Inspetor.' }, { status: 403 })
  const body = await req.json().catch(() => ({})) as { id?: unknown; acao?: unknown; motivo?: unknown }
  const id = Number(body.id)
  const status = STATUS[String(body.acao || '')]
  if (!id || !status) return NextResponse.json({ error: 'Informe o achado e a ação.' }, { status: 400 })
  const quem = await nomeDoUsuario(auth)
  const motivo = String(body.motivo || '').trim().slice(0, 500) || null
  const { data, error } = await sb.from('portal_inspetor_achados')
    .update({ status, status_motivo: status === 'aberto' ? null : motivo, status_por: quem, status_em: new Date().toISOString() })
    .eq('id', id).select('titulo').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await registrarAuditLog({ userId: auth.userId, userName: quem, sistema: 'agendamentos', acao: `inspetor-${status}`, entidade: 'inspetor_achado', entidadeId: String(id), entidadeLabel: String(data?.titulo || id), detalhes: { motivo } })
  return NextResponse.json({ ok: true })
}
