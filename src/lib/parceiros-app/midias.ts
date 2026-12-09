import 'server-only'
import { randomUUID } from 'node:crypto'
import { sql } from '@/lib/parceiros-app/db'
import type { Sessao } from '@/lib/parceiros-app/auth/sessao'
import { guardarArquivo } from '@/lib/parceiros-app/arquivos'
import { tipoPorConteudo } from '@/lib/parceiros-app/tipo-arquivo'

// Mídias: as da Nova (empresa_id nulo) TODO parceiro vê; as que o parceiro sobe só a empresa dele vê.

export type Midia = { id: string; titulo: string; tipo: 'imagem' | 'video' | 'pdf'; mime: string; bytes: number; created_at: string; da_nova: boolean; minha: boolean }

export const MAX_BYTES = 25 * 1024 * 1024

export class ErroMidia extends Error {}

export function exigirMidias(s: Sessao) {
  if (!s.empresa.modulos.includes('midias')) throw new ErroMidia('Sua empresa não tem acesso às mídias.')
}

export async function listarMidias(s: Sessao, origem: 'nova' | 'minhas'): Promise<Midia[]> {
  exigirMidias(s)
  const rows = await sql<Midia>(
    `select id, titulo, tipo, mime, bytes, created_at, (empresa_id is null) as da_nova, (empresa_id = $1) as minha
       from parceiros.midias
      where ativo and ${origem === 'nova' ? 'empresa_id is null' : 'empresa_id = $1'}
      order by created_at desc limit 300`, [s.empresa.id])
  return rows
}

/** A mídia que o parceiro pode ver (da Nova ou da empresa dele). null = não pode. */
export async function midiaVisivel(s: Sessao, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !s.empresa.modulos.includes('midias')) return null
  const [m] = await sql<{ id: string; titulo: string; mime: string; caminho: string; tipo: string }>(
    `select id, titulo, mime, caminho, tipo from parceiros.midias
      where id = $1 and ativo and (empresa_id is null or empresa_id = $2)`, [id, s.empresa.id])
  return m ?? null
}

export async function subirMidia(s: Sessao, titulo: string, dados: Uint8Array) {
  exigirMidias(s)
  if (dados.byteLength === 0) throw new ErroMidia('Arquivo vazio.')
  if (dados.byteLength > MAX_BYTES) throw new ErroMidia('Arquivo maior que 25 MB. Diminua e tente de novo.')
  const t = tipoPorConteudo(dados)
  if (!t) throw new ErroMidia('Tipo não aceito. Envie foto (JPG, PNG, WEBP), vídeo (MP4, MOV) ou PDF.')
  const [{ n }] = await sql<{ n: number }>(`select count(*)::int as n from parceiros.midias where empresa_id = $1 and ativo`, [s.empresa.id])
  if (n >= 500) throw new ErroMidia('Limite de 500 mídias por empresa. Tire as que não usa mais.')
  const caminho = `empresas/${s.empresa.id}/${randomUUID()}.${t.ext}`
  await guardarArquivo(caminho, dados, t.mime)
  const nome = titulo.trim().slice(0, 120) || `Mídia ${new Date().toLocaleDateString('pt-BR')}`
  await sql(
    `insert into parceiros.midias (empresa_id, titulo, tipo, mime, bytes, caminho, enviado_por)
     values ($1, $2, $3, $4, $5, $6, $7)`, [s.empresa.id, nome, t.tipo, t.mime, dados.byteLength, caminho, s.usuarioId])
}

/** Só tira (desativa) mídia da PRÓPRIA empresa. */
export async function tirarMidia(s: Sessao, id: string): Promise<boolean> {
  exigirMidias(s)
  const r = await sql<{ id: string }>(
    `update parceiros.midias set ativo = false where id = $1 and empresa_id = $2 and ativo returning id`, [id, s.empresa.id])
  return r.length > 0
}
