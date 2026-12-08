'use client'
// Ponto › TV (diretoria e RH): tela cheia para a TV da empresa, sem saldo de ninguém. Gira a cada 20 s entre
// 3 painéis — números do dia, régua por setor e cartões por setor — com relógio grande e a idade das batidas importadas.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { PessoaHoje, TelaHoje } from '@/lib/ponto/tipos'
import { dataSP, hmParaMin, idade, minutoDoDia } from '@/lib/ponto/formato'
import { usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import ReguaDia from '@/components/ponto/ReguaDia'
import { rotaNova } from '@/lib/rotas/useRotaInterna'

const PAINEIS = ['Agora', 'Régua por setor', 'Setores'] as const
const LIMITE_CHEGADA = 7 * 60 + 45

type Situacao = 'dentro' | 'almoco' | 'saiu' | 'sem_batida' | 'fora_escala'

/** Situação da pessoa pelas batidas importadas (não pelo relógio ao vivo). */
function situacao(p: PessoaHoje, agoraMin: number): Situacao {
  const esperado = !!p.escala && !p.escala.folga && p.escala.previsto_min > 0 && !p.ocorrencia
  const n = p.marcacoes.length
  if (n === 0) return esperado ? 'sem_batida' : 'fora_escala'
  if (p.pares.some((x) => x.aberto) || n % 2 === 1) return 'dentro'
  const saida = hmParaMin(p.escala?.saida)
  if (n === 2 && esperado && saida !== null && agoraMin < saida) return 'almoco'
  return 'saiu'
}

function Porta() {
  const { ctx, erro } = usePonto()
  if (!ctx) {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950 text-zinc-300 flex items-center justify-center text-[28px]">
        {erro || 'Carregando…'}
      </div>
    )
  }
  if (!ctx.acesso.todos) {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950 text-zinc-200 flex flex-col items-center justify-center gap-6 text-[26px] p-6 text-center">
        A TV do ponto é só da diretoria e do RH.
        <Link href={rotaNova('/ponto')} className="text-[18px] underline min-h-[40px]">Voltar ao ponto</Link>
      </div>
    )
  }
  return <Tv />
}

function Tv() {
  const { dados, erro } = usePontoTela<TelaHoje>('tv', {}, 60_000)
  const [agora, setAgora] = useState<Date | null>(null)
  const [painel, setPainel] = useState(0)

  useEffect(() => {
    const t = () => setAgora(new Date())
    const primeiro = setTimeout(t, 0)
    const i = setInterval(t, 1000)
    return () => { clearTimeout(primeiro); clearInterval(i) }
  }, [])
  useEffect(() => {
    const i = setInterval(() => setPainel((p) => (p + 1) % PAINEIS.length), 20_000)
    return () => clearInterval(i)
  }, [painel])

  const hoje = dados?.data ?? dataSP()
  const agoraMin = agora ? minutoDoDia(agora.toISOString(), hoje) : 0
  const relogio = agora ? agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '--:--'
  const dataLonga = agora ? agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long' }) : ''

  const pessoas = dados?.pessoas ?? []
  const sit = new Map(pessoas.map((p) => [p.id, situacao(p, agoraMin)]))
  const esperados = pessoas.filter((p) => sit.get(p.id) !== 'fora_escala')
  const conta = (s: Situacao) => pessoas.filter((p) => sit.get(p.id) === s).length
  const dentro = conta('dentro')
  const almoco = conta('almoco')
  const saiu = conta('saiu')
  const atrasados = esperados.filter((p) => {
    const primeira = p.marcacoes[0] ? minutoDoDia(p.marcacoes[0], hoje) : null
    return primeira === null ? agoraMin >= LIMITE_CHEGADA : primeira > LIMITE_CHEGADA
  })
  const semBatida = esperados.filter((p) => p.marcacoes.length === 0)

  const setores = [...new Set(pessoas.map((p) => p.setor ?? 'Sem setor'))].sort()
  const doSetor = (s: string) => pessoas.filter((p) => (p.setor ?? 'Sem setor') === s).sort((a, b) => a.nome.localeCompare(b.nome))

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col overflow-hidden">
      {/* topo */}
      <header className="flex items-center justify-between gap-6 px-[3vw] pt-[2.5vh] pb-[1.5vh]">
        <div className="min-w-0">
          <p className="text-[clamp(18px,2vw,34px)] text-zinc-300" style={{ fontWeight: 600 }}>Ponto · {PAINEIS[painel]}</p>
          <p className="text-[clamp(14px,1.3vw,22px)] text-zinc-500 capitalize">{dataLonga}</p>
        </div>
        <div className="text-right">
          <p className="text-[clamp(48px,7vw,120px)] leading-none tabular-nums" style={{ fontWeight: 700 }}>{relogio}</p>
          <p className={`text-[clamp(13px,1.2vw,20px)] ${dados?.dados_de && Date.parse(dados.dados_de) > (agora?.getTime() ?? 0) - 26 * 3600_000 ? 'text-zinc-400' : 'text-amber-400'}`}>
            batidas importadas {idade(dados?.dados_de, agora?.getTime())}
          </p>
        </div>
      </header>

      {/* conteúdo */}
      <main className="flex-1 min-h-0 px-[3vw] pb-[2vh] overflow-hidden">
        {erro && !dados && <p className="text-[28px] text-rose-300">{erro}</p>}
        {!dados && !erro && <p className="text-[28px] text-zinc-400">Carregando…</p>}
        {dados && painel === 0 && (
          <div className="h-full grid grid-cols-2 gap-[2vw] content-center">
            {[
              { r: 'Dentro agora', v: <>{dentro}<span className="text-zinc-500">/{esperados.length}</span></>, c: 'text-emerald-400' },
              { r: 'No almoço', v: almoco, c: 'text-sky-300' },
              { r: 'Já saíram', v: saiu, c: 'text-zinc-200' },
              { r: agoraMin >= LIMITE_CHEGADA ? 'Sem batida até 07:45' : 'Ainda sem batida', v: agoraMin >= LIMITE_CHEGADA ? atrasados.length : semBatida.length, c: (agoraMin >= LIMITE_CHEGADA ? atrasados.length : 0) > 0 ? 'text-amber-400' : 'text-zinc-200' },
            ].map((k) => (
              <div key={k.r} className="rounded-3xl bg-zinc-900 border border-zinc-800 px-[2.5vw] py-[3vh]">
                <p className="text-[clamp(20px,2.4vw,44px)] text-zinc-400">{k.r}</p>
                <p className={`text-[clamp(64px,10vw,180px)] leading-none tabular-nums ${k.c}`} style={{ fontWeight: 750 }}>{k.v}</p>
              </div>
            ))}
          </div>
        )}

        {dados && painel === 1 && (
          <div className="h-full columns-1 lg:columns-2 gap-[2vw]">
            {setores.map((s) => (
              <section key={s} className="break-inside-avoid mb-[1.5vh] rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-3">
                <h2 className="text-[clamp(18px,1.6vw,28px)] mb-1" style={{ fontWeight: 650 }}>{s}</h2>
                <ul className="space-y-1">
                  {doSetor(s).map((p) => (
                    <li key={p.id} className="grid grid-cols-[minmax(0,11vw)_1fr] items-center gap-3">
                      <span className="truncate text-[clamp(14px,1.2vw,22px)] text-zinc-200">{p.nome.split(' ').slice(0, 2).join(' ')}</span>
                      <div className="rounded-md bg-white px-1.5 pt-0.5">
                        <ReguaDia data={hoje} escala={p.escala} pares={p.pares} marcacoes={p.marcacoes} trocaMin={p.troca_min} agoraMin={agoraMin} altura={30} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {dados && painel === 2 && (
          <div className="h-full grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[1.5vw] content-center">
            {setores.map((s) => {
              const ps = doSetor(s)
              const esp = ps.filter((p) => sit.get(p.id) !== 'fora_escala')
              const vieram = esp.filter((p) => p.marcacoes.length > 0).length
              const dentroS = ps.filter((p) => sit.get(p.id) === 'dentro').length
              const completo = esp.length > 0 && vieram === esp.length
              return (
                <div key={s} className={`rounded-3xl border px-[1.5vw] py-[2.5vh] ${completo ? 'bg-emerald-950/60 border-emerald-800' : 'bg-zinc-900 border-zinc-800'}`}>
                  <p className="text-[clamp(18px,1.8vw,32px)] text-zinc-300 truncate" style={{ fontWeight: 600 }}>{s}</p>
                  <p className="text-[clamp(48px,6vw,110px)] leading-none tabular-nums" style={{ fontWeight: 750 }}>
                    {vieram}<span className="text-zinc-500">/{esp.length}</span>
                  </p>
                  <p className="text-[clamp(14px,1.2vw,22px)] text-zinc-400 mt-1">vieram hoje · {dentroS} dentro agora</p>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* rodapé */}
      <footer className="flex items-center justify-between gap-4 px-[3vw] pb-[2vh]">
        <div className="flex gap-2">
          {PAINEIS.map((n, i) => (
            <button key={n} type="button" onClick={() => setPainel(i)} aria-label={`Mostrar ${n}`}
              className={`min-h-[40px] px-3 rounded-full text-[14px] ${i === painel ? 'bg-zinc-200 text-zinc-900' : 'bg-zinc-800 text-zinc-400'}`}>{n}</button>
          ))}
        </div>
        <p className="hidden md:block text-[13px] text-zinc-600">Conta pelas batidas do último arquivo importado do Pontotel.</p>
        <Link href={rotaNova('/ponto')} className="min-h-[40px] inline-flex items-center px-3 text-[13px] text-zinc-500 hover:text-zinc-200 underline">sair da TV</Link>
      </footer>
    </div>
  )
}

export default function PaginaTv() {
  return <Porta />
}
