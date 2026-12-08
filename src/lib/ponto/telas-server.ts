// ============================================================================
// Ponto: leitura das telas. Cada tela = UMA função ponto_rpc_* (sql/ponto-06-telas.sql), já com o
// escopo de quem pede (acesso.ts). Só servidor (service role).
// ============================================================================
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { acessoPonto, donos, escopo, podeVerPessoa, type AcessoPonto } from './acesso'
import type { Autenticado } from '@/lib/auth/server'
import { dataSP, mesDe, segundaDa, somaDias } from './formato'

export class ErroPonto extends Error {
  constructor(msg: string, public status = 400) { super(msg) }
}

const DATA = /^\d{4}-\d{2}-\d{2}$/
const data = (v: string | null, padrao: string) => (v && DATA.test(v) ? v : padrao)
const empresa = (v: string | null) => (v === 'NOVA' || v === 'CASTRO' ? v : null)
const uuid = (v: string | null) => {
  if (!v || !/^[0-9a-f-]{36}$/i.test(v)) throw new ErroPonto('Pessoa inválida.')
  return v
}

async function rpc<T>(nome: string, args: Record<string, unknown>): Promise<T> {
  const { data: r, error } = await supabaseAdmin.rpc(nome, args)
  if (error) {
    if (/does not exist|PGRST202/i.test(error.message)) throw new ErroPonto('Falta rodar os SQL do ponto (sql/ponto-06 e 07).', 500)
    throw new ErroPonto(error.message.replace(/^ponto: /, ''), 500)
  }
  return r as T
}

/** Acesso do usuário ao ponto; null = sem acesso (nem RH, nem diretoria, nem líder). */
export async function exigirAcesso(auth: Autenticado): Promise<AcessoPonto> {
  const a = await acessoPonto(auth)
  if (!a) throw new ErroPonto('O ponto é para o RH, a diretoria e os líderes de setor. Peça ao RH se precisar.', 403)
  return a
}

export async function lerTela(a: AcessoPonto, tela: string, q: URLSearchParams): Promise<unknown> {
  const hoje = dataSP()
  const esc = escopo(a)
  switch (tela) {
    case 'contexto': {
      const [ctx, pend] = await Promise.all([
        rpc<Record<string, unknown>>('ponto_rpc_contexto', {}),
        rpc<number>('ponto_contar_pendencias', { ...esc, p_donos: donos(a) }),
      ])
      return { ...ctx, acesso: { rh: a.rh, diretoria: a.diretoria, lider: a.lider, todos: a.todos }, pendencias: pend }
    }
    case 'hoje':
      return rpc('ponto_rpc_hoje', { p_data: data(q.get('data'), hoje), ...esc })
    case 'semana':
      return rpc('ponto_rpc_semana', { p_semana: segundaDa(data(q.get('semana'), hoje)), ...esc, p_empresa: empresa(q.get('empresa')) })
    case 'dia': {
      const f = uuid(q.get('funcionario'))
      if (!(await podeVerPessoa(a, f)).ok) throw new ErroPonto('Essa pessoa não é do seu setor.', 403)
      return rpc('ponto_rpc_dia', { p_func: f, p_data: data(q.get('data'), hoje) })
    }
    case 'mes': {
      const m = mesDe(data(q.get('mes'), hoje))
      return rpc('ponto_rpc_heatmap', { p_de: m.ini, p_ate: m.fim, ...esc, p_empresa: empresa(q.get('empresa')) })
    }
    case 'setores': {
      const ate = data(q.get('ate'), hoje)
      const de = data(q.get('de'), somaDias(ate, -29))
      return rpc('ponto_rpc_chegadas', { p_de: de, p_ate: ate, ...esc })
    }
    case 'diretoria':
      if (!a.todos) throw new ErroPonto('Só diretoria e RH.', 403)
      return rpc('ponto_rpc_diretoria', { p_mes: mesDe(data(q.get('mes'), hoje)).ini, p_empresa: empresa(q.get('empresa')) })
    case 'funcionario': {
      const f = uuid(q.get('id'))
      if (!(await podeVerPessoa(a, f)).ok) throw new ErroPonto('Essa pessoa não é do seu setor.', 403)
      return rpc('ponto_rpc_funcionario', { p_func: f, p_mes: mesDe(data(q.get('mes'), hoje)).ini })
    }
    case 'pendencias':
      return rpc('ponto_rpc_pendencias', { ...esc, p_donos: donos(a, q.get('aba') === 'todas' ? 'todas' : 'minhas') })
    case 'trocas':
      return rpc('ponto_rpc_trocas', esc)
    case 'competencia':
      if (!a.todos) throw new ErroPonto('Só diretoria e RH.', 403)
      return rpc('ponto_rpc_competencia', { p_empresa: empresa(q.get('empresa')) ?? 'NOVA', p_mes: mesDe(data(q.get('mes'), hoje)).ini })
    case 'config':
      if (!a.rh) throw new ErroPonto('Só o RH.', 403)
      return rpc('ponto_rpc_config', {})
    case 'tv':
      if (!a.todos) throw new ErroPonto('Só diretoria e RH.', 403)
      return rpc('ponto_rpc_hoje', { p_data: hoje, p_todos: true, p_setores: null })
    default:
      throw new ErroPonto('Tela desconhecida.', 404)
  }
}

/** Link temporário (5 min) para ver o termo assinado. Só RH. */
export async function linkDoTermo(a: AcessoPonto, funcionarioId: string): Promise<string> {
  if (!a.rh) throw new ErroPonto('Só o RH.', 403)
  const { data: t } = await supabaseAdmin.from('ponto_termo_aceite').select('arquivo_path')
    .eq('funcionario_id', uuid(funcionarioId)).order('assinado_em', { ascending: false }).limit(1).maybeSingle()
  if (!t) throw new ErroPonto('Sem termo.', 404)
  const { data: s, error } = await supabaseAdmin.storage.from('ponto-termos').createSignedUrl(t.arquivo_path as string, 300)
  if (error || !s) throw new ErroPonto('Não abriu o termo: ' + (error?.message || ''), 500)
  return s.signedUrl
}
