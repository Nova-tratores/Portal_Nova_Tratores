// Reconexão dos canais Realtime (notificações e chat).
//
// Antes cada hook tentava de novo a cada 3 s sem limite, e o CLOSED que o
// próprio removeChannel() dispara no canal antigo agendava outra tentativa —
// um laço que estourava o limite de conexões do Supabase
// (SocketJoinRateLimitReached / ChannelRateLimitReached; 247 numa hora em 30/11/2026).

/** Espera antes da tentativa N (0 = primeira): 3 s, 6 s, 12 s, 24 s, 48 s, 60 s, 60 s… */
export function atrasoReconexao(tentativa: number): number {
  const n = Math.max(0, Math.floor(tentativa))
  return Math.min(60_000, 3_000 * 2 ** Math.min(n, 10))
}

/** Status do subscribe que pedem nova tentativa. */
export function pedeReconexao(status: string): boolean {
  return status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED'
}
