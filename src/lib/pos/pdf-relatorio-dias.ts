// CÓPIA das contas de dia/almoço do app dos técnicos (NT_Mecanicos src/lib/diasRelatorio.ts), só a parte pura,
// para o Portal montar o PDF de uma versão do relatório igual ao do app (José, 09/12/2026). Mudar os dois juntos.

/** Pausa do dia (José, 08/12/2026): saiu para almoçar e voltou. `semPausa` = o técnico disse que não parou.
 *  Fica dentro de DiasExecucao (json): não precisa de coluna nova. Relatório antigo não tem nada disso. */
export interface PausaDia { pausaInicio?: string; pausaFim?: string; semPausa?: boolean }
export interface DiaRelatorio extends PausaDia { data: string; horaInicio: string; horaFim: string; kmTotal: string; virouNoite?: boolean }

/** só os campos de pausa que existem (para gravar no json sem levar campo vazio) */
export function camposPausa(d: PausaDia): PausaDia {
  if (d.semPausa) return { semPausa: true }
  return { ...(d.pausaInicio ? { pausaInicio: d.pausaInicio } : {}), ...(d.pausaFim ? { pausaFim: d.pausaFim } : {}) }
}

export function diasDoRegistro(r: Record<string, unknown> | null | undefined): DiaRelatorio[] {
  if (!r) return []
  const s = (k: string) => (r[k] as string) || ''
  let json = r.DiasExecucao as unknown
  if (typeof json === 'string') { try { json = JSON.parse(json) } catch { json = null } }
  if (Array.isArray(json) && json.length) {
    return (json as Record<string, unknown>[]).map((d) => ({
      data: String(d.data || ''), horaInicio: String(d.horaInicio || ''), horaFim: String(d.horaFim || ''), kmTotal: String(d.kmTotal ?? ''),
      ...(d.virouNoite ? { virouNoite: true } : {}),
      ...camposPausa({ pausaInicio: String(d.pausaInicio || ''), pausaFim: String(d.pausaFim || ''), semPausa: d.semPausa === true }),
    }))
  }
  const dias: DiaRelatorio[] = []
  if (r.DataInicio) dias.push({ data: s('DataInicio'), horaInicio: s('InicioHora'), horaFim: s('FinalHora'), kmTotal: s('InicioKm') || s('TotalKm') })
  if (r.AdicionarData2 && r.DataInicio2) dias.push({ data: s('DataInicio2'), horaInicio: s('InicioHora2'), horaFim: s('FinalHora2'), kmTotal: s('InicioKm2') })
  if (r.AdicionarData3 && r.DataInicio3) dias.push({ data: s('DataInicio3'), horaInicio: s('InicioHora3'), horaFim: s('FinaHora3'), kmTotal: s('InicioKm3') })
  return dias
}

export function minutosDoDia(inicio?: string, fim?: string): { min: number; virou: boolean } {
  if (!inicio || !fim) return { min: 0, virou: false }
  const [hi, mi] = inicio.split(':').map(Number)
  const [hf, mf] = fim.split(':').map(Number)
  if ([hi, mi, hf, mf].some((n) => Number.isNaN(n))) return { min: 0, virou: false }
  let diff = (hf * 60 + mf) - (hi * 60 + mi)
  const virou = diff < 0
  if (virou) diff += 24 * 60
  return { min: diff, virou }
}

/**
 * Pausa do dia (almoço). `respondida` = escolheu "não parei" ou preencheu saída E volta.
 * O almoço pode ser em qualquer hora (José, 08/12/2026: às vezes almoça depois do serviço). Só desconta
 * a parte que caiu DENTRO do serviço; `fora` = parte (ou todo) ficou fora e não descontou.
 * Conta a partir do início, então funciona também no dia que passa da meia-noite.
 * A mesma conta está no Portal (src/lib/pos/horas-tecnico.ts): mudar os dois juntos.
 */
export function pausaDoDia(inicio: string | undefined, fim: string | undefined, p: PausaDia): { min: number; respondida: boolean; erro: string | null; fora: boolean } {
  if (p.semPausa) return { min: 0, respondida: true, erro: null, fora: false }
  if (!p.pausaInicio || !p.pausaFim) return { min: 0, respondida: false, erro: p.pausaInicio || p.pausaFim ? 'Preencha a saída e a volta do almoço.' : null, fora: false }
  const dur = minutosDoDia(p.pausaInicio, p.pausaFim)
  // volta "antes" da saída só vale no dia que passa da meia-noite (turno da noite: 23:30–00:30)
  const diaVirou = !!inicio && !!fim && minutosDoDia(inicio, fim).virou
  if (dur.min === 0 || (dur.virou && !diaVirou)) {
    return { min: 0, respondida: true, erro: `A volta do almoço (${p.pausaFim}) tem que ser depois da saída (${p.pausaInicio}).`, fora: false }
  }
  if (!inicio || !fim) return { min: 0, respondida: true, erro: null, fora: false } // sem o horário do dia ainda: conta depois
  const min = minutosDeAlmocoNoServico(inicio, fim, p.pausaInicio, dur.min)
  return { min, respondida: true, erro: null, fora: min < dur.min }
}

/** quanto do almoço (saída + duração) caiu dentro do serviço (início → fim). Testa também o almoço
 *  "da véspera" na conta (ex.: almoçou 12:00–13:30 e começou 13:00 → desconta 30 min). */
function minutosDeAlmocoNoServico(inicio: string, fim: string, saida: string, dur: number): number {
  const total = minutosDoDia(inicio, fim).min
  const s = minutosDoDia(inicio, saida).min // saída contada a partir do início (0 a 1439)
  const dentro = (a: number) => Math.max(0, Math.min(a + dur, total) - Math.max(a, 0))
  return Math.max(dentro(s), dentro(s - 24 * 60))
}

/** minutos TRABALHADOS no dia: do início ao fim, menos a pausa (pausa com erro não desconta) */
export function minutosTrabalhados(inicio: string | undefined, fim: string | undefined, p: PausaDia): number {
  return Math.max(0, minutosDoDia(inicio, fim).min - pausaDoDia(inicio, fim, p).min)
}

/** "12:00–13:00" / "não parou" / "" (para tela e PDF) */
export function pausaTexto(p: PausaDia): string {
  if (p.semPausa) return 'não parou'
  return p.pausaInicio && p.pausaFim ? `${p.pausaInicio}–${p.pausaFim}` : ''
}

/** total em minutos de vários dias ({inicio, fim}) */
export function totalMinutos(dias: { inicio?: string; fim?: string }[]): number {
  return dias.reduce((s, d) => s + minutosDoDia(d.inicio, d.fim).min, 0)
}

/** "3h30m" (texto da tela e do relatório) */
export function horasTexto(min: number): string {
  if (min <= 0) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h${m > 0 ? `${m}m` : ''}`
}
