// Andamento do Opa (sql/opa-lider-tarefa.sql): o líder (ou admin) registra uma ação,
// liga uma requisição ou indica quem vai resolver. Conta como "deu andamento" para a
// cobrança de 24h (ultimo_andamento_at). Quem age vem do login; o Opa vem do banco.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { lerOpaLider, nomeDe, podeAgirNoOpa } from '@/lib/opa/lider-server'

export const dynamic = 'force-dynamic'

const TIPOS = ['acao', 'requisicao', 'indicacao'] as const
type Tipo = (typeof TIPOS)[number]

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const opaId = String(b.opa_id || '')
    const tipo = String(b.tipo || '') as Tipo
    const texto = String(b.texto || '').trim().slice(0, 2000)
    const requisicaoId = String(b.requisicao_id || '').trim().slice(0, 60)
    const executorId = String(b.executor_id || '').trim()
    if (!opaId || !TIPOS.includes(tipo)) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    if (tipo === 'acao' && !texto) return NextResponse.json({ error: 'Escreva o que foi feito.' }, { status: 400 })
    if (tipo === 'requisicao' && !requisicaoId) return NextResponse.json({ error: 'Informe o número da requisição.' }, { status: 400 })
    if (tipo === 'indicacao' && !executorId) return NextResponse.json({ error: 'Escolha quem vai resolver.' }, { status: 400 })

    const opa = await lerOpaLider(opaId)
    if (!opa) return NextResponse.json({ error: 'Opa não encontrado' }, { status: 404 })
    if (opa.status !== 'aberto') return NextResponse.json({ error: 'Este Opa já foi resolvido.' }, { status: 409 })
    if (!podeAgirNoOpa(auth, opa)) return NextResponse.json({ error: 'Só o líder do setor ou o admin.' }, { status: 403 })

    const autorNome = (await nomeDe(auth.userId)) || 'Usuário'
    let textoFinal = texto
    const agora = new Date().toISOString()
    const update: Record<string, unknown> = { ultimo_andamento_at: agora }

    if (tipo === 'indicacao') {
      const executorNome = await nomeDe(executorId)
      if (!executorNome) return NextResponse.json({ error: 'Pessoa não encontrada.' }, { status: 400 })
      update.executor_id = executorId
      update.executor_nome = executorNome
      textoFinal = `Indicou ${executorNome} para resolver${texto ? ` — ${texto}` : ''}`
    }
    if (tipo === 'requisicao') textoFinal = `Requisição ${requisicaoId}${texto ? ` — ${texto}` : ''}`

    const { error: eIns } = await sb.from('portal_opas_andamentos').insert({
      opa_id: opa.id, autor_id: auth.userId, autor_nome: autorNome, tipo, texto: textoFinal,
      requisicao_id: tipo === 'requisicao' ? requisicaoId : null,
    })
    if (eIns) throw new Error(eIns.message)
    const { error: eUp } = await sb.from('portal_opas').update(update).eq('id', opa.id)
    if (eUp) throw new Error(eUp.message)

    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'erro' }, { status: 500 })
  }
}
