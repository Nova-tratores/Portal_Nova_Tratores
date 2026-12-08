import { describe, expect, it } from 'vitest'
import { paraPessoaPonto, inicioJornada, soDigitosCpf, empresaDoPonto, foraDesde, saiuDaEmpresa, loginPeloNome, type FuncionarioParaPonto } from '../pessoas'

const base: FuncionarioParaPonto = {
  id: 'f1', nome: ' Fulano ', cpf: '123.456.789-09', empresa: 'NOVA', departamento: 'PÓS-VENDAS',
  portal_user_id: null, status: 'Ativo', data_admissao: '2025-03-10', data_demissao: null,
}

describe('ponto: funcionário do RH → espelho', () => {
  it('limpa CPF, nome, status e normaliza o setor para a lista única', () => {
    const p = paraPessoaPonto(base)!
    expect(p.cpf).toBe('12345678909')
    expect(p.nome).toBe('Fulano')
    expect(p.status).toBe('ativo')
    expect(p.setor).toBe('Pós Vendas')
  })

  it('LEONARDO é empresa do contrato e bate o ponto na CASTRO', () => {
    const p = paraPessoaPonto({ ...base, empresa: 'leonardo' })!
    expect(p.empresa_contrato).toBe('LEONARDO')
    expect(p.empresa_ponto).toBe('CASTRO')
    expect(empresaDoPonto('NOVA')).toBe('NOVA')
    expect(empresaDoPonto('CASTRO')).toBe('CASTRO')
  })

  it('empresa desconhecida fica fora; setor fora da lista vira null', () => {
    expect(paraPessoaPonto({ ...base, empresa: 'OUTRA' })).toBeNull()
    expect(paraPessoaPonto({ ...base, empresa: null })).toBeNull()
    expect(paraPessoaPonto({ ...base, departamento: 'Almoxarifado' })!.setor).toBeNull()
    expect(paraPessoaPonto({ ...base, departamento: 'Comercial Peças' })!.setor).toBe('Peças')
  })

  it('CPF incompleto não serve para casar a batida', () => {
    expect(soDigitosCpf('123')).toBeNull()
    expect(soDigitosCpf(null)).toBeNull()
  })

  it('jornada começa em 01/12/2026 ou na admissão, o que for depois; quem saiu antes fica sem', () => {
    expect(inicioJornada({ admissao: '2025-03-10', demissao: null })).toBe('2026-12-01')
    expect(inicioJornada({ admissao: '2026-12-15', demissao: null })).toBe('2026-12-15')
    expect(inicioJornada({ admissao: null, demissao: null })).toBe('2026-12-01')
    expect(inicioJornada({ admissao: '2024-01-01', demissao: '2026-11-20' })).toBeNull()
  })

  it('demitido ou inativo SEM data de saída também fica fora (José, 08/12)', () => {
    expect(inicioJornada({ admissao: '2025-07-01', demissao: null, status: 'demitido' })).toBeNull()
    expect(inicioJornada({ admissao: '2025-07-01', demissao: null, status: 'inativo' })).toBeNull()
    expect(foraDesde({ status: 'demitido', demissao: null })).toBe('2026-12-01')
    expect(foraDesde({ status: 'ativo', demissao: '2026-12-15' })).toBe('2026-12-16')
    expect(foraDesde({ status: 'demitido', demissao: '2026-05-26' })).toBe('2026-12-01')
    expect(foraDesde({ status: 'ativo', demissao: null })).toBeNull()
    expect(inicioJornada({ admissao: '2025-07-01', demissao: '2026-12-15', status: 'ativo' })).toBe('2026-12-01')
    expect(saiuDaEmpresa({ status: 'inativo', demissao: null })).toBe(true)
    expect(saiuDaEmpresa({ status: 'ativo', demissao: null })).toBe(false)
  })

  it('login do portal pelo nome: só com um candidato certo', () => {
    const us = [
      { id: 'u1', nome: 'Danilo Correa' }, { id: 'u2', nome: 'Danilo de Souza' }, { id: 'u3', nome: 'Juliana Bomfim' },
      { id: 'u4', nome: 'Lucas' }, { id: 'u5', nome: 'Valdir de Oliveira' },
    ]
    expect(loginPeloNome('DANILO CORREA DE MEDEIROS', us)).toBe('u1')
    expect(loginPeloNome('JULIANA FERREIRA BOMFIM', us)).toBe('u3')
    expect(loginPeloNome('VALDIR DE OLIVEIRA', us)).toBe('u5')
    expect(loginPeloNome('LUCAS SILVA', us)).toBeNull()                          // 1 palavra só: arriscado
    expect(loginPeloNome('JOSE ANTONIO DE OLIVEIRA', us)).toBeNull()
    expect(loginPeloNome('DANILO CORREA SOUZA', us)).toBeNull()                  // dois candidatos
  })
})
