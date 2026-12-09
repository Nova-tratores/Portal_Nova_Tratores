'use client'
// Caixa › Compensar devoluções (08/12/2026): título de nota de devolução compensado com a venda/compra original pela
// conta corrente "Compensação", sem desconto. Permissão: financeiro:devolucoes (explícita, como as outras abas).
import TelaContas from '@/components/financeiro/contas/TelaContas'
import CompensarDevolucoes from '@/components/financeiro/devolucoes/CompensarDevolucoes'

export default function CaixaDevolucoesPage() {
  return <TelaContas><CompensarDevolucoes /></TelaContas>
}
