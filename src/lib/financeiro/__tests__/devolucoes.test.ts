// Casos reais do levantamento de 08/12/2026 (títulos zerados com 100% de desconto).
import { describe, expect, it } from 'vitest'
import {
  observacaoCompensacao, planoCompensacao, saldo, situacaoDoCaso, sugerirOriginais, zeradoComDesconto, type Titulo,
} from '../devolucoes'

const t = (o: Partial<Titulo>): Titulo => ({
  conta: 'NOVA', lado: 'receber', codigo: 1, origem: 'VENR', status: 'A VENCER', valor: 0, pago: 0,
  emissao: '2025-07-01', vencimento: null, nf: null, parcela: null, categoria: null, pessoaCodigo: 10, pessoaNome: 'X', ...o,
})

describe('saldo', () => {
  it('quitado ou cancelado = 0; parcial = o que falta', () => {
    expect(saldo(t({ valor: 100, pago: 0, status: 'PAGO' }))).toBe(0)
    expect(saldo(t({ valor: 100, pago: 0, status: 'CANCELADO' }))).toBe(0)
    expect(saldo(t({ valor: 100, pago: 30.1, status: 'PAGTO PARCIAL' }))).toBe(69.9)
  })
})

describe('planoCompensacao', () => {
  it('Olinto: devolução de venda 264 mil × venda 264 mil, sem sobra', () => {
    const dev = t({ lado: 'pagar', origem: 'DEVP', codigo: 2363177079, valor: 264000, nf: '00005758' })
    const venda = t({ codigo: 2355359174, valor: 264000, nf: '00005671' })
    const p = planoCompensacao(dev, [venda])
    expect(p.ok).toBe(true)
    expect(p.valor).toBe(264000)
    expect(p.devolucao).toEqual({ codigo: 2363177079, lado: 'pagar', valor: 264000, quita: true })
    expect(p.originais).toEqual([{ codigo: 2355359174, lado: 'receber', valor: 264000, quita: true }])
    expect(p.sobraDevolucao).toBe(0)
    expect(p.sobraOriginal).toBe(0)
  })

  it('GEO AGRI: devolução de compra 69.373 × 5 parcelas 13.916,69 — a última fica parcial', () => {
    const dev = t({ lado: 'receber', origem: 'DEVR', codigo: 2408441954, valor: 69373 })
    const parcelas = [1, 2, 3, 4, 5].map((i) => t({ lado: 'pagar', origem: 'COMP', codigo: 2408440050 + i, valor: 13916.69 }))
    const p = planoCompensacao(dev, parcelas)
    expect(p.ok).toBe(true)
    expect(p.valor).toBe(69373)
    expect(p.originais.slice(0, 4).every((l) => l.quita && l.valor === 13916.69)).toBe(true)
    expect(p.originais[4]).toMatchObject({ valor: 13706.24, quita: false })
    expect(p.sobraOriginal).toBe(210.45)
    expect(p.sobraDevolucao).toBe(0)
  })

  it('Eduardo Belei: devolução 4.895 × venda 1.630 — sobra 3.265 para decidir', () => {
    const dev = t({ conta: 'CASTRO', lado: 'pagar', origem: 'DEVP', valor: 4895 })
    const venda = t({ conta: 'CASTRO', codigo: 5933213524, valor: 1630 })
    const p = planoCompensacao(dev, [venda])
    expect(p.valor).toBe(1630)
    expect(p.devolucao).toMatchObject({ valor: 1630, quita: false })
    expect(p.sobraDevolucao).toBe(3265)
  })

  it('recusa o que não faz sentido', () => {
    const dev = t({ lado: 'pagar', origem: 'DEVP', valor: 100 })
    expect(planoCompensacao(t({}), [t({})]).erro).toMatch(/não é de devolução/)
    expect(planoCompensacao(dev, []).erro).toMatch(/Escolha/)
    expect(planoCompensacao(dev, [t({ conta: 'CASTRO', valor: 100 })]).erro).toMatch(/outra empresa/)
    expect(planoCompensacao(dev, [t({ lado: 'pagar', valor: 100 })]).erro).toMatch(/mesmo lado/)
    expect(planoCompensacao(dev, [t({ valor: 100, status: 'RECEBIDO' })]).erro).toMatch(/sem saldo|não tem saldo/)
    expect(planoCompensacao(dev, [t({ codigo: 5, valor: 100 }), t({ codigo: 5, valor: 100 })]).erro).toMatch(/duas vezes/)
    expect(planoCompensacao(dev, [t({ codigo: 5, valor: 100 }), t({ codigo: 6, valor: 50 })]).erro).toMatch(/não é necessário/)
    expect(planoCompensacao(t({ lado: 'pagar', origem: 'DEVP', valor: 100, status: 'PAGO' }), [t({ valor: 100 })]).erro).toMatch(/sem saldo|não tem saldo/)
  })
})

describe('sugerirOriginais', () => {
  it('mesmo cliente, lado oposto, com saldo; valor igual primeiro', () => {
    const dev = t({ lado: 'pagar', origem: 'DEVP', valor: 765000, emissao: '2025-12-18' })
    const lista = [
      t({ codigo: 1, valor: 1690, emissao: '2025-12-17' }),
      t({ codigo: 2, valor: 765000, emissao: '2025-10-01' }),
      t({ codigo: 3, valor: 765000, pessoaCodigo: 99 }),
      t({ codigo: 4, valor: 765000, status: 'RECEBIDO' }),
      t({ codigo: 5, valor: 765000, lado: 'pagar', origem: 'COMP' }),
    ]
    expect(sugerirOriginais(dev, lista).map((x) => x.codigo)).toEqual([2, 1])
  })
})

describe('outros', () => {
  it('zerado com desconto = ≥ 99%', () => {
    expect(zeradoComDesconto(4048.75, 4048.7)).toBe(true)
    expect(zeradoComDesconto(1030, 16.19)).toBe(false)
    expect(zeradoComDesconto(0, 0)).toBe(false)
  })
  it('observação curta, sem zeros na NF', () => {
    const obs = observacaoCompensacao(t({ nf: '00005758' }), [t({ nf: '00005671' }), t({ codigo: 77, nf: null })])
    expect(obs).toBe('Compensação devolução NF 5758 x NF 5671, título 77 (portal)')
    expect(observacaoCompensacao(t({ nf: '5758' }), [t({ nf: '5671' })], 12)).toBe('Compensação devolução NF 5758 x NF 5671 (portal, caso #12)')
  })
  it('situação', () => {
    expect(situacaoDoCaso(100, null)).toBe('aberto')
    expect(situacaoDoCaso(100, 'credito')).toBe('credito')
    expect(situacaoDoCaso(0, 'credito')).toBe('compensado')
    expect(situacaoDoCaso(0, null)).toBe('fora')
    expect(situacaoDoCaso(0, 'dinheiro')).toBe('dinheiro')
  })
})
