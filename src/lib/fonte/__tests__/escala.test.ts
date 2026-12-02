import { describe, expect, it } from 'vitest'
import { acaoDoAtalho, aumentar, diminuir, fatorDoNivel, normalizarNivel, pxEscalado, rotuloDoNivel } from '../escala'

const tecla = (code: string, extra: Partial<{ altKey: boolean; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}) =>
  ({ altKey: true, shiftKey: true, ctrlKey: false, metaKey: false, code, ...extra })

describe('escala de fonte', () => {
  it('normaliza o que vem do localStorage e do banco', () => {
    expect(normalizarNivel(3)).toBe(3)
    expect(normalizarNivel('5')).toBe(5)
    expect(normalizarNivel(' 1 ')).toBe(1)
    for (const ruim of [0, 6, 2.5, '', 'abc', null, undefined, '3px', NaN]) expect(normalizarNivel(ruim)).toBe(2)
  })

  it('fator e rótulo de cada nível', () => {
    expect(fatorDoNivel(1)).toBe(0.875)
    expect(fatorDoNivel(2)).toBe(1)
    expect(fatorDoNivel(5)).toBe(1.375)
    expect(rotuloDoNivel(3)).toBe('Grande')
  })

  it('aumentar e diminuir param nos limites', () => {
    expect(aumentar(4)).toBe(5)
    expect(aumentar(5)).toBe(5)
    expect(diminuir(2)).toBe(1)
    expect(diminuir(1)).toBe(1)
  })

  it('px para gráficos', () => {
    expect(pxEscalado(11, 1)).toBe(11)
    expect(pxEscalado(11, 1.375)).toBe(15)
    expect(pxEscalado(12, 0.875)).toBe(11)
  })

  it('atalho Alt+Shift pela posição da tecla', () => {
    expect(acaoDoAtalho(tecla('Equal'))).toBe('aumentar')
    expect(acaoDoAtalho(tecla('NumpadAdd'))).toBe('aumentar')
    expect(acaoDoAtalho(tecla('Minus'))).toBe('diminuir')
    expect(acaoDoAtalho(tecla('Digit0'))).toBe('padrao')
    expect(acaoDoAtalho(tecla('Equal', { altKey: false }))).toBeNull()
    expect(acaoDoAtalho(tecla('Equal', { ctrlKey: true }))).toBeNull()
    expect(acaoDoAtalho(tecla('KeyA'))).toBeNull()
  })
})
