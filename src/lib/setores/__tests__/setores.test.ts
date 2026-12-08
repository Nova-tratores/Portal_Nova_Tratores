import { describe, it, expect } from 'vitest'
import { normalizarSetor, SETORES_PADRAO, ehNivel, rotuloNivel } from '../setores'

describe('normalizarSetor', () => {
  it('junta as grafias do Pós Vendas', () => {
    for (const v of ['Pós Vendas', 'Pós-Vendas', 'PÓS-VENDAS', 'pos vendas', 'Pós Venda']) {
      expect(normalizarSetor(v)).toBe('Pós Vendas')
    }
  })
  it('Comercial Peças do RH vira Peças', () => {
    expect(normalizarSetor('Comercial Peças')).toBe('Peças')
    expect(normalizarSetor('PECAS')).toBe('Peças')
  })
  it('T.I. e Diretoria', () => {
    expect(normalizarSetor('TI')).toBe('T.I.')
    expect(normalizarSetor('t.i.')).toBe('T.I.')
    expect(normalizarSetor('diretoria')).toBe('Diretoria')
  })
  it('fora da lista ou vazio = null', () => {
    expect(normalizarSetor('Almoxarifado')).toBeNull()
    expect(normalizarSetor('')).toBeNull()
    expect(normalizarSetor(null)).toBeNull()
  })
  it('respeita uma lista menor vinda do banco', () => {
    expect(normalizarSetor('Comercial Peças', ['Comercial'])).toBeNull()
  })
  it('lista padrão tem os 8 setores', () => {
    expect(SETORES_PADRAO).toHaveLength(8)
  })
})

describe('níveis', () => {
  it('reconhece e rotula', () => {
    expect(ehNivel('gerente')).toBe(true)
    expect(ehNivel('chefe')).toBe(false)
    expect(rotuloNivel('lider')).toBe('Líder')
    expect(rotuloNivel(null)).toBeNull()
  })
})
