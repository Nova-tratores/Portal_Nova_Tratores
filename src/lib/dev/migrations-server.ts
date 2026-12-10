// Lê sql/*.sql do disco e o índice do banco (OpenAPI do PostgREST com a chave de
// servidor) para a tela Dev → Migrations. Regras puras em ./migrations.ts.
import { readdir, readFile } from 'fs/promises'
import { join, basename } from 'path'
import { conferirArquivo, indiceDoOpenApi, ordenarResultados, type IndiceBanco, type ResultadoArquivo } from './migrations'

const PASTA = join(process.cwd(), 'sql')
const VALIDADE_MS = 2 * 60 * 1000
let cache: { em: number; idx: IndiceBanco } | null = null

async function indiceBanco(forcar: boolean): Promise<IndiceBanco> {
  if (!forcar && cache && Date.now() - cache.em < VALIDADE_MS) return cache.idx
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) throw new Error('Servidor sem a chave do banco (SUPABASE_SERVICE_ROLE_KEY)')
  const r = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: chave, Authorization: `Bearer ${chave}`, Accept: 'application/openapi+json' },
    cache: 'no-store',
  })
  if (!r.ok) throw new Error(`O banco não devolveu o índice (${r.status})`)
  const idx = indiceDoOpenApi(await r.json())
  cache = { em: Date.now(), idx }
  return idx
}

/** Primeira linha de comentário do arquivo (o "para que serve"). */
function resumoDoArquivo(sql: string): string {
  for (const linha of sql.split('\n').slice(0, 15)) {
    const m = /^\s*--\s*(.+)$/.exec(linha)
    if (m && /[a-zA-ZÀ-ú]{3}/.test(m[1]) && !/^[=\-─━*#]+$/.test(m[1].trim())) return m[1].trim().slice(0, 200)
  }
  return ''
}

export interface LinhaPainel extends ResultadoArquivo { resumo: string }

export async function conferirMigrations(forcar = false): Promise<{ linhas: LinhaPainel[]; lidoEm: string }> {
  const idx = await indiceBanco(forcar)
  const nomes = (await readdir(PASTA)).filter((f) => f.endsWith('.sql'))
  const linhas: LinhaPainel[] = []
  for (const f of nomes) {
    const sql = await readFile(join(PASTA, f), 'utf8')
    linhas.push({ ...conferirArquivo(f, sql, idx), resumo: resumoDoArquivo(sql) })
  }
  const ordem = ordenarResultados(linhas) as LinhaPainel[]
  return { linhas: ordem, lidoEm: new Date(cache?.em || Date.now()).toISOString() }
}

/** Conteúdo de um arquivo (para o botão Copiar SQL). Só nomes simples de sql/. */
export async function lerArquivoSql(nome: string): Promise<string | null> {
  const n = basename(nome)
  if (n !== nome || !/^[\w.\-]+\.sql$/.test(n)) return null
  try { return await readFile(join(PASTA, n), 'utf8') } catch { return null }
}
