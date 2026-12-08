// Ponto › Importar AFD (Etapa 1.3, 08/12/2026). Admin ou quem tem o módulo 'ponto' (RH).
//   GET  → últimas importações
//   POST multipart { arquivo } → .zip do Pontotel ("Extrair 671") ou o AFD .txt solto
import { NextResponse } from 'next/server'
import { autenticar, type Autenticado } from '@/lib/auth/server'
import { importarArquivoPonto, ultimasImportacoes } from '@/lib/ponto/afd-server'

export const dynamic = 'force-dynamic'
export const maxDuration = 300
const MODULO_PONTO = 'ponto'
const LIMITE_BYTES = 20 * 1024 * 1024
const pode = (a: Autenticado) => a.isAdmin || a.modulos.includes(MODULO_PONTO)

export async function GET(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  if (!pode(auth)) return NextResponse.json({ error: 'Sem acesso ao ponto.' }, { status: 403 })
  try {
    return NextResponse.json({ importacoes: await ultimasImportacoes() })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  if (!pode(auth)) return NextResponse.json({ error: 'Sem acesso ao ponto.' }, { status: 403 })
  const form = await req.formData().catch(() => null)
  const arq = form?.get('arquivo')
  if (!arq || typeof arq === 'string') return NextResponse.json({ error: 'Escolha o arquivo do Pontotel.' }, { status: 400 })
  if (arq.size === 0) return NextResponse.json({ error: 'O arquivo está vazio.' }, { status: 400 })
  if (arq.size > LIMITE_BYTES) return NextResponse.json({ error: 'Arquivo grande demais (máx. 20 MB).' }, { status: 400 })
  try {
    const resultados = await importarArquivoPonto(arq.name, new Uint8Array(await arq.arrayBuffer()), auth.userId)
    return NextResponse.json({ resultados })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 })
  }
}
