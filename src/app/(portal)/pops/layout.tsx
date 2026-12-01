'use client'
// POPs — ler procedimento publicado é de todo usuário logado (o menu mostra para todos).
// Quem cria/edita/aprova é decidido por área nas rotas /api/pops/*.
// Visual: estilo New Portal, tela cheia, sem ícones e sem texto cinza (components/pops/visualPops.ts, 01/12/2026).
// A execução no celular mantém os ícones (o ✓ do passo feito é a própria informação).
import { Suspense } from 'react'
import { usePathname } from 'next/navigation'
import PopsNav from '@/components/pops/PopsNav'
import { ESTILO_POPS_VN } from '@/components/pops/visualPops'

export default function PopsLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname() || ''
  const semIcone = !path.startsWith('/pops/executar')
  return (
    <div className={semIcone ? 'pops-vn pops-sem-icone' : 'pops-vn'} style={{ minHeight: 'calc(100vh - 64px)', background: 'var(--portal-bg)' }}>
      <style>{ESTILO_POPS_VN}</style>
      <Suspense fallback={null}><PopsNav /></Suspense>
      {children}
    </div>
  )
}
