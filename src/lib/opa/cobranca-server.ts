// Cobrança de 24h do Opa de departamento (sql/opa-lider-tarefa.sql + sql/opa-cobranca-24h.sql).
// 24h NÃO é prazo para resolver: é para DAR ANDAMENTO (ação, requisição ou indicação —
// portal_opas.ultimo_andamento_at). Sem nada em 24h, o Diretor (portal_permissoes.is_diretor)
// recebe um aviso com a situação — UMA vez por Opa (diretor_avisado_at). SÓ SERVIDOR.
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { rotuloSetor } from '@/lib/avisos/destino'

const HORAS = 24

/** Quem recebe: os diretores; sem nenhum marcado, os admins (o aviso não pode sumir). */
async function destinatarios(): Promise<string[]> {
  const { data: dir } = await sb.from('portal_permissoes').select('user_id').eq('is_diretor', true)
  const ids = [...new Set(((dir || []) as { user_id: string | null }[]).map((d) => d.user_id).filter((x): x is string => !!x))]
  if (ids.length) return ids
  const { data: adm } = await sb.from('portal_permissoes').select('user_id').eq('is_admin', true)
  return [...new Set(((adm || []) as { user_id: string | null }[]).map((d) => d.user_id).filter((x): x is string => !!x))]
}

export async function cobrarOpasParados(): Promise<{ resumo?: string; pular?: string }> {
  const limite = new Date(Date.now() - HORAS * 3600_000).toISOString()
  const { data, error } = await sb.from('portal_opas')
    .select('id, titulo, setor, lider_nome, created_at')
    .eq('status', 'aberto').not('setor', 'is', null)
    .is('ultimo_andamento_at', null).is('diretor_avisado_at', null)
    .lt('created_at', limite)
    .order('created_at')
    .limit(100)
  if (error) {
    if (/ultimo_andamento_at|diretor_avisado_at|setor/i.test(error.message)) return { pular: 'falta rodar sql/opa-lider-tarefa.sql' }
    throw new Error(error.message)
  }
  const parados = (data || []) as { id: string; titulo: string; setor: string | null; lider_nome: string | null; created_at: string }[]
  if (!parados.length) return { pular: 'nenhum Opa parado há mais de 24h' }

  const para = await destinatarios()
  if (!para.length) throw new Error('ninguém marcado como diretor nem admin para receber o aviso')

  const agora = new Date().toISOString()
  for (const o of parados) {
    const horas = Math.floor((Date.now() - new Date(o.created_at).getTime()) / 3600_000)
    const { error: eNot } = await sb.from('portal_notificacoes').insert(para.map((user_id) => ({
      user_id,
      tipo: 'opa',
      titulo: `Opa parado há ${horas}h: ${o.titulo}`,
      descricao: `${rotuloSetor(o.setor || '')} · líder ${o.lider_nome || 'sem líder no Organograma'} · nenhum andamento (ação, requisição ou indicação) desde que foi aberto.`,
      link: `/opa?id=${o.id}`,
      icone: '⏰',
    })))
    if (eNot) throw new Error(`aviso: ${eNot.message}`)
    await sb.from('portal_opas').update({ diretor_avisado_at: agora }).eq('id', o.id)
  }
  return { resumo: `${parados.length} Opa(s) parado(s) avisado(s) a ${para.length} pessoa(s)` }
}
