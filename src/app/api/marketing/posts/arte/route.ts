// Editar a arte em camadas de um post (26/11/2026). Ver lib/marketing/robo/camadas.ts.
// POST { id, camadas, previa: true }      → devolve a imagem (JPG) sem gravar nada (para a prévia da tela)
// POST { id, camadas }                    → redesenha, grava a arte nova no post e devolve { url, arte }
// POST { id, novaCena: true, pedido? }    → pede outra cena à IA (mesmo trator), grava e devolve { url, arte }
import { NextResponse } from 'next/server'
import { guardarSite, sb } from '@/lib/marketing/redes/server'
import { caixaDaMaquina, desenhar, guardarCena, limparCamadas, novaCena, salvarArte, type Camadas } from '@/lib/marketing/robo/camadas'
import { tratarFoto } from '@/lib/marketing/robo/criarDeFoto'
import { revisarArte } from '@/lib/marketing/robo/diretorArte'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // nova cena (~30 s) + feed + em pé + vídeo (~20 s)

const podeEditar = (u: { isAdmin: boolean; modulos: string[] }) =>
  u.isAdmin || u.modulos.includes('marketing') || u.modulos.includes('marketing:conteudo:editar')

export async function POST(req: Request) {
  const g = await guardarSite(req, 'conteudo', true)
  if (g.resposta) return g.resposta
  if (!podeEditar(g.user)) return NextResponse.json({ ok: false, erro: 'sem permissão' }, { status: 403 })
  const b = ((await req.json().catch(() => null)) || {}) as { id?: string; camadas?: Partial<Camadas>; previa?: boolean; novaCena?: boolean; pedido?: string; revisar?: boolean; trocarFoto?: string }
  const id = String(b.id || '')
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ ok: false, erro: 'post inválido' }, { status: 400 })

  const { data, error } = await sb.from('site_posts').select('arte, titulo, legenda, redes').eq('id', id).maybeSingle()
  if (error) return NextResponse.json({ ok: false, erro: /arte/.test(error.message) ? 'Rode sql/marketing-arte-camadas.sql no projeto do portal.' : error.message }, { status: 503 })
  const base = (data as { arte?: Camadas | null } | null)?.arte
  if (!base?.cena) return NextResponse.json({ ok: false, erro: 'Este post não tem arte em camadas (só os posts do robô têm).' }, { status: 404 })
  const por = g.user.nome || g.user.email || 'Portal'

  try {
    let c = limparCamadas(b.camadas || {}, base)
    if (b.previa) {
      const jpg = await desenhar(c)
      return new NextResponse(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } })
    }
    // 04/12/2026 (José: edição à mão "com aprovação do designer"): toda arte guardada passa pelo diretor de arte,
    // que dá a nota, os problemas e as dicas (aparece no quadro "Revisão do designer"; não trava: quem segura são as aprovações)
    const post = data as { titulo?: string; legenda?: string | null; redes?: string[] | null }
    const rever = (x: Camadas) => revisarArte(x, { formato: post.redes?.length ? 'feed' : 'story', legenda: post.legenda || '', assunto: post.titulo || '' })
    if (b.revisar) {
      const revisao = await rever(base)
      const arte = { ...base, revisao }
      await sb.from('site_posts').update({ arte }).eq('id', id)
      return NextResponse.json({ ok: true, arte, revisao })
    }
    if (b.novaCena) c = await novaCena(c, String(b.pedido || '').slice(0, 600))
    // 08/12/2026 (José: "deixa a gente conseguir trocar a imagem por uma nossa que a gente tirar ou do banco, aí
    // automaticamente você edita ela e deixa tratada para o post"): trata (luz, cor, nitidez; sem inventar nada) e redesenha
    if (b.trocarFoto) {
      if (!/^[0-9a-f-]{36}$/.test(b.trocarFoto)) return NextResponse.json({ ok: false, erro: 'foto inválida' }, { status: 400 })
      const { data: f } = await sb.from('mkt_fotos').select('url, usada_em').eq('id', b.trocarFoto).maybeSingle()
      const foto = f as { url: string; usada_em: number | null } | null
      if (!foto) return NextResponse.json({ ok: false, erro: 'Essa foto não está mais no Banco de fotos.' }, { status: 404 })
      const r = await fetch(foto.url, { signal: AbortSignal.timeout(30_000) })
      if (!r.ok) throw new Error(`não consegui baixar a foto (${r.status})`)
      const tratada = await tratarFoto(Buffer.from(await r.arrayBuffer()))
      const caixa = c.molde ? await caixaDaMaquina(tratada).catch(() => null) : null
      c = { ...c, foto_id: b.trocarFoto, foto_url: undefined, foto_espelhada: undefined, cena_pedido: undefined, cena: await guardarCena(tratada),
        ...(c.molde ? { molde: { ...c.molde, caixa } } : {}) }
      await sb.from('mkt_fotos').update({ usada_em: (foto.usada_em || 0) + 1 }).eq('id', b.trocarFoto)
    }
    c = { ...c, revisao: await rever(c) }
    const pecas = await salvarArte(id, c, por)
    return NextResponse.json({ ok: true, url: pecas.feed, pecas, arte: c, revisao: c.revisao, aviso: pecas.erroVideo ? `As imagens ficaram prontas, mas o vídeo falhou: ${pecas.erroVideo}` : undefined })
  } catch (e) {
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 })
  }
}
