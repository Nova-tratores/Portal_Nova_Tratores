'use client'
// Ponto › Configuração › Pessoas: quem está no ponto, em que empresa bate, qual jornada usa e se assinou o termo.
// Aqui o RH só troca a jornada; nome, CPF e setor se corrigem no app do RH (o robô das 05:50 copia).
import { useMemo, useState } from 'react'
import Link from 'next/link'
import type { TelaConfig } from '@/lib/ponto/tipos'
import { dataBR, dataSP, fmtMin } from '@/lib/ponto/formato'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import { Botao, campo, Vazio } from '@/components/ponto/comum'
import { Retorno, rotulo, useAcao } from './acao'

type Pessoa = TelaConfig['pessoas'][number]
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function TrocarJornada({ p, cfg, aoFechar }: { p: Pessoa; cfg: TelaConfig; aoFechar: () => void }) {
  const modelos = cfg.modelos.filter((m) => m.empresa === p.empresa_ponto && m.ativo)
  const [modelo, setModelo] = useState(p.modelo?.id && modelos.some((m) => m.id === p.modelo?.id) ? p.modelo.id : modelos[0]?.id ?? '')
  const [desde, setDesde] = useState(dataSP())
  const { rodar, ocupado, erroDe } = useAcao()
  const chave = 'jornada-' + p.id
  if (modelos.length === 0) return <p className="text-[13px] text-amber-800">Nenhuma jornada ativa da empresa {p.empresa_ponto}. Crie uma na aba Jornada.</p>
  return (
    <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1">
          <span className={rotulo}>Nova jornada ({p.empresa_ponto})</span>
          <select className={campo + ' w-full'} value={modelo} onChange={(e) => setModelo(e.target.value)}>
            {modelos.map((m) => <option key={m.id} value={m.id}>{m.nome} · contrato {fmtMin(m.contrato_min)}</option>)}
          </select>
        </label>
        <label>
          <span className={rotulo}>A partir de</span>
          <input type="date" className={campo} value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <Botao tipo="principal" carregando={ocupado === chave}
          onClick={async () => { if (await rodar(chave, { acao: 'jornada_atribuir', funcionario_id: p.id, modelo_id: modelo, desde })) aoFechar() }}>
          Salvar jornada
        </Botao>
        <Botao onClick={aoFechar}>Cancelar</Botao>
      </div>
      <p className="text-[12.5px] text-zinc-500 mt-2">Os dias a partir dessa data são recalculados com a nova jornada.</p>
      <Retorno erro={erroDe(chave)} />
    </div>
  )
}

export default function Pessoas({ cfg }: { cfg: TelaConfig }) {
  const [busca, setBusca] = useState('')
  const [desligados, setDesligados] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)

  const lista = useMemo(() => cfg.pessoas
    .filter((p) => desligados || !p.demissao)
    .filter((p) => !busca.trim() || semAcento(`${p.nome} ${p.setor ?? ''} ${p.empresa_ponto}`).includes(semAcento(busca.trim()))),
  [cfg.pessoas, busca, desligados])

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-[13.5px] text-sky-900">
        Nome, CPF e setor se corrigem no <b>app do RH</b>. O robô das <b>05:50</b> copia para cá. Aqui você só troca a jornada.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input className={campo + ' flex-1 min-w-[200px]'} placeholder="Buscar por nome, setor ou empresa" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <label className="inline-flex items-center gap-2 text-[13.5px] min-h-[40px]">
          <input type="checkbox" checked={desligados} onChange={(e) => setDesligados(e.target.checked)} className="w-4 h-4" /> Mostrar desligados
        </label>
        <span className="text-[13px] text-zinc-500 tabular-nums">{lista.length} pessoa(s)</span>
      </div>

      {lista.length === 0 ? <Vazio>Ninguém encontrado.</Vazio> : (
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full text-[13.5px] min-w-[860px]">
            <thead className="bg-zinc-50 text-zinc-600 text-[12.5px]">
              <tr>
                <th className="text-left px-3 py-2.5">Nome</th>
                <th className="text-left px-3 py-2.5">Setor</th>
                <th className="text-left px-3 py-2.5">Empresa</th>
                <th className="text-left px-3 py-2.5">Jornada atual</th>
                <th className="text-left px-3 py-2.5">Termo</th>
                <th className="text-right px-3 py-2.5">Batidas 30 dias</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {lista.map((p) => (
                <FragmentoPessoa key={p.id} p={p} cfg={cfg} aberto={aberto === p.id} abrir={() => setAberto(aberto === p.id ? null : p.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function FragmentoPessoa({ p, cfg, aberto, abrir }: { p: Pessoa; cfg: TelaConfig; aberto: boolean; abrir: () => void }) {
  const avisos = [!p.tem_cpf && 'sem CPF', !p.setor && 'sem setor', !p.modelo && 'sem jornada'].filter(Boolean) as string[]
  return (
    <>
      <tr className={p.demissao ? 'opacity-60' : ''}>
        <td className="px-3 py-2.5">
          <Link href={rotaNova('/ponto/funcionario/' + p.id)} className="hover:underline" style={{ fontWeight: 600 }}>{p.nome}</Link>
          {p.demissao && <span className="ml-1.5 text-[12px] text-zinc-500">desligado em {dataBR(p.demissao)}</span>}
          {avisos.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {avisos.map((a) => <span key={a} className="text-[11.5px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900">{a}</span>)}
            </div>
          )}
        </td>
        <td className="px-3 py-2.5">{p.setor ?? <span className="text-amber-800">—</span>}</td>
        <td className="px-3 py-2.5">
          <span>contrato {p.empresa_contrato}</span>
          <span className="block text-[12.5px] text-zinc-500">bate em {p.empresa_ponto}</span>
        </td>
        <td className="px-3 py-2.5">
          {p.modelo ? <>{p.modelo.nome}<span className="block text-[12.5px] text-zinc-500">desde {dataBR(p.modelo.desde)}</span></> : <span className="text-amber-800">nenhuma</span>}
        </td>
        <td className="px-3 py-2.5">{p.termo ? <span className="text-emerald-700">sim</span> : <span className="text-zinc-500">não</span>}</td>
        <td className={`px-3 py-2.5 text-right tabular-nums ${p.batidas_30d === 0 && !p.demissao ? 'text-amber-800' : ''}`}>{p.batidas_30d}</td>
        <td className="px-3 py-2.5 text-right">
          <button type="button" onClick={abrir} className="min-h-[40px] px-3 rounded-xl border border-zinc-300 text-[13px] hover:border-zinc-500" style={{ fontWeight: 600 }}>
            {aberto ? 'Fechar' : 'Trocar jornada'}
          </button>
        </td>
      </tr>
      {aberto && (
        <tr><td colSpan={7} className="px-3 pb-3"><TrocarJornada p={p} cfg={cfg} aoFechar={abrir} /></td></tr>
      )}
    </>
  )
}
