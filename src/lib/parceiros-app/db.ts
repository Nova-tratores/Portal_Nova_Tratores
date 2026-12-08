import 'server-only'
import { Pool, type QueryResultRow } from 'pg'

// Conexão com o papel LIMITADO parceiros_app: só enxerga o schema `parceiros`.
// Nada de service role aqui (ver CLAUDE.md, regra 1).
declare global {
  var __poolParceiros: Pool | undefined
}

function criarPool(): Pool {
  const url = process.env.DATABASE_URL_PARCEIROS
  if (!url) throw new Error('DATABASE_URL_PARCEIROS não definida')
  const ca = process.env.DATABASE_CA_CERT // certificado do Supabase (opcional, recomendado em produção)
  return new Pool({
    connectionString: url,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  })
}

function pool(): Pool {
  // em dev o Next recarrega módulos; guardar no global evita abrir pools repetidos
  globalThis.__poolParceiros ??= criarPool()
  return globalThis.__poolParceiros
}

/** Consulta SEMPRE parametrizada: sql('... where id = $1', [id]) */
export async function sql<T extends QueryResultRow>(texto: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool().query<T>(texto, params)
  return r.rows
}
