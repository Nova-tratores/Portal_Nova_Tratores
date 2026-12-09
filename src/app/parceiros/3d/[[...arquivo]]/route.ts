// Visualizador 3D do catálogo (6075 / 6075L) para PARCEIROS LOGADOS (08/12/2026).
// Os arquivos ficam em /parceiros-3d na raiz do repo (FORA de public/: sem login não abre).
// Copiados de Projetos/catalogo-3d/site (sem img/ e sem os áudios). As imagens das figuras são
// as mesmas do catálogo do portal: img/<id>.jpg redireciona para o armazenamento público dele.
// Abrir SEMPRE por /parceiros/3d/index.html (os caminhos dentro do index são relativos).
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'

const RAIZ = path.join(process.cwd(), 'parceiros-3d')
const FIGURAS = (process.env.CATALOGO_FIGURAS_URL || 'https://midia.novatratores.com/storage/v1/object/public/catalogo/figuras').replace(/\/$/, '')
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css; charset=utf-8',
}

export async function GET(req: Request, { params }: { params: Promise<{ arquivo?: string[] }> }) {
  const s = await exigirSessao()
  if (!s.empresa.modulos.includes('catalogo')) return new NextResponse('Sem acesso ao catálogo.', { status: 403 })

  const partes = (await params).arquivo ?? []
  if (partes.length === 0) return NextResponse.redirect(new URL('/parceiros/3d/index.html', req.url))
  const rel = partes.join('/')
  // só nomes simples: nada de "..", barra invertida ou caracteres estranhos
  if (!/^[A-Za-z0-9_\-./]+$/.test(rel) || rel.split('/').some((p) => p === '..' || p === '' || p.startsWith('.'))) {
    return new NextResponse('Não encontrado.', { status: 404 })
  }

  const img = rel.match(/^img\/([0-9a-f-]{36})\.jpg$/i)
  if (img) return NextResponse.redirect(`${FIGURAS}/${img[1]}.jpg`, 302)

  const alvo = path.join(RAIZ, rel)
  if (!alvo.startsWith(RAIZ + path.sep)) return new NextResponse('Não encontrado.', { status: 404 })
  try {
    const dados = await readFile(alvo)
    return new NextResponse(new Uint8Array(dados), {
      headers: {
        'Content-Type': TIPOS[path.extname(alvo).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'private, max-age=3600',
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch {
    return new NextResponse('Não encontrado.', { status: 404 })
  }
}
