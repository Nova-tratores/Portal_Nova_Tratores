// Janela "Sem departamento": contas agrupadas por contrato, em ordem de parcela, com repetidas e pagas
// antes de vencer marcadas (02/12/2026 — caso real: Bradesco da Castro, contratos misturados).
import { describe, expect, it } from 'vitest'
import { agruparPorContrato } from '@/lib/financeiro/sem-departamento-regras'
import type { LancSemDep } from '@/lib/financeiro/sem-departamento'

let seq = 1
const l = (o: Partial<LancSemDep>): LancSemDep => ({
  codigoLancamento: seq++, valor: 100, emissao: '2026-01-01', vencimento: '2026-02-01', status: 'A VENCER',
  categoria: null, numeroDoc: 'A', parcela: null, chaveNfe: null, origem: 'MANP', observacao: null, ...o,
})

describe('agruparPorContrato', () => {
  it('separa por documento e ordena pela parcela (2 antes de 10), não pela emissão', () => {
    const cs = agruparPorContrato([
      l({ numeroDoc: 'X', parcela: '010/048', emissao: '2024-01-01' }),
      l({ numeroDoc: 'Y', parcela: '001/024' }),
      l({ numeroDoc: 'X', parcela: '002/048', emissao: '2027-01-01' }),
    ], '2026-12-02')
    expect(cs.map((c) => c.doc).sort()).toEqual(['X', 'Y'])
    expect(cs.find((c) => c.doc === 'X')!.itens.map((i) => i.parcela)).toEqual(['002/048', '010/048'])
  })

  it('marca parcela repetida e paga antes de vencer, e põe esse contrato primeiro', () => {
    const cs = agruparPorContrato([
      l({ numeroDoc: 'OK', parcela: '001/002' }), l({ numeroDoc: 'OK', parcela: '002/002' }), l({ numeroDoc: 'OK', parcela: '003/003' }),
      l({ numeroDoc: 'B', parcela: '013/048', status: 'PAGO', vencimento: '2027-09-03' }),
      l({ numeroDoc: 'B', parcela: '013/048', status: 'PAGO', vencimento: '2027-09-03' }),
    ], '2026-12-02')
    expect(cs[0].doc).toBe('B')
    expect(cs[0].repetidas).toBe(2)
    expect(cs[0].pagasAntes).toBe(2)
    expect(cs[1].repetidas + cs[1].pagasAntes).toBe(0)
  })

  it('sem número de documento vai por último', () => {
    const cs = agruparPorContrato([l({ numeroDoc: null }), l({ numeroDoc: 'Z' })], '2026-12-02')
    expect(cs.map((c) => c.doc)).toEqual(['Z', '(sem documento)'])
  })
})
