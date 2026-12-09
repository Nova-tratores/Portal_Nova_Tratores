// Abre/baixa uma mídia: só da Nova ou da empresa do parceiro. O arquivo sai do balde privado
// pelo servidor (o navegador nunca recebe chave nem endereço do Storage).
import { NextResponse } from 'next/server'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { lerArquivo } from '@/lib/parceiros-app/arquivos'
import { midiaVisivel } from '@/lib/parceiros-app/midias'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao()
  const m = await midiaVisivel(s, (await params).id)
  if (!m) return new NextResponse('Não encontrado.', { status: 404 })
  const r = await lerArquivo(m.caminho)
  if (!r.ok || !r.body) return new NextResponse('Arquivo indisponível.', { status: 502 })
  const baixar = new URL(req.url).searchParams.has('baixar')
  const ext = m.caminho.split('.').pop()
  const nome = `${m.titulo.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'midia'}.${ext}`
  return new NextResponse(r.body, {
    headers: {
      'Content-Type': m.mime,
      'Content-Disposition': `${baixar ? 'attachment' : 'inline'}; filename="${nome}"`,
      'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
