import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { sql } from '@/lib/parceiros-app/db'
import { CAMINHO_COOKIE, COOKIE_SESSAO, SESSAO_DIAS } from './cookie'
import { hashToken, novoToken } from './token'

export type Papel = 'parceiro_admin' | 'parceiro_comprador'

export type Sessao = {
  usuarioId: string
  nome: string | null
  email: string
  papel: Papel
  aceitouTermos: boolean
  empresa: {
    id: string
    nome: string
    atendente: 'NOVA' | 'CASTRO'
    modulos: string[]
  }
}

type Linha = {
  usuario_id: string
  nome: string | null
  email: string
  papel: Papel
  aceite_termos_em: Date | null
  ultimo_uso: Date
  empresa_id: string
  empresa_nome: string
  empresa_atendente: 'NOVA' | 'CASTRO'
  modulos: string[]
}

/**
 * Lê a sessão do cookie e confere NO BANCO, a cada pedido, se o usuário e a empresa
 * continuam ativos. Por isso desativar alguém vale no próximo clique.
 * Devolve null se não houver sessão válida.
 */
export const lerSessao = cache(async (): Promise<Sessao | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value
  if (!token || token.length > 100) return null

  const [l] = await sql<Linha>(
    `select u.id as usuario_id, u.nome, u.email, u.papel, u.aceite_termos_em, s.ultimo_uso,
            e.id as empresa_id, coalesce(e.nome_fantasia, e.razao_social) as empresa_nome,
            e.empresa_atendente, e.modulos
       from parceiros.sessoes s
       join parceiros.usuarios u on u.id = s.usuario_id
       join parceiros.empresas e on e.id = u.empresa_id
      where s.token_hash = $1
        and s.expira_em > now()
        and u.ativo
        and e.status = 'ativa'`,
    [hashToken(token)],
  )
  if (!l) return null

  // marca uso no máximo a cada 5 min (evita escrever no banco a cada clique)
  if (Date.now() - new Date(l.ultimo_uso).getTime() > 5 * 60_000) {
    await sql(`update parceiros.sessoes set ultimo_uso = now() where token_hash = $1`, [hashToken(token)])
  }

  return {
    usuarioId: l.usuario_id,
    nome: l.nome,
    email: l.email,
    papel: l.papel,
    aceitouTermos: l.aceite_termos_em !== null,
    empresa: { id: l.empresa_id, nome: l.empresa_nome, atendente: l.empresa_atendente, modulos: l.modulos },
  }
})

/** Use em TODA página protegida, server action e route handler. Sem sessão → tela de entrar. */
export async function exigirSessao(): Promise<Sessao> {
  const s = await lerSessao()
  if (!s) redirect('/parceiros/entrar')
  return s
}

export async function infoPedido(): Promise<{ ip: string | null; userAgent: string | null }> {
  const h = await headers()
  // No Railway o IP real vem no primeiro item do x-forwarded-for
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || null
  return { ip: ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null, userAgent: h.get('user-agent')?.slice(0, 300) ?? null }
}

export async function criarSessao(usuarioId: string): Promise<void> {
  const token = novoToken()
  const { ip, userAgent } = await infoPedido()
  await sql(
    `insert into parceiros.sessoes (token_hash, usuario_id, expira_em, ip, user_agent)
     values ($1, $2, now() + make_interval(days => $3), $4, $5)`,
    [hashToken(token), usuarioId, SESSAO_DIAS, ip, userAgent],
  )
  ;(await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true, // JavaScript da página não lê
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: CAMINHO_COOKIE, // só vale em /parceiros
    maxAge: SESSAO_DIAS * 24 * 3600,
  })
}

export async function encerrarSessao(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(COOKIE_SESSAO)?.value
  if (token) await sql(`delete from parceiros.sessoes where token_hash = $1`, [hashToken(token)])
  jar.delete({ name: COOKIE_SESSAO, path: CAMINHO_COOKIE })
}
