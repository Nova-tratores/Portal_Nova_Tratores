import { describe, expect, it } from 'vitest'
import { montarDreGerencial, setorPorCategoria, setorPorDepartamento, semIntercompany } from '../dre-gerencial'

const L = (o: Record<string, unknown>) => ({ dreTipo: '1. Lucro Bruto', ...o }) as never

describe('DRE gerencial por setor', () => {
  it('setor pelo departamento e pela categoria', () => {
    expect(setorPorDepartamento('08. Comercial Peças')).toBe('pecas')
    expect(setorPorDepartamento('06. Comercial Tratores')).toBe('comercial')
    expect(setorPorDepartamento('04. # Oficina Frota')).toBe('posvendas')
    expect(setorPorDepartamento('05. Administrativo')).toBeNull()
    expect(setorPorCategoria('10. @Revenda de Peças Balcão')).toBe('pecas')
    expect(setorPorCategoria('8. @Revenda de Peças em Serviços Prestados')).toBe('posvendas')
    expect(setorPorCategoria('1. #Serv Prest Manutenção')).toBe('posvendas')
    expect(setorPorCategoria('Venda de Tratores')).toBe('comercial')
  })

  it('reconhece os nomes novos de 02/12/2026 (departamentos e categorias)', () => {
    expect(setorPorDepartamento('Peças')).toBe('pecas')
    expect(setorPorDepartamento('Comercial')).toBe('comercial')
    expect(setorPorDepartamento('Pós Vendas - Oficina')).toBe('posvendas')
    expect(setorPorDepartamento('Pós Vendas - Garantias')).toBe('posvendas')
    expect(setorPorDepartamento('Financeiro')).toBeNull()
    expect(setorPorDepartamento('T.I.')).toBeNull()
    expect(setorPorDepartamento('Administrativo / Diretoria')).toBeNull()
    expect(setorPorCategoria('Venda de Máquinas Novas')).toBe('comercial')
    expect(setorPorCategoria('Venda de Máquinas Seminovas')).toBe('comercial')
    expect(setorPorCategoria('Revenda de Peças em Revisão')).toBe('posvendas')
    expect(setorPorCategoria('Serviço de Revisão')).toBe('posvendas')
    const d = montarDreGerencial([
      { dreTipo: '1. Lucro Bruto', valor: -500, dreConta: '03. Outros Custos', categoria: 'Peças Recebidas em Garantia', departamento: 'Peças' },
    ] as never)
    expect(d.ajustes.find((a) => a.id === 'entradas_estoque')?.valor).toBe(-500)
  })

  it('tira compras para revenda e principal de empréstimo, e rateia o geral pela receita', () => {
    const d = montarDreGerencial([
      L({ valor: 1000, dreConta: '01. Receita Bruta de Vendas', categoria: 'Venda de Tratores' }),
      L({ valor: -700, dreConta: '01. Custo Médio (CMC) das Vendas', categoria: 'N/D', departamento: '06. Comercial Tratores' }),
      L({ valor: 1000, dreConta: '01. Receita Bruta de Vendas', categoria: '10. @Revenda de Peças Balcão' }),
      L({ valor: -600, dreConta: '01. Custo Médio (CMC) das Vendas', departamento: '08. Comercial Peças' }),
      L({ valor: -900, dreConta: '02. Custo dos Serviços Prestados', categoria: 'Compras de Tratores para Revenda' }),
      { valor: -500, dreTipo: '2. Despesas', dreConta: '03. Despesas Financeiras', categoria: 'Pagamento de Empréstimos' } as never,
      { valor: -200, dreTipo: '2. Despesas', dreConta: '01. Despesas com Pessoal', departamento: 'N/D' } as never,
    ])
    expect(d.ajustes.map((a) => a.id).sort()).toEqual(['compras_revenda', 'emprestimos'])
    expect(d.setores.comercial.margem).toBe(300)
    expect(d.setores.pecas.margem).toBe(400)
    expect(d.setores.comercial.rateio).toBe(-100) // metade da receita → metade dos R$ 200
    expect(d.empresa.resultado).toBe(500)          // 300 + 400 − 200
    expect(d.omie).toBe(-900)                       // o Omie contava a compra e o principal
  })

  it('sem intercompany', () => {
    const l = semIntercompany([{ valor: 1, cnpj_cpf: '23.268.241/0001-11' }, { valor: 2, cnpj_cpf: '1' }] as never, 'nova')
    expect(l).toHaveLength(1)
  })
})

describe('DRE gerencial — casos de outubro/2026', () => {
  it('venda de implemento com departamento de Peças vai para o Comercial, com o CMC da mesma nota', () => {
    const d = montarDreGerencial([
      { dreTipo: '1. Lucro Bruto', valor: 350000, dreConta: '01. Receita Bruta de Vendas', categoria: 'Venda de Implementos', departamento: '08. Comercial Peças', numeroDocFiscal: '00008421' },
      { dreTipo: '1. Lucro Bruto', valor: -300000, dreConta: '01. Custo Médio (CMC) das Vendas', categoria: 'N/D', departamento: '08. Comercial Peças', numeroDocFiscal: '00008421' },
      { dreTipo: '2. Despesas', valor: -10000, dreConta: '03. Despesas Financeiras', categoria: 'Descontos Concedidos*', departamento: '06. Comercial Tratores' },
    ] as never)
    expect(d.setores.comercial.receita).toBe(350000)
    expect(d.setores.comercial.custos).toBe(-300000)
    expect(d.setores.comercial.deducoes).toBe(-10000)
    expect(d.setores.pecas.receita).toBe(0)
  })
})

describe('confiança de cada número (03/12/2026)', () => {
  const D = (o: Record<string, unknown>) => ({ dreTipo: '2. Despesas', dreGrupo: '11. Fixas', dreConta: '01. Despesas com Pessoal', ...o }) as never
  it('tudo com departamento e venda com setor = 100%, verde', () => {
    const d = montarDreGerencial([
      L({ valor: 1000, dreConta: '01. Receita Bruta de Vendas', categoria: 'Venda de Máquinas Novas' }),
      D({ valor: -200, categoria: 'Salários', departamento: 'Comercial' }),
    ])
    expect(d.confianca.setores.comercial).toMatchObject({ pct: 100, nivel: 'alta', faltas: [] })
    expect(d.confianca.empresa.nivel).toBe('alta')
  })
  it('salário sem departamento derruba a confiança e diz o porquê, inclusive no setor que recebe o rateio', () => {
    const d = montarDreGerencial([
      L({ valor: 1000, dreConta: '01. Receita Bruta de Vendas', categoria: 'Venda de Máquinas Novas' }),
      D({ valor: -500, categoria: 'Salários', departamento: '' }),
    ])
    // 1.000 certos de 1.500 → 66,7% → vermelho
    expect(d.confianca.empresa.pct).toBeCloseTo(66.7, 1)
    expect(d.confianca.empresa.nivel).toBe('baixa')
    expect(d.confianca.empresa.faltas[0]).toMatchObject({ motivo: 'sem_departamento', valor: 500, qtd: 1 })
    // o Comercial tem toda a receita → recebe todo o rateio → mesma conta
    expect(d.confianca.setores.comercial.nivel).toBe('baixa')
  })
  it('entre 80% e 95% é amarelo (provisório); custo sem nota nem departamento conta como falta', () => {
    const d = montarDreGerencial([
      L({ valor: 1000, dreConta: '01. Receita Bruta de Vendas', categoria: '10. @Revenda de Peças Balcão', numeroDocFiscal: '1' }),
      L({ valor: -100, dreConta: '01. Custo Médio (CMC) das Vendas', categoria: 'Peças', numeroDocFiscal: '99' }),
    ])
    expect(d.confianca.setores.pecas.pctLancamentos).toBeCloseTo(90.9, 1)
    expect(d.confianca.setores.pecas.pctResultado).toBeCloseTo(88.9, 1) // 100 em dúvida num resultado de 900
    expect(d.confianca.setores.pecas.pct).toBeCloseTo(88.9, 1)
    expect(d.confianca.setores.pecas.nivel).toBe('media')
    expect(d.confianca.setores.pecas.faltas[0].motivo).toBe('custo_sem_venda')
  })
  it('despesa do Administrativo (com departamento) é confiável mesmo indo para o rateio', () => {
    const d = montarDreGerencial([
      L({ valor: 1000, dreConta: '01. Receita Bruta de Vendas', categoria: 'Venda de Máquinas Novas' }),
      D({ valor: -300, categoria: 'Aluguel', departamento: 'Administrativo' }),
    ])
    expect(d.confianca.empresa.pct).toBe(100)
  })
  it('receita grande não esconde despesa sem setor: a régua do resultado manda', () => {
    const d = montarDreGerencial([
      L({ valor: 2000000, dreConta: '01. Receita Bruta de Vendas', categoria: 'Venda de Máquinas Novas' }),
      L({ valor: -1800000, dreConta: '01. Custo Médio (CMC) das Vendas', categoria: '', departamento: 'Comercial' }),
      D({ valor: -100000, categoria: 'Salários', departamento: '' }),
    ])
    expect(d.confianca.setores.comercial.pctLancamentos).toBeGreaterThan(97) // pela regra do valor, quase tudo certo
    expect(d.confianca.setores.comercial.pctResultado).toBe(0)              // mas o resultado (100 mil) está todo em dúvida
    expect(d.confianca.setores.comercial.nivel).toBe('baixa')
    expect(d.confianca.empresa.pctResultado).toBeNull()                    // na empresa o total não muda
  })
})
