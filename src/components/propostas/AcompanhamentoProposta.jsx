'use client'
// Seção "Acompanhamento": vendedor (obrigatório), próximo contato e previsão de fechamento.
// Quem preenche a proposta escolhe o vendedor; ao salvar com data de próximo
// contato, o vendedor recebe o recado no app de vendas (sino + celular) e é
// lembrado na véspera e no dia.
import { CalendarClock } from 'lucide-react'

export const TIPOS_CONTATO = [
  { v: 'visita', l: 'Visita' },
  { v: 'ligacao', l: 'Ligação' },
  { v: 'whatsapp', l: 'WhatsApp' },
]

// Tags prontas (origem do cliente) vêm primeiro, nesta ordem; as outras depois, em ordem alfabética.
const PRONTAS = ['vendedor', 'whatsapp', 'instagram', 'site']
export function ordenarTags(tags) {
  const ix = (t) => { const i = PRONTAS.indexOf(String(t.nome || '').trim().toLowerCase()); return i < 0 ? 99 : i }
  return [...(tags || [])].sort((a, b) => ix(a) - ix(b) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'))
}

const hojeISO = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)

export default function AcompanhamentoProposta({ dados, onChange, vendedores, tags }) {
  const set = (patch) => onChange({ ...dados, ...patch })
  const input = 'w-full bg-white border border-zinc-200 rounded-lg px-3 py-2 text-[14px] text-zinc-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/15'
  const label = 'text-[11px] font-semibold text-zinc-800'
  const atrasado = dados.proximo_contato && dados.proximo_contato < hojeISO()
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1"><span className={label}>Vendedor *</span>
          <select value={dados.vendedor_id ?? ''} onChange={e => set({ vendedor_id: e.target.value })} className={`${input} cursor-pointer ${!dados.vendedor_id ? 'border-amber-300 bg-amber-50/40' : ''}`}>
            <option value="">Escolha o vendedor…</option>
            {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1"><span className={label}>Previsão de fechamento</span>
          <input type="date" value={dados.previsao_fechamento || ''} onChange={e => set({ previsao_fechamento: e.target.value || null })} className={input} />
        </label>
      </div>

      {/* Tag = de onde veio o cliente (obrigatória). As prontas primeiro; as outras (eventos etc.) depois. */}
      <div className="flex flex-col gap-1.5">
        <span className={label}>De onde veio o cliente (tag) *</span>
        <div className={`flex flex-wrap gap-1.5 ${!dados.tag_id ? 'p-1.5 -m-1.5 rounded-xl bg-amber-50/70' : ''}`}>
          {ordenarTags(tags).map(t => {
            const on = String(dados.tag_id ?? '') === String(t.id)
            const cor = t.cor || '#52525b'
            return (
              <button type="button" key={t.id} onClick={() => set({ tag_id: on ? '' : t.id })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-semibold border transition-all cursor-pointer active:scale-95"
                style={on ? { background: cor, borderColor: cor, color: '#fff' } : { background: '#fff', borderColor: cor + '55', color: cor }}>
                <span className="w-2 h-2 rounded-full" style={{ background: on ? '#fff' : cor }} /> {t.nome}
              </button>
            )
          })}
        </div>
      </div>

      <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50/60">
        <div className="flex items-center gap-2 mb-2.5 text-[13px] font-semibold text-zinc-800">
          <CalendarClock size={16} className="text-red-600" /> Próximo contato com o cliente
          {atrasado && <span className="text-[11px] font-bold text-red-600 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">atrasado</span>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[160px_190px_1fr] gap-3">
          <label className="flex flex-col gap-1"><span className={label}>Data</span>
            <input type="date" min={hojeISO()} value={dados.proximo_contato || ''} onChange={e => set({ proximo_contato: e.target.value || null })} className={input} />
          </label>
          <div className="flex flex-col gap-1"><span className={label}>Tipo</span>
            <div className="inline-flex bg-white border border-zinc-200 rounded-lg p-0.5 gap-0.5">
              {TIPOS_CONTATO.map(t => (
                <button type="button" key={t.v} onClick={() => set({ proximo_contato_tipo: t.v })}
                  className={`flex-1 px-2 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer ${(dados.proximo_contato_tipo || 'visita') === t.v ? 'bg-red-600 text-white' : 'text-zinc-800 hover:text-zinc-800'}`}>{t.l}</button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1"><span className={label}>Recado para o vendedor</span>
            <input value={dados.proximo_contato_obs || ''} onChange={e => set({ proximo_contato_obs: e.target.value })} placeholder="Ex.: levar folder do JIVO, falar com o filho" className={input} />
          </label>
        </div>
        <p className="text-[11.5px] text-zinc-800 mt-2">Ao salvar, o vendedor recebe o aviso no app de vendas e é lembrado na véspera e no dia.</p>
      </div>
    </div>
  )
}
