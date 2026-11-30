import { describe, expect, it } from 'vitest'
import { FRENTES, ehFim, frentesComOutros, limparAchados, proximaFrente, resumirFases, textoFases } from './frentes'

describe('ronda das etapas', () => {
  it('anda em ordem e dá a volta', () => {
    expect(proximaFrente(FRENTES, null).id).toBe('chegada')
    expect(proximaFrente(FRENTES, 'chegada').id).toBe('venda')
    expect(proximaFrente(FRENTES, FRENTES[FRENTES.length - 1].id).id).toBe('chegada')
    expect(proximaFrente(FRENTES, 'nao-existe').id).toBe('chegada')
  })
  it('OPA e POP estão na ronda', () => {
    const equipe = FRENTES.find((f) => f.id === 'equipe')!
    expect(equipe.modulos).toEqual(expect.arrayContaining(['opa', 'pops', 'tickets']))
  })
  it('módulo que nenhuma etapa cobre entra em "Outros módulos"', () => {
    const f = frentesComOutros(['pos', 'ppv', 'modulo-novo', 'layout.tsx', '(servicos)', 'teste-x'])
    const outros = f.find((x) => x.id === 'outros')!
    expect(outros.modulos).toEqual(['modulo-novo'])
    expect(frentesComOutros(['pos', 'ppv'])).toBe(FRENTES)
  })
})

describe('fases paradas', () => {
  const agora = new Date('2026-11-30T12:00:00Z').getTime()
  it('ignora fases de fim e conta paradas há mais de 15 dias', () => {
    const r = resumirFases([
      { fase: 'Orçamento', data: '2026-11-01T00:00:00Z' },
      { fase: 'Orçamento', data: '2026-11-29T00:00:00Z' },
      { fase: 'Concluída', data: '2026-01-01' },
      { fase: 'Cancelada', data: '2026-01-01' },
      { fase: 'gerar_boleto', data: null },
    ], agora)
    expect(r.map((x) => x.fase)).toEqual(['Orçamento', 'gerar_boleto'])
    expect(r[0]).toMatchObject({ total: 2, parados15: 1, maisAntigoDias: 29 })
    expect(r[1]).toMatchObject({ total: 1, parados15: 0, maisAntigoDias: null })
    expect(textoFases('OS', r)).toContain('"Orçamento": 2 (1 há mais de 15 dias)')
  })
  it('fim reconhece os nomes reais do banco', () => {
    for (const f of ['Concluída', 'Cancelado', 'Fechado', 'resolvido', 'faturado', 'pago', 'financeiro', 'lixeira', 'aprovada', 'rejeitada']) expect(ehFim(f)).toBe(true)
    for (const f of ['Orçamento', 'Aguardando', 'gerar_boleto', 'vencido', 'em_analise', 'aberto', 'Enviado Omie']) expect(ehFim(f)).toBe(false)
  })
})

describe('limparAchados', () => {
  it('conserta valores fora da lista, corta excesso e descarta sem título', () => {
    const r = limparAchados({ achados: [
      { tipo: 'xx', gravidade: 'altíssima', titulo: 'OS pula fase sem validar', repete_de: '#12' },
      { titulo: '' },
      ...Array.from({ length: 12 }, (_, i) => ({ tipo: 'bug', gravidade: 'baixa', titulo: `achado ${i}` })),
    ] })
    expect(r).toHaveLength(8)
    expect(r[0]).toMatchObject({ tipo: 'ideia', gravidade: 'media', esforco: 'medio', repete_de: '12' })
    expect(limparAchados('lixo')).toEqual([])
  })
})
