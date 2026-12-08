// =============================================================================
// Arte em camadas (26/11/2026, José: "entregar o resultado em camada, de forma que qualquer coisa conseguimos editar
// o post lá no módulo de marketing"). O post guarda em site_posts.arte:
//   cena (imagem de fundo pronta) + textos + paleta + posição + modelo  →  as peças finais são só o "achatado".
// Para TODAS as redes (José: "tem que gerar para todas as redes"): feed 1080×1350, em pé 1080×1920 e o vídeo
// em pé de 8 s (TikTok e Shorts só aceitam vídeo). Editar texto/cor/posição/modelo redesenha sem custo de IA.
// "Nova cena" pede outra imagem à IA (centavos).
// =============================================================================
import sharp from 'sharp'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { arteDoPost } from './arte'
import { ESTILOS, PALETAS, type Camadas, type Estilo, type Paleta } from './paletas'
import { montarCena } from './cena'
import { montarConceito } from './conceito'
import { videoDaArte } from './video'
import { arteMolde } from './molde'

export type { Camadas }

const BALDE = 'site-produtos'
const txt = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/** Confere o que veio da tela (nunca confia no navegador). */
export function limparCamadas(b: Partial<Camadas>, base: Camadas): Camadas {
  const paleta = (Object.keys(PALETAS) as Paleta[]).includes(b.paleta as Paleta) ? (b.paleta as Paleta) : base.paleta
  const estilo = (Object.keys(ESTILOS) as Estilo[]).includes(b.estilo as Estilo) ? (b.estilo as Estilo) : base.estilo || 'cena'
  const data = b.data === null ? null : b.data ? { nome: txt(b.data.nome, 40), dia: txt(b.data.dia, 5) } : base.data
  const frase = 'frase' in b ? txt(b.frase, 140) : base.frase
  let destaque = 'destaque' in b ? txt(b.destaque, 80) : base.destaque
  if (destaque && !frase.includes(destaque)) destaque = ''
  return {
    ...base,
    data: data && data.nome ? data : null,
    titulo: 'titulo' in b ? txt(b.titulo, 60) || base.titulo : base.titulo,
    frase, destaque, paleta, estilo,
    posicao: b.posicao === 'baixo' ? 'baixo' : b.posicao === 'alto' ? 'alto' : base.posicao,
  }
}

const baixar = async (url: string) => Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(30_000) })).arrayBuffer())

/** Desenha uma peça (JPG): 1350 = feed, 1920 = em pé. `fundo` evita baixar a cena de novo. */
export async function desenhar(c: Camadas, altura: 1350 | 1920 = 1350, fundo?: Buffer): Promise<Buffer> {
  const f = fundo || await baixar(c.cena)
  if (c.molde) return desenharMolde(c, altura, f)
  // 30/11/2026: a conferência do modo conceito manda o PNG cru da IA; marcado como JPG, a cena saía preta
  const tipo = f[0] === 0x89 && f[1] === 0x50 ? 'image/png' : 'image/jpeg'
  const png = await arteDoPost({
    layout: 'cena', foto: `data:${tipo};base64,${f.toString('base64')}`, altura,
    data: c.data || undefined, titulo: c.titulo, frase: c.frase, destaque: c.destaque || undefined,
    paleta: c.paleta, posicao: c.posicao, estilo: c.estilo || 'cena',
    ...(c.encaixe === 'inteira' ? { encaixe: 'inteira' as const, fundoFoto: await fundoDaFoto(f) } : {}),
  })
  return sharp(png).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
}

/** 07/12/2026 (moldes novos, José aprovou): fino + forte saem do título/destaque da ideia quando o molde não traz.
 *  Ex.: título "Tirou a capa do cardã?" + destaque "enrola a roupa em segundos" → fino = pergunta, forte = resposta. */
export type Caixa = { x: number; y: number; w: number; h: number }   // frações 0..1 da foto

/** 07/12/2026: onde está a máquina principal na foto (Claude Haiku, ~1 centavo, 1 vez por arte; fica em molde.caixa).
 *  Cor não serve: a tela da estufa é tão vermelha quanto o trator (teste do post do cardã). Falhou: null (corta no centro). */
export async function caixaDaMaquina(f: Buffer): Promise<Caixa | null> {
  try {
    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    const img = await sharp(f, { failOn: 'none' }).rotate().resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: 80 }).toBuffer()
    const r = await new Anthropic().messages.create({
      model: process.env.MARKETING_IA_MODELO_BARATO || 'claude-haiku-5-5', max_tokens: 300,
      output_config: { format: { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['x', 'y', 'w', 'h'], properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } } } } },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.toString('base64') } },
        { type: 'text', text: 'Caixa da MÁQUINA AGRÍCOLA principal desta foto (trator e o implemento engatado nele, ou o implemento sozinho), em frações de 0 a 1 da largura/altura: x,y = canto superior esquerdo; w,h = largura e altura. Ignore estufas, galpões, pessoas sozinhas e o fundo.' },
      ] }],
    } as never) as { content: { type: string; text?: string }[] }
    const c = JSON.parse(r.content.find((b) => b.type === 'text')?.text || '{}') as Caixa
    const ok = [c.x, c.y, c.w, c.h].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) && c.w > 0.02 && c.h > 0.02
    return ok ? c : null
  } catch (e) { console.warn('[molde] caixa da máquina:', (e as Error).message.slice(0, 160)); return null }
}

/** Recorta a foto no tamanho pedido CENTRADO NA MÁQUINA (caixa do Haiku). Máquina pequena (foto aérea, de longe):
 *  aproxima até ela ocupar boa parte do quadro (José: "implemento pequeno não pode"), sem passar de 2,2× de zoom.
 *  Sem caixa: corta no centro (o "attention" do sharp escolhia as estufas). */
async function cortarNaMaquina(f: Buffer, w: number, h: number, caixa?: Caixa | null): Promise<Buffer> {
  const img = sharp(f, { failOn: 'none' }).rotate()
  if (!caixa) return img.resize(w, h, { fit: 'cover', position: 'centre' }).jpeg({ quality: 92 }).toBuffer()
  const meta = await img.metadata()
  const W = meta.autoOrient?.width || meta.width || 1, H = meta.autoOrient?.height || meta.height || 1
  const a = w / h
  // maior recorte possível na proporção pedida
  let cw = Math.min(W, H * a), ch = cw / a
  // zoom: a máquina tem que ocupar ~60% da largura do quadro (ou ~70% da altura), sem cortar a máquina e sem passar de 2,2×
  const mw = caixa.w * W, mh = caixa.h * H
  const alvo = Math.max(mw / 0.6, (mh / 0.7) * a, cw / 2.2)
  if (alvo < cw) { cw = alvo; ch = cw / a }
  if (ch < mh * 1.08) { ch = Math.min(H, mh * 1.08); cw = Math.min(W, ch * a); ch = cw / a }
  const cx = (caixa.x + caixa.w / 2) * W, cy = (caixa.y + caixa.h / 2) * H
  const left = Math.round(Math.max(0, Math.min(W - cw, cx - cw / 2))), top = Math.round(Math.max(0, Math.min(H - ch, cy - ch / 2)))
  return img.extract({ left, top, width: Math.max(1, Math.min(Math.round(cw), W - left)), height: Math.max(1, Math.min(Math.round(ch), H - top)) })
    .resize(w, h, { fit: 'cover' }).jpeg({ quality: 92 }).toBuffer()
}

async function desenharMolde(c: Camadas, altura: 1350 | 1920, f: Buffer): Promise<Buffer> {
  const m = c.molde!
  const maiuscula = (t: string) => t ? t[0].toUpperCase() + t.slice(1) : t
  const temDestaque = !!c.destaque && c.destaque.length <= 38 && c.destaque.toLowerCase() !== c.titulo.toLowerCase()
  const forte = m.forte ?? (temDestaque ? maiuscula(c.destaque) : c.titulo)
  const fino = m.fino ?? (temDestaque ? c.titulo : '')
  const uri = (b: Buffer) => `data:image/jpeg;base64,${b.toString('base64')}`
  const meta = await sharp(f, { failOn: 'none' }).metadata()
  const prop = (meta.width || 1) / (meta.height || 1)
  let foto = uri(await sharp(f, { failOn: 'none' }).rotate().jpeg({ quality: 92 }).toBuffer())
  let proporcao: number | undefined
  if (m.tipo === 'story' && prop > 0.8) {
    // story com foto deitada: quadro grande em cima, recortado EM VOLTA da máquina (José: "implemento pequeno não pode")
    const hFoto = Math.round(altura * 0.57)
    foto = uri(await cortarNaMaquina(f, 1080, hFoto, m.caixa))
    proporcao = 1080 / hFoto
  } else if (altura === 1920 && prop > 0.8 && m.tipo !== 'story') {
    // peça em pé de post de feed: corte centrado na máquina
    foto = uri(await cortarNaMaquina(f, 1080, 1920, m.caixa))
  } else if (altura === 1350 && prop > 1.1 && m.tipo !== 'story') {
    foto = uri(await cortarNaMaquina(f, 1080, 1350, m.caixa))
  }
  const png = await arteMolde({
    molde: m.tipo, altura, foto, proporcao, fundoStory: m.fundoStory, fino, forte, chapeu: m.chapeu || (c.data ? `${c.data.dia} · ${c.data.nome}` : undefined),
    selo: m.selo, ficha: m.ficha, tag: m.tag || (c.data ? `${c.data.nome} · ${c.data.dia}` : undefined),
  })
  return sharp(png).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
}

/** 04/12/2026: o que vai atrás da foto inteira. Borda lisa (foto de catálogo) = a cor da borda, a foto parece
 *  "sair" do fundo; borda variada (foto de campo) = a própria foto desfocada e escurecida (sem faixa vazia). */
async function fundoDaFoto(f: Buffer): Promise<string> {
  const N = 48
  const { data } = await sharp(f, { failOn: 'none' }).rotate().resize(N, N, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const borda: number[][] = []
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (x > 1 && x < N - 2 && y > 1 && y < N - 2) continue
    const i = (y * N + x) * 3
    borda.push([data[i], data[i + 1], data[i + 2]])
  }
  const media = [0, 1, 2].map((k) => borda.reduce((s, p) => s + p[k], 0) / borda.length)
  const desvio = Math.sqrt(borda.reduce((s, p) => s + [0, 1, 2].reduce((t, k) => t + (p[k] - media[k]) ** 2, 0) / 3, 0) / borda.length)
  if (desvio < 16) return `#${media.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  const borrado = await sharp(f, { failOn: 'none' }).rotate().resize(360).blur(18).modulate({ brightness: 0.55 }).jpeg({ quality: 70 }).toBuffer()
  return `data:image/jpeg;base64,${borrado.toString('base64')}`
}

async function subir(pasta: string, arq: Buffer, tipo: 'image/jpeg' | 'video/mp4' = 'image/jpeg') {
  const caminho = `posts/robo/${pasta}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${tipo === 'video/mp4' ? 'mp4' : 'jpg'}`
  const up = await sb.storage.from(BALDE).upload(caminho, arq, { contentType: tipo, cacheControl: '31536000', upsert: false })
  if (up.error) throw new Error(`guardar o arquivo: ${up.error.message}`)
  return sb.storage.from(BALDE).getPublicUrl(caminho).data.publicUrl
}

/** Guarda a cena (PNG da IA) como JPG e devolve a URL. */
export const guardarCena = async (png: Buffer) => subir('cenas', await sharp(png).jpeg({ quality: 90 }).toBuffer())

export type Pecas = { feed: string; vertical: string; video?: string }

/** Gera e guarda as peças de todas as redes. Se o vídeo falhar, as imagens valem do mesmo jeito. */
export async function gerarPecas(c: Camadas): Promise<Pecas & { erroVideo?: string }> {
  const fundo = await baixar(c.cena)
  const [feed, vertical] = await Promise.all([desenhar(c, 1350, fundo), desenhar(c, 1920, fundo)])
  const [uFeed, uVertical] = await Promise.all([subir('artes', feed), subir('artes', vertical)])
  // 08/12/2026 (José: "não precisa gerar vídeos a partir de imagens"): só com MARKETING_VIDEO_DA_ARTE=on
  if (process.env.MARKETING_VIDEO_DA_ARTE !== 'on') return { feed: uFeed, vertical: uVertical }
  try {
    return { feed: uFeed, vertical: uVertical, video: await subir('videos', await videoDaArte(vertical), 'video/mp4') }
  } catch (e) {
    console.warn('[robo] vídeo do post:', (e as Error).message)
    return { feed: uFeed, vertical: uVertical, erroVideo: (e as Error).message }
  }
}

/** Redesenha todas as peças e grava as camadas no post. Devolve as URLs novas. */
export async function salvarArte(postId: string, c: Camadas, por: string): Promise<Pecas & { erroVideo?: string }> {
  const pecas = await gerarPecas(c)
  const { data: atual } = await sb.from('site_posts').select('midia').eq('id', postId).maybeSingle()
  const midia: Record<string, string> = { ...((atual as { midia?: Record<string, string> } | null)?.midia || {}), feed: pecas.feed, vertical: pecas.vertical }
  if (pecas.video) midia.video = pecas.video
  const { error } = await sb.from('site_posts').update({ arte: c, midia, atualizado_em: new Date().toISOString(), atualizado_por: por }).eq('id', postId)
  if (error) throw new Error(/arte/.test(error.message) ? 'Rode sql/marketing-arte-camadas.sql no projeto do portal.' : error.message)
  return pecas
}

/** Pede outra cena à IA (mesmo trator; `pedido` muda o cenário se vier). Não salva: devolve as camadas novas. */
export async function novaCena(c: Camadas, pedido?: string): Promise<Camadas> {
  let base: Buffer | null = null
  let modelo = ''
  if (c.foto_id) {
    const { data } = await sb.from('mkt_fotos').select('url, modelo').eq('id', c.foto_id).maybeSingle()
    if (data) { base = await baixar((data as { url: string }).url); modelo = (data as { modelo?: string | null }).modelo || '' }
  }
  if (!base && c.foto_url) base = await baixar(c.foto_url).catch(() => null)   // 30/11: foto da web
  if (base && c.foto_espelhada) base = await sharp(base, { failOn: 'none' }).rotate().flop().png().toBuffer()
  if (!base) throw new Error('Não achei a foto do trator que gerou esta cena (ela foi apagada do Banco de fotos?).')
  const texto = (pedido || '').trim() || c.cena_pedido || 'A realistic Brazilian farm scene in natural light.'
  // 30/11/2026: modo conceito = pedido com o nome do modelo + foto de molde, e o Claude confere (robo/conceito.ts)
  const png = c.cena_modo === 'conceito' && c.cena_transformacao
    ? (await montarConceito(base, texto, c.cena_transformacao, c.cena_sacada || '', modelo, (png) => desenhar(c, 1350, png))).png
    : await montarCena(base, texto, (c.estilo || 'cena') === 'cena' ? c.posicao : 'alto')
  return { ...c, cena: await guardarCena(png), cena_pedido: texto.slice(0, 1000) }
}
