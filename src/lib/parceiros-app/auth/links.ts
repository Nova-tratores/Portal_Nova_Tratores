import 'server-only'
import { sql } from '@/lib/parceiros-app/db'
import { hashToken, novoToken } from './token'

// Links de uso único (convite e "esqueci a senha").
// O link leva o token; no banco só fica o hash.

export type TipoLink = 'convite' | 'recuperacao'

export type DonoDoLink = { usuarioId: string; email: string; nome: string | null; empresaId: string; empresaNome: string }

/** Confere o link sem gastá-lo (para mostrar a tela). null = inválido, usado ou vencido. */
export async function conferirLink(token: string | undefined, tipo: TipoLink): Promise<DonoDoLink | null> {
  if (!token || token.length < 20 || token.length > 100) return null
  const [l] = await sql<{ usuario_id: string; email: string; nome: string | null; empresa_id: string; empresa_nome: string }>(
    `select u.id as usuario_id, u.email, u.nome, e.id as empresa_id, coalesce(e.nome_fantasia, e.razao_social) as empresa_nome
       from parceiros.tokens t
       join parceiros.usuarios u on u.id = t.usuario_id
       join parceiros.empresas e on e.id = u.empresa_id
      where t.token_hash = $1 and t.tipo = $2 and t.usado_em is null and t.expira_em > now()
        and u.ativo and e.status = 'ativa'`,
    [hashToken(token), tipo],
  )
  return l
    ? { usuarioId: l.usuario_id, email: l.email, nome: l.nome, empresaId: l.empresa_id, empresaNome: l.empresa_nome }
    : null
}

/**
 * Gasta o link: marca como usado numa única operação no banco.
 * Se dois cliques chegarem juntos, só um consegue (o outro recebe null).
 */
export async function gastarLink(token: string, tipo: TipoLink): Promise<DonoDoLink | null> {
  const dono = await conferirLink(token, tipo)
  if (!dono) return null
  const r = await sql<{ usuario_id: string }>(
    `update parceiros.tokens set usado_em = now()
      where token_hash = $1 and tipo = $2 and usado_em is null and expira_em > now()
      returning usuario_id`,
    [hashToken(token), tipo],
  )
  return r.length ? dono : null
}

/** Cria link de recuperação (1 hora) e invalida os anteriores ainda não usados. */
export async function criarLinkRecuperacao(usuarioId: string): Promise<string> {
  await sql(
    `update parceiros.tokens set usado_em = now()
      where usuario_id = $1 and tipo = 'recuperacao' and usado_em is null`,
    [usuarioId],
  )
  const token = novoToken()
  await sql(
    `insert into parceiros.tokens (token_hash, usuario_id, tipo, expira_em)
     values ($1, $2, 'recuperacao', now() + interval '1 hour')`,
    [hashToken(token), usuarioId],
  )
  return token
}

/** Endereço da área do parceiro DENTRO do portal (ex.: https://portal.novatratores.com/parceiros). */
export function urlDoSite(): string {
  const portal = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
  return (process.env.PARCEIROS_SITE_URL || `${portal}/parceiros`).replace(/\/$/, '')
}
