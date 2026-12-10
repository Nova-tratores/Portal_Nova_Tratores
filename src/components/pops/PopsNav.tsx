'use client'
// POPs — faixa do módulo (guias). 01/12/2026 (José): de 8 para 5 guias, sem ícones.
//   Mapa (processos + POPs + Novo POP com os modelos) · Minha fila (fazer + aprovar + ler) · Fora do POP ·
//   Roteiros na OS · Painel (com Áreas e papéis e Modelos dentro).
// O número na "Minha fila" = revisões comigo + POPs para ler.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { chamar, COR_POPS } from './comum'

export default function PopsNav() {
  const path = usePathname() || ''
  const [pendentes, setPendentes] = useState(0)
  const [admin, setAdmin] = useState(false)
  const [cuida, setCuida] = useState(false)   // tem o módulo ou papel numa área → vê Painel e Fora do POP

  useEffect(() => {
    let vivo = true
    const carregar = () => Promise.all([
      chamar<{ revisoes: unknown[]; admin: boolean }>('/api/pops/revisoes'),
      chamar<{ pendentes: unknown[] }>('/api/pops/ciencia').catch(() => ({ pendentes: [] })),
    ]).then(([r, c]) => { if (vivo) { setPendentes(r.revisoes.length + c.pendentes.length); setAdmin(r.admin) } }).catch(() => {})
    chamar<{ eu: { admin: boolean; papeis: unknown[] } }>('/api/pops/areas')
      .then((r) => { if (vivo) setCuida(r.eu.admin || r.eu.papeis.length > 0) }).catch(() => {})
    carregar()
    window.addEventListener('pops-mudou', carregar)
    return () => { vivo = false; window.removeEventListener('pops-mudou', carregar) }
  }, [])

  const noMapa = path === '/pops' || path.startsWith('/pops/processos') || path.startsWith('/pops/modelos') || /^\/pops\/[0-9a-f-]{36}/.test(path)
  const guias: { href: string; label: string; ativa: boolean; n?: number }[] = [
    { href: '/pops', label: 'Mapa', ativa: noMapa },
    { href: '/pops/minhas', label: 'Minha fila', ativa: path.startsWith('/pops/minhas') || path.startsWith('/pops/aprovar'), n: pendentes },
    ...(cuida || admin ? [{ href: '/pops/fora', label: 'Fora do POP', ativa: path.startsWith('/pops/fora') }] : []),
    ...(cuida || admin ? [{ href: '/pops/demandas', label: 'Demandas', ativa: path.startsWith('/pops/demandas') }] : []),
    { href: '/pops/roteiros', label: 'Roteiros na OS', ativa: path.startsWith('/pops/roteiros') },
    ...(cuida || admin ? [{ href: '/pops/painel', label: 'Painel', ativa: path.startsWith('/pops/painel') || path.startsWith('/pops/areas') }] : []),
  ]

  // Na execução (celular) a tela é toda do passo a passo.
  if (path.startsWith('/pops/executar')) return null

  return (
    <div style={{ background: `linear-gradient(135deg, #14b8a6, ${COR_POPS})`, padding: '10px 16px 0' }}>
      <div style={{ padding: '0 clamp(0px, 1vw, 12px)', display: 'flex', alignItems: 'flex-end', gap: 4, overflowX: 'auto' }}>
        {guias.map((g) => (
          <Link key={g.href} href={g.href}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: '10px 10px 0 0',
              fontSize: 14, fontWeight: 500, textDecoration: 'none', whiteSpace: 'nowrap',
              background: g.ativa ? 'var(--portal-bg,#f6f7f9)' : 'rgba(255,255,255,.18)',
              color: g.ativa ? 'var(--portal-text,#111)' : '#111111', transition: 'background .15s',
            }}>
            {g.label}
            {g.n ? <span style={{ background: '#dc2626', color: '#fefefe', borderRadius: 999, fontSize: 11, padding: '1px 7px' }}>{g.n}</span> : null}
          </Link>
        ))}
      </div>
    </div>
  )
}
