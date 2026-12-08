'use server'

import { z } from 'zod'
import { sql } from '@/lib/parceiros-app/db'
import { criarLinkRecuperacao, urlDoSite } from '@/lib/parceiros-app/auth/links'
import { infoPedido } from '@/lib/parceiros-app/auth/sessao'
import { auditar, dentroDoLimite } from '@/lib/parceiros-app/auditoria'
import { emailComBotao, enviarEmail } from '@/lib/parceiros-app/email'

// Rota pública de propósito: quem esqueceu a senha não está logado.
// Responde SEMPRE a mesma coisa, exista ou não o e-mail (não entrega quem é cliente).

export type EstadoEsqueci = { enviado?: boolean; erro?: string }

export async function pedirRecuperacao(_prev: EstadoEsqueci, form: FormData): Promise<EstadoEsqueci> {
  const p = z.string().trim().toLowerCase().email().max(200).safeParse(form.get('email'))
  if (!p.success) return { erro: 'Digite um e-mail válido.' }
  const email = p.data

  const { ip } = await infoPedido()
  const ok =
    (await dentroDoLimite(`esqueci:email:${email}`, 3, 3600)) && (await dentroDoLimite(`esqueci:ip:${ip ?? 'sem-ip'}`, 15, 3600))
  if (!ok) return { enviado: true } // não avisa que travou: mesma resposta de sempre

  const [u] = await sql<{ id: string; empresa_id: string; nome: string | null }>(
    `select u.id, u.empresa_id, u.nome from parceiros.usuarios u join parceiros.empresas e on e.id = u.empresa_id
      where u.email = $1 and u.ativo and e.status = 'ativa' and u.senha_hash is not null`,
    [email],
  )
  if (u) {
    try {
      const token = await criarLinkRecuperacao(u.id)
      const link = `${urlDoSite()}/redefinir?t=${token}`
      const { html, texto } = emailComBotao(
        'Trocar a senha do Portal de Parceiros',
        [
          `Olá${u.nome ? `, ${u.nome.split(' ')[0]}` : ''}. Recebemos um pedido para trocar a sua senha.`,
          'O link vale por 1 hora e só pode ser usado uma vez. Se não foi você, ignore este e-mail: sua senha continua a mesma.',
        ],
        'Criar nova senha',
        link,
      )
      await enviarEmail(email, 'Trocar a senha · Portal de Parceiros Nova Tratores', html, texto)
      await auditar('recuperacao_pedida', { usuarioId: u.id, empresaId: u.empresa_id })
    } catch (e) {
      console.error('[esqueci-senha] falhou ao enviar', e)
    }
  }
  return { enviado: true }
}
