import { describe, expect, it } from 'vitest'
import { atrasoReconexao, pedeReconexao } from '../reconexao'

describe('atrasoReconexao', () => {
  it('dobra a partir de 3 s até o teto de 60 s', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 50].map(atrasoReconexao)).toEqual([
      3000, 6000, 12000, 24000, 48000, 60000, 60000, 60000,
    ])
  })
  it('trata número negativo ou quebrado como a primeira tentativa', () => {
    expect(atrasoReconexao(-2)).toBe(3000)
    expect(atrasoReconexao(1.7)).toBe(6000)
  })
})

describe('pedeReconexao', () => {
  it('só erro, tempo esgotado e fechado pedem nova tentativa', () => {
    expect(pedeReconexao('CHANNEL_ERROR')).toBe(true)
    expect(pedeReconexao('TIMED_OUT')).toBe(true)
    expect(pedeReconexao('CLOSED')).toBe(true)
    expect(pedeReconexao('SUBSCRIBED')).toBe(false)
  })
})
