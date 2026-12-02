// Regras de QUEM VÊ a gravação das reuniões (José, 02/12/2026). Arquivo sem nada de servidor:
// a tela da reunião e a API usam as mesmas funções, então o que aparece na tela é o que o servidor libera.
// • Padrão 'escolhidos': só o Dev, o secretário (quem faz a ata) e quem eles marcarem. Participantes NÃO
//   veem sozinhos. • 'todos': quem pode abrir a reunião. • Quem escolhe: o Dev ou o secretário.

export type VisibilidadeGravacao = 'escolhidos' | 'todos'

export function visibilidadeGravacao(payload: unknown): VisibilidadeGravacao {
  return (payload as { gravacao_visibilidade?: string } | null)?.gravacao_visibilidade === 'todos' ? 'todos' : 'escolhidos'
}

/** Pessoas marcadas para ver a gravação (payload.gravacao_pessoas). */
export function pessoasDaGravacao(payload: unknown): string[] {
  const l = (payload as { gravacao_pessoas?: unknown } | null)?.gravacao_pessoas
  return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []
}

/** Pode tocar/baixar: Dev e secretário sempre; 'todos' = quem já pode ver a reunião; 'escolhidos' = só quem foi marcado. */
export function podeVerGravacao(vis: VisibilidadeGravacao, o: { escolhido: boolean; secretario: boolean; dev: boolean }): boolean {
  return o.dev || o.secretario || vis === 'todos' || o.escolhido
}

/** Quem escolhe quem vê: o Dev ou o secretário. */
export function podeEscolherQuemVe(o: { secretario: boolean; dev: boolean }): boolean {
  return o.dev || o.secretario
}
