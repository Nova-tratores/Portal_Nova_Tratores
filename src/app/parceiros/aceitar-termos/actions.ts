'use server'

import { redirect } from 'next/navigation'
import { sql } from '@/lib/parceiros-app/db'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { auditar } from '@/lib/parceiros-app/auditoria'

export async function aceitarTermos(form: FormData): Promise<void> {
  const s = await exigirSessao()
  if (form.get('termos') !== 'on') redirect('/parceiros/aceitar-termos')
  await sql(`update parceiros.usuarios set aceite_termos_em = now() where id = $1 and aceite_termos_em is null`, [s.usuarioId])
  await auditar('termos_aceitos', { usuarioId: s.usuarioId, empresaId: s.empresa.id })
  redirect('/parceiros/inicio')
}
