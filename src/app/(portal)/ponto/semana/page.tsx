'use client'
// Ponto › Semana (08/12/2026): por pessoa, quanto trabalhou na semana contra a escala (43h20) e o contrato (42h),
// o saldo de cada dia (seg–sex; clique abre o dia) e a projeção até sexta. No topo, a soma da equipe.
// Dados: GET /api/ponto/dados?tela=semana&semana=YYYY-MM-DD&empresa= (ponto_rpc_semana).
import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import type { DiaResumo, PessoaSemana, TelaSemana } from '@/lib/ponto/tipos'
import { dataBR, dataSP, diaCurto, fmtMin, fmtSaldoCurto, segundaDa, somaDias } from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Carregando, Erro, Vazio, campo, corSaldo } from '@/components/ponto/comum'

const DATA_OK = /^\d{4}-\d{2}-\d{2}$/
const EMPRESAS = [{ v: '', nome: 'Todas' }, { v: 'NOVA', nome: 'Nova' }, { v: 'CASTRO', nome: 'Castro' }]

export default function PaginaSemana() {
  return <Suspense fallback={<Carregando />}><Semana /></Suspense>
}

function Semana() {
  const router = useRouter()
  const sp = useSearchParams()
  const { ctx, versao, abrirDia } = usePonto()
  const hoje = ctx?.hoje ?? dataSP()
  const pedida = sp.get('semana')
  const semana = segundaDa(pedida && DATA_OK.test(pedida) ? pedida : hoje)
  const empresa = sp.get('empresa') === 'NOVA' || sp.get('empresa') === 'CASTRO' ? sp.get('empresa')! : ''
  const [setor, setSetor] = useState('')

  const { dados, erro, carregando } = usePontoTela<TelaSemana>('semana', { semana, empresa, v: String(versao) })

  const ir = (s: string, e: string) => {
    const q = new URLSearchParams()
    if (s !== segundaDa(hoje)) q.set('semana', s)
    if (e) q.set('empresa', e)
    router.replace(rotaNova(`/ponto/semana${q.size ? '?' + q : ''}`))
  }

  const setores = useMemo(() => [...new Set((dados?.pessoas ?? []).map((p) => p.setor || 'Sem setor'))].sort(), [dados])
  const pessoas = useMemo(() => (dados?.pessoas ?? []).filter((p) => !setor || (p.setor || 'Sem setor') === setor), [dados, setor])
  const soma = (k: 'trabalhado_min' | 'previsto_min' | 'contrato_proporcional_min') => pessoas.reduce((s, p) => s + (p[k] ?? 0), 0)
  const equipe = { trabalhado: soma('trabalhado_min'), previsto: soma('previsto_min'), contrato: soma('contrato_proporcional_min') }
  const dias = [0, 1, 2, 3, 4].map((i) => somaDias(semana, i))
  const ehAtual = semana === segundaDa(hoje)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => ir(somaDias(semana, -7), empresa)} aria-label="Semana anterior"
          className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-300 bg-white grid place-items-center hover:border-zinc-500"><ChevronLeft size={18} /></button>
        <span className="text-[14px] tabular-nums px-1" style={{ fontWeight: 600 }}>
          {dataBR(semana).slice(0, 5)} a {dataBR(somaDias(semana, 6)).slice(0, 5)}
          {ehAtual && <span className="ml-1.5 text-[12.5px] text-teal-700">esta semana</span>}
        </span>
        <button type="button" onClick={() => ir(somaDias(semana, 7), empresa)} aria-label="Semana seguinte"
          className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-300 bg-white grid place-items-center hover:border-zinc-500"><ChevronRight size={18} /></button>
        {!ehAtual && <button type="button" onClick={() => ir(segundaDa(hoje), empresa)} className="text-[13px] underline text-zinc-600 hover:text-zinc-900">esta semana</button>}
        <div className="flex gap-2 ml-auto flex-wrap">
          <select value={empresa} onChange={(e) => ir(semana, e.target.value)} className={campo} aria-label="Empresa">
            {EMPRESAS.map((e) => <option key={e.v} value={e.v}>{e.v ? e.nome : 'Todas as empresas'}</option>)}
          </select>
          <select value={setor} onChange={(e) => setSetor(e.target.value)} className={campo} aria-label="Setor">
            <option value="">Todos os setores</option>
            {setores.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {erro && <Erro>{erro}</Erro>}
      {!dados && carregando ? <Carregando /> : dados && (
        pessoas.length === 0 ? (
          <Vazio>Nenhum dia calculado nesta semana{setor ? ` no setor ${setor}` : ''}. As batidas aparecem depois que o RH importa o arquivo do Pontotel.</Vazio>
        ) : (
          <>
            <section className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
              <p className="text-[12.5px] text-zinc-500">Equipe na semana · {pessoas.length} {pessoas.length === 1 ? 'pessoa' : 'pessoas'}</p>
              <div className="grid grid-cols-3 gap-3 mt-1">
                <Numero rotulo="Trabalhado" valor={equipe.trabalhado} cor="text-zinc-900" />
                <Numero rotulo="Previsto (escala)" valor={equipe.previsto} cor="text-zinc-600"
                  extra={<span className={equipe.trabalhado - equipe.previsto < 0 ? 'text-rose-700' : 'text-blue-700'}>{fmtMin(equipe.trabalhado - equipe.previsto, true)}</span>} />
                <Numero rotulo="Contrato (até agora)" valor={equipe.contrato} cor="text-zinc-600"
                  extra={<span className={equipe.trabalhado - equipe.contrato > 0 ? 'text-amber-700' : 'text-zinc-500'}>{fmtMin(equipe.trabalhado - equipe.contrato, true)}</span>} />
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white">
              <div className="hidden md:grid grid-cols-[200px_1fr_auto] gap-4 px-4 pt-3 pb-1 text-[12px] text-zinc-500">
                <span>Pessoa</span><span>Semana: trabalhado × contrato × escala</span>
                <span className="grid grid-cols-5 gap-1 w-[290px] text-center">{dias.map((d) => <span key={d}>{diaCurto(d)}</span>)}</span>
              </div>
              <ul className="divide-y divide-zinc-100">
                {pessoas.map((p) => <Linha key={p.id} p={p} dias={dias} semana={semana} abrir={(d) => abrirDia(p.id, d)} />)}
              </ul>
            </section>
          </>
        )
      )}
    </div>
  )
}

function Numero({ rotulo, valor, cor, extra }: { rotulo: string; valor: number; cor: string; extra?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] text-zinc-500 truncate">{rotulo}</p>
      <p className={`text-[24px] md:text-[30px] leading-tight tabular-nums transition-all duration-300 ${cor}`} style={{ fontWeight: 650 }}>{fmtMin(valor)}</p>
      {extra && <p className="text-[12.5px] tabular-nums">{extra}</p>}
    </div>
  )
}

function Linha({ p, dias, semana, abrir }: { p: PessoaSemana; dias: string[]; semana: string; abrir: (d: string) => void }) {
  const porData = new Map(p.dias.map((d) => [d.data, d]))
  return (
    <li className="px-4 py-3 grid grid-cols-1 md:grid-cols-[200px_1fr_auto] gap-2 md:gap-4 md:items-center">
      <div className="min-w-0">
        <Link href={rotaNova(`/ponto/funcionario/${p.id}?mes=${semana.slice(0, 7)}-01`)} className="block text-[13.5px] text-zinc-900 hover:underline truncate" style={{ fontWeight: 600 }}>
          {p.nome}
        </Link>
        <p className="text-[12px] text-zinc-500 truncate">
          {p.setor || 'Sem setor'}{p.empresa === 'CASTRO' ? ' · Castro' : ''}
          {(p.dias_pendentes ?? 0) > 0 && (
            <span className="ml-1.5 inline-block rounded-full bg-rose-600 text-white px-1.5 text-[11px] tabular-nums" style={{ fontWeight: 600 }}>
              {p.dias_pendentes} {p.dias_pendentes === 1 ? 'pendente' : 'pendentes'}
            </span>
          )}
        </p>
      </div>
      <div className="min-w-0">
        <Bala p={p} />
        {p.texto_projecao && <p className="text-[12px] text-zinc-500 mt-0.5">{p.texto_projecao}</p>}
      </div>
      <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
        <div className="grid grid-cols-5 gap-1 min-w-[290px] w-[290px]">
          {dias.map((d) => <Celula key={d} data={d} dia={porData.get(d)} abrir={() => abrir(d)} />)}
        </div>
      </div>
    </li>
  )
}

/** Barra-bala: barra = trabalhado; traço em 42h (contrato) e 43h20 (escala), com os números escritos. */
function Bala({ p }: { p: PessoaSemana }) {
  const feito = p.trabalhado_min ?? 0
  const contrato = p.contrato_semanal_min, escala = p.escala_semanal_min
  const max = Math.max(feito, contrato ?? 0, escala ?? 0, 60) * 1.08
  const pc = (m: number) => `${(m / max) * 100}%`
  const acima = contrato !== null && feito > contrato
  return (
    <svg width="100%" height={46} className="block overflow-visible" role="img"
      aria-label={`Trabalhou ${fmtMin(feito)} de ${fmtMin(escala)} da escala; contrato ${fmtMin(contrato)}`}>
      <rect x={0} y={16} width="100%" height={14} rx={4} fill="#f4f4f5" />
      <rect x={0} y={16} width={pc(feito)} height={14} rx={4} fill={acima ? '#d97706' : '#0f766e'} opacity={0.85} style={{ transition: 'width 300ms' }} />
      {contrato !== null && (
        <g>
          <line x1={pc(contrato)} x2={pc(contrato)} y1={12} y2={34} stroke="#18181b" strokeWidth={2} />
          <text x={pc(contrato)} y={44} fontSize={10.5} fill="#3f3f46" textAnchor="middle">contrato {fmtMin(contrato)}</text>
        </g>
      )}
      {escala !== null && (
        <g>
          <line x1={pc(escala)} x2={pc(escala)} y1={12} y2={34} stroke="#a1a1aa" strokeWidth={2} strokeDasharray="3 2" />
          <text x={pc(escala)} y={10} fontSize={10.5} fill="#71717a" textAnchor="end">escala {fmtMin(escala)}</text>
        </g>
      )}
      <text x={4} y={10} fontSize={11.5} fill="#18181b" style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fmtMin(feito)}</text>
    </svg>
  )
}

function Celula({ data, dia, abrir }: { data: string; dia: DiaResumo | undefined; abrir: () => void }) {
  const base = 'min-h-[40px] rounded-lg text-[13px] tabular-nums grid place-items-center leading-tight transition-colors duration-300'
  const rot = <span className="md:hidden block text-[10px] opacity-70">{diaCurto(data).slice(0, 3)}</span>
  if (!dia) return <div className={`${base} bg-zinc-50 text-zinc-300`}><span>{rot}—</span></div>
  let txt: string, st: React.CSSProperties = {}, cls = ''
  if (dia.feriado) { txt = 'feriado'; cls = 'bg-zinc-100 text-zinc-500 text-[11px]' }
  else if (dia.status === 'folga') { txt = 'folga'; cls = 'bg-zinc-100 text-zinc-500 text-[11px]' }
  else if (dia.status === 'incompleto') { txt = '?'; cls = 'bg-rose-50 text-rose-700 border border-rose-300' }
  else if (dia.status === 'em_andamento' && dia.saldo_min === null) { txt = '…'; cls = 'bg-sky-50 text-sky-800' }
  else { const c = corSaldo(dia.saldo_min); txt = fmtSaldoCurto(dia.saldo_min); st = { background: c.bg, color: c.fg } }
  return (
    <button type="button" onClick={abrir} className={`${base} ${cls} hover:ring-2 hover:ring-zinc-400`} style={{ ...st, fontWeight: 600 }}
      aria-label={`${diaCurto(data)}: ${txt}`}>
      <span>{rot}{txt}</span>
    </button>
  )
}
