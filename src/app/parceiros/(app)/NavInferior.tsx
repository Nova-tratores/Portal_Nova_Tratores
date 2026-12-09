'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ABAS = [
  { href: '/parceiros/inicio', rotulo: 'Início', icone: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z' },
  { href: '/parceiros/catalogo', rotulo: 'Catálogo', icone: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16M8 7h7M8 11h7' },
  { href: '/parceiros/pecas', rotulo: 'Peças', icone: 'M11 4a7 7 0 105.3 11.6L21 20M11 4a7 7 0 010 14' },
  { href: '/parceiros/carrinho', rotulo: 'Carrinho', icone: 'M3 4h2l2.4 11.2a1 1 0 001 .8h9.2a1 1 0 001-.8L20 8H6M9 20h.01M17 20h.01' },
  { href: '/parceiros/midias', rotulo: 'Mídias', icone: 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4' },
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
