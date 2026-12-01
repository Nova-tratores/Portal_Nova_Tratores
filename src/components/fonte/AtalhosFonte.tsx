'use client'

// Atalho Alt+Shift+(+ / − / 0) em qualquer tela, inclusive dentro da /split (iframe, onde o
// topo some). Mostra um aviso rápido e anuncia ao leitor de tela ("Fonte: Grande").
// O aviso só aparece quando a PESSOA muda (evento EVENTO_FONTE), nunca ao abrir a página.
import { useEffect, useRef, useState } from 'react'
import { EVENTO_FONTE, useFontScale } from '@/hooks/useFontScale'
import { acaoDoAtalho, normalizarNivel, rotuloDoNivel } from '@/lib/fonte/escala'
import s from './fonte.module.css'

export default function AtalhosFonte() {
  const { aumentar, diminuir, padrao } = useFontScale()
  const [aviso, setAviso] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const acao = acaoDoAtalho(e)
      if (!acao) return
      e.preventDefault()
      if (acao === 'aumentar') aumentar()
      else if (acao === 'diminuir') diminuir()
      else padrao()
    }
    const aoMudar = (e: Event) => {
      setAviso(`Fonte: ${rotuloDoNivel(normalizarNivel((e as CustomEvent).detail))}`)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setAviso(null), 1600)
    }
    window.addEventListener('keydown', aoTeclar)
    window.addEventListener(EVENTO_FONTE, aoMudar)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      window.removeEventListener(EVENTO_FONTE, aoMudar)
    }
  }, [aumentar, diminuir, padrao])

  return (
    <>
      <div className={s.soLeitor} aria-live="polite">{aviso ?? ''}</div>
      {aviso && <div className={s.aviso} aria-hidden="true">{aviso}</div>}
    </>
  )
}
