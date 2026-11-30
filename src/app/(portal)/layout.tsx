import PortalLayout from '@/components/PortalLayout'
import BugReporterChat from '@/components/BugReporterChat'
import ReporterAcoes from '@/components/ReporterAcoes'
import AutoAtualiza from '@/components/AutoAtualiza'
import ProtecaoAlteracoes from '@/components/rascunho/ProtecaoAlteracoes'
import LinksComLogin from '@/components/auth/LinksComLogin'
import AvisoPedirAutorizacao from '@/components/requisicoes/AvisoPedirAutorizacao'
import Script from 'next/script'

export default function PortalGroupLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <PortalLayout>{children}</PortalLayout>
      {/* recarrega sozinho quando sai deploy novo (fim do Ctrl+Shift+R) */}
      <AutoAtualiza />
      {/* "O que mudou": novidade publicada pelo responsável, vista uma vez por quem usa o módulo */}
      {/* pergunta antes de sair com formulário não salvo + marca digitação recente */}
      <ProtecaoAlteracoes />
      {/* link pra /api/... em aba nova ou download leva o login (senão dá 401) */}
      <LinksComLogin />
      {/* requisição de R$ 200+ que quem criou ainda não pediu a autorização (30/11/2026) */}
      <AvisoPedirAutorizacao />
      {/* Apontador de Falhas */}
      <Script
        src="/bug-reporter.js"
        strategy="afterInteractive"
        data-system-name="Portal Nova Tratores"
        data-trigger="contextmenu"
        data-supabase-url={process.env.NEXT_PUBLIC_SUPABASE_URL}
        data-supabase-key={process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}
      />
      {/* liga o report ao chat interno do Portal */}
      <BugReporterChat />
      {/* ações extras do clique direito: ocorrência (com print) e ticket */}
      <ReporterAcoes />
    </>
  )
}
