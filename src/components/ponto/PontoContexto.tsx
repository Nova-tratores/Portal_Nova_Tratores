'use client'
// Ponto: o que todas as telas do módulo compartilham — acesso de quem está vendo, carimbo "dados de",
// faixa 43h20 × 42h, contador de pendências e a gaveta do Dia (abre em qualquer tela).
import { createContext, useCallback, useContext, useState } from 'react'
import type { Acesso, Contexto } from '@/lib/ponto/tipos'
import { usePontoTela } from './api'

export interface CtxPonto extends Contexto { acesso: Acesso; pendencias: number }

interface Valor {
  ctx: CtxPonto | null
  erro: string
  carregando: boolean
  /** Muda depois de qualquer ação → as telas recarregam. */
  versao: number
  depoisDeAcao: () => void
  abrirDia: (funcionarioId: string, data: string) => void
  diaAberto: { funcionarioId: string; data: string } | null
  fecharDia: () => void
}

const Ctx = createContext<Valor | null>(null)

export function PontoProvider({ children }: { children: React.ReactNode }) {
  const { dados, erro, carregando, recarregar } = usePontoTela<CtxPonto>('contexto', {}, 120_000)
  const [versao, setVersao] = useState(0)
  const [diaAberto, setDiaAberto] = useState<{ funcionarioId: string; data: string } | null>(null)
  const depoisDeAcao = useCallback(() => { setVersao((v) => v + 1); recarregar() }, [recarregar])
  return (
    <Ctx.Provider value={{
      ctx: dados, erro, carregando, versao, depoisDeAcao, diaAberto,
      abrirDia: (funcionarioId, data) => setDiaAberto({ funcionarioId, data }),
      fecharDia: () => setDiaAberto(null),
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function usePonto(): Valor {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePonto fora do PontoProvider')
  return v
}
