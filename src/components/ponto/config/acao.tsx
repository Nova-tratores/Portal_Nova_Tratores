'use client'
// Ponto › Configuração: executa uma ação do RH com "carregando" por botão, erro do servidor visível
// e recarga das telas (depoisDeAcao) quando dá certo. Usado por todas as abas da Configuração.
import { useState } from 'react'
import { acaoPonto } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'

export function useAcao() {
  const { depoisDeAcao } = usePonto()
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<{ chave: string; msg: string } | null>(null)
  const [ok, setOk] = useState<{ chave: string; msg: string } | null>(null)

  /** Roda a ação; devolve o resultado ou null se deu erro (o erro fica guardado na `chave`). */
  async function rodar<T = unknown>(chave: string, corpo: Record<string, unknown>, msgOk = 'Salvo.', recarregar = true): Promise<T | null> {
    setOcupado(chave); setErro(null); setOk(null)
    try {
      const r = await acaoPonto<T>(corpo)
      setOk({ chave, msg: msgOk })
      if (recarregar) depoisDeAcao()
      return (r ?? {}) as T   // sucesso nunca devolve null (null = deu erro)
    } catch (e) {
      setErro({ chave, msg: (e as Error).message || 'Não deu certo.' })
      return null
    } finally {
      setOcupado(null)
    }
  }

  const erroDe = (chave: string) => (erro?.chave === chave ? erro.msg : '')
  const okDe = (chave: string) => (ok?.chave === chave ? ok.msg : '')
  return { rodar, ocupado, erroDe, okDe, setErro, depoisDeAcao }
}

/** Linha de retorno de uma ação: erro em vermelho ou "Salvo." em verde. */
export function Retorno({ erro, ok }: { erro?: string; ok?: string }) {
  if (erro) return <p role="alert" className="text-[13px] text-rose-700 mt-1.5">{erro}</p>
  if (ok) return <p className="text-[13px] text-emerald-700 mt-1.5">{ok}</p>
  return null
}

export const rotulo = 'block text-[12.5px] text-zinc-600 mb-1'
export const cartao = 'rounded-2xl border border-zinc-200 bg-white p-4 md:p-5'
