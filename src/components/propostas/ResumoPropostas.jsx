'use client'
// Resumo e estatísticas das propostas — janela aberta pelo Menu (antes era uma aba).
// Refeito em 01/12/2026:
//  - VENDAS e PERDAS contam pela data em que FECHARAM (status_desde), não pela criação
//  - "em negociação" = em aberto que andou nos últimos 30 dias (mesma régua da lista)
//  - conversão, ticket médio, desconto médio, tempo até vender, funil, evolução por mês e por vendedor
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { X, Users, Tag, Package, MapPin } from 'lucide-react'

const STATUS_ABERTO = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO']
const STATUS_VENDIDO = 'Concluida-Vendido'
const STATUS_PERDIDO = 'Concluida- Não vendido.'
const FASES = [
  { nome: 'Enviar Proposta', label: 'Enviar proposta', cor: '#b91c1c' },
  { nome: 'AGUARDANDO RESPOSTA CLIENTE', label: 'Aguardando cliente', cor: '#b45309' },
  { nome: 'AGUARDANDO RESPOSTA BANCO', label: 'Aguardando banco', cor: '#6d28d9' },
]
const DIAS_ATIVA = 30

function parseValor(val) {
  if (val == null || val === '') return 0
  if (typeof val === 'number') return val
  let s = String(val).replace(/[R$\s]/g, '').trim()
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.')
  else if (s.includes(',')) s = s.replace(',', '.')
  const n = parseFloat(s)
  return Number.isNaN(n) ? 0 : n
}
const brl = (v) => `R$ ${parseValor(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
const brlCurto = (v) => {
  const n = parseValor(v)
  if (n >= 1e6) return `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (n >= 1e3) return `R$ ${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  return brl(n)
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null)
const termoValor = (c) => (c.termometro != null && c.termometro !== '') ? Number(c.termometro) : Math.round((Number(c.probabilidade) || 0) * 100)
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const mesDe = (iso) => String(iso || '').slice(0, 7)

const JANELAS = [
  { k: '30', label: '30 dias', dias: 30 },
  { k: '90', label: '90 dias', dias: 90 },
  { k: '365', label: '12 meses', dias: 365 },
  { k: 'all', label: 'Tudo', dias: null },
]
const DIMS = [
  { k: 'vendedor_nome', label: 'Vendedor', Icon: Users },
  { k: 'Marca', label: 'Marca', Icon: Tag },
  { k: 'Modelo', label: 'Modelo', Icon: Package },
  { k: 'Cidade', label: 'Cidade', Icon: MapPin },
]

function Kpi({ titulo, valor, sub, cor = 'text-zinc-900' }) {
  return (
    <div className="bg-white border border-zinc-200 rounded-xl px-4 py-3">
      <div className={`text-[22px] font-bold tabular-nums leading-tight ${cor}`}>{valor}</div>
      <div className="text-[13px] font-semibold text-zinc-800 mt-0.5">{titulo}</div>
      <div className="text-[12px] text-zinc-700 leading-snug">{sub}</div>
    </div>
  )
}

function Painel({ titulo, sub, children, className = '' }) {
  return (
    <div className={`bg-white border border-zinc-200 rounded-xl p-4 min-w-0 ${className}`}>
      <div className="text-[14px] font-semibold text-zinc-900">{titulo}</div>
      {sub && <div className="text-[12px] text-zinc-700 mb-3">{sub}</div>}
      {children}
    </div>
  )
}

/** Evolução por mês: criadas (barra clara) x vendidas (barra vermelha), lado a lado. */
function GraficoMeses({ meses }) {
  const max = Math.max(1, ...meses.flatMap(m => [m.criadas, m.vendidas]))
  return (
    <div>
      <div className="flex items-center gap-4 text-[12px] text-zinc-800 mb-2">
        <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-red-200 inline-block" /> Criadas</span>
        <span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-red-600 inline-block" /> Vendidas</span>
      </div>
      <div className="flex items-end gap-1.5 h-[150px] border-b border-zinc-200">
        {meses.map(m => (
          <div key={m.mes} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full group"
            title={`${m.rotulo}: ${m.criadas} criada(s) · ${m.vendidas} vendida(s) · ${brl(m.valorVendido)} vendido`}>
            <div className="flex items-end gap-[2px] w-full justify-center h-full">
              <div className="w-[42%] max-w-[18px] bg-red-200 rounded-t-[4px] transition-all group-hover:bg-red-300" style={{ height: `${(m.criadas / max) * 100}%`, minHeight: m.criadas ? 3 : 0 }} />
              <div className="w-[42%] max-w-[18px] bg-red-600 rounded-t-[4px] transition-all group-hover:bg-red-700" style={{ height: `${(m.vendidas / max) * 100}%`, minHeight: m.vendidas ? 3 : 0 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 mt-1">
        {meses.map(m => <div key={m.mes} className="flex-1 min-w-0 text-center text-[11px] text-zinc-800">{m.rotulo}</div>)}
      </div>
    </div>
  )
}

function BarrasH({ linhas, cor = '#dc2626', formato = (n) => n, vazio = 'Sem dados.' }) {
  const max = Math.max(1, ...linhas.map(l => l.v))
  if (!linhas.length) return <div className="text-[13px] text-zinc-700 py-4 text-center">{vazio}</div>
  return (
    <div className="flex flex-col gap-1.5">
      {linhas.map(l => (
        <div key={l.rotulo} title={l.dica || `${l.rotulo}: ${formato(l.v)}`} className="grid grid-cols-[minmax(0,1fr)_120px_auto] items-center gap-2.5">
          <span className="text-[12.5px] text-zinc-800 truncate">{l.rotulo}</span>
          <span className="h-3.5 bg-zinc-100 rounded-sm overflow-hidden">
            <span className="block h-full rounded-r-[4px]" style={{ width: `${Math.max(3, (l.v / max) * 100)}%`, background: l.cor || cor }} />
          </span>
          <span className="text-[12.5px] font-semibold text-zinc-900 tabular-nums text-right min-w-[64px]">{formato(l.v)}</span>
        </div>
      ))}
    </div>
  )
}

export default function ResumoPropostas({ onClose }) {
  const [cards, setCards] = useState([])
  const [loading, setLoading] = useState(true)
  const [janela, setJanela] = useState('90')
  const [dim, setDim] = useState('vendedor_nome')
  const [agora] = useState(() => Date.now())   // "hoje" da janela (fixo enquanto ela está aberta)

  useEffect(() => {
    let vivo = true
    supabase.from('v_formulario')
      .select('id,criado_em,status_desde,dias_na_fase,vendedor_nome,Marca,Modelo,Cidade,status,Valor_Total,valor_bruto,desconto_total,termometro,probabilidade,motivo_perda_id')
      .is('deleted_at', null)
      .then(({ data }) => { if (vivo) { setCards(data || []); setLoading(false) } })
    return () => { vivo = false }
  }, [])

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const est = useMemo(() => {
    const j = JANELAS.find(x => x.k === janela)
    const desde = j?.dias ? agora - j.dias * 86400000 : -Infinity
    const noPeriodo = (iso) => iso && new Date(iso).getTime() >= desde

    const criadas = cards.filter(c => noPeriodo(c.criado_em))
    const vendidas = cards.filter(c => c.status === STATUS_VENDIDO && noPeriodo(c.status_desde))
    const perdidas = cards.filter(c => c.status === STATUS_PERDIDO && noPeriodo(c.status_desde))
    const abertas = cards.filter(c => STATUS_ABERTO.includes(c.status))
    const ativas = abertas.filter(c => Number(c.dias_na_fase) <= DIAS_ATIVA)
    const soma = (l) => l.reduce((s, c) => s + parseValor(c.Valor_Total), 0)

    const valorVendido = soma(vendidas)
    const bruto = vendidas.reduce((s, c) => s + (Number(c.valor_bruto) || 0), 0)
    const desc = vendidas.reduce((s, c) => s + (Number(c.desconto_total) || 0), 0)
    const diasAteVender = vendidas.filter(c => c.criado_em && c.status_desde)
      .map(c => Math.max(0, (new Date(c.status_desde) - new Date(c.criado_em)) / 86400000))
    const mediaDias = diasAteVender.length ? Math.round(diasAteVender.reduce((a, b) => a + b, 0) / diasAteVender.length) : null

    // funil: em aberto por fase (quantidade e valor)
    const funil = FASES.map(f => {
      const l = abertas.filter(c => c.status === f.nome)
      return { rotulo: f.label, v: soma(l), n: l.length, cor: f.cor, dica: `${f.label}: ${l.length} proposta(s) · ${brl(soma(l))}` }
    })

    // evolução: últimos 12 meses (criadas por criado_em, vendidas por status_desde)
    const meses = []
    const base = new Date(agora)
    for (let i = 11; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1)
      const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      meses.push({ mes, rotulo: MESES[d.getMonth()], criadas: 0, vendidas: 0, valorVendido: 0 })
    }
    const idx = Object.fromEntries(meses.map((m, i) => [m.mes, i]))
    for (const c of cards) {
      const ic = idx[mesDe(c.criado_em)]; if (ic != null) meses[ic].criadas++
      if (c.status === STATUS_VENDIDO) { const iv = idx[mesDe(c.status_desde)]; if (iv != null) { meses[iv].vendidas++; meses[iv].valorVendido += parseValor(c.Valor_Total) } }
    }

    // agrupamento escolhido (vendedor/marca/modelo/cidade)
    const grupos = new Map()
    const g = (c) => { const k = (c[dim] ?? '').toString().trim() || 'Sem informação'; if (!grupos.has(k)) grupos.set(k, { chave: k, criadas: 0, vendidas: 0, perdidas: 0, valorVendido: 0, ativas: 0, paradas: 0 }); return grupos.get(k) }
    for (const c of criadas) g(c).criadas++
    for (const c of vendidas) { const x = g(c); x.vendidas++; x.valorVendido += parseValor(c.Valor_Total) }
    for (const c of perdidas) g(c).perdidas++
    for (const c of abertas) { const x = g(c); if (Number(c.dias_na_fase) <= DIAS_ATIVA) x.ativas++; else x.paradas++ }
    const tabela = [...grupos.values()].sort((a, b) => b.valorVendido - a.valorVendido || b.criadas - a.criadas)

    return {
      criadas: criadas.length, valorCriado: soma(criadas),
      vendidas: vendidas.length, valorVendido,
      perdidas: perdidas.length,
      conversao: pct(vendidas.length, vendidas.length + perdidas.length),
      ticket: vendidas.length ? valorVendido / vendidas.length : 0,
      descontoPct: bruto ? (desc / bruto) * 100 : null,
      mediaDias,
      ativas: ativas.length, valorAtivas: soma(ativas),
      previsao: ativas.reduce((s, c) => s + parseValor(c.Valor_Total) * (termoValor(c) / 100), 0),
      paradas: abertas.length - ativas.length,
      funil, meses, tabela,
    }
  }, [cards, janela, dim, agora])

  const chip = (on) => `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${on ? 'bg-red-600 text-white border-red-600' : 'bg-white text-zinc-800 border-zinc-200 hover:border-red-300 hover:bg-red-50'}`
  const dimLabel = DIMS.find(d => d.k === dim)?.label || ''
  const maxVend = Math.max(1, ...est.tabela.map(t => t.valorVendido))

  return (
    <div className="fixed inset-0 bg-black/55 z-[3000] flex items-center justify-center p-2 md:p-5" onClick={e => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="bg-zinc-50 w-full max-w-[1180px] h-[94vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* topo */}
        <div className="px-5 py-3.5 bg-white border-b border-zinc-200 flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <h2 className="text-[17px] font-bold text-zinc-900">Resumo das propostas</h2>
            <p className="text-[12.5px] text-zinc-700">Vendas e perdas contam pela data em que fecharam · em negociação = andou nos últimos {DIAS_ATIVA} dias</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {JANELAS.map(j => <button key={j.k} onClick={() => setJanela(j.k)} className={chip(janela === j.k)}>{j.label}</button>)}
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-lg text-zinc-800 hover:bg-zinc-100 hover:text-red-600 flex items-center justify-center cursor-pointer" aria-label="Fechar"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-5 flex flex-col gap-4">
          {loading ? <div className="py-20 text-center text-zinc-800">Carregando…</div> : (
            <>
              {/* números principais */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi titulo="Vendido no período" valor={brl(est.valorVendido)} sub={`${est.vendidas} proposta${est.vendidas !== 1 ? 's' : ''} fechada${est.vendidas !== 1 ? 's' : ''}`} cor="text-emerald-700" />
                <Kpi titulo="Taxa de conversão" valor={est.conversao == null ? '—' : `${est.conversao}%`} sub={`${est.vendidas} vendida(s) de ${est.vendidas + est.perdidas} decidida(s)`} cor={est.conversao != null && est.conversao < 30 ? 'text-red-600' : 'text-zinc-900'} />
                <Kpi titulo="Ticket médio" valor={est.vendidas ? brl(est.ticket) : '—'} sub="valor médio de cada venda" />
                <Kpi titulo="Tempo até vender" valor={est.mediaDias == null ? '—' : `${est.mediaDias} dias`} sub="da criação ao fechamento (média)" />
                <Kpi titulo="Em negociação agora" valor={brl(est.valorAtivas)} sub={`${est.ativas} proposta(s) que andaram em ${DIAS_ATIVA} dias`} />
                <Kpi titulo="Previsão de faturamento" valor={brl(est.previsao)} sub="das em negociação, pela chance de fechar" cor="text-red-600" />
                <Kpi titulo="Paradas há +30 dias" valor={String(est.paradas)} sub="em aberto sem mudar de fase · cobrar ou encerrar" cor={est.paradas ? 'text-amber-600' : 'text-zinc-900'} />
                <Kpi titulo="Desconto médio" valor={est.descontoPct == null ? '—' : `${est.descontoPct.toFixed(1).replace('.', ',')}%`} sub={est.descontoPct == null ? 'só aparece em propostas com itens e desconto' : 'sobre o preço cheio das vendidas'} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
                <Painel titulo="Evolução nos últimos 12 meses" sub="Propostas criadas e vendidas por mês · passe o mouse para ver o valor">
                  <GraficoMeses meses={est.meses} />
                </Painel>
                <Painel titulo="Funil em aberto" sub="Valor parado em cada fase agora">
                  <BarrasH linhas={est.funil} formato={brlCurto} vazio="Nenhuma proposta em aberto." />
                  <div className="mt-3 text-[12px] text-zinc-800">{est.funil.map(f => `${f.rotulo}: ${f.n}`).join(' · ')}</div>
                </Painel>
              </div>

              {/* por vendedor / marca / modelo / cidade */}
              <Painel titulo={`Por ${dimLabel.toLowerCase()}`} sub="Criadas e decididas no período · em negociação e paradas são de agora">
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {DIMS.map(d => <button key={d.k} onClick={() => setDim(d.k)} className={chip(dim === d.k)}><d.Icon size={14} /> {d.label}</button>)}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-zinc-800">
                        <th className="py-2 pr-3 font-semibold">{dimLabel}</th>
                        <th className="py-2 px-3 font-semibold">Vendido</th>
                        <th className="py-2 px-3 font-semibold text-right">Criadas</th>
                        <th className="py-2 px-3 font-semibold text-right">Vendidas</th>
                        <th className="py-2 px-3 font-semibold text-right">Perdidas</th>
                        <th className="py-2 px-3 font-semibold text-right">Conversão</th>
                        <th className="py-2 px-3 font-semibold text-right">Negociando</th>
                        <th className="py-2 pl-3 font-semibold text-right">Paradas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {est.tabela.slice(0, 40).map(t => {
                        const conv = pct(t.vendidas, t.vendidas + t.perdidas)
                        return (
                          <tr key={t.chave} className="border-b border-zinc-100 hover:bg-red-50/40">
                            <td className="py-2 pr-3 font-medium text-zinc-900 max-w-[220px] truncate">{t.chave}</td>
                            <td className="py-2 px-3 w-[220px]">
                              <div className="flex items-center gap-2">
                                <span className="flex-1 h-2.5 bg-zinc-100 rounded-sm overflow-hidden"><span className="block h-full bg-emerald-600 rounded-r-[3px]" style={{ width: `${(t.valorVendido / maxVend) * 100}%` }} /></span>
                                <span className="tabular-nums text-zinc-900 font-semibold w-[78px] text-right">{brlCurto(t.valorVendido)}</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right tabular-nums">{t.criadas}</td>
                            <td className="py-2 px-3 text-right tabular-nums text-emerald-700 font-semibold">{t.vendidas}</td>
                            <td className="py-2 px-3 text-right tabular-nums">{t.perdidas}</td>
                            <td className={`py-2 px-3 text-right tabular-nums font-semibold ${conv == null ? 'text-zinc-700' : conv < 30 ? 'text-red-600' : 'text-zinc-900'}`}>{conv == null ? '—' : `${conv}%`}</td>
                            <td className="py-2 px-3 text-right tabular-nums">{t.ativas}</td>
                            <td className={`py-2 pl-3 text-right tabular-nums ${t.paradas ? 'text-amber-700 font-semibold' : ''}`}>{t.paradas}</td>
                          </tr>
                        )
                      })}
                      {!est.tabela.length && <tr><td colSpan={8} className="py-8 text-center text-zinc-800">Nada no período.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </Painel>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
