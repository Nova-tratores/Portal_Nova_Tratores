'use client'
// Faixa do Configurações admin (Fase 4 da reorganização, 01/12/2026): Agendamentos (os robôs/crons) e o
// console do Tratorilson viraram ABAS daqui — antes eram links soltos no rodapé do menu.
// Só aparece para admin: as outras telas já são só de admin (SO_ADMIN em lib/permissoes/telas.ts), e quem
// entra no /admin como gestor de acessos só vê a tela de usuários mesmo.
import Link from 'next/link'
import { Users, ShieldCheck, Bot, GraduationCap } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { useRotaInterna } from '@/lib/rotas/useRotaInterna'
import '@/components/abas-modulo.css'

const ABAS = [
  { interno: '/admin', href: '/ajuda/configuracoes', label: 'Usuários e acessos', Icone: Users, exato: true },
  { interno: '/admin/permissoes', href: '/ajuda/configuracoes/permissoes', label: 'Permissões', Icone: ShieldCheck },
  { interno: '/agendamentos', href: '/ajuda/configuracoes/robos', label: 'Robôs (agendamentos)', Icone: Bot },
  { interno: '/tratorilson', href: '/ajuda/configuracoes/tratorilson', label: 'Tratorilson', Icone: GraduationCap },
]

export default function AdminAbas() {
  const pathname = useRotaInterna()
  const { userProfile } = useAuth()
  const { isAdmin, loading } = usePermissoes(userProfile?.id)
  if (loading || !userProfile || !isAdmin) return null
  if (pathname.startsWith('/admin/curriculos')) return null // Currículos é do Administrativo (RH), não daqui
  return (
    <div className="print:hidden aba-faixa aba-faixa--tom"
      style={{ display: 'flex', alignItems: 'flex-end', gap: 4, padding: '12px 16px 0', background: 'linear-gradient(135deg, #94a3b8, #475569)', overflowX: 'auto' }}>
      {ABAS.map(({ interno, href, label, Icone, exato }) => {
        const ativo = exato ? pathname === interno : pathname === interno || pathname.startsWith(interno + '/')
        return (
          <Link key={href} href={href} aria-current={ativo ? 'page' : undefined} className={`aba-guia${ativo ? ' aba-ativa' : ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '11px 18px', fontSize: 14.5, fontWeight: ativo ? 700 : 600,
              color: ativo ? 'var(--portal-text)' : '#111111', background: ativo ? 'var(--tom-modulo)' : 'rgba(255,255,255,0.35)',
              borderRadius: '11px 11px 0 0', textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}>
            <Icone size={16} /> {label}
          </Link>
        )
      })}
    </div>
  )
}
