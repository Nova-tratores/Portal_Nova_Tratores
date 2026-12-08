// ============================================================================
// Ponto: quem vê e quem mexe (D3 + D9 de docs/ponto/DECISOES.md). Só servidor.
//   RH        = admin ou módulo 'ponto-rh' → vê tudo e configura (regra, jornada, feriado, ocorrência,
//               termo, competência, importação).
//   Diretoria = nível 'diretoria' em org_pessoas (ou admin) → vê tudo; só concede troca a líder/RH.
//   Líder     = responsável de um setor (setores.responsavel_id) → vê e decide só o próprio setor.
// O banco é fechado: tudo passa pelas rotas /api/ponto/*, que chamam isto antes de qualquer leitura.
// ============================================================================
import type { Autenticado } from '@/lib/auth/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { listarSetores, niveisPorPessoa } from '@/lib/setores/server'

export const MODULO_PONTO_RH = 'ponto-rh'

export interface AcessoPonto {
  userId: string
  rh: boolean
  diretoria: boolean
  lider: string[]          // setores de que é responsável
  todos: boolean           // vê todos os setores (RH ou diretoria)
  funcionarioId: string | null   // a própria ficha no ponto (para "não a si mesmo")
}

export async function acessoPonto(auth: Autenticado): Promise<AcessoPonto | null> {
  const [setores, niveis, { data: eu }] = await Promise.all([
    listarSetores(),
    niveisPorPessoa(),
    supabaseAdmin.from('ponto_pessoa').select('id').eq('portal_user_id', auth.userId).limit(1).maybeSingle(),
  ])
  const rh = auth.isAdmin || auth.modulos.includes(MODULO_PONTO_RH)
  const diretoria = auth.isAdmin || niveis[`u:${auth.userId}`] === 'diretoria'
  const lider = setores.filter((s) => s.responsavel_id === auth.userId).map((s) => s.chave)
  if (!rh && !diretoria && lider.length === 0) return null
  return { userId: auth.userId, rh, diretoria, lider, todos: rh || diretoria, funcionarioId: (eu?.id as string) ?? null }
}

/** Parâmetros de escopo para as funções ponto_rpc_* (p_todos + p_setores). */
export const escopo = (a: AcessoPonto) => ({ p_todos: a.todos, p_setores: a.todos ? null : a.lider })

/** Donos de pendência que a pessoa trata: RH trata 'rh' e vê as do líder; líder só 'lider'. */
export const donos = (a: AcessoPonto, aba: 'minhas' | 'todas' = 'minhas') =>
  a.rh ? (aba === 'todas' ? ['rh', 'lider'] : ['rh']) : a.diretoria && aba === 'todas' ? ['rh', 'lider'] : ['lider']

/** Pode ver/decidir sobre esta pessoa? (RH e diretoria: todos; líder: o setor dele). */
export async function podeVerPessoa(a: AcessoPonto, funcionarioId: string): Promise<{ ok: boolean; setor: string | null; portalUserId: string | null }> {
  const { data } = await supabaseAdmin.from('ponto_pessoa').select('setor, portal_user_id').eq('id', funcionarioId).maybeSingle()
  if (!data) return { ok: false, setor: null, portalUserId: null }
  const setor = (data.setor as string) ?? null
  return { ok: a.todos || (!!setor && a.lider.includes(setor)), setor, portalUserId: (data.portal_user_id as string) ?? null }
}

/** Quem é líder ou RH só recebe troca de outro RH ou da diretoria (PROMPT 2.1). */
export async function pessoaEhLiderOuRh(portalUserId: string | null): Promise<boolean> {
  if (!portalUserId) return false
  const [setores, { data: perm }] = await Promise.all([
    listarSetores(),
    supabaseAdmin.from('portal_permissoes').select('is_admin, modulos_permitidos').eq('user_id', portalUserId).maybeSingle(),
  ])
  if (setores.some((s) => s.responsavel_id === portalUserId)) return true
  const mods = Array.isArray(perm?.modulos_permitidos) ? (perm!.modulos_permitidos as string[]) : []
  return perm?.is_admin === true || mods.includes(MODULO_PONTO_RH)
}
