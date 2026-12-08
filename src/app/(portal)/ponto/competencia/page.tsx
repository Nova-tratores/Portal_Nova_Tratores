'use client'
// Ponto › Fechamento: o mês de cada empresa (NOVA/CASTRO) — aberto ou fechado, botões do RH para fechar/reabrir
// e a conciliação: o RH digita o trabalhado e o saldo do espelho do Pontotel e o portal mostra a diferença.
// É análise gerencial; a folha oficial continua sendo a do Pontotel.
import { Suspense, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, Lock, LockOpen } from 'lucide-react'
import type { TelaCompetencia } from '@/lib/ponto/tipos'
import { fmtMin, mesDe, nomeMes, somaDias } from '@/lib/ponto/formato'
import { acaoPonto, usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Botao, campo, Carregando, Erro, Kpi, Vazio } from '@/components/ponto/comum'

type PessoaComp = TelaCompetencia['pessoas'][number]

/** "43:20", "-1:05", "−90", "90" → minutos. Vazio → null. Inválido → NaN. */
function lerMinutos(txt: string): number | null {
  const s = txt.trim().replace('−', '-').replace(/\s/g, '')
  if (!s) return null
  const neg = s.startsWith('-')
  const c = neg ? s.slice(1) : s.replace(/^\+/, '')
  let m: number
  const hm = /^(\d{1,4})[:h](\d{1,2})?$/i.exec(c)
  if (hm) m = Number(hm[1]) * 60 + Number(hm[2] || 0)
  else if (/^\d{1,6}$/.test(c)) m = Number(c)
  else return NaN
  return neg ? -m : m
}

/** minutos → "HH:MM" para preencher o campo (aceita mais de 24h e negativo). */
function paraCampo(m: number | null): string {
  if (m === null || m === undefined) return ''
  const a = Math.abs(m)
  return `${m < 0 ? '-' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`
}

const conferida = (p: PessoaComp) => p.pontotel_trabalhado_min !== null || p.pontotel_saldo_min !== null
const dif = (portal: number | null, pt: number | null) => (portal === null || pt === null ? null : portal - pt)

export default function PaginaCompetencia() {
  return (
    <Suspense fallback={<Carregando />}>
      <Competencia />
    </Suspense>
  )
}

function Competencia() {
  const { ctx, versao } = usePonto()
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const hoje = ctx?.hoje ?? ''
  const empresa = sp.get('empresa') === 'CASTRO' ? 'CASTRO' : 'NOVA'
  const mesParam = sp.get('mes')
  // Sem mês na URL: o mês anterior (o que normalmente se fecha).
  const mes = mesParam && /^\d{4}-\d{2}-\d{2}$/.test(mesParam) ? mesDe(mesParam).ini : hoje ? mesDe(somaDias(mesDe(hoje).ini, -1)).ini : ''
  const { dados, erro, carregando } = usePontoTela<TelaCompetencia>('competencia', { empresa, mes, v: String(versao) })

  function ir(e: string, m: string) {
    const q = new URLSearchParams(sp.toString())
    q.set('empresa', e); q.set('mes', m)
    router.replace(`${pathname}?${q}`, { scroll: false })
  }
  const mesAnterior = () => mesDe(somaDias(mes, -1)).ini
  const mesSeguinte = () => mesDe(somaDias(mesDe(mes).fim, 1)).ini

  const rh = !!ctx?.acesso.rh
  const fechada = dados?.competencia?.status === 'fechada'
  const pessoas = dados?.pessoas ?? []
  const nConf = pessoas.filter(conferida).length
  const difTrab = pessoas.reduce((s, p) => s + Math.abs(dif(p.trabalhado_min, p.pontotel_trabalhado_min) ?? 0), 0)
  const difSaldo = pessoas.reduce((s, p) => s + Math.abs(dif(p.saldo_min, p.pontotel_saldo_min) ?? 0), 0)
  const pendentes = pessoas.reduce((s, p) => s + p.pendentes, 0)

  if (!mes) return <Carregando />

  return (
    <div className="max-w-[1200px] space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1.5" role="radiogroup" aria-label="Empresa">
          {(['NOVA', 'CASTRO'] as const).map((e) => (
            <button key={e} type="button" role="radio" aria-checked={empresa === e} onClick={() => ir(e, mes)}
              className={`min-h-[40px] px-4 rounded-xl border text-[13.5px] ${empresa === e ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-300'}`}
              style={{ fontWeight: 600 }}>{e === 'NOVA' ? 'Nova Tratores' : 'Castro'}</button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Mês anterior" onClick={() => ir(empresa, mesAnterior())} className="min-h-[40px] min-w-[40px] grid place-items-center rounded-xl border border-zinc-300 bg-white"><ChevronLeft size={18} /></button>
          <span className="px-3 text-[15px] capitalize min-w-[170px] text-center" style={{ fontWeight: 650 }}>{nomeMes(mes)}</span>
          <button type="button" aria-label="Mês seguinte" onClick={() => ir(empresa, mesSeguinte())} className="min-h-[40px] min-w-[40px] grid place-items-center rounded-xl border border-zinc-300 bg-white"><ChevronRight size={18} /></button>
        </div>
      </div>

      <p className="text-[12.5px] text-zinc-500">Análise gerencial; a folha oficial é a do Pontotel.</p>

      {erro && <Erro>{erro}</Erro>}
      {!dados && carregando && <Carregando />}

      {dados && (
        <>
          <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center gap-3 ${fechada ? 'border-emerald-200 bg-emerald-50' : 'border-zinc-200 bg-white'}`}>
            {fechada ? <Lock size={18} className="text-emerald-700" /> : <LockOpen size={18} className="text-zinc-500" />}
            <p className="text-[14px]">
              {fechada ? (
                <>Mês <b>fechado</b>{dados.competencia?.fechada_por ? <> por <b>{dados.competencia.fechada_por}</b></> : null}
                  {dados.competencia?.fechada_em ? <> em <b>{new Date(dados.competencia.fechada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</b></> : null}.
                  {' '}Os dias estão congelados.</>
              ) : <>Mês <b>aberto</b>. Os dias ainda podem mudar com novas importações e ajustes.</>}
            </p>
          </div>

          {rh && <BotoesMes empresa={empresa} mes={mes} fechada={fechada} pendentes={pendentes} excecoes={dados.excecoes_abertas} />}

          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Kpi rotulo="Pessoas conferidas" valor={`${nConf} de ${pessoas.length}`} />
            <Kpi rotulo="Diferença no trabalhado" valor={fmtMin(difTrab)} cor={difTrab ? 'text-rose-700' : 'text-zinc-900'} detalhe="soma das diferenças" />
            <Kpi rotulo="Diferença no saldo" valor={fmtMin(difSaldo)} cor={difSaldo ? 'text-rose-700' : 'text-zinc-900'} detalhe="soma das diferenças" />
            <Kpi rotulo="Pendências abertas no mês" valor={dados.excecoes_abertas} cor={dados.excecoes_abertas ? 'text-amber-700' : 'text-zinc-900'} />
          </div>

          <section className="space-y-2">
            <h2 className="text-[16px]" style={{ fontWeight: 650 }}>Conciliação com o Pontotel</h2>
            <p className="text-[12.5px] text-zinc-500">
              {nConf} de {pessoas.length} pessoas conferidas · diferença total: trabalhado {fmtMin(difTrab)} · saldo {fmtMin(difSaldo)}.
              {rh ? ' Digite o trabalhado e o saldo do espelho do Pontotel em horas (43:20) ou minutos (2600) e salve a linha.' : ''}
            </p>
            {pessoas.length === 0 ? <Vazio>Nenhum dia calculado nesse mês para essa empresa.</Vazio> : (
              <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                <table className="w-full text-[13.5px] min-w-[860px]">
                  <thead className="bg-zinc-50 text-zinc-600 text-[12.5px]">
                    <tr>
                      <th className="text-left px-3 py-2" style={{ fontWeight: 600 }}>Pessoa</th>
                      <th className="text-right px-3 py-2" style={{ fontWeight: 600 }}>Portal<br />trabalhado · saldo</th>
                      <th className="text-left px-3 py-2" style={{ fontWeight: 600 }}>Pontotel<br />trabalhado · saldo</th>
                      <th className="text-right px-3 py-2" style={{ fontWeight: 600 }}>Diferença<br />trabalhado · saldo</th>
                      <th className="text-left px-3 py-2" style={{ fontWeight: 600 }}>Observação</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {pessoas.map((p) => (
                      <Linha key={`${p.id}|${mes}|${empresa}|${p.pontotel_trabalhado_min}|${p.pontotel_saldo_min}|${p.observacao ?? ''}`}
                        p={p} empresa={empresa} mes={mes} rh={rh} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function BotoesMes({ empresa, mes, fechada, pendentes, excecoes }: { empresa: string; mes: string; fechada: boolean; pendentes: number; excecoes: number }) {
  const { depoisDeAcao } = usePonto()
  const [modo, setModo] = useState<'' | 'fechar' | 'reabrir'>('')
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  async function confirmar() {
    setEnviando(true); setErro(''); setOk('')
    try {
      if (modo === 'fechar') await acaoPonto({ acao: 'competencia_fechar', empresa, mes })
      else await acaoPonto({ acao: 'competencia_reabrir', empresa, mes, motivo })
      setOk(modo === 'fechar' ? 'Mês fechado.' : 'Mês reaberto e recalculado.')
      setModo(''); setMotivo('')
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  return (
    <div className="space-y-2">
      {!modo && (
        <div className="flex flex-wrap gap-2">
          {fechada
            ? <Botao tipo="perigo" onClick={() => { setModo('reabrir'); setErro(''); setOk('') }}>Reabrir</Botao>
            : <Botao tipo="principal" onClick={() => { setModo('fechar'); setErro(''); setOk('') }}>Fechar o mês</Botao>}
        </div>
      )}
      {modo === 'fechar' && (
        <div className="rounded-xl border border-zinc-300 bg-white p-3 space-y-2">
          <p className="text-[14px]" style={{ fontWeight: 600 }}>Fechar {nomeMes(mes)} da {empresa === 'NOVA' ? 'Nova Tratores' : 'Castro'}?</p>
          <p className="text-[13px] text-zinc-600">O portal recalcula tudo uma última vez e congela os dias. Depois disso, só reabrindo.</p>
          {(pendentes > 0 || excecoes > 0) && (
            <p className="text-[13px] rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
              Atenção: ainda há {excecoes} pendência{excecoes === 1 ? '' : 's'} aberta{excecoes === 1 ? '' : 's'} e {pendentes} dia{pendentes === 1 ? '' : 's'} com batida faltando nesse mês.
            </p>
          )}
          {erro && <Erro>{erro}</Erro>}
          <div className="flex flex-wrap gap-2">
            <Botao tipo="principal" onClick={confirmar} carregando={enviando}>Sim, fechar o mês</Botao>
            <Botao onClick={() => { setModo(''); setErro('') }}>Voltar</Botao>
          </div>
        </div>
      )}
      {modo === 'reabrir' && (
        <div className="rounded-xl border border-zinc-300 bg-white p-3 space-y-2">
          <label className="block text-[13px] text-zinc-700" style={{ fontWeight: 600 }}>Por que reabrir?
            <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: ajuste de atestado que chegou atrasado" className={campo + ' block w-full mt-1'} style={{ fontWeight: 400 }} />
          </label>
          <p className="text-[12px] text-zinc-500">Reabrir descongela os dias e recalcula o mês.</p>
          {erro && <Erro>{erro}</Erro>}
          <div className="flex flex-wrap gap-2">
            <Botao tipo="perigo" onClick={confirmar} carregando={enviando} disabled={motivo.trim().length < 3}>Confirmar reabertura</Botao>
            <Botao onClick={() => { setModo(''); setErro('') }}>Voltar</Botao>
          </div>
        </div>
      )}
      {ok && <p className="text-[13.5px] text-emerald-800">{ok}</p>}
    </div>
  )
}

function Diferenca({ m }: { m: number | null }) {
  if (m === null) return <span className="text-zinc-400">—</span>
  if (m === 0) return <span className="text-emerald-700">igual</span>
  return <span className="rounded-md bg-rose-100 text-rose-800 px-1.5 py-0.5" style={{ fontWeight: 650 }}>{fmtMin(m, true)}</span>
}

function Linha({ p, empresa, mes, rh }: { p: PessoaComp; empresa: string; mes: string; rh: boolean }) {
  const { depoisDeAcao } = usePonto()
  const [trab, setTrab] = useState(paraCampo(p.pontotel_trabalhado_min))
  const [saldo, setSaldo] = useState(paraCampo(p.pontotel_saldo_min))
  const [obs, setObs] = useState(p.observacao ?? '')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [salvo, setSalvo] = useState(false)

  const t = lerMinutos(trab), s = lerMinutos(saldo)
  const invalido = Number.isNaN(t) || Number.isNaN(s)
  const mudou = trab !== paraCampo(p.pontotel_trabalhado_min) || saldo !== paraCampo(p.pontotel_saldo_min) || obs !== (p.observacao ?? '')
  const dT = dif(p.trabalhado_min, invalido ? null : t)
  const dS = dif(p.saldo_min, invalido ? null : s)

  async function salvar() {
    setEnviando(true); setErro(''); setSalvo(false)
    try {
      await acaoPonto({ acao: 'conciliacao_salvar', empresa, mes, funcionario_id: p.id, trabalhado_min: t, saldo_min: s, observacao: obs })
      setSalvo(true)
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  return (
    <tr className="align-top">
      <td className="px-3 py-2.5">
        <p style={{ fontWeight: 600 }}>{p.nome}</p>
        <p className="text-[12px] text-zinc-500">{p.setor || 'Sem setor'}
          {p.pendentes > 0 && <> · <span className="text-rose-700">{p.pendentes} dia{p.pendentes === 1 ? '' : 's'} faltando batida</span></>}
          {p.criticos > 0 && <> · <span className="text-amber-700">{p.criticos} crítico{p.criticos === 1 ? '' : 's'}</span></>}
        </p>
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtMin(p.trabalhado_min)} · {fmtMin(p.saldo_min, true)}</td>
      <td className="px-3 py-2.5">
        {rh ? (
          <div className="flex gap-1.5">
            <input value={trab} onChange={(e) => { setTrab(e.target.value); setSalvo(false) }} placeholder="trab." aria-label={`Trabalhado no Pontotel de ${p.nome}`}
              inputMode="text" className={campo + ' w-[92px] tabular-nums'} />
            <input value={saldo} onChange={(e) => { setSaldo(e.target.value); setSalvo(false) }} placeholder="saldo" aria-label={`Saldo no Pontotel de ${p.nome}`}
              inputMode="text" className={campo + ' w-[92px] tabular-nums'} />
          </div>
        ) : (
          <span className="tabular-nums whitespace-nowrap">{fmtMin(p.pontotel_trabalhado_min)} · {fmtMin(p.pontotel_saldo_min, true)}</span>
        )}
        {invalido && <p className="text-[12px] text-rose-700 mt-1">Use 43:20 ou minutos (2600).</p>}
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap"><Diferenca m={dT} /> · <Diferenca m={dS} /></td>
      <td className="px-3 py-2.5">
        {rh ? <input value={obs} onChange={(e) => { setObs(e.target.value); setSalvo(false) }} placeholder="opcional" aria-label={`Observação de ${p.nome}`} className={campo + ' w-full min-w-[160px]'} />
          : <span className="text-zinc-700">{p.observacao || '—'}</span>}
        {erro && <div className="mt-1"><Erro>{erro}</Erro></div>}
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        {rh && (!mudou && (salvo || conferida(p)) ? <span className="text-[13px] text-emerald-700">Salvo ✓</span>
          : <Botao onClick={salvar} carregando={enviando} disabled={invalido || !mudou}>Salvar</Botao>)}
      </td>
    </tr>
  )
}
