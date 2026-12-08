'use server'

import { redirect } from 'next/navigation'
import { sql } from '@/lib/parceiros-app/db'
import { gerarHashSenha } from '@/lib/parceiros-app/auth/senha'
import { conferirLink, gastarLink } from '@/lib/parceiros-app/auth/links'
import { criarSessao } from '@/lib/parceiros-app/auth/sessao'
import { problemaNaSenha } from '@/lib/parceiros-app/auth/validar-senha'
import { auditar } from '@/lib/parceiros-app/auditoria'
import type { EstadoSenha } from '../FormNovaSenha'

// Rota pública de propósito: quem chega aqui ainda não tem senha.
// A segurança é o link de uso único (token), conferido de novo aqui no servidor.
export async function aceitarConvite(_prev: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  const token = String(form.get('t') ?? '')
  const dono = await conferirLink(token, 'convite')
  if (!dono) return { erro: 'Este convite não vale mais. Peça um novo à Nova Tratores.' }

  const problema = problemaNaSenha(form.get('senha'), form.get('confirmar'), dono.email)
  if (problema) return { erro: problema }
  if (form.get('termos') !== 'on') return { erro: 'Para continuar, aceite os termos de uso.' }

  const hash = await gerarHashSenha(String(form.get('senha')))
  if (!(await gastarLink(token, 'convite'))) return { erro: 'Este convite acabou de ser usado. Tente entrar.' }

  await sql(`update parceiros.usuarios set senha_hash = $1, aceite_termos_em = now() where id = $2`, [hash, dono.usuarioId])
  await sql(`delete from parceiros.sessoes where usuario_id = $1`, [dono.usuarioId])
  await criarSessao(dono.usuarioId)
  await auditar('convite_aceito', { usuarioId: dono.usuarioId, empresaId: dono.empresaId })
  redirect('/parceiros/inicio')
}
