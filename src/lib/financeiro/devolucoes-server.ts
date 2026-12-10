// Devoluções e compensação de títulos — banco e Omie (08/12/2026). Só servidor.
// Lê os títulos do espelho (contas_pagar / contas_receber, origem em raw->>id_origem) e as baixas do espelho
// de movimentos (movimentos_cc). Compensar = baixar os originais e a devolução pelo mesmo valor na conta corrente
// "Compensação" (baixarTitulo, sem desconto); tudo ou nada: se uma baixa falha, as anteriores são estornadas.
// Regras puras em ./devolucoes.ts. Sem sql/financeiro-devolucoes.sql: lista só leitura, ações 503.
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { paginar } from '@/lib/db/paginar'
import { baixarTitulo } from '@/lib/ajustes/contas'
import { cancelarBaixaConta, consultarConta, listarContasCorrentes } from '@/lib/ajustes/omie'
import {
  ORIGENS_DEVOLUCAO, ehDevolucao, ladoDaDevolucao, ladoDoOriginal, observacaoCompensacao, planoCompensacao, saldo,
  situacaoDoCaso, sugerirOriginais, zeradoComDesconto,
  type DecisaoSobra, type Lado, type Situacao, type StatusCaso, type Titulo,
} from './devolucoes'

export type Conta = 'NOVA' | 'CASTRO'

export class ErroDevolucao extends Error {
  constructor(msg: string, public status = 400) { super(msg) }
}

const TBL_CASOS = 'fin_devolucao_casos'
const TBL_COMP = 'fin_compensacoes'
const TBL_CFG = 'fin_compensacao_config'
const TBL_ALERTA = 'fin_devolucao_alertas'
export const MSG_MIGRACAO = 'Falta aplicar sql/financeiro-devolucoes.sql no Supabase.'
const semTabela = (m: string | undefined) => !!m && /fin_(devolucao|compensac)/i.test(m) && /(does not exist|could not find|schema cache)/i.test(m)

const tabela = (lado: Lado) => (lado === 'pagar' ? 'contas_pagar' : 'contas_receber')
const colNome = (lado: Lado) => (lado === 'pagar' ? 'nome_fornecedor' : 'nome_cliente')
const colsTitulo = (lado: Lado) =>
  `codigo_lancamento, conta_omie, numero_documento_fiscal, numero_parcela, data_emissao, data_vencimento, valor_documento, valor_pago, status_titulo, descricao_categoria, codigo_cliente_fornecedor, ${colNome(lado)}, origem:raw->>id_origem`

function paraTitulo(lado: Lado, r: any): Titulo {
  return {
    conta: r.conta_omie, lado, codigo: Number(r.codigo_lancamento), origem: r.origem || null, status: r.status_titulo || null,
    valor: Number(r.valor_documento) || 0, pago: Number(r.valor_pago) || 0, emissao: r.data_emissao || null,
    vencimento: r.data_vencimento || null, nf: r.numero_documento_fiscal || null, parcela: r.numero_parcela || null,
    categoria: r.descricao_categoria || null,
    pessoaCodigo: r.codigo_cliente_fornecedor != null ? Number(r.codigo_cliente_fornecedor) : null,
    pessoaNome: r[colNome(lado)] || null,
  }
}

async function lerTitulo(conta: Conta, lado: Lado, codigo: number): Promise<Titulo | null> {
  const { data, error } = await sb.from(tabela(lado)).select(colsTitulo(lado)).eq('conta_omie', conta).eq('codigo_lancamento', codigo).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? paraTitulo(lado, data) : null
}

async function lerTitulos(conta: Conta, lado: Lado, codigos: number[]): Promise<Titulo[]> {
  const out: Titulo[] = []
  for (let i = 0; i < codigos.length; i += 150) {
    const { data, error } = await sb.from(tabela(lado)).select(colsTitulo(lado)).eq('conta_omie', conta).in('codigo_lancamento', codigos.slice(i, i + 150))
    if (error) throw new Error(error.message)
    out.push(...(data || []).map((r) => paraTitulo(lado, r)))
  }
  return out
}

// ---------------------------------------------------------------------------------------------------------------
// Configuração: conta corrente "Compensação" de cada empresa
// ---------------------------------------------------------------------------------------------------------------
export type Config = { codigo: number; nome: string | null } | null

export async function lerConfig(conta: Conta): Promise<{ config: Config; migracaoFaltando: boolean }> {
  const { data, error } = await sb.from(TBL_CFG).select('codigo_conta_corrente, nome').eq('conta_omie', conta).maybeSingle()
  if (error) {
    if (semTabela(error.message)) return { config: null, migracaoFaltando: true }
    throw new Error(error.message)
  }
  return { config: data ? { codigo: Number((data as any).codigo_conta_corrente), nome: (data as any).nome || null } : null, migracaoFaltando: false }
}

export async function contasCorrentes(conta: Conta): Promise<{ codigo: number; descricao: string }[]> {
  // Direto da Omie, sem o cache de 12 h: a conta "Compensação" acabou de ser criada quando alguém abre o Configurar.
  return (await listarContasCorrentes(conta)).map((c: any) => ({ codigo: Number(c.codigo), descricao: String(c.descricao || '') }))
}

export async function salvarConfig(conta: Conta, codigo: number, autor: string) {
  const cc = (await contasCorrentes(conta)).find((c) => c.codigo === codigo)
  if (!cc) throw new ErroDevolucao('Conta corrente não encontrada na Omie desta empresa')
  const { error } = await sb.from(TBL_CFG).upsert({ conta_omie: conta, codigo_conta_corrente: codigo, nome: cc.descricao, atualizado_por: autor, atualizado_em: new Date().toISOString() })
  if (error) throw semTabela(error.message) ? new ErroDevolucao(MSG_MIGRACAO, 503) : new Error(error.message)
  await sb.from('audit_log').insert({ user_nome: autor, sistema: 'financeiro', acao: 'config_compensacao', entidade: 'conta_corrente', entidade_id: String(codigo), entidade_label: cc.descricao, detalhes: { conta } })
  return { codigo, nome: cc.descricao }
}

// ---------------------------------------------------------------------------------------------------------------
// Lista dos casos
// ---------------------------------------------------------------------------------------------------------------
export type Caso = {
  /** nº do caso no portal (vai na observação das baixas na Omie); null = ainda sem caso gravado */
  casoId: number | null
  titulo: Titulo
  saldo: number
  situacao: Situacao
  status: StatusCaso | null
  motivo: string | null
  decididoPor: string | null
  decididoEm: string | null
  compensacoes: { id: number; data: string; valor: number; status: string; erro: string | null; feitoPor: string | null; baixas: any[] }[]
}

export async function listarCasos(conta: Conta): Promise<{ casos: Caso[]; migracaoFaltando: boolean }> {
  // casos gravados (com as compensações)
  let linhas: any[] = []
  let migracaoFaltando = false
  {
    const { data, error } = await sb.from(TBL_CASOS)
      .select(`id, codigo_lancamento, origem, status, motivo, decidido_por, decidido_em, ${TBL_COMP}(id, data_baixa, valor, status, erro, feito_por, baixas, criado_em)`)
      .eq('conta_omie', conta)
    if (error) {
      if (!semTabela(error.message)) throw new Error(error.message)
      migracaoFaltando = true
    } else linhas = data || []
  }
  const porCodigo = new Map(linhas.map((l) => [Number(l.codigo_lancamento), l]))

  // títulos de devolução em aberto + os que têm caso
  const titulos: Titulo[] = []
  for (const origem of ORIGENS_DEVOLUCAO) {
    const lado = ladoDaDevolucao(origem)
    const { data, error } = await paginar<any>((de, ate) => sb.from(tabela(lado)).select(colsTitulo(lado))
      .eq('conta_omie', conta).eq('raw->>id_origem', origem)
      .not('status_titulo', 'in', '(PAGO,RECEBIDO,LIQUIDADO,CANCELADO)')
      .order('codigo_lancamento').range(de, ate))
    if (error) throw new Error(error.message)
    titulos.push(...data.map((r) => paraTitulo(lado, r)))
    const comCaso = linhas.filter((l) => l.origem === origem).map((l) => Number(l.codigo_lancamento))
      .filter((c) => !titulos.some((t) => t.codigo === c && t.lado === lado))
    if (comCaso.length) titulos.push(...await lerTitulos(conta, lado, comCaso))
  }

  const casos = titulos.map((t): Caso => {
    const l = porCodigo.get(t.codigo)
    const s = saldo(t)
    const comps = ((l?.[TBL_COMP] as any[]) || [])
      .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))
      .map((c) => ({ id: c.id, data: c.data_baixa, valor: Number(c.valor), status: c.status, erro: c.erro, feitoPor: c.feito_por, baixas: c.baixas || [] }))
    return {
      casoId: l?.id != null ? Number(l.id) : null, titulo: t, saldo: s, situacao: situacaoDoCaso(s, (l?.status as StatusCaso) || null), status: (l?.status as StatusCaso) || null,
      motivo: l?.motivo || null, decididoPor: l?.decidido_por || null, decididoEm: l?.decidido_em || null, compensacoes: comps,
    }
  })
  casos.sort((a, b) => String(a.titulo.emissao || '').localeCompare(String(b.titulo.emissao || '')))
  return { casos, migracaoFaltando }
}

// ---------------------------------------------------------------------------------------------------------------
// Candidatos (títulos originais) para um caso
// ---------------------------------------------------------------------------------------------------------------
export async function candidatos(conta: Conta, codigoDev: number, lado: Lado, busca?: string) {
  const dev = await lerTitulo(conta, lado, codigoDev)
  if (!dev || !ehDevolucao(dev.origem)) throw new ErroDevolucao('Título de devolução não encontrado', 404)
  const ladoOrig = ladoDoOriginal(dev.origem)
  const abertos = (q: any) => q.eq('conta_omie', conta).not('status_titulo', 'in', '(PAGO,RECEBIDO,LIQUIDADO,CANCELADO)')
  let mesmos: Titulo[] = []
  if (dev.pessoaCodigo != null) {
    const { data, error } = await abertos(sb.from(tabela(ladoOrig)).select(colsTitulo(ladoOrig)))
      .eq('codigo_cliente_fornecedor', dev.pessoaCodigo).limit(300)
    if (error) throw new Error(error.message)
    mesmos = (data || []).map((r: any) => paraTitulo(ladoOrig, r))
  }
  const sugeridos = sugerirOriginais(dev, mesmos, 40)
  let achados: Titulo[] = []
  const q = (busca || '').trim()
  if (q.length >= 2) {
    const so = q.replace(/[^\d]/g, '')
    const safe = q.replace(/[,()"]/g, ' ')
    const ors = [`${colNome(ladoOrig)}.ilike."*${safe}*"`]
    if (so) ors.push(`numero_documento_fiscal.ilike."*${so}*"`)
    if (/^\d{6,}$/.test(q)) ors.push(`codigo_lancamento.eq.${q}`)
    const { data, error } = await abertos(sb.from(tabela(ladoOrig)).select(colsTitulo(ladoOrig))).or(ors.join(',')).limit(40)
    if (error) throw new Error(error.message)
    achados = (data || []).map((r: any) => paraTitulo(ladoOrig, r)).filter((t: Titulo) => !ehDevolucao(t.origem) && saldo(t) > 0)
  }
  return { devolucao: dev, saldo: saldo(dev), sugeridos, achados }
}

// ---------------------------------------------------------------------------------------------------------------
// Caso: criar/decidir
// ---------------------------------------------------------------------------------------------------------------
async function garantirCaso(conta: Conta, dev: Titulo): Promise<number> {
  const { data, error } = await sb.from(TBL_CASOS)
    .upsert({ conta_omie: conta, codigo_lancamento: dev.codigo, origem: dev.origem }, { onConflict: 'conta_omie,codigo_lancamento', ignoreDuplicates: false })
    .select('id').single()
  if (error) throw semTabela(error.message) ? new ErroDevolucao(MSG_MIGRACAO, 503) : new Error(error.message)
  return Number((data as any).id)
}

export async function decidir(conta: Conta, lado: Lado, codigoDev: number, acao: 'credito' | 'dinheiro' | 'ignorar' | 'reabrir', motivo: string, autor: string) {
  const dev = await lerTitulo(conta, lado, codigoDev)
  if (!dev || !ehDevolucao(dev.origem)) throw new ErroDevolucao('Título de devolução não encontrado', 404)
  if (acao === 'ignorar' && motivo.trim().length < 5) throw new ErroDevolucao('Explique por que ignorar (ex.: já acertado de outro jeito)')
  const id = await garantirCaso(conta, dev)
  const status: StatusCaso = acao === 'ignorar' ? 'ignorado' : acao === 'reabrir' ? 'aberto' : acao
  const agora = new Date().toISOString()
  const { error } = await sb.from(TBL_CASOS).update({ status, motivo: motivo.trim() || null, decidido_por: autor, decidido_em: agora, atualizado_em: agora }).eq('id', id)
  if (error) throw new Error(error.message)
  await sb.from('audit_log').insert({
    user_nome: autor, sistema: 'financeiro', acao: `devolucao_${acao}`, entidade: 'titulo', entidade_id: String(codigoDev),
    entidade_label: `${dev.origem} ${dev.pessoaNome || ''}`.trim(), detalhes: { conta, motivo: motivo.trim() || null, saldo: saldo(dev) },
  })
  return { ok: true, status }
}

// ---------------------------------------------------------------------------------------------------------------
// Compensar (tudo ou nada)
// ---------------------------------------------------------------------------------------------------------------
type BaixaFeita = { codigo: number; lado: Lado; valor: number; codigo_baixa: number | null; papel: 'devolucao' | 'original'; estornada?: boolean; erro_estorno?: string }

async function estornar(conta: Conta, b: BaixaFeita): Promise<void> {
  if (!b.codigo_baixa) throw new Error('a Omie não devolveu o código da baixa')
  await cancelarBaixaConta(conta, b.lado, b.codigo_baixa)
  // espelho volta ao que a Omie diz agora (status e valor pago)
  try {
    const t = await consultarConta(conta, b.lado, b.codigo)
    const { data: antes } = await sb.from(tabela(b.lado)).select('valor_pago').eq('conta_omie', conta).eq('codigo_lancamento', b.codigo).maybeSingle()
    await sb.from(tabela(b.lado)).update({
      status_titulo: t?.status_titulo || null,
      valor_pago: Math.max(0, Math.round(((Number((antes as any)?.valor_pago) || 0) - b.valor) * 100) / 100),
    }).eq('conta_omie', conta).eq('codigo_lancamento', b.codigo)
  } catch (e) {
    console.warn('[devolucoes] espelho após estorno:', (e as Error).message)
  }
}

export type ResultadoCompensar =
  | { ok: true; valor: number; sobraDevolucao: number; sobraOriginal: number; baixas: BaixaFeita[]; avisos: string[] }
  | { ok: false; erro: string; incerto?: boolean; desfeito: boolean; baixas: BaixaFeita[] }

export async function compensar(args: {
  conta: Conta; lado: Lado; codigoDev: number; originais: number[]; decisaoSobra?: DecisaoSobra | null; autor: string; simular?: boolean
}) {
  const { conta, autor } = args
  const { config, migracaoFaltando } = await lerConfig(conta)
  if (migracaoFaltando) throw new ErroDevolucao(MSG_MIGRACAO, 503)
  if (!config) throw new ErroDevolucao('Configure primeiro a conta corrente "Compensação" desta empresa (botão Configurar).', 409)

  const dev = await lerTitulo(conta, args.lado, args.codigoDev)
  if (!dev || !ehDevolucao(dev.origem)) throw new ErroDevolucao('Título de devolução não encontrado', 404)
  const ladoOrig = ladoDoOriginal(dev.origem)
  const lidos = await lerTitulos(conta, ladoOrig, args.originais)
  const escolhidos = args.originais.map((c) => lidos.find((t) => t.codigo === c)).filter(Boolean) as Titulo[]
  if (escolhidos.length !== args.originais.length) throw new ErroDevolucao('Um dos títulos escolhidos não foi achado no espelho')
  const plano = planoCompensacao(dev, escolhidos)
  if (!plano.ok) throw new ErroDevolucao(plano.erro || 'Plano inválido')
  if (plano.sobraDevolucao > 0 && !args.decisaoSobra) throw new ErroDevolucao('Sobra valor na devolução: escolha crédito para a próxima compra ou devolver em dinheiro')
  if (args.simular) return { ok: true as const, simulacao: true, plano, observacao: observacaoCompensacao(dev, escolhidos), contaCorrente: config }

  const casoId = await garantirCaso(conta, dev)
  // O nº do caso vai na observação das duas baixas: da Omie dá para chegar ao caso no portal.
  const observacao = observacaoCompensacao(dev, escolhidos, casoId)
  const feitas: BaixaFeita[] = []
  const passos: Omit<BaixaFeita, 'codigo_baixa'>[] = [
    ...plano.originais.map((l) => ({ codigo: l.codigo, lado: l.lado, valor: l.valor, papel: 'original' as const })),
    { codigo: plano.devolucao!.codigo, lado: plano.devolucao!.lado, valor: plano.devolucao!.valor, papel: 'devolucao' as const },
  ]
  let falha: { erro: string; incerto: boolean } | null = null
  const avisos: string[] = []
  for (const p of passos) {
    const r: any = await baixarTitulo({ conta, tipo: p.lado, codigoLancamento: p.codigo, codigoContaCorrente: config.codigo, valor: p.valor, observacao })
    if (!r.ok) { falha = { erro: `Título ${p.codigo}: ${r.erro}`, incerto: !!r.incerto }; break }
    if (r.aviso) avisos.push(r.aviso)
    feitas.push({ ...p, codigo_baixa: r.codigoBaixa != null ? Number(r.codigoBaixa) : null })
  }

  const hojeISO = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
  const registrar = async (status: string, erro: string | null) => {
    const { error } = await sb.from(TBL_COMP).insert({
      caso_id: casoId, conta_omie: conta, data_baixa: hojeISO, valor: plano.valor, conta_corrente: config.codigo,
      baixas: feitas, status, erro, observacao, feito_por: autor,
    })
    if (error) console.warn('[devolucoes] registrar compensação:', error.message)
  }

  if (falha) {
    let desfeito = true
    if (falha.incerto) {
      // a Omie pode ter feito a última baixa: não estorna às cegas
      desfeito = false
      await registrar('incerta', `${falha.erro} — sem resposta clara da Omie; confira os títulos lá antes de tentar de novo`)
    } else {
      for (const b of [...feitas].reverse()) {
        try { await estornar(conta, b); b.estornada = true }
        catch (e) { desfeito = false; b.erro_estorno = (e as Error).message }
      }
      await registrar(desfeito ? 'desfeita' : 'erro', falha.erro)
    }
    await sb.from('audit_log').insert({
      user_nome: autor, sistema: 'financeiro', acao: 'compensar_devolucao_falhou', entidade: 'titulo', entidade_id: String(dev.codigo),
      entidade_label: `${dev.origem} ${dev.pessoaNome || ''}`.trim(), detalhes: { conta, erro: falha.erro, incerto: falha.incerto, desfeito, baixas: feitas },
    })
    return { ok: false as const, erro: falha.erro, incerto: falha.incerto, desfeito, baixas: feitas }
  }

  await registrar('aplicada', null)
  const statusCaso: StatusCaso = plano.sobraDevolucao > 0 ? (args.decisaoSobra as StatusCaso) : 'compensado'
  const agora = new Date().toISOString()
  await sb.from(TBL_CASOS).update({ status: statusCaso, decidido_por: autor, decidido_em: agora, atualizado_em: agora }).eq('id', casoId)
  await sb.from('audit_log').insert({
    user_nome: autor, sistema: 'financeiro', acao: 'compensar_devolucao', entidade: 'titulo', entidade_id: String(dev.codigo),
    entidade_label: `${dev.origem} ${dev.pessoaNome || ''}`.trim(),
    detalhes: { conta, valor: plano.valor, conta_corrente: config.codigo, originais: plano.originais, sobra: plano.sobraDevolucao, decisao: args.decisaoSobra || null },
  })
  return { ok: true as const, valor: plano.valor, sobraDevolucao: plano.sobraDevolucao, sobraOriginal: plano.sobraOriginal, baixas: feitas, avisos }
}

// ---------------------------------------------------------------------------------------------------------------
// Títulos zerados com desconto (o jeito antigo) — aba da tela e robô do aviso
// ---------------------------------------------------------------------------------------------------------------
export type Zerado = Titulo & { desconto: number; dataBaixa: string; devolucao: boolean }

export async function titulosZerados(conta: Conta | null, desde?: string): Promise<Zerado[]> {
  const { data: movs, error } = await paginar<any>((de, ate) => {
    let q = sb.from('movimentos_cc')
      .select('conta_omie, codigo_titulo, natureza, data_pagamento, desconto, dd:raw->detalhes->>nDesconto, rd:raw->resumo->>nDesconto')
      .gt('codigo_titulo', 0).or('desconto.gt.0,raw->detalhes->>nDesconto.gt.0,raw->resumo->>nDesconto.gt.0')
    if (conta) q = q.eq('conta_omie', conta)
    if (desde) q = q.gte('data_pagamento', desde)
    return q.order('id').range(de, ate)
  })
  if (error) throw new Error(error.message)
  const agg = new Map<string, { conta: Conta; lado: Lado; codigo: number; desconto: number; data: string }>()
  for (const m of movs) {
    const d = Math.max(Number(m.dd) || 0, Number(m.rd) || 0, Number(m.desconto) || 0)
    if (!(d > 0)) continue
    const lado: Lado = m.natureza === 'P' ? 'pagar' : 'receber'
    const k = `${m.conta_omie}:${lado}:${m.codigo_titulo}`
    const a = agg.get(k) || { conta: m.conta_omie, lado, codigo: Number(m.codigo_titulo), desconto: 0, data: '' }
    a.desconto += d
    if (String(m.data_pagamento || '') > a.data) a.data = String(m.data_pagamento || '')
    agg.set(k, a)
  }
  const out: Zerado[] = []
  for (const c of ['NOVA', 'CASTRO'] as Conta[]) for (const lado of ['pagar', 'receber'] as Lado[]) {
    const itens = [...agg.values()].filter((a) => a.conta === c && a.lado === lado)
    if (!itens.length) continue
    const tits = await lerTitulos(c, lado, itens.map((a) => a.codigo))
    for (const t of tits) {
      const a = itens.find((x) => x.codigo === t.codigo)!
      if (zeradoComDesconto(t.valor, a.desconto)) out.push({ ...t, desconto: Math.round(a.desconto * 100) / 100, dataBaixa: a.data, devolucao: ehDevolucao(t.origem) })
    }
  }
  out.sort((a, b) => b.dataBaixa.localeCompare(a.dataBaixa))
  return out
}

// ---------------------------------------------------------------------------------------------------------------
// Robô: avisa quando um título de devolução (ou o original do mesmo cliente/fornecedor zerado junto) é quitado com
// desconto de 100%. Só olha baixas a partir de AVISO_DESDE (o passado está no levantamento de 08/12/2026).
// ---------------------------------------------------------------------------------------------------------------
const AVISO_DESDE = '2026-12-08'

async function destinatarios(): Promise<string[]> {
  const { data } = await sb.from('portal_permissoes').select('user_id, is_dev, modulos_permitidos')
  const linhas = (data || []) as any[]
  const com = linhas.filter((l) => (l.modulos_permitidos || []).includes('financeiro:devolucoes')).map((l) => l.user_id)
  return com.length ? com : linhas.filter((l) => l.is_dev).map((l) => l.user_id)
}

export async function vigiarDevolucoes(): Promise<{ resumo: string } | { pular: string }> {
  const limite = new Date(Date.now() - 20 * 86400_000).toISOString().slice(0, 10)
  const desde = limite > AVISO_DESDE ? limite : AVISO_DESDE
  const zer = await titulosZerados(null, desde)
  const dev = zer.filter((z) => z.devolucao)
  const alvos = zer.filter((z) => z.devolucao || dev.some((d) => d.conta === z.conta && d.pessoaCodigo != null && d.pessoaCodigo === z.pessoaCodigo && d.lado !== z.lado))
  if (!alvos.length) return { resumo: 'nenhum título de devolução zerado com desconto' }

  const { data: ja, error } = await sb.from(TBL_ALERTA).select('conta_omie, codigo_lancamento')
    .in('codigo_lancamento', alvos.map((a) => a.codigo))
  if (error) {
    if (semTabela(error.message)) return { pular: MSG_MIGRACAO }
    throw new Error(error.message)
  }
  const vistos = new Set((ja || []).map((r: any) => `${r.conta_omie}:${r.codigo_lancamento}`))
  const novos = alvos.filter((a) => !vistos.has(`${a.conta}:${a.codigo}`))
  if (!novos.length) return { resumo: `${alvos.length} já avisado(s)` }

  const { error: e2 } = await sb.from(TBL_ALERTA).upsert(novos.map((a) => ({
    conta_omie: a.conta, codigo_lancamento: a.codigo, lado: a.lado, data_baixa: a.dataBaixa || null, valor: a.valor, desconto: a.desconto,
  })), { onConflict: 'conta_omie,codigo_lancamento', ignoreDuplicates: true })
  if (e2) throw new Error(e2.message)

  const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const total = novos.reduce((s, a) => s + a.valor, 0)
  const titulo = novos.length === 1 ? 'Devolução zerada com desconto' : `${novos.length} títulos de devolução zerados com desconto`
  const descricao = novos.length === 1
    ? `${novos[0].conta} · ${novos[0].pessoaNome || 'sem nome'} · NF ${String(novos[0].nf || '').replace(/^0+/, '') || '—'} · ${brl(novos[0].valor)} foi quitado com desconto de 100%. O certo é compensar com a venda/compra pela conta "Compensação".`
    : `${brl(total)} quitados com desconto de 100% (${[...new Set(novos.map((n) => n.pessoaNome || 'sem nome'))].slice(0, 4).join(', ')}). O certo é compensar pela conta "Compensação".`
  const link = '/financeiro/caixa/devolucoes?aba=zeradas'
  for (const uid of await destinatarios()) {
    await sb.from('portal_notificacoes').insert({ user_id: uid, tipo: 'sistema', titulo, descricao, link })
  }
  return { resumo: `${novos.length} aviso(s) novo(s)` }
}
