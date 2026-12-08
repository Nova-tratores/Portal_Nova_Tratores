import 'server-only'
import { sql } from '@/lib/parceiros-app/db'
import type { Sessao } from '@/lib/parceiros-app/auth/sessao'

// Peças, carrinho e solicitações do PARCEIRO. Regra de ouro: usuário e empresa
// SEMPRE vêm da sessão (quem chama passa a Sessao), nunca do navegador.

export type Peca = { codigo: string; descricao: string; unidade: string | null }
export type ItemCarrinho = {
  id: string; codigo: string | null; texto_livre: string | null; descricao: string | null
  unidade: string | null; quantidade: number; origem: string
}
export const MAX_ITENS = 300

export class ErroPecas extends Error {}

export function exigirModulo(s: Sessao, modulo: 'pecas' | 'kits' | 'midias' | 'catalogo') {
  if (!s.empresa.modulos.includes(modulo)) throw new ErroPecas('Sua empresa não tem acesso a esta parte do portal.')
}

// ---------- Busca ----------
export async function buscarPecas(s: Sessao, q: string): Promise<Peca[]> {
  exigirModulo(s, 'pecas')
  const termo = q.trim().slice(0, 80)
  if (termo.length < 2) return []
  return sql<Peca>(`select codigo, descricao, unidade from parceiros.buscar_pecas($1, 30)`, [termo])
}

// ---------- Carrinho ----------
export async function contarCarrinho(s: Sessao): Promise<number> {
  const [r] = await sql<{ n: number }>(`select count(*)::int as n from parceiros.carrinho_itens where usuario_id = $1`, [s.usuarioId])
  return r?.n ?? 0
}

export async function listarCarrinho(s: Sessao): Promise<ItemCarrinho[]> {
  const linhas = await sql<ItemCarrinho & { quantidade: string }>(
    `select c.id, c.codigo, c.texto_livre, p.descricao, p.unidade, c.quantidade, c.origem
       from parceiros.carrinho_itens c left join parceiros.produtos p on p.codigo = c.codigo
      where c.usuario_id = $1 order by c.added_at, c.id`, [s.usuarioId])
  return linhas.map((l) => ({ ...l, quantidade: Number(l.quantidade) }))
}

function qtdValida(q: unknown): number {
  const n = Number(String(q).replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0 || n > 9999) throw new ErroPecas('Quantidade entre 0,001 e 9.999.')
  return Math.round(n * 1000) / 1000
}

async function cabeNoCarrinho(s: Sessao, novos = 1) {
  if ((await contarCarrinho(s)) + novos > MAX_ITENS) throw new ErroPecas(`O carrinho aceita até ${MAX_ITENS} itens.`)
}

/** Soma a quantidade se o código já está no carrinho. */
export async function adicionarCodigo(s: Sessao, codigo: string, quantidade: unknown, origem = 'busca') {
  exigirModulo(s, 'pecas')
  const q = qtdValida(quantidade)
  const [p] = await sql<{ codigo: string }>(`select codigo from parceiros.produtos where codigo = $1 and ativo`, [codigo])
  if (!p) throw new ErroPecas('Código não encontrado.')
  await cabeNoCarrinho(s)
  await sql(
    `insert into parceiros.carrinho_itens (usuario_id, codigo, quantidade, origem) values ($1, $2, $3, $4)
     on conflict (usuario_id, codigo) where codigo is not null
     do update set quantidade = least(parceiros.carrinho_itens.quantidade + excluded.quantidade, 9999)`,
    [s.usuarioId, p.codigo, q, origem])
}

export async function adicionarTextoLivre(s: Sessao, texto: string, quantidade: unknown) {
  exigirModulo(s, 'pecas')
  const t = texto.trim().slice(0, 300)
  if (t.length < 3) throw new ErroPecas('Descreva a peça (pelo menos 3 letras).')
  await cabeNoCarrinho(s)
  await sql(`insert into parceiros.carrinho_itens (usuario_id, texto_livre, quantidade, origem) values ($1, $2, $3, 'texto')`,
    [s.usuarioId, t, qtdValida(quantidade)])
}

export async function mudarQuantidade(s: Sessao, itemId: string, quantidade: unknown) {
  await sql(`update parceiros.carrinho_itens set quantidade = $3 where id = $1 and usuario_id = $2`, [itemId, s.usuarioId, qtdValida(quantidade)])
}

export async function removerItem(s: Sessao, itemId: string) {
  await sql(`delete from parceiros.carrinho_itens where id = $1 and usuario_id = $2`, [itemId, s.usuarioId])
}

// ---------- Colar lista ----------
export type LinhaLida = { linha: number; original: string; codigo: string | null; quantidade: number; descricao: string | null; status: 'ok' | 'nao_encontrado' }

/**
 * Lê "código quantidade" por linha. Aceita: "6075P225155 2", "6075P225155;2", "6075P225155 x2",
 * "2x 6075P225155", "6075P225155 - 2 un", "6075P225155 (tab) 2", só "6075P225155" (=1).
 */
export function lerLinha(texto: string): { codigo: string; quantidade: number } | null {
  const t = texto.trim().replace(/\s+/g, ' ')
  if (!t) return null
  let m = t.match(/^(\d+(?:[.,]\d+)?)\s*(?:x|un|pc|pç|unid)?\s*[-;:]?\s+([A-Za-z0-9][A-Za-z0-9.\-/]{2,})$/i) // "2x CÓDIGO"
  if (m) return { codigo: m[2], quantidade: Number(m[1].replace(',', '.')) }
  m = t.match(/^([A-Za-z0-9][A-Za-z0-9.\-/]{2,})(?:\s*[-;:,\t ]\s*(?:x\s*)?(\d+(?:[.,]\d+)?)\s*(?:x|un|und|unid|pc|pç|p[cç]s|l|lt)?\.?)?$/i)
  if (m) return { codigo: m[1], quantidade: m[2] ? Number(m[2].replace(',', '.')) : 1 }
  return null
}

export async function lerLista(s: Sessao, texto: string): Promise<LinhaLida[]> {
  exigirModulo(s, 'pecas')
  const linhas = texto.split(/\r?\n/).slice(0, MAX_ITENS)
  const saida: LinhaLida[] = []
  for (let i = 0; i < linhas.length; i++) {
    const original = linhas[i].trim()
    if (!original) continue
    const lido = lerLinha(original)
    if (!lido || !(lido.quantidade > 0 && lido.quantidade <= 9999)) {
      saida.push({ linha: i + 1, original, codigo: null, quantidade: 1, descricao: null, status: 'nao_encontrado' })
      continue
    }
    const [p] = await sql<{ codigo: string; descricao: string }>(
      `select codigo, descricao from parceiros.produtos where ativo and codigo_norm = parceiros.codigo_norm($1) limit 1`, [lido.codigo])
    saida.push(p
      ? { linha: i + 1, original, codigo: p.codigo, quantidade: lido.quantidade, descricao: p.descricao, status: 'ok' }
      : { linha: i + 1, original, codigo: null, quantidade: lido.quantidade, descricao: null, status: 'nao_encontrado' })
  }
  return saida
}

/** Grava a lista: o que achou entra pelo código; o resto entra como texto livre (o atendente identifica). */
export async function confirmarLista(s: Sessao, linhas: LinhaLida[]) {
  exigirModulo(s, 'pecas')
  await cabeNoCarrinho(s, linhas.length)
  for (const l of linhas) {
    if (l.status === 'ok' && l.codigo) await adicionarCodigo(s, l.codigo, l.quantidade, 'lista')
    else await adicionarTextoLivre(s, l.original, l.quantidade)
  }
}

export async function limparCarrinho(s: Sessao) {
  await sql(`delete from parceiros.carrinho_itens where usuario_id = $1`, [s.usuarioId])
}
