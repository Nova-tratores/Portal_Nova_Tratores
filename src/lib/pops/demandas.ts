// POPs — Demandas de redação: regras PURAS (client-safe). Banco em ./demandas-server.ts.
// Decisões do usuário (10/12/2026): escreve o DONO da área; 1 dia útil por POP, em fila por pessoa
// (o próximo só começa depois que o anterior foi feito = enviado para revisão); devolvido pelo
// aprovador volta com 1 dia novo. Carga inicial = triagem do organograma (21 POPs).

export type SituacaoDemanda = 'na_fila' | 'escrevendo' | 'em_revisao' | 'publicada' | 'cancelada'
export type Prioridade = 'A' | 'B' | 'R' | 'C'
export type EstadoVersaoDemanda = 'rascunho' | 'em_revisao' | 'publicado' | 'obsoleto' | null

export const SITUACAO_INFO: Record<SituacaoDemanda, { label: string; cor: string }> = {
  na_fila: { label: 'Na fila', cor: '#64748b' },
  escrevendo: { label: 'Escrevendo', cor: '#2563eb' },
  em_revisao: { label: 'Com o aprovador', cor: '#d97706' },
  publicada: { label: 'Publicado', cor: '#059669' },
  cancelada: { label: 'Cancelada', cor: '#9ca3af' },
}

export const PRIORIDADE_INFO: Record<Prioridade, { label: string; peso: number }> = {
  A: { label: 'A · prazo ou dinheiro', peso: 0 },
  B: { label: 'B · muitos passos', peso: 1 },
  R: { label: 'R · rotina', peso: 2 },
  C: { label: 'C · pode esperar', peso: 3 },
}

export interface DemandaBase {
  id: string
  escritor_id: string
  ordem: number
  situacao: SituacaoDemanda
  pop_id: string | null
  iniciada_em: string | null
  prazo: string | null
  entregue_em: string | null
  atraso_avisado_em: string | null
  cancelada_em: string | null
}

const UM_DIA = 24 * 60 * 60 * 1000
const FUSO_MS = 3 * 60 * 60 * 1000 // São Paulo, sem horário de verão

function diaLocal(t: number): { iso: string; semana: number } {
  const d = new Date(t - FUSO_MS)
  return { iso: d.toISOString().slice(0, 10), semana: d.getUTCDay() }
}

/** Soma N dias ÚTEIS (seg–sex, fora feriados) mantendo a hora. Ex.: sex 10h → seg 10h. */
export function somarDiasUteis(de: Date, n = 1, feriados: Set<string> = new Set()): Date {
  let t = de.getTime()
  let faltam = n
  while (faltam > 0) {
    t += UM_DIA
    const l = diaLocal(t)
    if (l.semana === 0 || l.semana === 6 || feriados.has(l.iso)) continue
    faltam--
  }
  return new Date(t)
}

/** Dia (YYYY-MM-DD, São Paulo) de um instante — vai no `prazo` (date) do ticket. */
export function diaSP(iso: string | Date): string {
  return diaLocal(new Date(iso).getTime()).iso
}

/** Situação a partir do estado da ÚLTIMA versão do POP ligado. */
export function situacaoDe(d: Pick<DemandaBase, 'cancelada_em' | 'iniciada_em'>, estado: EstadoVersaoDemanda): SituacaoDemanda {
  if (d.cancelada_em) return 'cancelada'
  if (estado === 'publicado') return 'publicada'
  if (estado === 'em_revisao') return 'em_revisao'
  return d.iniciada_em ? 'escrevendo' : 'na_fila'
}

export interface PlanoDemandas {
  /** começaram agora (fila andou) */
  iniciar: string[]
  /** foram para revisão desde a última conferência (fecha o ticket) */
  entregues: string[]
  /** voltaram da revisão para rascunho (1 dia novo, reabre o ticket) */
  devolvidas: string[]
  publicadas: string[]
  /** passaram do prazo e ainda não foram avisadas */
  atrasadas: string[]
  /** situação nova de cada uma que mudou */
  mudou: Record<string, SituacaoDemanda>
}

/**
 * Decide o que fazer em cada demanda. `estados` = estado da última versão do POP (por pop_id).
 * Regra da fila: por pessoa, só começa a próxima (menor `ordem`) quando ela não tem nenhuma escrevendo.
 */
export function planejar(demandas: DemandaBase[], estados: Record<string, EstadoVersaoDemanda>, agora: Date): PlanoDemandas {
  const p: PlanoDemandas = { iniciar: [], entregues: [], devolvidas: [], publicadas: [], atrasadas: [], mudou: {} }
  const situacaoNova = new Map<string, SituacaoDemanda>()
  for (const d of demandas) {
    const estado = d.pop_id ? estados[d.pop_id] ?? null : null
    const s = situacaoDe(d, estado)
    // Voltou da revisão: já tinha sido entregue e o POP está de novo em rascunho.
    if (s === 'escrevendo' && d.entregue_em) p.devolvidas.push(d.id)
    if ((s === 'em_revisao' || s === 'publicada') && !d.entregue_em) p.entregues.push(d.id)
    if (s === 'publicada' && d.situacao !== 'publicada') p.publicadas.push(d.id)
    if (s === 'escrevendo' && !d.entregue_em && d.prazo && new Date(d.prazo) < agora && !d.atraso_avisado_em) {
      p.atrasadas.push(d.id)
    }
    situacaoNova.set(d.id, s)
  }
  const porPessoa = new Map<string, DemandaBase[]>()
  for (const d of demandas) {
    const lista = porPessoa.get(d.escritor_id) || []
    lista.push(d)
    porPessoa.set(d.escritor_id, lista)
  }
  for (const lista of porPessoa.values()) {
    const ocupada = lista.some((d) => situacaoNova.get(d.id) === 'escrevendo')
    if (ocupada) continue
    const proxima = lista
      .filter((d) => situacaoNova.get(d.id) === 'na_fila')
      .sort((a, b) => a.ordem - b.ordem)[0]
    if (proxima) { p.iniciar.push(proxima.id); situacaoNova.set(proxima.id, 'escrevendo') }
  }
  for (const d of demandas) {
    const s = situacaoNova.get(d.id)!
    if (s !== d.situacao) p.mudou[d.id] = s
  }
  return p
}

/** Ordem da fila: prioridade (A → C), depois a ordem informada. */
export function ordemInicial(prioridade: Prioridade, posicao: number): number {
  return PRIORIDADE_INFO[prioridade].peso * 1000 + posicao
}

/** Reparte uma lista entre os donos da área, revezando na ordem da fila. */
export function revezar<T>(itens: T[], donos: string[]): { item: T; escritor: string }[] {
  if (!donos.length) return []
  return itens.map((item, i) => ({ item, escritor: donos[i % donos.length] }))
}

/** Quanto falta (ou passou) até o prazo, em texto curto. */
export function textoPrazo(prazo: string | null, agora: Date = new Date()): { texto: string; atrasada: boolean } {
  if (!prazo) return { texto: '', atrasada: false }
  const ms = new Date(prazo).getTime() - agora.getTime()
  const h = Math.round(Math.abs(ms) / 3_600_000)
  const quanto = h >= 24 ? `${Math.round(h / 24)} dia(s)` : h >= 1 ? `${h} h` : 'menos de 1 h'
  return ms >= 0 ? { texto: `faltam ${quanto}`, atrasada: false } : { texto: `atrasado ${quanto}`, atrasada: true }
}

export interface ResumoArea { total: number; publicadas: number; emRevisao: number; escrevendo: number; naFila: number; atrasadas: number }

export function resumir(demandas: (Pick<DemandaBase, 'situacao' | 'prazo'>)[], agora: Date = new Date()): ResumoArea {
  const r: ResumoArea = { total: 0, publicadas: 0, emRevisao: 0, escrevendo: 0, naFila: 0, atrasadas: 0 }
  for (const d of demandas) {
    if (d.situacao === 'cancelada') continue
    r.total++
    if (d.situacao === 'publicada') r.publicadas++
    else if (d.situacao === 'em_revisao') r.emRevisao++
    else if (d.situacao === 'escrevendo') {
      r.escrevendo++
      if (d.prazo && new Date(d.prazo) < agora) r.atrasadas++
    } else r.naFila++
  }
  return r
}
