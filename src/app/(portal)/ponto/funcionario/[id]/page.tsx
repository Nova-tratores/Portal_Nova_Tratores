'use client'
// Ponto › Funcionário: a ficha do mês de uma pessoa — anel da semana (escala e contrato), régua seg–sex, linha do
// saldo acumulado, lista dos dias (clique abre o Dia), trocas, ocorrências, pendências e termo. Navega mês a mês.
import { Suspense, useEffect, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import type { TelaFuncionario } from '@/lib/ponto/tipos'
import {
  dataBR, dataSP, diaCurto, fmtMin, mesDe, minutoDoDia, nomeMes, NOMES_DIA_SEMANA, ROTULO_OCORRENCIA, ROTULO_STATUS,
  rotuloFlag, segundaDa, somaDias,
} from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import ReguaDia from '@/components/ponto/ReguaDia'
import { Botao, Carregando, COR_STATUS, corSaldo, Erro, Vazio } from '@/components/ponto/comum'
import { rotaNova } from '@/lib/rotas/useRotaInterna'

const DATA = /^\d{4}-\d{2}-\d{2}$/

/** '[2026-12-01,2026-12-06)' → { de: '2026-12-01', ate: '2026-12-05' } (ate null = sem fim). */
function periodo(r: string): { de: string; ate: string | null } {
  const m = /^([[(])([^,]*),([^\])]*)([\])])$/.exec(r.trim())
  if (!m) return { de: r, ate: null }
  const de = m[1] === '(' && m[2] ? somaDias(m[2], 1) : m[2]
  const ate = !m[3] ? null : m[4] === ')' ? somaDias(m[3], -1) : m[3]
  return { de, ate }
}
const textoPeriodo = (r: string) => {
  const p = periodo(r)
  return !p.ate ? `desde ${dataBR(p.de)}` : p.de === p.ate ? dataBR(p.de) : `${dataBR(p.de)} a ${dataBR(p.ate)}`
}

function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Anel duplo: externo = trabalhado/escala da semana; interno = trabalhado/contrato. */
function Anel({ trab, escala, contrato }: { trab: number; escala: number; contrato: number }) {
  const S = 232, c = S / 2
  const arco = (r: number, frac: number) => {
    const C = 2 * Math.PI * r
    return { strokeDasharray: `${Math.min(1, Math.max(0, frac)) * C} ${C}` }
  }
  const fE = escala > 0 ? trab / escala : 0
  const fC = contrato > 0 ? trab / contrato : 0
  return (
    <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} role="img" className="shrink-0"
      aria-label={`Trabalhado ${fmtMin(trab)} de ${fmtMin(escala)} da escala e ${fmtMin(contrato)} do contrato`}>
      <g transform={`rotate(-90 ${c} ${c})`} fill="none" strokeLinecap="round">
        <circle cx={c} cy={c} r={104} stroke="#f4f4f5" strokeWidth={16} />
        <circle cx={c} cy={c} r={104} stroke="#0d9488" strokeWidth={16} style={arco(104, fE)} />
        <circle cx={c} cy={c} r={82} stroke="#f4f4f5" strokeWidth={16} />
        <circle cx={c} cy={c} r={82} stroke={fC > 1 ? '#d97706' : '#2563eb'} strokeWidth={16} style={arco(82, fC)} />
      </g>
      <text x={c} y={c - 6} textAnchor="middle" fontSize={34} fill="#18181b" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtMin(trab)}</text>
      <text x={c} y={c + 16} textAnchor="middle" fontSize={12.5} fill="#52525b">trabalhado na semana</text>
      <text x={c} y={c + 34} textAnchor="middle" fontSize={12} fill="#71717a" style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(fE * 100)}% escala · {Math.round(fC * 100)}% contrato</text>
    </svg>
  )
}

/** Linha do saldo acumulado do mês, com zero marcado e o valor final escrito. */
function LinhaSaldo({ pontos }: { pontos: { data: string; v: number }[] }) {
  const [ref, W] = useLargura()
  const H = 150, top = 14, bot = 22, esq = 6, dir = 78
  if (pontos.length === 0) return <div ref={ref}><p className="text-[13.5px] text-zinc-500">Sem dias calculados.</p></div>
  const vs = pontos.map((p) => p.v)
  const min = Math.min(0, ...vs), max = Math.max(0, ...vs)
  const span = max - min || 1
  const x = (i: number) => esq + (pontos.length === 1 ? (W - esq - dir) / 2 : (i / (pontos.length - 1)) * (W - esq - dir))
  const y = (v: number) => top + ((max - v) / span) * (H - top - bot)
  const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const ult = pontos[pontos.length - 1]
  const cor = ult.v < 0 ? '#dc2626' : ult.v > 0 ? '#2563eb' : '#52525b'
  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img" aria-label={`Saldo acumulado no fim: ${fmtMin(ult.v, true)}`}>
        <line x1={esq} x2={W - dir} y1={y(0)} y2={y(0)} stroke="#a1a1aa" strokeDasharray="3 3" />
        <text x={esq} y={y(0) - 4} fontSize={10.5} fill="#a1a1aa">zero</text>
        <path d={d} fill="none" stroke={cor} strokeWidth={2} strokeLinejoin="round" />
        {pontos.map((p, i) => <circle key={p.data} cx={x(i)} cy={y(p.v)} r={i === pontos.length - 1 ? 4.5 : 2} fill={cor} />)}
        <text x={x(pontos.length - 1) + 8} y={y(ult.v) + 5} fontSize={15} fill={cor} style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtMin(ult.v, true)}</text>
        <text x={esq} y={H - 5} fontSize={10.5} fill="#a1a1aa">{diaCurto(pontos[0].data)}</text>
        <text x={W - dir} y={H - 5} fontSize={10.5} fill="#a1a1aa" textAnchor="end">{diaCurto(ult.data)}</text>
      </svg>
    </div>
  )
}

function Caixa({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 md:p-5">
      <h2 className="text-[15px] mb-2" style={{ fontWeight: 650 }}>{titulo}</h2>
      {children}
    </section>
  )
}

function Funcionario() {
  const { versao, abrirDia } = usePonto()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const sp = useSearchParams()
  const hoje = dataSP()
  const mesQ = sp.get('mes')
  const mes = mesDe(mesQ && DATA.test(mesQ) ? mesQ : hoje).ini
  const { dados, erro, carregando } = usePontoTela<TelaFuncionario>('funcionario', { id, mes, v: String(versao) })
  const [agoraMin, setAgoraMin] = useState<number | null>(null)
  useEffect(() => {
    const t = () => setAgoraMin(minutoDoDia(new Date().toISOString(), dataSP()))
    const i = setInterval(t, 60_000)
    const primeiro = setTimeout(t, 0)
    return () => { clearInterval(i); clearTimeout(primeiro) }
  }, [])

  const irMes = (m: string) => router.replace(rotaNova(`/ponto/funcionario/${id}?mes=${m}`), { scroll: false })
  const mesAnt = mesDe(somaDias(mes, -1)).ini
  const mesProx = somaDias(mesDe(mes).fim, 1)
  const voltar = () => { if (window.history.length > 1) router.back(); else router.push(rotaNova('/ponto')) }

  const topo = (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <Botao onClick={voltar}><ArrowLeft size={15} /> Voltar</Botao>
      <div className="flex items-center gap-1 ml-auto">
        <Botao onClick={() => irMes(mesAnt)} title="Mês anterior"><ChevronLeft size={16} /></Botao>
        <span className="text-[15px] min-w-[150px] text-center" style={{ fontWeight: 650 }}>{nomeMes(mes)}</span>
        <Botao onClick={() => irMes(mesProx)} disabled={mesProx > hoje} title="Próximo mês"><ChevronRight size={16} /></Botao>
      </div>
    </div>
  )

  if (erro && !dados) return <>{topo}<Erro>{erro}</Erro></>
  if (!dados) return <>{topo}{carregando ? <Carregando /> : null}</>

  const p = dados.pessoa
  const esc = dados.escala
  const sem = dados.semana
  const refSemana = hoje < mesDe(mes).fim ? hoje : mesDe(mes).fim
  const seg = segundaDa(refSemana)
  const porData = new Map(dados.dias.map((d) => [d.data, d]))
  const acumulado = dados.dias.filter((d) => d.saldo_min !== null)
    .reduce<{ data: string; v: number }[]>((l, d) => [...l, { data: d.data, v: (l.at(-1)?.v ?? 0) + (d.saldo_min ?? 0) }], [])
  const saldoMes = dados.dias.reduce((s, d) => s + (d.saldo_min ?? 0), 0)
  const abertas = dados.excecoes.filter((e) => e.status === 'aberta')

  return (
    <div className="space-y-4">
      {topo}
      {erro && <Erro>{erro}</Erro>}
      <div>
        <h2 className="text-[22px]" style={{ fontWeight: 700 }}>{p.nome}</h2>
        <p className="text-[13.5px] text-zinc-600">
          {[p.setor ?? 'sem setor', `contrato ${p.empresa_contrato}`, `bate em ${p.empresa}`, p.admissao ? `admissão ${dataBR(p.admissao)}` : null, esc ? `jornada ${esc.modelo}` : 'sem jornada'].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-4">
        <Caixa titulo={`Semana de ${dataBR(seg).slice(0, 5)}`}>
          {sem && esc ? (
            <div className="flex flex-col items-center gap-3">
              <Anel trab={sem.trabalhado_min ?? 0} escala={esc.escala_semanal_min} contrato={esc.contrato_semanal_min} />
              <ul className="text-[13px] space-y-1 w-full max-w-[300px]">
                <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-teal-600 shrink-0" /> Anel de fora: escala {fmtMin(esc.escala_semanal_min)}</li>
                <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-blue-600 shrink-0" /> Anel de dentro: contrato {fmtMin(esc.contrato_semanal_min)}</li>
                <li className="tabular-nums">Saldo da semana: <b style={{ color: corSaldo(sem.saldo_min).fg }}>{fmtMin(sem.saldo_min, true)}</b></li>
                {(sem.acima_contrato_min ?? 0) > 0 && <li className="tabular-nums text-amber-800">Acima do contrato: <b>{fmtMin(sem.acima_contrato_min)}</b></li>}
              </ul>
              {sem.texto_projecao && <p className="text-[13.5px] text-zinc-800 rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 max-w-[300px]">{sem.texto_projecao}</p>}
            </div>
          ) : <p className="text-[13.5px] text-zinc-500">Sem dados desta semana.</p>}
        </Caixa>

        <div className="space-y-4 min-w-0">
          <Caixa titulo="Régua da semana (seg a sex)">
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((k) => {
                const data = somaDias(seg, k)
                const d = porData.get(data)
                return (
                  <button key={data} type="button" onClick={() => abrirDia(p.id, data)} disabled={data > hoje}
                    className="w-full grid grid-cols-[4.6rem_1fr_4.2rem] items-center gap-2 text-left rounded-lg hover:bg-zinc-50 px-1 min-h-[44px] disabled:opacity-50">
                    <span className="text-[13px]" style={{ fontWeight: 600 }}>{diaCurto(data)}</span>
                    {d ? (
                      <ReguaDia data={data} escala={esc && !esc.folga ? esc : null} pares={d.pares ?? []} marcacoes={d.marcacoes ?? []}
                        agoraMin={data === hoje ? agoraMin : null} altura={32} />
                    ) : <span className="text-[12.5px] text-zinc-400">{data > hoje ? 'ainda não chegou' : 'fora deste mês ou sem cálculo'}</span>}
                    <span className="text-[13px] tabular-nums text-right" style={{ color: corSaldo(d?.saldo_min).fg, fontWeight: 600 }}>{d ? fmtMin(d.saldo_min, true) : ''}</span>
                  </button>
                )
              })}
            </div>
          </Caixa>

          <Caixa titulo={`Saldo acumulado em ${nomeMes(mes)}`}>
            <LinhaSaldo pontos={acumulado} />
          </Caixa>
        </div>
      </div>

      <Caixa titulo={`Dias do mês · saldo ${fmtMin(saldoMes, true)}`}>
        {dados.dias.length === 0 ? <Vazio>Nenhum dia calculado neste mês.</Vazio> : (
          <ul className="divide-y divide-zinc-100 -mx-1">
            {dados.dias.map((d) => {
              const cs = COR_STATUS[d.status]
              const cor = corSaldo(d.saldo_min)
              return (
                <li key={d.data}>
                  <button type="button" onClick={() => abrirDia(p.id, d.data)}
                    className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 px-1 py-2 min-h-[44px] text-left hover:bg-zinc-50 rounded-lg">
                    <span className="w-[76px] text-[13.5px] tabular-nums" style={{ fontWeight: 600 }}>{diaCurto(d.data)}</span>
                    <span className={`text-[12px] px-2 py-0.5 rounded-md border ${cs.fundo} ${cs.texto} ${cs.borda}`}>{ROTULO_STATUS[d.status] ?? d.status}</span>
                    <span className="text-[13px] tabular-nums text-zinc-600 w-[120px]">{d.trabalhado_min !== null ? `${fmtMin(d.trabalhado_min)} de ${fmtMin(d.previsto_min)}` : ''}</span>
                    <span className="text-[13px] tabular-nums px-2 py-0.5 rounded-md" style={{ background: cor.bg, color: cor.fg, fontWeight: 600 }}>{fmtMin(d.saldo_min, true)}</span>
                    {d.flags.length > 0 && <span className="text-[12.5px] text-zinc-600 flex-1 min-w-[160px]">{d.flags.map(rotuloFlag).join(' · ')}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Caixa>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Caixa titulo={`Pendências do mês (${abertas.length} abertas)`}>
          {dados.excecoes.length === 0 ? <p className="text-[13.5px] text-zinc-500">Nenhuma.</p> : (
            <ul className="space-y-1">
              {dados.excecoes.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => abrirDia(p.id, e.data)} className="w-full text-left flex flex-wrap items-center gap-2 min-h-[40px] hover:bg-zinc-50 rounded-lg px-1">
                    <span className="text-[13px] tabular-nums w-[76px]" style={{ fontWeight: 600 }}>{diaCurto(e.data)}</span>
                    <span className={`text-[13px] flex-1 ${e.severidade === 'critica' ? 'text-rose-700' : ''}`}>{rotuloFlag(e.tipo)}</span>
                    <span className={`text-[12px] px-2 py-0.5 rounded-md ${e.status === 'aberta' ? 'bg-amber-100 text-amber-900' : 'bg-zinc-100 text-zinc-600'}`}>{e.status}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Caixa>

        <Caixa titulo="Trocas de almoço">
          {dados.trocas.length === 0 ? <p className="text-[13.5px] text-zinc-500">Nenhuma troca neste mês.</p> : (
            <ul className="space-y-2 text-[13.5px]">
              {dados.trocas.map((t) => (
                <li key={t.id} className={t.status !== 'aprovada' ? 'opacity-60' : ''}>
                  <b className="tabular-nums">{t.minutos} min</b> · {t.tipo === 'recorrente' && t.isodows ? t.isodows.map((n) => NOMES_DIA_SEMANA[n].slice(0, 3).toLowerCase()).join(', ') : t.tipo}
                  {' · '}{textoPeriodo(t.vigencia)} · {t.status}{t.origem === 'retroativa' ? ' (aprovada depois)' : ''}
                  {t.motivo && <span className="block text-[12.5px] text-zinc-500">{t.motivo}</span>}
                </li>
              ))}
            </ul>
          )}
        </Caixa>

        <Caixa titulo="Ocorrências">
          {dados.ocorrencias.length === 0 ? <p className="text-[13.5px] text-zinc-500">Nenhuma neste mês.</p> : (
            <ul className="space-y-2 text-[13.5px]">
              {dados.ocorrencias.map((o) => (
                <li key={o.id}>
                  <b>{ROTULO_OCORRENCIA[o.tipo] ?? o.tipo}</b> · <span className="tabular-nums">{textoPeriodo(o.periodo)}</span>
                  {o.minutos_abonados ? <span className="tabular-nums"> · {fmtMin(o.minutos_abonados)} abonados</span> : null}
                  {o.observacao && <span className="block text-[12.5px] text-zinc-500">{o.observacao}</span>}
                </li>
              ))}
            </ul>
          )}
        </Caixa>

        <Caixa titulo="Termo da troca de almoço">
          {dados.termo
            ? <p className="text-[14px]"><b className="text-emerald-700">Sim</b>, assinado em {dataBR(dataSP(dados.termo.assinado_em))} (versão {dados.termo.versao}).</p>
            : <p className="text-[14px]"><b className="text-zinc-700">Não</b> assinou. Sem termo, não dá para conceder troca de almoço.</p>}
        </Caixa>
      </div>
    </div>
  )
}

export default function PaginaFuncionario() {
  return <Suspense fallback={<Carregando />}><Funcionario /></Suspense>
}
