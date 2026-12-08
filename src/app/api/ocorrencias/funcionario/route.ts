// Ocorrência de qualquer funcionário, aberta no cartão da requisição (José, 08/12/2026).
// Quem pode: qualquer pessoa logada que vê a requisição (escolha do José).
//   GET  → pessoas do portal + tipos da categoria Requisição (para o formulário)
//   POST { usuarioId, subcategoria, observacao, requisicaoId?, anexos? } → grava, avisa e manda para o RH
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { pessoasDoPortal, registrarOcorrenciaFuncionario } from '@/lib/ocorrencias/funcionarios-server'
import { CATALOGO_OCORRENCIAS } from '@/lib/ocorrencias/catalogo'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  const pessoas = (await pessoasDoPortal()).map(({ id, nome, avatar, setor }) => ({ id, nome, avatar, setor }))
  return NextResponse.json({ pessoas, tipos: CATALOGO_OCORRENCIAS.req.subcategorias })
}

export async function POST(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const anexos = Array.isArray(b?.anexos) ? b.anexos.slice(0, 5).filter((a: { url?: unknown }) => typeof a?.url === 'string') : []
  const r = await registrarOcorrenciaFuncionario(auth, {
    usuarioId: String(b?.usuarioId || ''),
    subcategoria: String(b?.subcategoria || ''),
    observacao: String(b?.observacao || '').slice(0, 2000),
    requisicaoId: Number(b?.requisicaoId) || null,
    anexos,
  })
  if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 400 })
  return NextResponse.json(r)
}
