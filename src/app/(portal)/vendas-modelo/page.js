'use client'
// Vendas por Modelo — ABA da Gestão de Vendas desde 01/12/2026 (Fase 4 da reorganização). Continua com a
// permissão própria ('vendas-modelo', aceitando também quem tem o DRE) e o seletor NOVA/CASTRO/TODAS da
// variante 'comercial'. Quem tem a Gestão de Vendas vê a faixa de abas dela aqui em cima.
// É a MESMA tela de /dre-financeiro/vendas-modelo (componente compartilhado).
import VendasModelo from '@/components/dre-financeiro/VendasModelo'
import { GvAbasSoLinks } from '../gestao-vendas/GvNav'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'

export default function VendasModeloComercialPage() {
  const { userProfile } = useAuth()
  const { temAcesso, loading } = usePermissoes(userProfile?.id)
  return (
    <>
      {!loading && temAcesso('gestao-vendas') && <GvAbasSoLinks ativo="/vendas-modelo" />}
      <VendasModelo variante="comercial" />
    </>
  )
}
