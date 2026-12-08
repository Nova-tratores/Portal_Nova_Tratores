// Ponto › leitura das telas (08/12/2026). GET ?tela=contexto|hoje|semana|dia|mes|setores|diretoria|funcionario|
// pendencias|trocas|competencia|config|tv (+ parâmetros da tela). Quem vê o quê: src/lib/ponto/acesso.ts.
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { ErroPonto, exigirAcesso, lerTela } from '@/lib/ponto/telas-server'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  try {
    const a = await exigirAcesso(auth)
    const q = new URL(req.url).searchParams
    return NextResponse.json(await lerTela(a, q.get('tela') || '', q))
  } catch (e) {
    const status = e instanceof ErroPonto ? e.status : 500
    return NextResponse.json({ error: (e as Error).message }, { status })
  }
}
