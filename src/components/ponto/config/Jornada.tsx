'use client'
// Ponto › Configuração › Jornada: editor dos modelos de escala (seg…dom). O total da semana é somado na hora,
// enquanto o RH digita, e avisa quando não bate com o contrato (ex.: escala 43h20 × contrato 42h).
import { useState } from 'react'
import type { ModeloDia, TelaConfig } from '@/lib/ponto/tipos'
import { fmtMin, hmParaMin, NOMES_DIA_SEMANA } from '@/lib/ponto/formato'
import { Botao, campo, Vazio } from '@/components/ponto/comum'
import { cartao, Retorno, rotulo, useAcao } from './acao'

type Modelo = TelaConfig['modelos'][number]
type Linha = { folga: boolean; entrada: string; saida_intervalo: string; volta_intervalo: string; saida: string }

const linhaDe = (d: ModeloDia | undefined): Linha => ({
  folga: d ? d.folga : true,
  entrada: d?.entrada ?? '', saida_intervalo: d?.saida_intervalo ?? '', volta_intervalo: d?.volta_intervalo ?? '', saida: d?.saida ?? '',
})
const iguais = (a: Linha, b: Linha) => a.folga === b.folga && (a.folga || (a.entrada === b.entrada && a.saida_intervalo === b.saida_intervalo && a.volta_intervalo === b.volta_intervalo && a.saida === b.saida))

/** Minutos trabalhados previstos na linha (null = horário incompleto). */
function carga(l: Linha): number | null {
  if (l.folga) return 0
  const [e, si, vi, s] = [l.entrada, l.saida_intervalo, l.volta_intervalo, l.saida].map(hmParaMin)
  if (e === null || si === null || vi === null || s === null) return null
  const manha = (si - e + 1440) % 1440
  const tarde = (s - vi + 1440) % 1440
  return manha + tarde
}

/** "42:00" ou "42h" ou "42h30" → minutos. */
function lerHoras(t: string): number | null {
  const m = /^\s*(\d{1,3})\s*(?:[:h]\s*(\d{1,2})?)?\s*$/i.exec(t)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2] || 0)
}
const horasTexto = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`

function Editor({ m }: { m: Modelo }) {
  const originais = [1, 2, 3, 4, 5, 6, 7].map((d) => linhaDe(m.dias?.find((x) => x.isodow === d)))
  const [linhas, setLinhas] = useState<Linha[]>(originais)
  const [nome, setNome] = useState(m.nome)
  const [contrato, setContrato] = useState(horasTexto(m.contrato_min))
  const [ativo, setAtivo] = useState(m.ativo)
  const { rodar, ocupado, erroDe, okDe, setErro } = useAcao()

  const cargas = linhas.map(carga)
  const total = cargas.reduce<number>((s, c) => s + (c ?? 0), 0)
  const contratoMin = lerHoras(contrato) ?? m.contrato_min
  const delta = total - contratoMin
  const muda = (i: number, campoNome: keyof Linha, v: string | boolean) =>
    setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, [campoNome]: v } : l)))

  return (
    <div className="space-y-4">
      <div className={cartao}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-1 min-w-[200px]"><span className={rotulo}>Nome do modelo</span>
            <input className={campo + ' w-full'} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
          <label><span className={rotulo}>Contrato por semana (horas:min)</span>
            <input className={campo + ' w-[120px] tabular-nums'} value={contrato} onChange={(e) => setContrato(e.target.value)} placeholder="42:00" /></label>
          <label className="inline-flex items-center gap-2 text-[13.5px] min-h-[40px]">
            <input type="checkbox" className="w-4 h-4" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} /> Ativo
          </label>
          <Botao tipo="principal" carregando={ocupado === 'modelo'}
            onClick={() => {
              const c = lerHoras(contrato)
              if (c === null || c <= 0) { setErro({ chave: 'modelo', msg: 'Escreva o contrato em horas, ex.: 42:00.' }); return }
              return rodar('modelo', { acao: 'jornada_modelo_salvar', id: m.id, empresa: m.empresa, nome, contrato_min: c, ativo })
            }}>
            Salvar nome e contrato
          </Botao>
        </div>
        <p className="text-[12.5px] text-zinc-500 mt-2">{m.empresa} · {m.pessoas} pessoa(s) usando hoje.</p>
        <Retorno erro={erroDe('modelo')} ok={okDe('modelo')} />
      </div>

      <div className={`rounded-2xl border px-4 py-3 ${delta !== 0 ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
        <p className="text-[15px] tabular-nums" style={{ fontWeight: 600 }}>
          Escala soma {fmtMin(total)} · contrato {fmtMin(contratoMin)}{delta !== 0 ? ` · ${fmtMin(delta, true)}` : ' · bate certinho'}
        </p>
        {delta > 0 && <p className="text-[12.5px] mt-0.5">Cada pessoa nesta escala trabalha {fmtMin(delta)} a mais que o contrato toda semana (potencial hora extra).</p>}
        {delta < 0 && <p className="text-[12.5px] mt-0.5">A escala tem {fmtMin(-delta)} a menos que o contrato por semana.</p>}
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
        {linhas.map((l, i) => {
          const chave = 'dia-' + (i + 1)
          const mudou = !iguais(l, originais[i])
          const c = cargas[i]
          return (
            <div key={i} className="px-3 md:px-4 py-3">
              <div className="flex flex-wrap items-end gap-2 md:gap-3">
                <div className="w-[90px]">
                  <p className="text-[14px]" style={{ fontWeight: 600 }}>{NOMES_DIA_SEMANA[i + 1]}</p>
                  <p className={`text-[12.5px] tabular-nums ${c === null ? 'text-rose-700' : 'text-zinc-500'}`}>{l.folga ? 'folga' : c === null ? 'incompleto' : fmtMin(c)}</p>
                </div>
                <label className="inline-flex items-center gap-2 text-[13.5px] min-h-[40px] w-[80px]">
                  <input type="checkbox" className="w-4 h-4" checked={l.folga} onChange={(e) => muda(i, 'folga', e.target.checked)} /> Folga
                </label>
                {!l.folga && ([
                  ['entrada', 'Entrada'], ['saida_intervalo', 'Saída almoço'], ['volta_intervalo', 'Volta almoço'], ['saida', 'Saída'],
                ] as [keyof Linha, string][]).map(([k, r]) => (
                  <label key={k}><span className={rotulo}>{r}</span>
                    <input type="time" className={campo + ' w-[118px] tabular-nums'} value={l[k] as string} onChange={(e) => muda(i, k, e.target.value)} /></label>
                ))}
                {!l.folga && hmParaMin(l.volta_intervalo) !== null && hmParaMin(l.saida_intervalo) !== null && (
                  <span className="text-[12.5px] text-zinc-500 self-center tabular-nums">almoço {fmtMin((hmParaMin(l.volta_intervalo)! - hmParaMin(l.saida_intervalo)! + 1440) % 1440)}</span>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {mudou && <span className="text-[12px] text-amber-800">não salvo</span>}
                  <Botao tipo={mudou ? 'principal' : 'secundario'} disabled={!mudou || (c === null)} carregando={ocupado === chave}
                    onClick={() => rodar(chave, { acao: 'jornada_dia_salvar', modelo_id: m.id, isodow: i + 1, folga: l.folga,
                      entrada: l.entrada, saida_intervalo: l.saida_intervalo, volta_intervalo: l.volta_intervalo, saida: l.saida }, `${NOMES_DIA_SEMANA[i + 1]} salva.`)}>
                    Salvar
                  </Botao>
                </div>
              </div>
              <Retorno erro={erroDe(chave)} ok={okDe(chave)} />
            </div>
          )
        })}
      </div>
      <p className="text-[12.5px] text-zinc-500">Mudar o horário vale para todas as pessoas desta jornada. Para recalcular dias passados use “Recalcular período” em Saúde.</p>
    </div>
  )
}

function NovoModelo({ cfg, aoCriar }: { cfg: TelaConfig; aoCriar: (id: string) => void }) {
  const [empresa, setEmpresa] = useState('NOVA')
  const [nome, setNome] = useState('')
  const [contrato, setContrato] = useState('42:00')
  const [copiar, setCopiar] = useState(cfg.modelos[0]?.id ?? '')
  const { rodar, ocupado, erroDe } = useAcao()
  return (
    <div className={cartao}>
      <h3 className="text-[15px] mb-3" style={{ fontWeight: 600 }}>Novo modelo de jornada</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label><span className={rotulo}>Empresa</span>
          <select className={campo} value={empresa} onChange={(e) => setEmpresa(e.target.value)}><option>NOVA</option><option>CASTRO</option></select></label>
        <label className="flex-1 min-w-[180px]"><span className={rotulo}>Nome</span>
          <input className={campo + ' w-full'} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Oficina 07h–17h" /></label>
        <label><span className={rotulo}>Contrato (horas:min)</span>
          <input className={campo + ' w-[110px]'} value={contrato} onChange={(e) => setContrato(e.target.value)} /></label>
        <label className="min-w-[200px]"><span className={rotulo}>Copiar horários de</span>
          <select className={campo + ' w-full'} value={copiar} onChange={(e) => setCopiar(e.target.value)}>
            <option value="">Começar vazio (tudo folga)</option>
            {cfg.modelos.map((m) => <option key={m.id} value={m.id}>{m.empresa} · {m.nome}</option>)}
          </select></label>
        <Botao tipo="principal" carregando={ocupado === 'novo'}
          onClick={async () => {
            const r = await rodar<{ id: string }>('novo', { acao: 'jornada_modelo_salvar', empresa, nome, contrato_min: lerHoras(contrato) ?? 0, copiar_de: copiar || null }, 'Criado.')
            if (r?.id) { setNome(''); aoCriar(r.id) }
          }}>
          Criar modelo
        </Botao>
      </div>
      <Retorno erro={erroDe('novo')} />
    </div>
  )
}

export default function Jornada({ cfg }: { cfg: TelaConfig }) {
  const [sel, setSel] = useState<string | null>(null)
  const [novo, setNovo] = useState(false)
  const atual = cfg.modelos.find((m) => m.id === sel) ?? cfg.modelos[0] ?? null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {cfg.modelos.map((m) => {
          const on = atual?.id === m.id
          const soma = m.dias?.reduce((s, d) => s + (d.carga_min || 0), 0) ?? 0
          return (
            <button key={m.id} type="button" onClick={() => { setSel(m.id); setNovo(false) }}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-left text-[13px] ${on ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 bg-white hover:border-zinc-500'} ${m.ativo ? '' : 'opacity-60'}`}>
              <span style={{ fontWeight: 600 }}>{m.empresa} · {m.nome}</span>
              <span className={`block text-[12px] tabular-nums ${on ? 'text-zinc-300' : 'text-zinc-500'}`}>
                {fmtMin(soma)} escala · {fmtMin(m.contrato_min)} contrato · {m.pessoas} pessoa(s){m.ativo ? '' : ' · inativo'}
              </span>
            </button>
          )
        })}
        <button type="button" onClick={() => setNovo(!novo)} className="min-h-[40px] px-3 rounded-xl border border-dashed border-zinc-400 text-[13px] hover:border-zinc-700" style={{ fontWeight: 600 }}>
          + Novo modelo
        </button>
      </div>
      {novo && <NovoModelo cfg={cfg} aoCriar={(id) => { setSel(id); setNovo(false) }} />}
      {!atual ? <Vazio>Nenhum modelo de jornada ainda. Crie o primeiro.</Vazio>
        : <Editor key={atual.id} m={atual} />}

    </div>
  )
}
