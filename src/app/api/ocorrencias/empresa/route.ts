// Ocorrências de todos os funcionários, por mês e ano, e a liga de cada um — tela do Administrativo (08/12/2026).
// Admin ou quem tem o módulo 'ocorrencias-empresa'.
//   GET → tudo   ·   POST { acao: 'julgar', defesaId, aceita } | { acao: 'defender', ocorrenciaId, texto } (registrar pela pessoa)
import { NextResponse } from 'next/server'
import { autenticar, type Autenticado } from '@/lib/auth/server'
import { julgarDefesa, ocorrenciasDaEmpresa, registrarDefesa } from '@/lib/ocorrencias/funcionarios-server'

export const dynamic = 'force-dynamic'
const MODULO_OCORRENCIAS_EMPRESA = 'ocorrencias-empresa'
const pode = (a: Autenticado) => a.isAdmin || a.modulos.includes(MODULO_OCORRENCIAS_EMPRESA)

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  if (!pode(auth)) return NextResponse.json({ error: 'Sem acesso às ocorrências da empresa.' }, { status: 403 })
  try {
    return NextResponse.json(await ocorrenciasDaEmpresa())
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  if (!pode(auth)) return NextResponse.json({ error: 'Sem acesso às ocorrências da empresa.' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const r = b?.acao === 'julgar'
    ? await julgarDefesa(auth, { defesaId: Number(b?.defesaId), aceita: b?.aceita === true })
    : b?.acao === 'defender'
      ? await registrarDefesa({ userId: auth.userId, podeAdministrar: true }, { ocorrenciaId: Number(b?.ocorrenciaId), texto: String(b?.texto || '').slice(0, 2000) })
      : { ok: false as const, erro: 'Ação inválida.' }
  if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 400 })
  return NextResponse.json(r)
}
