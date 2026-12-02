import { describe, it, expect } from 'vitest'
import {
  podeVerGravacao, visibilidadeGravacao, agruparGravacoes, normalizarCortes, corteNoTempo,
  duracaoEditada, paraEditado, paraOriginal, cortesDaGravacao,
} from '../gravacoes-regras'

describe('quem vê a gravação', () => {
  it('padrão é só escolhidos; participante comum não vê', () => {
    expect(visibilidadeGravacao({})).toBe('escolhidos')
    expect(visibilidadeGravacao({ gravacao_visibilidade: 'participantes' })).toBe('escolhidos')
    expect(podeVerGravacao('escolhidos', { escolhido: false, secretario: false, dev: false })).toBe(false)
    expect(podeVerGravacao('escolhidos', { escolhido: true, secretario: false, dev: false })).toBe(true)
    expect(podeVerGravacao('escolhidos', { escolhido: false, secretario: true, dev: false })).toBe(true)
    expect(podeVerGravacao('todos', { escolhido: false, secretario: false, dev: false })).toBe(true)
  })
})

describe('agruparGravacoes', () => {
  it('parte 1 abre uma gravação nova', () => {
    const p = (inicio: string, parte: number) => ({ inicio, parte })
    const g = agruparGravacoes([p('2026-12-02T10:05', 2), p('2026-12-02T10:00', 1), p('2026-12-02T11:00', 1)])
    expect(g.map((x) => x.map((y) => y.parte))).toEqual([[1, 2], [1]])
  })
})

describe('cortes', () => {
  it('normaliza: ordena, junta sobrepostos, tira < 1 s e limita ao total', () => {
    expect(normalizarCortes([{ ini: 50, fim: 60 }, { ini: 10, fim: 20 }, { ini: 15, fim: 30 }, { ini: 70, fim: 70.5 }, { ini: 90, fim: 200 }], 100))
      .toEqual([{ ini: 10, fim: 30 }, { ini: 50, fim: 60 }, { ini: 90, fim: 100 }])
    expect(normalizarCortes('lixo')).toEqual([])
    expect(normalizarCortes([{ ini: 20, fim: 10 }])).toEqual([{ ini: 10, fim: 20 }])
  })
  const c = [{ ini: 10, fim: 20 }, { ini: 50, fim: 60 }]
  it('acha o corte no tempo', () => {
    expect(corteNoTempo(15, c)).toEqual({ ini: 10, fim: 20 })
    expect(corteNoTempo(20, c)).toBeNull()
  })
  it('duração e conversão de tempo original ↔ editado', () => {
    expect(duracaoEditada(100, c)).toBe(80)
    expect(paraEditado(5, c)).toBe(5)
    expect(paraEditado(15, c)).toBe(10)
    expect(paraEditado(30, c)).toBe(20)
    expect(paraEditado(70, c)).toBe(50)
    expect(paraOriginal(5, c)).toBe(5)
    expect(paraOriginal(10, c)).toBe(20)
    expect(paraOriginal(20, c)).toBe(30)
    expect(paraOriginal(50, c)).toBe(70)
    for (const t of [0, 9, 25, 45, 61, 99]) expect(paraOriginal(paraEditado(t, c), c)).toBe(t)
  })
  it('lê do payload só as gravações com corte', () => {
    expect(cortesDaGravacao({ gravacao_cortes: { a: [{ ini: 1, fim: 5 }], b: [] } })).toEqual({ a: [{ ini: 1, fim: 5 }] })
    expect(cortesDaGravacao(null)).toEqual({})
  })
})
