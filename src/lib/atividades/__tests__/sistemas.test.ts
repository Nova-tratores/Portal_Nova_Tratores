import { describe, expect, it } from 'vitest'
import { chaveDoSistema, grafiasDoSistema, gruposDoFiltro, infoDoSistema } from '../sistemas'

describe('sistemas do audit_log', () => {
  it('junta as grafias do mesmo módulo', () => {
    expect(chaveDoSistema('Proposta Comercial')).toBe('proposta-comercial')
    expect(chaveDoSistema('propostas')).toBe('proposta-comercial')
    expect(chaveDoSistema('proposta-comercial')).toBe('proposta-comercial')
    expect(chaveDoSistema('requisicoes')).toBe('app-requisicoes')
    expect(chaveDoSistema('revisoes')).toBe('controle-revisao')
    expect(chaveDoSistema('tickets')).toBe('tarefas')
  })

  it('o filtro procura todas as grafias', () => {
    expect(grafiasDoSistema('proposta-comercial').sort()).toEqual(['Proposta Comercial', 'proposta-comercial', 'propostas'].sort())
    expect(grafiasDoSistema('pops')).toEqual(['pops'])
  })

  it('nome do dashboard e nome próprio para quem não tem card', () => {
    expect(infoDoSistema('consulta-estoque').nome).toBe('Visual Estoque')
    expect(infoDoSistema('pops').nome).toBe('Procedimentos (POP)')
    expect(infoDoSistema('caracteristicas').nome).toBe('Características (Ajustes)')
    expect(infoDoSistema('xyz-desconhecido').nome).toBe('xyz-desconhecido')
  })

  it('o filtro lista cada sistema uma vez', () => {
    const chaves = gruposDoFiltro().flatMap((g) => g.opcoes.map((o) => o.chave))
    expect(new Set(chaves).size).toBe(chaves.length)
    expect(chaves).toContain('marketing')
    expect(chaves).toContain('conhecimento')
    expect(chaves).not.toContain('propostas')
  })
})
