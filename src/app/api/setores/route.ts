// Setores e responsáveis (José, 08/12/2026) — lista única do portal e do RH.
//   GET   — setores ativos, responsável de cada um e nível das pessoas (qualquer usuário logado:
//           as telas precisam da lista para os menus de escolha).
//   PATCH { setor, responsavelId }  — troca o responsável do setor (um por setor). Só admin.
//   PATCH { pessoaChave, nivel }    — nível da pessoa: diretoria · gerente · lider · null. Só admin.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar, exigirAdmin } from '@/lib/auth/server'
import { listarSetores, niveisPorPessoa, salvarNivel, salvarResponsavel } from '@/lib/setores/server'
import { ehNivel } from '@/lib/setores/setores'
import { esquecerPapeis } from '@/lib/organograma/papeis'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login' }, { status: 401 })
  try {
    const [setores, niveis] = await Promise.all([listarSetores(), niveisPorPessoa()])
    return NextResponse.json({ setores, niveis })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Falha ao ler os setores' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await exigirAdmin(req)
  if (!auth) return NextResponse.json({ error: 'Só administrador' }, { status: 403 })
  const body = (await req.json().catch(() => ({}))) as { setor?: string; responsavelId?: string | null; pessoaChave?: string; nivel?: string | null }
  try {
    if (typeof body.setor === 'string') {
      const setores = await listarSetores(true)
      if (!setores.some((s) => s.chave === body.setor)) return NextResponse.json({ error: 'Setor desconhecido' }, { status: 400 })
      const uid = body.responsavelId || null
      if (uid && !UUID.test(uid)) return NextResponse.json({ error: 'Pessoa inválida' }, { status: 400 })
      await salvarResponsavel(body.setor, uid, auth.userId)
      esquecerPapeis()
      return NextResponse.json({ ok: true })
    }
    if (typeof body.pessoaChave === 'string') {
      if (!/^(u|rh):[0-9a-f-]{36}$/i.test(body.pessoaChave)) return NextResponse.json({ error: 'Pessoa inválida' }, { status: 400 })
      const nivel = body.nivel ?? null
      if (nivel !== null && !ehNivel(nivel)) return NextResponse.json({ error: 'Nível inválido' }, { status: 400 })
      await salvarNivel(body.pessoaChave, nivel, auth.userId)
      esquecerPapeis()
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json({ error: 'Nada para salvar' }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Falha ao salvar' }, { status: 500 })
  }
}
