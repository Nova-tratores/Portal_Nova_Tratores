// Ponto › termo de aceite da troca de almoço (Etapa 2.1, 08/12/2026). Só RH.
//   POST multipart { funcionario_id, assinado_em, versao?, arquivo } → guarda no bucket privado ponto-termos
//   GET ?funcionario_id → link de 5 min para abrir o termo
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { ErroPonto, exigirAcesso, linkDoTermo } from '@/lib/ponto/telas-server'

export const dynamic = 'force-dynamic'
const LIMITE = 10 * 1024 * 1024
const TIPOS: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

function erro(e: unknown) {
  return NextResponse.json({ error: (e as Error).message }, { status: e instanceof ErroPonto ? e.status : 500 })
}

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  try {
    const a = await exigirAcesso(auth)
    return NextResponse.json({ url: await linkDoTermo(a, new URL(req.url).searchParams.get('funcionario_id') || '') })
  } catch (e) { return erro(e) }
}

export async function POST(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  try {
    const a = await exigirAcesso(auth)
    if (!a.rh) throw new ErroPonto('Só o RH anexa termo.', 403)
    const form = await req.formData().catch(() => null)
    const arq = form?.get('arquivo')
    const func = String(form?.get('funcionario_id') || '')
    const assinado = String(form?.get('assinado_em') || '')
    if (!/^[0-9a-f-]{36}$/i.test(func)) throw new ErroPonto('Escolha a pessoa.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(assinado)) throw new ErroPonto('Informe a data em que assinou.')
    if (!arq || typeof arq === 'string' || arq.size === 0) throw new ErroPonto('Anexe o termo assinado (PDF ou foto).')
    if (arq.size > LIMITE) throw new ErroPonto('Arquivo grande demais (máx. 10 MB).')
    const ext = TIPOS[arq.type]
    if (!ext) throw new ErroPonto('Envie PDF ou foto (JPG/PNG).')
    const caminho = `${func}/${Date.now()}.${ext}`
    const up = await supabaseAdmin.storage.from('ponto-termos').upload(caminho, new Uint8Array(await arq.arrayBuffer()), { contentType: arq.type })
    if (up.error) throw new ErroPonto('Não guardou o arquivo: ' + up.error.message, 500)
    const { data, error } = await supabaseAdmin.rpc('ponto_termo_registrar', {
      p_func: func, p_versao: String(form?.get('versao') || 'v1'), p_assinado_em: assinado, p_path: caminho, p_usuario: a.userId,
    })
    if (error) {
      await supabaseAdmin.storage.from('ponto-termos').remove([caminho])
      throw new ErroPonto(error.message.replace(/^ponto: /, ''))
    }
    return NextResponse.json({ ok: true, id: data })
  } catch (e) { return erro(e) }
}
