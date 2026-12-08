'use client'
// Ponto › Configuração › Feriados: dias sem expediente por empresa (feriado = escala zero no dia).
// Adicionar/excluir recalcula o dia. Os municipais de Piraju o RH precisa preencher todo ano.
import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { TelaConfig } from '@/lib/ponto/tipos'
import { dataSP, diaCurto } from '@/lib/ponto/formato'
import { Botao, campo, Vazio } from '@/components/ponto/comum'
import { cartao, Retorno, rotulo, useAcao } from './acao'

const TIPOS: Record<string, string> = { nacional: 'Nacional', estadual: 'Estadual', municipal: 'Municipal', ponte: 'Ponte' }

export default function Feriados({ cfg }: { cfg: TelaConfig }) {
  const hoje = dataSP()
  const anoAtual = hoje.slice(0, 4)
  const { rodar, ocupado, erroDe, okDe } = useAcao()
  const [empresa, setEmpresa] = useState('Ambas')
  const [data, setData] = useState('')
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState('municipal')

  // O mesmo feriado nas duas empresas vira uma linha "Ambas".
  const grupos = useMemo(() => {
    const m = new Map<string, { data: string; descricao: string; tipo: string; empresas: string[] }>()
    for (const f of cfg.feriados) {
      const k = `${f.data}|${f.descricao}|${f.tipo}`
      const g = m.get(k) ?? { data: f.data, descricao: f.descricao, tipo: f.tipo, empresas: [] }
      g.empresas.push(f.empresa_ponto)
      m.set(k, g)
    }
    return [...m.values()].sort((a, b) => a.data.localeCompare(b.data))
  }, [cfg.feriados])

  const anos = [...new Set(grupos.map((g) => g.data.slice(0, 4)).concat(anoAtual))].sort().reverse()
  const [ano, setAno] = useState(anoAtual)
  const doAno = grupos.filter((g) => g.data.startsWith(ano))
  const semMunicipal = !grupos.some((g) => g.tipo === 'municipal' && g.data.startsWith(anoAtual))

  return (
    <div className="space-y-4">
      {semMunicipal && (
        <p className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-[13.5px] text-amber-950">
          <b>Feriados municipais de Piraju: pendentes até o RH preencher</b> (nenhum municipal cadastrado em {anoAtual}).
        </p>
      )}

      <div className={cartao}>
        <h3 className="text-[15px] mb-3" style={{ fontWeight: 600 }}>Adicionar feriado</h3>
        <div className="flex flex-wrap items-end gap-3">
          <label><span className={rotulo}>Empresa</span>
            <select className={campo} value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
              <option>Ambas</option><option>NOVA</option><option>CASTRO</option>
            </select></label>
          <label><span className={rotulo}>Data</span>
            <input type="date" className={campo} value={data} onChange={(e) => setData(e.target.value)} /></label>
          <label className="flex-1 min-w-[180px]"><span className={rotulo}>Nome</span>
            <input className={campo + ' w-full'} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Aniversário de Piraju" /></label>
          <label><span className={rotulo}>Tipo</span>
            <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></label>
          <Botao tipo="principal" carregando={ocupado === 'add'}
            onClick={async () => {
              const r = await rodar('add', { acao: 'feriado_salvar', empresa: empresa === 'Ambas' ? null : empresa, data, descricao: nome, tipo }, 'Feriado salvo.')
              if (r !== null) { setNome(''); setData('') }
            }}>
            Adicionar
          </Botao>
        </div>
        <Retorno erro={erroDe('add')} ok={okDe('add')} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {anos.map((a) => (
          <button key={a} type="button" onClick={() => setAno(a)}
            className={`min-h-[40px] px-4 rounded-xl border text-[13.5px] ${a === ano ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-300'}`} style={{ fontWeight: 600 }}>{a}</button>
        ))}
      </div>

      {doAno.length === 0 ? <Vazio>Nenhum feriado em {ano}.</Vazio> : (
        <ul className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
          {doAno.map((g) => {
            const emp = g.empresas.length > 1 ? 'Ambas' : g.empresas[0]
            const chave = `del-${g.data}-${emp}`
            return (
              <li key={chave} className={`px-4 py-2.5 ${g.data < hoje ? 'opacity-70' : ''}`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="tabular-nums w-[90px]" style={{ fontWeight: 600 }}>{diaCurto(g.data)}</span>
                  <span className="flex-1 min-w-[160px]">{g.descricao}</span>
                  <span className="text-[12.5px] px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700">{TIPOS[g.tipo] ?? g.tipo}</span>
                  <span className="text-[13px] text-zinc-600 w-[60px]">{emp}</span>
                  <Botao tipo="perigo" carregando={ocupado === chave} title="Excluir feriado"
                    onClick={() => {
                      if (!window.confirm(`Excluir "${g.descricao}" (${diaCurto(g.data)}) de ${emp}?`)) return
                      rodar(chave, { acao: 'feriado_salvar', empresa: emp === 'Ambas' ? null : emp, data: g.data, descricao: g.descricao, tipo: g.tipo, excluir: true }, 'Excluído.')
                    }}>
                    <Trash2 size={14} /> Excluir
                  </Botao>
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
