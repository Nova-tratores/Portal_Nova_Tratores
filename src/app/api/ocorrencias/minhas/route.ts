// As ocorrências da própria pessoa e a defesa dela (Configurações › Ocorrências, José 08/12/2026).
//   GET  → minhas ocorrências com as defesas
//   POST { ocorrenciaId, texto, anexos? } → manda a defesa (só da própria ocorrência)
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { minhasOcorrencias, registrarDefesa } from '@/lib/ocorrencias/funcionarios-server'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  return NextResponse.json({ ocorrencias: await minhasOcorrencias(auth.userId) })
}

export async function POST(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const anexos = Array.isArray(b?.anexos) ? b.anexos.slice(0, 5).filter((a: { url?: unknown }) => typeof a?.url === 'string') : []
  const r = await registrarDefesa({ userId: auth.userId, podeAdministrar: false }, { ocorrenciaId: Number(b?.ocorrenciaId), texto: String(b?.texto || '').slice(0, 2000), anexos })
  if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 400 })
  return NextResponse.json(r)
}
