// Saúde da Empresa (protótipo do Gate 2): entrega a tela pronta só para admin/dev logado.
// O HTML tem salários e o financeiro da empresa: NÃO vai para o git (o repositório é público).
// Fica no Storage privado do Supabase (bucket "saude-empresa", só a chave do servidor lê).
// Em dev, se existir docs/saude-da-empresa/prototipo.html (fora do git), usa o arquivo local.
import { NextResponse } from 'next/server'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { exigirAdmin } from '@/lib/auth/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const BUCKET = 'saude-empresa'
const ARQUIVO = 'prototipo.html'

async function lerHtml(): Promise<string | null> {
  if (process.env.NODE_ENV !== 'production') {
    try {
      return await readFile(path.join(process.cwd(), 'docs', 'saude-da-empresa', ARQUIVO), 'utf8')
    } catch { /* sem arquivo local: busca no Storage */ }
  }
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(ARQUIVO)
  if (error || !data) return null
  return await data.text()
}

export async function GET(req: Request) {
  const auth = await exigirAdmin(req)
  if (!auth) return NextResponse.json({ error: 'Só a diretoria e o dev veem a Saúde da Empresa' }, { status: 403 })
  const html = await lerHtml()
  if (!html) return NextResponse.json({ error: 'Tela da Saúde da Empresa não encontrada no Storage (bucket saude-empresa)' }, { status: 404 })
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
}
