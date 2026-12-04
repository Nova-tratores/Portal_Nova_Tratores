// =============================================================================
// Aprovação dos posts por mais de uma pessoa (04/12/2026). José: "a gente precisa colocar autorizações antes de
// publicar, mais de uma pessoa" · "O Henri, o Dougras, eu e Juliana. No mínimo precisa de 2 pessoas para postar e
// cada post marca quem aprovou ou se olhou e, se faltar uma autorização, a gente consegue cutucar alguém para aprovar".
//
// Vale para TODOS os posts (feed, story, reels, inclusive os do robô). O post guarda em site_posts.aprovacoes a lista
// { user_id, nome, acao: 'aprovou' | 'olhou', em }. Nada sai (botão, agendador ou robô) com menos de MIN_APROVACOES
// aprovações válidas. Mudou texto/arte depois de aprovado → as aprovações caem (o "olhou" fica).
// Lib pura: a tela e o servidor usam a mesma regra.
// =============================================================================

export type Aprovacao = { user_id: string; nome: string; acao: 'aprovou' | 'olhou'; em: string }

/** Quem aprova (financeiro_usu.id = id do login). Mudou a equipe: mude aqui. */
export const APROVADORES: { id: string; nome: string }[] = [
  { id: '2e388084-1295-4727-8743-4d4c29d54dd9', nome: 'José' },
  { id: '8d43db92-0943-4c88-9a0b-b7f52a11ff55', nome: 'Henri' },
  { id: '1e5da490-e62b-46f4-a527-f977f0ecfee7', nome: 'Dougras' },
  { id: '12cdaf39-1b75-4ae1-99dc-3b8661d45338', nome: 'Juliana' },
]
/** Aprovações de pessoas diferentes para o post poder sair. */
export const MIN_APROVACOES = 2

/** Campos que, mudando depois de aprovado, derrubam as aprovações (é o que vai para as redes). */
export const CAMPOS_APROVADOS = ['legenda', 'textos', 'midia', 'titulo', 'hashtags', 'primeiro_comentario', 'titulo_youtube'] as const

export const ehAprovador = (userId?: string | null) => !!userId && APROVADORES.some((a) => a.id === userId)

/** Lista limpa (só o que veio do banco no formato certo). */
export function listaDe(v: unknown): Aprovacao[] {
  return (Array.isArray(v) ? v : []).filter((x): x is Aprovacao => !!x && typeof x === 'object' && typeof (x as Aprovacao).user_id === 'string' && ['aprovou', 'olhou'].includes((x as Aprovacao).acao))
}

/** Quem aprovou de verdade: aprovador da lista, uma vez cada. */
export function quemAprovou(v: unknown): Aprovacao[] {
  const vistos = new Set<string>()
  return listaDe(v).filter((a) => a.acao === 'aprovou' && ehAprovador(a.user_id) && !vistos.has(a.user_id) && vistos.add(a.user_id))
}

/** Quantas aprovações ainda faltam (0 = pode sair). */
export const faltamAprovacoes = (v: unknown) => Math.max(0, MIN_APROVACOES - quemAprovou(v).length)

/** 04/12/2026 (José: "esses posts não precisam de aprovação, que vêm do Chatwoot"): post pelo chat (já passou pela
 *  verificação da foto e foi pedido por um funcionário) não espera aprovação. */
export const dispensaAprovacao = (p: { origem_ref?: unknown }) => aprovacaoDesligada() || String(p.origem_ref || '').startsWith('chatwoot:')

/** 04/12/2026 (José: "tira a autorização por um período"): até esta data (fim do dia, horário de Brasília) nenhum post
 *  espera aprovação. Para religar antes, ponha uma data passada; para estender, uma data maior. */
export const APROVACAO_DESLIGADA_ATE = '2026-12-11'
export const aprovacaoDesligada = (agora = Date.now()) => agora <= new Date(`${APROVACAO_DESLIGADA_ATE}T23:59:59-03:00`).getTime()
/** Faltam quantas aprovações para ESTE post (0 = pode sair; post do Chatwoot = 0). */
export const faltamDoPost = (p: { aprovacoes?: unknown; origem_ref?: unknown }) => (dispensaAprovacao(p) ? 0 : faltamAprovacoes(p.aprovacoes))

/** Situação de cada aprovador neste post, para a tela. */
export function situacaoDosAprovadores(v: unknown): { id: string; nome: string; situacao: 'aprovou' | 'olhou' | 'nao_viu'; em: string | null }[] {
  const l = listaDe(v)
  return APROVADORES.map((a) => {
    const ap = l.find((x) => x.user_id === a.id && x.acao === 'aprovou')
    const ol = l.filter((x) => x.user_id === a.id && x.acao === 'olhou').pop()
    return { ...a, situacao: ap ? 'aprovou' : ol ? 'olhou' : 'nao_viu', em: ap?.em || ol?.em || null }
  })
}

/** Aplica uma ação de um aprovador e devolve a lista nova. */
export function aplicar(v: unknown, quem: { id: string; nome: string }, acao: 'aprovar' | 'tirar' | 'olhei'): Aprovacao[] {
  const l = listaDe(v)
  const em = new Date().toISOString()
  if (acao === 'aprovar') return [...l.filter((x) => !(x.user_id === quem.id && x.acao === 'aprovou')), { user_id: quem.id, nome: quem.nome, acao: 'aprovou', em }]
  if (acao === 'tirar') return l.filter((x) => !(x.user_id === quem.id && x.acao === 'aprovou'))
  // olhei: guarda só a última vez de cada um
  return [...l.filter((x) => !(x.user_id === quem.id && x.acao === 'olhou')), { user_id: quem.id, nome: quem.nome, acao: 'olhou', em }]
}

/** Mudou o conteúdo depois de aprovado: tira as aprovações (o "olhou" fica). */
export const derrubarAprovacoes = (v: unknown) => listaDe(v).filter((x) => x.acao === 'olhou')
