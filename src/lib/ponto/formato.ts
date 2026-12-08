// ============================================================================
// Ponto: formatação e contas de horário para as telas (puro, roda no navegador e nos testes).
// Tudo no fuso de São Paulo. "Minuto do dia" = minutos desde 00:00 do dia de referência
// (passa de 1440 quando a saída é depois da meia-noite).
// ============================================================================

const FUSO = 'America/Sao_Paulo'
const fmtHM = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const fmtData = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO })

/** 2605 → '43h25' · 45 → '45 min' · -15 → '−15 min' · sinal=true → '+12 min'. null → '—'. */
export function fmtMin(m: number | null | undefined, sinal = false): string {
  if (m === null || m === undefined || Number.isNaN(m)) return '—'
  const s = m < 0 ? '−' : sinal && m > 0 ? '+' : ''
  const a = Math.abs(Math.round(m))
  return a < 60 ? `${s}${a} min` : `${s}${Math.floor(a / 60)}h${String(a % 60).padStart(2, '0')}`
}

/** Versão curta para célula: +12 · −35 · +1h05. */
export function fmtSaldoCurto(m: number | null | undefined): string {
  if (m === null || m === undefined) return '?'
  if (m === 0) return '0'
  const s = m < 0 ? '−' : '+'
  const a = Math.abs(m)
  return a < 60 ? `${s}${a}` : `${s}${Math.floor(a / 60)}h${String(a % 60).padStart(2, '0')}`
}

/** ISO → 'HH:MM' em São Paulo. */
export function hora(iso: string | null | undefined): string {
  if (!iso) return '—'
  return fmtHM.format(new Date(iso))
}

/** 'HH:MM' → minutos. */
export function hmParaMin(hm: string | null | undefined): number | null {
  if (!hm) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(hm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** minutos → 'HH:MM' (aceita passar de 24h, volta a contar). */
export function minParaHm(min: number): string {
  const t = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Data de SP de um instante, 'YYYY-MM-DD'. */
export function dataSP(d: Date | string = new Date()): string {
  return fmtData.format(typeof d === 'string' ? new Date(d) : d)
}

/** Minuto do dia (SP) de um ISO, relativo à data de referência 'YYYY-MM-DD'. */
export function minutoDoDia(iso: string, dataRef: string): number {
  const d = dataSP(iso)
  const [hh, mm] = fmtHM.format(new Date(iso)).split(':').map(Number)
  const dias = Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(dataRef + 'T12:00:00Z')) / 86_400_000)
  return dias * 1440 + hh * 60 + mm
}

/** Soma dias a 'YYYY-MM-DD'. */
export function somaDias(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Segunda-feira da semana de 'YYYY-MM-DD'. */
export function segundaDa(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  const dow = (d.getUTCDay() + 6) % 7   // 0 = segunda
  return somaDias(iso, -dow)
}

/** Primeiro e último dia do mês de 'YYYY-MM-DD'. */
export function mesDe(iso: string): { ini: string; fim: string } {
  const ini = iso.slice(0, 7) + '-01'
  const d = new Date(ini + 'T12:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + 1)
  d.setUTCDate(0)
  return { ini, fim: d.toISOString().slice(0, 10) }
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
/** '2026-12-02' → 'qua 02/12'. */
export function diaCurto(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  return `${DIAS[d.getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}
export const dataBR = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—')
export const nomeMes = (iso: string) => `${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`
export const NOMES_DIA_SEMANA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']   // isodow

/** "há 12 min" / "há 3 h" / "há 2 dias". */
export function idade(iso: string | null | undefined, agora = Date.now()): string {
  if (!iso) return 'nunca'
  const min = Math.max(0, Math.round((agora - Date.parse(iso)) / 60_000))
  if (min < 60) return `há ${min} min`
  if (min < 48 * 60) return `há ${Math.round(min / 60)} h`
  return `há ${Math.round(min / 1440)} dias`
}

/** Texto curto de cada flag/exceção do motor. */
export const ROTULO_FLAG: Record<string, string> = {
  marcacao_impar: 'Falta uma batida',
  sem_marcacao: 'Sem batida no dia',
  intervalo_curto: 'Almoço menor que 1h',
  sem_intervalo: 'Sem almoço',
  intervalo_longo: 'Almoço maior que 2h',
  intervalo_reduzido_tolerado: 'Almoço um pouco curto (tolerado)',
  interjornada_curta: 'Menos de 11h de descanso',
  jornada_acima_10h: 'Mais de 10h no dia',
  trabalho_em_folga: 'Trabalhou na folga',
  batida_duplicada: 'Batida repetida',
  troca_sem_aprovacao: 'Troca de almoço sem aprovação',
  troca_nao_usada: 'Tinha troca e não usou',
  troca_nao_autorizada: 'Troca não autorizada pelo líder',
  atraso: 'Atraso',
  saida_antecipada: 'Saiu mais cedo',
  extra_dia: 'Hora a mais',
  marcacao_ajustada: 'Batida ajustada no Pontotel',
  ajuste_pendente: 'Aguardando ajuste no Pontotel',
  orfa_sem_vinculo: 'Batida sem dono (CPF fora do RH)',
}
export const rotuloFlag = (f: string) => ROTULO_FLAG[f] ?? f.replace(/_/g, ' ')

export const ROTULO_STATUS: Record<string, string> = {
  ok: 'Em dia', atencao: 'Atenção', critico: 'Crítico', incompleto: 'Falta batida', em_andamento: 'Em andamento',
  folga: 'Folga', ausencia: 'Ausência',
}

export const ROTULO_OCORRENCIA: Record<string, string> = {
  ferias: 'Férias', atestado: 'Atestado', falta_justificada: 'Falta justificada', folga: 'Folga', abono_parcial: 'Abono parcial',
}
