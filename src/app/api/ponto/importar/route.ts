// Ponto › Importar AFD (Etapa 1.3, 08/12/2026). Só RH (admin ou módulo 'ponto-rh').
//   GET  → últimas importações
//   POST multipart { arquivo } → .zip do Pontotel ("Extrair 671") ou o AFD .txt solto
import { NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { importarArquivoPonto, ultimasImportacoes } from '@/lib/ponto/afd-server'
import { ErroPonto, exigirAcesso } from '@/lib/ponto/telas-server'

export const dynamic = 'force-dynamic'
export const maxDuration = 300
const LIMITE_BYTES = 20 * 1024 * 1024

async function soRh(req: Request) {
  const auth = await autenticar(req)
  if (!auth) throw new ErroPonto('Faça login.', 401)
  const a = await exigirAcesso(auth)
  if (!a.rh) throw new ErroPonto('Só o RH importa o arquivo do Pontotel.', 403)
  return a
}
const erro = (e: unknown) =>
  NextResponse.json({ error: (e as Error).message }, { status: e instanceof ErroPonto ? e.status : 500 })

export async function GET(req: Request) {
  try {
    await soRh(req)
    return NextResponse.json({ importacoes: await ultimasImportacoes() })
  } catch (e) { return erro(e) }
}

export async function POST(req: Request) {
  try {
    const a = await soRh(req)
    const form = await req.formData().catch(() => null)
    const arq = form?.get('arquivo')
    if (!arq || typeof arq === 'string') throw new ErroPonto('Escolha o arquivo do Pontotel.')
    if (arq.size === 0) throw new ErroPonto('O arquivo está vazio.')
    if (arq.size > LIMITE_BYTES) throw new ErroPonto('Arquivo grande demais (máx. 20 MB).')
    const resultados = await importarArquivoPonto(arq.name, new Uint8Array(await arq.arrayBuffer()), a.userId)
    return NextResponse.json({ resultados })
  } catch (e) { return erro(e) }
}
