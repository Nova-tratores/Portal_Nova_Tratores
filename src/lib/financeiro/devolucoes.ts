// Devoluções e compensação de títulos (Financeiro › Caixa › Compensar devoluções, 08/12/2026).
// Regras PURAS (sem banco, sem Omie), usadas pela rota, pela tela e pelo robô do aviso.
//
// A nota de devolução gera um título na Omie: DEVP (a pagar ao cliente, devolução de venda) ou DEVR (a receber do
// fornecedor, devolução de compra). O jeito certo de acertar é COMPENSAR com o título da venda/compra original:
// baixar os dois pelo mesmo valor numa conta corrente "Compensação" (entra de um lado, sai do outro, saldo zero).
// Antes o financeiro zerava os dois com desconto de 100% (levantamento de 08/12: 64 títulos, R$ 4,25 mi), o que
// inventa desconto no DRE e apaga a ligação devolução ↔ original. Decisões do usuário (08/12): conta "Compensação",
// a sobra (devolução maior que o que o cliente/fornecedor ainda deve) é decidida caso a caso.

export type OrigemDevolucao = 'DEVP' | 'DEVR'
export type Lado = 'pagar' | 'receber'

export const ORIGENS_DEVOLUCAO: readonly OrigemDevolucao[] = ['DEVP', 'DEVR']
const STATUS_QUITADO = new Set(['PAGO', 'RECEBIDO', 'LIQUIDADO', 'CANCELADO'])

/** Título como vem do espelho (contas_pagar / contas_receber), já normalizado pela casca do servidor. */
export type Titulo = {
  conta: 'NOVA' | 'CASTRO'
  lado: Lado
  codigo: number
  origem: string | null
  status: string | null
  valor: number
  pago: number
  emissao: string | null
  vencimento: string | null
  nf: string | null
  parcela: string | null
  categoria: string | null
  pessoaCodigo: number | null
  pessoaNome: string | null
}

export const ehDevolucao = (origem: string | null | undefined): origem is OrigemDevolucao =>
  origem === 'DEVP' || origem === 'DEVR'

/** Lado do título de devolução: DEVP mora no a pagar, DEVR no a receber. */
export const ladoDaDevolucao = (o: OrigemDevolucao): Lado => (o === 'DEVP' ? 'pagar' : 'receber')
/** Lado onde está o título original (venda para DEVP, compra para DEVR). */
export const ladoDoOriginal = (o: OrigemDevolucao): Lado => (o === 'DEVP' ? 'receber' : 'pagar')

const cent = (v: number) => Math.round((Number(v) || 0) * 100) / 100

/** Quanto ainda está em aberto no título (0 se quitado/cancelado). */
export function saldo(t: Pick<Titulo, 'valor' | 'pago' | 'status'>): number {
  if (t.status && STATUS_QUITADO.has(t.status.toUpperCase())) return 0
  return Math.max(0, cent(t.valor - t.pago))
}

/**
 * Títulos originais que podem ser compensados com a devolução: mesma empresa, mesmo cliente/fornecedor,
 * lado oposto, com saldo. Ordem: valor igual ao da devolução primeiro, depois a emissão mais próxima.
 * É só sugestão — quem decide é a pessoa (nunca compensa sozinho).
 */
export function sugerirOriginais(dev: Titulo, candidatos: Titulo[], max = 12): Titulo[] {
  if (!ehDevolucao(dev.origem)) return []
  const lado = ladoDoOriginal(dev.origem)
  const alvo = saldo(dev) || dev.valor
  const dia = (s: string | null) => (s ? Date.parse(`${s.slice(0, 10)}T12:00:00Z`) : NaN)
  const dDev = dia(dev.emissao)
  return candidatos
    .filter((c) => c.conta === dev.conta && c.lado === lado && !ehDevolucao(c.origem)
      && dev.pessoaCodigo != null && c.pessoaCodigo === dev.pessoaCodigo && saldo(c) > 0)
    .map((c) => {
      const igual = Math.abs(saldo(c) - alvo) <= 0.01 || Math.abs(c.valor - dev.valor) <= 0.01
      const dist = Number.isFinite(dDev) && Number.isFinite(dia(c.emissao)) ? Math.abs(dia(c.emissao) - dDev) : Infinity
      return { c, igual, dist }
    })
    .sort((a, b) => Number(b.igual) - Number(a.igual) || a.dist - b.dist || a.c.codigo - b.c.codigo)
    .slice(0, max)
    .map((x) => x.c)
}

export type LinhaPlano = { codigo: number; lado: Lado; valor: number; quita: boolean }
export type PlanoCompensacao = {
  ok: boolean
  erro?: string
  /** valor compensado (o mesmo que sai de um lado e entra do outro) */
  valor: number
  /** baixa no título de devolução */
  devolucao: LinhaPlano | null
  /** baixas nos originais, na ordem em que serão feitas */
  originais: LinhaPlano[]
  /** o que a devolução ainda deve depois (> 0 = decidir: crédito ou devolver em dinheiro) */
  sobraDevolucao: number
  /** o que o cliente/fornecedor ainda deve no último original (fica em aberto, cobrança normal) */
  sobraOriginal: number
}

/**
 * Plano da compensação. Valor = o menor entre o saldo da devolução e a soma dos saldos dos originais escolhidos.
 * Os originais são quitados na ordem escolhida; o último pode ficar parcial.
 */
export function planoCompensacao(dev: Titulo, escolhidos: Titulo[]): PlanoCompensacao {
  const vazio = (erro: string): PlanoCompensacao => ({ ok: false, erro, valor: 0, devolucao: null, originais: [], sobraDevolucao: saldo(dev), sobraOriginal: 0 })
  if (!ehDevolucao(dev.origem)) return vazio('O título não é de devolução')
  const sDev = saldo(dev)
  if (sDev <= 0) return vazio('A devolução não tem saldo em aberto')
  if (!escolhidos.length) return vazio('Escolha o título da venda ou da compra para compensar')
  const lado = ladoDoOriginal(dev.origem)
  const vistos = new Set<number>()
  for (const o of escolhidos) {
    if (vistos.has(o.codigo)) return vazio(`O título ${o.codigo} foi escolhido duas vezes`)
    vistos.add(o.codigo)
    if (o.conta !== dev.conta) return vazio(`O título ${o.codigo} é de outra empresa`)
    if (o.lado !== lado) return vazio(`O título ${o.codigo} está do mesmo lado da devolução (precisa ser ${lado === 'receber' ? 'a receber' : 'a pagar'})`)
    if (ehDevolucao(o.origem)) return vazio(`O título ${o.codigo} também é de devolução`)
    if (saldo(o) <= 0) return vazio(`O título ${o.codigo} não tem saldo em aberto`)
  }
  let resta = sDev
  const originais: LinhaPlano[] = []
  let sobraOriginal = 0
  for (const o of escolhidos) {
    if (resta <= 0) return vazio(`O título ${o.codigo} não é necessário: a devolução já foi coberta pelos anteriores`)
    const s = saldo(o)
    const v = cent(Math.min(s, resta))
    originais.push({ codigo: o.codigo, lado, valor: v, quita: v >= s - 0.005 })
    resta = cent(resta - v)
    if (v < s) sobraOriginal = cent(s - v)
  }
  const valor = cent(sDev - resta)
  return {
    ok: true, valor,
    devolucao: { codigo: dev.codigo, lado: ladoDaDevolucao(dev.origem), valor, quita: resta <= 0.005 },
    originais, sobraDevolucao: resta, sobraOriginal,
  }
}

export type DecisaoSobra = 'credito' | 'dinheiro'
export const ROTULO_SOBRA: Record<DecisaoSobra, string> = {
  credito: 'Crédito para a próxima compra',
  dinheiro: 'Devolver em dinheiro',
}

/** Observação gravada nas baixas da Omie (até 200 caracteres, sem < > &). */
export function observacaoCompensacao(dev: Titulo, originais: Titulo[], casoId?: number | null): string {
  const nf = (t: Titulo) => (t.nf ? `NF ${String(t.nf).replace(/^0+/, '') || t.nf}` : `título ${t.codigo}`)
  const caso = casoId ? `, caso #${casoId}` : ''
  const txt = `Compensação devolução ${nf(dev)} x ${originais.map(nf).join(', ')} (portal${caso})`
  return txt.replace(/[<>&]/g, ' ').slice(0, 200)
}

/**
 * Baixa que "zerou com desconto": desconto ≥ 99% do valor do título. É o jeito antigo (e errado) de acertar a
 * devolução — o robô avisa quando aparece um novo.
 */
export function zeradoComDesconto(valorTitulo: number, desconto: number): boolean {
  return valorTitulo > 0 && desconto > 0 && desconto >= 0.99 * valorTitulo
}

/** Situação do caso para a tela. */
export type StatusCaso = 'aberto' | 'credito' | 'dinheiro' | 'compensado' | 'ignorado'
/** 'fora' = a devolução foi quitada sem passar pela compensação do portal (pagamento normal, desconto…). */
export type Situacao = StatusCaso | 'fora'
export function situacaoDoCaso(saldoDev: number, status: StatusCaso | null): Situacao {
  if (status === 'ignorado') return 'ignorado'
  if (saldoDev <= 0) {
    if (status === 'dinheiro') return 'dinheiro'
    return status === 'compensado' || status === 'credito' ? 'compensado' : 'fora'
  }
  if (status === 'credito' || status === 'dinheiro') return status
  return 'aberto'
}
