// PDF da proposta comercial (o que vai para o cliente).
// Saiu de dentro do EditModal para ser usado também pelo "Enviar ao cliente".
//   1 item  -> o layout de sempre (foto grande + ficha + condições).
//   2+ itens -> um bloco por item (foto menor + ficha) + tabela de preços.
import jsPDF from 'jspdf'
import QRCode from 'qrcode'
import { supabase } from '@/lib/supabase'
import { dataExtenso, desenharBlocoAssinatura, desenharRodape, validarDadosAssinatura } from './pdf-assinatura'
import { desenharCampo, desenharBlocoTexto } from './pdf-caber'
import { specsDoTipo, totaisItens, totalItem, formatBRL, nomeTipo, parseValor } from './itens'

const ENTREGA_TXT = { FOB: 'FOB (CLIENTE RETIRA)', CIF: 'CIF (ENTREGA NA PROPRIEDADE)' }
export const textoEntrega = (t) => ENTREGA_TXT[t] || ''

// ---------- dados de fora (vendedor, empresa, imagens) ----------
const dimensoes = (url) => new Promise((resolve) => {
  const img = new Image()
  img.onload = () => resolve({ width: img.width, height: img.height })
  img.onerror = () => resolve({ width: 100, height: 50 })
  img.src = url
})

const imagemComoDataUrl = (url) => new Promise((resolve) => {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    try {
      const c = document.createElement('canvas')
      c.width = img.naturalWidth; c.height = img.naturalHeight
      c.getContext('2d').drawImage(img, 0, 0)
      resolve({ dataUrl: c.toDataURL('image/png'), largura: img.naturalWidth, altura: img.naturalHeight })
    } catch { resolve(null) }
  }
  img.onerror = () => resolve(null)
  img.src = url
})

/** Vendedor da proposta + dados da empresa. Lança com mensagem clara se faltar algo. */
export async function carregarDadosAssinatura(vendedorId) {
  const vid = vendedorId ? Number(vendedorId) : null
  let vendedor = null
  if (vid) {
    const { data, error } = await supabase.from('vendedores')
      .select('id, nome, carimbo_nome, carimbo_cargo, carimbo_telefone, assinatura_url').eq('id', vid).maybeSingle()
    if (error) throw new Error('Erro ao ler o vendedor: ' + error.message)
    vendedor = data
  }
  const { data: config, error: errCfg } = await supabase.from('Configuracoes')
    .select('razao_social, cnpj, ie, endereco, telefone').eq('id', 1).maybeSingle()
  if (errCfg) throw new Error('Erro ao ler Configuracoes: ' + errCfg.message)
  const erros = validarDadosAssinatura(vendedor, config)
  if (erros.length) throw new Error(erros.join('\n'))
  let imagemVendedor = null
  if (vendedor?.assinatura_url) {
    imagemVendedor = await imagemComoDataUrl(vendedor.assinatura_url)
    if (!imagemVendedor && !(vendedor.carimbo_nome || '').trim()) {
      throw new Error('Não consegui carregar a imagem de assinatura do vendedor ' + (vendedor.nome || '') + ' — tente de novo.')
    }
  }
  return { vendedor, config, imagemVendedor }
}

// ---------- pedaços comuns ----------
function cabecalho(doc, f, qr) {
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setFillColor(239, 68, 68); doc.rect(0, 0, pageWidth, 20, 'F')
  doc.setTextColor(255); doc.setFontSize(14); doc.setFont('helvetica', 'bold')
  doc.text('NOVA TRATORES MAQUINAS AGRICOLAS LTDA.', margin, 12)
  doc.setFontSize(8); doc.text('CONCESSIONARIA AUTORIZADA', margin, 17)
  doc.setTextColor(0); doc.setFontSize(11)
  doc.text(`PROPOSTA COMERCIAL | N ${f.id || ''}`, margin, 28)
  doc.setFontSize(8); doc.text(`DATA: ${new Date().toLocaleDateString('pt-BR')}`, margin, 32)
  doc.addImage(qr, 'PNG', pageWidth - margin - 15, 18, 15, 15)
  doc.setFontSize(5); doc.text('CONTATO', pageWidth - margin - 15, 34)
  doc.setDrawColor(0); doc.setLineWidth(0.4)
}

function caixaCliente(doc, f, y) {
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  const innerWidth = pageWidth - margin * 2
  const col2X = pageWidth / 2 + 10
  const xEsq = margin + 5
  const largEsq = col2X - xEsq - 4
  const largDir = pageWidth - margin - 3 - col2X
  doc.rect(margin, y, innerWidth, 32)
  doc.setFontSize(8.5)
  const nome = desenharCampo(doc, { rotulo: 'CLIENTE:', valor: (f.Cliente || '').toUpperCase(), x: xEsq, y: y + 7, largura: largEsq, fonte: 8.5, minFonte: 7, maxLinhas: 2 })
  const off = nome.yFinal - (y + 7)
  const s = { x: xEsq, largura: largEsq, fonte: 8.5, minFonte: 6.5, negritoRotulo: false }
  desenharCampo(doc, { ...s, rotulo: 'CPF/CNPJ:', valor: f['Cpf/Cpnj'] || '', y: y + 13 + off })
  desenharCampo(doc, { ...s, rotulo: 'I.E./MUN.:', valor: f['inscricao_esta/mun'] || '', y: y + 19 + off })
  desenharCampo(doc, { ...s, rotulo: 'CEP:', valor: f.cep || '', y: y + 25 + off })
  const d = { x: col2X, largura: largDir, fonte: 8.5, minFonte: 6.5, negritoRotulo: false }
  desenharCampo(doc, { ...d, rotulo: 'CIDADE:', valor: f.Cidade || '', y: y + 7 })
  desenharCampo(doc, { ...d, rotulo: 'BAIRRO:', valor: f.Bairro || '', y: y + 13 })
  desenharCampo(doc, { ...d, rotulo: 'ENDERECO:', valor: f.End_Entrega || '', y: y + 19, maxLinhas: 3 })
  return y + 32
}

/** Ficha técnica em 2 colunas, até `limite`. Devolve a baseline da última linha. */
function fichaTecnica(doc, item, { x1, x2, larg1, larg2, y, limite, fonte = 7.5 }) {
  const specs = specsDoTipo(item.tipo).map(s => [s.pdf, item.specs?.[s.chave]])
  const metade = Math.ceil(specs.length / 2)
  const coluna = (campos, x, largura) => {
    let yy = y
    campos.forEach(([rotulo, valor], i) => {
      const restantes = campos.length - 1 - i
      const cabe2 = yy + 3.2 + restantes * 5 <= limite
      const r = desenharCampo(doc, { rotulo: `${rotulo}:`, valor: String(valor || '---'), x, y: yy, largura, fonte, minFonte: 6, maxLinhas: cabe2 ? 2 : 1 })
      yy = r.yFinal + 5
    })
    return yy - 5
  }
  return Math.max(coluna(specs.slice(0, metade), x1, larg1), coluna(specs.slice(metade), x2, larg2))
}

function faixaFlat(doc, y) {
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setFillColor(250, 250, 210); doc.rect(margin, y, pageWidth - margin * 2, 8, 'F')
  doc.line(margin, y + 8, pageWidth - margin, y + 8)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5)
  doc.text('CASO SEJA FINANCIADO TAXA FLAT POR CONTA DO CLIENTE', pageWidth / 2, y + 5.5, { align: 'center' })
  return y + 8
}

/** Caixa de valor + condições. Devolve o y de baixo. */
function caixaCondicoes(doc, f, totais, y, { comValor = true } = {}) {
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  const innerWidth = pageWidth - margin * 2
  const col2X = pageWidth / 2 + 10
  const xEsq = margin + 5
  const largEsq = col2X - xEsq - 4
  const largDir = pageWidth - margin - 3 - col2X
  // `y` já é embaixo da faixa amarela: a 1ª linha fica 7 mm abaixo
  let yEsq = y + 7
  doc.setFontSize(9); doc.setFont('helvetica', 'normal')
  if (comValor) {
    desenharCampo(doc, { rotulo: 'VALOR TOTAL:', valor: `R$ ${formatBRL(totais.liquido)}`, x: xEsq, y: yEsq, largura: largEsq, fonte: 9, minFonte: 7, negritoRotulo: false })
    if (totais.desconto > 0) {
      yEsq += 4.5
      doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(90)
      doc.text(`(PRECO CHEIO R$ ${formatBRL(totais.bruto)} - DESCONTO R$ ${formatBRL(totais.desconto)})`, xEsq, yEsq)
      doc.setTextColor(0)
    }
    yEsq += 6.5
  }
  desenharCampo(doc, { valor: dataExtenso(f.criado_em || f.created_at), x: xEsq, y: yEsq, largura: largEsq, fonte: 9, minFonte: 7 })
  let ultima = yEsq
  const entrega = textoEntrega(f.tipo_entrega)
  if (entrega) {
    yEsq += 6
    desenharCampo(doc, { rotulo: 'ENTREGA:', valor: entrega, x: xEsq, y: yEsq, largura: largEsq, fonte: 8.5, minFonte: 7, negritoRotulo: true })
    ultima = yEsq
  }
  if (f.validade && f.validade !== 'Sem validade') {
    yEsq += 6
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(180, 83, 9)
    doc.text(`ESTA PROPOSTA E VALIDA POR ${f.validade} DIAS.`, xEsq, yEsq)
    doc.setTextColor(0, 0, 0)
    ultima = yEsq
  }

  let yDir = y + 7
  const prazo = String(f.Prazo_Entrega ?? '').trim()
  if (prazo && prazo !== '0') {
    const soNumero = /^\d+$/.test(prazo)
    desenharCampo(doc, { rotulo: 'PRAZO ENTREGA:', valor: `${prazo}${soNumero ? ' DIAS' : ''}`, x: col2X, y: yDir, largura: largDir, fonte: 9, minFonte: 7, negritoRotulo: false })
    yDir += 7
  }
  doc.setFontSize(9); doc.setFont('helvetica', 'bold')
  const labelCond = 'CONDICOES: '
  doc.text(labelCond, col2X, yDir)
  const condW = doc.getTextWidth(labelCond)
  const cond = desenharBlocoTexto(doc, { texto: f.Condicoes || '', x: col2X + condW, y: yDir, largura: (pageWidth - margin - 3) - (col2X + condW), alturaMax: 14, fonte: 9, minFonte: 6 })
  ultima = Math.max(ultima, cond.yFinal)
  const altura = Math.min(48, ultima + 4 - y)
  doc.rect(margin, y, innerWidth, altura)
  return y + altura
}

function faixaObs(doc, obs, y) {
  if (!obs) return y
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  const innerWidth = pageWidth - margin * 2
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5)
  const n = Math.min(8, doc.splitTextToSize(obs, innerWidth - 10).length)
  const altura = 10 + n * 3.8
  doc.rect(margin, y, innerWidth, altura)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8)
  doc.text('OBSERVAÇÕES:', margin + 5, y + 5)
  desenharBlocoTexto(doc, { texto: obs, x: margin + 5, y: y + 9.5, largura: innerWidth - 10, alturaMax: altura - 9.5 - 2, fonte: 8.5, minFonte: 6.5 })
  return y + altura
}

// ---------- 1 item: layout de sempre ----------
async function montarUmItem(f, item, totais, obs, ass, qr, reducaoFoto) {
  const doc = new jsPDF()
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  const innerWidth = pageWidth - margin * 2
  const temSpecs = specsDoTipo(item.tipo).length > 0
  const FOTO_MAX = temSpecs ? 60 : 95, FOTO_MIN = temSpecs ? 30 : 45
  cabecalho(doc, f, qr)
  let y = caixaCliente(doc, f, 38)

  const imgBox = Math.max(FOTO_MIN, FOTO_MAX - reducaoFoto)
  doc.rect(margin, y, innerWidth, imgBox)
  if (item.imagem) {
    const d = await dimensoes(item.imagem)
    const ratio = d.width / d.height
    let w = 170, h = w / ratio
    if (h > imgBox - 8) { h = imgBox - 8; w = h * ratio }
    doc.addImage(item.imagem, 'JPEG', (pageWidth - w) / 2, y + 4, w, h)
  }
  y += imgBox

  const col2X = pageWidth / 2 + 10
  const xEsq = margin + 5
  const largEsq = col2X - xEsq - 4
  const largDir = pageWidth - margin - 3 - col2X
  const techMax = temSpecs ? 80 : 45
  let alturaTech = techMax
  doc.setFontSize(8.5); doc.setFont('helvetica', 'bold')
  const cab = { x: xEsq, largura: largEsq, fonte: 8.5, minFonte: 6.5, negritoValor: true }
  desenharCampo(doc, { ...cab, rotulo: 'MARCA:', valor: item.marca || '', y: y + 7 })
  desenharCampo(doc, { ...cab, rotulo: 'MODELO:', valor: item.modelo || '', y: y + 13 })
  desenharCampo(doc, { ...cab, rotulo: 'ANO:', valor: item.ano || '', y: y + 19 })
  const fin = desenharCampo(doc, { x: col2X, largura: largDir, fonte: 8.5, minFonte: 6.5, negritoValor: true, maxLinhas: 3, rotulo: 'FINAME/NCM:', valor: item.finame_ncm || '', y: y + 7 })
  desenharCampo(doc, { x: col2X, largura: largDir, fonte: 8.5, minFonte: 6.5, negritoValor: true, rotulo: 'QTD:', valor: String(item.qtd || 1), y: Math.max(y + 13, fin.yFinal + 5) })
  doc.setFontSize(8.5); doc.setFont('helvetica', 'bold')
  doc.text(item.tipo === 'autopropelido' ? 'ESPECIFICACOES DO PULVERIZADOR:' : 'CONFIGURACAO TECNICA:', margin + 5, y + 27)
  if (temSpecs) {
    const colTech2 = pageWidth / 2 + 5
    const fim = fichaTecnica(doc, item, { x1: xEsq, x2: colTech2, larg1: colTech2 - xEsq - 3, larg2: pageWidth - margin - 3 - colTech2, y: y + 33, limite: y + techMax - 2 })
    alturaTech = Math.min(techMax, fim + 4 - y)
  } else {
    desenharBlocoTexto(doc, { texto: item.descricao || '', x: xEsq, y: y + 32, largura: innerWidth - 10, alturaMax: techMax - 32 - 3, fonte: 8.5, minFonte: 6 })
  }
  doc.rect(margin, y, innerWidth, alturaTech)
  y = faixaFlat(doc, y + alturaTech)
  y = caixaCondicoes(doc, f, totais, y)
  y = faixaObs(doc, obs, y)
  desenharBlocoAssinatura(doc, { proposta: f, vendedor: ass.vendedor, config: ass.config, imagemVendedor: ass.imagemVendedor, semData: true, y })
  desenharRodape(doc, { config: ass.config, propostaId: f.id })
  return doc
}

// ---------- 2+ itens ----------
async function montarVariosItens(f, itens, totais, obs, ass, qr) {
  const doc = new jsPDF()
  const margin = 15
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const innerWidth = pageWidth - margin * 2
  const limitePagina = pageHeight - 18
  cabecalho(doc, f, qr)
  let y = caixaCliente(doc, f, 38) + 3

  for (let i = 0; i < itens.length; i++) {
    const it = itens[i]
    const temSpecs = specsDoTipo(it.tipo).length > 0
    const alturaMax = temSpecs ? 78 : 50
    if (y + Math.min(alturaMax, 50) > limitePagina) { doc.addPage(); y = 15 }
    const yIni = y
    // faixa do título do item
    doc.setFillColor(244, 244, 245); doc.rect(margin, y, innerWidth, 7, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(0)
    doc.text(`ITEM ${i + 1} - ${nomeTipo(it.tipo).toUpperCase()}`, margin + 4, y + 4.8)
    y += 7
    // foto à esquerda (até 55 x 38 mm)
    const fotoW = 55, fotoH = 38
    if (it.imagem) {
      const d = await dimensoes(it.imagem)
      const ratio = d.width / d.height
      let w = fotoW, h = w / ratio
      if (h > fotoH) { h = fotoH; w = h * ratio }
      doc.addImage(it.imagem, 'JPEG', margin + 3 + (fotoW - w) / 2, y + 3, w, h)
    }
    const xDados = it.imagem ? margin + fotoW + 8 : margin + 5
    const largDados = pageWidth - margin - 3 - xDados
    const c = { x: xDados, largura: largDados, fonte: 8.5, minFonte: 6.5, negritoValor: true }
    let yy = desenharCampo(doc, { ...c, rotulo: 'MARCA/MODELO:', valor: `${it.marca || ''} ${it.modelo || ''}`.trim(), y: y + 7, maxLinhas: 2 }).yFinal
    yy = desenharCampo(doc, { ...c, rotulo: 'ANO:', valor: it.ano || '---', y: yy + 5.5 }).yFinal
    yy = desenharCampo(doc, { ...c, rotulo: 'FINAME/NCM:', valor: it.finame_ncm || '---', y: yy + 5.5, maxLinhas: 2 }).yFinal
    yy = desenharCampo(doc, { ...c, rotulo: 'QUANTIDADE:', valor: String(it.qtd || 1), y: yy + 5.5 }).yFinal
    let fim = it.imagem ? Math.max(y + 3 + fotoH, yy) : yy
    if (temSpecs) {
      const colTech2 = pageWidth / 2 + 5
      const xEsq = margin + 5
      fim = fichaTecnica(doc, it, { x1: xEsq, x2: colTech2, larg1: colTech2 - xEsq - 3, larg2: pageWidth - margin - 3 - colTech2, y: fim + 6, limite: yIni + alturaMax - 2, fonte: 7 })
    } else if (it.descricao) {
      fim = desenharBlocoTexto(doc, { texto: it.descricao, x: margin + 5, y: fim + 6, largura: innerWidth - 10, alturaMax: yIni + alturaMax - fim - 8, fonte: 8, minFonte: 6 }).yFinal
    }
    y = fim + 4
    doc.rect(margin, yIni, innerWidth, y - yIni)
    y += 2
  }

  // tabela de preços
  const linhas = itens.length + 2
  if (y + linhas * 6 + 8 > limitePagina) { doc.addPage(); y = 15 }
  const cols = [
    { t: 'ITEM', x: margin + 3, w: 78, a: 'left' },
    { t: 'QTD', x: margin + 92, a: 'right' },
    { t: 'VALOR UNIT.', x: margin + 122, a: 'right' },
    { t: 'DESCONTO', x: margin + 148, a: 'right' },
    { t: 'TOTAL', x: pageWidth - margin - 3, a: 'right' },
  ]
  const yTab = y
  doc.setFillColor(39, 39, 42); doc.rect(margin, y, innerWidth, 7, 'F')
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5)
  cols.forEach(c => doc.text(c.t, c.x, y + 4.8, { align: c.a }))
  doc.setTextColor(0); y += 7
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8)
  itens.forEach((it, i) => {
    const desc = parseValor(it.desconto_unit) * (parseValor(it.qtd) || 1)
    const nome = doc.splitTextToSize(`${i + 1}. ${it.marca || ''} ${it.modelo || ''}`.trim(), cols[0].w)[0]
    doc.text(nome, cols[0].x, y + 4.5)
    doc.text(String(it.qtd || 1), cols[1].x, y + 4.5, { align: 'right' })
    doc.text(`R$ ${formatBRL(it.valor_unit)}`, cols[2].x, y + 4.5, { align: 'right' })
    doc.text(desc > 0 ? `- R$ ${formatBRL(desc)}` : '---', cols[3].x, y + 4.5, { align: 'right' })
    doc.text(`R$ ${formatBRL(totalItem(it))}`, cols[4].x, y + 4.5, { align: 'right' })
    y += 6.5
    doc.setDrawColor(220); doc.line(margin, y, pageWidth - margin, y); doc.setDrawColor(0)
  })
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5)
  doc.text('VALOR TOTAL DA PROPOSTA', cols[0].x, y + 5.5)
  doc.setTextColor(200, 30, 30)
  doc.text(`R$ ${formatBRL(totais.liquido)}`, cols[4].x, y + 5.5, { align: 'right' })
  doc.setTextColor(0); y += 8
  doc.rect(margin, yTab, innerWidth, y - yTab)

  if (y + 8 + 34 > limitePagina) { doc.addPage(); y = 15 }
  y = faixaFlat(doc, y)
  y = caixaCondicoes(doc, f, totais, y, { comValor: false })
  if (obs && y + 20 > limitePagina) { doc.addPage(); y = 15 }
  y = faixaObs(doc, obs, y)
  desenharBlocoAssinatura(doc, { proposta: f, vendedor: ass.vendedor, config: ass.config, imagemVendedor: ass.imagemVendedor, semData: true, y })
  desenharRodape(doc, { config: ass.config, propostaId: f.id })
  return doc
}

/**
 * Gera o jsPDF da proposta. Lança Error (mensagem para o usuário) se faltar
 * vendedor/carimbo/dados da empresa.
 */
export async function gerarPdfProposta({ proposta, itens, obsPagamento = '' }) {
  const ass = await carregarDadosAssinatura(proposta.vendedor_id)
  const qr = await QRCode.toDataURL(`https://wa.me/5514998189779?text=Ola, sobre a proposta n${proposta.id}`)
  const totais = totaisItens(itens)
  const obs = String(obsPagamento || '').trim()
  if (itens.length > 1) return montarVariosItens(proposta, itens, totais, obs, ass, qr)
  // 1 item: foto grande; se a assinatura cair na página 2, encolhe a foto de 5 em 5 mm.
  let doc = await montarUmItem(proposta, itens[0], totais, obs, ass, qr, 0)
  const temSpecs = specsDoTipo(itens[0].tipo).length > 0
  const [MAX, MIN] = temSpecs ? [60, 30] : [95, 45]
  for (let r = 5; doc.getNumberOfPages() > 1 && MAX - r >= MIN; r += 5) {
    doc = await montarUmItem(proposta, itens[0], totais, obs, ass, qr, r)
  }
  return doc
}

export const nomeArquivoPdf = (p) => `Proposta_${p.id}_${String(p.Cliente || 'NovaTratores').replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40)}.pdf`
