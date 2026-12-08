'use client'
// Ponto › Chegadas: a que horas cada setor chega de verdade. Uma faixa por setor com um ponto por chegada (empilhados
// por minuto), a entrada esperada, a faixa de tolerância, a mediana e o % dentro da tolerância; e o ranking de pontualidade.
import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import type { SetorChegadas, TelaSetores } from '@/lib/ponto/tipos'
import { dataBR, dataSP, fmtMin, minParaHm, somaDias } from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Botao, Carregando, Erro, Vazio, campo } from '@/components/ponto/comum'
import { rotaNova } from '@/lib/rotas/useRotaInterna'

const DENTRO = '#0d9488', FORA = '#e11d48'
const DATA = /^\d{4}-\d{2}-\d{2}$/

function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : 0)

/** Faixa de um setor: pontos empilhados por minuto, esperado, tolerância e mediana. */
function Faixa({ s, ini, fim }: { s: SetorChegadas; ini: number; fim: number }) {
  const [ref, W] = useLargura()
  const R = 3.6, PASSO = 2 * R + 1
  const pilha = new Map<number, number>()
  for (const c of s.chegadas) pilha.set(c, (pilha.get(c) ?? 0) + 1)
  const maxPilha = Math.max(1, ...pilha.values())
  const alturaPontos = Math.min(maxPilha, 14) * PASSO
  const topo = 18, base = topo + alturaPontos + 6, H = base + 20
  const esq = 4, dir = 4
  const x = (m: number) => esq + ((m - ini) / (fim - ini)) * (W - esq - dir)
  const ticks: number[] = []
  const passoTick = fim - ini > 150 ? 30 : 15
  for (let t = Math.ceil(ini / passoTick) * passoTick; t <= fim; t += passoTick) ticks.push(t)
  const fimTol = s.esperado + s.tolerancia
  const usados = new Map<number, number>()

  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img"
        aria-label={`${s.setor}: ${s.n} chegadas, mediana ${minParaHm(s.mediana)}, ${pct(s.dentro, s.n)}% dentro da tolerância`}>
        {/* tolerância */}
        <rect x={x(s.esperado)} y={topo - 4} width={Math.max(1, x(fimTol) - x(s.esperado))} height={base - topo + 4} fill={DENTRO} opacity={0.12} />
        {/* grade */}
        {ticks.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={topo - 4} y2={base} stroke="#e4e4e7" strokeWidth={1} />)}
        <line x1={esq} x2={W - dir} y1={base} y2={base} stroke="#d4d4d8" strokeWidth={1} />
        {/* pontos */}
        {s.chegadas.map((c, i) => {
          const k = usados.get(c) ?? 0
          usados.set(c, k + 1)
          if (k >= 14) return null
          return <circle key={i} cx={x(c)} cy={base - R - 1 - k * PASSO} r={R} fill={c <= fimTol ? DENTRO : FORA} stroke="white" strokeWidth={1} />
        })}
        {/* esperado */}
        <line x1={x(s.esperado)} x2={x(s.esperado)} y1={topo - 6} y2={base} stroke="#0f172a" strokeWidth={1.6} />
        <text x={x(s.esperado)} y={topo - 8} fontSize={11} fill="#0f172a" textAnchor="middle" style={{ fontWeight: 600 }}>entrada {minParaHm(s.esperado)}</text>
        {/* mediana */}
        <line x1={x(s.mediana)} x2={x(s.mediana)} y1={base} y2={base + 6} stroke="#0f172a" strokeWidth={2} />
        <text x={Math.min(W - 70, Math.max(70, x(s.mediana)))} y={base + 17} fontSize={11} fill="#3f3f46" textAnchor="middle">mediana {minParaHm(s.mediana)}</text>
        {/* eixo */}
        {ticks.filter((t) => Math.abs(x(t) - x(s.mediana)) > 48).map((t) => (
          <text key={'t' + t} x={x(t)} y={base + 17} fontSize={10.5} fill="#a1a1aa" textAnchor="middle">{minParaHm(t)}</text>
        ))}
      </svg>
      {maxPilha > 14 && <p className="text-[11.5px] text-zinc-500">Colunas com mais de 14 chegadas foram cortadas no desenho.</p>}
    </div>
  )
}

function Chegadas() {
  const { versao } = usePonto()
  const router = useRouter()
  const sp = useSearchParams()
  const hoje = dataSP()
  const ateQ = sp.get('ate'), deQ = sp.get('de')
  const ate = ateQ && DATA.test(ateQ) ? ateQ : hoje
  const de = deQ && DATA.test(deQ) ? deQ : somaDias(ate, -29)
  const [deIn, setDeIn] = useState(de)
  const [ateIn, setAteIn] = useState(ate)
  const { dados, erro, carregando } = usePontoTela<TelaSetores>('setores', { de, ate, v: String(versao) })

  const ir = (d: string, a: string) => {
    setDeIn(d); setAteIn(a)
    router.replace(rotaNova(`/ponto/setores?de=${d}&ate=${a}`), { scroll: false })
  }

  const setores = dados?.setores ?? []
  const todas = setores.flatMap((s) => [...s.chegadas, s.esperado, s.esperado + s.tolerancia])
  const ini = Math.floor(Math.min(420, ...todas) / 15) * 15 - (Math.min(420, ...todas) < 420 ? 5 : 0)
  const fim = Math.ceil(Math.max(480, ...todas) / 15) * 15 + (Math.max(480, ...todas) > 480 ? 5 : 0)
  const ranking = dados?.ranking ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
        {[7, 30, 90].map((n) => (
          <Botao key={n} tipo={de === somaDias(hoje, -(n - 1)) && ate === hoje ? 'principal' : 'secundario'} onClick={() => ir(somaDias(hoje, -(n - 1)), hoje)}>
            Últimos {n} dias
          </Botao>
        ))}
        <label className="ml-0 sm:ml-3"><span className="block text-[12.5px] text-zinc-600 mb-1">De</span>
          <input type="date" className={campo} value={deIn} max={ateIn} onChange={(e) => setDeIn(e.target.value)} /></label>
        <label><span className="block text-[12.5px] text-zinc-600 mb-1">Até</span>
          <input type="date" className={campo} value={ateIn} max={hoje} onChange={(e) => setAteIn(e.target.value)} /></label>
        <Botao onClick={() => DATA.test(deIn) && DATA.test(ateIn) && ir(deIn, ateIn)} disabled={deIn === de && ateIn === ate}>Ver período</Botao>
      </div>
      <p className="text-[13px] text-zinc-600">
        Período <b>{dataBR(de)}</b> a <b>{dataBR(ate)}</b> · só dias de trabalho com batida de entrada (até 93 dias).
        {' '}<span className="inline-flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: DENTRO }} /> chegou dentro da tolerância</span>
        {' · '}<span className="inline-flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: FORA }} /> chegou depois</span>
        {' · '}faixa verde clara = tolerância
      </p>

      {erro && <Erro>{erro}</Erro>}
      {!dados ? (carregando ? <Carregando /> : null) : setores.length === 0 ? <Vazio>Nenhuma chegada no período.</Vazio> : (
        <>
          <section className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
            {setores.map((s) => {
              const p = pct(s.dentro, s.n)
              return (
                <div key={s.setor} className="px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 mb-1">
                    <h3 className="text-[15px]" style={{ fontWeight: 650 }}>{s.setor}</h3>
                    <p className="text-[13.5px] tabular-nums">
                      <b className={p >= 90 ? 'text-teal-700' : p >= 75 ? 'text-amber-700' : 'text-rose-700'}>{p}% dentro da tolerância</b>
                      <span className="text-zinc-500"> ({s.dentro} de {s.n} chegadas) · tolerância {s.tolerancia} min · mediana {minParaHm(s.mediana)}</span>
                    </p>
                  </div>
                  <Faixa s={s} ini={ini} fim={fim} />
                </div>
              )
            })}
          </section>

          <section className="rounded-2xl border border-zinc-200 bg-white p-4 md:p-5">
            <h2 className="text-[15.5px]" style={{ fontWeight: 650 }}>Ranking de pontualidade</h2>
            <p className="text-[12.5px] text-zinc-500 mb-3">% dos dias em que chegou dentro da tolerância · atraso somado só dos dias fora dela.</p>
            {ranking.length === 0 ? <p className="text-[13.5px] text-zinc-500">Sem dados.</p> : (
              <ul className="space-y-1.5">
                {ranking.map((r, i) => {
                  const p = pct(r.pontuais, r.dias)
                  return (
                    <li key={r.id} className="grid grid-cols-[1.6rem_minmax(0,9rem)_1fr] sm:grid-cols-[2rem_minmax(0,14rem)_1fr] items-center gap-2 sm:gap-3">
                      <span className="text-[12.5px] text-zinc-400 tabular-nums text-right">{i + 1}º</span>
                      <Link href={rotaNova('/ponto/funcionario/' + r.id)} className="min-w-0 hover:underline">
                        <span className="block truncate text-[13.5px]" style={{ fontWeight: 600 }}>{r.nome}</span>
                        <span className="block truncate text-[11.5px] text-zinc-500">{r.setor} · costuma chegar {minParaHm(r.mediana)}</span>
                      </Link>
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-4 rounded-r-[4px] shrink-0" style={{ width: `${Math.max(1.5, p * 0.55)}%`, background: p >= 90 ? DENTRO : p >= 75 ? '#d97706' : FORA }} />
                        <span className="text-[13px] tabular-nums whitespace-nowrap">
                          <b>{p}%</b> <span className="text-zinc-500">· {r.pontuais}/{r.dias} dias{r.atraso_min ? ` · atraso ${fmtMin(r.atraso_min)}` : ''}</span>
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default function PaginaChegadas() {
  return <Suspense fallback={<Carregando />}><Chegadas /></Suspense>
}
