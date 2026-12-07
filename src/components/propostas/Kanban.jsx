'use client'
import { useEffect, useRef, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAuth } from '@/lib/auth/client'
import { Search, X, Printer, AlertTriangle } from 'lucide-react'
import { gerarPdfLista, hojeISO } from '@/lib/propostas/pdf-lista'
import { useAuditLog } from '@/hooks/useAuditLog'
import MotivoPerdaModal, { STATUS_PERDIDO } from './MotivoPerdaModal'
import GraficosProblemas from './GraficosProblemas'

// `nome` = valor real gravado no banco (não mexer). `label` = como aparece pro usuário (padronizado).
// `pdf` = as MESMAS cores (RGB) pro PDF: fill/text = selo do status; linha = tom claro da etapa na linha inteira.
const COLUNAS = [
  { nome: 'Enviar Proposta', label: 'Enviar proposta', cor: 'kb-st bg-red-100 text-red-700', pdf: { fill: [254, 226, 226], text: [185, 28, 28], linha: [254, 242, 242] } },
  { nome: 'AGUARDANDO RESPOSTA CLIENTE', label: 'Aguardando resposta cliente', cor: 'kb-st bg-amber-100 text-amber-700', pdf: { fill: [254, 243, 199], text: [180, 83, 9], linha: [255, 251, 235] } },
  { nome: 'AGUARDANDO RESPOSTA BANCO', label: 'Aguardando resposta banco', cor: 'kb-st bg-violet-100 text-violet-700', pdf: { fill: [237, 233, 254], text: [109, 40, 217], linha: [245, 243, 255] } },
  { nome: 'Concluida-Vendido', label: 'Concluída - vendido', cor: 'kb-st bg-emerald-100 text-emerald-700', pdf: { fill: [209, 250, 229], text: [4, 120, 87], linha: [236, 253, 245] } },
  { nome: 'Concluida- Não vendido.', label: 'Concluída - não vendido', cor: 'kb-st bg-zinc-100 text-zinc-800', pdf: { fill: [244, 244, 245], text: [82, 82, 91], linha: [250, 250, 250] } }
]

const statusLabel = (nome) => COLUNAS.find(c => c.nome === nome)?.label || nome

// Status considerados "em aberto" (não concluídos)
const STATUS_ABERTO = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO']
// Em negociação = em aberto E mudou de fase nos últimos 30 dias. Mais que isso
// sem mexer = parada: não entra nos números de negociação nem na previsão.
const DIAS_ATIVA = 30
const hojeISO_ = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
const emAberto = (c) => STATUS_ABERTO.includes(c.status)
const parada = (c) => emAberto(c) && Number(c.dias_na_fase) > DIAS_ATIVA
const ativa = (c) => emAberto(c) && !parada(c)
const contatoAtrasado = (c) => emAberto(c) && c.proximo_contato && c.proximo_contato < hojeISO_()
const fmtDia = (iso) => { if (!iso) return ''; const [, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}` }

// Nome em CAIXA ALTA (como vem do Omie) -> "Luis Aparecido Ferreira" só para mostrar.
const MINUSC = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])
function nomeBonito(s) {
  const t = String(s || '').trim()
  if (!t || t !== t.toUpperCase()) return t
  return t.toLowerCase().split(/\s+/).map((w, i) => (i > 0 && MINUSC.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

/**
 * Converte qualquer valor monetário para número.
 * Aceita: "15000", "15.000,00", "15000.50", "R$ 1.500", null, undefined, etc.
 */
function parseValor(val) {
  if (val == null || val === '') return 0
  if (typeof val === 'number') return val
  let str = String(val).replace(/[R$\s]/g, '').trim()
  // Se tem vírgula E ponto → formato BR "15.000,50" → remove pontos, troca vírgula
  if (str.includes(',') && str.includes('.')) {
    str = str.replace(/\./g, '').replace(',', '.')
  }
  // Se tem só vírgula → "1500,50" → troca vírgula por ponto
  else if (str.includes(',')) {
    str = str.replace(',', '.')
  }
  const n = parseFloat(str)
  return isNaN(n) ? 0 : n
}

function formatBRL(val) {
  return parseValor(val).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Aging: "hoje" / "3 dias". Acima de 15 dias fica vermelho (proposta esquecida).
function agingTexto(dias) {
  const d = Number(dias)
  if (!Number.isFinite(d) || d <= 0) return 'hoje'
  return `${d} dia${d !== 1 ? 's' : ''}`
}
function agingCor(dias) {
  const d = Number(dias)
  if (d > 15) return 'text-red-600 font-bold'
  if (d > 7) return 'text-amber-600 font-semibold'
  return 'text-zinc-700'
}

// Termômetro (0-100). Se o usuário não definiu (null), usa a probabilidade da fase como padrão.
function termoValor(c) {
  if (c.termometro != null && c.termometro !== '') return Number(c.termometro)
  return Math.round((Number(c.probabilidade) || 0) * 100)
}
function termoCor(v) {
  if (v >= 60) return 'bg-emerald-500'
  if (v >= 30) return 'bg-amber-500'
  return 'bg-sky-500'
}
function fmtData(iso) {
  if (!iso) return '—'
  try { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso)) }
  catch { return '—' }
}

// Barra de termômetro (% preenchido). Read-only no Kanban.
function TermoBar({ v }) {
  return (
    <div className="flex items-center gap-2 min-w-[90px]">
      <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden">
        <div className={`h-full ${termoCor(v)}`} style={{ width: `${Math.max(0, Math.min(100, v))}%` }} />
      </div>
      <span className="text-xs font-semibold text-zinc-800 w-8 text-right">{v}%</span>
    </div>
  )
}

// Atalhos de cobrança: o que precisa de alguém agir.
const FILTRO_ALERTA = {
  semContato: (c) => emAberto(c) && !c.proximo_contato,
  atrasado: contatoAtrasado,
  semMotivo: (c) => c.status === 'Concluida- Não vendido.' && !c.motivo_perda_id,
}
const ROTULO_ALERTA = { parada30: 'Paradas +30 dias', semContato: 'Sem próximo contato', atrasado: 'Contato atrasado', semMotivo: 'Perdidas sem motivo', ativa: 'Em negociação (andaram em 30 dias)', vend30: 'Vendidas nos últimos 30 dias' }
// Filtros dos números do topo (não aparecem como "precisa de atenção")
const FILTRO_NUMERO = { ativa, parada30: parada, vend30: (c) => c.status === 'Concluida-Vendido' && Number(c.dias_na_fase) <= DIAS_ATIVA }

// Janela com as propostas de uma barra dos gráficos: clicar numa abre a proposta.
function JanelaLista({ janela, onFechar, onAbrir }) {
  const lista = [...janela.propostas].sort((a, b) => (Number(b.dias_na_fase) || 0) - (Number(a.dias_na_fase) || 0))
  const total = lista.reduce((s, c) => s + parseValor(c.Valor_Total), 0)
  return (
    <div className="fixed inset-0 bg-black/50 z-[3000] flex items-center justify-center p-3" onClick={e => { if (e.target === e.currentTarget) onFechar() }}>
      <div className="bg-white w-full max-w-[760px] max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center gap-3">
          <div className="min-w-0">
            <div className="text-[16px] font-semibold text-zinc-900 truncate">{janela.titulo}</div>
            <div className="text-[12.5px] text-zinc-800">{lista.length} proposta{lista.length !== 1 ? 's' : ''} · R$ {formatBRL(total)} · clique numa para abrir</div>
          </div>
          {janela.filtrar && <button onClick={() => { janela.filtrar(); onFechar() }} className="ml-auto px-3 py-2 rounded-lg border border-zinc-200 text-[13px] text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer">Filtrar a lista</button>}
          <button onClick={onFechar} className={`${janela.filtrar ? '' : 'ml-auto'} w-9 h-9 rounded-lg text-zinc-700 hover:bg-zinc-100 hover:text-red-600 flex items-center justify-center cursor-pointer`} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto divide-y divide-zinc-100">
          {lista.map(c => (
            <button key={c.id} onClick={() => onAbrir(c)} className="w-full text-left px-5 py-2.5 hover:bg-red-50/50 grid grid-cols-[52px_1fr_auto] gap-3 items-center cursor-pointer">
              <span className="justify-self-start inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-bold tabular-nums text-[13px]">{c.id}</span>
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-zinc-900 truncate">{nomeBonito(c.Cliente) || 'Sem nome'}</span>
                <span className="block text-[12px] text-zinc-800 truncate">{[`${c.Marca || ''} ${c.Modelo || ''}`.trim(), nomeBonito(c.vendedor_nome) || 'sem vendedor', statusLabel(c.status)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="text-right">
                <span className="block text-[14px] font-semibold text-zinc-900 tabular-nums whitespace-nowrap">R$ {formatBRL(c.Valor_Total)}</span>
                <span className={`block text-[12px] ${agingCor(c.dias_na_fase)}`}>parada há {agingTexto(c.dias_na_fase)}</span>
              </span>
            </button>
          ))}
          {!lista.length && <div className="p-8 text-center text-zinc-700 text-sm">Nenhuma proposta.</div>}
        </div>
      </div>
    </div>
  )
}

const TH = 'text-left px-4 py-3 text-[12.5px] font-semibold text-zinc-800 whitespace-nowrap'

// Um número do resumo: valor grande primeiro, rótulo e explicação embaixo.
// Com onClick vira atalho de filtro (fica marcado quando ativo).
// Conta de onde estava até o valor novo (0,7 s). Sem animação para quem pediu menos movimento.
function useContador(alvo) {
  const [mostrado, setMostrado] = useState(0)
  const atual = useRef(0)
  useEffect(() => {
    const de = atual.current
    const reduzir = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const t0 = performance.now()
    const passo = (t) => {
      const k = reduzir ? 1 : Math.min(1, (t - t0) / 700)
      const v = de + (alvo - de) * (1 - Math.pow(1 - k, 3))
      atual.current = v
      setMostrado(v)
      if (k < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [alvo])
  return mostrado
}

function Numero({ titulo, valor, sub, destaque = false, alerta = false, ativo = false, onClick, indice = 0 }) {
  const Tag = onClick ? 'button' : 'div'
  const contado = useContador(valor)
  return (
    <Tag onClick={onClick} style={{ animationDelay: `${indice * 70}ms` }} aria-pressed={onClick ? ativo : undefined} title={onClick ? (ativo ? 'Clique para tirar o filtro' : 'Clique para ver estas propostas na lista') : undefined}
      className={`anim-entrar group text-left bg-white border rounded-xl px-4 py-3.5 transition-all ${onClick ? 'cursor-pointer hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5' : ''} ${ativo ? 'border-zinc-900 ring-1 ring-zinc-900' : 'border-zinc-200'}`}>
      <div className={`text-[22px] font-bold tabular-nums leading-tight ${destaque ? 'text-red-600' : alerta ? 'text-amber-600' : 'text-zinc-900'}`}>R$ {formatBRL(contado)}</div>
      <div className="text-[13px] font-semibold text-zinc-700 mt-0.5">{titulo}</div>
      <div className="text-[12px] text-zinc-800 leading-snug">{sub}</div>
      {onClick && (
        <div className={`text-[12px] font-semibold mt-1.5 ${ativo ? 'text-zinc-900' : 'text-zinc-700 group-hover:text-zinc-800'}`}>
          {ativo ? '✓ filtrando · tirar filtro' : 'ver na lista ›'}
        </div>
      )}
    </Tag>
  )
}

// Colunas da lista (chave = a mesma do sort/filtro por coluna; label = cabeçalho da tela e do PDF).
const COLS_LISTA = [
  { k: 'id', label: 'ID' },
  { k: 'Cliente', label: 'Cliente' },
  { k: 'vendedor_nome', label: 'Vendedor' },
  { k: 'maquina', label: 'Marca / Modelo' },
  { k: 'Cidade', label: 'Cidade' },
  { k: 'tag', label: 'Tag' },
  { k: 'valor', label: 'Valor' },
  { k: 'status', label: 'Status' },
  { k: 'dias_na_fase', label: 'Parado há' },
  { k: 'termometro', label: 'Termômetro' },
  { k: 'criado_em', label: 'Criada em' },
]

// Texto exibido em cada coluna — serve pro filtro do cabeçalho E pro PDF (bate com o que a tela mostra).
function colTexto(c, k) {
  switch (k) {
    case 'id': return `${c.id}${c.fabrica_pedido_id != null ? ' FAB' : ''}`
    case 'Cliente': return c.Cliente || 'Sem nome'
    case 'vendedor_nome': return c.vendedor_nome || ''
    case 'maquina': return `${c.Marca || ''} ${c.Modelo || ''}`.trim()
    case 'Cidade': return c.Cidade || ''
    case 'tag': return c.tag_nome || ''
    case 'valor': return `R$ ${formatBRL(c.Valor_Total)}`
    case 'status': return statusLabel(c.status)
    case 'dias_na_fase': return agingTexto(c.dias_na_fase)
    case 'termometro': return `${termoValor(c)}%`
    case 'criado_em': return fmtData(c.criado_em)
    default: return ''
  }
}

export default function Kanban({ onCardClick, modo = 'tabela', versao = 0, antesDaBusca = null, depoisDaBusca = null }) {
  const { log } = useAuditLog()
  const [cards, setCards] = useState([])
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('')
  const [perda, setPerda] = useState(null)   // proposta sendo marcada como "não vendido"
  const [soFab, setSoFab] = useState(false)  // só propostas com pedido de fábrica (FAB)
  const [janela, setJanela] = useState(null)  // { titulo, propostas, filtrar? } — clique nos gráficos
  const [alerta, setAlerta] = useState('')    // atalho de cobrança: parada30 | semContato | atrasado | semMotivo
  const [sort, setSort] = useState({ key: 'criado_em', dir: 'desc' })   // default: mais recente primeiro
  const [filtrosCol, setFiltrosCol] = useState({})   // filtro por coluna (2ª linha do cabeçalho, AND)
  const [gerando, setGerando] = useState(false)       // gerando PDF da relação
  const temFiltroCol = Object.values(filtrosCol).some(v => v && v.trim())

  const loadData = async () => {
    // Lê da view v_formulario (traz dias_na_fase/cores). Esconde a lixeira por deleted_at
    // (pega tanto o legado status='Lixeira' quanto o soft-delete novo). Ordena da mais recente pra mais antiga
    // (criado_em desc; id desc desempata e cobre as antigas sem criado_em) — vale pro kanban, que usa a ordem da consulta.
    const { data } = await supabase.from('v_formulario').select('*')
      .is('deleted_at', null)
      .order('criado_em', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
    setCards(data || [])
  }

  useEffect(() => { loadData() }, [versao])

  const updateStatus = async (id, newStatus, e) => {
    e.stopPropagation()
    const antigo = cards.find(c => c.id === id)
    if (antigo?.status === newStatus) return
    // "Não vendido" exige registrar o motivo — abre o modal em vez de gravar direto.
    if (newStatus === STATUS_PERDIDO) { setPerda(antigo); return }
    const { error } = await supabase.from('Formulario').update({ status: newStatus }).eq('id', id)
    if (!error) {
      log({ sistema: 'Proposta Comercial', acao: 'mover_status', entidade: 'proposta', entidade_id: String(id), entidade_label: antigo?.Cliente, detalhes: { de: statusLabel(antigo?.status), para: statusLabel(newStatus) } })
      loadData()
    }
  }

  // Confirmação do MotivoPerdaModal: o modal já gravou status+motivo; aqui só loga e recarrega.
  const onPerdaSalva = (patch, motivoNome) => {
    log({ sistema: 'Proposta Comercial', acao: 'mover_status', entidade: 'proposta', entidade_id: String(perda.id), entidade_label: perda?.Cliente, detalhes: { de: statusLabel(perda?.status), para: statusLabel(STATUS_PERDIDO), motivo: motivoNome } })
    setPerda(null)
    loadData()
  }

  const filtradas = useMemo(() => {
    const q = busca.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    return cards.filter(c => {
      const campos = [
        c.Cliente, c.Marca, c.Modelo, `${c.Marca || ''} ${c.Modelo || ''}`, c.Cidade,
        String(c.id), formatBRL(c.Valor_Total), String(c.Valor_Total ?? ''),
        c.status, statusLabel(c.status), c.vendedor_nome,
      ]
      const matchBusca = !q || campos.some(v => (v || '').toString().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(q))
      const matchStatus = !filtroStatus || c.status === filtroStatus
      const matchFab = !soFab || c.fabrica_pedido_id != null   // FAB real (pedido de fábrica existe)
      // Filtro por coluna (AND entre colunas). Valor aceita também o número cru ("15000" acha "15.000,00").
      const matchCols = Object.entries(filtrosCol).every(([k, v]) => {
        const q2 = (v || '').trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
        if (!q2) return true
        const alvo = colTexto(c, k).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() + (k === 'valor' ? ` ${String(c.Valor_Total ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}` : '')
        return alvo.includes(q2)
      })
      const matchAlerta = !alerta || (FILTRO_ALERTA[alerta] || FILTRO_NUMERO[alerta])(c)
      return matchBusca && matchStatus && matchFab && matchCols && matchAlerta
    })
  }, [cards, busca, filtroStatus, soFab, filtrosCol, alerta])

  // quantas propostas caem em cada atalho de cobrança (sobre todas, não só o filtro)
  const contAlerta = useMemo(() => Object.fromEntries(Object.entries(FILTRO_ALERTA).map(([k, f]) => [k, cards.filter(f).length])), [cards])

  // Cards de resumo — SEMPRE sobre o que está filtrado na tabela (atualizam sozinhos).
  const resumo = useMemo(() => {
    const a = { criN: 0, criV: 0, ativaN: 0, ativaV: 0, vend30N: 0, vend30V: 0, prevV: 0, paradaN: 0, paradaV: 0 }
    for (const c of filtradas) {
      const v = parseValor(c.Valor_Total)
      a.criN++; a.criV += v
      // Só a negociação viva conta (e só ela entra na previsão, pela chance de fechar).
      if (ativa(c)) { a.ativaN++; a.ativaV += v; a.prevV += v * (termoValor(c) / 100) }
      if (parada(c)) { a.paradaN++; a.paradaV += v }
      // status_desde = quando virou "vendido" -> vendidas nos últimos 30 dias
      if (c.status === 'Concluida-Vendido' && Number(c.dias_na_fase) <= DIAS_ATIVA) { a.vend30N++; a.vend30V += v }
    }
    return a
  }, [filtradas])

  // Ordenação clicável do cabeçalho (A-Z / Z-A). Cada coluna extrai um valor comparável.
  const sortGet = {
    id: c => Number(c.id) || 0,
    Cliente: c => (c.Cliente || '').toLowerCase(),
    vendedor_nome: c => (c.vendedor_nome || '').toLowerCase(),
    maquina: c => `${c.Marca || ''} ${c.Modelo || ''}`.trim().toLowerCase(),
    Cidade: c => (c.Cidade || '').toLowerCase(),
    valor: c => parseValor(c.Valor_Total),
    status: c => statusLabel(c.status).toLowerCase(),
    dias_na_fase: c => Number(c.dias_na_fase) || 0,
    termometro: c => termoValor(c),
    criado_em: c => c.criado_em ? new Date(c.criado_em).getTime() : 0,
  }
  const toggleSort = (k) => setSort(s => s.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'asc' })

  const ordenadas = useMemo(() => {
    const get = sortGet[sort.key] || (() => 0)
    return [...filtradas].sort((a, b) => {
      const va = get(a), vb = get(b)
      const cmp = (typeof va === 'number' && typeof vb === 'number') ? va - vb : String(va).localeCompare(String(vb), 'pt-BR')
      if (cmp !== 0) return sort.dir === 'asc' ? cmp : -cmp
      // Empate (ex.: propostas antigas sem criado_em): id maior = mais nova, segue a direção da coluna.
      const ida = Number(a.id) || 0, idb = Number(b.id) || 0
      return sort.dir === 'asc' ? ida - idb : idb - ida
    })
  }, [filtradas, sort])

  // ====== IMPRIMIR A RELAÇÃO DA TELA (respeita busca, atalhos, filtros de coluna e ordenação) ======
  const imprimirLista = async () => {
    if (gerando) return
    if (ordenadas.length === 0) { alert('Nenhuma proposta na tela para imprimir.'); return }
    setGerando(true)
    try {
      const filtrosResumo = []
      if (busca.trim()) filtrosResumo.push(`Busca: "${busca.trim()}"`)
      if (filtroStatus) filtrosResumo.push(`Status: ${statusLabel(filtroStatus)}`)
      if (soFab) filtrosResumo.push('Só FAB (pedido de fábrica)')
      if (alerta) filtrosResumo.push(ROTULO_ALERTA[alerta])
      for (const col of COLS_LISTA) { const v = (filtrosCol[col.k] || '').trim(); if (v) filtrosResumo.push(`${col.label}: "${v}"`) }
      const colSort = COLS_LISTA.find(c => c.k === sort.key)
      if (colSort) filtrosResumo.push(`Ordenado por ${colSort.label} ${sort.dir === 'asc' ? '(A-Z)' : '(Z-A)'}`)
      const somaTotal = filtradas.reduce((acc, c) => acc + parseValor(c.Valor_Total), 0)
      // No papel, a coluna Tag vira o telefone do cliente (vem do cadastro Omie/manual).
      let telefones = {}
      try {
        const r = await fetchAuth('/api/propostas/telefones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: ordenadas.map(c => c.id) }) })
        if (r.ok) telefones = (await r.json()).telefones || {}
      } catch { /* sem telefone: sai '---' */ }
      const colsPdf = COLS_LISTA.map(c => c.k === 'tag' ? { k: 'telefone', label: 'Telefone' } : c)
      const textoPdf = (c, k) => k === 'telefone' ? (telefones[c.id] || 'Verificar com vendedor') : colTexto(c, k)
      await gerarPdfLista({
        titulo: 'PROPOSTAS COMERCIAIS - RELACAO DA TELA',
        colunas: colsPdf.map(c => c.label),
        linhas: ordenadas.map(c => colsPdf.map(col => textoPdf(c, col.k) || '---')),
        filtrosResumo,
        rodape: [
          { texto: `VALOR TOTAL (${filtradas.length} proposta${filtradas.length !== 1 ? 's' : ''}): R$ ${formatBRL(somaTotal)}`, destaque: true },
          { texto: `Previsão de faturamento (em aberto, ponderada pelo termômetro): R$ ${formatBRL(resumo.prevV)}` },
        ],
        arquivo: `propostas_${hojeISO()}.pdf`,
        legenda: COLUNAS.map(c => ({ label: c.label, fill: c.pdf.fill, text: c.pdf.text })),
        estiloLinha: (i) => COLUNAS.find(c => c.nome === ordenadas[i]?.status)?.pdf || null,
        colStatus: colsPdf.findIndex(c => c.k === 'status'),
        columnStyles: { 0: { cellWidth: 18 }, 5: { cellWidth: 30 }, 6: { cellWidth: 30, halign: 'right', fontStyle: 'bold', textColor: [220, 38, 38] }, 7: { cellWidth: 36 }, 8: { cellWidth: 20 }, 9: { cellWidth: 24 }, 10: { cellWidth: 22 } },
      })
      log({ sistema: 'Proposta Comercial', acao: 'relatorio', entidade: 'propostas_lista', detalhes: { total: ordenadas.length, filtros: filtrosResumo } })
    } catch (err) {
      console.error(err)
      alert('Erro ao gerar PDF: ' + err.message)
    } finally { setGerando(false) }
  }

  // Cabeçalho clicável com seta ▲/▼.
  const Th = ({ k, label, className }) => {
    const active = sort.key === k
    return (
      <th className={`${className} cursor-pointer select-none ${active ? '!text-red-600' : 'hover:text-zinc-700'}`} onClick={() => toggleSort(k)}>
        <span className="inline-flex items-center gap-1">{label}{active && <span className="text-[10px]">{sort.dir === 'asc' ? '▲' : '▼'}</span>}</span>
      </th>
    )
  }

  const getStatusStyle = (status) => {
    const col = COLUNAS.find(c => c.nome === status)
    return col?.cor || 'kb-st bg-zinc-100 text-zinc-800'
  }

  const filterInputStyle = "w-full bg-zinc-100/50 text-zinc-700 text-base rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-red-500/40 transition-all placeholder:text-zinc-400 border border-zinc-200"

  const segCls = (on) => `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-95 ${on ? 'bg-red-600 text-white border-red-600 shadow-sm' : 'bg-white text-zinc-800 border-zinc-200 hover:border-red-300 hover:bg-red-50'}`
  const selo = (on) => `text-[11.5px] font-semibold px-1.5 rounded-full tabular-nums ${on ? 'bg-white/25 text-white' : 'bg-zinc-100 text-zinc-800'}`
  const contFase = cards.reduce((m, c) => { m[c.status] = (m[c.status] || 0) + 1; return m }, {})
  const filtrando = !!(busca || filtroStatus || soFab || temFiltroCol || alerta)
  const toggleStatus = (s) => setFiltroStatus(filtroStatus === s ? '' : s)

  return (
    <div className="w-full">
      {/* modo escuro: selos de status e tags (cor escolhida pelo usuário) legíveis sobre fundo escuro */}
      <style>{`
        [data-theme="dark"] .kb-st.bg-red-100 { background-color: rgb(248 113 113 / .15) !important; color: #fca5a5 !important; }
        [data-theme="dark"] .kb-st.bg-amber-100 { background-color: rgb(251 191 36 / .15) !important; color: #fcd34d !important; }
        [data-theme="dark"] .kb-st.bg-violet-100 { background-color: rgb(167 139 250 / .15) !important; color: #c4b5fd !important; }
        [data-theme="dark"] .kb-st.bg-emerald-100 { background-color: rgb(52 211 153 / .15) !important; color: #6ee7b7 !important; }
        [data-theme="dark"] .kb-st.bg-zinc-100 { background-color: rgb(163 163 163 / .15) !important; color: #d4d4d4 !important; }
        @keyframes entrar { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .anim-entrar { animation: entrar .45s cubic-bezier(.2,.8,.2,1) both; }
        @keyframes crescer { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .anim-barra { transform-origin: left center; animation: crescer .8s cubic-bezier(.2,.8,.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .anim-entrar, .anim-barra { animation: none; } }
        @keyframes pulsoAlerta { 0%, 100% { box-shadow: 0 0 0 0 rgb(245 158 11 / .45); } 60% { box-shadow: 0 0 0 6px rgb(245 158 11 / 0); } }
        .pulso-alerta { animation: pulsoAlerta 2s ease-out infinite; }
        @keyframes pulsoProblema { 0%, 100% { box-shadow: 0 0 0 0 rgb(220 38 38 / .28); } 60% { box-shadow: 0 0 0 7px rgb(220 38 38 / 0); } }
        .pulso-problema { animation: pulsoProblema 2.4s ease-out infinite; }
        .anim-entrar.pulso-problema { animation: entrar .45s cubic-bezier(.2,.8,.2,1) both, pulsoProblema 2.4s ease-out 1s infinite; }
        @media (prefers-reduced-motion: reduce) { .pulso-alerta, .pulso-problema { animation: none; } }
        [data-theme="dark"] .kb-tag { color: color-mix(in srgb, var(--tag-c) 50%, #ffffff) !important; }
      `}</style>
      {/* NÚMEROS — sempre sobre o que está na lista (respeitam a busca e os filtros) */}
      <div className="mb-3">
        <div className="px-1 pb-2 text-[12.5px] text-zinc-800">
          {filtrando ? <>Números das <b className="text-zinc-800">{resumo.criN}</b> propostas filtradas</> : <>Números de todas as <b className="text-zinc-800">{resumo.criN}</b> propostas</>}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Numero titulo="Em negociação" valor={resumo.ativaV}
            sub={`${resumo.ativaN} proposta${resumo.ativaN !== 1 ? 's' : ''} que andaram nos últimos ${DIAS_ATIVA} dias`}
            ativo={alerta === 'ativa'} onClick={() => setAlerta(alerta === 'ativa' ? '' : 'ativa')} />
          <Numero indice={1} titulo="Previsão de faturamento" valor={resumo.prevV} destaque
            sub="das em negociação, pela chance de fechar"
            ativo={alerta === 'ativa'} onClick={() => setAlerta(alerta === 'ativa' ? '' : 'ativa')} />
          <Numero indice={2} titulo={`Paradas há +${DIAS_ATIVA} dias`} valor={resumo.paradaV} alerta={resumo.paradaN > 0}
            sub={`${resumo.paradaN} proposta${resumo.paradaN !== 1 ? 's' : ''} sem mudar de fase · cobrar ou encerrar`}
            ativo={alerta === 'parada30'} onClick={() => setAlerta(alerta === 'parada30' ? '' : 'parada30')} />
          <Numero indice={3} titulo={`Vendidas nos últimos ${DIAS_ATIVA} dias`} valor={resumo.vend30V}
            sub={`${resumo.vend30N} proposta${resumo.vend30N !== 1 ? 's' : ''}`}
            ativo={alerta === 'vend30'} onClick={() => setAlerta(alerta === 'vend30' ? '' : 'vend30')} />
        </div>
      </div>

      {/* GRÁFICOS DOS PROBLEMAS — sobre o que está na lista */}
      <GraficosProblemas propostas={filtradas} onAbrir={setJanela}
        onFiltrarVendedor={(nome) => setFiltrosCol(f => ({ ...f, vendedor_nome: nome }))}
        onFiltrarParadas={() => setAlerta('parada30')} />
      {janela && <JanelaLista janela={janela} onFechar={() => setJanela(null)} onAbrir={(c) => { setJanela(null); onCardClick(c) }} />}

      {/* BUSCA + FILTROS — Menu · busca · imprimir · nova proposta numa linha; fases e "atenção" embaixo */}
      <div className="bg-white border border-zinc-200 rounded-xl p-2.5 mb-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap gap-2 items-center">
          {antesDaBusca}
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-700 pointer-events-none" />
            <input type="text" placeholder="Buscar por cliente, nº, máquina, cidade, valor ou vendedor…" value={busca} onChange={e => setBusca(e.target.value)} className={`${filterInputStyle} pl-9`} />
          </div>
          {filtrando && (
            <button onClick={() => { setBusca(''); setFiltroStatus(''); setSoFab(false); setFiltrosCol({}); setAlerta('') }} className="px-3 py-2.5 rounded-lg text-red-600 hover:bg-red-50 text-[13px] font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
              <X size={14} /> Limpar filtros
            </button>
          )}
          <button onClick={imprimirLista} disabled={gerando} title="PDF com a lista exatamente como está na tela"
            className="px-3 py-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 text-[13px] font-medium flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
            <Printer size={15} className={gerando ? 'animate-pulse' : ''} /> {gerando ? 'Gerando…' : 'Imprimir'}
          </button>
          {depoisDaBusca}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* fases: um seletor só (o escolhido fica branco com texto vermelho) */}
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => { setFiltroStatus(''); setSoFab(false) }} className={segCls(!filtroStatus && !soFab)}>
              Todas <span className={selo(!filtroStatus && !soFab)}>{cards.length}</span>
            </button>
            {COLUNAS.map(c => (
              <button key={c.nome} onClick={() => toggleStatus(c.nome)} className={segCls(filtroStatus === c.nome)}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: `rgb(${c.pdf.text.join(',')})` }} />
                {c.label} <span className={selo(filtroStatus === c.nome)}>{contFase[c.nome] || 0}</span>
              </button>
            ))}
            <button onClick={() => setSoFab(v => !v)} className={segCls(soFab)} title="Só as que têm pedido de fábrica">Com pedido de fábrica</button>
          </div>
          {Object.keys(FILTRO_ALERTA).map(k => contAlerta[k] > 0 && (
            <button key={k} onClick={() => setAlerta(alerta === k ? '' : k)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${alerta === k ? 'bg-amber-500 text-white border-amber-500' : 'pulso-alerta bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'}`}>
              <AlertTriangle size={13} /> {ROTULO_ALERTA[k]} <b className="font-semibold">{contAlerta[k]}</b>
            </button>
          ))}
        </div>
      </div>

      {modo === 'kanban' ? (
        /* VISÃO KANBAN */
        <div className="flex gap-4 overflow-x-auto snap-x pb-2">
          {COLUNAS.map(col => {
            const doStatus = filtradas.filter(c => c.status === col.nome)
            return (
              <div key={col.nome} className="flex-1 min-w-[260px] snap-start">
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className={`text-sm font-semibold px-2.5 py-1 rounded-md ${col.cor}`}>{col.label}</span>
                  <span className="text-sm font-bold text-zinc-700">{doStatus.length}</span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {doStatus.map(card => (
                    <div key={card.id} onClick={() => onCardClick(card)} className="bg-white border border-zinc-200 rounded-xl p-3.5 cursor-pointer hover:border-red-300 hover:shadow-sm transition-all">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="flex items-center gap-1.5"><span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-bold tabular-nums text-[14px]">{card.id}</span>{card.fabrica_pedido_id != null && <span className="text-[9px] font-black bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">FAB</span>}</span>
                        <span className="text-base font-bold text-red-600">R$ {formatBRL(card.Valor_Total)}</span>
                      </div>
                      <div className="text-base font-semibold text-zinc-800">{nomeBonito(card.Cliente) || 'Sem nome'}</div>
                      <div className="text-sm text-zinc-800 mt-0.5">{card.Marca} {card.Modelo}</div>
                      <div className="text-sm text-zinc-700">{card.Cidade || '---'}</div>
                      {card.tag_nome && <span className="kb-tag inline-block mt-1.5" style={{ '--tag-c': card.tag_cor || '#64748b', background: (card.tag_cor || '#64748b') + '22', color: card.tag_cor || '#64748b', padding: '2px 8px', borderRadius: 8, fontSize: 11, fontWeight: 700 }}>{card.tag_nome}</span>}
                      {card.vendedor_nome && <div className="text-xs text-zinc-800 mt-0.5">Vendedor: {card.vendedor_nome}</div>}
                      <div className="flex items-center justify-between mt-1">
                        <div className={`text-xs ${agingCor(card.dias_na_fase)}`}>parado há {agingTexto(card.dias_na_fase)}</div>
                        <div className="text-[11px] text-zinc-700">{fmtData(card.criado_em)}</div>
                      </div>
                      <div className="mt-1.5"><TermoBar v={termoValor(card)} /></div>
                      <select onClick={e => e.stopPropagation()} value={card.status} onChange={(e) => updateStatus(card.id, e.target.value, e)}
                        className="mt-2.5 w-full bg-zinc-50 border border-zinc-200 text-zinc-800 text-sm font-semibold p-2 rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-red-500/40">
                        {COLUNAS.map(f => <option key={f.nome} value={f.nome}>{f.label}</option>)}
                      </select>
                    </div>
                  ))}
                  {doStatus.length === 0 && <div className="text-center text-zinc-700 text-sm py-6 border border-dashed border-zinc-200 rounded-xl">Sem propostas</div>}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* VISÃO LISTA */
        <>
        {/* celular: cartões (a tabela de 12 colunas espremia o nome do cliente em 5 linhas) */}
        <div className="md:hidden flex flex-col gap-2">
          {ordenadas.length === 0 && <div className="text-center py-10 text-zinc-700 text-base font-medium bg-white border border-zinc-200 rounded-xl">Nenhuma proposta encontrada</div>}
          {ordenadas.map(card => {
            const isFromFactory = card.fabrica_pedido_id != null
            return (
              <div key={card.id} onClick={() => onCardClick(card)} className="bg-white border border-zinc-200 rounded-xl p-3 active:bg-red-50/50 cursor-pointer">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-800">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-bold tabular-nums text-[13px]">{card.id}</span>
                      {isFromFactory && <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">FAB</span>}
                      <span>· {fmtData(card.criado_em)}</span>
                    </div>
                    <div className="text-base font-semibold text-zinc-800 leading-snug break-words">{nomeBonito(card.Cliente) || 'Sem nome'}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-bold text-red-600 whitespace-nowrap">R$ {formatBRL(card.Valor_Total)}</div>
                    {isFromFactory && card.fabrica_custo != null && <div className="text-[11px] text-zinc-700 whitespace-nowrap">custo fáb: R$ {formatBRL(card.fabrica_custo)}</div>}
                  </div>
                </div>
                <div className="text-sm text-zinc-800 mt-1">{[`${card.Marca || ''} ${card.Modelo || ''}`.trim(), card.Cidade].filter(Boolean).join(' · ') || '—'}</div>
                <div className="text-xs text-zinc-800 mt-0.5">{card.vendedor_nome || 'sem vendedor'}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${getStatusStyle(card.status)}`}>{statusLabel(card.status)}</span>
                  <span className={`text-xs ${agingCor(card.dias_na_fase)}`}>{agingTexto(card.dias_na_fase)}</span>
                  {card.tag_nome && <span className="kb-tag" style={{ '--tag-c': card.tag_cor || '#64748b', background: (card.tag_cor || '#64748b') + '22', color: card.tag_cor || '#64748b', padding: '1px 8px', borderRadius: 8, fontSize: 11, fontWeight: 700 }}>{card.tag_nome}</span>}
                </div>
                <div className="mt-2"><TermoBar v={termoValor(card)} /></div>
                <div className="mt-2" onClick={e => e.stopPropagation()}>
                  <select
                    className="w-full bg-zinc-50 border border-zinc-200 text-zinc-800 text-sm font-semibold p-2.5 rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-red-500/40"
                    value={card.status}
                    aria-label="Alterar fase"
                    onChange={(e) => updateStatus(card.id, e.target.value, e)}
                  >
                    {COLUNAS.map(f => <option key={f.nome} value={f.nome}>{f.label}</option>)}
                  </select>
                </div>
              </div>
            )
          })}
        </div>
        <div className="hidden md:block bg-white border border-zinc-200 rounded-xl overflow-x-auto">
          {/* lista enxuta: o resto (chance, criada em, tag) fica na proposta e no PDF da lista */}
          <table className="w-full min-w-[860px] border-collapse">
            <thead>
              <tr className="border-b border-zinc-200">
                <Th k="id" label="Nº" className={TH} />
                <Th k="Cliente" label="Cliente" className={TH} />
                <Th k="maquina" label="Máquina" className={TH} />
                <Th k="valor" label="Valor" className={`${TH} !text-right`} />
                <Th k="dias_na_fase" label="Fase" className={TH} />
                <th className={`${TH} w-[200px]`}>Mudar fase</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-zinc-800 text-base font-medium">Nenhuma proposta encontrada</td></tr>
              ) : (
                ordenadas.map(card => {
                  const isFromFactory = card.fabrica_pedido_id != null
                  const sub = [nomeBonito(card.vendedor_nome) || 'sem vendedor', nomeBonito(card.Cidade)].filter(Boolean).join(' · ')
                  return (
                    <tr key={card.id} onClick={() => onCardClick(card)} className="border-b border-zinc-100 hover:bg-red-50/50 cursor-pointer transition-colors group">
                      <td className="pl-4 pr-2 py-3 align-top w-[90px]">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-bold tabular-nums text-[15px]">{card.id}</span>
                          {isFromFactory && <span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">FAB</span>}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="text-[15px] font-semibold text-zinc-900 leading-snug group-hover:text-red-600 transition-colors">{nomeBonito(card.Cliente) || 'Sem nome'}</div>
                        <div className="text-[12.5px] text-zinc-800 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>{sub}</span>
                          {card.tag_nome && <span className="kb-tag" style={{ '--tag-c': card.tag_cor || '#64748b', background: (card.tag_cor || '#64748b') + '22', color: card.tag_cor || '#64748b', padding: '0 8px', borderRadius: 6, fontSize: 11.5, fontWeight: 700 }}>{card.tag_nome}</span>}
                          {card.proximo_contato && emAberto(card) && (
                            <span className={contatoAtrasado(card) ? 'text-red-600 font-semibold' : ''}>· contato {fmtDia(card.proximo_contato)}{contatoAtrasado(card) ? ' (atrasado)' : ''}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top text-[14px] text-zinc-900">{`${card.Marca || ''} ${card.Modelo || ''}`.trim() || '—'}</td>
                      <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                        <span className="text-[15px] font-semibold text-zinc-900 tabular-nums">R$ {formatBRL(card.Valor_Total)}</span>
                      </td>
                      <td className="px-3 py-3 align-top whitespace-nowrap">
                        <span className={`text-[12.5px] font-semibold px-2 py-1 rounded-md ${getStatusStyle(card.status)}`}>{statusLabel(card.status)}</span>
                        <div className={`text-[12px] mt-1.5 ${agingCor(card.dias_na_fase)}`}>parada há {agingTexto(card.dias_na_fase)}</div>
                      </td>
                      <td className="pl-3 pr-4 py-3 align-top" onClick={e => e.stopPropagation()}>
                        <select
                          className="w-full bg-white border border-zinc-200 text-zinc-900 text-[13px] font-medium p-2 rounded-md outline-none cursor-pointer hover:border-red-300 focus:ring-2 focus:ring-red-500/40"
                          value={card.status}
                          onChange={(e) => updateStatus(card.id, e.target.value, e)}
                        >
                          {COLUNAS.map(f => <option key={f.nome} value={f.nome}>{f.label}</option>)}
                        </select>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        </>
      )}

      <div className="mt-3 text-right text-sm text-zinc-700 font-medium">{filtradas.length} proposta{filtradas.length !== 1 ? 's' : ''}</div>

      {perda && <MotivoPerdaModal proposta={perda} onClose={() => setPerda(null)} onSaved={onPerdaSalva} />}
    </div>
  )
}

// Exporta utilitários para uso no relatório
export { parseValor, formatBRL, STATUS_ABERTO }
