'use client'
// Administrativo › Ponto (Etapa 1.3, 08/12/2026). Por enquanto só o envio do AFD do Pontotel
// (D5: importação manual). As telas Hoje/Semana/Dia vêm nas Etapas 1.4 e 1.5.
// Admin ou módulo 'ponto' (o servidor confere de novo). Dados: /api/ponto/importar.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Fingerprint, Loader2, Upload } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'

type SemCadastro = { cpf: string; nome: string | null }
type Resultado = {
  arquivo: string; empresa: string | null; razao_social: string; de: string | null; ate: string | null
  lidas: number; novas: number; versoes: number; repetidas: number; orfas: number
  sem_cadastro: SemCadastro[]; dias_recalculados: number; avisos: string[]; erro?: string
}
type Importacao = {
  id: number; empresa_ponto: string; nome_arquivo: string | null; de: string | null; ate: string | null
  linhas: number; novas: number; repetidas: number; orfas: number; importado_em: string; por: string | null
}

const dataBR = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '?')
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function PontoPage() {
  const [lista, setLista] = useState<Importacao[] | null>(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [resultados, setResultados] = useState<Resultado[] | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    const r = await fetch('/api/ponto/importar', { headers: await authHeaders() })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { setErro(j.error || 'Não carregou.'); return }
    setLista(j.importacoes)
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function enviar(f: File) {
    setEnviando(true); setErro(''); setResultados(null)
    try {
      const fd = new FormData()
      fd.append('arquivo', f)
      const r = await fetch('/api/ponto/importar', { method: 'POST', headers: await authHeaders(), body: fd })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não importou.'); return }
      setResultados(j.resultados)
      carregar()
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setEnviando(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="px-4 md:px-10 py-6 md:py-8 min-h-full" style={{ background: 'var(--portal-bg)', color: 'var(--portal-text)' }}>
      <div className="mb-6">
        <h1 className="text-[22px] flex items-center gap-2.5" style={{ fontWeight: 600 }}><Fingerprint size={22} className="text-teal-700" /> Ponto</h1>
        <p className="text-[13.5px] text-zinc-500 mt-1">Envie o arquivo do Pontotel. As telas do dia e da semana chegam nas próximas etapas.</p>
      </div>

      {/* Envio */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6 max-w-2xl">
        <h2 className="text-[15px] mb-1" style={{ fontWeight: 600 }}>Importar batidas</h2>
        <p className="text-[13.5px] text-zinc-600 mb-4">
          No Pontotel: <b>E05</b> → escolha o período → <b>Extrair 671</b>. Envie aqui o <b>.zip</b> que baixou, do jeito que veio.
          Pode mandar o mesmo período de novo: o que já entrou não entra duas vezes.
        </p>
        <input ref={input} type="file" accept=".zip,.txt" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) enviar(f) }} />
        <button type="button" disabled={enviando} onClick={() => input.current?.click()}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-zinc-900 text-white text-[14px] disabled:opacity-60" style={{ fontWeight: 600 }}>
          {enviando ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {enviando ? 'Importando… (pode levar 1 minuto)' : 'Escolher arquivo do Pontotel'}
        </button>
        {erro && <p className="mt-3 text-[13.5px] text-rose-700" role="alert">{erro}</p>}
      </section>

      {/* Resultado do envio */}
      {resultados && (
        <section className="mb-8 max-w-2xl space-y-3" aria-live="polite">
          {resultados.map((r, i) => (
            <div key={i} className={`rounded-2xl border p-4 bg-white ${r.erro ? 'border-rose-300' : 'border-emerald-300'}`}>
              <div className="flex items-start gap-2">
                {r.erro ? <AlertTriangle size={18} className="text-rose-600 mt-0.5 shrink-0" /> : <CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-[14px]" style={{ fontWeight: 600 }}>{r.empresa || 'Arquivo'} · {dataBR(r.de)} a {dataBR(r.ate)}</p>
                  {r.erro ? <p className="text-[13.5px] text-rose-700 mt-1">{r.erro}</p> : (
                    <>
                      <p className="text-[13.5px] text-zinc-700 mt-1 tabular-nums">
                        <b>{r.novas + r.versoes}</b> batidas novas · {r.repetidas} já estavam · {r.dias_recalculados} dias recalculados
                      </p>
                      {r.sem_cadastro.length > 0 && (
                        <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3">
                          <p className="text-[13.5px] text-amber-900" style={{ fontWeight: 600 }}>
                            {r.orfas} batida(s) sem dono: o CPF não está no cadastro do RH
                          </p>
                          <p className="text-[12.5px] text-amber-900/80 mb-1.5">Corrija o CPF no RH. No dia seguinte o portal liga as batidas sozinho.</p>
                          <ul className="text-[13px] text-amber-950 space-y-0.5">
                            {r.sem_cadastro.map((s) => <li key={s.cpf}>{s.nome || 'Sem nome no relógio'} · <span className="tabular-nums">{s.cpf}</span></li>)}
                          </ul>
                        </div>
                      )}
                      {r.avisos.map((a, k) => <p key={k} className="text-[12.5px] text-zinc-500 mt-1">{a}</p>)}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Histórico */}
      <section className="max-w-2xl">
        <h2 className="text-[15px] mb-3" style={{ fontWeight: 600 }}>Últimos envios</h2>
        {!lista && !erro && <p className="text-[13.5px] text-zinc-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Carregando…</p>}
        {lista && lista.length === 0 && <p className="text-[13.5px] text-zinc-500">Nenhum arquivo enviado ainda.</p>}
        {lista && lista.length > 0 && (
          <ul className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
            {lista.map((i) => (
              <li key={i.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px]">
                <span style={{ fontWeight: 600 }} className="w-16">{i.empresa_ponto}</span>
                <span className="tabular-nums text-zinc-700">{dataBR(i.de)} a {dataBR(i.ate)}</span>
                <span className="tabular-nums text-zinc-700">{i.novas} novas · {i.repetidas} repetidas{i.orfas > 0 ? ` · ${i.orfas} sem dono` : ''}</span>
                <span className="ml-auto text-zinc-500 text-[12.5px]">{quando(i.importado_em)}{i.por ? ` · ${i.por}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
