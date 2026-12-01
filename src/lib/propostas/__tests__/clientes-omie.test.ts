import { describe, expect, it } from 'vitest'
import { cadastroTemNumero, clientesDoCadastro, enderecoComNumero } from '../clientes-omie'

describe('enderecoComNumero', () => {
  it('junta rua e número como a Clientes_Omie guardava', () => {
    expect(enderecoComNumero('RUA JOSE DE ANDRADE', '150')).toBe('RUA JOSE DE ANDRADE, 150')
    expect(enderecoComNumero('ESTRADA MUNICIPAL - KM 07', '')).toBe('ESTRADA MUNICIPAL - KM 07')
    expect(enderecoComNumero('', '150')).toBe('')
  })
})

describe('cadastroTemNumero', () => {
  it('só troca de tabela quando a coluna existe e está preenchida na maioria', () => {
    expect(cadastroTemNumero([{ cod_cli: 1, endereco: 'RUA A' }])).toBe(false)
    expect(cadastroTemNumero([{ cod_cli: 1, endereco_numero: null }, { cod_cli: 2, endereco_numero: null }])).toBe(false)
    expect(cadastroTemNumero([{ cod_cli: 1, endereco_numero: '10' }, { cod_cli: 2, endereco_numero: null }])).toBe(true)
  })
})

describe('clientesDoCadastro', () => {
  it('formato da Clientes_Omie, NOVA vence a CASTRO no mesmo documento, inativo sai', () => {
    const r = clientesDoCadastro([
      { cod_cli: 9, empresa: 'Castro Pecas', razao_social: 'ACIP', cnpj_cpf: '46.161.956/0001-76', endereco: '13 DE MAIO', endereco_numero: '0500' },
      { cod_cli: 2, empresa: 'Nova Tratores', razao_social: 'ACIP', cnpj_cpf: '46.161.956/0001-76', endereco: '13 DE MAIO', endereco_numero: '0500', inscricao_municipal: '4890', cidade: 'PIRAJU (SP)', bairro: 'CENTRO' },
      { cod_cli: 3, empresa: 'Nova Tratores', razao_social: 'VELHO', cnpj_cpf: '1', inativo: 'S' },
    ])
    expect(r).toEqual([{ id: 2, nome: 'ACIP', 'cpf/cnpj': '46.161.956/0001-76', 'inscricao_estadual/municipal': '4890', endereco: '13 DE MAIO, 0500', cidade: 'PIRAJU (SP)', bairro: 'CENTRO' }])
  })
})
