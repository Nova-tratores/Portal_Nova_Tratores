import { describe, expect, it } from 'vitest'
import { planejar, revezar, somarDiasUteis, situacaoDe, ordemInicial, resumir, textoPrazo, type DemandaBase } from '../demandas'

const base = (x: Partial<DemandaBase>): DemandaBase => ({
  id: 'd', escritor_id: 'u1', ordem: 1, situacao: 'na_fila', pop_id: null, iniciada_em: null, prazo: null,
  entregue_em: null, atraso_avisado_em: null, cancelada_em: null, ...x,
})
const agora = new Date('2026-12-10T13:00:00Z') // quarta 10h em SP

describe('somarDiasUteis', () => {
  it('quarta → quinta, mesma hora', () => {
    expect(somarDiasUteis(agora).toISOString()).toBe('2026-12-11T13:00:00.000Z')
  })
  it('sexta → segunda', () => {
    expect(somarDiasUteis(new Date('2026-12-11T13:00:00Z')).toISOString()).toBe('2026-12-14T13:00:00.000Z')
  })
  it('pula feriado', () => {
    expect(somarDiasUteis(new Date('2026-12-24T13:00:00Z'), 1, new Set(['2026-12-25'])).toISOString()).toBe('2026-12-28T13:00:00.000Z')
  })
})

describe('situacaoDe', () => {
  it('pela última versão', () => {
    expect(situacaoDe({ cancelada_em: null, iniciada_em: null }, null)).toBe('na_fila')
    expect(situacaoDe({ cancelada_em: null, iniciada_em: 'x' }, 'rascunho')).toBe('escrevendo')
    expect(situacaoDe({ cancelada_em: null, iniciada_em: 'x' }, 'em_revisao')).toBe('em_revisao')
    expect(situacaoDe({ cancelada_em: null, iniciada_em: null }, 'publicado')).toBe('publicada')
    expect(situacaoDe({ cancelada_em: 'x', iniciada_em: 'x' }, 'publicado')).toBe('cancelada')
  })
})

describe('planejar (fila por pessoa)', () => {
  it('começa só a primeira de cada pessoa', () => {
    const p = planejar([
      base({ id: 'a', ordem: 2 }), base({ id: 'b', ordem: 1 }), base({ id: 'c', escritor_id: 'u2', ordem: 5 }),
    ], {}, agora)
    expect(p.iniciar.sort()).toEqual(['b', 'c'])
  })
  it('não começa enquanto a atual não foi feita', () => {
    const p = planejar([
      base({ id: 'a', situacao: 'escrevendo', iniciada_em: 'x', pop_id: 'p1' }), base({ id: 'b', ordem: 2 }),
    ], { p1: 'rascunho' }, agora)
    expect(p.iniciar).toEqual([])
  })
  it('enviou para revisão → entregue e começa a próxima', () => {
    const p = planejar([
      base({ id: 'a', situacao: 'escrevendo', iniciada_em: 'x', pop_id: 'p1' }), base({ id: 'b', ordem: 2 }),
    ], { p1: 'em_revisao' }, agora)
    expect(p.entregues).toEqual(['a'])
    expect(p.iniciar).toEqual(['b'])
    expect(p.mudou).toEqual({ a: 'em_revisao', b: 'escrevendo' })
  })
  it('devolvida volta a escrever e segura a fila', () => {
    const p = planejar([
      base({ id: 'a', situacao: 'em_revisao', iniciada_em: 'x', entregue_em: 'y', pop_id: 'p1' }), base({ id: 'b', ordem: 2 }),
    ], { p1: 'rascunho' }, agora)
    expect(p.devolvidas).toEqual(['a'])
    expect(p.iniciar).toEqual([])
  })
  it('publicada direto (sem passar por revisão visível) conta como entregue', () => {
    const p = planejar([base({ id: 'a', situacao: 'escrevendo', iniciada_em: 'x', pop_id: 'p1' })], { p1: 'publicado' }, agora)
    expect(p.entregues).toEqual(['a'])
    expect(p.publicadas).toEqual(['a'])
  })
  it('atraso avisado uma vez', () => {
    const d = base({ id: 'a', situacao: 'escrevendo', iniciada_em: 'x', pop_id: 'p1', prazo: '2026-12-09T13:00:00Z' })
    expect(planejar([d], { p1: 'rascunho' }, agora).atrasadas).toEqual(['a'])
    expect(planejar([{ ...d, atraso_avisado_em: 'z' }], { p1: 'rascunho' }, agora).atrasadas).toEqual([])
  })
  it('cancelada não ocupa a fila', () => {
    const p = planejar([
      base({ id: 'a', situacao: 'escrevendo', iniciada_em: 'x', cancelada_em: 'z' }), base({ id: 'b', ordem: 2 }),
    ], {}, agora)
    expect(p.iniciar).toEqual(['b'])
  })
})

describe('apoio', () => {
  it('ordem por prioridade', () => {
    expect(ordemInicial('A', 8)).toBeLessThan(ordemInicial('B', 1))
  })
  it('reveza entre donos', () => {
    expect(revezar([1, 2, 3], ['x', 'y']).map((r) => r.escritor)).toEqual(['x', 'y', 'x'])
    expect(revezar([1], [])).toEqual([])
  })
  it('resumo e prazo', () => {
    const r = resumir([{ situacao: 'publicada', prazo: null }, { situacao: 'escrevendo', prazo: '2026-12-09T00:00:00Z' }, { situacao: 'cancelada', prazo: null }], agora)
    expect(r).toMatchObject({ total: 2, publicadas: 1, atrasadas: 1 })
    expect(textoPrazo('2026-12-11T13:00:00Z', agora)).toEqual({ texto: 'faltam 1 dia(s)', atrasada: false })
  })
})
