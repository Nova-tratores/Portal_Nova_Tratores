// Link da TV da oficina (/tv-painel?t=<código>). A TV fica ligada sem ninguém
// logado, então o acesso é por um código fixo na URL, conferido no servidor.
//
// Código = TV_PAINEL_TOKEN (se existir no ambiente) ou derivado da chave de
// servidor do Supabase (HMAC) — assim funciona sem configurar nada. Trocar o
// código = definir TV_PAINEL_TOKEN com outro valor (o link antigo para de valer).
import { createHmac, timingSafeEqual } from 'crypto'

export function codigoTv(): string | null {
  const fixo = (process.env.TV_PAINEL_TOKEN || '').trim()
  if (fixo) return fixo
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CRON_SECRET || ''
  if (!base) return null
  return createHmac('sha256', base).update('tv-painel-v1').digest('hex').slice(0, 32)
}

export function codigoTvValido(recebido: string | null | undefined): boolean {
  const certo = codigoTv()
  if (!certo || !recebido) return false
  const a = Buffer.from(String(recebido))
  const b = Buffer.from(certo)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Código vindo da URL (?t=) ou do header x-tv-token. */
export function codigoDaRequisicao(req: Request): string | null {
  const url = new URL(req.url)
  return url.searchParams.get('t') || req.headers.get('x-tv-token')
}
