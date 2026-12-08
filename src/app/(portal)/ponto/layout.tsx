'use client'
// Ponto (08/12/2026) — moldura de todas as telas /ponto/*: abas, faixa "escala 43h20 × contrato 42h",
// carimbo "batidas importadas em…", gaveta do Dia. Quem vê o quê o SERVIDOR decide (src/lib/ponto/acesso.ts):
// RH e diretoria veem tudo; líder vê só o próprio setor. A TV (/ponto/tv) ocupa a tela inteira, sem moldura.
import Link from 'next/link'
import { Fingerprint } from 'lucide-react'
import { useRotaInterna, rotaNova } from '@/lib/rotas/useRotaInterna'
import { fmtMin } from '@/lib/ponto/formato'
import { PontoProvider, usePonto } from '@/components/ponto/PontoContexto'
import GavetaDia from '@/components/ponto/GavetaDia'
import { Carimbo, Carregando, Erro } from '@/components/ponto/comum'

type Aba = { href: string; nome: string; quem: 'todos' | 'chefia' | 'rh'; badge?: boolean }
const ABAS: Aba[] = [
  { href: '/ponto', nome: 'Hoje', quem: 'todos' },
  { href: '/ponto/semana', nome: 'Semana', quem: 'todos' },
  { href: '/ponto/mes', nome: 'Mês', quem: 'todos' },
  { href: '/ponto/pendencias', nome: 'Pendências', quem: 'todos', badge: true },
  { href: '/ponto/trocas', nome: 'Trocas de almoço', quem: 'todos' },
  { href: '/ponto/setores', nome: 'Chegadas', quem: 'todos' },
  { href: '/ponto/diretoria', nome: 'Diretoria', quem: 'chefia' },
  { href: '/ponto/competencia', nome: 'Fechamento', quem: 'chefia' },
  { href: '/ponto/config', nome: 'Configuração', quem: 'rh' },
  { href: '/ponto/tv', nome: 'TV', quem: 'chefia' },
]

export default function PontoLayout({ children }: { children: React.ReactNode }) {
  return (
    <PontoProvider>
      <Moldura>{children}</Moldura>
      <GavetaDia />
    </PontoProvider>
  )
}

function Moldura({ children }: { children: React.ReactNode }) {
  const rota = useRotaInterna() ?? '/ponto'
  const { ctx, erro, carregando, depoisDeAcao } = usePonto()
  if (rota.startsWith('/ponto/tv')) return <>{children}</>

  const ativa = [...ABAS].sort((a, b) => b.href.length - a.href.length).find((a) => rota === a.href || rota.startsWith(a.href + '/'))
  const abas = ABAS.filter((a) => !ctx || a.quem === 'todos' || (a.quem === 'chefia' ? ctx.acesso.todos : ctx.acesso.rh))
  const div = ctx?.divergencia?.[0]

  return (
    <div className="min-h-full" style={{ background: 'var(--portal-bg)', color: 'var(--portal-text)' }}>
      <div className="px-4 md:px-8 pt-5 pb-0 border-b border-zinc-200 bg-white/70">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
          <div>
            <h1 className="text-[22px] flex items-center gap-2.5" style={{ fontWeight: 600 }}>
              <Fingerprint size={22} className="text-teal-700" /> Ponto
            </h1>
            {ctx && (
              <p className="text-[12.5px] text-zinc-500 mt-0.5">
                {ctx.acesso.todos ? 'Todos os setores' : `Setor: ${ctx.acesso.lider.join(', ')}`} · análise gerencial; a folha oficial é a do Pontotel
              </p>
            )}
          </div>
          {ctx && <Carimbo dadosDe={ctx.dados_de} carregando={carregando} aoAtualizar={depoisDeAcao} />}
        </div>
        <nav aria-label="Telas do ponto" className="flex gap-1 overflow-x-auto -mb-px">
          {abas.map((a) => {
            const on = a === ativa
            return (
              <Link key={a.href} href={rotaNova(a.href)} aria-current={on ? 'page' : undefined}
                className={`shrink-0 px-3.5 py-2.5 text-[13.5px] border-b-2 whitespace-nowrap ${on ? 'border-teal-700 text-zinc-950' : 'border-transparent text-zinc-500 hover:text-zinc-900'}`}
                style={{ fontWeight: on ? 600 : 500 }}>
                {a.nome}
                {a.badge && ctx && ctx.pendencias > 0 && (
                  <span className="ml-1.5 inline-block min-w-[20px] px-1.5 rounded-full bg-rose-600 text-white text-[11.5px] tabular-nums text-center">{ctx.pendencias}</span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>

      {div && (
        <div className="px-4 md:px-8 py-2 bg-amber-50 border-b border-amber-200 text-[13px] text-amber-950">
          Escala cadastrada soma <b>{fmtMin(div.escala_min)}</b>/semana · contrato prevê <b>{fmtMin(div.contrato_min)}</b> ·{' '}
          <b>{fmtMin(div.delta_min, true)}</b> por pessoa/semana.{' '}
          {ctx?.acesso.todos && <Link href={rotaNova('/ponto/diretoria')} className="underline">Ver horas acima do contrato</Link>}
        </div>
      )}

      <div className="px-4 md:px-8 py-5">
        {erro && !ctx ? <Erro>{erro}</Erro> : !ctx ? <Carregando /> : children}
      </div>
    </div>
  )
}
