'use client'
// Orçamentos COMPARTILHADO entre Pós-Vendas e Peças (José, 01/12/2026: "uma face lá no PPV e no POS, para
// os dois setores sintonizarem"). A lista é a mesma; muda só a faixa de cima:
//   /pos-vendas/orcamentos → faixa azul do Pós-Vendas (o card mora lá: aprovado, vira OS)
//   /pecas/orcamentos      → faixa laranja de Peças (é o link que a faixa do PPV usa)

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import SemPermissao from '@/components/SemPermissao'
import OrcamentoEditor from '@/components/orcamentos/OrcamentoEditor'
import OrcamentoLista from '@/components/orcamentos/OrcamentoLista'
import PecasNav from '@/components/ppv/PecasNav'
import ServicosNav from '@/components/servicos/ServicosNav'

export default function OrcamentosPage() {
  const { userProfile } = useAuth()
  const { temAcesso, pode, loading } = usePermissoes(userProfile?.id)
  const [view, setView] = useState<'lista' | 'novo' | 'editar'>('lista')
  const [editarId, setEditarId] = useState<number | null>(null)
  // o endereço da BARRA (não o interno): /pecas/orcamentos → faixa de Peças
  const dePecas = (usePathname() ?? '').startsWith('/pecas/')

  const podeCriar = pode('orcamentos', 'criar')
  const podeEditar = pode('orcamentos', 'editar')

  if (loading) return null
  if (!temAcesso('orcamentos')) return <SemPermissao />

  const faixa = dePecas ? <PecasNav /> : <ServicosNav />

  if (view === 'lista') {
    return (
      <>
      {faixa}
      <div className="pecas-skin">
      <OrcamentoLista
        onNovo={() => { if (podeCriar) { setEditarId(null); setView('novo') } }}
        onEditar={(id) => { setEditarId(id); setView('editar') }}
        podeCriar={podeCriar}
        podeEditar={podeEditar}
        podeExcluir={pode('orcamentos', 'excluir')}
        podeStatus={pode('orcamentos', 'status')}
        podeGerar={pode('orcamentos', 'gerar')}
      />
      </div>
      </>
    )
  }

  return (
    <>
    {faixa}
    <div className="pecas-skin">
    <OrcamentoEditor
      userName={userProfile?.nome || ''}
      editarId={view === 'editar' ? editarId : null}
      onVoltar={() => { setEditarId(null); setView('lista') }}
      podeEditar={view === 'novo' ? podeCriar : podeEditar}
    />
    </div>
    </>
  )
}
