// Ocorrências de todos os funcionários, por mês e ano, e a liga de cada um — tela do Administrativo (08/12/2026).
// Admin ou quem tem o módulo 'ocorrencias-empresa'.
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { ocorrenciasDaEmpresa } from '@/lib/ocorrencias/funcionarios-server'

export const dynamic = 'force-dynamic'
const MODULO_OCORRENCIAS_EMPRESA = 'ocorrencias-empresa'

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  if (!auth.isAdmin && !auth.modulos.includes(MODULO_OCORRENCIAS_EMPRESA)) return NextResponse.json({ error: 'Sem acesso às ocorrências da empresa.' }, { status: 403 })
  try {
    return NextResponse.json(await ocorrenciasDaEmpresa())
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
