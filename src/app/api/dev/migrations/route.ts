// Tela Dev → Migrations: quais arquivos de sql/ já estão no banco. SÓ Dev.
// GET               → lista conferida (cache de 2 min do índice do banco)
// GET ?forcar=1     → relê o índice agora
// GET ?arquivo=x.sql → texto do arquivo (botão Copiar SQL)
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { conferirMigrations, lerArquivoSql } from '@/lib/dev/migrations-server'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  if (!auth.isDev) return NextResponse.json({ error: 'Só Dev' }, { status: 403 })

  const sp = req.nextUrl.searchParams
  const arquivo = sp.get('arquivo')
  if (arquivo) {
    const texto = await lerArquivoSql(arquivo)
    if (texto == null) return NextResponse.json({ error: 'Arquivo não encontrado' }, { status: 404 })
    return NextResponse.json({ arquivo, texto })
  }

  try {
    return NextResponse.json(await conferirMigrations(sp.get('forcar') === '1'))
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 })
  }
}
