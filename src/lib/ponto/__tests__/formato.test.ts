import { describe, expect, it } from 'vitest'
import { fmtMin, fmtSaldoCurto, hora, hmParaMin, minParaHm, minutoDoDia, segundaDa, mesDe, somaDias, diaCurto, idade } from '../formato'

describe('ponto: formatação de horas', () => {
  it('minutos por extenso', () => {
    expect(fmtMin(2600)).toBe('43h20')
    expect(fmtMin(2520)).toBe('42h00')
    expect(fmtMin(80, true)).toBe('+1h20')
    expect(fmtMin(-15)).toBe('−15 min')
    expect(fmtMin(0, true)).toBe('0 min')
    expect(fmtMin(null)).toBe('—')
  })
  it('saldo curto da célula', () => {
    expect(fmtSaldoCurto(12)).toBe('+12')
    expect(fmtSaldoCurto(-35)).toBe('−35')
    expect(fmtSaldoCurto(65)).toBe('+1h05')
    expect(fmtSaldoCurto(0)).toBe('0')
    expect(fmtSaldoCurto(null)).toBe('?')
  })
  it('hora no fuso de São Paulo', () => {
    expect(hora('2026-12-02T10:30:00Z')).toBe('07:30')
    expect(hora('2026-12-02T03:00:00Z')).toBe('00:00')
    expect(hmParaMin('17:10')).toBe(1030)
    expect(minParaHm(1030)).toBe('17:10')
    expect(minParaHm(1530)).toBe('01:30')
  })
  it('minuto do dia: saída depois da meia-noite passa de 1440', () => {
    expect(minutoDoDia('2026-12-02T10:30:00Z', '2026-12-02')).toBe(450)
    expect(minutoDoDia('2026-12-03T04:30:00Z', '2026-12-02')).toBe(1440 + 90)
  })
  it('datas', () => {
    expect(segundaDa('2026-12-06')).toBe('2026-11-30')   // domingo → segunda anterior
    expect(segundaDa('2026-12-07')).toBe('2026-12-07')
    expect(mesDe('2026-02-15')).toEqual({ ini: '2026-02-01', fim: '2026-02-28' })
    expect(somaDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(diaCurto('2026-12-02')).toBe('qua 02/12')
  })
  it('idade do dado', () => {
    const agora = Date.parse('2026-12-08T15:00:00Z')
    expect(idade('2026-12-08T14:48:00Z', agora)).toBe('há 12 min')
    expect(idade('2026-12-08T10:00:00Z', agora)).toBe('há 5 h')
    expect(idade(null, agora)).toBe('nunca')
  })
})
