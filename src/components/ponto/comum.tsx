'use client'
// Ponto: pecinhas de tela usadas em todo o módulo (cartão de número, carimbo, estado vazio, botões).
import { useEffect, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { idade } from '@/lib/ponto/formato'
import type { StatusDia } from '@/lib/ponto/tipos'

export function Kpi({ rotulo, valor, detalhe, cor = 'text-zinc-900' }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode; cor?: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 min-w-0">
      <p className="text-[12.5px] text-zinc-500 truncate">{rotulo}</p>
      <p className={`text-[30px] leading-tight tabular-nums transition-all duration-300 ${cor}`} style={{ fontWeight: 650 }}>{valor}</p>
      {detalhe && <p className="text-[12.5px] text-zinc-500 mt-0.5">{detalhe}</p>}
    </div>
  )
}

/** Relógio que anda sozinho (render puro: o "agora" vem do estado). */
export function useAgora(passoMs = 60_000): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), passoMs)
    return () => clearInterval(t)
  }, [passoMs])
  return agora
}

/** "dados de 14:32 (há 12 min) · Atualizar" — o dado vem do arquivo que o RH importa. */
export function Carimbo({ dadosDe, carregando, aoAtualizar }: { dadosDe: string | null | undefined; carregando?: boolean; aoAtualizar?: () => void }) {
  const hhmm = dadosDe ? new Date(dadosDe).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : null
  const agora = useAgora()
  const velho = dadosDe ? agora - Date.parse(dadosDe) > 26 * 3600_000 : true
  return (
    <p className={`text-[12.5px] flex items-center gap-1.5 flex-wrap ${velho ? 'text-amber-700' : 'text-zinc-500'}`}>
      <span>{hhmm ? <>batidas importadas em <b className="tabular-nums">{hhmm}</b> ({idade(dadosDe, agora)})</> : 'nenhum arquivo do Pontotel importado ainda'}</span>
      {aoAtualizar && (
        <button type="button" onClick={aoAtualizar} className="inline-flex items-center gap-1 underline hover:text-zinc-900">
          {carregando ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Atualizar
        </button>
      )}
    </p>
  )
}

export function Vazio({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-10 text-center text-[14px] text-zinc-500">{children}</div>
}

export function Erro({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-[13.5px] text-rose-800">{children}</p>
}

export function Carregando() {
  return <p className="text-[13.5px] text-zinc-500 flex items-center gap-2 py-6"><Loader2 size={15} className="animate-spin" /> Carregando…</p>
}

export const COR_STATUS: Record<StatusDia, { fundo: string; texto: string; borda: string }> = {
  ok: { fundo: 'bg-emerald-50', texto: 'text-emerald-800', borda: 'border-emerald-200' },
  atencao: { fundo: 'bg-amber-50', texto: 'text-amber-900', borda: 'border-amber-200' },
  critico: { fundo: 'bg-rose-50', texto: 'text-rose-800', borda: 'border-rose-200' },
  incompleto: { fundo: 'bg-rose-50', texto: 'text-rose-700', borda: 'border-rose-300' },
  em_andamento: { fundo: 'bg-sky-50', texto: 'text-sky-800', borda: 'border-sky-200' },
  folga: { fundo: 'bg-zinc-50', texto: 'text-zinc-500', borda: 'border-zinc-200' },
  ausencia: { fundo: 'bg-violet-50', texto: 'text-violet-800', borda: 'border-violet-200' },
}

/** Cor divergente do saldo: negativo vermelho, zero neutro, positivo azul. Intensidade pelo tamanho. */
export function corSaldo(m: number | null | undefined): { bg: string; fg: string } {
  if (m === null || m === undefined) return { bg: '#fff1f2', fg: '#be123c' }
  if (m === 0) return { bg: '#f4f4f5', fg: '#52525b' }
  const t = Math.min(1, Math.abs(m) / 90)
  if (m < 0) return { bg: `rgba(220, 38, 38, ${0.08 + t * 0.32})`, fg: t > 0.6 ? '#7f1d1d' : '#991b1b' }
  return { bg: `rgba(37, 99, 235, ${0.08 + t * 0.3})`, fg: t > 0.6 ? '#1e3a8a' : '#1e40af' }
}

export function Botao({ children, onClick, tipo = 'secundario', disabled, carregando, title }: {
  children: React.ReactNode; onClick?: () => void; tipo?: 'principal' | 'secundario' | 'perigo'; disabled?: boolean; carregando?: boolean; title?: string
}) {
  const cls = tipo === 'principal' ? 'bg-zinc-900 text-white border-zinc-900 hover:bg-zinc-800'
    : tipo === 'perigo' ? 'bg-white text-rose-700 border-rose-300 hover:border-rose-500'
    : 'bg-white text-zinc-800 border-zinc-300 hover:border-zinc-500'
  return (
    <button type="button" title={title} onClick={onClick} disabled={disabled || carregando}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl border text-[13.5px] disabled:opacity-50 ${cls}`} style={{ fontWeight: 600 }}>
      {carregando && <Loader2 size={14} className="animate-spin" />}{children}
    </button>
  )
}

export const campo = 'min-h-[40px] rounded-xl border border-zinc-300 bg-white px-3 text-[14px] outline-none focus:border-zinc-600'
