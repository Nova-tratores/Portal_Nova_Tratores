'use server'

import { revalidatePath } from 'next/cache'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { auditar } from '@/lib/parceiros-app/auditoria'
import { tirarMidia } from '@/lib/parceiros-app/midias'

export async function tirarMidiaAcao(id: string): Promise<{ ok: boolean; erro?: string }> {
  const s = await exigirSessao()
  const ok = await tirarMidia(s, String(id))
  if (ok) await auditar('midia_removida', { usuarioId: s.usuarioId, empresaId: s.empresa.id, alvo: String(id) })
  revalidatePath('/parceiros/midias')
  return ok ? { ok: true } : { ok: false, erro: 'Só dá para tirar mídias da sua empresa.' }
}
