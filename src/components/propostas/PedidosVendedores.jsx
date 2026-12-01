'use client'
// Aba "Pedidos dos vendedores": o vendedor pede a proposta pelo app; aqui quem
// monta clica "Montar proposta" (abre a Nova Proposta já preenchida). Ao salvar,
// o pedido liga na proposta, o PDF vai para o app e o vendedor é avisado.
import { useCallback, useEffect, useState } from 'react'
import { fetchAuth } from '@/lib/auth/client'
import { RefreshCw, FileText, X } from 'lucide-react'
import { formatBRL } from '@/lib/propostas/itens'

const SIT = {
  pedido: { l: 'Esperando proposta', c: 'bg-amber-100 text-amber-800' },
  aberta: { l: 'Proposta aberta', c: 'bg-blue-100 text-blue-800' },
  vendida: { l: 'Vendida', c: 'bg-emerald-100 text-emerald-800' },
  perdida: { l: 'Perdida', c: 'bg-zinc-100 text-zinc-800' },
  concluida: { l: 'Concluída', c: 'bg-zinc-100 text-zinc-800' },
  cancelado: { l: 'Não atendido', c: 'bg-zinc-100 text-zinc-800' },
}
const ORIGEM = { estoque: 'do estoque', catalogo: 'do catálogo', livre: 'escrito à mão' }
const quando = (iso) => { try { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) } catch { return '' } }

export default function PedidosVendedores({ onMontar, onAbrirProposta, podeCriar, versao = 0 }) {
  const [pedidos, setPedidos] = useState([])
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [filtro, setFiltro] = useState('pedido')

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const r = await fetchAuth('/api/propostas/pedidos')
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setPedidos(j.pedidos || []); setErro('')
    } catch (e) { setErro(e.message) }
    finally { setCarregando(false) }
  }, [])
  useEffect(() => { carregar() }, [carregar, versao])

  const cancelar = async (p) => {
    const motivo = prompt(`Não atender o pedido de ${p.cliente_nome}? Escreva o motivo (o vendedor recebe):`)
    if (motivo == null) return
    const r = await fetchAuth('/api/propostas/pedidos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id, acao: 'cancelar', motivo }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { alert(j.error || 'Erro'); return }
    carregar()
  }

  const cont = (s) => pedidos.filter(p => (s === 'andamento' ? p.situacao === 'aberta' : p.situacao === s)).length
  const lista = pedidos.filter(p => filtro === 'todos' ? true : filtro === 'andamento' ? p.situacao === 'aberta' : p.situacao === filtro)
  // mesmo estilo das fases da lista de propostas: pílula, escolhida em vermelho, número no selinho
  const chip = (on) => `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-95 ${on ? 'bg-red-600 text-white border-red-600 shadow-sm' : 'bg-white text-zinc-800 border-zinc-200 hover:border-red-300 hover:bg-red-50'}`
  const selo = (on) => `text-[11.5px] font-semibold px-1.5 rounded-full tabular-nums ${on ? 'bg-white/25 text-white' : 'bg-zinc-100 text-zinc-800'}`

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-white border border-zinc-200 rounded-xl p-3 flex flex-wrap items-center gap-1.5">
        <button className={chip(filtro === 'pedido')} onClick={() => setFiltro('pedido')}>Esperando proposta <span className={selo(filtro === 'pedido')}>{cont('pedido')}</span></button>
        <button className={chip(filtro === 'andamento')} onClick={() => setFiltro('andamento')}>Proposta aberta <span className={selo(filtro === 'andamento')}>{cont('andamento')}</span></button>
        <button className={chip(filtro === 'todos')} onClick={() => setFiltro('todos')}>Todos <span className={selo(filtro === 'todos')}>{pedidos.length}</span></button>
        <button onClick={carregar} className="ml-auto px-3 py-2 rounded-lg border border-zinc-200 text-[13px] text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer"><RefreshCw size={14} className={carregando ? 'animate-spin' : ''} /> Atualizar</button>
      </div>
      {erro && <div className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{erro}</div>}
      {!carregando && !erro && lista.length === 0 && <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center text-zinc-700 text-sm">Nenhum pedido aqui.</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {lista.map(p => {
          const s = SIT[p.situacao] || SIT.pedido
          return (
            <div key={p.id} className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-zinc-900">{p.cliente_nome}</div>
                  <div className="text-[12.5px] text-zinc-800">{[p.cliente_cidade, p.cliente_telefone].filter(Boolean).join(' · ') || 'sem cidade/telefone'}</div>
                </div>
                <span className={`text-[12px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap ${s.c}`}>{s.l}</span>
              </div>
              <div className="text-[14px] text-zinc-800"><b>{p.qtd > 1 ? `${p.qtd}× ` : ''}{[p.item_marca, p.item_modelo].filter(Boolean).join(' ')}</b> <span className="text-[12px] text-zinc-800">({ORIGEM[p.origem] || p.origem})</span></div>
              {p.obs && <div className="text-[13px] text-zinc-800 bg-zinc-50 rounded-lg px-3 py-2">“{p.obs}”</div>}
              <div className="text-[12px] text-zinc-800">Pedido por <b className="text-zinc-700">{p.vendedor_nome || 'vendedor'}</b> em {quando(p.criado_em)}{p.aberta_em && ` · aberta em ${quando(p.aberta_em)} por ${p.aberta_por}`}</div>
              {p.cancelado_motivo && <div className="text-[12px] text-zinc-800">Motivo: {p.cancelado_motivo}</div>}
              <div className="flex flex-wrap gap-2 mt-1">
                {p.situacao === 'pedido' && (
                  <>
                    <button disabled={!podeCriar} onClick={() => onMontar(p)} className="px-4 py-2 rounded-lg bg-red-600 text-white text-[13px] font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer">Montar proposta</button>
                    <button onClick={() => cancelar(p)} className="px-3 py-2 rounded-lg text-zinc-800 text-[13px] hover:bg-zinc-100 flex items-center gap-1 cursor-pointer"><X size={14} /> Não atender</button>
                  </>
                )}
                {p.proposta_id && (
                  <button onClick={() => onAbrirProposta(p.proposta_id)} className="px-3 py-2 rounded-lg border border-zinc-200 text-[13px] text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer">
                    <FileText size={14} /> Proposta nº {p.proposta_id}{p.proposta_valor ? ` · R$ ${formatBRL(p.proposta_valor)}` : ''}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
