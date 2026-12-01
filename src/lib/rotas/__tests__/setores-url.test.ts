import { describe, it, expect } from 'vitest'
import { MAPA_SETORES, rotaInternaSetores, rotaNovaSetores, redirectsSetores } from '../setores-url'

describe('endereços por setor', () => {
  it('endereço novo → pasta antiga (com sub-página)', () => {
    expect(rotaInternaSetores('/pecas/ppv')).toBe('/ppv')
    expect(rotaInternaSetores('/pecas/ppv/catalogo')).toBe('/ppv/catalogo')
    expect(rotaInternaSetores('/comercial/patio')).toBe('/visual-estoque/patio')
    expect(rotaInternaSetores('/pecas/visual-estoque/margens')).toBe('/visual-estoque/margens')
    expect(rotaInternaSetores('/pecas/sem-estoque/relacao')).toBe('/opa/pecas/relacao')
    expect(rotaInternaSetores('/dia-a-dia/opa')).toBe('/opa')
    expect(rotaInternaSetores('/administrativo/curriculos')).toBe('/admin/curriculos')
    expect(rotaInternaSetores('/ajuda/configuracoes/permissoes')).toBe('/admin/permissoes')
    expect(rotaInternaSetores('/pecas/orcamentos')).toBe('/orcamentos')
  })
  it('endereço fora do mapa volta igual', () => {
    expect(rotaInternaSetores('/central/agenda')).toBe('/central/agenda')
    expect(rotaInternaSetores('/financeiro/notas')).toBe('/financeiro/notas')
    expect(rotaInternaSetores('/pos-vendas-x')).toBe('/pos-vendas-x')
  })
  it('link antigo → novo, levando a query', () => {
    expect(rotaNovaSetores('/propostas?aba=pedidos')).toBe('/comercial/propostas?aba=pedidos')
    expect(rotaNovaSetores('/ppv?tab=etiquetas')).toBe('/pecas/ppv?tab=etiquetas')
    expect(rotaNovaSetores('/opa/patrimonio')).toBe('/administrativo/patrimonio')
    expect(rotaNovaSetores('/opa')).toBe('/dia-a-dia/opa')
    expect(rotaNovaSetores('/pos')).toBe('/pos-vendas/os')
    expect(rotaNovaSetores('/posicao')).toBe('/posicao') // não é /pos
    expect(rotaNovaSetores('/orcamentos')).toBe('/pos-vendas/orcamentos') // o oficial; /pecas/orcamentos é só rewrite
    expect(rotaNovaSetores('https://back.novatratores.com')).toBe('https://back.novatratores.com')
  })
  it('ida e volta: rotaInterna(rotaNova(x)) === x', () => {
    for (const [, antigo, soRewrite] of MAPA_SETORES) {
      if (soRewrite) continue
      expect(rotaInternaSetores(rotaNovaSetores(antigo))).toBe(antigo)
      expect(rotaInternaSetores(rotaNovaSetores(antigo + '/x'))).toBe(antigo + '/x')
    }
  })
  it('nenhum endereço novo é apanhado por um redirect (senão vira loop)', () => {
    const fontes = redirectsSetores().map((r) => r.source.replace('/:resto*', ''))
    for (const [novo] of MAPA_SETORES) {
      for (const f of fontes) expect(novo === f || novo.startsWith(f + '/')).toBe(false)
    }
  })
  it('o específico vem antes do geral (senão /opa/pecas viraria /dia-a-dia/opa/pecas)', () => {
    MAPA_SETORES.forEach(([, antigo], i) => {
      const geralAntes = MAPA_SETORES.slice(0, i).find(([, a]) => antigo.startsWith(a + '/'))
      expect(geralAntes).toBeUndefined()
    })
  })
})
