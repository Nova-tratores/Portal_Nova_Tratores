'use client'
// Itens da proposta: vários produtos (trator + implemento…), cada um com
// quantidade, valor, desconto e custo interno. Controlado pelo pai (itens/onChange).
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Plus, Trash2, Search, ChevronDown } from 'lucide-react'
import {
  TIPOS_ITEM, specsDoTipo, itemVazio, itemDoCatalogo, totalItem, totaisItens, formatBRL, nomeTipo,
} from '@/lib/propostas/itens'

const TABELA_CAT = { trator: 'cad_trator', implemento: 'Equipamentos', autopropelido: 'cad_autopropelido' }
const semAcento = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const cx = {
  label: 'text-[11px] font-semibold text-zinc-500',
  input: 'w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-[14px] text-zinc-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/15',
}

function Campo({ label, children, className = '' }) {
  return <label className={`flex flex-col gap-1 ${className}`}><span className={cx.label}>{label}</span>{children}</label>
}

function BuscaCatalogo({ tipo, catalogo, onEscolher }) {
  const [q, setQ] = useState('')
  const [aberto, setAberto] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false) }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [])
  const termo = semAcento(q)
  const lista = (catalogo[tipo] || []).filter(e => !termo || semAcento(`${e.marca} ${e.modelo}`).includes(termo)).slice(0, 40)
  return (
    <div className="relative flex-1 min-w-[200px]" ref={ref}>
      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
      <input className={`${cx.input} pl-9`} value={q} onFocus={() => setAberto(true)} onChange={e => { setQ(e.target.value); setAberto(true) }}
        placeholder={`Buscar ${nomeTipo(tipo).toLowerCase()} no cadastro…`} />
      {aberto && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-zinc-200 z-[100] max-h-[260px] overflow-y-auto rounded-xl shadow-xl">
          {lista.map(e => (
            <button type="button" key={e.id} onClick={() => { onEscolher(e); setQ(''); setAberto(false) }}
              className="w-full text-left px-3 py-2.5 border-b border-zinc-100 text-[13px] text-zinc-800 hover:bg-red-50 cursor-pointer">
              <span className="font-semibold">{e.marca}</span> {e.modelo}
            </button>
          ))}
          {!lista.length && <div className="px-3 py-3 text-sm text-zinc-400">Nada encontrado. Preencha à mão ou cadastre pelo Menu.</div>}
        </div>
      )}
    </div>
  )
}

export default function ItensProposta({ itens, onChange }) {
  const [catalogo, setCatalogo] = useState({})
  const [fichaAberta, setFichaAberta] = useState({})

  useEffect(() => {
    Promise.all(Object.entries(TABELA_CAT).map(async ([tipo, tab]) => {
      const { data } = await supabase.from(tab).select('*')
      return [tipo, data || []]
    })).then(pares => setCatalogo(Object.fromEntries(pares)))
  }, [])

  const mudar = (i, patch) => onChange(itens.map((it, j) => (j === i ? { ...it, ...patch } : it)))
  const mudarSpec = (i, chave, v) => mudar(i, { specs: { ...(itens[i].specs || {}), [chave]: v } })
  const remover = (i) => {
    if (itens.length === 1) return
    if (!confirm(`Tirar o item ${i + 1} (${itens[i].modelo || 'sem modelo'}) da proposta?`)) return
    onChange(itens.filter((_, j) => j !== i))
  }
  const t = totaisItens(itens)

  return (
    <div className="flex flex-col gap-3">
      {itens.map((it, i) => {
        const specs = specsDoTipo(it.tipo)
        const aberta = fichaAberta[it._k] ?? (itens.length === 1)
        return (
          <div key={it._k} className="border border-zinc-200 rounded-xl bg-white">
            {/* topo: nº, tipo, busca, remover */}
            <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-zinc-100 bg-zinc-50/70 rounded-t-xl">
              <span className="w-6 h-6 flex items-center justify-center rounded-md bg-red-600 text-white text-[12px] font-bold shrink-0">{i + 1}</span>
              <div className="inline-flex bg-white border border-zinc-200 rounded-lg p-0.5 gap-0.5">
                {TIPOS_ITEM.map(tp => (
                  <button type="button" key={tp.v} onClick={() => tp.v !== it.tipo && mudar(i, { ...itemVazio(tp.v), _k: it._k, qtd: it.qtd, valor_unit: it.valor_unit, desconto_unit: it.desconto_unit, custo_unit: it.custo_unit })}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer ${it.tipo === tp.v ? 'bg-red-600 text-white' : 'text-zinc-500 hover:text-zinc-800'}`}>{tp.l}</button>
                ))}
              </div>
              <BuscaCatalogo tipo={it.tipo} catalogo={catalogo} onEscolher={(cad) => mudar(i, itemDoCatalogo(it.tipo, cad, it))} />
              <button type="button" onClick={() => remover(i)} disabled={itens.length === 1} title={itens.length === 1 ? 'A proposta precisa de pelo menos 1 item' : 'Tirar este item'}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"><Trash2 size={16} /></button>
            </div>

            <div className="p-3 flex flex-col gap-3">
              <div className="flex gap-3 items-start">
                {it.imagem
                  ? <img src={it.imagem} alt="" className="w-[88px] h-[66px] object-contain rounded-lg border border-zinc-200 bg-white shrink-0" />
                  : <div className="w-[88px] h-[66px] rounded-lg border border-dashed border-zinc-200 text-[10px] text-zinc-400 flex items-center justify-center text-center shrink-0">sem foto</div>}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 flex-1">
                  <Campo label="Marca"><input className={cx.input} value={it.marca} onChange={e => mudar(i, { marca: e.target.value })} /></Campo>
                  <Campo label="Modelo *"><input className={cx.input} value={it.modelo} onChange={e => mudar(i, { modelo: e.target.value })} /></Campo>
                  <Campo label="Ano"><input className={cx.input} value={it.ano} onChange={e => mudar(i, { ano: e.target.value })} /></Campo>
                  <Campo label="FINAME / NCM"><input className={cx.input} value={it.finame_ncm} onChange={e => mudar(i, { finame_ncm: e.target.value })} /></Campo>
                </div>
              </div>

              {/* ficha técnica (trator/autopropelido) ou descrição (implemento) */}
              {specs.length > 0 ? (
                <div>
                  <button type="button" onClick={() => setFichaAberta(f => ({ ...f, [it._k]: !aberta }))}
                    className="flex items-center gap-1.5 text-[12px] font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer">
                    <ChevronDown size={14} className={`transition-transform ${aberta ? 'rotate-180' : ''}`} />
                    Ficha técnica ({specs.filter(s => it.specs?.[s.chave]).length}/{specs.length} preenchidos)
                  </button>
                  {aberta && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-2">
                      {specs.map(s => (
                        <Campo key={s.chave} label={s.rotulo}><input className={cx.input} value={it.specs?.[s.chave] || ''} onChange={e => mudarSpec(i, s.chave, e.target.value)} /></Campo>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Campo label="Descrição técnica (sai no PDF)">
                  <textarea className={`${cx.input} min-h-[64px] resize-y`} value={it.descricao} onChange={e => mudar(i, { descricao: e.target.value })} />
                </Campo>
              )}

              {/* preço */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end bg-zinc-50 border border-zinc-100 rounded-lg p-2.5">
                <Campo label="Quantidade"><input type="number" min="1" className={cx.input} value={it.qtd} onChange={e => mudar(i, { qtd: e.target.value })} /></Campo>
                <Campo label="Valor unitário (R$) *"><input type="number" step="0.01" min="0" className={`${cx.input} font-semibold`} value={it.valor_unit || ''} onChange={e => mudar(i, { valor_unit: e.target.value })} /></Campo>
                <Campo label="Desconto por unidade (R$)"><input type="number" step="0.01" min="0" className={cx.input} value={it.desconto_unit || ''} onChange={e => mudar(i, { desconto_unit: e.target.value })} /></Campo>
                <Campo label="Custo por unidade (interno)"><input type="number" step="0.01" min="0" className={`${cx.input} text-zinc-500`} value={it.custo_unit ?? ''} placeholder="não sai no PDF" onChange={e => mudar(i, { custo_unit: e.target.value === '' ? null : e.target.value })} /></Campo>
                <div className="flex flex-col gap-1">
                  <span className={cx.label}>Total do item</span>
                  <span className="text-[15px] font-bold text-zinc-900 tabular-nums py-2">R$ {formatBRL(totalItem(it))}</span>
                </div>
              </div>
            </div>
          </div>
        )
      })}

      <button type="button" onClick={() => onChange([...itens, itemVazio('implemento')])}
        className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-zinc-300 text-sm font-semibold text-zinc-600 hover:border-red-400 hover:text-red-600 cursor-pointer">
        <Plus size={16} /> Adicionar outro item
      </button>

      {/* totais */}
      <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-[13px] text-zinc-600 px-1 tabular-nums">
        {t.desconto > 0 && <span>Preço cheio: <b className="text-zinc-800">R$ {formatBRL(t.bruto)}</b></span>}
        {t.desconto > 0 && <span>Desconto: <b className="text-amber-700">− R$ {formatBRL(t.desconto)}</b> ({t.bruto ? ((t.desconto / t.bruto) * 100).toFixed(1).replace('.', ',') : 0}%)</span>}
        {t.margem != null && <span>Margem prevista: <b className={t.margem >= 0 ? 'text-emerald-700' : 'text-red-600'}>R$ {formatBRL(t.margem)}</b>{t.liquido ? ` (${((t.margem / t.liquido) * 100).toFixed(1).replace('.', ',')}%)` : ''}</span>}
        <span className="text-[15px]">Total da proposta: <b className="text-red-600">R$ {formatBRL(t.liquido)}</b></span>
      </div>
    </div>
  )
}
