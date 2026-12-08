// Setores e responsáveis — leitura e gravação da tabela `setores` (sql/setores-centrais.sql) e do
// nível da pessoa (org_pessoas.nivel). Servidor (service role). Sem a migration, cai na lista
// padrão sem responsáveis: nada quebra, só fica como antes.
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { setoresPadrao, ehNivel, type Nivel, type Setor } from './setores'

const faltando = (e: unknown) =>
  /PGRST205|PGRST204|42P01|42703|schema cache|does not exist/i.test(`${(e as { code?: string })?.code || ''} ${(e as Error)?.message || ''}`)

const VALIDADE = 5 * 60_000
let cache: { em: number; setores: Setor[]; niveis: Map<string, Nivel> } | null = null

export function esquecerSetores(): void { cache = null }

async function ler(): Promise<{ setores: Setor[]; niveis: Map<string, Nivel> }> {
  if (cache && Date.now() - cache.em < VALIDADE) return cache
  const [s, n, u] = await Promise.all([
    supabaseAdmin.from('setores').select('chave,ordem,ativo,responsavel_id').order('ordem'),
    supabaseAdmin.from('org_pessoas').select('pessoa_chave,nivel').not('nivel', 'is', null),
    supabaseAdmin.from('financeiro_usu').select('id,nome'),
  ])
  if (s.error && !faltando(s.error)) throw new Error(s.error.message)
  const nomes = new Map(((u.data || []) as { id: string; nome: string | null }[]).map((x) => [x.id, x.nome]))
  const setores: Setor[] = s.error || !s.data?.length
    ? setoresPadrao()
    : (s.data as Setor[]).map((x) => ({ ...x, responsavel_nome: x.responsavel_id ? nomes.get(x.responsavel_id) ?? null : null }))
  const niveis = new Map<string, Nivel>()
  if (!n.error) for (const r of (n.data || []) as { pessoa_chave: string; nivel: string | null }[]) {
    if (ehNivel(r.nivel)) niveis.set(r.pessoa_chave, r.nivel)
  }
  cache = { em: Date.now(), setores, niveis }
  return cache
}

/** Setores ativos, na ordem. */
export async function listarSetores(incluirInativos = false): Promise<Setor[]> {
  const { setores } = await ler()
  return incluirInativos ? setores : setores.filter((s) => s.ativo)
}

/** setor → user_id do responsável (só os preenchidos). */
export async function responsaveisPorSetor(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const s of await listarSetores()) if (s.responsavel_id) out[s.chave] = s.responsavel_id
  return out
}

/** pessoa_chave ('u:<id>' ou 'rh:<id>') → nível. */
export async function niveisPorPessoa(): Promise<Record<string, Nivel>> {
  return Object.fromEntries((await ler()).niveis)
}

export async function salvarResponsavel(setor: string, userId: string | null, por: string): Promise<void> {
  const { error } = await supabaseAdmin.from('setores')
    .update({ responsavel_id: userId, atualizado_em: new Date().toISOString(), atualizado_por: por })
    .eq('chave', setor)
  if (error) throw new Error(faltando(error) ? 'Falta rodar o sql/setores-centrais.sql' : error.message)
  esquecerSetores()
}

export async function salvarNivel(pessoaChave: string, nivel: Nivel | null, por: string): Promise<void> {
  const { data } = await supabaseAdmin.from('org_pessoas').select('pessoa_chave').eq('pessoa_chave', pessoaChave).maybeSingle()
  const agora = new Date().toISOString()
  const r = data
    ? await supabaseAdmin.from('org_pessoas').update({ nivel, atualizado_em: agora, atualizado_por: por }).eq('pessoa_chave', pessoaChave)
    : await supabaseAdmin.from('org_pessoas').insert({ pessoa_chave: pessoaChave, nivel, atualizado_por: por })
  if (r.error) throw new Error(faltando(r.error) ? 'Falta rodar o sql/setores-centrais.sql' : r.error.message)
  esquecerSetores()
}
