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

/** Quem escolhe quem vê: o Dev ou o secretário. Os mesmos editam o vídeo (cortes). */
export function podeEscolherQuemVe(o: { secretario: boolean; dev: boolean }): boolean {
  return o.dev || o.secretario
}

// ───────────── GRAVAÇÃO = várias partes de 5 min ─────────────
/** Cada transmissão vira UMA gravação: a parte 1 (ou um número que não continua a sequência) abre uma nova. */
export function agruparGravacoes<T extends { inicio: string; parte: number }>(lista: T[]): T[][] {
  const grupos: T[][] = []
  for (const g of [...lista].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    const ult = grupos[grupos.length - 1]
    if (!ult || g.parte === 1 || g.parte <= ult[ult.length - 1].parte) grupos.push([g])
    else ult.push(g)
  }
  return grupos
}
/** Duração total (s) da gravação pelos horários gravados de cada parte. */
export function duracaoGravacao(partes: { inicio: string; fim: string }[]): number {
  return partes.reduce((s, g) => s + Math.max(1, (new Date(g.fim).getTime() - new Date(g.inicio).getTime()) / 1000), 0)
}

// ───────────── EDIÇÃO: cortes marcados (José, 02/12/2026) ─────────────
// O secretário marca trechos para tirar. Nada é apagado do arquivo: o player PULA esses trechos.
// Vários cortes por gravação; cada um pode ser desfeito. Guardado em payload.gravacao_cortes[<key da 1ª parte>].
export interface Corte { ini: number; fim: number }   // segundos desde o começo da gravação

/** Limpa a lista: só números, dentro da gravação, mínimo 1 s, em ordem e sem sobrepor (junta os que encostam). */
export function normalizarCortes(l: unknown, total = Infinity): Corte[] {
  if (!Array.isArray(l)) return []
  const ok = l
    .map((c) => ({ ini: Number((c as Corte)?.ini), fim: Number((c as Corte)?.fim) }))
    .filter((c) => Number.isFinite(c.ini) && Number.isFinite(c.fim))
    .map((c) => ({ ini: Math.max(0, Math.min(c.ini, c.fim)), fim: Math.min(total, Math.max(c.ini, c.fim)) }))
    .filter((c) => c.fim - c.ini >= 1)
    .sort((a, b) => a.ini - b.ini)
  const junto: Corte[] = []
  for (const c of ok) {
    const u = junto[junto.length - 1]
    if (u && c.ini <= u.fim) u.fim = Math.max(u.fim, c.fim)
    else junto.push({ ...c })
  }
  return junto.slice(0, 100)
}
/** Cortes de todas as gravações da reunião, por key da 1ª parte. */
export function cortesDaGravacao(payload: unknown): Record<string, Corte[]> {
  const m = (payload as { gravacao_cortes?: unknown } | null)?.gravacao_cortes
  if (!m || typeof m !== 'object') return {}
  const r: Record<string, Corte[]> = {}
  for (const [k, v] of Object.entries(m as Record<string, unknown>)) { const c = normalizarCortes(v); if (c.length) r[k] = c }
  return r
}
/** O corte em que o segundo t cai (ou null). */
export function corteNoTempo(t: number, cortes: Corte[]): Corte | null {
  return cortes.find((c) => t >= c.ini && t < c.fim) || null
}
/** Quanto tempo sobra depois dos cortes. */
export function duracaoEditada(total: number, cortes: Corte[]): number {
  return Math.max(0, total - cortes.reduce((s, c) => s + (c.fim - c.ini), 0))
}
/** Tempo do vídeo original → tempo do vídeo editado (o que quem assiste vê na barra). */
export function paraEditado(t: number, cortes: Corte[]): number {
  let tirado = 0
  for (const c of cortes) { if (c.ini >= t) break; tirado += Math.min(c.fim, t) - c.ini }
  return Math.max(0, t - tirado)
}
/** Tempo do vídeo editado → tempo do original (para pular ao arrastar a barra). Cortes em ordem e sem sobrepor. */
export function paraOriginal(te: number, cortes: Corte[]): number {
  let t = te
  for (const c of cortes) { if (c.ini <= t) t += c.fim - c.ini; else break }
  return t
}
