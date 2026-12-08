'use server'

// 08/12/2026 (José): por enquanto o parceiro só CONSULTA peças e MONTA o carrinho para exportar.
// Envio de solicitação/fila do atendente ficaram de fora (as tabelas existem no banco, sem uso).
import { revalidatePath } from 'next/cache'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { dentroDoLimite } from '@/lib/parceiros-app/auditoria'
import {
  ErroPecas, adicionarCodigo, adicionarTextoLivre, buscarPecas, confirmarLista, lerLista,
  limparCarrinho, mudarQuantidade, removerItem, type LinhaLida, type Peca,
} from '@/lib/parceiros-app/pecas'

// Toda ação confere a sessão de novo (o layout não protege chamadas diretas).
type Resp<T = undefined> = { ok: true; dados?: T } | { ok: false; erro: string }

async function tentar<T>(fn: () => Promise<T>): Promise<Resp<T>> {
  try {
    return { ok: true, dados: await fn() }
  } catch (e) {
    if (e instanceof ErroPecas) return { ok: false, erro: e.message }
    console.error('[parceiros] ação falhou', e)
    return { ok: false, erro: 'Não deu certo. Tente de novo em instantes.' }
  }
}

export async function buscarAcao(q: string): Promise<Resp<Peca[]>> {
  const s = await exigirSessao()
  return tentar(async () => {
    if (!(await dentroDoLimite(`busca:${s.usuarioId}`, 120, 60))) throw new ErroPecas('Muitas buscas seguidas. Espere um pouco.')
    return buscarPecas(s, String(q ?? ''))
  })
}

export async function adicionarAcao(codigo: string, quantidade: number | string): Promise<Resp> {
  const s = await exigirSessao()
  const r = await tentar(async () => { await adicionarCodigo(s, String(codigo), quantidade) })
  revalidatePath('/parceiros', 'layout')
  return r
}

export async function textoLivreAcao(texto: string, quantidade: number | string): Promise<Resp> {
  const s = await exigirSessao()
  const r = await tentar(async () => { await adicionarTextoLivre(s, String(texto ?? ''), quantidade) })
  revalidatePath('/parceiros', 'layout')
  return r
}

export async function quantidadeAcao(itemId: string, quantidade: number | string): Promise<Resp> {
  const s = await exigirSessao()
  const r = await tentar(async () => { await mudarQuantidade(s, String(itemId), quantidade) })
  revalidatePath('/parceiros', 'layout')
  return r
}

export async function removerAcao(itemId: string): Promise<Resp> {
  const s = await exigirSessao()
  const r = await tentar(async () => { await removerItem(s, String(itemId)) })
  revalidatePath('/parceiros', 'layout')
  return r
}

export async function limparAcao(): Promise<Resp> {
  const s = await exigirSessao()
  const r = await tentar(async () => { await limparCarrinho(s) })
  revalidatePath('/parceiros', 'layout')
  return r
}

export async function lerListaAcao(texto: string): Promise<Resp<LinhaLida[]>> {
  const s = await exigirSessao()
  return tentar(() => lerLista(s, String(texto ?? '').slice(0, 30_000)))
}

export async function confirmarListaAcao(linhas: LinhaLida[]): Promise<Resp> {
  const s = await exigirSessao()
  const r = await tentar(async () => { await confirmarLista(s, Array.isArray(linhas) ? linhas.slice(0, 300) : []) })
  revalidatePath('/parceiros', 'layout')
  return r
}
