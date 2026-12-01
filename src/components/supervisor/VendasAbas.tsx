'use client'
// Faixa do Supervisor Vendas (Fase 4 da reorganização, 01/12/2026): o CRM Vendas (app dos vendedores em
// iframe) virou ABA do Supervisor — os dois mostram os mesmos vendedores, visitas e negócios. Um card só no
// dashboard; cada aba segue a própria permissão (supervisor-vendas / crm-vendas). Só aparece com as duas.
import Link from 'next/link'
import { TrendingUp, LineChart } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { useRotaInterna } from '@/lib/rotas/useRotaInterna'
import '@/components/abas-modulo.css'

const ABAS = [
  { modulo: 'supervisor-vendas', href: '/comercial/supervisor', interno: '/supervisor-vendas', label: 'Supervisor', Icone: TrendingUp },
  { modulo: 'crm-vendas', href: '/comercial/crm-vendas', interno: '/crm-vendas', label: 'CRM Vendas (app completo)', Icone: LineChart },
]

export default function VendasAbas() {
  const pathname = useRotaInterna()
  const { userProfile } = useAuth()
  const { temAcesso, loading } = usePermissoes(userProfile?.id)
  if (loading || !userProfile) return null
  const visiveis = ABAS.filter((a) => temAcesso(a.modulo))
  if (visiveis.length <= 1) return null
  return (
    <div className="print:hidden aba-faixa aba-faixa--tom"
      style={{ display: 'flex', alignItems: 'flex-end', gap: 4, padding: '12px 16px 0', background: 'linear-gradient(135deg, #ef4444, #991b1b)', overflowX: 'auto' }}>
      {visiveis.map(({ href, interno, label, Icone }) => {
        const ativo = pathname === interno || pathname.startsWith(interno + '/')
        return (
          <Link key={href} href={href} aria-current={ativo ? 'page' : undefined} className={`aba-guia${ativo ? ' aba-ativa' : ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '11px 18px', fontSize: 14.5, fontWeight: ativo ? 700 : 600,
              color: ativo ? 'var(--portal-text)' : '#111111', background: ativo ? 'var(--tom-modulo)' : 'rgba(255,255,255,0.30)',
              borderRadius: '11px 11px 0 0', textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}>
            <Icone size={16} /> {label}
          </Link>
        )
      })}
    </div>
  )
}
