// Webhook do Chatwoot para o "Postar" pelo chat (04/12/2026). Ver lib/marketing/chatwoot/postarPeloChat.ts.
// URL cadastrada no Chatwoot (Configurações → Integrações → Webhooks, evento "Mensagem criada"):
//   https://<portal>/api/marketing/chatwoot?token=<tokenDoChat(): derivado do CHATWOOT_API_TOKEN>
// Responde na hora (o Chatwoot não espera) e trata depois. Sem a variável, fica fechado.
import { NextResponse, after } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { tokenDoChat, tratarAviso, type Aviso } from '@/lib/marketing/chatwoot/postarPeloChat'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

function tokenOk(dado: string): boolean {
  const certo = tokenDoChat()
  if (!certo || !dado) return false
  const a = Buffer.from(dado), b = Buffer.from(certo)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(req: Request) {
  if (!tokenOk(new URL(req.url).searchParams.get('token') || '')) return NextResponse.json({ ok: false }, { status: 401 })
  const aviso = (await req.json().catch(() => null)) as Aviso | null
  if (!aviso) return NextResponse.json({ ok: false, erro: 'corpo inválido' }, { status: 400 })
  after(async () => { const r = await tratarAviso(aviso); if (!/^(mensagem comum|outra caixa|não é mensagem|evento ignorado)/.test(r)) console.log('[chat-postar]', r) })
  return NextResponse.json({ ok: true })
}
