// Ações dos POPs na aba Atividades (audit_log, sistema 'pops').
// O histórico do documento continua nas tabelas pops_*; aqui é o "quem fez o quê".
import { registrarAtividade } from '@/lib/atividades/registrar'

type PopRef = { id: string; codigo?: string | null; titulo?: string | null } | null | undefined

export function auditarPop(
  auth: { userId: string; email?: string | null },
  acao: string,
  pop: PopRef,
  detalhes?: Record<string, unknown>,
  entidade = 'pop',
): Promise<void> {
  return registrarAtividade({
    userId: auth.userId,
    email: auth.email,
    sistema: 'pops',
    acao,
    entidade,
    entidadeId: pop?.id ?? null,
    entidadeLabel: pop ? [pop.codigo, pop.titulo].filter(Boolean).join(' · ') : null,
    detalhes,
  })
}

