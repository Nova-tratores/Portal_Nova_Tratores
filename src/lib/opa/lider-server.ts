// Opa por departamento → tarefa do líder (sql/opa-lider-tarefa.sql). SÓ SERVIDOR.
// O líder é o MESMO dos Avisos (lib/avisos/destino → gestoresDoSetor), lido do
// Organograma com a service role (org_pessoas é fechada para o navegador).
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { gestoresDoSetor, rotuloSetor, type LinhaOrg, type PermUsuario } from '@/lib/avisos/destino'
import type { Autenticado } from '@/lib/auth/server'
import { responsaveisPorSetor } from '@/lib/setores/server'

export interface OpaLider {
  id: string
  titulo: string
  descricao: string | null
  criado_por: string | null
  status: string
  setor: string | null
  lider_id: string | null
  lider_nome: string | null
  o_que_fazer: string | null
  tarefa_id: number | null
  executor_id: string | null
  executor_nome: string | null
}

const COLS = 'id, titulo, descricao, criado_por, status, setor, lider_id, lider_nome, o_que_fazer, tarefa_id, executor_id, executor_nome'

export async function lerOpaLider(id: string): Promise<OpaLider | null> {
  const { data, error } = await sb.from('portal_opas').select(COLS).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as OpaLider) || null
}

export async function nomeDe(userId: string | null | undefined): Promise<string | null> {
  if (!userId) return null
  const { data } = await sb.from('financeiro_usu').select('nome').eq('id', userId).maybeSingle()
  return (data as { nome: string | null } | null)?.nome || null
}

/** O líder do setor. Se o Organograma der mais de um, vale o primeiro. */
export async function liderDoSetor(setor: string): Promise<{ id: string; nome: string } | null> {
  const [{ data: perms }, { data: org }, responsaveis] = await Promise.all([
    sb.from('portal_permissoes').select('user_id, categoria, mecanico_role'),
    sb.from('org_pessoas').select('pessoa_chave, gestor_chave, fora'),
    responsaveisPorSetor().catch(() => ({})),
  ])
  const ids = gestoresDoSetor(setor, (perms || []) as PermUsuario[], (org || []) as LinhaOrg[], responsaveis)
  if (!ids.length) return null
  return { id: ids[0], nome: (await nomeDe(ids[0])) || 'Líder' }
}

/** Andamento, indicar e resolver: só o líder do Opa e o admin. */
export const podeAgirNoOpa = (auth: Autenticado, opa: OpaLider) => auth.isAdmin || (!!opa.lider_id && opa.lider_id === auth.userId)

/** Dia de amanhã (Brasília) ao meio-dia — o prazo da tarefa é um DIA (ver api/tarefas/[id]). */
export function amanhaMeioDia(): string {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const d = new Date(`${hoje}T12:00:00-03:00`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString()
}

/** Cria a tarefa do líder e grava no Opa quem é o líder. Devolve o id da tarefa. */
export async function encaminharAoLider(opa: OpaLider, criadorId: string): Promise<{ tarefaId: number | null; lider: { id: string; nome: string } | null }> {
  const lider = await liderDoSetor(opa.setor || '')
  const objetivo = [
    opa.o_que_fazer ? `O que precisa ser feito: ${opa.o_que_fazer}` : null,
    opa.descricao ? `O que aconteceu: ${opa.descricao}` : null,
    'Dê andamento em até 24 horas (registre uma ação ou ligue uma requisição no Opa). Para concluir, anexe a foto da solução.',
  ].filter(Boolean).join('\n\n')

  let tarefaId = opa.tarefa_id
  if (!tarefaId) {
    const { data: tarefa, error } = await sb.from('portal_tarefas').insert({
      titulo: `Opa: ${opa.titulo}`,
      descricao: objetivo,
      prioridade: 4,
      criado_por: criadorId,
      atribuido_a: lider?.id || null,   // sem líder no Organograma: cai nas "Órfãs" do admin
      prazo: amanhaMeioDia(),
      opa_id: opa.id,
    }).select('id').single()
    if (error) throw new Error(`criar tarefa: ${error.message}`)
    tarefaId = (tarefa as { id: number }).id
  }

  const { error: eUp } = await sb.from('portal_opas').update({
    lider_id: lider?.id || null,
    lider_nome: lider?.nome || null,
    responsavel: lider?.nome || null,
    departamento: rotuloSetor(opa.setor || ''),
    tarefa_id: tarefaId,
  }).eq('id', opa.id)
  if (eUp) throw new Error(eUp.message)

  if (lider && lider.id !== criadorId) {
    await sb.from('portal_notificacoes').insert({
      user_id: lider.id,
      tipo: 'opa',
      titulo: `Novo Opa para você: ${opa.titulo}`,
      descricao: `${rotuloSetor(opa.setor || '')} · dê andamento em até 24 horas`,
      link: `/opa?id=${opa.id}`,
      icone: '🚨',
    })
  }
  return { tarefaId, lider }
}
