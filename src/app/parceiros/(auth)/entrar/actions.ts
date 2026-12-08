'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { sql } from '@/lib/parceiros-app/db'
import { conferirSenha } from '@/lib/parceiros-app/auth/senha'
import { criarSessao, infoPedido } from '@/lib/parceiros-app/auth/sessao'
import { auditar, dentroDoLimite } from '@/lib/parceiros-app/auditoria'

// Rota pública de propósito: é aqui que se faz o login (não exige sessão).

export type EstadoEntrar = { erro?: string }

const Form = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  senha: z.string().min(1).max(200),
})

const ERRO_GENERICO = 'E-mail ou senha incorretos.'

export async function entrar(_prev: EstadoEntrar, form: FormData): Promise<EstadoEntrar> {
  const dados = Form.safeParse({ email: form.get('email'), senha: form.get('senha') })
  if (!dados.success) return { erro: ERRO_GENERICO }
  const { email, senha } = dados.data

  // Trava contra adivinhar senha: 10 tentativas por e-mail e 30 por IP a cada 15 min
  const { ip } = await infoPedido()
  const okEmail = await dentroDoLimite(`entrar:email:${email}`, 10, 900)
  const okIp = await dentroDoLimite(`entrar:ip:${ip ?? 'sem-ip'}`, 30, 900)
  if (!okEmail || !okIp) {
    await auditar('entrar_bloqueado', { meta: { email } })
    return { erro: 'Muitas tentativas. Espere 15 minutos e tente de novo.' }
  }

  const [u] = await sql<{ id: string; empresa_id: string; senha_hash: string | null; ativo: boolean; empresa_ativa: boolean }>(
    `select u.id, u.empresa_id, u.senha_hash, u.ativo, (e.status = 'ativa') as empresa_ativa
       from parceiros.usuarios u join parceiros.empresas e on e.id = u.empresa_id
      where u.email = $1`,
    [email],
  )

  // confere a senha SEMPRE (mesmo sem usuário) para o tempo de resposta não entregar quem existe
  const senhaOk = await conferirSenha(senha, u?.senha_hash ?? null)
  if (!u || !senhaOk) {
    await auditar('entrar_falhou', { usuarioId: u?.id, empresaId: u?.empresa_id, meta: { email } })
    return { erro: ERRO_GENERICO }
  }
  if (!u.ativo || !u.empresa_ativa) {
    await auditar('entrar_suspenso', { usuarioId: u.id, empresaId: u.empresa_id })
    return { erro: 'Acesso suspenso. Fale com a Nova Tratores.' }
  }

  await criarSessao(u.id)
  await sql(`update parceiros.usuarios set ultimo_acesso = now() where id = $1`, [u.id])
  await auditar('entrar', { usuarioId: u.id, empresaId: u.empresa_id })
  redirect('/parceiros/inicio')
}
