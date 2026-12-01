'use client'
import { useRotaInterna } from '@/lib/rotas/useRotaInterna'
import Link from 'next/link'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import EstResponsiveStyles from '@/components/estoque/ResponsiveStyles'
import { LayoutDashboard, ShoppingBag, MapPin, AlertTriangle, Percent, Send } from 'lucide-react'

const tabs = [
  { href: '/visual-estoque', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/visual-estoque/showroom', label: 'Showroom', icon: ShoppingBag },
  { href: '/visual-estoque/patio', label: 'Pátio', icon: MapPin },
  // A aba Frota foi absorvida pelo módulo Frota (/frota)
  { href: '/remessas', label: 'Remessas', icon: Send },
  // Notas de Entrada (29/10/2026): aposentada — o arquivo /financeiro/notas?tipo=entrada cobre (o endereço antigo redireciona)
  { href: '/visual-estoque/margens', label: 'Margens', icon: Percent },
  { href: '/visual-estoque/alertas', label: 'Alertas', icon: AlertTriangle },
]

export default function VisualEstoqueLayout({ children }: { children: React.ReactNode }) {
  const pathname = useRotaInterna()
  const { userProfile } = useAuth()
  const { pode, temAcesso } = usePermissoes(userProfile?.id)

  // Esconde da sub-nav as telas que o usuário não pode ver. A Home
  // (/visual-estoque) é sempre visível; as sub-telas seguem pode('consulta-estoque', slug).
  const podeVerTela = (href: string) => {
    if (href === '/visual-estoque') return true
    if (href === '/remessas') return temAcesso('remessas') || pode('consulta-estoque', 'remessas')
    return pode('consulta-estoque', href.slice('/visual-estoque/'.length))
  }

  return (
    <div style={{ minHeight: 'calc(100vh - 84px)' }}>
      <EstResponsiveStyles />
      <div className="vest-tabs" style={{
        display: 'flex', gap: 6, padding: '16px 32px 0',
        borderBottom: '1px solid var(--portal-border, #e5e5e5)',
        background: 'var(--portal-bg, #fafafa)',
      }}>
        {tabs.filter(t => podeVerTela(t.href)).map(t => {
          const active = pathname === t.href
          return (
            <Link key={t.href} href={t.href} style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '10px 20px', fontSize: 13, fontWeight: active ? 700 : 500,
              color: active ? '#dc2626' : 'var(--portal-text-secondary, #737373)',
              borderBottom: active ? '3px solid #dc2626' : '3px solid transparent',
              textDecoration: 'none', transition: '0.15s',
              marginBottom: -1,
            }}>
              <t.icon size={16} /> {t.label}
            </Link>
          )
        })}
      </div>
      {children}
    </div>
  )
}
