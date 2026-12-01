import { describe, expect, it } from 'vitest'
import { chaveNome, completarCategoria, numeroNaConta, rotuloCategoriaOmie } from '../categoria-omie'

describe('numeroNaConta', () => {
  it('NF-e com 8 dígitos, NFS-e sem zeros', () => {
    expect(numeroNaConta('saida_produto', '3832')).toBe('00003832')
    expect(numeroNaConta('saida_produto', '00003832')).toBe('00003832')
    expect(numeroNaConta('saida_servico', '0124')).toBe('124')
  })
  it('entrada e sem número = null', () => {
    expect(numeroNaConta('entrada', '15568')).toBeNull()
    expect(numeroNaConta('saida_produto', null)).toBeNull()
  })
})

describe('completarCategoria / rotulo', () => {
  const nomes = new Map([['2.01.97', 'Compras de Peças para Revenda']])
  const codigos = new Map([[chaveNome('Compras de Peças para Revenda'), '2.01.97']])
  it('acha o nome pelo código e o código pelo nome (sem acento/caixa)', () => {
    expect(completarCategoria({ codigo: '2.01.97', nome: null }, nomes, codigos)).toEqual({ codigo: '2.01.97', nome: 'Compras de Peças para Revenda' })
    expect(completarCategoria({ codigo: null, nome: 'COMPRAS DE PECAS PARA REVENDA' }, nomes, codigos).codigo).toBe('2.01.97')
  })
  it('rótulo com o que tiver', () => {
    expect(rotuloCategoriaOmie({ codigo: '2.01.97', nome: 'Compras' })).toBe('2.01.97 · Compras')
    expect(rotuloCategoriaOmie({ codigo: null, nome: 'Compras' })).toBe('Compras')
    expect(rotuloCategoriaOmie({ codigo: '1.01.02', nome: null })).toBe('1.01.02')
    expect(rotuloCategoriaOmie(null)).toBe('')
  })
})
