'use client'
// Ponto › Configuração › Ocorrências: férias, atestado, falta justificada, folga e abono parcial (últimos 90 dias).
// O dia com ocorrência não vira falta aqui; o selo amarelo lembra o RH de lançar também no Pontotel.
import { useMemo, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { TelaConfig } from '@/lib/ponto/tipos'
import { dataBR, dataSP, fmtMin, ROTULO_OCORRENCIA } from '@/lib/ponto/formato'
import { Botao, campo, Vazio } from '@/components/ponto/comum'
import { cartao, Retorno, rotulo, useAcao } from './acao'

type Oc = TelaConfig['ocorrencias'][number]
type Form = { id: string | null; funcionario_id: string; tipo: string; de: string; ate: string; minutos: string; observacao: string; registrada: boolean }
const vazio = (): Form => ({ id: null, funcionario_id: '', tipo: 'atestado', de: dataSP(), ate: dataSP(), minutos: '', observacao: '', registrada: false })

export default function Ocorrencias({ cfg }: { cfg: TelaConfig }) {
  const { rodar, ocupado, erroDe, okDe } = useAcao()
  const [f, setF] = useState<Form>(vazio)
  const [soFalta, setSoFalta] = useState(false)
  const pessoas = useMemo(() => cfg.pessoas.filter((p) => !p.demissao || p.id === f.funcionario_id).sort((a, b) => a.nome.localeCompare(b.nome)), [cfg.pessoas, f.funcionario_id])
  const lista = cfg.ocorrencias.filter((o) => !soFalta || !o.registrada_no_pontotel)
  const faltam = cfg.ocorrencias.filter((o) => !o.registrada_no_pontotel).length
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  function editar(o: Oc) {
    setF({ id: o.id, funcionario_id: o.pessoa.id, tipo: o.tipo, de: o.de, ate: o.ate, minutos: o.minutos_abonados ? String(o.minutos_abonados) : '',
      observacao: o.observacao ?? '', registrada: o.registrada_no_pontotel })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function salvar() {
    const r = await rodar('salvar', {
      acao: 'ocorrencia_salvar', id: f.id, funcionario_id: f.funcionario_id, tipo: f.tipo, de: f.de, ate: f.ate || f.de,
      minutos: f.tipo === 'abono_parcial' ? f.minutos : null, observacao: f.observacao, registrada_no_pontotel: f.registrada,
    }, f.id ? 'Ocorrência atualizada.' : 'Ocorrência criada. Os dias foram recalculados.')
    if (r !== null) setF(vazio())
  }

  return (
    <div className="space-y-4">
      <div className={cartao}>
        <h3 className="text-[15px] mb-3" style={{ fontWeight: 600 }}>{f.id ? 'Editar ocorrência' : 'Nova ocorrência'}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="lg:col-span-2"><span className={rotulo}>Pessoa</span>
            <select className={campo + ' w-full'} value={f.funcionario_id} onChange={(e) => set('funcionario_id', e.target.value)}>
              <option value="">Escolha…</option>
              {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.setor ? ` · ${p.setor}` : ''}</option>)}
            </select></label>
          <label className="lg:col-span-2"><span className={rotulo}>Tipo</span>
            <select className={campo + ' w-full'} value={f.tipo} onChange={(e) => set('tipo', e.target.value)}>
              {Object.entries(ROTULO_OCORRENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></label>
          <label><span className={rotulo}>De</span>
            <input type="date" className={campo + ' w-full'} value={f.de} onChange={(e) => setF((x) => ({ ...x, de: e.target.value, ate: x.ate < e.target.value ? e.target.value : x.ate }))} /></label>
          <label><span className={rotulo}>Até</span>
            <input type="date" className={campo + ' w-full'} value={f.ate} min={f.de} onChange={(e) => set('ate', e.target.value)} /></label>
          {f.tipo === 'abono_parcial' && (
            <label><span className={rotulo}>Minutos abonados por dia</span>
              <input type="number" min={1} max={600} className={campo + ' w-full tabular-nums'} value={f.minutos} onChange={(e) => set('minutos', e.target.value)} placeholder="Ex.: 90" /></label>
          )}
          <label className={f.tipo === 'abono_parcial' ? '' : 'sm:col-span-2'}><span className={rotulo}>Observação</span>
            <input className={campo + ' w-full'} value={f.observacao} onChange={(e) => set('observacao', e.target.value)} placeholder="Ex.: consulta médica" /></label>
        </div>
        <label className="inline-flex items-center gap-2 text-[13.5px] min-h-[40px] mt-2">
          <input type="checkbox" className="w-4 h-4" checked={f.registrada} onChange={(e) => set('registrada', e.target.checked)} /> Já registrei no Pontotel
        </label>
        <div className="flex flex-wrap gap-2 mt-2">
          <Botao tipo="principal" carregando={ocupado === 'salvar'} onClick={salvar}>{f.id ? 'Salvar alteração' : 'Criar ocorrência'}</Botao>
          {f.id && <Botao onClick={() => setF(vazio())}>Cancelar edição</Botao>}
        </div>
        <Retorno erro={erroDe('salvar')} ok={okDe('salvar')} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-[15px]" style={{ fontWeight: 600 }}>Últimos 90 dias</h3>
        {faltam > 0 && (
          <label className="inline-flex items-center gap-2 text-[13.5px] min-h-[40px]">
            <input type="checkbox" className="w-4 h-4" checked={soFalta} onChange={(e) => setSoFalta(e.target.checked)} />
            Só as que faltam registrar no Pontotel ({faltam})
          </label>
        )}
      </div>

      {lista.length === 0 ? <Vazio>Nenhuma ocorrência.</Vazio> : (
        <ul className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
          {lista.map((o) => {
            const chave = 'del-' + o.id
            return (
              <li key={o.id} className="px-4 py-3">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                  <div className="flex-1 min-w-[200px]">
                    <p style={{ fontWeight: 600 }}>{o.pessoa.nome}</p>
                    <p className="text-[13.5px] text-zinc-700">
                      {ROTULO_OCORRENCIA[o.tipo] ?? o.tipo} · <span className="tabular-nums">{o.de === o.ate ? dataBR(o.de) : `${dataBR(o.de)} a ${dataBR(o.ate)}`}</span>
                      {o.minutos_abonados ? <> · <span className="tabular-nums">{fmtMin(o.minutos_abonados)} abonados</span></> : null}
                    </p>
                    {o.observacao && <p className="text-[13px] text-zinc-500">{o.observacao}</p>}
                    {!o.registrada_no_pontotel && (
                      <span className="inline-block mt-1 text-[12px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300" style={{ fontWeight: 600 }}>
                        falta registrar no Pontotel
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Botao onClick={() => editar(o)}><Pencil size={14} /> Editar</Botao>
                    <Botao tipo="perigo" carregando={ocupado === chave}
                      onClick={() => { if (window.confirm(`Excluir ${ROTULO_OCORRENCIA[o.tipo] ?? o.tipo} de ${o.pessoa.nome}?`)) rodar(chave, { acao: 'ocorrencia_excluir', id: o.id }, 'Excluída.') }}>
                      <Trash2 size={14} /> Excluir
                    </Botao>
                  </div>
                </div>
                <Retorno erro={erroDe(chave)} />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
