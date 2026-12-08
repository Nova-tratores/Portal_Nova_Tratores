'use server'

import { redirect } from 'next/navigation'
import { encerrarSessao, lerSessao } from '@/lib/parceiros-app/auth/sessao'
import { auditar } from '@/lib/parceiros-app/auditoria'

// Sair funciona mesmo sem sessão válida (só limpa o cookie), por isso usa lerSessao.
export async function sair(): Promise<void> {
  const s = await lerSessao()
  if (s) await auditar('sair', { usuarioId: s.usuarioId, empresaId: s.empresa.id })
  await encerrarSessao()
  redirect('/parceiros/entrar')
}
