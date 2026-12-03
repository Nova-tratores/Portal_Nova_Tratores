// =============================================================================
// "Fazer a nossa versão" com arte pronta (30/11/2026, José: "a ideia é que a IA já gere uma imagem relacionada ao post
// referência com os tratores Mahindra").
//
// Roda em segundo plano (after) logo depois de criar a ideia no calendário:
//   1. a IA (Claude) OLHA a arte do concorrente + o texto e escreve a nossa versão (título, frase, legenda, cena em inglês)
//   2. escolhe uma foto de trator do Banco de fotos (os nossos Mahindra) que combine com as etiquetas da ideia
//   3. a IA de imagem monta a cena parecida com a da referência em volta do trator real (~US$ 0,06)
//   4. desenha feed, em pé e vídeo e grava no post, com as camadas (dá para mexer em texto/cor sem pagar de novo)
// A referência continua anexada no post (midia.referencia) para comparar.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { ideiaParaReferencia } from '@/lib/marketing/robo/ideia'
import { fotoInteira, montarCena } from '@/lib/marketing/robo/cena'
import { montarConceito } from '@/lib/marketing/robo/conceito'
import { fotoParecida } from '@/lib/marketing/robo/fotoParecida'
import { desenhar, gerarPecas, guardarCena, type Camadas } from '@/lib/marketing/robo/camadas'
import { PALETAS_EM_ORDEM, type Paleta } from '@/lib/marketing/robo/paletas'

type Foto = { id: string; url: string; etiquetas: string[]; usada_em: number; nota: number | null; modelo: string | null; descricao: string | null; largura: number | null }

export async function arteDaNossaVersao(postId: string, refId: string, data?: { dia: string; nome: string }): Promise<void> {
  const [{ data: post }, { data: ref }] = await Promise.all([
    sb.from('site_posts').select('id, midia, notas').eq('id', postId).maybeSingle(),
    sb.from('mkt_rivais_posts').select('username, legenda, tipo').eq('id', refId).maybeSingle(),
  ])
  if (!post || !ref) throw new Error('post ou referência sumiu')
  const r = ref as { username: string; legenda: string | null; tipo: string | null }
  const { data: quem } = await sb.from('mkt_rivais').select('nome').eq('username', r.username).maybeSingle()
  const midia = ((post as { midia?: Record<string, string> | null }).midia || {}) as Record<string, string>

  const ideia = await ideiaParaReferencia({ marca: (quem as { nome?: string } | null)?.nome || `@${r.username}`, legenda: r.legenda, tipo: r.tipo, imagem: midia.referencia || null }, data ? { extra: `Este post é para a data ${data.nome} (${data.dia.split('-').reverse().join('/')}). O post de referência é o que a marca postou nessa mesma data no ano passado. Fale da data.` } : {})

  // foto do trator: combina com as etiquetas da ideia, boa nota e pouco usada
  const { data: fs } = await sb.from('mkt_fotos').select('id, url, etiquetas, usada_em, nota, modelo, descricao, largura').contains('etiquetas', ['trator']).eq('ia_status', 'ok').limit(300)
  const boas = ((fs || []) as Foto[]).filter((f) => (f.nota ?? 3) >= 2)
  const fotos = boas.some((f) => fotoInteira(f.etiquetas)) ? boas.filter((f) => fotoInteira(f.etiquetas)) : boas   // 03/12: trator inteiro
  if (!fotos.length) throw new Error('O Banco de fotos não tem foto de trator etiquetada.')
  // 30/11/2026: no modo conceito a foto é o MOLDE do trator: precisa do trator inteiro (recortado ou de lado), sem gente nem
  // close de motor, com o modelo conhecido (vai no pedido: "a giant Mahindra 6075E...") e de preferência grande
  const conceito = ideia.modo === 'conceito' && !!ideia.transformacao?.trim()
  const inteiro = (f: Foto) => !!f.modelo && !f.etiquetas.some((e) => ['pessoa', 'motor', 'detalhe'].includes(e)) && /recortad|fundo branco|fundo de est|vista lateral|inteiro|de lado/i.test(f.descricao || '')
  const candidatas = conceito && fotos.some(inteiro) ? fotos.filter(inteiro) : fotos
  const pontos = (f: Foto) => ideia.fotos.filter((e) => f.etiquetas.includes(e)).length * 2 + (f.nota ?? 3) - f.usada_em * 1.5 + Math.random()
    + (conceito ? Math.min(f.largura || 0, 1500) / 500 : 0)
  const ordem = candidatas.sort((a, b) => pontos(b) - pontos(a))
  // 30/11/2026 (José: "não está acertando na referência; pode pesquisar também, para que fique na posição o mais próximo
  // possível"): com a arte deles em mãos, procura na web + banco o Mahindra no MESMO ÂNGULO (robo/fotoParecida.ts)
  const refBytes = midia.referencia ? await fetch(midia.referencia, { signal: AbortSignal.timeout(30_000) }).then(async (x) => (x.ok ? Buffer.from(await x.arrayBuffer()) : null)).catch(() => null) : null
  const parecida = refBytes
    // o banco inteiro entra na disputa (as de trator inteiro primeiro); espelhar só no modo conceito (sem letreiro)
    ? await fotoParecida(refBytes, [...ordem, ...fotos.filter((f) => !ordem.includes(f))].map((f) => ({ url: f.url, modelo: f.modelo, foto_id: f.id, origem: 'banco' as const })), conceito).catch((e) => { console.warn('[versao] foto parecida:', (e as Error).message); return null })
    : null
  if (parecida) console.log(`[versao] foto ${parecida.origem}${parecida.espelhada ? ' espelhada' : ''}: ${parecida.modelo} (${parecida.motivo}) ${parecida.url}`)
  const foto = parecida
    ? { id: parecida.foto_id || null, url: parecida.url, modelo: parecida.modelo, usada_em: ordem.find((f) => f.id === parecida.foto_id)?.usada_em ?? null }
    : { id: ordem[0].id as string | null, url: ordem[0].url, modelo: ordem[0].modelo, usada_em: ordem[0].usada_em as number | null }
  const base = parecida?.bytes || Buffer.from(await (await fetch(foto.url, { signal: AbortSignal.timeout(30_000) })).arrayBuffer())

  const paleta: Paleta = PALETAS_EM_ORDEM[Math.floor(Math.random() * PALETAS_EM_ORDEM.length)]
  // 30/11/2026 (José: "precisa ser um Mahindra"): modo conceito = pedido com o nome do modelo + a foto de molde, e o Claude
  // confere com a foto (robo/conceito.ts). A arte do concorrente não vai para a IA de imagem (ela copiava o trator deles).
  // a parte de texto da arte vem antes, para a conferência olhar o post pronto (o trator não pode encostar no título)
  const texto: Omit<Camadas, 'cena'> = {
    ...(conceito ? { cena_modo: 'conceito' as const, cena_transformacao: ideia.transformacao.slice(0, 1000), cena_sacada: ideia.sacada.slice(0, 400) } : { cena_modo: 'foto' as const }),
    data: data ? { nome: data.nome.replace(/\s*\(.*\)$/, '').slice(0, 40), dia: `${data.dia.slice(8, 10)}/${data.dia.slice(5, 7)}` } : null,
    titulo: ideia.arte_titulo, frase: ideia.arte_frase, destaque: ideia.arte_destaque || '',
    paleta, posicao: 'alto', estilo: 'cena', foto_id: foto.id, ...(foto.id ? {} : { foto_url: foto.url }), ...(parecida?.espelhada ? { foto_espelhada: true } : {}), cena_pedido: ideia.cena.slice(0, 1000),
  }
  const feita = conceito ? await montarConceito(base, ideia.cena, ideia.transformacao, ideia.sacada, foto.modelo || '', (png) => desenhar({ ...texto, cena: '' }, 1350, png)) : null
  if (feita?.nota) console.log(`[versao] conceito: ${feita.tentativas} tentativa(s), nota ${feita.nota.nota}, mahindra=${feita.nota.parece_mahindra} sacada=${feita.nota.sacada_ok} texto_livre=${feita.nota.texto_livre}${feita.nota.problema ? ` (${feita.nota.problema})` : ''}`)
  const camadas: Camadas = { ...texto, cena: await guardarCena(feita ? feita.png : await montarCena(base, ideia.cena)) }
  const pecas = await gerarPecas(camadas)

  const notas = [
    (post as { notas?: string | null }).notas || '',
    `Arte e texto feitos pela IA a partir da referência.${ideia.sacada ? ` Sacada da referência: ${ideia.sacada}` : ''} Por que: ${ideia.por_que}`,
    ideia.confirmar.length ? `Conferir:\n${ideia.confirmar.map((c) => `- ${c}`).join('\n')}` : '',
  ].filter(Boolean).join('\n\n').slice(0, 4000)
  const novo = {
    titulo: (data ? `${data.nome}: ${ideia.titulo}` : `Nossa versão: ${ideia.titulo.replace(/^nossa vers[ãa]o:?\s*/i, '')}`).slice(0, 120),
    legenda: `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.slice(0, 5000),
    // sem vídeo novo (falhou), tira o antigo: ele era da arte anterior
    midia: { ...Object.fromEntries(Object.entries(midia).filter(([k]) => k !== 'video')), feed: pecas.feed, vertical: pecas.vertical, ...(pecas.video ? { video: pecas.video } : {}) },
    formato: 'feed', notas, atualizado_em: new Date().toISOString(), atualizado_por: 'IA (nossa versão)',
  }
  let up = await sb.from('site_posts').update({ ...novo, arte: camadas }).eq('id', postId)
  if (up.error && /arte/.test(up.error.message)) up = await sb.from('site_posts').update(novo).eq('id', postId)
  if (up.error) throw new Error(up.error.message)
  if (foto.id && foto.usada_em != null) await sb.from('mkt_fotos').update({ usada_em: foto.usada_em + 1 }).eq('id', foto.id)
}
