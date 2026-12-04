// Gerações em segundo plano (03/12/2026, guia do Conteúdo, Fase 2). Ver lib/marketing/robo/geracoes.ts.
// POST { origem: 'estoque', referencia_id: <chave da máquina>, pedido?: { semCena? } } → { id } na hora; roda depois
// GET                → minhas gerações das últimas 24 h
// GET ?ids=a,b       → só essas (a tela consulta a cada poucos segundos)
import { NextResponse, after } from 'next/server'
import { guardarSite } from '@/lib/marketing/redes/server'
import { criarGeracao, lerGeracoes, rodarGeracao, type Origem } from '@/lib/marketing/robo/geracoes'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const podeEditar = (u: { isAdmin: boolean; modulos: string[] }) =>
  u.isAdmin || u.modulos.includes('marketing') || u.modulos.includes('marketing:conteudo:editar')
const falha = (e: unknown, status = 400) => NextResponse.json({ ok: false, erro: (e as Error).message }, { status })
const ORIGENS: Origem[] = ['estoque', 'data', 'tema', 'foto']

export async function GET(req: Request) {
  const g = await guardarSite(req, 'conteudo')
  if (g.resposta) return g.resposta
  const ids = (new URL(req.url).searchParams.get('ids') || '').split(',').filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 20)
  try { return NextResponse.json({ ok: true, geracoes: await lerGeracoes(ids.length ? { ids } : { userId: g.user.id }) }) }
  catch (e) { return falha(e, 500) }
}

export async function POST(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão.' }, { status: 403 })
  const b = (await req.json().catch(() => ({}))) as { origem?: string; referencia_id?: string; pedido?: Record<string, unknown> }
  if (!ORIGENS.includes(b.origem as Origem)) return falha(new Error('Origem inválida.'))
  try {
    const pedido = Object.fromEntries(Object.entries(b.pedido || {}).filter(([k]) => ['semCena', 'formato', 'tema', 'dia', 'hora', 'foto', 'refazer'].includes(k)))
    const id = await criarGeracao({ origem: b.origem as Origem, referencia_id: String(b.referencia_id || '').slice(0, 200) || null, pedido, userId: g.user.id, nome: g.user.nome || g.user.email || undefined })
    after(() => rodarGeracao(id))
    return NextResponse.json({ ok: true, id })
  } catch (e) { return falha(e) }
}
