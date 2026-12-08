'use client'
// Ponto › Hoje (08/12/2026): quem está dentro agora, no almoço, já saiu ou ainda não bateu; a régua do dia de
// cada pessoa (agrupada por setor) com o anel da semana, e a curva "pessoas dentro" ao longo do dia.
// Dados: GET /api/ponto/dados?tela=hoje (ponto_rpc_hoje). As batidas só chegam depois que o RH importa o AFD.
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import type { PessoaHoje, TelaHoje } from '@/lib/ponto/tipos'
import { dataSP, diaCurto, fmtMin, hmParaMin, idade, minParaHm, minutoDoDia, somaDias, ROTULO_OCORRENCIA } from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Carregando, Erro, Kpi, Vazio, campo } from '@/components/ponto/comum'
import ReguaDia from '@/components/ponto/ReguaDia'

const DATA_OK = /^\d{4}-\d{2}-\d{2}$/
const LIMITE_CHEGADA = 7 * 60 + 45   // 07:45
const CURVA_INI = 6 * 60, CURVA_FIM = 19 * 60, PASSO = 5

export default function PaginaHoje() {
  return <Suspense fallback={<Carregando />}><Hoje /></Suspense>
}

/** Trabalha hoje = tem escala com carga, sem folga/feriado e sem ocorrência (férias, atestado…). */
const trabalhaHoje = (p: PessoaHoje) => !!p.escala && !p.escala.folga && p.escala.previsto_min > 0 && !p.ocorrencia
const dentro = (p: PessoaHoje) => (p.pares.length > 0 && !!p.pares[p.pares.length - 1].aberto) || p.marcacoes.length % 2 === 1

function Hoje() {
  const router = useRouter()
  const sp = useSearchParams()
  const { ctx, versao, abrirDia } = usePonto()
  const hojeSP = ctx?.hoje ?? dataSP()
  const pedida = sp.get('data')
  const data = pedida && DATA_OK.test(pedida) ? pedida : hojeSP

  const { dados, erro, carregando } = usePontoTela<TelaHoje>('hoje', { data, v: String(versao) }, 60_000)

  // Linha "agora": anda a cada 30 s (só no dia de hoje).
  const [agora, setAgora] = useState(() => new Date().toISOString())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date().toISOString()), 30_000)
    return () => clearInterval(t)
  }, [])
  const ehHoje = data === dataSP(agora)
  const agoraMin = ehHoje ? minutoDoDia(agora, data) : null

  const irPara = (d: string) => router.replace(rotaNova(d === hojeSP ? '/ponto' : `/ponto?data=${d}`))

  const pessoas = useMemo(() => dados?.pessoas ?? [], [dados])
  const nums = useMemo(() => {
    const comEscala = pessoas.filter(trabalhaHoje)
    const almoco = pessoas.filter((p) => {
      if (p.marcacoes.length !== 2) return false
      const si = hmParaMin(p.escala?.saida_intervalo)
      return !ehHoje || (si !== null && agoraMin !== null && agoraMin >= si)
    })
    const semBatida = comEscala.filter((p) => p.marcacoes.length === 0)
    return {
      total: comEscala.length,
      dentro: pessoas.filter(dentro).length,
      almoco: ehHoje ? almoco.length : 0,
      sairam: pessoas.filter((p) => p.marcacoes.length >= 4 && p.marcacoes.length % 2 === 0).length,
      semBatida: ehHoje ? (agoraMin !== null && agoraMin >= LIMITE_CHEGADA ? semBatida.length : null) : semBatida.length,
    }
  }, [pessoas, ehHoje, agoraMin])

  const porSetor = useMemo(() => {
    const m = new Map<string, PessoaHoje[]>()
    for (const p of pessoas) { const k = p.setor || 'Sem setor'; m.set(k, [...(m.get(k) || []), p]) }
    return [...m.entries()]
  }, [pessoas])

  const atrasado = !ctx?.dados_de || Date.parse(agora) - Date.parse(ctx.dados_de) > 2 * 3600_000

  return (
    <div className="space-y-5">
      {/* Data */}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => irPara(somaDias(data, -1))} aria-label="Dia anterior"
          className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-300 bg-white grid place-items-center hover:border-zinc-500"><ChevronLeft size={18} /></button>
        <input type="date" value={data} onChange={(e) => DATA_OK.test(e.target.value) && irPara(e.target.value)} className={campo} aria-label="Dia" />
        <button type="button" onClick={() => irPara(somaDias(data, 1))} aria-label="Dia seguinte"
          className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-300 bg-white grid place-items-center hover:border-zinc-500"><ChevronRight size={18} /></button>
        <span className="text-[13.5px] text-zinc-600" style={{ fontWeight: 600 }}>{ehHoje ? 'Hoje' : diaCurto(data)}</span>
        {!ehHoje && <button type="button" onClick={() => irPara(hojeSP)} className="text-[13px] underline text-zinc-600 hover:text-zinc-900">voltar para hoje</button>}
      </div>

      {ehHoje && (
        <p className={`text-[12.5px] flex items-start gap-1.5 ${atrasado ? 'text-amber-800' : 'text-zinc-500'}`}>
          <Info size={14} className="mt-[1px] shrink-0" />
          <span>
            O portal só vê as batidas depois que o RH importa o arquivo do Pontotel
            {ctx?.dados_de ? <> (última importação {idade(ctx.dados_de, Date.parse(agora))})</> : <> (nenhuma importação ainda)</>}.
            {atrasado && ' Quem bateu depois disso ainda aparece como sem batida.'}
          </span>
        </p>
      )}

      {erro && <Erro>{erro}</Erro>}
      {!dados && carregando ? <Carregando /> : dados && (
        pessoas.length === 0 ? (
          <Vazio>Ninguém com jornada neste dia. O RH precisa rodar o robô de pessoas em /agendamentos.</Vazio>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi rotulo={ehHoje ? 'Dentro agora' : 'Ficou com batida aberta'}
                valor={<>{nums.dentro}<span className="text-[18px] text-zinc-400">/{nums.total}</span></>}
                detalhe={`${nums.total} com jornada ${ehHoje ? 'hoje' : 'no dia'}`} cor="text-emerald-700" />
              <Kpi rotulo="No almoço" valor={ehHoje ? nums.almoco : '—'} detalhe={ehHoje ? 'bateu a saída e não voltou' : 'só no dia de hoje'} cor="text-sky-700" />
              <Kpi rotulo="Já saíram" valor={nums.sairam} detalhe="4 batidas ou mais" />
              <Kpi rotulo={ehHoje ? 'Sem batida até 07:45' : 'Sem batida no dia'}
                valor={nums.semBatida === null ? '—' : nums.semBatida}
                detalhe={nums.semBatida === null ? 'conta a partir das 07:45' : 'tinham jornada, sem folga nem ocorrência'}
                cor={nums.semBatida ? 'text-rose-700' : 'text-zinc-900'} />
            </div>

            <CurvaDentro pessoas={pessoas} data={data} agoraMin={ehHoje ? agoraMin : null} />

            <div className="space-y-4">
              {porSetor.map(([setor, lista]) => (
                <section key={setor} className="rounded-2xl border border-zinc-200 bg-white">
                  <h2 className="px-4 pt-3 pb-1 text-[13px] uppercase tracking-wide text-zinc-500" style={{ fontWeight: 600 }}>
                    {setor} <span className="normal-case tracking-normal text-zinc-400">· {lista.length} {lista.length === 1 ? 'pessoa' : 'pessoas'}</span>
                  </h2>
                  <ul className="divide-y divide-zinc-100">
                    {lista.map((p) => <LinhaPessoa key={p.id} p={p} data={data} agoraMin={ehHoje ? agoraMin : null} abrir={() => abrirDia(p.id, data)} />)}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )
      )}
    </div>
  )
}

function LinhaPessoa({ p, data, agoraMin, abrir }: { p: PessoaHoje; data: string; agoraMin: number | null; abrir: () => void }) {
  const semBatidas = p.marcacoes.length === 0 && p.pares.length === 0
  const selo = p.ocorrencia
    ? { texto: ROTULO_OCORRENCIA[p.ocorrencia] ?? p.ocorrencia.replace(/_/g, ' '), cls: 'bg-violet-50 text-violet-800 border-violet-200' }
    : p.escala?.feriado ? { texto: `Feriado: ${p.escala.feriado}`, cls: 'bg-zinc-50 text-zinc-600 border-zinc-200' }
    : p.escala?.folga ? { texto: 'Folga', cls: 'bg-zinc-50 text-zinc-600 border-zinc-200' }
    : null
  return (
    <li className="px-4 py-2.5 flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
      <button type="button" onClick={abrir} className="md:w-[190px] shrink-0 text-left text-[13.5px] text-zinc-900 hover:underline truncate" style={{ fontWeight: 600 }} title="Abrir o dia">
        {p.nome}
        {p.empresa === 'CASTRO' && <span className="ml-1.5 text-[11px] text-zinc-400" style={{ fontWeight: 500 }}>Castro</span>}
      </button>
      <div className="flex-1 min-w-0">
        {selo && semBatidas ? (
          <span className={`inline-block rounded-full border px-3 py-1 text-[12.5px] ${selo.cls}`} style={{ fontWeight: 600 }}>{selo.texto}</span>
        ) : (
          <div className="flex items-center gap-2">
            {selo && <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11.5px] ${selo.cls}`} style={{ fontWeight: 600 }}>{selo.texto}</span>}
            <div className="flex-1 min-w-0">
              <ReguaDia data={data} escala={p.escala} pares={p.pares} marcacoes={p.marcacoes} slots={p.slots} trocaMin={p.troca_min} agoraMin={agoraMin} />
            </div>
          </div>
        )}
      </div>
      <AnelSemana feito={p.semana_trabalhado_min} meta={p.escala?.escala_semanal_min ?? null} />
    </li>
  )
}

/** Mini-anel: trabalhado na semana (até este dia) / escala da semana, com o número escrito. */
function AnelSemana({ feito, meta }: { feito: number | null; meta: number | null }) {
  const r = 13, c = 2 * Math.PI * r
  const f = meta && meta > 0 ? Math.min(1, (feito ?? 0) / meta) : 0
  return (
    <div className="shrink-0 flex items-center gap-2 md:w-[150px]">
      <svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
        <circle cx={16} cy={16} r={r} fill="none" stroke="#e4e4e7" strokeWidth={4} />
        <circle cx={16} cy={16} r={r} fill="none" stroke="#0f766e" strokeWidth={4} strokeLinecap="round"
          strokeDasharray={`${f * c} ${c}`} transform="rotate(-90 16 16)" style={{ transition: 'stroke-dasharray 300ms' }} />
      </svg>
      <span className="text-[12.5px] tabular-nums text-zinc-600 leading-tight">
        <b className="text-zinc-900">{fmtMin(feito ?? 0)}</b> / {fmtMin(meta)}
        <span className="block text-[11px] text-zinc-400">na semana</span>
      </span>
    </div>
  )
}

/** Largura real do elemento (o SVG desenha em px: texto não deforma). */
function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(700)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Área em degraus: quantas pessoas estavam dentro, de 5 em 5 min, das 06:00 às 19:00. */
function CurvaDentro({ pessoas, data, agoraMin }: { pessoas: PessoaHoje[]; data: string; agoraMin: number | null }) {
  const [caixa, W] = useLargura()
  const pontos = useMemo(() => {
    const intervalos = pessoas.flatMap((p) => p.pares.map((par) => {
      const a = minutoDoDia(par.ini, data)
      const b = par.aberto ? (agoraMin ?? a) : minutoDoDia(par.fim, data)
      return [a, Math.max(a, b)] as const
    }))
    const fim = agoraMin !== null ? Math.min(CURVA_FIM, Math.max(CURVA_INI, agoraMin)) : CURVA_FIM
    const r: { t: number; n: number }[] = []
    for (let t = CURVA_INI; t <= fim; t += PASSO) r.push({ t, n: intervalos.filter(([a, b]) => a <= t && t < b).length })
    return r
  }, [pessoas, data, agoraMin])

  const H = 150, topo = 24, base = H - 20
  const max = Math.max(1, ...pontos.map((p) => p.n))
  const x = (t: number) => ((t - CURVA_INI) / (CURVA_FIM - CURVA_INI)) * W
  const y = (n: number) => base - (n / max) * (base - topo)

  let d = ''
  if (pontos.length > 0) {
    d = `M ${x(pontos[0].t)} ${base}`
    for (const p of pontos) d += ` L ${x(p.t)} ${y(p.n)} L ${x(Math.min(p.t + PASSO, CURVA_FIM))} ${y(p.n)}`
    d += ` L ${x(Math.min(pontos[pontos.length - 1].t + PASSO, CURVA_FIM))} ${base} Z`
  }
  const pico = pontos.reduce<{ t: number; n: number } | null>((m, p) => (!m || p.n > m.n ? p : m), null)
  const almoco = pontos.filter((p) => p.t >= 11 * 60 && p.t <= 14 * 60)
  const vale = pico && pico.n > 0 && almoco.length > 0 ? almoco.reduce((m, p) => (p.n < m.n ? p : m)) : null
  const ancora = (t: number) => (x(t) < 60 ? 'start' : x(t) > W - 60 ? 'end' : 'middle')
  const horas: number[] = []
  for (let h = CURVA_INI; h <= CURVA_FIM; h += 60) horas.push(h)

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white px-4 pt-3 pb-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[13.5px] text-zinc-800" style={{ fontWeight: 600 }}>Pessoas dentro ao longo do dia</h2>
        {pico && pico.n > 0 && (
          <p className="text-[12.5px] text-zinc-500 tabular-nums">
            pico <b className="text-zinc-900">{pico.n}</b> às {minParaHm(pico.t)}
            {vale && <> · almoço <b className="text-zinc-900">{vale.n}</b> às {minParaHm(vale.t)}</>}
          </p>
        )}
      </div>
      <div ref={caixa} className="w-full mt-1">
        {!pico || pico.n === 0 ? (
          <p className="text-[13px] text-zinc-400 py-6 text-center">Nenhuma batida neste dia ainda.</p>
        ) : (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img"
            aria-label={`Pico de ${pico.n} pessoas às ${minParaHm(pico.t)}`}>
            {horas.map((h) => (
              <g key={h}>
                <line x1={x(h)} x2={x(h)} y1={topo - 6} y2={base} stroke="#f4f4f5" />
                {((h - CURVA_INI) / 60) % (W < 500 ? 2 : 1) === 0 && (
                  <text x={x(h)} y={H - 4} fontSize={10.5} fill="#a1a1aa" textAnchor={ancora(h)}>{String(h / 60).padStart(2, '0')}h</text>
                )}
              </g>
            ))}
            <line x1={0} x2={W} y1={base} y2={base} stroke="#e4e4e7" />
            <path d={d} fill="#0f766e" fillOpacity={0.18} stroke="#0f766e" strokeWidth={1.5} strokeLinejoin="round" style={{ transition: 'd 300ms' }} />
            <circle cx={x(pico.t + PASSO / 2)} cy={y(pico.n)} r={3} fill="#0f766e" />
            <text x={x(pico.t + PASSO / 2)} y={y(pico.n) - 6} fontSize={11.5} fill="#134e4a" textAnchor={ancora(pico.t)} style={{ fontWeight: 600 }}>
              pico {pico.n} às {minParaHm(pico.t)}
            </text>
            {vale && vale.t !== pico.t && (
              <text x={x(vale.t + PASSO / 2)} y={Math.min(base - 4, y(vale.n) - 6)} fontSize={11.5} fill="#0c4a6e" textAnchor={ancora(vale.t)}>
                almoço {vale.n} às {minParaHm(vale.t)}
              </text>
            )}
            {agoraMin !== null && agoraMin >= CURVA_INI && agoraMin <= CURVA_FIM && (
              <line x1={x(agoraMin)} x2={x(agoraMin)} y1={topo - 10} y2={base} stroke="#0f172a" strokeWidth={1.5} />
            )}
          </svg>
        )}
      </div>
    </section>
  )
}
