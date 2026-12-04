// =============================================================================
// Publicar um post do calendário direto no Instagram e no Facebook (30/11/2026, José: "deixei para as 17 horas mas
// não postou?" / "deixa um botão para postar imediatamente"). Até aqui o portal só LIA a Meta; a tela dizia "sai
// sozinho" mas nada publicava. As contas ligadas já têm instagram_content_publish e pages_manage_posts.
//
// Instagram (Content Publishing API): cria o contêiner (foto: image_url; Reels: video_url e espera ficar pronto),
// publica (media_publish), pega o link (permalink) e, se houver, põe o primeiro comentário.
// Facebook: token da página → /photos (foto) ou /videos (vídeo).
// Grava em site_posts.resultado[rede] = { ok, link, em, id } ou { ok:false, erro } e acerta o status.
// TikTok e YouTube continuam pelo celular (sem conta ligada).
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { APROVADORES, MIN_APROVACOES, faltamDoPost } from './aprovacao'
import { storiesDe, chaveStories, ehChaveStories, type ChaveStories, type Midia } from '@/lib/marketing/redes/redes'

const VERSAO = process.env.META_GRAPH_VERSION || 'v23.0'
type Linha = Record<string, unknown>
type Res = { ok: boolean; link?: string | null; em?: string; id?: string; erro?: string | null; manual?: boolean }
export const REDES_DA_META = ['instagram', 'facebook'] as const
type RedeMeta = typeof REDES_DA_META[number]
/** Onde publicar: feed da rede ou Stories dela (01/12/2026). */
export type Alvo = RedeMeta | ChaveStories
export const ehAlvo = (x: unknown): x is Alvo => (REDES_DA_META as readonly string[]).includes(String(x)) || ehChaveStories(x)
const redeDo = (a: Alvo): RedeMeta => a.replace('_stories', '') as RedeMeta
/** Todos os destinos marcados no post: as redes (feed) + os Stories escolhidos. */
function alvosDo(p: Linha): { todos: string[]; meta: Alvo[] } {
  const st = storiesDe(p.midia as Midia).map(chaveStories)
  const todos = [...((p.redes || []) as string[]), ...st]
  return { todos, meta: todos.filter(ehAlvo) }
}

const host = (tok: string) => (tok.startsWith('IG') ? 'https://graph.instagram.com' : 'https://graph.facebook.com')
async function g(metodo: 'GET' | 'POST', caminho: string, params: Record<string, string>, tok: string): Promise<Linha> {
  const u = new URL(`${host(tok)}/${VERSAO}/${caminho}`)
  const corpo = new URLSearchParams({ ...params, access_token: tok })
  if (metodo === 'GET') for (const [k, v] of corpo) u.searchParams.set(k, v)
  const r = await fetch(u, { method: metodo, body: metodo === 'POST' ? corpo : undefined, cache: 'no-store', signal: AbortSignal.timeout(120_000) })
  const j = (await r.json().catch(() => ({}))) as Linha & { error?: { message?: string; error_user_msg?: string } }
  if (!r.ok || j.error) throw new Error(j.error?.error_user_msg || j.error?.message || `HTTP ${r.status}`)
  return j
}
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** O texto que vai para a rede: o ajustado dela, senão o texto único, com as hashtags no fim. */
function textoDaRede(p: Linha, rede: RedeMeta): string {
  const base = String(((p.textos || {}) as Record<string, string>)[rede] || p.legenda || '').trim()
  return p.hashtags ? `${base}\n\n${p.hashtags}` : base
}

async function postarInstagram(p: Linha, conta: { conta_id: string; token: string }): Promise<Res> {
  const midia = (p.midia || {}) as Record<string, string | undefined>
  const video = (p.formato === 'reels' || p.formato === 'video' || !midia.feed) ? midia.video : undefined
  const legenda = textoDaRede(p, 'instagram').slice(0, 2200)
  if (!video && !midia.feed) throw new Error('falta a arte do feed (ou o vídeo)')
  const cont = await g('POST', `${conta.conta_id}/media`, video
    ? { media_type: 'REELS', video_url: video, caption: legenda, share_to_feed: 'true' }
    : { image_url: midia.feed!, caption: legenda }, conta.token)
  const criacao = String(cont.id)
  // foto fica pronta na hora; vídeo a Meta processa (até ~3 min)
  for (let i = 0; i < (video ? 36 : 6); i++) {
    const s = await g('GET', criacao, { fields: 'status_code,status' }, conta.token)
    if (s.status_code === 'FINISHED') break
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`a Meta recusou o arquivo: ${s.status || s.status_code}`)
    await esperar(5000)
  }
  const pub = await g('POST', `${conta.conta_id}/media_publish`, { creation_id: criacao }, conta.token)
  const id = String(pub.id)
  const link = await g('GET', id, { fields: 'permalink' }, conta.token).then((x) => String(x.permalink || '') || null).catch(() => null)
  if (p.primeiro_comentario) await g('POST', `${id}/comments`, { message: String(p.primeiro_comentario).slice(0, 2200) }, conta.token).catch((e) => console.warn('[publicar] comentário:', (e as Error).message))
  return { ok: true, id, link, em: new Date().toISOString() }
}

/** Stories: a arte em pé (1080×1920); sem ela, o vídeo; por último a do feed. Story não leva texto. */
function midiaDoStory(p: Linha): { imagem?: string; video?: string } {
  const m = (p.midia || {}) as Record<string, string | undefined>
  if (m.vertical) return { imagem: m.vertical }
  if (m.video) return { video: m.video }
  if (m.feed) return { imagem: m.feed }
  throw new Error('falta a arte em pé (story)')
}

async function storyInstagram(p: Linha, conta: { conta_id: string; token: string }): Promise<Res> {
  const { imagem, video } = midiaDoStory(p)
  const cont = await g('POST', `${conta.conta_id}/media`, video ? { media_type: 'STORIES', video_url: video } : { media_type: 'STORIES', image_url: imagem! }, conta.token)
  const criacao = String(cont.id)
  for (let i = 0; i < (video ? 36 : 6); i++) {
    const s = await g('GET', criacao, { fields: 'status_code,status' }, conta.token)
    if (s.status_code === 'FINISHED') break
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`a Meta recusou o arquivo: ${s.status || s.status_code}`)
    await esperar(5000)
  }
  const pub = await g('POST', `${conta.conta_id}/media_publish`, { creation_id: criacao }, conta.token)
  const id = String(pub.id)
  const link = await g('GET', id, { fields: 'permalink' }, conta.token).then((x) => String(x.permalink || '') || null).catch(() => null)
  return { ok: true, id, link, em: new Date().toISOString() }
}

async function storyFacebook(p: Linha, conta: { conta_id: string; token: string }): Promise<Res> {
  const { imagem } = midiaDoStory(p)
  if (!imagem) throw new Error('Story em vídeo no Facebook ainda é pelo celular')
  const pg = await g('GET', conta.conta_id, { fields: 'access_token' }, conta.token)
  const tok = String(pg.access_token || conta.token)
  // a foto sobe sem aparecer no feed (published=false) e vira story
  const foto = await g('POST', `${conta.conta_id}/photos`, { url: imagem, published: 'false' }, tok)
  const r = await g('POST', `${conta.conta_id}/photo_stories`, { photo_id: String(foto.id) }, tok)
  const id = String(r.post_id || foto.id)
  return { ok: true, id, link: `https://www.facebook.com/stories/${conta.conta_id}`, em: new Date().toISOString() }
}

async function postarFacebook(p: Linha, conta: { conta_id: string; token: string }): Promise<Res> {
  const midia = (p.midia || {}) as Record<string, string | undefined>
  const pg = await g('GET', conta.conta_id, { fields: 'access_token' }, conta.token)
  const tok = String(pg.access_token || conta.token)
  const texto = textoDaRede(p, 'facebook').slice(0, 5000)
  const video = (p.formato === 'reels' || p.formato === 'video' || !midia.feed) ? midia.video : undefined
  if (!video && !midia.feed) throw new Error('falta a arte do feed (ou o vídeo)')
  const r = video
    ? await g('POST', `${conta.conta_id}/videos`, { file_url: video, description: texto }, tok)
    : await g('POST', `${conta.conta_id}/photos`, { url: midia.feed!, message: texto }, tok)
  const id = String(r.post_id || r.id)
  return { ok: true, id, link: `https://www.facebook.com/${id}`, em: new Date().toISOString() }
}

/** Publica agora nas redes da Meta marcadas no post (ou só em `so`). Devolve o resultado de cada rede. */
export async function publicarAgora(postId: string, so?: Alvo[]): Promise<{ resultado: Record<string, Res>; status: string }> {
  const { data: p, error } = await sb.from('site_posts').select('*').eq('id', postId).maybeSingle()
  if (error) throw new Error(error.message)
  if (!p) throw new Error('Post não encontrado.')
  const post = p as Linha
  if (post.etiqueta_tipo === 'promocao' && !post.aprovado_em) throw new Error('Post de preço ou condição: alguém precisa aprovar antes de postar.')
  // 04/12/2026: nenhum post sai sem as aprovações (lib/marketing/redes/aprovacao.ts). Sem a coluna (SQL não rodou) não trava.
  if ('aprovacoes' in post && faltamDoPost(post)) throw new Error(`Faltam aprovações: precisa de ${MIN_APROVACOES} (${APROVADORES.map((x) => x.nome).join(', ')}) antes de sair.`)
  const { todos: todas, meta } = alvosDo(post)
  const redes = meta.filter((x) => !so || so.includes(x))
  const resultado = { ...((post.resultado || {}) as Record<string, Res>) }
  const pendentes = redes.filter((x) => !resultado[x]?.ok)
  if (!pendentes.length) throw new Error(redes.length ? 'Já saiu nessas redes.' : 'Marque Instagram ou Facebook em "Onde vai sair".')
  const { data: contas } = await sb.from('site_redes_contas').select('rede, conta_id, token').in('rede', [...new Set(pendentes.map(redeDo))])
  for (const alvo of pendentes) {
    const c = (contas || []).find((x) => x.rede === redeDo(alvo)) as { conta_id: string; token: string } | undefined
    if (!c?.token || !c.conta_id) { resultado[alvo] = { ok: false, erro: 'conta não ligada', em: new Date().toISOString() }; continue }
    try {
      resultado[alvo] = alvo === 'instagram' ? await postarInstagram(post, c) : alvo === 'facebook' ? await postarFacebook(post, c)
        : alvo === 'instagram_stories' ? await storyInstagram(post, c) : await storyFacebook(post, c)
    }
    catch (e) { resultado[alvo] = { ok: false, erro: (e as Error).message.slice(0, 300), em: new Date().toISOString() }; console.warn(`[publicar] ${alvo}:`, (e as Error).message) }
  }
  const saiu = todas.filter((x) => resultado[x]?.ok).length
  const status = saiu && saiu === todas.length ? 'publicado' : saiu ? 'parcial' : 'erro'
  const up = await sb.from('site_posts').update({ resultado, status, atualizado_em: new Date().toISOString() }).eq('id', postId)
  if (up.error) throw new Error(up.error.message)
  await avisarQuemPediu(post, pendentes, resultado)
  return { resultado, status }
}

// 30/11/2026 (José: "quando postar, gera um aviso que só toca uma vez na cara do José Ortiz apenas"): notificação no
// portal (a "ilha" mostra uma vez na tela e guarda no sino) só para ele. Outro id: MARKETING_AVISO_POST_IDS (vírgulas).
const JOSE_ORTIZ = '2e388084-1295-4727-8743-4d4c29d54dd9'
async function avisarQuemPediu(post: Linha, tentou: Alvo[], resultado: Record<string, Res>) {
  const ids = (process.env.MARKETING_AVISO_POST_IDS || JOSE_ORTIZ).split(',').map((x) => x.trim()).filter(Boolean)
  const ok = tentou.filter((x) => resultado[x]?.ok), erro = tentou.filter((x) => !resultado[x]?.ok)
  const nome = (x: string) => (x.startsWith('instagram') ? 'Instagram' : 'Facebook') + (x.endsWith('_stories') ? ' (Stories)' : '')
  const titulo = ok.length ? `Post publicado no ${ok.map(nome).join(' e ')}` : `O post não saiu no ${erro.map(nome).join(' e ')}`
  const descricao = [String(post.titulo || 'Post'), erro.length && ok.length ? `Não saiu no ${erro.map(nome).join(' e ')}: ${resultado[erro[0]]?.erro || 'erro'}` : '', !ok.length ? String(resultado[erro[0]]?.erro || '') : ''].filter(Boolean).join(' · ')
  const { error } = await sb.from('portal_notificacoes').insert(ids.map((user_id) => ({
    user_id, tipo: 'site', titulo: titulo.slice(0, 200), descricao: descricao.slice(0, 1000), link: `/marketing/conteudo?post=${post.id}`,
  })))
  if (error) console.warn('[publicar] aviso:', error.message)
}

/** Agendador (a cada 2 min): publica os posts "Pronto" cuja hora chegou (até 12 h atrás; post mais velho não sai
 *  sozinho, para não publicar coisa esquecida). Pega o post antes (pronto → agendado) para dois processos não postarem
 *  o mesmo. */
export async function postarAgendados(agora = new Date()): Promise<{ resumo: string }> {
  const { data, error } = await sb.from('site_posts').select('*')
    .eq('status', 'pronto').lte('quando', agora.toISOString()).gte('quando', new Date(agora.getTime() - 12 * 3600_000).toISOString())
    .order('quando', { ascending: true }).limit(10)   // sequência de stories sai na ordem, mesmo aprovada toda de uma vez
  if (error) throw new Error(error.message)
  // 04/12/2026: post sem as aprovações espera (continua Pronto; sai na próxima rodada depois de aprovado, até 12 h)
  const daMeta = ((data || []) as Linha[]).filter((p) => !('aprovacoes' in p && faltamDoPost(p)) && alvosDo(p).meta.some((x) => !((p.resultado || {}) as Record<string, Res>)[x]?.ok))
  const feitos: string[] = []
  for (const p of daMeta) {
    const pego = await sb.from('site_posts').update({ status: 'agendado' }).eq('id', p.id as string).eq('status', 'pronto').select('id')
    if (pego.error || !pego.data?.length) continue   // outro processo pegou
    try { const r = await publicarAgora(String(p.id)); feitos.push(`${String(p.titulo).slice(0, 40)}: ${r.status}`) }
    catch (e) {
      await sb.from('site_posts').update({ status: 'erro' }).eq('id', p.id as string)
      feitos.push(`${String(p.titulo).slice(0, 40)}: ${(e as Error).message}`)
    }
  }
  return { resumo: feitos.length ? feitos.join(' | ') : 'nenhum post na hora' }
}
