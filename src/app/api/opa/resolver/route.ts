// Resolver um Opa de departamento (sql/opa-lider-tarefa.sql). Só o líder ou o admin.
// Exige: o que foi feito (texto) + pelo menos uma FOTO/vídeo da solução já anexada
// (portal_opas_anexos.momento = 'solucao'). Fecha o Opa ("1º vence": só se ainda
// aberto), registra quem resolveu (indicado pelo líder) e conclui a tarefa do líder.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { registrarAuditLog } from '@/lib/server/audit-notify'
import { lerOpaLider, nomeDe, podeAgirNoOpa } from '@/lib/opa/lider-server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const opaId = String(b.opa_id || '')
    const solucao = String(b.solucao || '').trim().slice(0, 4000)
    if (!opaId) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    if (!solucao) return NextResponse.json({ error: 'Escreva o que foi feito para resolver.' }, { status: 400 })

    const opa = await lerOpaLider(opaId)
    if (!opa) return NextResponse.json({ error: 'Opa não encontrado' }, { status: 404 })
    if (opa.status !== 'aberto') return NextResponse.json({ error: 'Este Opa já foi resolvido.' }, { status: 409 })
    if (!podeAgirNoOpa(auth, opa)) return NextResponse.json({ error: 'Só o líder do setor ou o admin resolve.' }, { status: 403 })

    const { count } = await sb.from('portal_opas_anexos').select('id', { count: 'exact', head: true })
      .eq('opa_id', opa.id).eq('momento', 'solucao')
    if (!count) return NextResponse.json({ error: 'Anexe a foto da solução antes de resolver.' }, { status: 400 })

    // quem resolveu: o indicado agora, o indicado antes, ou o próprio líder
    const executorId = String(b.executor_id || '') || opa.executor_id || auth.userId
    const executorNome = (await nomeDe(executorId)) || opa.executor_nome || 'Usuário'
    const quemFechou = (await nomeDe(auth.userId)) || 'Usuário'
    const agora = new Date().toISOString()

    const { data: fechado, error: eUp } = await sb.from('portal_opas').update({
      status: 'resolvido',
      resolvido_por: auth.userId,
      resolvido_por_nome: executorNome,
      resolvido_por_tipo: 'portal',
      resolvido_at: agora,
      solucao,
      executor_id: executorId,
      executor_nome: executorNome,
      ultimo_andamento_at: agora,
    }).eq('id', opa.id).eq('status', 'aberto').select('id')
    if (eUp) throw new Error(eUp.message)
    if (!fechado?.length) return NextResponse.json({ error: 'Este Opa já foi resolvido.' }, { status: 409 })

    await sb.from('portal_opas_andamentos').insert({
      opa_id: opa.id, autor_id: auth.userId, autor_nome: quemFechou, tipo: 'resolvido',
      texto: executorId === auth.userId ? solucao : `Resolvido por ${executorNome} (indicado por ${quemFechou}) — ${solucao}`,
    })
    if (opa.tarefa_id) {
      await sb.from('portal_tarefas').update({ concluida: true, concluida_em: agora, updated_at: agora }).eq('id', opa.tarefa_id)
    }
    await registrarAuditLog({
      userId: auth.userId, userName: quemFechou, sistema: 'opa', acao: 'resolver', entidade: 'opa',
      entidadeId: opa.id, entidadeLabel: `Opa: ${opa.titulo}`,
      detalhes: { executor_id: executorId, executor_nome: executorNome, setor: opa.setor, fotos_solucao: count },
    })

    return NextResponse.json({ ok: true, executor_nome: executorNome })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'erro' }, { status: 500 })
  }
}
