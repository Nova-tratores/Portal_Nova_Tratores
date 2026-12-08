'use server'

import { redirect } from 'next/navigation'
import { sql } from '@/lib/parceiros-app/db'
import { gerarHashSenha } from '@/lib/parceiros-app/auth/senha'
import { conferirLink, gastarLink } from '@/lib/parceiros-app/auth/links'
import { criarSessao } from '@/lib/parceiros-app/auth/sessao'
import { problemaNaSenha } from '@/lib/parceiros-app/auth/validar-senha'
import { auditar } from '@/lib/parceiros-app/auditoria'
import type { EstadoSenha } from '../FormNovaSenha'

// Rota pública de propósito: protegida pelo link de uso único do e-mail.
export async function redefinirSenha(_prev: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  const token = String(form.get('t') ?? '')
  const dono = await conferirLink(token, 'recuperacao')
  if (!dono) return { erro: 'Este link não vale mais. Peça outro em "Esqueci a senha".' }

  const problema = problemaNaSenha(form.get('senha'), form.get('confirmar'), dono.email)
  if (problema) return { erro: problema }

  const hash = await gerarHashSenha(String(form.get('senha')))
  if (!(await gastarLink(token, 'recuperacao'))) return { erro: 'Este link acabou de ser usado. Tente entrar.' }

  await sql(`update parceiros.usuarios set senha_hash = $1 where id = $2`, [hash, dono.usuarioId])
  // senha trocada = derruba TODAS as sessões abertas (celular perdido, alguém com a senha velha...)
  await sql(`delete from parceiros.sessoes where usuario_id = $1`, [dono.usuarioId])
  await criarSessao(dono.usuarioId)
  await auditar('senha_redefinida', { usuarioId: dono.usuarioId, empresaId: dono.empresaId })
  redirect('/parceiros/inicio')
}
