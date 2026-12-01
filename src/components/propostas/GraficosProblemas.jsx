'use client'
// Gráficos dos PROBLEMAS das propostas (em cima da lista). Respeitam a busca e os filtros.
//  1. Há quanto tempo as em aberto estão paradas na mesma fase (faixas de dias)
//  2. Paradas há +30 dias por vendedor (quem precisa cobrar) — clicar filtra
//  3. Por que perdemos (motivo da perda, inclusive "sem motivo")
// Barras horizontais simples: um tom por gráfico, valor escrito na ponta, dica no passar do mouse.
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { ChevronDown } from 'lucide-react'

const STATUS_ABERTO = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO']
const STATUS_PERDIDO = 'Concluida- Não vendido.'
const FAIXAS = [
  { rotulo: 'até 7 dias', ate: 7, cor: '#fcd34d' },
  { rotulo: '8 a 30 dias', ate: 30, cor: '#f59e0b' },
  { rotulo: '31 a 90 dias', ate: 90, cor: '#d97706' },
  { rotulo: 'mais de 90 dias', ate: Infinity, cor: '#92400e' },
]
const CHAVE_ABERTO = 'propostas.graficos.aberto'

function Barras({ linhas, cor, vazio, onClicar, sufixo = '' }) {
  const max = Math.max(1, ...linhas.map(l => l.n))
  if (!linhas.length) return <div className="text-[13px] text-zinc-700 py-6 text-center">{vazio}</div>
  return (
    <div className="flex flex-col gap-1.5">
      {linhas.map((l, i) => (
        <button key={l.rotulo} type="button" onClick={onClicar ? () => onClicar(l) : undefined}
          title={`${l.rotulo}: ${l.n}${sufixo}${l.dica ? ` · ${l.dica}` : ''}`}
          className={`grid grid-cols-[minmax(0,1fr)_110px_30px] items-center gap-2.5 text-left rounded-md px-1 py-0.5 ${onClicar ? 'hover:bg-zinc-50 cursor-pointer' : 'cursor-default'}`}>
          <span className="text-[12.5px] text-zinc-700 truncate">{l.rotulo}</span>
          <span className="h-3.5 bg-zinc-100 rounded-sm overflow-hidden">
            <span className="anim-barra block h-full rounded-r-[4px]" style={{ animationDelay: `${150 + i * 60}ms`, width: `${Math.max(3, (l.n / max) * 100)}%`, background: l.cor || cor }} />
          </span>
          <span className="text-[12.5px] font-semibold text-zinc-800 tabular-nums w-8 text-right">{l.n}</span>
        </button>
      ))}
    </div>
  )
}

function Painel({ titulo, sub, alerta = false, indice = 0, children }) {
  return (
    <div style={{ animationDelay: `${120 + indice * 90}ms` }} className={`anim-entrar bg-white border rounded-xl p-3.5 flex flex-col gap-2 min-w-0 ${alerta ? 'pulso-problema border-red-200' : 'border-zinc-200'}`}>
      <div>
        <div className="text-[13.5px] font-semibold text-zinc-800">{titulo}</div>
        <div className="text-[12px] text-zinc-800">{sub}</div>
      </div>
      {children}
    </div>
  )
}

// onAbrir({ titulo, propostas, filtrar? }): clique numa barra abre a janela com aquelas propostas
export default function GraficosProblemas({ propostas, onAbrir, onFiltrarVendedor, onFiltrarParadas }) {
  const [motivos, setMotivos] = useState({})
  const [aberto, setAberto] = useState(() => { try { return localStorage.getItem(CHAVE_ABERTO) !== '0' } catch { return true } })
  useEffect(() => {
    supabase.from('motivo_perda').select('id,nome').then(({ data }) => setMotivos(Object.fromEntries((data || []).map(m => [m.id, m.nome]))))
  }, [])
  const alternar = () => setAberto(a => { try { localStorage.setItem(CHAVE_ABERTO, a ? '0' : '1') } catch { /* sem storage */ } return !a })

  const dados = useMemo(() => {
    const abertas = propostas.filter(p => STATUS_ABERTO.includes(p.status))
    const faixas = FAIXAS.map(f => ({ ...f, n: 0, itens: [] }))
    for (const p of abertas) {
      const d = Number(p.dias_na_fase) || 0
      const f = faixas.find(x => d <= x.ate); f.n++; f.itens.push(p)
    }
    const porVend = new Map()
    for (const p of abertas) {
      if (!(Number(p.dias_na_fase) > 30)) continue
      const nome = p.vendedor_nome || 'Sem vendedor'
      porVend.set(nome, [...(porVend.get(nome) || []), p])
    }
    const vendedores = [...porVend].map(([rotulo, itens]) => ({ rotulo, n: itens.length, itens })).sort((a, b) => b.n - a.n).slice(0, 8)
    const perdidas = propostas.filter(p => p.status === STATUS_PERDIDO)
    const porMotivo = new Map()
    for (const p of perdidas) {
      const nome = p.motivo_perda_id ? (motivos[p.motivo_perda_id] || `Motivo ${p.motivo_perda_id}`) : 'Sem motivo registrado'
      porMotivo.set(nome, [...(porMotivo.get(nome) || []), p])
    }
    const perdas = [...porMotivo].map(([rotulo, itens]) => ({ rotulo, n: itens.length, itens, cor: rotulo.startsWith('Sem motivo') ? '#a1a1aa' : undefined })).sort((a, b) => b.n - a.n).slice(0, 8)
    return { abertas: abertas.length, faixas, vendedores, perdas, perdidas: perdidas.length }
  }, [propostas, motivos])

  const paradas30 = dados.faixas.slice(2).reduce((s, f) => s + f.n, 0)

  return (
    <div className="mb-3">
      <button type="button" onClick={alternar} className="flex items-center gap-1.5 text-[13px] font-semibold text-zinc-700 hover:text-zinc-900 mb-2 cursor-pointer">
        <ChevronDown size={15} className={`transition-transform ${aberto ? '' : '-rotate-90'}`} />
        <span className="relative flex w-2.5 h-2.5">
          {paradas30 > 0 && <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-60 animate-ping" />}
          <span className={`relative inline-flex rounded-full w-2.5 h-2.5 ${paradas30 > 0 ? 'bg-red-600' : 'bg-emerald-500'}`} />
        </span>
        Problemas das propostas
        {!aberto && paradas30 > 0 && <span className="text-[12px] font-normal text-amber-700">· {paradas30} paradas há +30 dias</span>}
      </button>
      {aberto && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <Painel alerta={paradas30 > 0} titulo="Há quanto tempo estão paradas" sub={`${dados.abertas} em aberto, pelo tempo sem mudar de fase`}>
            <Barras linhas={dados.faixas} vazio="Nenhuma proposta em aberto." sufixo=" propostas"
              onClicar={onAbrir ? (l) => onAbrir({ titulo: `Paradas ${l.rotulo}`, propostas: l.itens, filtrar: l.ate > 30 && onFiltrarParadas ? () => onFiltrarParadas(true) : null }) : undefined} />
          </Painel>
          <Painel indice={1} alerta={dados.vendedores.length > 0} titulo="Paradas há +30 dias, por vendedor" sub="Quem precisa cobrar ou encerrar · clique para ver">
            <Barras linhas={dados.vendedores} cor="#b45309" vazio="Nenhuma proposta parada." sufixo=" paradas"
              onClicar={onAbrir ? (l) => onAbrir({ titulo: `${l.rotulo}: paradas há +30 dias`, propostas: l.itens, filtrar: l.rotulo !== 'Sem vendedor' && onFiltrarVendedor ? () => onFiltrarVendedor(l.rotulo) : null }) : undefined} />
          </Painel>
          <Painel indice={2} alerta={dados.perdas.some(l => l.rotulo.startsWith('Sem motivo'))} titulo="Por que perdemos" sub={`${dados.perdidas} proposta${dados.perdidas !== 1 ? 's' : ''} perdida${dados.perdidas !== 1 ? 's' : ''}, por motivo`}>
            <Barras linhas={dados.perdas} cor="#52525b" vazio="Nenhuma proposta perdida neste filtro." sufixo=" perdas"
              onClicar={onAbrir ? (l) => onAbrir({ titulo: `Perdidas: ${l.rotulo}`, propostas: l.itens }) : undefined} />
          </Painel>
        </div>
      )}
    </div>
  )
}
