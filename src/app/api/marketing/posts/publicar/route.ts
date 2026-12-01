// "Postar agora" (30/11/2026, José: "deixa um botão para postar imediatamente"). POST { id, redes?: ['instagram'|'facebook'] }
// Publica na hora pela conta da Meta ligada. Ver lib/marketing/redes/publicar.ts.
import { NextResponse } from 'next/server'
import { guardarSite } from '@/lib/marketing/redes/server'
import { publicarAgora, REDES_DA_META } from '@/lib/marketing/redes/publicar'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const podeEditar = (u: { isAdmin: boolean; modulos: string[] }) =>
  u.isAdmin || u.modulos.includes('marketing') || u.modulos.includes('marketing:conteudo:editar')

export async function POST(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão para postar.' }, { status: 403 })
  const b = (await req.json().catch(() => ({}))) as { id?: string; redes?: string[] }
  if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ''))) return NextResponse.json({ ok: false, erro: 'Post inválido.' }, { status: 400 })
  const so = Array.isArray(b.redes) ? b.redes.filter((x): x is typeof REDES_DA_META[number] => (REDES_DA_META as readonly string[]).includes(x)) : undefined
  try {
    return NextResponse.json({ ok: true, ...(await publicarAgora(String(b.id), so?.length ? so : undefined)) })
  } catch (e) {
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 400 })
  }
}
