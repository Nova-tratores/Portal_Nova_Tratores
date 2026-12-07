// Biblioteca de pontos fortes + fila de assuntos (07/12/2026). Ver lib/marketing/robo/pontosFortes.ts.
// GET                                              → { fichas, fila, estoque: [modelo da ficha que está no estoque] }
// PATCH { modelo, ponto_id, situacao?, titulo?, texto?, numero? } → muda um ponto (aprovar / tirar / corrigir)
// POST  { montar: n }                              → completa a fila com n assuntos (pontos aprovados; estoque primeiro)
// POST  { fila: { id, acao: 'subir'|'descer'|'tirar' } } → mexe na fila
import { NextResponse } from 'next/server'
import { guardarSite } from '@/lib/marketing/redes/server'
import { atualizarPonto, fichaBate, listarFichas, listarFila, mexerNaFila, montarFila } from '@/lib/marketing/robo/pontosFortes'
import { listarMaquinas } from '@/lib/marketing/robo/maquinasEstoque'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const podeEditar = (u: { isAdmin: boolean; modulos: string[] }) =>
  u.isAdmin || u.modulos.includes('marketing') || u.modulos.includes('marketing:conteudo:editar')
const falha = (e: unknown, status = 400) => NextResponse.json({ ok: false, erro: (e as Error).message }, { status })
const estoqueAgora = () => listarMaquinas().then((r) => r.maquinas.map((m) => ({ descricao: m.descricao, marca: m.marca }))).catch(() => [])

export async function GET(req: Request) {
  const g = await guardarSite(req, 'conteudo')
  if (g.resposta) return g.resposta
  try {
    const [fichas, fila, estoque] = await Promise.all([listarFichas(), listarFila(), estoqueAgora()])
    const noEstoque = fichas.filter((f) => estoque.some((e) => fichaBate(f, e.descricao, e.marca))).map((f) => f.modelo)
    return NextResponse.json({ ok: true, fichas, fila, estoque: noEstoque, podeEditar: podeEditar(g.user) })
  } catch (e) { return falha(e, 500) }
}

export async function PATCH(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão.' }, { status: 403 })
  const b = (await req.json().catch(() => null)) as { modelo?: string; ponto_id?: string; situacao?: 'rascunho' | 'aprovado' | 'fora'; titulo?: string; texto?: string; numero?: string | null } | null
  if (!b?.modelo || !b.ponto_id) return falha(new Error('Diga a máquina e o ponto.'))
  try {
    const ficha = await atualizarPonto(b.modelo, b.ponto_id, { situacao: b.situacao, titulo: b.titulo, texto: b.texto, numero: b.numero }, g.user.nome || g.user.email || 'Portal')
    return NextResponse.json({ ok: true, ficha })
  } catch (e) { return falha(e) }
}

export async function POST(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão.' }, { status: 403 })
  const b = (await req.json().catch(() => null)) as { montar?: number; fila?: { id: string; acao: 'subir' | 'descer' | 'tirar' } } | null
  try {
    if (b?.montar) {
      const n = await montarFila(Math.min(60, Math.max(1, Number(b.montar) || 20)), await estoqueAgora(), g.user.nome || g.user.email || 'Portal')
      return NextResponse.json({ ok: true, entraram: n, fila: await listarFila() })
    }
    if (b?.fila?.id && ['subir', 'descer', 'tirar'].includes(b.fila.acao)) {
      await mexerNaFila(b.fila.id, b.fila.acao)
      return NextResponse.json({ ok: true, fila: await listarFila() })
    }
    return falha(new Error('Pedido inválido.'))
  } catch (e) { return falha(e) }
}
