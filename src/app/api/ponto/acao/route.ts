// Ponto › ações (08/12/2026). POST { acao, ... }. Quem pode: src/lib/ponto/acoes-server.ts;
// regras de negócio e auditoria: sql/ponto-07-acoes.sql.
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { ErroPonto, exigirAcesso } from '@/lib/ponto/telas-server'
import { executarAcao } from '@/lib/ponto/acoes-server'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function POST(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  try {
    const a = await exigirAcesso(auth)
    const corpo = await req.json().catch(() => ({}))
    return NextResponse.json({ ok: true, resultado: await executarAcao(a, corpo) })
  } catch (e) {
    const status = e instanceof ErroPonto ? e.status : 500
    return NextResponse.json({ error: (e as Error).message }, { status })
  }
}
