// Máquinas do estoque no Marketing (02/12/2026, José: "gerar post de cada máquina em estoque").
// GET                       → lista por modelo, com a foto conferida e o post de cada uma
// GET ?opcoes=<chave>       → fotos da internet para trocar a foto daquele modelo
// POST { chave, semCena? }  → gera o post daquele modelo agora (semCena = foto real num quadro, sem IA de imagem)
//                             e avisa no sino quem pediu (03/12: a pessoa pode ter saído da tela)
// POST { vaga: { dia, hora, tipo: 'story'|'feed' } } → gera 1 story do estoque ou 1 feed Mahindra naquela hora ("Gerar" do calendário)
// POST { conferir: true }   → a IA confere as fotos que faltam (e troca as erradas)
// PUT  { chave, url, miniatura } ou { chave, arquivo: dataURL } → troca a foto (vale no portal todo)
// Ver lib/marketing/robo/maquinasEstoque.ts.
import { NextResponse } from 'next/server'
import { guardarSite } from '@/lib/marketing/redes/server'
import { buscarOpcoesFoto, termoFoto } from '@/lib/empresa/maquinas'
import { conferirFotos, gerarPostMaquina, listarMaquinas, storiesDoEstoque, trocarFotoModelo } from '@/lib/marketing/robo/maquinasEstoque'
import { gerarFeedMahindra } from '@/lib/marketing/robo/robo'
import { erroAmigavel } from '@/lib/marketing/robo/erroAmigavel'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'

/** 03/12/2026 (guia do Conteúdo, Fase 1): o resultado sempre chega, mesmo se a pessoa saiu da tela. */
async function avisarNoSino(userId: string | undefined, titulo: string, descricao: string, link: string) {
  if (!userId) return
  const { error } = await sb.from('portal_notificacoes').insert({ user_id: userId, tipo: 'sistema', titulo: titulo.slice(0, 200), descricao: descricao.slice(0, 1000), link })
  if (error) console.warn('[maquinas] sino:', error.message)
}

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const podeEditar = (u: { isAdmin: boolean; modulos: string[] }) =>
  u.isAdmin || u.modulos.includes('marketing') || u.modulos.includes('marketing:conteudo:editar')
const falha = (e: unknown, status = 400) => NextResponse.json({ ok: false, erro: (e as Error).message }, { status })

async function doModelo(chave: unknown) {
  const { maquinas } = await listarMaquinas()
  return maquinas.find((x) => x.chave === chave) || null
}

export async function GET(req: Request) {
  const g = await guardarSite(req, 'conteudo')
  if (g.resposta) return g.resposta
  const chave = new URL(req.url).searchParams.get('opcoes')
  try {
    if (chave) {
      const m = await doModelo(chave)
      if (!m) return NextResponse.json({ ok: false, erro: 'Máquina não está mais no estoque.' }, { status: 404 })
      return NextResponse.json({ ok: true, termo: termoFoto(m.descricao, m.marca), opcoes: await buscarOpcoesFoto(termoFoto(m.descricao, m.marca), 12) })
    }
    return NextResponse.json({ ok: true, ...(await listarMaquinas()) })
  } catch (e) { return falha(e, 500) }
}

export async function POST(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão.' }, { status: 403 })
  const b = (await req.json().catch(() => ({}))) as { chave?: string; semCena?: boolean; conferir?: boolean; vaga?: { dia?: string; hora?: string; tipo?: string } }
  try {
    if (b.vaga) {
      const { dia = '', hora = '', tipo } = b.vaga
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{2}:\d{2}$/.test(hora)) return falha(new Error('Dia/hora inválidos.'))
      if (tipo === 'feed') return NextResponse.json({ ok: true, id: await gerarFeedMahindra(dia, hora) })
      const r = await storiesDoEstoque(dia, 1, hora)
      if (r.pular) return falha(new Error(r.pular))
      return NextResponse.json({ ok: true, resumo: r.resumo })
    }
    if (b.conferir) return NextResponse.json({ ok: true, resumo: await conferirFotos(40) })
    const m = await doModelo(b.chave)
    if (!m) return NextResponse.json({ ok: false, erro: 'Máquina não está mais no estoque.' }, { status: 404 })
    try {
      const id = await gerarPostMaquina(m, undefined, !!b.semCena)
      await avisarNoSino(g.user.id, `Story da ${m.nome} pronto`, 'Abra para revisar, escolher o dia e marcar Pronto.', `/marketing/conteudo?post=${id}`)
      return NextResponse.json({ ok: true, id })
    } catch (e) {
      await avisarNoSino(g.user.id, `Story da ${m.nome} não saiu`, erroAmigavel((e as Error).message).texto, '/marketing/conteudo')
      throw e
    }
  } catch (e) { return falha(e) }
}

export async function PUT(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'Sem permissão.' }, { status: 403 })
  const b = (await req.json().catch(() => ({}))) as { chave?: string; url?: string; miniatura?: string; arquivo?: string }
  try {
    const m = await doModelo(b.chave)
    if (!m) return NextResponse.json({ ok: false, erro: 'Máquina não está mais no estoque.' }, { status: 404 })
    if (b.arquivo) {
      const x = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(b.arquivo)
      if (!x) return NextResponse.json({ ok: false, erro: 'Mande uma foto JPG, PNG ou WEBP.' }, { status: 400 })
      const buf = Buffer.from(x[2], 'base64')
      if (buf.length > 8_000_000) return NextResponse.json({ ok: false, erro: 'Foto grande demais (até 8 MB).' }, { status: 400 })
      return NextResponse.json({ ok: true, foto: await trocarFotoModelo(m, { arquivo: buf, tipo: x[1] }) })
    }
    if (!/^https?:\/\//.test(String(b.url || ''))) return NextResponse.json({ ok: false, erro: 'Foto inválida.' }, { status: 400 })
    return NextResponse.json({ ok: true, foto: await trocarFotoModelo(m, { url: b.url, miniatura: b.miniatura }) })
  } catch (e) { return falha(e) }
}
