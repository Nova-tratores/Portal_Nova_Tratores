// SETORES E NÍVEIS — lista ÚNICA do portal e do RH (José, 08/12/2026).
// A fonte é a tabela `setores` (sql/setores-centrais.sql); esta lista é a cópia de segurança
// para quando o banco não responde ou a migration ainda não rodou. Puro (sem banco).

/** Chave = texto gravado em portal_permissoes.categoria e em rh_funcionarios.departamento. */
export const SETORES_PADRAO = [
  'Diretoria', 'Comercial', 'Peças', 'Pós Vendas', 'Financeiro', 'Administrativo', 'Marketing', 'T.I.',
] as const

export interface Setor {
  chave: string
  ordem: number
  ativo: boolean
  responsavel_id: string | null
  responsavel_nome?: string | null
}

export const setoresPadrao = (): Setor[] =>
  SETORES_PADRAO.map((chave, i) => ({ chave, ordem: i + 1, ativo: true, responsavel_id: null }))

const chaveTexto = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '')

/** Grafias antigas que não batem só tirando acento e pontuação. */
const APELIDOS: Record<string, string> = {
  COMERCIALPECAS: 'Peças',
  POSVENDA: 'Pós Vendas',
  TI: 'T.I.',
  TECNOLOGIA: 'T.I.',
  DIRETORIA: 'Diretoria',
  ADMINISTRACAO: 'Administrativo',
}

/**
 * Texto livre ou antigo → chave da lista ("PÓS-VENDAS" → "Pós Vendas", "Comercial Peças" → "Peças").
 * Fora da lista = null (a tela pede para alguém escolher).
 */
export function normalizarSetor(valor: string | null | undefined, lista: readonly string[] = SETORES_PADRAO): string | null {
  if (!valor || !valor.trim()) return null
  const k = chaveTexto(valor)
  const direto = lista.find((s) => chaveTexto(s) === k)
  if (direto) return direto
  const apelido = APELIDOS[k]
  return apelido && lista.includes(apelido) ? apelido : null
}

// ── Níveis (cor igual na Administração e no RH) ─────────────────────────────
export type Nivel = 'diretoria' | 'gerente' | 'lider'
export const NIVEIS: { id: Nivel; rotulo: string; explicacao: string }[] = [
  { id: 'diretoria', rotulo: 'Diretoria', explicacao: 'Manda na empresa ou em várias áreas' },
  { id: 'gerente', rotulo: 'Gerente', explicacao: 'Responsável pelo setor' },
  { id: 'lider', rotulo: 'Líder', explicacao: 'Coordena uma equipe dentro do setor' },
]
export const ehNivel = (v: unknown): v is Nivel => v === 'diretoria' || v === 'gerente' || v === 'lider'
export const rotuloNivel = (n: Nivel | null | undefined) => NIVEIS.find((x) => x.id === n)?.rotulo ?? null
