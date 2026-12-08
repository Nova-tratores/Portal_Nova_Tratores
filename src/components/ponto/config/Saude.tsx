'use client'
// Ponto › Configuração › Saúde e importação: números que mostram se o ponto está confiável (batidas sem dono,
// pedidos, pessoas sem CPF/setor/jornada), o envio do AFD e as ferramentas de conserto (ligar órfãs, recalcular).
import { useState } from 'react'
import Link from 'next/link'
import type { TelaConfig } from '@/lib/ponto/tipos'
import { dataBR, dataSP, idade, mesDe, somaDias } from '@/lib/ponto/formato'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import { acaoPonto } from '@/components/ponto/api'
import ImportarAfd from '@/components/ponto/ImportarAfd'
import { Botao, campo } from '@/components/ponto/comum'
import { cartao, Retorno, rotulo, useAcao } from './acao'

function Cartao({ titulo, valor, frase, ruim, link }: { titulo: string; valor: React.ReactNode; frase: string; ruim: boolean; link?: { href: string; texto: string } }) {
  return (
    <div className={`rounded-2xl border px-4 py-3 ${ruim ? 'border-amber-300 bg-amber-50' : 'border-zinc-200 bg-white'}`}>
      <p className="text-[12.5px] text-zinc-600">{titulo}</p>
      <p className={`text-[28px] leading-tight tabular-nums ${ruim ? 'text-amber-900' : 'text-zinc-900'}`} style={{ fontWeight: 650 }}>{valor}</p>
      <p className="text-[12.5px] text-zinc-600 mt-0.5">{frase}</p>
      {link && <Link href={rotaNova(link.href)} className="text-[12.5px] underline text-zinc-800 mt-1 inline-block">{link.texto}</Link>}
    </div>
  )
}

/** Divide [de, ate] em pedaços de até 7 dias. */
function pedacos(de: string, ate: string): [string, string][] {
  const r: [string, string][] = []
  for (let d = de; d <= ate; d = somaDias(d, 7)) {
    const f = somaDias(d, 6)
    r.push([d, f < ate ? f : ate])
  }
  return r
}

export default function Saude({ cfg }: { cfg: TelaConfig }) {
  const s = cfg.saude
  const { rodar, ocupado, erroDe, okDe, depoisDeAcao } = useAcao()
  const hoje = dataSP()
  const [de, setDe] = useState(mesDe(hoje).ini)
  const [ate, setAte] = useState(hoje)
  const [prog, setProg] = useState<{ i: number; n: number; dias: number } | null>(null)
  const [erroRec, setErroRec] = useState('')
  const [fimRec, setFimRec] = useState('')
  const [ligadas, setLigadas] = useState<number | null>(null)

  async function recalcular() {
    setErroRec(''); setFimRec('')
    if (!de || !ate || ate < de) { setErroRec('Escolha o início e o fim (o fim depois do início).'); return }
    const lista = pedacos(de, ate)
    let dias = 0
    for (let i = 0; i < lista.length; i++) {
      setProg({ i: i + 1, n: lista.length, dias })
      try {
        const r = await acaoPonto<{ dias: number }>({ acao: 'recalcular', de: lista[i][0], ate: lista[i][1] })
        dias += r?.dias || 0
      } catch (e) {
        setErroRec(`Parou no pedaço ${i + 1} de ${lista.length} (${dataBR(lista[i][0])} a ${dataBR(lista[i][1])}): ${(e as Error).message}`)
        setProg(null)
        if (i > 0) depoisDeAcao()
        return
      }
    }
    setProg(null)
    setFimRec(`Pronto: ${dias} dias recalculados em ${lista.length} pedaço(s).`)
    depoisDeAcao()
  }

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-[15px] mb-3" style={{ fontWeight: 600 }}>Como está o ponto</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Cartao titulo="Batidas sem dono" valor={s.orfas} ruim={s.orfas > 0}
            frase={s.orfas > 0 ? 'O CPF do relógio não está no cadastro do RH. Corrija o CPF no app do RH e depois clique em “Ligar batidas sem dono”.' : 'Todas as batidas têm dono.'} />
          <Cartao titulo="Dias com batida sem dono" valor={s.dias_orfas} ruim={s.dias_orfas > 0}
            frase={s.dias_orfas > 0 ? 'Pendências do RH: somem sozinhas quando as batidas forem ligadas.' : 'Nenhum dia afetado.'}
            link={s.dias_orfas > 0 ? { href: '/ponto/pendencias', texto: 'Ver nas Pendências' } : undefined} />
          <Cartao titulo="Pedidos de ajuste aguardando" valor={s.pedidos_aguardando} ruim={s.pedidos_aguardando > 0}
            frase={s.pedidos_aguardando > 0 ? 'Faça o ajuste no Pontotel. A próxima importação confirma o pedido.' : 'Nenhum pedido esperando.'}
            link={s.pedidos_aguardando > 0 ? { href: '/ponto/pendencias', texto: 'Abrir pedidos' } : undefined} />
          <Cartao titulo="Pendências abertas (todas)" valor={s.excecoes_abertas} ruim={s.excecoes_abertas > 0}
            frase="Líderes e RH resolvem em Pendências. Antes de fechar o mês, o ideal é zero."
            link={{ href: '/ponto/pendencias', texto: 'Ir para Pendências' }} />
          <Cartao titulo="Dias calculados" valor={s.dias_calculados.toLocaleString('pt-BR')} ruim={s.dias_sujos > 0}
            frase={`Último cálculo ${idade(s.ultimo_calculo)}.${s.dias_sujos > 0 ? ` ${s.dias_sujos} dia(s) esperando recálculo: use “Recalcular período” abaixo.` : ''}`} />
          <Cartao titulo="Pessoas sem CPF" valor={s.sem_cpf} ruim={s.sem_cpf > 0}
            frase={s.sem_cpf > 0 ? 'Sem CPF as batidas não chegam até a pessoa. Preencha no app do RH; o robô das 05:50 copia.' : 'Todos com CPF.'} />
          <Cartao titulo="Pessoas sem setor" valor={s.sem_setor} ruim={s.sem_setor > 0}
            frase={s.sem_setor > 0 ? 'Sem setor nenhum líder vê a pessoa. Preencha no app do RH; o robô das 05:50 copia.' : 'Todos com setor.'} />
          <Cartao titulo="Pessoas sem jornada" valor={s.sem_jornada} ruim={s.sem_jornada > 0}
            frase={s.sem_jornada > 0 ? 'Sem jornada não dá para calcular saldo. Escolha a jornada na aba Pessoas.' : 'Todos com jornada.'} />
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={cartao}>
          <h2 className="text-[15px] mb-1" style={{ fontWeight: 600 }}>Ligar batidas sem dono</h2>
          <p className="text-[13.5px] text-zinc-600 mb-3">Depois de corrigir o CPF no RH, isto procura de novo o dono de cada batida e recalcula os dias. O robô das 05:50 também faz sozinho.</p>
          <Botao tipo="principal" carregando={ocupado === 'orfas'}
            onClick={async () => { const r = await rodar<{ ligadas: number }>('orfas', { acao: 'ligar_orfas' }); if (r) setLigadas(Number(r.ligadas) || 0) }}>
            Ligar batidas sem dono
          </Botao>
          <Retorno erro={erroDe('orfas')} ok={okDe('orfas') ? `Feito: ${ligadas ?? 0} batida(s) ligada(s). Os números acima já foram atualizados.` : ''} />
        </div>

        <div className={cartao}>
          <h2 className="text-[15px] mb-1" style={{ fontWeight: 600 }}>Recalcular período</h2>
          <p className="text-[13.5px] text-zinc-600 mb-3">Use depois de mudar regra, jornada ou feriado no passado. Vai de 7 em 7 dias.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label><span className={rotulo}>De</span><input type="date" className={campo} value={de} onChange={(e) => setDe(e.target.value)} /></label>
            <label><span className={rotulo}>Até</span><input type="date" className={campo} value={ate} max={hoje} onChange={(e) => setAte(e.target.value)} /></label>
            <Botao tipo="principal" carregando={!!prog} onClick={recalcular}>
              {prog ? `Pedaço ${prog.i} de ${prog.n}…` : 'Recalcular'}
            </Botao>
          </div>
          {prog && <p className="text-[13px] text-zinc-600 mt-2 tabular-nums">Recalculando pedaço {prog.i} de {prog.n} · {prog.dias} dias até agora. Não feche a página.</p>}
          <Retorno erro={erroRec} ok={fimRec} />
        </div>
      </section>

      <ImportarAfd aoImportar={depoisDeAcao} />
    </div>
  )
}
