'use client'
// Ponto › Diretoria (diretoria e RH): risco trabalhista do mês em uma página — quem mais atrasou, quanto passou do
// contrato (potencial hora extra), trocas não autorizadas, contadores por tipo × mês anterior e rankings. Imprime em 1 coluna.
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import type { PessoaDiretoria, TelaDiretoria } from '@/lib/ponto/tipos'
import { dataSP, fmtMin, mesDe, nomeMes, rotuloFlag, somaDias } from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Botao, Carregando, Erro, Vazio, campo } from '@/components/ponto/comum'
import { rotaNova } from '@/lib/rotas/useRotaInterna'

const FLAGS = ['atraso', 'saida_antecipada', 'extra_dia', 'jornada_acima_10h', 'intervalo_curto', 'sem_intervalo', 'intervalo_reduzido_tolerado',
  'interjornada_curta', 'trabalho_em_folga', 'troca_sem_aprovacao', 'marcacao_impar', 'sem_marcacao']

type Item = { id: string; nome: string; sub?: string | null; valor: number; texto: string }

/** Barras horizontais com o valor escrito ao lado (sem depender de passar o mouse). */
function Barras({ itens, cor, mes, vazio }: { itens: Item[]; cor: string; mes: string; vazio: string }) {
  const [todos, setTodos] = useState(false)
  if (itens.length === 0) return <p className="text-[13.5px] text-zinc-500 py-2">{vazio}</p>
  const max = Math.max(...itens.map((i) => i.valor), 1)
  const mostra = todos ? itens : itens.slice(0, 10)
  return (
    <div>
      <ul className="space-y-1.5">
        {mostra.map((i) => (
          <li key={i.id} className="grid grid-cols-[minmax(0,9.5rem)_1fr] sm:grid-cols-[minmax(0,13rem)_1fr] items-center gap-3">
            <Link href={rotaNova(`/ponto/funcionario/${i.id}?mes=${mes}`)} className="min-w-0 hover:underline">
              <span className="block truncate text-[13.5px]" style={{ fontWeight: 600 }}>{i.nome}</span>
              {i.sub && <span className="block truncate text-[11.5px] text-zinc-500">{i.sub}</span>}
            </Link>
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-4 rounded-r-[4px]" style={{ width: `${Math.max(2, (i.valor / max) * 78)}%`, background: cor, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} />
              <span className="text-[13px] tabular-nums whitespace-nowrap text-zinc-800" style={{ fontWeight: 600 }}>{i.texto}</span>
            </div>
          </li>
        ))}
      </ul>
      {itens.length > 10 && (
        <button type="button" onClick={() => setTodos(!todos)} className="mt-2 min-h-[40px] text-[13px] underline text-zinc-700 print:hidden">
          {todos ? 'Mostrar só os 10 primeiros' : `Ver todos (${itens.length})`}
        </button>
      )}
    </div>
  )
}

function Bloco({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 md:p-5 break-inside-avoid">
      <h2 className="text-[15.5px]" style={{ fontWeight: 650 }}>{titulo}</h2>
      {nota && <p className="text-[12.5px] text-zinc-500 mt-0.5">{nota}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Diretoria() {
  const { versao } = usePonto()
  const router = useRouter()
  const sp = useSearchParams()
  const mesQ = sp.get('mes')
  const mes = mesDe(mesQ && /^\d{4}-\d{2}-\d{2}$/.test(mesQ) ? mesQ : dataSP()).ini
  const empresa = sp.get('empresa') === 'NOVA' || sp.get('empresa') === 'CASTRO' ? sp.get('empresa')! : ''
  const { dados, erro, carregando } = usePontoTela<TelaDiretoria>('diretoria', { mes, empresa, v: String(versao) })

  const ir = (m: string, e: string) => router.replace(rotaNova(`/ponto/diretoria?mes=${m}${e ? `&empresa=${e}` : ''}`), { scroll: false })
  const mesAnt = mesDe(somaDias(mes, -1)).ini
  const mesProx = somaDias(mesDe(mes).fim, 1)
  const futuro = mesProx > dataSP()

  const ps: PessoaDiretoria[] = dados?.pessoas ?? []
  const sub = (p: PessoaDiretoria) => [p.setor, p.empresa_ponto].filter(Boolean).join(' · ')
  const atrasos = [...ps].filter((p) => p.atraso_min > 0).sort((a, b) => b.atraso_min - a.atraso_min)
  const top = atrasos[0]
  const totalAcima = (dados?.empresas ?? []).reduce((s, e) => s + Math.max(0, e.acima_contrato_min ?? 0), 0)
  const acima = ps.filter((p) => (p.acima_contrato_min ?? 0) > 0).sort((a, b) => (b.acima_contrato_min ?? 0) - (a.acima_contrato_min ?? 0))
  const habitual = ps.filter((p) => p.dias_extra > 0).sort((a, b) => b.dias_extra - a.dias_extra)
  const almoco = ps.filter((p) => p.intervalos_reduzidos > 0).sort((a, b) => b.intervalos_reduzidos - a.intervalos_reduzidos)

  return (
    <div id="ponto-diretoria" className="space-y-5">
      <style>{`@media print {
        body * { visibility: hidden !important; }
        #ponto-diretoria, #ponto-diretoria * { visibility: visible !important; }
        #ponto-diretoria { position: absolute; left: 0; top: 0; width: 100%; padding: 0 8mm; }
        #ponto-diretoria .grid { grid-template-columns: 1fr !important; }
        #ponto-diretoria .grid.flags { grid-template-columns: repeat(3, 1fr) !important; }
        #ponto-diretoria li .grid, #ponto-diretoria li.grid { grid-template-columns: 13rem 1fr !important; }
      }`}</style>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Botao onClick={() => ir(mesAnt, empresa)} title="Mês anterior"><ChevronLeft size={16} /></Botao>
        <span className="text-[16px] min-w-[170px] text-center capitalize" style={{ fontWeight: 650 }}>{nomeMes(mes)}</span>
        <Botao onClick={() => ir(mesProx, empresa)} disabled={futuro} title="Próximo mês"><ChevronRight size={16} /></Botao>
        <select className={campo} value={empresa} onChange={(e) => ir(mes, e.target.value)} aria-label="Empresa">
          <option value="">Todas as empresas</option><option value="NOVA">NOVA</option><option value="CASTRO">CASTRO</option>
        </select>
        <div className="ml-auto"><Botao onClick={() => window.print()}><Printer size={15} /> Imprimir</Botao></div>
      </div>
      <h2 className="hidden print:block text-[18px]" style={{ fontWeight: 700 }}>Ponto · Diretoria · {nomeMes(mes)}{empresa ? ` · ${empresa}` : ''}</h2>

      {erro && <Erro>{erro}</Erro>}
      {!dados ? (carregando ? <Carregando /> : null) : (
        <>
          {/* As 3 perguntas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="text-[13.5px] text-zinc-600">Quem mais atrasou no mês?</p>
              {top ? (
                <>
                  <p className="text-[30px] leading-tight mt-1 truncate" style={{ fontWeight: 700 }}>{top.nome}</p>
                  <p className="text-[20px] tabular-nums text-rose-700" style={{ fontWeight: 650 }}>{fmtMin(top.atraso_min)} <span className="text-[14px] text-zinc-600">em {top.dias_atraso} dia(s)</span></p>
                </>
              ) : <p className="text-[30px] mt-1 text-emerald-700" style={{ fontWeight: 700 }}>Ninguém</p>}
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="text-[13.5px] text-zinc-600">Quanto passamos do contrato?</p>
              <p className="text-[40px] leading-tight mt-1 tabular-nums text-amber-800" style={{ fontWeight: 700 }}>{fmtMin(totalAcima)}</p>
              <p className="text-[13px] text-zinc-600">somando todos · potencial hora extra</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="text-[13.5px] text-zinc-600">Quantas trocas não autorizadas?</p>
              <p className={`text-[40px] leading-tight mt-1 tabular-nums ${dados.trocas.nao_autorizadas > 0 ? 'text-rose-700' : 'text-emerald-700'}`} style={{ fontWeight: 700 }}>{dados.trocas.nao_autorizadas}</p>
              <p className="text-[13px] text-zinc-600">o líder disse que não autorizou</p>
            </div>
          </div>

          {/* Contadores por tipo */}
          <Bloco titulo="Ocorrências do motor no mês" nota="Quantos dias tiveram cada situação. ▲ subiu / ▼ caiu em relação ao mês anterior.">
            <div className="grid flags grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {FLAGS.map((f) => {
                const v = dados.flags[f] ?? { atual: 0, anterior: 0 }
                const d = v.atual - v.anterior
                return (
                  <div key={f} className="rounded-xl border border-zinc-200 px-3 py-2.5 min-w-0">
                    <p className="text-[12.5px] text-zinc-600 leading-snug min-h-[2.2em]">{rotuloFlag(f)}</p>
                    <p className="text-[28px] leading-tight tabular-nums" style={{ fontWeight: 700 }}>{v.atual}</p>
                    <p className={`text-[12.5px] tabular-nums ${d > 0 ? 'text-rose-700' : d < 0 ? 'text-emerald-700' : 'text-zinc-500'}`} style={{ fontWeight: 600 }}>
                      {d > 0 ? `▲ +${d}` : d < 0 ? `▼ ${d}` : '= igual'} <span className="text-zinc-500" style={{ fontWeight: 400 }}>(antes {v.anterior})</span>
                    </p>
                  </div>
                )
              })}
            </div>
          </Bloco>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Bloco titulo="Horas acima do contrato" nota="Potencial hora extra — validar com o contador.">
              <div className="flex flex-wrap gap-6 mb-4">
                {dados.empresas.length === 0 && <p className="text-[13.5px] text-zinc-500">Sem dias calculados.</p>}
                {dados.empresas.map((e) => (
                  <div key={e.empresa}>
                    <p className="text-[12.5px] text-zinc-600">{e.empresa}</p>
                    <p className="text-[32px] leading-tight tabular-nums" style={{ fontWeight: 700 }}>{fmtMin(e.acima_contrato_min, true)}</p>
                  </div>
                ))}
              </div>
              <Barras mes={mes} cor="#d97706" vazio="Ninguém passou do contrato."
                itens={acima.map((p) => ({ id: p.funcionario_id, nome: p.nome, sub: sub(p), valor: p.acima_contrato_min ?? 0, texto: fmtMin(p.acima_contrato_min, true) }))} />
            </Bloco>

            <Bloco titulo="Quem mais atrasou" nota="Soma dos atrasos do mês e em quantos dias.">
              <Barras mes={mes} cor="#e11d48" vazio="Nenhum atraso no mês."
                itens={atrasos.map((p) => ({ id: p.funcionario_id, nome: p.nome, sub: sub(p), valor: p.atraso_min, texto: `${fmtMin(p.atraso_min)} · ${p.dias_atraso} dia(s)` }))} />
            </Bloco>

            <Bloco titulo="Dias com hora a mais (habitualidade)" nota="Hora a mais repetida em muitos dias pode ser tratada como habitual — validar com o contador.">
              <Barras mes={mes} cor="#2563eb" vazio="Ninguém fez hora a mais."
                itens={habitual.map((p) => ({ id: p.funcionario_id, nome: p.nome, sub: sub(p), valor: p.dias_extra, texto: `${p.dias_extra} dia(s)` }))} />
            </Bloco>

            <Bloco titulo="Almoço curto tolerado (reincidência)" nota="Dias em que o almoço foi um pouco menor que 1h e passou pela tolerância.">
              <Barras mes={mes} cor="#7c3aed" vazio="Ninguém teve almoço curto tolerado."
                itens={almoco.map((p) => ({ id: p.funcionario_id, nome: p.nome, sub: sub(p), valor: p.intervalos_reduzidos, texto: `${p.intervalos_reduzidos} vez(es)` }))} />
            </Bloco>
          </div>

          <Bloco titulo="Trocas de almoço no mês" nota="Troca = almoçar menos e sair mais cedo, com aprovação do líder.">
            <div className="grid grid-cols-3 gap-3">
              {[
                { r: 'Aprovadas antes', v: dados.trocas.aprovadas, c: 'text-zinc-900' },
                { r: 'Aprovadas depois', v: dados.trocas.retroativas, c: dados.trocas.retroativas > 0 ? 'text-amber-800' : 'text-zinc-900' },
                { r: 'Não autorizadas', v: dados.trocas.nao_autorizadas, c: dados.trocas.nao_autorizadas > 0 ? 'text-rose-700' : 'text-zinc-900' },
              ].map((x) => (
                <div key={x.r} className="rounded-xl border border-zinc-200 px-3 py-2.5">
                  <p className="text-[12.5px] text-zinc-600">{x.r}</p>
                  <p className={`text-[30px] leading-tight tabular-nums ${x.c}`} style={{ fontWeight: 700 }}>{x.v}</p>
                </div>
              ))}
            </div>
          </Bloco>
          {ps.length === 0 && <Vazio>Nenhum dia calculado neste mês.</Vazio>}
        </>
      )}
    </div>
  )
}

function Porta() {
  const { ctx } = usePonto()
  if (!ctx?.acesso.todos) return <Vazio>Esta tela é só da diretoria e do RH.</Vazio>
  return <Diretoria />
}

export default function PaginaDiretoria() {
  return <Suspense fallback={<Carregando />}><Porta /></Suspense>
}
