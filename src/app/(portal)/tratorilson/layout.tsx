// Faixa de abas do Configurações admin (Usuários · Permissões · Robôs · Tratorilson) — Fase 4, 01/12/2026.
import AdminAbas from '@/components/admin/AdminAbas'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminAbas />
      {children}
    </>
  )
}
