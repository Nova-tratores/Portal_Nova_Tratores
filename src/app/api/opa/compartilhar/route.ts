// Compartilhar o Opa privado (sql/opa-compartilhar.sql). Só o líder do Opa ou o admin.
// GET  ?opa_id=  → os setores com as pessoas de cada um (e quem já está marcado)
// POST { opa_id, user_ids[], setores[] } → grava quem vê, registra no andamento e avisa no sino.
// Quem é de qual setor: portal_permissoes.categoria ('Pós Vendas', 'Peças'...) e
// mecanico_role = 'tecnico' para os Técnicos — a mesma regra dos Avisos (lib/avisos/destino).
import { NextRequest, NextResponse } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { SETORES, rotuloSetor } from '@/lib/avisos/destino'
import { lerOpaLider, nomeDe, podeAgirNoOpa } from '@/lib/opa/lider-server'

export const dynamic = 'force-dynamic'

type Pessoa = { id: string; nome: string }

async function pessoasPorSetor(): Promise<{ setor: string; rotulo: string; pessoas: Pessoa[] }[]> {
  const [{ data: perms }, { data: usus }] = await Promise.all([
    sb.from('portal_permissoes').select('user_id, categoria, mecanico_role'),
    sb.from('financeiro_usu').select('id, nome, ativo'),
  ])
  const ativos = new Map(((usus || []) as { id: string; nome: string | null; ativo: boolean | null }[])
    .filter((u) => u.ativo !== false && u.nome).map((u) => [u.id, u.nome as string]))
  const lista = (perms || []) as { user_id: string; categoria: string | null; mecanico_role: string | null }[]
  return SETORES.filter((s) => s.key !== 'todos').map((s) => {
    const ids = lista.filter((p) => (s.key === 'tecnicos' ? p.mecanico_role === 'tecnico' : p.categoria === s.key)).map((p) => p.user_id)
    const pessoas = [...new Set(ids)].filter((id) => ativos.has(id)).map((id) => ({ id, nome: ativos.get(id)! }))
      .sort((a, b) => a.nome.localeCompare(b.nome))
    return { setor: s.key, rotulo: s.label, pessoas }
  }).filter((g) => g.pessoas.length > 0)
}

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  try {
    const opaId = req.nextUrl.searchParams.get('opa_id') || ''
    const opa = await lerOpaLider(opaId)
    if (!opa) return NextResponse.json({ error: 'Opa não encontrado' }, { status: 404 })
    if (!podeAgirNoOpa(auth, opa)) return NextResponse.json({ error: 'Só o líder do setor ou o admin.' }, { status: 403 })
    const { data: atual } = await sb.from('portal_opas').select('compartilhado_com').eq('id', opa.id).maybeSingle()
    return NextResponse.json({ setores: await pessoasPorSetor(), marcados: (atual as { compartilhado_com?: string[] } | null)?.compartilhado_com || [] })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'erro' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const opa = await lerOpaLider(String(b.opa_id || ''))
    if (!opa) return NextResponse.json({ error: 'Opa não encontrado' }, { status: 404 })
    if (!podeAgirNoOpa(auth, opa)) return NextResponse.json({ error: 'Só o líder do setor ou o admin.' }, { status: 403 })

    const validos = new Set((await pessoasPorSetor()).flatMap((g) => g.pessoas.map((p) => p.id)))
    const ids = [...new Set((Array.isArray(b.user_ids) ? b.user_ids : []).map(String))].filter((id) => validos.has(id)).slice(0, 500)
    const chaves = new Set(SETORES.map((s) => s.key))
    const setores = [...new Set((Array.isArray(b.setores) ? b.setores : []).map(String))].filter((s) => chaves.has(s))

    const { data: antes } = await sb.from('portal_opas').select('compartilhado_com').eq('id', opa.id).maybeSingle()
    const jaTinha = new Set((antes as { compartilhado_com?: string[] } | null)?.compartilhado_com || [])
    const quem = (await nomeDe(auth.userId)) || 'Usuário'
    const agora = new Date().toISOString()

    const { error } = await sb.from('portal_opas').update({
      compartilhado_com: ids, compartilhado_setores: setores,
      compartilhado_em: ids.length ? agora : null, compartilhado_por_nome: ids.length ? quem : null,
      ultimo_andamento_at: agora,
    }).eq('id', opa.id)
    if (error) {
      if (/compartilhado/i.test(error.message)) return NextResponse.json({ error: 'Falta rodar o sql/opa-compartilhar.sql no banco.' }, { status: 503 })
      throw new Error(error.message)
    }

    await sb.from('portal_opas_andamentos').insert({
      opa_id: opa.id, autor_id: auth.userId, autor_nome: quem, tipo: 'acao',
      texto: ids.length
        ? `Compartilhou com ${ids.length} pessoa(s)${setores.length ? ` (${setores.map(rotuloSetor).join(', ')})` : ''}`
        : 'Parou de compartilhar (voltou a ser privado)',
    })

    // só quem entrou agora recebe o aviso no sino
    const novos = ids.filter((id) => !jaTinha.has(id) && id !== auth.userId)
    if (novos.length && opa.status === 'aberto') {
      await sb.from('portal_notificacoes').insert(novos.map((user_id) => ({
        user_id, tipo: 'opa', titulo: `Opa: ${opa.titulo}`,
        descricao: `${quem} compartilhou com você (${rotuloSetor(opa.setor || '')}).`,
        link: `/opa?id=${opa.id}`, icone: '🚨',
      })))
    }
    return NextResponse.json({ ok: true, total: ids.length, novos: novos.length })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'erro' }, { status: 500 })
  }
}
