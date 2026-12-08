'use client'
// Ponto: busca de dados e ações no navegador. Tudo passa por /api/ponto/* (o banco é fechado).
import { useCallback, useEffect, useRef, useState } from 'react'
import { authHeaders } from '@/lib/auth/client'

export async function lerPonto<T>(tela: string, params: Record<string, string | null | undefined> = {}): Promise<T> {
  const q = new URLSearchParams({ tela })
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v)
  const r = await fetch(`/api/ponto/dados?${q}`, { headers: await authHeaders(), cache: 'no-store' })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Não carregou.')
  return j as T
}

/** Executa uma ação; devolve o resultado ou lança o erro já em português. */
export async function acaoPonto<T = unknown>(corpo: Record<string, unknown>): Promise<T> {
  const r = await fetch('/api/ponto/acao', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify(corpo),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Não deu certo.')
  return j.resultado as T
}

/**
 * Carrega uma tela e recarrega a cada `intervaloMs` enquanto a aba está visível.
 * `chave` muda → recarrega. Mantém os dados antigos na tela enquanto busca de novo (sem piscar).
 */
export function usePontoTela<T>(tela: string, params: Record<string, string | null | undefined>, intervaloMs = 0) {
  const [dados, setDados] = useState<T | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const chave = JSON.stringify(params)
  const seq = useRef(0)

  const recarregar = useCallback(async () => {
    const n = ++seq.current
    setCarregando(true)
    try {
      const d = await lerPonto<T>(tela, JSON.parse(chave))
      if (n === seq.current) { setDados(d); setErro('') }
    } catch (e) {
      if (n === seq.current) setErro((e as Error).message)
    } finally {
      if (n === seq.current) setCarregando(false)
    }
  }, [tela, chave])

  useEffect(() => { recarregar() }, [recarregar])

  useEffect(() => {
    if (!intervaloMs) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') recarregar() }, intervaloMs)
    const vis = () => { if (document.visibilityState === 'visible') recarregar() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis) }
  }, [intervaloMs, recarregar])

  return { dados, erro, carregando, recarregar }
}
