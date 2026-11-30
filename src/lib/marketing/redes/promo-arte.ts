// =============================================================================
// Promoção com máquinas do estoque → arte pronta no calendário (30/11/2026, José: "quando a gente for criar uma
// promoção a gente escolhe máquinas do estoque, coloca a data e a aba Conteúdo e publicar já gera a arte").
//
// Roda em segundo plano (after) depois de gravar a promoção:
//   1. foto base: a da 1ª máquina do estoque (produtos.imagem_url); sem foto, uma de trator do Banco de fotos
//   2. cena pela IA de imagem (mesmo motor do robô de posts, ~US$ 0,06) + textos da promoção por cima
//   3. peças de todas as redes (feed, em pé e vídeo) → gravadas na promoção → post "ideia" no calendário
//      com as camadas (dá para trocar texto, cor e posição no editor do post sem pagar IA de novo)
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { montarCena, imagemPronta } from '@/lib/marketing/robo/cena'
import { gerarPecas, guardarCena, type Camadas } from '@/lib/marketing/robo/camadas'
import { WHATSAPP } from '@/lib/marketing/robo/ideia'
import { postDaPromocao } from './promo-post'

export type MaquinaEstoque = { chassi: string; modelo: string; foto: string | null; valor: number | null }

type Promo = {
  id: string; titulo: string; texto?: string | null; legenda?: string | null; inicio?: string | null; fim?: string | null
  arte_feed?: string | null; arte_vertical?: string | null; video?: string | null; redes?: string[] | null
}

const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const curto = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}`)

/** Confere a lista que veio da tela (nunca confia no navegador). */
export function limparMaquinas(v: unknown): MaquinaEstoque[] {
  if (!Array.isArray(v)) return []
  return v.slice(0, 6).map((m) => {
    const x = (m || {}) as Record<string, unknown>
    const foto = String(x.foto || '')
    return {
      chassi: String(x.chassi || '').slice(0, 60),
      modelo: String(x.modelo || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      foto: /^https:\/\//.test(foto) ? foto.slice(0, 600) : null,
      valor: Number(x.valor) > 0 ? Number(x.valor) : null,
    }
  }).filter((m) => m.modelo)
}

async function fotoBase(maquinas: MaquinaEstoque[]): Promise<{ buf: Buffer; fotoId: string | null }> {
  for (const m of maquinas) {
    if (!m.foto) continue
    try {
      const r = await fetch(m.foto, { signal: AbortSignal.timeout(30_000) })
      if (r.ok) return { buf: Buffer.from(await r.arrayBuffer()), fotoId: null }
    } catch { /* tenta a próxima */ }
  }
  // sem foto no estoque: a foto de trator mais bem avaliada e menos usada do Banco de fotos
  const { data } = await sb.from('mkt_fotos').select('id, url, nota, usada_em').contains('etiquetas', ['trator']).eq('ia_status', 'ok').order('nota', { ascending: false }).order('usada_em').limit(1)
  const f = (data || [])[0] as { id: string; url: string } | undefined
  if (!f) throw new Error('As máquinas escolhidas não têm foto e o Banco de fotos não tem foto de trator.')
  return { buf: Buffer.from(await (await fetch(f.url, { signal: AbortSignal.timeout(30_000) })).arrayBuffer()), fotoId: f.id }
}

/** Faz a arte, grava na promoção e cria (ou atualiza) o post dela no calendário. */
export async function arteDaPromocao(p: Promo, maquinas: MaquinaEstoque[], por: string): Promise<{ postId: string | null }> {
  if (!imagemPronta()) throw new Error('sem OPENAI_API_KEY: a IA de imagem não está ligada')
  const modelos = [...new Set(maquinas.map((m) => m.modelo))]
  const { buf, fotoId } = await fotoBase(maquinas)
  const cenaPedido = 'A realistic Brazilian farm in the Paranapanema valley at golden hour, the tractor parked on a clean dirt road beside green crops, '
    + 'warm natural light, inviting and premium feel, plenty of clear sky above for text. No text, no logos, no people.'
  const frase = curto(p.texto?.trim() || (modelos.length ? `${modelos.slice(0, 2).join(' e ')} com condição especial` : 'Condição especial por tempo limitado'), 120)
  const camadas: Camadas = {
    cena: await guardarCena(await montarCena(buf, cenaPedido)),
    data: p.fim ? { nome: 'Válido até', dia: ddmm(p.fim) } : null,
    titulo: curto(p.titulo.trim(), 40),
    frase,
    destaque: '',
    paleta: 'vermelho', posicao: 'alto', estilo: 'faixa',
    foto_id: fotoId, cena_pedido: cenaPedido,
  }
  const pecas = await gerarPecas(camadas)

  const legenda = (p.legenda?.trim() || [
    p.titulo.trim(),
    p.texto?.trim(),
    modelos.length ? `Máquinas da promoção: ${modelos.join(', ')}.` : '',
    p.fim ? `Condição válida até ${ddmm(p.fim)}.` : '',
    `Chame no WhatsApp ${WHATSAPP} e garanta a sua.`,
    '#NovaTratores #Mahindra #Piraju',
  ].filter(Boolean).join('\n\n')).slice(0, 5000)

  const atual = { arte_feed: pecas.feed, arte_vertical: pecas.vertical, ...(pecas.video ? { video: pecas.video } : {}), legenda }
  await sb.from('site_promocoes').update({ ...atual, atualizado_em: new Date().toISOString(), atualizado_por: por }).eq('id', p.id)
  const r = await postDaPromocao({ ...p, ...atual }, por)
  if (!('id' in r)) return { postId: null }
  // camadas no post (editar texto/cor/posição depois sem custo de IA) + o que conferir
  const notas = `Arte feita sozinha a partir da promoção (máquinas do estoque: ${maquinas.map((m) => `${m.modelo}${m.chassi ? ` · chassi ${m.chassi}` : ''}`).join('; ')}). `
    + 'Confira o texto e o preço, marque as etiquetas e peça a aprovação antes de postar.'
  const up = await sb.from('site_posts').update({ arte: camadas, notas }).eq('id', r.id)
  if (up.error && /arte/.test(up.error.message)) await sb.from('site_posts').update({ notas }).eq('id', r.id)
  return { postId: r.id }
}
