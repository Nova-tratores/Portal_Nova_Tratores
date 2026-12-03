// Trava de cultura e cenário (03/12/2026, guia do Conteúdo, Fase 2). Ver lib/marketing/robo/compat.ts.
// GET                                   → culturas da região
// POST { sugerir: <chave da máquina> }  → a IA sugere tipo + compatibilidade (grava como sugestão, sem confirmar)
// POST { confirmar: { chave, tipo, culturas_ok, culturas_proibidas, cenario, porte_trator, observacao, meses, modelo? } }
// POST { culturas: [{ cultura, ativo }] } → culturas da região (equipe comercial confirma)
import { NextResponse } from 'next/server'
import { guardarSite } from '@/lib/marketing/redes/server'
import { confirmarCompat, culturasDaRegiao, salvarCulturas, sugerirCompat, CENARIOS, type Compat } from '@/lib/marketing/robo/compat'
import { listarMaquinas } from '@/lib/marketing/robo/maquinasEstoque'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const podeEditar = (u: { isAdmin: boolean; modulos: string[] }) =>
  u.isAdmin || u.modulos.includes('marketing') || u.modulos.includes('marketing:conteudo:editar')
const falha = (e: unknown, status = 400) => NextResponse.json({ ok: false, erro: (e as Error).message }, { status })

export async function GET(req: Request) {
  const g = await guardarSite(req, 'conteudo')
  if (g.resposta) return g.resposta
  try { return NextResponse.json({ ok: true, culturas: await culturasDaRegiao(), cenarios: CENARIOS }) }
  catch (e) { return falha(e, 500) }
}

export async function POST(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão.' }, { status: 403 })
  const quem = g.user.nome || g.user.email || 'Portal'
  const b = (await req.json().catch(() => ({}))) as { sugerir?: string; confirmar?: Partial<Compat> & { tipo: string; chave?: string }; culturas?: { cultura: string; ativo: boolean }[] }
  try {
    if (b.sugerir) {
      const m = (await listarMaquinas()).maquinas.find((x) => x.chave === b.sugerir)
      if (!m) return falha(new Error('Máquina não está mais no estoque.'), 404)
      return NextResponse.json({ ok: true, ...(await sugerirCompat(m)) })
    }
    if (b.confirmar) return NextResponse.json({ ok: true, compat: await confirmarCompat(b.confirmar, quem) })
    if (b.culturas) { await salvarCulturas(b.culturas, quem); return NextResponse.json({ ok: true, culturas: await culturasDaRegiao() }) }
    return falha(new Error('Pedido vazio.'))
  } catch (e) { return falha(e) }
}
