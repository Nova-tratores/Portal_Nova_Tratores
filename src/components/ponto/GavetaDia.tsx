'use client'
// Ponto: gaveta do Dia (PROMPT 1.5.3) — abre ao clicar em qualquer dia, em qualquer tela.
// Régua grande · esperado × real × desvio · batidas (repetidas, ajustadas) · "Por que este saldo?" ·
// pendências do dia · pedido de ajuste (o líder/RH marca; o RH faz no Pontotel; a importação confirma).
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { X, CalendarRange } from 'lucide-react'
import type { TelaDia } from '@/lib/ponto/tipos'
import { dataBR, diaCurto, fmtMin, hora, minutoDoDia, dataSP, rotuloFlag, ROTULO_STATUS, ROTULO_OCORRENCIA } from '@/lib/ponto/formato'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import { acaoPonto, usePontoTela } from './api'
import { usePonto } from './PontoContexto'
import ReguaDia from './ReguaDia'
import { Botao, campo, Carregando, COR_STATUS, Erro } from './comum'

const SLOTS = [['E1', 'Entrada'], ['S1', 'Saída almoço'], ['E2', 'Volta almoço'], ['S2', 'Saída']] as const

export default function GavetaDia() {
  const { diaAberto, fecharDia } = usePonto()
  useEffect(() => {
    if (!diaAberto) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fecharDia() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [diaAberto, fecharDia])
  if (!diaAberto) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Dia do funcionário">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-black/30" onClick={fecharDia} />
      <div className="relative w-full max-w-[640px] h-full overflow-y-auto bg-[var(--portal-bg,#fafafa)] shadow-2xl">
        <Conteudo funcionarioId={diaAberto.funcionarioId} data={diaAberto.data} fechar={fecharDia} />
      </div>
    </div>
  )
}

function Conteudo({ funcionarioId, data, fechar }: { funcionarioId: string; data: string; fechar: () => void }) {
  const { ctx, versao, depoisDeAcao } = usePonto()
  const { dados: t, erro, carregando, recarregar } = usePontoTela<TelaDia>('dia', { funcionario: funcionarioId, data, v: String(versao) })
  const d = t?.dia
  const st = d ? COR_STATUS[d.status] : null
  const agoraMin = data === dataSP() ? minutoDoDia(new Date().toISOString(), data) : null
  const podeAgir = !!ctx && (ctx.acesso.rh || ctx.acesso.lider.length > 0) && !t?.competencia_fechada

  return (
    <div className="p-5 md:p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="text-[12.5px] text-zinc-500">{t?.pessoa.setor || 'Sem setor'} · {t?.pessoa.empresa}</p>
          <h2 className="text-[20px] truncate" style={{ fontWeight: 650 }}>{t?.pessoa.nome || '…'}</h2>
          <p className="text-[14px] text-zinc-700 capitalize">{diaCurto(data)} · {dataBR(data)}</p>
        </div>
        <button type="button" onClick={fechar} className="p-2 rounded-xl hover:bg-zinc-200" aria-label="Fechar"><X size={20} /></button>
      </div>

      {erro && <Erro>{erro}</Erro>}
      {!t && carregando && <Carregando />}
      {t && (
        <div className="space-y-5">
          {/* Resumo */}
          <div className="flex flex-wrap items-center gap-2">
            {d && st && <span className={`px-3 py-1 rounded-full border text-[13px] ${st.fundo} ${st.texto} ${st.borda}`} style={{ fontWeight: 600 }}>{ROTULO_STATUS[d.status]}</span>}
            {d?.saldo_min !== null && d?.saldo_min !== undefined && (
              <span className={`text-[22px] tabular-nums ${d.saldo_min < 0 ? 'text-rose-700' : d.saldo_min > 0 ? 'text-blue-700' : 'text-zinc-700'}`} style={{ fontWeight: 650 }}>
                {fmtMin(d.saldo_min, true)}
              </span>
            )}
            {d && <span className="text-[13px] text-zinc-500">trabalhou {fmtMin(d.trabalhado_min)} de {fmtMin(d.previsto_min)}</span>}
            {t.competencia_fechada && <span className="text-[12px] px-2 py-0.5 rounded bg-zinc-200 text-zinc-700">mês fechado</span>}
          </div>
          {t.escala?.feriado && <p className="text-[13.5px] text-zinc-600">Feriado: {t.escala.feriado}</p>}
          {t.ocorrencia && (
            <p className="text-[13.5px] text-violet-800 bg-violet-50 border border-violet-200 rounded-xl px-3 py-2">
              {ROTULO_OCORRENCIA[t.ocorrencia.tipo] || t.ocorrencia.tipo}
              {t.ocorrencia.minutos_abonados ? ` · ${fmtMin(t.ocorrencia.minutos_abonados)} abonados` : ''}
              {t.ocorrencia.observacao ? ` · ${t.ocorrencia.observacao}` : ''}
              {!t.ocorrencia.registrada_no_pontotel && <b className="text-amber-700"> · falta registrar no Pontotel</b>}
            </p>
          )}
          {t.troca && <p className="text-[13.5px] text-violet-800">Troca de almoço aprovada: {t.troca.minutos} min ({t.troca.origem === 'retroativa' ? 'aprovada depois' : t.troca.tipo}) · {t.troca.motivo}</p>}

          {/* Régua grande */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-3">
            <ReguaDia data={data} escala={t.escala} pares={d?.pares || []} marcacoes={d?.marcacoes || []} slots={d?.slots}
              trocaMin={t.troca?.minutos} agoraMin={agoraMin} altura={58} grande mostrarEixo />
            <p className="text-[12px] text-zinc-500 mt-1">Tracejado = horário da escala{t.escala?.modelo ? ` (${t.escala.modelo})` : ''}. Verde = trabalhado. Vermelho = batida sem par.</p>
          </div>

          {/* Esperado × real */}
          {d?.slots && (
            <table className="w-full text-[13.5px] bg-white rounded-2xl border border-zinc-200 overflow-hidden">
              <thead><tr className="text-left text-zinc-500 text-[12.5px]"><th className="px-3 py-2">Batida</th><th className="px-3 py-2">Esperado</th><th className="px-3 py-2">Real</th><th className="px-3 py-2">Desvio</th></tr></thead>
              <tbody>
                {SLOTS.map(([k, nome]) => {
                  const s = d.slots?.[k]
                  if (!s) return null
                  return (
                    <tr key={k} className="border-t border-zinc-100 tabular-nums">
                      <td className="px-3 py-2">{nome}</td><td className="px-3 py-2">{s.esperado}</td>
                      <td className="px-3 py-2">{s.real || <span className="text-rose-600">{d.slots?.faltante_sugerido === k ? 'falta' : '—'}</span>}</td>
                      <td className={`px-3 py-2 ${s.desvio && Math.abs(s.desvio) > 5 ? 'text-rose-700' : ''}`}>{s.desvio === undefined ? '—' : fmtMin(s.desvio, true)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}

          {/* Batidas */}
          <section>
            <h3 className="text-[14px] mb-1.5" style={{ fontWeight: 600 }}>Batidas do arquivo ({t.batidas.length})</h3>
            {t.batidas.length === 0 ? <p className="text-[13.5px] text-zinc-500">Nenhuma batida neste dia.</p> : (
              <ul className="flex flex-wrap gap-1.5">
                {t.batidas.map((b) => {
                  const repetida = d?.descartadas.some((x) => x.hora === b.hora)
                  return (
                    <li key={b.id} title={b.justificativa || undefined}
                      className={`px-2.5 py-1 rounded-lg border text-[13.5px] tabular-nums ${b.desconsiderada || repetida ? 'line-through text-zinc-400 border-zinc-200' : 'bg-white border-zinc-300'}`}>
                      {hora(b.hora)}{b.offline ? <span className="text-[11px] text-zinc-400"> off</span> : ''}
                      {b.ajustada && <span className="text-[11px] text-amber-700"> ajustada</span>}
                      {repetida && <span className="text-[11px]"> repetida</span>}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Por que este saldo? */}
          {d && d.explicacao.length > 0 && (
            <section>
              <h3 className="text-[14px] mb-1.5" style={{ fontWeight: 600 }}>Por que este saldo?</h3>
              <ol className="list-decimal pl-5 space-y-1 text-[13.5px] text-zinc-700">
                {d.explicacao.map((x, i) => <li key={i}>{x}</li>)}
              </ol>
            </section>
          )}

          {/* Pendências */}
          {t.excecoes.length > 0 && (
            <section>
              <h3 className="text-[14px] mb-1.5" style={{ fontWeight: 600 }}>Pendências do dia</h3>
              <ul className="space-y-1.5">
                {t.excecoes.map((e) => (
                  <li key={e.id} className="text-[13.5px] flex flex-wrap gap-x-2 rounded-xl bg-white border border-zinc-200 px-3 py-2">
                    <span style={{ fontWeight: 600 }}>{rotuloFlag(e.tipo)}</span>
                    <span className="text-zinc-500">· {e.dono === 'rh' ? 'RH' : 'líder'}</span>
                    <span className={e.status === 'aberta' ? 'text-amber-700' : 'text-emerald-700'}>
                      · {e.status === 'aberta' ? `aberta${e.prazo ? ` (prazo ${dataBR(e.prazo).slice(0, 5)})` : ''}` : e.auto ? 'resolveu sozinha' : e.status}
                    </span>
                    {e.resolucao && !e.auto && <span className="text-zinc-500 w-full">“{e.resolucao}”</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Pedidos de ajuste */}
          {t.pedidos.length > 0 && (
            <section>
              <h3 className="text-[14px] mb-1.5" style={{ fontWeight: 600 }}>Pedidos de ajuste no Pontotel</h3>
              <ul className="space-y-1.5">
                {t.pedidos.map((p) => (
                  <li key={p.id} className="text-[13.5px] rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                    <b>{p.tipo === 'incluir' ? 'Incluir' : p.tipo === 'corrigir' ? 'Corrigir para' : 'Desconsiderar'} {p.hora ? hora(p.hora) : ''}</b>
                    {' · '}{p.status === 'aguardando' ? 'aguardando o RH' : p.status}{p.pedido_por ? ` · pedido por ${p.pedido_por}` : ''}
                    <span className="block text-zinc-600">{p.motivo}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {podeAgir && <PedirAjuste funcionarioId={funcionarioId} data={data} batidas={t.batidas.filter((b) => !b.desconsiderada)}
            sugerida={d?.slots?.hora_sugerida} aoPedir={() => { recarregar(); depoisDeAcao() }} />}

          <Link href={rotaNova(`/ponto/funcionario/${funcionarioId}?mes=${data.slice(0, 7)}-01`)} onClick={fechar}
            className="inline-flex items-center gap-1.5 text-[13.5px] underline text-zinc-700 hover:text-zinc-950">
            <CalendarRange size={15} /> Ver o mês de {t.pessoa.nome.split(' ')[0]}
          </Link>
        </div>
      )}
    </div>
  )
}

function PedirAjuste({ funcionarioId, data, batidas, sugerida, aoPedir }: {
  funcionarioId: string; data: string; batidas: TelaDia['batidas']; sugerida?: string; aoPedir: () => void
}) {
  const [aberto, setAberto] = useState(false)
  const [tipo, setTipo] = useState<'incluir' | 'corrigir' | 'desconsiderar'>('incluir')
  const [horaTxt, setHora] = useState(sugerida || '')
  const [marcacao, setMarcacao] = useState('')
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  if (!aberto) return <Botao onClick={() => setAberto(true)}>Pedir ajuste no Pontotel</Botao>
  async function enviar() {
    setEnviando(true); setErro('')
    try {
      await acaoPonto({ acao: 'pedido_ajuste_criar', funcionario_id: funcionarioId, data, tipo, hora: horaTxt, marcacao_id: marcacao || null, motivo })
      setAberto(false); setMotivo(''); aoPedir()
    } catch (e) { setErro((e as Error).message) } finally { setEnviando(false) }
  }
  return (
    <section className="rounded-2xl border border-zinc-300 bg-white p-4 space-y-3">
      <h3 className="text-[14px]" style={{ fontWeight: 600 }}>Pedir ajuste no Pontotel</h3>
      <p className="text-[12.5px] text-zinc-500">O portal não muda batida. O RH faz no Pontotel e a próxima importação confirma sozinha.</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de ajuste">
        {([['incluir', 'Incluir batida'], ['corrigir', 'Corrigir batida'], ['desconsiderar', 'Desconsiderar batida']] as const).map(([v, r]) => (
          <button key={v} type="button" role="radio" aria-checked={tipo === v} onClick={() => setTipo(v)}
            className={`min-h-[36px] px-3 rounded-xl border text-[13px] ${tipo === v ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-300'}`}>{r}</button>
        ))}
      </div>
      {tipo !== 'incluir' && (
        <select value={marcacao} onChange={(e) => setMarcacao(e.target.value)} className={campo + ' w-full'} aria-label="Qual batida">
          <option value="">Qual batida?</option>
          {batidas.map((b) => <option key={b.id} value={b.id}>{hora(b.hora)}</option>)}
        </select>
      )}
      {tipo !== 'desconsiderar' && (
        <label className="block text-[13px] text-zinc-600">Horário certo
          <input type="time" value={horaTxt} onChange={(e) => setHora(e.target.value)} className={campo + ' block mt-1'} />
        </label>
      )}
      <label className="block text-[13px] text-zinc-600">Motivo
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: esqueceu de bater a volta do almoço" className={campo + ' block w-full mt-1'} />
      </label>
      {erro && <Erro>{erro}</Erro>}
      <div className="flex gap-2">
        <Botao tipo="principal" onClick={enviar} carregando={enviando}>Enviar pedido ao RH</Botao>
        <Botao onClick={() => setAberto(false)}>Cancelar</Botao>
      </div>
    </section>
  )
}
