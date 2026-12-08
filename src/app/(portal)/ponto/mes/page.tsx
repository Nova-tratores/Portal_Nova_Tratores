'use client'
// Ponto › Mês (08/12/2026): mapa de calor pessoa × dia com o saldo escrito em cada célula (azul = a mais,
// vermelho = a menos, "?" = falta batida, ⚠ = crítico). Clique na célula abre o dia. Totais por pessoa e por dia.
// Dados: GET /api/ponto/dados?tela=mes&mes=YYYY-MM-01&empresa= (ponto_rpc_heatmap).
import { Suspense, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import type { CelulaMes, TelaMes } from '@/lib/ponto/tipos'
import { dataSP, fmtMin, fmtSaldoCurto, mesDe, nomeMes, somaDias } from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Carregando, Erro, Vazio, campo, corSaldo } from '@/components/ponto/comum'

const DATA_OK = /^\d{4}-\d{2}-\d{2}$/
const LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export default function PaginaMes() {
  return <Suspense fallback={<Carregando />}><Mes /></Suspense>
}

/** Mês anterior/seguinte de 'YYYY-MM-01'. */
function outroMes(ini: string, n: number): string {
  const d = new Date(ini + 'T12:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + n, 1)
  return d.toISOString().slice(0, 10)
}

function Mes() {
  const router = useRouter()
  const sp = useSearchParams()
  const { ctx, versao, abrirDia } = usePonto()
  const hoje = ctx?.hoje ?? dataSP()
  const pedido = sp.get('mes')
  const mes = mesDe(pedido && DATA_OK.test(pedido) ? pedido : hoje).ini
  const empresa = sp.get('empresa') === 'NOVA' || sp.get('empresa') === 'CASTRO' ? sp.get('empresa')! : ''

  const { dados, erro, carregando } = usePontoTela<TelaMes>('mes', { mes, empresa, v: String(versao) })

  const ir = (m: string, e: string) => {
    const q = new URLSearchParams()
    if (m !== mesDe(hoje).ini) q.set('mes', m)
    if (e) q.set('empresa', e)
    router.replace(rotaNova(`/ponto/mes${q.size ? '?' + q : ''}`))
  }

  const datas = useMemo(() => {
    if (!dados) return []
    const r: string[] = []
    for (let d = dados.de; d <= dados.ate; d = somaDias(d, 1)) r.push(d)
    return r
  }, [dados])
  const feriados = useMemo(() => new Set(dados?.feriados ?? []), [dados])
  const pessoas = useMemo(() => dados?.pessoas ?? [], [dados])
  const totalDia = useMemo(() => datas.map((d) => {
    let s = 0, tem = false
    for (const p of pessoas) { const v = p.cel[d]?.[0]; if (v !== null && v !== undefined) { s += v; tem = true } }
    return tem ? s : null
  }), [datas, pessoas])
  const totalGeral = pessoas.reduce((s, p) => s + (p.saldo_min ?? 0), 0)
  const ehAtual = mes === mesDe(hoje).ini

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => ir(outroMes(mes, -1), empresa)} aria-label="Mês anterior"
          className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-300 bg-white grid place-items-center hover:border-zinc-500"><ChevronLeft size={18} /></button>
        <span className="text-[14px] px-1 capitalize" style={{ fontWeight: 600 }}>{nomeMes(mes)}</span>
        <button type="button" onClick={() => ir(outroMes(mes, 1), empresa)} aria-label="Mês seguinte"
          className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-300 bg-white grid place-items-center hover:border-zinc-500"><ChevronRight size={18} /></button>
        {!ehAtual && <button type="button" onClick={() => ir(mesDe(hoje).ini, empresa)} className="text-[13px] underline text-zinc-600 hover:text-zinc-900">este mês</button>}
        <select value={empresa} onChange={(e) => ir(mes, e.target.value)} className={`${campo} ml-auto`} aria-label="Empresa">
          <option value="">Todas as empresas</option>
          <option value="NOVA">Nova</option>
          <option value="CASTRO">Castro</option>
        </select>
      </div>

      <Legenda />

      {erro && <Erro>{erro}</Erro>}
      {!dados && carregando ? <Carregando /> : dados && (
        pessoas.length === 0 ? (
          <Vazio>Nenhum dia calculado em {nomeMes(mes)}. As batidas aparecem depois que o RH importa o arquivo do Pontotel.</Vazio>
        ) : (
          <div className="rounded-2xl border border-zinc-200 bg-white overflow-x-auto">
            <table className="border-separate border-spacing-0 text-[12px] tabular-nums">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 bg-white text-left px-3 py-2 text-zinc-500 border-b border-zinc-200 min-w-[150px]" style={{ fontWeight: 600 }}>Pessoa</th>
                  {datas.map((d) => {
                    const dow = new Date(d + 'T12:00:00Z').getUTCDay()
                    const cinza = dow === 0 || dow === 6 || feriados.has(d)
                    return (
                      <th key={d} className={`px-0.5 py-1.5 border-b border-zinc-200 text-center ${cinza ? 'text-zinc-400' : 'text-zinc-600'} ${d === hoje ? 'bg-teal-50' : ''}`} style={{ fontWeight: 600 }}>
                        <span className="block text-[10px]">{LETRA[dow]}</span>{d.slice(8, 10)}
                      </th>
                    )
                  })}
                  <th className="px-3 py-2 border-b border-l border-zinc-200 text-right text-zinc-500" style={{ fontWeight: 600 }}>Saldo</th>
                  <th className="px-3 py-2 border-b border-zinc-200 text-right text-zinc-500" style={{ fontWeight: 600 }}>Falta batida</th>
                </tr>
              </thead>
              <tbody>
                {pessoas.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className="sticky left-0 z-10 bg-white text-left px-3 py-1 border-b border-zinc-100 max-w-[180px]" style={{ fontWeight: 600 }}>
                      <span className="block truncate text-[12.5px] text-zinc-900">{p.nome}</span>
                      <span className="block truncate text-[10.5px] text-zinc-400" style={{ fontWeight: 500 }}>{p.setor || 'Sem setor'}</span>
                    </th>
                    {datas.map((d) => <Celula key={d} cel={p.cel[d]} data={d} cinza={new Date(d + 'T12:00:00Z').getUTCDay() % 6 === 0 || feriados.has(d)} abrir={() => abrirDia(p.id, d)} nome={p.nome} />)}
                    <td className="px-3 py-1 border-b border-l border-zinc-100 text-right whitespace-nowrap" style={{ fontWeight: 650, color: corSaldo(p.saldo_min ?? 0).fg }}>
                      {fmtMin(p.saldo_min, true)}
                    </td>
                    <td className={`px-3 py-1 border-b border-zinc-100 text-right ${p.pendentes > 0 ? 'text-rose-700' : 'text-zinc-400'}`} style={{ fontWeight: 600 }}>
                      {p.pendentes}{p.criticos > 0 && <span className="ml-1 text-amber-700">⚠{p.criticos}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" className="sticky left-0 z-10 bg-zinc-50 text-left px-3 py-2 text-zinc-600" style={{ fontWeight: 600 }}>Total do dia</th>
                  {totalDia.map((s, i) => (
                    <td key={datas[i]} className="bg-zinc-50 px-0.5 py-2 text-center text-[10.5px] whitespace-nowrap" style={{ fontWeight: 600, color: s === null ? '#d4d4d8' : corSaldo(s).fg }}>
                      {s === null ? '' : fmtSaldoCurto(s)}
                    </td>
                  ))}
                  <td className="bg-zinc-50 px-3 py-2 border-l border-zinc-200 text-right whitespace-nowrap" style={{ fontWeight: 650, color: corSaldo(totalGeral).fg }}>{fmtMin(totalGeral, true)}</td>
                  <td className="bg-zinc-50 px-3 py-2 text-right text-zinc-600" style={{ fontWeight: 600 }}>{pessoas.reduce((s, p) => s + p.pendentes, 0)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )
      )}
    </div>
  )
}

function Celula({ cel, data, cinza, abrir, nome }: { cel: CelulaMes | undefined; data: string; cinza: boolean; abrir: () => void; nome: string }) {
  const td = 'p-0.5 border-b border-zinc-100'
  const caixa = 'w-[46px] h-[32px] rounded-md grid place-items-center text-[11.5px] leading-none transition-colors duration-300'
  if (!cel) return <td className={td}><div className={`${caixa} ${cinza ? 'bg-zinc-100' : ''}`} /></td>
  const [saldo, status, critico] = cel
  let txt: string, cls = '', st: React.CSSProperties = {}
  if (status === 'folga') { txt = saldo ? fmtSaldoCurto(saldo) : '·'; cls = 'bg-zinc-100 text-zinc-500' }
  else if (status === 'incompleto') { txt = '?'; cls = 'bg-rose-50 text-rose-700 border border-rose-300' }
  else if (status === 'em_andamento' && saldo === null) { txt = '…'; cls = 'bg-sky-50 text-sky-800' }
  else { const c = corSaldo(saldo); txt = fmtSaldoCurto(saldo); st = { background: c.bg, color: c.fg } }
  return (
    <td className={td}>
      <button type="button" onClick={abrir} className={`${caixa} ${cls} hover:ring-2 hover:ring-zinc-500 ${critico ? 'ring-1 ring-amber-500' : ''}`}
        style={{ ...st, fontWeight: 600 }} aria-label={`${nome}, ${data.slice(8, 10)}/${data.slice(5, 7)}: ${txt}${critico ? ', crítico' : ''}`}>
        <span className="whitespace-nowrap">{critico && <span className="text-amber-600">⚠</span>}{txt}</span>
      </button>
    </td>
  )
}

function Legenda() {
  const item = (bg: string, fg: string, txt: string, rot: string, extra = '') => (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-grid place-items-center w-[34px] h-[22px] rounded text-[11px] ${extra}`} style={{ background: bg, color: fg, fontWeight: 600 }}>{txt}</span>{rot}
    </span>
  )
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-zinc-600">
      {item(corSaldo(40).bg, corSaldo(40).fg, '+40', 'ficou a mais')}
      {item(corSaldo(-40).bg, corSaldo(-40).fg, '−40', 'ficou a menos')}
      {item('#fff1f2', '#be123c', '?', 'falta batida', 'border border-rose-300')}
      {item('#fffbeb', '#d97706', '⚠', 'crítico')}
      {item('#f4f4f5', '#71717a', '', 'fim de semana / feriado / folga')}
    </p>
  )
}
