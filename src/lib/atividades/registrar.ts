// Registro de uma ação no audit_log (aba Atividades) a partir de uma rota.
// Melhor esforço: nunca lança e nunca derruba a ação da pessoa.
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { registrarAuditLog } from '@/lib/server/audit-notify'

const nomes = new Map<string, { nome: string; em: number }>()

/** Nome da pessoa (financeiro_usu), com cache de 10 min no processo. */
export async function nomeDaPessoa(userId: string | null | undefined, reserva?: string | null): Promise<string> {
  if (!userId) return 'Sistema'
  const c = nomes.get(userId)
  if (c && Date.now() - c.em < 600_000) return c.nome
  try {
    const { data } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', userId).maybeSingle()
    const nome = (data?.nome as string) || reserva || userId
    nomes.set(userId, { nome, em: Date.now() })
    return nome
  } catch {
    return reserva || userId
  }
}

export interface Atividade {
  userId: string | null | undefined
  /** Nome já conhecido (evita a consulta). */
  userNome?: string | null
  email?: string | null
  sistema: string
  acao: string
  entidade?: string
  entidadeId?: string | number | null
  entidadeLabel?: string | null
  detalhes?: Record<string, unknown>
}

export async function registrarAtividade(a: Atividade): Promise<void> {
  try {
    const userName = a.userNome || (await nomeDaPessoa(a.userId, a.email))
    await registrarAuditLog({
      userId: a.userId || undefined,
      userName,
      sistema: a.sistema,
      acao: a.acao,
      entidade: a.entidade,
      entidadeId: a.entidadeId != null ? String(a.entidadeId) : undefined,
      entidadeLabel: a.entidadeLabel || undefined,
      detalhes: a.detalhes,
    })
  } catch (e) {
    console.error('[atividades] não registrou:', e)
  }
}

/** Só os campos curtos e simples de um payload (sem textos livres, que podem ser privados). */
export function detalhesCurtos(payload: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const fora = new Set(['texto', 'corpo', 'mensagem', 'comentario', 'descricao', 'resposta', 'notas', 'parecer', 'changelog', 'motivo_texto'])
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(payload || {})) {
    if (fora.has(k)) continue
    if (v == null || typeof v === 'object') continue
    const s = String(v)
    if (s.length > 120) continue
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) continue // id cru não diz nada na tela
    out[k] = v
  }
  return out
}
