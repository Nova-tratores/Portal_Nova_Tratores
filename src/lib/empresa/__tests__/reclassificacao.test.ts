import { describe, it, expect } from 'vitest'
import { aplicarReclassificacao, dataIso, type RegraReclass } from '../reclassificacao'

const regra = (x: Partial<RegraReclass>): RegraReclass => ({
  data_emissao: '2023-03-31', valor: 1324.36, parcela: '001/001', numero_doc_fiscal: '31122022',
  categoria_original_nomes: ['DARF'], categoria_nova_nome: 'IRPJ',
  dre_tipo: '1. Lucro Bruto', dre_grupo: '01. Receita Líquida Operacional', dre_conta: '02. Impostos', ...x,
})
const mov = (x: Record<string, unknown> = {}) => ({
  valor: -1324.36, categoria: 'DARF', dataMovimento: '31/03/2023', parcela: '001/001', numeroDocFiscal: '031122022',
  dreTipo: '2. Despesas', dreGrupo: '11. Fixas', dreConta: '02. Despesas Administrativas', ...x,
})

describe('reclassificação gerencial (03/12/2026)', () => {
  it('troca categoria e linha do DRE quando data, valor, parcela, nota e categoria antiga batem', () => {
    const { movs, aplicadas } = aplicarReclassificacao([mov()], [regra({})])
    expect(aplicadas).toBe(1)
    expect(movs[0]).toMatchObject({ categoria: 'IRPJ', dreConta: '02. Impostos', dreGrupo: '01. Receita Líquida Operacional', valor: -1324.36 })
  })
  it('não mexe se a categoria do lançamento não é a antiga (já corrigida no Omie)', () => {
    const { movs, aplicadas } = aplicarReclassificacao([mov({ categoria: 'IRPJ' })], [regra({})])
    expect(aplicadas).toBe(0)
    expect(movs[0].dreConta).toBe('02. Despesas Administrativas')
  })
  it('aceita o nome antigo e o novo da mesma categoria, sem diferença de acento', () => {
    const r = regra({ categoria_original_nomes: ['Venda de Implementos', 'Venda de Máquinas Novas'], categoria_nova_nome: 'Venda de Máquinas Novas' })
    expect(aplicarReclassificacao([mov({ categoria: 'Venda de Maquinas Novas' })], [r]).aplicadas).toBe(1)
  })
  it('valor diferente ou outra parcela não casa', () => {
    expect(aplicarReclassificacao([mov({ valor: 1324.35 })], [regra({})]).aplicadas).toBe(0)
    expect(aplicarReclassificacao([mov({ parcela: '002/002' })], [regra({})]).aplicadas).toBe(0)
  })
  it('regra sem parcela (faltou no espelho) liga pelo resto', () => {
    expect(aplicarReclassificacao([mov({ parcela: '001/003' })], [regra({ parcela: null })]).aplicadas).toBe(1)
  })
  it('categoria nova fora do DRE tira o lançamento', () => {
    const { movs, aplicadas } = aplicarReclassificacao([mov(), mov({ valor: 5 })], [regra({ categoria_nova_nome: 'Retirada de Sócios', dre_tipo: null, dre_grupo: null, dre_conta: null })])
    expect(aplicadas).toBe(1)
    expect(movs).toHaveLength(1)
  })
  it('sem regras devolve a mesma lista', () => {
    const l = [mov()]
    expect(aplicarReclassificacao(l, []).movs).toBe(l)
  })
  it('só setor: mantém categoria e linha, põe o departamento escolhido (07/12/2026)', () => {
    const { movs } = aplicarReclassificacao([mov()], [regra({ manter_categoria: true, departamento_novo: '08. Comercial Peças', categoria_nova_nome: 'DARF', dre_conta: null })])
    expect(movs[0]).toMatchObject({ categoria: 'DARF', dreConta: '02. Despesas Administrativas', departamento: '08. Comercial Peças', deptoForcado: true })
  })
  it('divide entre departamentos e fecha os centavos na última parte', () => {
    const r = regra({ manter_categoria: true, distribuicao: [{ departamento: 'A', pct: 33.33 }, { departamento: 'B', pct: 33.33 }, { departamento: 'C', pct: 33.34 }] })
    const { movs } = aplicarReclassificacao([mov({ valor: -100 })], [{ ...r, valor: 100 }])
    expect(movs.map((m) => (m as { departamento?: string }).departamento)).toEqual(['A', 'B', 'C'])
    expect(movs.reduce((a, m) => a + Number(m.valor), 0)).toBeCloseTo(-100, 2)
    expect(movs.every((m) => (m as { deptoForcado?: boolean }).deptoForcado)).toBe(true)
  })
  it('converte data do Omie', () => { expect(dataIso('31/03/2023')).toBe('2023-03-31'); expect(dataIso('2023-03-31T00:00')).toBe('2023-03-31') })
})
