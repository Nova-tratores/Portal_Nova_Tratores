// Itens da proposta (tabela proposta_itens — sql/propostas-evolucao.sql, seção 4).
// Uma proposta pode ter vários itens (trator + implemento, 2 modelos…).
// O "Formulario" continua com o CABEÇALHO: 1º item (Marca/Modelo/ficha) e o
// total (Valor_Total) — assim Pedido de Máquinas, Inteligência de Vendas e a
// lista seguem funcionando sem saber que existem itens.
import { supabase } from '@/lib/supabase'

// ---------- dinheiro ----------
// Valor_Total é TEXTO no banco e tem os dois formatos ("17.500,00" e "15500.00").
export function parseValor(val) {
  if (val == null || val === '') return 0
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0
  let str = String(val).replace(/[R$\s]/g, '').trim()
  if (str.includes(',') && str.includes('.')) str = str.replace(/\./g, '').replace(',', '.')
  else if (str.includes(',')) str = str.replace(',', '.')
  const n = parseFloat(str)
  return Number.isNaN(n) ? 0 : n
}
export const formatBRL = (val) =>
  parseValor(val).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const reais = (val) => `R$ ${formatBRL(val)}`

// ---------- ficha técnica por tipo ----------
// chave = como fica no specs (jsonb) do item | cad = coluna do catálogo |
// form = coluna legada no Formulario (cabeçalho) | rotulo = tela e PDF.
export const SPECS = {
  trator: [
    { chave: 'motor', cad: 'motor', form: 'motor_trator', rotulo: 'Motor', pdf: 'MOTOR' },
    { chave: 'bomb_inje', cad: 'bomb_inje', form: 'bomb_inje_trator', rotulo: 'Bomba injetora', pdf: 'BOMBA INJE.' },
    { chave: 'bomb_hidra', cad: 'bomb_hidra', form: 'bomb_hidra_trator', rotulo: 'Bomba hidráulica', pdf: 'BOMBA HIDRA.' },
    { chave: 'embreagem', cad: 'embreagem', form: 'embreagem_trator', rotulo: 'Embreagem', pdf: 'EMBREAGEM' },
    { chave: 'capacit_comb', cad: 'capacit_comb', form: 'capacit_comb_trator', rotulo: 'Cap. comb.', pdf: 'CAPACIDADE COMB.' },
    { chave: 'diant_min_max', cad: 'diant_min_max', form: 'diant_min_max_trator', rotulo: 'Dianteira min/max', pdf: 'DIANT. MIN/MAX' },
    { chave: 'cambio', cad: 'cambio', form: 'cambio_trator', rotulo: 'Câmbio', pdf: 'CAMBIO' },
    { chave: 'reversor', cad: 'reversor', form: 'reversor_trator', rotulo: 'Reversor', pdf: 'REVERSOR' },
    { chave: 'transmissao_diant', cad: 'transmissao_diant', form: 'transmissao_diant_trator', rotulo: 'Trans. diant.', pdf: 'TRANS. DIANT.' },
    { chave: 'transmissao_tras', cad: 'trasmissao_tras', form: 'trasmissao_tras_trator', rotulo: 'Trans. tras.', pdf: 'TRANS. TRAS.' },
    { chave: 'oleo_motor', cad: 'oleo_motor', form: 'oleo_motor_trator', rotulo: 'Óleo motor', pdf: 'OLEO MOTOR' },
    { chave: 'oleo_transmissao', cad: 'oleo_trasmissao', form: 'oleo_trasmissao_trator', rotulo: 'Óleo trans.', pdf: 'OLEO TRANS.' },
    { chave: 'tras_min_max', cad: 'tras_min_max', form: 'tras_min_max_trator', rotulo: 'Traseira min/max', pdf: 'TRAS. MIN/MAX' },
  ],
  autopropelido: [
    { chave: 'motor_auto', cad: 'motor', form: 'motor_auto', rotulo: 'Motor', pdf: 'MOTOR' },
    { chave: 'transmissao_auto', cad: 'transmissao', form: 'transmissao_auto', rotulo: 'Transmissão', pdf: 'TRANSMISSAO' },
    { chave: 'tanque_pulv', cad: 'tanque_pulv', form: 'tanque_pulv_auto', rotulo: 'Tanque pulv. (L)', pdf: 'TANQUE PULV. (L)' },
    { chave: 'tecnologia', cad: 'tecnologia', form: 'tecnologia_auto', rotulo: 'Tecnologia', pdf: 'TECNOLOGIA' },
    { chave: 'telemetria', cad: 'telemetria', form: 'telemetria_auto', rotulo: 'Telemetria', pdf: 'TELEMETRIA' },
    { chave: 'tanque_comb', cad: 'tanque_comb', form: 'tanque_comb_auto', rotulo: 'Tanque comb. (L)', pdf: 'TANQUE COMB. (L)' },
    { chave: 'barra_pulv', cad: 'barra_pulv', form: 'barra_pulv_auto', rotulo: 'Barra pulv. (m)', pdf: 'BARRA PULV. (M)' },
    { chave: 'num_secoes', cad: 'num_secoes', form: 'num_secoes_auto', rotulo: 'Nº seções', pdf: 'N. SECOES' },
    { chave: 'espac_bicos', cad: 'espac_bicos', form: 'espac_bicos_auto', rotulo: 'Espaç. bicos (cm)', pdf: 'ESPAC. BICOS (CM)' },
    { chave: 'vao_livre', cad: 'vao_livre', form: 'vao_livre_auto', rotulo: 'Vão livre (m)', pdf: 'VAO LIVRE (M)' },
    { chave: 'bitola', cad: 'bitola', form: 'bitola_auto', rotulo: 'Bitola (m)', pdf: 'BITOLA (M)' },
  ],
}
export const specsDoTipo = (tipo) => SPECS[tipo] || []
export const TIPOS_ITEM = [
  { v: 'trator', l: 'Trator' },
  { v: 'implemento', l: 'Implemento' },
  { v: 'autopropelido', l: 'Autopropelido' },
]
export const nomeTipo = (t) => TIPOS_ITEM.find(x => x.v === t)?.l || 'Item'

// ---------- item ----------
let seq = 0
const chaveLocal = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`

export function itemVazio(tipo = 'trator') {
  return {
    _k: chaveLocal(), tipo, marca: '', modelo: '', ano: '', finame_ncm: '', descricao: '', imagem: '',
    specs: {}, qtd: 1, valor_unit: 0, desconto_unit: 0, custo_unit: null,
    cad_trator_id: null, equipamento_id: null, cad_auto_id: null,
  }
}

/** Item a partir de um registro do catálogo (cad_trator / Equipamentos / cad_autopropelido). */
export function itemDoCatalogo(tipo, cad, base = itemVazio(tipo)) {
  const specs = {}
  for (const s of specsDoTipo(tipo)) if (cad[s.cad] != null && cad[s.cad] !== '') specs[s.chave] = String(cad[s.cad])
  return {
    ...base, tipo,
    marca: cad.marca || '', modelo: cad.modelo || '', ano: cad.ano != null ? String(cad.ano) : '',
    finame_ncm: String(cad['finame/ncm'] ?? cad.finame ?? '') || '',
    imagem: cad.imagem || '',
    // implemento: a descrição técnica vem da "Configuração padrão (detalhada)" do cadastro
    // (sem ela, a descrição curta). Trator/autopropelido usam a ficha técnica (specs).
    descricao: tipo === 'implemento'
      ? (String(cad.configuracao || '').trim() || String(cad.descricao || '').trim() || base.descricao || '')
      : (base.descricao || ''),
    specs,
    cad_trator_id: tipo === 'trator' ? cad.id ?? null : null,
    equipamento_id: tipo === 'implemento' ? cad.id ?? null : null,
    cad_auto_id: tipo === 'autopropelido' ? cad.id ?? null : null,
  }
}

/** Proposta antiga (sem linhas em proposta_itens) vira 1 item a partir do cabeçalho. */
export function itemDoFormulario(f) {
  const tipo = f.tipo || ((f.motor_auto || f.barra_pulv_auto || f.tanque_pulv_auto) ? 'autopropelido'
    : (f.motor_trator || f.cambio_trator || f.trasmissao_tras_trator) ? 'trator' : 'implemento')
  const specs = {}
  for (const s of specsDoTipo(tipo)) if (f[s.form] != null && f[s.form] !== '') specs[s.chave] = String(f[s.form])
  const qtd = Math.max(1, parseInt(f.Qtd_Eqp) || 1)
  const total = parseValor(f.Valor_Total)
  return {
    ...itemVazio(tipo),
    marca: f.Marca || '', modelo: f.Modelo || '', ano: f.Ano != null ? String(f.Ano) : '',
    finame_ncm: f['Niname/NCM'] != null ? String(f['Niname/NCM']) : '',
    descricao: f.Configuracao || f.Descricao || '',
    imagem: f.Imagem_Equipamento || '', specs, qtd,
    valor_unit: Math.round((total / qtd) * 100) / 100,
  }
}

const num = (v) => { const n = parseValor(v); return Number.isFinite(n) ? n : 0 }
export const totalItem = (it) => (num(it.valor_unit) - num(it.desconto_unit)) * Math.max(0, num(it.qtd))

export function totaisItens(itens) {
  let bruto = 0, desconto = 0, custo = 0, temCusto = false, qtd = 0
  for (const it of itens) {
    const q = Math.max(0, num(it.qtd))
    bruto += num(it.valor_unit) * q
    desconto += num(it.desconto_unit) * q
    qtd += q
    if (it.custo_unit != null && it.custo_unit !== '') { temCusto = true; custo += num(it.custo_unit) * q }
  }
  const liquido = bruto - desconto
  return { bruto, desconto, liquido, qtd, custo: temCusto ? custo : null, margem: temCusto ? liquido - custo : null }
}

/**
 * Campos do cabeçalho (Formulario) que espelham os itens: o 1º item manda na
 * marca/modelo/ficha/foto; Valor_Total = soma líquida (texto "15500.00", igual ao trigger).
 */
export function cabecalhoDosItens(itens) {
  const p = itens[0] || itemVazio()
  const t = totaisItens(itens)
  const cab = {
    tipo: p.tipo,
    Marca: itens.length > 1 ? `${p.marca} +${itens.length - 1}` : p.marca,
    Modelo: itens.length > 1 ? itens.map(i => i.modelo).filter(Boolean).join(' + ') : p.modelo,
    Ano: p.ano ? String(p.ano) : null,
    'Niname/NCM': p.finame_ncm || null,
    Imagem_Equipamento: p.imagem || '',
    Configuracao: p.descricao || null,
    Qtd_Eqp: String(t.qtd || 1),
    Valor_Total: t.liquido.toFixed(2),
    valor_bruto: Number(t.bruto.toFixed(2)),
    desconto_total: Number(t.desconto.toFixed(2)),
    custo_congelado: t.custo == null ? null : Number(t.custo.toFixed(2)),
    margem_prevista: t.margem == null ? null : Number(t.margem.toFixed(2)),
  }
  // ficha técnica legada: zera as duas e preenche a do 1º item
  for (const lista of Object.values(SPECS)) for (const s of lista) cab[s.form] = null
  for (const s of specsDoTipo(p.tipo)) cab[s.form] = p.specs?.[s.chave] ?? null
  return cab
}

// ---------- banco ----------
export async function carregarItens(proposta) {
  if (!proposta?.id) return [itemDoFormulario(proposta || {})]
  const { data, error } = await supabase.from('proposta_itens').select('*')
    .eq('proposta_id', proposta.id).order('ordem').order('id')
  if (error || !data?.length) return [itemDoFormulario(proposta)]
  return data.map(r => ({
    _k: `db${r.id}`, tipo: r.tipo === 'outro' ? 'implemento' : r.tipo,
    marca: r.marca || '', modelo: r.modelo || '', ano: r.ano || '', finame_ncm: r.finame_ncm || '',
    descricao: r.descricao || '', imagem: r.imagem || '', specs: r.specs || {},
    qtd: Number(r.qtd) || 1, valor_unit: Number(r.valor_unit) || 0, desconto_unit: Number(r.desconto_unit) || 0,
    custo_unit: r.custo_unit == null ? null : Number(r.custo_unit),
    cad_trator_id: r.cad_trator_id, equipamento_id: r.equipamento_id, cad_auto_id: r.cad_auto_id,
  }))
}

/** Regrava os itens da proposta (apaga e insere de novo, na ordem da tela). */
export async function salvarItens(propostaId, itens) {
  const linhas = itens.map((it, i) => ({
    proposta_id: propostaId, ordem: i + 1, tipo: it.tipo,
    cad_trator_id: it.cad_trator_id ?? null, equipamento_id: it.equipamento_id ?? null, cad_auto_id: it.cad_auto_id ?? null,
    marca: it.marca || null, modelo: it.modelo || null, ano: it.ano ? String(it.ano) : null,
    finame_ncm: it.finame_ncm ? String(it.finame_ncm) : null, descricao: it.descricao || null,
    imagem: it.imagem || null, specs: it.specs && Object.keys(it.specs).length ? it.specs : null,
    qtd: Math.max(1, num(it.qtd) || 1), valor_unit: num(it.valor_unit), desconto_unit: num(it.desconto_unit),
    custo_unit: it.custo_unit == null || it.custo_unit === '' ? null : num(it.custo_unit),
  }))
  const del = await supabase.from('proposta_itens').delete().eq('proposta_id', propostaId)
  if (del.error) return { ok: false, erro: del.error.message }
  const ins = await supabase.from('proposta_itens').insert(linhas)
  if (ins.error) return { ok: false, erro: ins.error.message }
  return { ok: true }
}

/** O que falta para a proposta poder ser salva (vazio = pode salvar). */
export function conferirItens(itens) {
  const erros = []
  if (!itens.length) erros.push('Coloque pelo menos 1 item na proposta.')
  itens.forEach((it, i) => {
    const n = itens.length > 1 ? ` (item ${i + 1})` : ''
    if (!String(it.modelo || '').trim()) erros.push(`Falta o modelo${n}.`)
    if (!(num(it.valor_unit) > 0)) erros.push(`Falta o valor${n}.`)
    if (num(it.desconto_unit) > num(it.valor_unit)) erros.push(`Desconto maior que o valor${n}.`)
  })
  return erros
}
