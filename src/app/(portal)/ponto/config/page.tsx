'use client'
// Ponto › Configuração (só RH): saúde do ponto + importação do AFD, pessoas e jornada de cada uma, modelos de escala,
// regra (tolerâncias iguais às do Pontotel), feriados e ocorrências. A aba aberta fica no endereço (?aba=).
import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { TelaConfig } from '@/lib/ponto/tipos'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Carregando, Erro, Vazio } from '@/components/ponto/comum'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import Saude from '@/components/ponto/config/Saude'
import Pessoas from '@/components/ponto/config/Pessoas'
import Jornada from '@/components/ponto/config/Jornada'
import Regra from '@/components/ponto/config/Regra'
import Feriados from '@/components/ponto/config/Feriados'
import Ocorrencias from '@/components/ponto/config/Ocorrencias'

const ABAS = [
  { id: 'saude', nome: 'Saúde e importação' },
  { id: 'pessoas', nome: 'Pessoas' },
  { id: 'jornada', nome: 'Jornada' },
  { id: 'regra', nome: 'Regra' },
  { id: 'feriados', nome: 'Feriados' },
  { id: 'ocorrencias', nome: 'Ocorrências' },
] as const

function Config() {
  const { ctx } = usePonto()
  if (!ctx?.acesso.rh) return <Vazio>Só o RH mexe na configuração do ponto.</Vazio>
  return <ConfigRh />
}

function ConfigRh() {
  const { versao } = usePonto()
  const router = useRouter()
  const sp = useSearchParams()
  const aba = ABAS.find((a) => a.id === sp.get('aba'))?.id ?? 'saude'
  const { dados, erro, carregando } = usePontoTela<TelaConfig>('config', { v: String(versao) })

  const s = dados?.saude
  const alerta: Record<string, number> = s ? {
    saude: s.orfas + s.sem_cpf + s.sem_setor + s.sem_jornada,
    pessoas: s.sem_cpf + s.sem_setor + s.sem_jornada,
    ocorrencias: dados!.ocorrencias.filter((o) => !o.registrada_no_pontotel).length,
  } : {}

  return (
    <div>
      <nav aria-label="Partes da configuração" className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {ABAS.map((a) => {
          const on = a.id === aba
          return (
            <button key={a.id} type="button" onClick={() => router.replace(rotaNova(`/ponto/config?aba=${a.id}`), { scroll: false })}
              aria-current={on ? 'page' : undefined}
              className={`shrink-0 min-h-[40px] px-4 rounded-xl border text-[13.5px] whitespace-nowrap ${on ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-300 hover:border-zinc-500'}`}
              style={{ fontWeight: 600 }}>
              {a.nome}
              {!!alerta[a.id] && <span className={`ml-1.5 inline-block min-w-[20px] px-1.5 rounded-full text-[11.5px] tabular-nums ${on ? 'bg-amber-400 text-zinc-900' : 'bg-amber-100 text-amber-900'}`}>{alerta[a.id]}</span>}
            </button>
          )
        })}
      </nav>

      {erro && <div className="mb-4"><Erro>{erro}</Erro></div>}
      {!dados ? (carregando ? <Carregando /> : null) : (
        <>
          {aba === 'saude' && <Saude cfg={dados} />}
          {aba === 'pessoas' && <Pessoas cfg={dados} />}
          {aba === 'jornada' && <Jornada cfg={dados} />}
          {aba === 'regra' && <Regra cfg={dados} />}
          {aba === 'feriados' && <Feriados cfg={dados} />}
          {aba === 'ocorrencias' && <Ocorrencias cfg={dados} />}
        </>
      )}
    </div>
  )
}

export default function PaginaConfig() {
  return <Suspense fallback={<Carregando />}><Config /></Suspense>
}
