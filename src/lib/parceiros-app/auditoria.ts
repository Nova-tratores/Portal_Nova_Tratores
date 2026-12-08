import 'server-only'
import { sql } from '@/lib/parceiros-app/db'
import { infoPedido } from '@/lib/parceiros-app/auth/sessao'

export async function auditar(
  acao: string,
  dados: { usuarioId?: string | null; empresaId?: string | null; alvo?: string; meta?: Record<string, unknown> } = {},
): Promise<void> {
  try {
    const { ip, userAgent } = await infoPedido()
    await sql(
      `insert into parceiros.auditoria (usuario_id, empresa_id, acao, alvo, meta, ip, user_agent)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [dados.usuarioId ?? null, dados.empresaId ?? null, acao, dados.alvo ?? null, dados.meta ?? null, ip, userAgent],
    )
  } catch (e) {
    // auditoria nunca derruba a ação principal
    console.error('[auditoria] falhou', acao, e)
  }
}

/** true = pode seguir; false = passou do limite */
export async function dentroDoLimite(chave: string, max: number, janelaSeg: number): Promise<boolean> {
  const [r] = await sql<{ ok: boolean }>(`select parceiros.limite($1, $2, $3) as ok`, [chave, max, janelaSeg])
  return r.ok
}
