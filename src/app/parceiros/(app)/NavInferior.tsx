'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ABAS = [
  { href: '/parceiros/inicio', rotulo: 'Início', icone: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z' },
  { href: '/parceiros/pecas', rotulo: 'Peças', icone: 'M11 4a7 7 0 105.3 11.6L21 20M11 4a7 7 0 010 14' },
  { href: '/parceiros/kits', rotulo: 'Kits', icone: 'M4 7h16v13H4zM9 7V4h6v3M4 12h16' },
  { href: '/parceiros/midias', rotulo: 'Mídias', icone: 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4' },
  { href: '/parceiros/pedidos', rotulo: 'Pedidos', icone: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
]

export function NavInferior() {
  const caminho = usePathname()
  return (
    <nav className="nav-inferior" aria-label="Navegação principal">
      {ABAS.map((a) => {
        const ativa = caminho === a.href || caminho.startsWith(a.href + '/')
        return (
          <Link key={a.href} href={a.href} className={ativa ? 'aba ativa' : 'aba'} aria-current={ativa ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
              <path d={a.icone} />
            </svg>
            <span>{a.rotulo}</span>
          </Link>
        )
      })}
    </nav>
  )
}
