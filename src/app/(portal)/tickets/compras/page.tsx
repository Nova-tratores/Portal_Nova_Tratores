'use client'
// A Solicitação de Compras mudou para uma aba de /propostas (30/11/2026).
// Links antigos (avisos, favoritos, /central/compras) seguem valendo — o ?fab= vai junto.
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function ComprasRedireciona() {
  const router = useRouter()
  useEffect(() => {
    const u = new URLSearchParams(window.location.search)
    u.set('aba', 'compras')
    router.replace(`/propostas?${u}`)
  }, [router])
  return null
}
