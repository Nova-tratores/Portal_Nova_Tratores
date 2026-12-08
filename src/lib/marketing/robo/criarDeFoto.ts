// =============================================================================
// "Criar post" → "Tenho uma foto" (03/12/2026, guia do Conteúdo, Fase 2). A equipe manda a foto; a IA escreve o texto
// olhando a foto; a arte usa a FOTO REAL (modelo "faixa": foto em cima, bloco de cor com o texto embaixo — nada escuro
// por cima da máquina). Etiquetas pela origem: foto com pessoas → Gente real = Sim.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { ideiaParaFoto } from './ideia'
import { jsonPelaReserva } from './reserva'
import { guardarCena, type Camadas } from './camadas'
import { clarearFoto } from './cena'
import sharp from 'sharp'
import { notaDaRevisao, pecasRevisadas } from './diretorArte'
import { PALETAS_EM_ORDEM } from './paletas'
import { TIPOS_POST } from '../redes/etiquetas'
import type { RedeId } from '../redes/redes'

type Etapa = 'texto' | 'foto' | 'cena' | 'conferindo'

/** 07/12/2026 (José: "tirar uma foto dos mecânicos, subir e a IA editá-la"): tratamento de fotógrafo, sem inventar nada
 *  (gente e lugar continuam os mesmos): endireita pelo EXIF, clareia se estiver escura e dá um leve realce de cor e nitidez. */
export async function tratarFoto(bytes: Buffer): Promise<Buffer> {
  const reta = await sharp(bytes, { failOn: 'none' }).rotate().toBuffer()
  const clara = await clarearFoto(reta).catch(() => reta)
  return sharp(clara).modulate({ saturation: 1.07 }).sharpen({ sigma: 0.6 }).jpeg({ quality: 92 }).toBuffer()
}

export async function gerarPostDeFoto(o: { foto: string; tema?: string; dia: string; hora: string; formato: 'story' | 'feed' | 'reels'; etapa?: (e: Etapa) => unknown }): Promise<string> {
  if (!/^https:\/\//.test(o.foto)) throw new Error('Mande a foto primeiro.')
  await o.etapa?.('foto')
  const r = await fetch(o.foto, { signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`não consegui abrir a foto (HTTP ${r.status})`)
  const bytes = Buffer.from(await r.arrayBuffer())
  // o que tem na foto: gente real? que tipo de post? (para as etiquetas já virem certas)
  const tipos = TIPOS_POST.map((t) => t.id)
  const olhar = await jsonPelaReserva<{ tem_pessoas: boolean; tipo: string }>({
    nome: 'foto_post', imagem: o.foto,
    pedido: `Foto para um post de concessionária de tratores. tem_pessoas: aparece gente de verdade (rosto ou corpo)? tipo: o tipo do post, um destes: ${tipos.join(', ')}.`,
    molde: { type: 'object', properties: { tem_pessoas: { type: 'boolean' }, tipo: { type: 'string', enum: tipos } }, required: ['tem_pessoas', 'tipo'], additionalProperties: false },
  }).catch(() => ({ tem_pessoas: false, tipo: 'bastidor' }))
  await o.etapa?.('texto')
  const formato = o.formato === 'story' ? 'story' : 'feed'
  const ideia = await ideiaParaFoto(o.foto, (o.tema || '').trim().slice(0, 400), formato)
  await o.etapa?.('cena')
  const camadas: Camadas = {
    cena: await guardarCena(await tratarFoto(bytes)), data: null, titulo: ideia.arte_titulo, frase: ideia.arte_frase, destaque: ideia.arte_destaque || '',
    paleta: PALETAS_EM_ORDEM[Math.floor(Math.random() * PALETAS_EM_ORDEM.length)], posicao: 'alto', estilo: 'faixa', foto_url: o.foto, encaixe: 'inteira',
  }
  await o.etapa?.('conferindo')
  const story = formato === 'story'
  // 04/12/2026: diretor de arte (foto da equipe: faixa ou quadro, sempre inteira)
  const rev = await pecasRevisadas(camadas, { formato, legenda: ideia.legenda, assunto: o.tema || ideia.titulo, estilos: ['faixa', 'quadro'] })
  const pecas = rev.pecas
  Object.assign(camadas, rev.camadas)
  const redes: RedeId[] = story ? [] : ['instagram', 'facebook']
  const midia: Record<string, string> = { feed: pecas.feed, vertical: pecas.vertical, ...(pecas.video && !story ? { video: pecas.video } : {}), ...(story ? { stories: 'instagram,facebook' } : {}) }
  const { data: p, error } = await sb.from('site_posts').insert({
    titulo: ideia.titulo.slice(0, 120), legenda: `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.slice(0, 5000),
    redes, formato: story ? 'story' : 'feed', midia, quando: new Date(`${o.dia}T${o.hora}:00-03:00`).toISOString(), status: 'ideia', resultado: {},
    notas: [notaDaRevisao(rev.revisao), `Feito pelo "Criar post" a partir de uma foto da equipe.`, ideia.confirmar.length ? `Conferir:\n${ideia.confirmar.map((c) => `- ${c}`).join('\n')}` : ''].filter(Boolean).join('\n\n'),
    arte: camadas, etiqueta_tipo: olhar.tipo, gente_real: olhar.tem_pessoas, gancho: 'outro', criado_por: 'Robô de posts', atualizado_por: 'Robô de posts',
  }).select('id').single()
  if (error) throw new Error(`criar o post: ${error.message}`)
  if (o.formato === 'reels') {
    try { const { animarPost } = await import('./animacao'); await animarPost(String(p.id)) } catch (e) { console.warn('[criar] animação falhou, ficou foto:', (e as Error).message) }
  }
  return String(p.id)
}
