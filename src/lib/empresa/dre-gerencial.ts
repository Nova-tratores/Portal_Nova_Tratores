// DRE GERENCIAL POR SETOR — regras PURAS (sem banco). José, 11/11/2026 (tela "Como está a empresa").
//
// Ponto de partida: os lançamentos do DRE do Omie (ListarDRE, cópia mensal em dre_cache), sem as vendas entre
// NOVA e CASTRO. Diagnóstico de controladoria (11/11/2026): o plano de contas do Omie liga categorias que NÃO são
// resultado a linhas do DRE, e isso fabrica prejuízo todo mês:
//   • "Compras de Tratores/Implementos/Peças para Revenda" → "Custo dos Serviços Prestados" (a compra é ESTOQUE;
//     o custo da máquina vendida já entra no CMC — contava duas vezes; em jul/2026 foram R$ 1,39 mi)
//   • "Outras Entradas de Peças" → "Outros Custos" (entrada de estoque, não custo)
//   • "Pagamento de Empréstimos" → "Despesas Financeiras" (devolver o principal não é despesa; os juros continuam)
//   • "Adiantamento a Fornecedores" → custo (é adiantamento, não custo)
//   • "3. Investimentos" (compra de ativo) — fora do resultado
// O gerencial tira esses lançamentos (e mostra a lista do que tirou). A correção definitiva é no Omie.
//
// Setor de cada lançamento (decisão do José: "departamento + receita"):
//   1) departamento do Omie: Comercial Tratores/Implementos/Frota e Marketing → Comercial; Comercial Peças → Peças;
//      Oficina e "Serviços em…" → Pós-Vendas
//   2) sem departamento útil: pela categoria (venda de trator/implemento → Comercial; peças balcão → Peças;
//      serviço, deslocamento, peças da OS/revisão, garantia → Pós-Vendas)
//   Receita e deduções: a CATEGORIA decide antes do departamento (11/11: uma venda de implemento de R$ 350 mil veio
//   com departamento 'Comercial Peças'). CMC (vem sem categoria): o setor da VENDA da mesma nota fiscal; senão o
//   departamento. "Descontos Concedidos" (o Omie põe em despesa financeira) viram dedução da receita do setor.
//   3) o que sobra sem setor (Administrativo, N/D…) vai para "geral" e é RATEADO pela parte de cada setor na receita.

export type SetorG = 'comercial' | 'posvendas' | 'pecas'
export const SETORES_G: SetorG[] = ['comercial', 'posvendas', 'pecas']

export interface MovDre {
  valor: number | string; dreTipo?: string; dreGrupo?: string; dreConta?: string
  categoria?: string; departamento?: string; cnpj_cpf?: string; origem?: string; numeroDocFiscal?: string
}

/** As linhas do DRE gerencial (valores com sinal: receita +, custos/despesas −). */
export interface LinhasDre {
  receita: number        // 01. Receita Bruta de Vendas
  deducoes: number       // impostos sobre venda, devoluções, frete de venda
  custos: number         // CMC + custo dos serviços + outros custos (já sem as compras para revenda)
  margem: number         // receita + deduções + custos
  outrasReceitas: number // receitas financeiras (descontos obtidos, juros recebidos)
  despesas: number       // despesas do próprio setor (pessoal, variáveis, adm, financeiras, marketing)
  rateio: number         // parte das despesas gerais que cabe ao setor (pela receita)
  resultado: number      // margem + outrasReceitas + despesas + rateio
  porConta: Record<string, number> // dreConta → valor (para abrir a conta)
}

export interface AjusteDre { id: string; nome: string; explica: string; valor: number; qtd: number }

// CONFIANÇA DE CADA NÚMERO (planejamento financeiro de 01/12/2026, seção 6; José 03/12: "colocar a confiabilidade
// de cada número, e o porquê dela"). Confiança = % do valor em reais (absoluto) cujos lançamentos têm tudo o que a
// conta precisa. Acima de 95% verde; de 80% a 95% amarelo ("provisório"); abaixo de 80% vermelho, com o que falta.
export type MotivoFalta = 'sem_departamento' | 'receita_sem_setor' | 'custo_sem_venda'
export const MOTIVOS_FALTA: Record<MotivoFalta, string> = {
  sem_departamento: 'Despesa sem departamento: não dá para saber de qual setor é, então entra no rateio',
  receita_sem_setor: 'Venda sem setor: a categoria e o departamento não dizem de quem é a venda',
  custo_sem_venda: 'Custo sem a venda: não achou a nota de venda nem o departamento, então o setor foi chutado pela categoria',
}
export type NivelConfianca = 'alta' | 'media' | 'baixa'
export interface FaltaConfianca { motivo: MotivoFalta; texto: string; valor: number; qtd: number }
/**
 * pct = o menor entre pctLancamentos (regra do planejamento: % do valor com tudo preenchido) e pctResultado
 * (quanto do RESULTADO pode mudar de setor: o valor em dúvida comparado com o tamanho do resultado). Sem o
 * segundo, a receita (milhões) dilui o problema e um resultado que pode estar todo em outro setor sairia verde.
 * Na empresa inteira o pctResultado não se aplica: faltar o setor não muda o total, só a divisão.
 */
export interface Confianca { total: number; ok: number; pct: number; pctLancamentos: number; pctResultado: number | null; emDuvida: number; nivel: NivelConfianca; faltas: FaltaConfianca[] }

export function nivelConfianca(pct: number): NivelConfianca { return pct >= 95 ? 'alta' : pct >= 80 ? 'media' : 'baixa' }

/** Acumulador: some o valor (absoluto) de cada lançamento e o que faltou nele. */
class Medidor {
  total = 0; ok = 0; faltas = new Map<MotivoFalta, { valor: number; qtd: number }>()
  somar(v: number, falta: MotivoFalta | null, peso = 1) {
    const a = Math.abs(v) * peso
    if (!a) return
    this.total += a
    if (!falta) { this.ok += a; return }
    const f = this.faltas.get(falta) || { valor: 0, qtd: 0 }; f.valor += a; f.qtd += peso; this.faltas.set(falta, f)
  }
  juntar(o: Medidor, peso = 1) {
    this.total += o.total * peso; this.ok += o.ok * peso
    for (const [k, f] of o.faltas) { const g = this.faltas.get(k) || { valor: 0, qtd: 0 }; g.valor += f.valor * peso; g.qtd += f.qtd * peso; this.faltas.set(k, g) }
  }
  /** resultado: o do setor (liga a régua do resultado); sem ele, só a regra do planejamento */
  fechar(resultado?: number): Confianca {
    const r1 = (x: number) => Math.round(x * 10) / 10
    const pctLancamentos = this.total ? r1((this.ok / this.total) * 100) : 100
    const emDuvida = [...this.faltas.values()].reduce((a, f) => a + f.valor, 0)
    const pctResultado = resultado === undefined ? null
      : Math.abs(resultado) > 0.005 ? r1(Math.max(0, Math.min(100, (1 - emDuvida / Math.abs(resultado)) * 100))) : (emDuvida ? 0 : 100)
    const pct = pctResultado === null ? pctLancamentos : Math.min(pctLancamentos, pctResultado)
    const faltas = [...this.faltas].map(([motivo, f]) => ({ motivo, texto: MOTIVOS_FALTA[motivo], valor: Math.round(f.valor * 100) / 100, qtd: Math.round(f.qtd) }))
      .sort((a, b) => b.valor - a.valor)
    return { total: Math.round(this.total * 100) / 100, ok: Math.round(this.ok * 100) / 100, pct, pctLancamentos, pctResultado, emDuvida: Math.round(emDuvida * 100) / 100, nivel: nivelConfianca(pct), faltas }
  }
}

export interface DreGerencial {
  setores: Record<SetorG, LinhasDre>
  geral: LinhasDre         // o que ficou sem setor (antes do rateio) — rateio sai daqui
  empresa: LinhasDre       // soma dos setores (= resultado gerencial da empresa)
  omie: number             // resultado do DRE do Omie (sem intercompany), para comparar
  ajustes: AjusteDre[]     // o que o gerencial tirou
  parteReceita: Record<SetorG, number> // chave do rateio (0..1)
  /** confiança do resultado de cada setor (com a parte do rateio que cabe a ele) e da empresa */
  confianca: { setores: Record<SetorG, Confianca>; empresa: Confianca }
}

const n = (v: unknown) => Number(v) || 0
const linhasVazias = (): LinhasDre => ({ receita: 0, deducoes: 0, custos: 0, margem: 0, outrasReceitas: 0, despesas: 0, rateio: 0, resultado: 0, porConta: {} })

const AJUSTES: Array<{ id: string; nome: string; explica: string; teste: (m: MovDre) => boolean }> = [
  { id: 'compras_revenda', nome: 'Compras para revenda', explica: 'Compra de máquina e peça para vender é estoque, não custo. O custo entra no CMC quando a venda acontece.',
    teste: (m) => /compras?\s+de\s+.*para\s+revenda/i.test(m.categoria || '') },
  // 02/12/2026 a categoria foi renomeada para "Peças Recebidas em Garantia" (os meses antigos guardam o nome velho)
  { id: 'entradas_estoque', nome: 'Entradas de estoque', explica: 'Peça recebida em garantia ("Outras Entradas de Peças") é entrada de estoque, não custo.',
    teste: (m) => /outras\s+entradas\s+de\s+pe|pe[çc]as\s+recebidas\s+em\s+garantia/i.test(m.categoria || '') },
  { id: 'emprestimos', nome: 'Principal de empréstimos', explica: 'Devolver o dinheiro emprestado não é despesa. Os juros continuam como despesa financeira.',
    teste: (m) => /pagamento\s+de\s+empr/i.test(m.categoria || '') },
  { id: 'adiantamentos', nome: 'Adiantamento a fornecedores', explica: 'Adiantamento é dinheiro que volta como mercadoria ou serviço, não é custo.',
    teste: (m) => /adiantamento\s+a\s+fornecedor/i.test(m.categoria || '') },
  { id: 'investimentos', nome: 'Investimentos (ativos)', explica: 'Compra de bem da empresa (veículo, equipamento) não é despesa do mês.',
    teste: (m) => /^3\./.test(String(m.dreTipo || '').trim()) },
]

/** Setor pelo departamento do Omie; null = departamento não decide. */
export function setorPorDepartamento(dep: string | undefined): SetorG | null {
  const d = String(dep || '').toLowerCase()
  if (!d || d === 'n/d') return null
  // nomes novos de 02/12/2026: "Peças", "Pós Vendas - Oficina", "Pós Vendas - Garantias" (os antigos continuam valendo)
  if (/comercial\s+pe[çc]as|^(\d+\.\s*)?pe[çc]as\b/.test(d)) return 'pecas'
  if (/oficina|servi[çc]os?\s+em|p[óo]s[\s-]*vendas?|garantia/.test(d)) return 'posvendas'
  if (/comercial|marketing/.test(d)) return 'comercial'
  return null // administrativo, "sua empresa", desativado…
}
/** Setor pela categoria (quando o departamento não decide); null = geral. */
export function setorPorCategoria(cat: string | undefined): SetorG | null {
  const c = String(cat || '').toLowerCase()
  if (!c || c === 'n/d') return null
  if (/pe[çc]as\s+balc/.test(c)) return 'pecas'
  if (/serv\s*prest|servi[çc]os?\s+prestados|servi[çc]o\s+de\s+revis|deslocamento|pe[çc]as\s+(em\s+)?(servi|revis)|garantia|entrega\s+t[ée]cnica|montagem/.test(c)) return 'posvendas'
  if (/venda\s+de\s+(tratores|implementos|m[áa]quinas)|atv|utv|seminov/.test(c)) return 'comercial'
  return null
}

/** Linha do DRE gerencial de um lançamento (já fora os ajustes). */
function linhaDe(m: MovDre): keyof Omit<LinhasDre, 'margem' | 'resultado' | 'rateio' | 'porConta'> | null {
  if (/descontos?\s+concedidos?/i.test(m.categoria || '')) return 'deducoes'
  const tipo = String(m.dreTipo || ''), conta = String(m.dreConta || '').toLowerCase(), grupo = String(m.dreGrupo || '').toLowerCase()
  if (tipo.startsWith('2')) return 'despesas'
  if (!tipo.startsWith('1')) return null
  if (conta.includes('receita bruta')) return 'receita'
  if (conta.includes('receitas financeiras') || grupo.includes('indireta')) return 'outrasReceitas'
  if (conta.includes('impostos') || conta.includes('dedu')) return 'deducoes'
  return 'custos'
}

/**
 * Monta o DRE gerencial de UM mês.
 * @param movs lançamentos do mês já SEM intercompany (NOVA ↔ CASTRO)
 */
export type Linha = 'receita' | 'deducoes' | 'custos' | 'outrasReceitas' | 'despesas'
/** onLanc: chamado para cada lançamento já classificado (setor null = despesas gerais, rateadas) */
export function montarDreGerencial(movs: MovDre[], onLanc?: (m: MovDre, setor: SetorG | null, linha: Linha) => void): DreGerencial {
  const setores = Object.fromEntries(SETORES_G.map((s) => [s, linhasVazias()])) as Record<SetorG, LinhasDre>
  const geral = linhasVazias()
  const ajustes = AJUSTES.map((a) => ({ id: a.id, nome: a.nome, explica: a.explica, valor: 0, qtd: 0 }))
  let omie = 0
  // nota fiscal → setor da venda (para levar o CMC, que vem sem categoria, para o setor certo)
  const setorDaNota = new Map<string, SetorG>()
  for (const m of movs) {
    if (!String(m.dreConta || '').toLowerCase().includes('receita bruta')) continue
    const s = setorPorCategoria(m.categoria) ?? setorPorDepartamento(m.departamento)
    if (s) for (const nf of String(m.numeroDocFiscal || '').split('/').map((x) => x.trim()).filter(Boolean)) setorDaNota.set(nf, s)
  }
  const temDepto = (m: MovDre) => { const d = String(m.departamento || '').trim().toLowerCase(); return !!d && d !== 'n/d' }
  /** setor do lançamento + o que faltou para a conta ser confiável (null = nada faltou) */
  const setorDe = (m: MovDre, linha: string): [SetorG | null, MotivoFalta | null] => {
    // setor escolhido pelo José na correção do portal (07/12/2026) vale mais que nota e categoria; null = geral (rateio)
    if ((m as MovDre & { deptoForcado?: boolean }).deptoForcado) return [setorPorDepartamento(m.departamento), null]
    if (linha === 'receita' || linha === 'deducoes') {
      const s = setorPorCategoria(m.categoria) ?? setorPorDepartamento(m.departamento)
      return [s, s ? null : 'receita_sem_setor']
    }
    if (linha === 'custos') {
      const daNota = String(m.numeroDocFiscal || '').split('/').map((x) => setorDaNota.get(x.trim())).find(Boolean)
      if (daNota) return [daNota, null]
      const pd = setorPorDepartamento(m.departamento)
      if (pd) return [pd, null]
      return [setorPorCategoria(m.categoria), temDepto(m) ? null : 'custo_sem_venda']
    }
    return [setorPorDepartamento(m.departamento) ?? setorPorCategoria(m.categoria), temDepto(m) ? null : 'sem_departamento']
  }
  const medSetor = Object.fromEntries(SETORES_G.map((s) => [s, new Medidor()])) as Record<SetorG, Medidor>
  const medGeral = new Medidor()

  for (const m of movs) {
    const v = n(m.valor), tipo = String(m.dreTipo || '')
    if (tipo.startsWith('1') || tipo.startsWith('2')) omie += v
    const aj = AJUSTES.findIndex((a) => a.teste(m))
    if (aj >= 0) { ajustes[aj].valor += v; ajustes[aj].qtd++; continue }
    const linha = linhaDe(m)
    if (!linha) continue
    const [setor, falta] = setorDe(m, linha)
    ;(setor ? medSetor[setor] : medGeral).somar(v, falta)
    onLanc?.(m, setor, linha as Linha)
    const alvo = setor ? setores[setor] : geral
    alvo[linha] += v
    const chave = String(m.dreConta || '(sem conta)')
    alvo.porConta[chave] = (alvo.porConta[chave] || 0) + v
  }

  // rateio do geral pela parte de cada setor na receita (receita do geral também é rateada)
  const recSet = SETORES_G.reduce((a, s) => a + Math.max(0, setores[s].receita), 0)
  const parteReceita = Object.fromEntries(SETORES_G.map((s) => [s, recSet ? Math.max(0, setores[s].receita) / recSet : 1 / SETORES_G.length])) as Record<SetorG, number>
  const totalGeral = geral.receita + geral.deducoes + geral.custos + geral.outrasReceitas + geral.despesas
  for (const s of SETORES_G) {
    const l = setores[s]
    l.margem = l.receita + l.deducoes + l.custos
    l.rateio = totalGeral * parteReceita[s]
    l.resultado = l.margem + l.outrasReceitas + l.despesas + l.rateio
  }
  geral.margem = geral.receita + geral.deducoes + geral.custos
  geral.resultado = totalGeral

  const empresa = linhasVazias()
  for (const s of SETORES_G) {
    const l = setores[s]
    for (const k of ['receita', 'deducoes', 'custos', 'margem', 'outrasReceitas', 'despesas', 'rateio', 'resultado'] as const) empresa[k] += l[k]
    for (const [c, v] of Object.entries(l.porConta)) empresa.porConta[c] = (empresa.porConta[c] || 0) + v
  }
  for (const [c, v] of Object.entries(geral.porConta)) empresa.porConta[c] = (empresa.porConta[c] || 0) + v

  // confiança: cada setor responde pelos seus lançamentos + a parte do geral que o rateio joga nele
  const medEmpresa = new Medidor()
  const confSetores = {} as Record<SetorG, Confianca>
  for (const s of SETORES_G) {
    const md = new Medidor(); md.juntar(medSetor[s]); md.juntar(medGeral, parteReceita[s])
    confSetores[s] = md.fechar(setores[s].resultado)
    medEmpresa.juntar(medSetor[s])
  }
  medEmpresa.juntar(medGeral)

  return { setores, geral, empresa, omie, ajustes: ajustes.filter((a) => a.qtd > 0), parteReceita, confianca: { setores: confSetores, empresa: medEmpresa.fechar() } }
}

/** Tira os lançamentos entre as empresas do grupo (a mesma regra do DRE consolidado). */
export const CNPJ_GRUPO = { nova: '31463139000103', castro: '23268241000111' } as const
export function semIntercompany(movs: MovDre[], conta: 'nova' | 'castro'): MovDre[] {
  const outra = conta === 'nova' ? CNPJ_GRUPO.castro : CNPJ_GRUPO.nova
  return movs.filter((m) => String(m.cnpj_cpf || '').replace(/\D/g, '') !== outra)
}
