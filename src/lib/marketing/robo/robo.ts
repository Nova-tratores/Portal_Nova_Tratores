// =============================================================================
// Robô dos posts (26/11/2026). José: "quero fazer tudo automático, conforme vai chegando as datas vai gerando as
// coisas, não precisa gerar tudo de uma vez" · "30 dias" · "3 por semana + as datas comemorativas".
//
// Todo dia (agendador 'marketing-robo-posts', 07:00) olha os próximos 30 dias e acha as VAGAS:
//   - data comemorativa importante (datasAgro, prioridade 2 ou 3);
//   - segunda, quarta e sexta sem data especial.
// Pula a vaga se já tem post naquele dia (feito pela equipe) ou se o robô já fez (caderno mkt_robo — apagar o post
// = descartar; o robô não refaz). Preenche no máximo MARKETING_ROBO_POR_DIA (3) vagas por vez, das mais próximas.
// Para cada vaga: ideia (Claude) → foto de trator do banco → cena (OpenAI, trator real) → arte → post "ideia".
// Variação: a ideia recebe os assuntos recentes; a foto do trator alterna (menos usada, diferente das últimas).
// =============================================================================
import sharp from 'sharp'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { DATAS_AGRO, type DataAgro } from '../redes/datasAgro'
import type { RedeId } from '../redes/redes'
import { CUSTO_IDEIA_USD, ETAPAS_CAMPANHA, TEMAS_DIA, ideiaParaCampanha, ideiaParaData, ideiaParaDia, type CampanhaDoPost, type EtapaCampanha, type Ideia } from './ideia'
import { CUSTO_CENA_USD, fotoInteira, imagemPronta, montarCena } from './cena'
import { PALETAS_EM_ORDEM, type Paleta } from './arte'
import { caixaDaMaquina, guardarCena, type Camadas } from './camadas'
import { notaDaRevisao, pecasRevisadas } from './diretorArte'
import { ESTILOS_EM_ORDEM, type Estilo, type Posicao } from './paletas'
import { TIPOS, blocoDoSorteio, postsRecentes, sortearPost, type Recente, type TipoPost } from './sorteio'
import { fichaDoModelo, listarFichas, type Ponto } from './pontosFortes'

/** 03/12/2026: tipo sorteado → etiqueta do post (para medir depois qual tipo traz mais contato). */
const ETIQUETA_DO_TIPO: Record<TipoPost, string> = {
  dica_pratica: 'dica', erro_comum: 'dica', pergunta_de_balcao: 'dica', checklist: 'dica', mito_verdade: 'dica', calendario: 'dica', bastidor: 'bastidor', produto: 'maquina',
}

/** Visual de cada post (José, 26/11: "os posts estão muito semelhantes"): modelo × posição do texto × cor.
 *  Monta as combinações e começa pelas que não saíram nos últimos posts. */
export type Visual = { estilo: Estilo; posicao: Posicao; paleta: Paleta }
export function filaDeVisuais(ultimos: Partial<Visual>[]): Visual[] {
  const todas: Visual[] = []
  for (const estilo of ESTILOS_EM_ORDEM) for (const paleta of PALETAS_EM_ORDEM) for (const posicao of (estilo === 'cena' ? ['alto', 'baixo'] : ['alto']) as Posicao[]) todas.push({ estilo, posicao, paleta })
  const pontos = (v: Visual) => ultimos.reduce((s, u, i) => s + (u.estilo === v.estilo ? 3 / (i + 1) : 0) + (u.paleta === v.paleta ? 2 / (i + 1) : 0) + (u.posicao === v.posicao ? .5 / (i + 1) : 0), 0) + Math.random() * .3
  // escolhe um por vez, sempre o mais diferente dos anteriores (inclusive dos que acabou de escolher)
  const fila: Visual[] = [], hist = [...ultimos]
  for (let k = 0; k < 10; k++) { const v = [...todas].sort((a, b) => pontos(a) - pontos(b) || 0)[0]; fila.push(v); hist.unshift(v); ultimos = hist }
  return fila
}

// 08/12/2026: sem vídeo gerado da arte, TikTok e YouTube (só vídeo, postados pelo celular) saem dos posts do robô
const SOCIAIS: RedeId[] = process.env.MARKETING_VIDEO_DA_ARTE === 'on' ? ['instagram', 'facebook', 'tiktok', 'youtube'] : ['instagram', 'facebook']
const DIAS_FRENTE = 30
/** Teste de 26/11: o robô fez a Black Friday do dia seguinte. Vaga a menos de 3 dias não dá tempo de aprovar. */
const DIAS_MINIMO = 3
const HORA = '09:00'
const POR_VEZ = () => Math.max(1, Math.min(10, Number(process.env.MARKETING_ROBO_POR_DIA) || 3))
export const MSG_SQL_ROBO = 'Robô não ativado: rode sql/marketing-robo.sql no projeto do portal (citrhumdkfivdzbmayde).'

type Vaga = { chave: string; dia: string; tipo: 'data' | 'dia' | 'campanha'; data?: DataAgro; acao?: CampanhaDoPost; etapa?: EtapaCampanha }

/** Campanhas que geram posts (José, 27/11/2026): feira, ação de loja e campanha/promoção. Evento interno nunca. */
export const TIPOS_COM_POST = ['feira', 'acao_loja', 'campanha'] as const

/** Os 4 posts de cada campanha que começa nos próximos 30 dias: 7 dias antes, véspera, 1º dia e 1 dia depois do fim.
 *  A chave leva o dia: se a data da campanha mudar, nasce o post da data nova (o da antiga fica para a equipe apagar). */
async function vagasDeCampanhas(hoje: string, soAcao?: string): Promise<Vaga[]> {
  let q = sb.from('mkt_acoes').select('id, nome, tipo, descricao, objetivo, data_inicio, data_fim, local_nome, cidade, uf')
    .in('tipo', [...TIPOS_COM_POST]).not('status', 'in', '(cancelada,realizada)').is('deleted_at', null).not('data_inicio', 'is', null)
  q = soAcao ? q.eq('id', soAcao) : q.lte('data_inicio', somar(hoje, DIAS_FRENTE)).gte('data_inicio', somar(hoje, -10))
  const { data, error } = await q
  if (error) { console.warn('[robo] campanhas:', error.message); return [] }
  const vagas: Vaga[] = []
  for (const a of (data || []) as CampanhaDoPost[]) {
    const ini = a.data_inicio.slice(0, 10), fim = (a.data_fim || a.data_inicio).slice(0, 10)
    const dias: Record<EtapaCampanha, string> = { antes7: somar(ini, -7), vespera: somar(ini, -1), abertura: ini, obrigado: somar(fim, 1) }
    for (const etapa of Object.keys(ETAPAS_CAMPANHA) as EtapaCampanha[]) {
      const dia = dias[etapa]
      // campanha é marcada pela equipe: vale a partir de amanhã (não espera os 3 dias das datas comemorativas)
      if (dia <= hoje || dia > somar(hoje, DIAS_FRENTE + 10)) continue
      vagas.push({ chave: `campanha:${a.id}:${etapa}:${dia}`, dia, tipo: 'campanha', acao: a, etapa })
    }
  }
  return vagas
}
type Foto = { id: string; url: string; etiquetas: string[]; usada_em: number; nota: number | null }

const diaSP = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const somar = (dia: string, n: number) => diaSP(new Date(new Date(`${dia}T12:00:00-03:00`).getTime() + n * 864e5))
const semana = (dia: string) => new Date(`${dia}T12:00:00-03:00`).getUTCDay() // 0 dom … 6 sáb (meio-dia: sem erro de fuso)

/** Vagas dos próximos 30 dias (a partir de amanhã), na ordem do calendário. */
export function vagasDoPeriodo(hoje: string): Vaga[] {
  const ate = somar(hoje, DIAS_FRENTE)
  const vagas: Vaga[] = []
  const diasComData = new Set<string>()
  const de = somar(hoje, DIAS_MINIMO)
  for (const d of DATAS_AGRO) {
    if (d.d < de || d.d > ate || d.prior < 2) continue
    vagas.push({ chave: `data:${d.d}:${d.nome}`, dia: d.d, tipo: 'data', data: d })
    diasComData.add(d.d)
  }
  for (let i = DIAS_MINIMO; i <= DIAS_FRENTE; i++) {
    const dia = somar(hoje, i)
    if ([1, 3, 5].includes(semana(dia)) && !diasComData.has(dia)) vagas.push({ chave: `dia:${dia}`, dia, tipo: 'dia' })
  }
  return vagas.sort((a, b) => a.dia.localeCompare(b.dia))
}

async function tecnicos(): Promise<string[]> {
  const { data } = await sb.from('financeiro_usu').select('nome').eq('funcao', 'Técnico').eq('ativo', true)
  return ((data || []) as { nome: string }[]).map((u) => u.nome.trim()).filter((n) => n && !/teste/i.test(n))
}

/** Quanto do vermelho Mahindra da foto inteira ficou no recorte (0 a 1). Mesma escala de altura nas duas. */
async function vermelhoMantido(inteira: Buffer, recorte: Buffer): Promise<number> {
  const conta = async (b: Buffer) => { const { data } = await sharp(b).resize({ height: 270 }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0
    for (let i = 0; i < data.length; i += 3) { const r = data[i], g = data[i + 1], bl = data[i + 2]; if (r > 120 && r > g * 1.7 && r > bl * 1.7) n++ } return n }
  const tudo = await conta(inteira)
  return tudo < 50 ? 0 : (await conta(recorte)) / tudo
}

/** 07/12/2026 (quarta = oferta): o trator Mahindra da semana, em rodízio (o que está há mais tempo sem oferta), com um
 *  ponto forte APROVADO da biblioteca (o menos usado). Sem biblioteca, devolve null e o post segue informativo de produto. */
async function ofertaDaSemana(): Promise<{ modelo: string; ponto: Ponto | null } | null> {
  const fichas = (await listarFichas().catch(() => [])).filter((f) => f.tipo === 'trator' && f.pontos.some((p) => p.situacao !== 'fora'))
  if (!fichas.length) return null
  const { data } = await sb.from('site_posts').select('maquina, legenda, criado_em').eq('criado_por', 'Robô de posts').like('maquina', 'Mahindra%').order('criado_em', { ascending: false }).limit(60)
  const ult = new Map<string, number>(); ((data || []) as { maquina: string; criado_em: string }[]).forEach((p, i) => { if (!ult.has(p.maquina)) ult.set(p.maquina, i) })
  const comAprovado = fichas.filter((f) => f.pontos.some((p) => p.situacao === 'aprovado'))
  const pool = (comAprovado.length ? comAprovado : fichas).sort((a, b) => (ult.get(b.modelo) ?? 999) - (ult.get(a.modelo) ?? 999))
  const f = pool[0]
  const legendas = ((data || []) as { maquina: string; legenda: string | null }[]).filter((p) => p.maquina === f.modelo).map((p) => (p.legenda || '').toLowerCase()).join(' ')
  const aprovados = f.pontos.filter((p) => p.situacao === 'aprovado')
  const ponto = aprovados.find((p) => !legendas.includes(p.titulo.toLowerCase().split(' ')[0])) || aprovados[0] || null
  return { modelo: f.modelo, ponto }
}

/** Foto de trator para a cena: combina com as etiquetas da ideia, é pouco usada e não saiu nos últimos posts. */
async function escolherFoto(ideia: Ideia, evitar: string[]): Promise<Foto | null> {
  const { data } = await sb.from('mkt_fotos').select('id, url, etiquetas, usada_em, nota').contains('etiquetas', ['trator']).eq('ia_status', 'ok').limit(300)
  const boas = ((data || []) as Foto[]).filter((f) => (f.nota ?? 3) >= 2)
  // 03/12/2026: só trator inteiro (close de motor fazia a IA inventar o trator). 08/12/2026: com foto real (sem cena da
  // IA) o close vale, e é ele que faz sentido numa dica de motor/pneu/cabine.
  const cenaIA = process.env.MARKETING_CENA_IA === 'on'
  const fotos = cenaIA && boas.some((f) => fotoInteira(f.etiquetas)) ? boas.filter((f) => fotoInteira(f.etiquetas)) : boas
  if (!fotos.length) return null
  // 08/12/2026 (José: "a foto precisa fazer sentido com o post"): bater com o assunto pesa mais que ser pouco usada;
  // a 1ª etiqueta pedida é a principal.
  const casa = (f: Foto) => ideia.fotos.reduce((s, e, i) => s + (f.etiquetas.includes(e) ? (i === 0 ? 6 : 3) : 0), 0)
  const pontos = (f: Foto) => casa(f) + (f.nota ?? 3) - f.usada_em * 1.5 - (evitar.includes(f.id) ? 20 : 0) + Math.random()
  return fotos.sort((a, b) => pontos(b) - pontos(a))[0]
}

const notasDoRobo = (i: Ideia, vaga: Vaga) => [
  `Criado pelo robô de posts (${vaga.tipo === 'data' ? `data: ${vaga.data?.nome}` : vaga.tipo === 'campanha' ? `campanha: ${vaga.acao?.nome}, ${ETAPAS_CAMPANHA[vaga.etapa!].nome}` : 'dia comum'}). Confira antes de aprovar.`,
  i.por_que && `Por que: ${i.por_que}`,
  i.confirmar.length ? `Conferir:\n${i.confirmar.map((c) => `- ${c}`).join('\n')}` : '',
  i.formato !== 'feed' ? `Formato sugerido: ${i.formato}.` : '',
  i.roteiro.length ? `Roteiro (${i.formato}):\n${i.roteiro.map((c, k) => `${k + 1}. ${c}`).join('\n')}` : '',
].filter(Boolean).join('\n\n')

/** Faz uma vaga inteira. Devolve o id do post. */
async function fazerVaga(vaga: Vaga, ctx: { tecnicos: string[]; recentes: string[]; fotosRecentes: string[]; temaDia: string; visual: Visual; historico: Recente[] }, o: { hora?: string; redes?: RedeId[]; status?: 'ideia' | 'pronto'; story?: boolean; extra?: string; soPauta?: boolean; etapa?: (e: 'texto' | 'foto' | 'cena' | 'conferindo') => unknown } = {}) {
  await o.etapa?.('texto')
  // 03/12/2026 (guia "Posts automáticos"): o código sorteia tipo/abertura/cena/chamada; data e campanha já têm assunto e lugar
  const dia = vaga.tipo === 'dia'
  // 07/12/2026 (José: "uns informativos e outros oferecendo e mostrando vantagens"): ritmo fixo no dia comum.
  // Quarta = OFERTA (um Mahindra da biblioteca + ponto forte aprovado); segunda e sexta = INFORMATIVO (sem 'produto').
  const oferta = dia && semana(vaga.dia) === 3 ? await ofertaDaSemana() : null
  const tipos = !dia ? undefined : semana(vaga.dia) === 3 ? ['produto' as const] : (Object.keys(TIPOS) as TipoPost[]).filter((t) => t !== 'produto')
  const sorteio = sortearPost(ctx.historico, { comTipo: dia, comLugar: dia, tipos })
  const extraOferta = oferta ? [
    `POST DE OFERTA (quarta): mostre e ofereça o ${oferta.modelo}. Fale do benefício concreto para o produtor e chame para conversar com o vendedor no WhatsApp (pedir a ficha, ver o trator no pátio, simular consórcio). Sem preço.`,
    oferta.ponto ? `Argumento principal (ponto forte APROVADO, do ${oferta.ponto.fonte}): "${oferta.ponto.titulo}": ${oferta.ponto.texto}${oferta.ponto.numero ? ` [${oferta.ponto.numero}]` : ''}. Use este número como está.` : 'Sem ponto forte aprovado para este modelo: fale do uso dele na região sem inventar número.',
  ].join('\n') : ''
  const c = { tecnicos: ctx.tecnicos, recentes: ctx.recentes, sorteio: blocoDoSorteio(sorteio, ctx.historico), extra: [o.extra, extraOferta].filter(Boolean).join('\n') || undefined }
  const ideia = vaga.tipo === 'data'
    ? await ideiaParaData(vaga.data!, c)
    : vaga.tipo === 'campanha'
      ? await ideiaParaCampanha(vaga.acao!, vaga.etapa!, vaga.dia, c)
      : await ideiaParaDia(vaga.dia, ctx.temaDia, c)
  // feira e ação de loja = "Evento"; campanha/promoção = "Promoção" (post de condição só sai depois de aprovado)
  const etiqueta = vaga.tipo === 'data' ? 'data' : vaga.tipo === 'campanha' ? (vaga.acao!.tipo === 'campanha' ? 'promocao' : 'evento') : sorteio.tipo ? ETIQUETA_DO_TIPO[sorteio.tipo] : 'maquina'

  // feira e campanha vão para o stories (02/12); o resto é feed
  const story = vaga.tipo === 'campanha' || !!o.story
  // 07/12/2026 (plano do gerador, Fase 3: "calendário gera só pauta"): longe da data, grava só o texto + a ideia da arte
  // (coluna pauta); a arte é feita perto da data por arteDasPautas(). Sem a coluna (SQL não rodou), faz o post completo.
  if (o.soPauta) {
    const pauta: Pauta = { arte_titulo: ideia.arte_titulo, arte_frase: ideia.arte_frase, arte_destaque: ideia.arte_destaque || '', fotos: ideia.fotos, cena: ideia.cena.slice(0, 1000), sorteio,
      vaga: { dia: vaga.dia, tipo: vaga.tipo, data: vaga.data ? { nome: vaga.data.nome } : null, acao: vaga.acao ? { nome: vaga.acao.nome, data_inicio: vaga.acao.data_inicio } : null }, story,
      ...(oferta ? { oferta: oferta.modelo } : {}) }
    const r = await sb.from('site_posts').insert({
      titulo: ideia.titulo.slice(0, 120), legenda: `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.slice(0, 5000),
      redes: story ? [] : o.redes || SOCIAIS, formato: story ? 'story' : 'feed', midia: story ? { stories: 'instagram,facebook' } : {},
      quando: new Date(`${vaga.dia}T${o.hora || HORA}:00-03:00`).toISOString(), status: 'ideia', resultado: {},
      notas: `PAUTA: a arte é feita ${ARTE_ANTES} dias antes da data (até lá, mude o texto à vontade: a arte sai do texto que estiver aqui).\n\n${notasDoRobo(ideia, vaga)}`,
      criado_por: 'Robô de posts', atualizado_por: 'Robô de posts', etiqueta_tipo: etiqueta, gente_real: false, gancho: 'outro', pauta, ...(oferta ? { maquina: oferta.modelo } : {}),
    }).select('id').single()
    if (!r.error) { ctx.historico.unshift({ titulo: ideia.titulo, legenda: ideia.legenda, sorteio }); return { postId: String(r.data.id), ideia, fotoId: null as string | null } }
    if (!/pauta/.test(r.error.message)) throw new Error(`criar a pauta: ${r.error.message}`)
  }
  const a = await montarArte({ titulo: ideia.titulo, legenda: ideia.legenda, cena: ideia.cena, fotos: ideia.fotos, arte_titulo: ideia.arte_titulo, arte_frase: ideia.arte_frase, arte_destaque: ideia.arte_destaque || '',
    sorteio, vaga: { dia: vaga.dia, data: vaga.data ? { nome: vaga.data.nome } : null, acao: vaga.acao ? { nome: vaga.acao.nome, data_inicio: vaga.acao.data_inicio } : null }, story,
    ...(oferta ? { oferta: oferta.modelo } : {}) },
  { visual: ctx.visual, fotosRecentes: ctx.fotosRecentes }, o.etapa)
  const { camadas, midia, rev, foto } = a

  const post = {
    titulo: ideia.titulo.slice(0, 120),
    legenda: `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.slice(0, 5000),
    redes: story ? [] : o.redes || SOCIAIS, formato: story ? 'story' : 'feed', midia,
    quando: new Date(`${vaga.dia}T${o.hora || HORA}:00-03:00`).toISOString(),
    status: rev.revisao.aprovado ? o.status || 'ideia' : 'ideia', resultado: {}, notas: `${notaDaRevisao(rev.revisao)}\n\n${notasDoRobo(ideia, vaga)}`,
    criado_por: 'Robô de posts', atualizado_por: 'Robô de posts',
  }
  // 03/12/2026: etiquetas completas, senão o ✓ "Postar" do calendário é recusado ("marque: gente real, gancho").
  // Cena do robô é montada (sem gente real); gancho = outro.
  const etq = { etiqueta_tipo: etiqueta, gente_real: false, gancho: 'outro', ...(oferta ? { maquina: oferta.modelo } : {}) }
  let r = await sb.from('site_posts').insert({ ...post, arte: camadas, ...etq }).select('id').single()
  // SQL da Fase 4 (etiqueta_tipo) ou das camadas (arte) ainda não rodou: grava sem a coluna que falta
  if (r.error && /etiqueta_tipo|gente_real|gancho|arte/.test(r.error.message)) r = await sb.from('site_posts').insert(/arte/.test(r.error.message) ? { ...post, ...etq } : { ...post, arte: camadas }).select('id').single()
  if (r.error && /etiqueta_tipo|arte/.test(r.error.message)) r = await sb.from('site_posts').insert(post).select('id').single()
  if (r.error) throw new Error(`criar o post: ${r.error.message}`)

  await sb.from('mkt_fotos').update({ usada_em: foto.usada_em + 1 }).eq('id', foto.id)
  // o próximo post da mesma rodada já evita este
  ctx.historico.unshift({ titulo: post.titulo, legenda: post.legenda, sorteio })
  return { postId: String(r.data.id), ideia, fotoId: foto.id as string | null }
}

/** O que a pauta guarda para a arte ser feita depois (site_posts.pauta, sql/marketing-pauta.sql). */
type Pauta = { arte_titulo: string; arte_frase: string; arte_destaque: string; fotos: string[]; cena: string; sorteio?: Camadas['sorteio']; story: boolean
  oferta?: string   // 07/12/2026: quarta = oferta do Mahindra da semana (molde de oferta com a ficha)
  vaga: { dia: string; tipo?: string; data: { nome: string } | null; acao: { nome: string; data_inicio: string } | null } }
const ARTE_ANTES = 2   // dias antes da data em que a arte da pauta é feita

/** Foto + corte + camadas + diretor de arte (usado pelo post completo e pela pauta que chegou perto da data). */
async function montarArte(p: Omit<Pauta, 'vaga'> & { titulo: string; legenda: string; vaga: Omit<Pauta['vaga'], 'tipo'> }, ctx: { visual: Visual; fotosRecentes: string[] }, etapa?: (e: 'texto' | 'foto' | 'cena' | 'conferindo') => unknown) {
  const ideia = { cena: p.cena, fotos: p.fotos, arte_titulo: p.arte_titulo, arte_frase: p.arte_frase, arte_destaque: p.arte_destaque, titulo: p.titulo, legenda: p.legenda }
  const vaga = { ...p.vaga }, sorteio = p.sorteio, story = p.story
  await etapa?.('foto')
  const foto = await escolherFoto(ideia as Ideia, ctx.fotosRecentes)
  if (!foto) throw new Error('O Banco de fotos não tem foto de trator etiquetada. Envie fotos de tratores em Conteúdo → Banco de fotos.')
  const base = Buffer.from(await (await fetch(foto.url, { signal: AbortSignal.timeout(30_000) })).arrayBuffer())
  // camadas (José, 26/11): a cena fica guardada à parte; texto, cor e posição podem ser editados no Marketing
  await etapa?.('cena')
  // 07/12/2026 (plano do gerador, Fase 2: "cara de IA" vinha da cena inventada): por padrão a FOTO REAL entra como está.
  // A cena gerada pela OpenAI só volta com MARKETING_CENA_IA=on. Foto deitada no estilo 'cena' (foto inteira na tela): corte
  // inteligente 4:5 (sharp 'attention' acha o trator) antes de guardar, para o post em pé não cortar a máquina.
  const cenaIA = process.env.MARKETING_CENA_IA === 'on'
  const meta = await sharp(base).metadata()
  const deitada = (meta.width || 0) > (meta.height || 0)
  let estiloFinal = ctx.visual.estilo, fundo: Buffer = base
  if (!cenaIA && deitada && estiloFinal === 'cena') {
    const corte = await sharp(base).resize({ width: Math.round((meta.height || 1080) * 0.8), height: meta.height || 1080, fit: 'cover', position: sharp.strategy.attention }).jpeg({ quality: 92 }).toBuffer()
    // o corte manteve o trator? (o vermelho Mahindra da foto inteira tem que continuar no recorte; foto aérea com trator
    // pequeno fazia o corte ficar só com a lavoura). Se perdeu, vai de 'faixa' com a foto inteira.
    if (await vermelhoMantido(base, corte) >= 0.7) fundo = corte; else estiloFinal = 'faixa'
  }
  const camadas: Camadas = {
    cena: await guardarCena(cenaIA ? await montarCena(base, ideia.cena, ctx.visual.estilo === 'cena' ? ctx.visual.posicao : 'alto') : fundo),
    data: vaga.data ? { nome: vaga.data.nome.replace(/\s*\(.*\)$/, ''), dia: vaga.dia.slice(8, 10) + '/' + vaga.dia.slice(5, 7) }
      // campanha: a linha de cima da arte mostra o dia em que ela começa + o nome
      : vaga.acao ? { nome: vaga.acao.nome.slice(0, 40), dia: vaga.acao.data_inicio.slice(8, 10) + '/' + vaga.acao.data_inicio.slice(5, 7) } : null,
    titulo: ideia.arte_titulo, frase: ideia.arte_frase, destaque: ideia.arte_destaque || '',
    paleta: ctx.visual.paleta, posicao: ctx.visual.posicao, estilo: estiloFinal, foto_id: foto.id, cena_pedido: cenaIA ? ideia.cena.slice(0, 1000) : undefined,
    sorteio, ...(!cenaIA && estiloFinal !== 'cena' ? { encaixe: 'inteira' as const } : {}),
  }
  // 07/12/2026 (moldes novos aprovados pelo José; MARKETING_MOLDES=off volta ao desenho antigo): um molde por tipo de post
  if (!cenaIA && process.env.MARKETING_MOLDES !== 'off') {
    const fundos = ['grafite', 'vermelho', 'claro'] as const
    camadas.molde = story
      ? { tipo: 'story', fundoStory: fundos[Number(vaga.dia.slice(8, 10)) % 3], chapeu: vaga.acao?.nome }
      : p.oferta
        ? { tipo: 'oferta', chapeu: p.oferta, ficha: await fichaDoModelo(p.oferta) }
        : { tipo: 'dica', chapeu: vaga.data ? undefined : vaga.acao ? vaga.acao.nome : 'Dica da oficina Nova' }
    camadas.cena = await guardarCena(base)   // o molde faz o próprio corte (em volta da máquina); guarda a foto inteira
    camadas.molde.caixa = await caixaDaMaquina(base)
  }
  // todas as redes (José, 26/11): feed 1080×1350, em pé 1080×1920 e vídeo em pé (TikTok e Shorts só aceitam vídeo)
  await etapa?.('conferindo')
  // 04/12/2026: o diretor de arte olha a arte final; reprovada = fica em Rascunho com o motivo
  const rev = await pecasRevisadas(camadas, { formato: story ? 'story' : 'feed', legenda: ideia.legenda, assunto: `${ideia.titulo}${vaga.acao ? ` (campanha ${vaga.acao.nome})` : vaga.data ? ` (data: ${vaga.data.nome})` : ''}` })
  const pecas = rev.pecas
  Object.assign(camadas, rev.camadas)
  const midia: Record<string, string> = { feed: pecas.feed, vertical: pecas.vertical, ...(pecas.video && !story ? { video: pecas.video } : {}), ...(story ? { stories: 'instagram,facebook' } : {}) }
  return { camadas, midia, rev, foto }
}

/** 07/12/2026 (Fase 3): faz a arte das pautas do robô que chegaram perto da data (até ARTE_ANTES dias). Usa o texto que
 *  estiver no post AGORA (a equipe pode ter mudado a pauta). Chamado pelo agendador logo depois do robô. */
export async function arteDasPautas(max = 6): Promise<{ resumo: string; feitos: string[]; erros: string[] }> {
  const hoje = diaSP(new Date())
  const { data, error } = await sb.from('site_posts').select('id, titulo, legenda, notas, quando, pauta, status')
    .eq('criado_por', 'Robô de posts').not('pauta', 'is', null).is('arte', null)
    .gte('quando', new Date().toISOString()).lte('quando', `${somar(hoje, ARTE_ANTES)}T23:59:59-03:00`).order('quando').limit(max)
  if (error) return { resumo: /pauta/.test(error.message) ? 'pautas: rode sql/marketing-pauta.sql' : `pautas: ${error.message}`, feitos: [], erros: [] }
  if (!data?.length) return { resumo: '', feitos: [], erros: [] }
  const { data: ultArtes } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').not('arte', 'is', null).order('criado_em', { ascending: false }).limit(6)
  const visuais = filaDeVisuais(((ultArtes || []) as { arte?: Partial<Visual> | null }[]).map((p) => p.arte || {}))
  const { data: caderno } = await sb.from('mkt_robo').select('foto_id').not('foto_id', 'is', null).order('criado_em', { ascending: false }).limit(4)
  const fotosRecentes = ((caderno || []) as { foto_id: string }[]).map((c) => c.foto_id)
  const feitos: string[] = [], erros: string[] = []
  for (const [n, p] of (data as { id: string; titulo: string; legenda: string; notas: string | null; pauta: Pauta; status: string }[]).entries()) {
    try {
      const legendaSemTags = String(p.legenda || '').replace(/(\s*#\S+)+\s*$/, '')
      const a = await montarArte({ ...p.pauta, titulo: p.titulo, legenda: legendaSemTags }, { visual: visuais[n % visuais.length], fotosRecentes })
      const notas = `${notaDaRevisao(a.rev.revisao)}\n\n${String(p.notas || '').replace(/^PAUTA:[^\n]*\n\n/, '')}`
      const up = await sb.from('site_posts').update({ arte: a.camadas, midia: a.midia, notas, atualizado_por: 'Robô de posts', atualizado_em: new Date().toISOString() }).eq('id', p.id).is('arte', null)
      if (up.error) throw new Error(up.error.message)
      await sb.from('mkt_fotos').update({ usada_em: a.foto.usada_em + 1 }).eq('id', a.foto.id)
      fotosRecentes.unshift(a.foto.id)
      feitos.push(p.titulo.slice(0, 40))
    } catch (e) { erros.push(`${p.titulo.slice(0, 40)}: ${(e as Error).message.slice(0, 200)}`); if (/Banco de fotos|ANTHROPIC|OPENAI|quota|billing|limit/i.test((e as Error).message)) break }
  }
  return { resumo: `${feitos.length} arte(s) de pauta: ${feitos.join(' · ')}${erros.length ? ` · erros: ${erros.join(' | ')}` : ''}`, feitos, erros }
}

/** Uma rodada do robô. `max` = quantas vagas no máximo (padrão MARKETING_ROBO_POR_DIA).
 *  `soAcao`: só os posts daquela campanha (chamado logo depois de criar/editar a campanha). */
export async function rodarRobo(max = POR_VEZ(), soAcao?: string): Promise<{ resumo: string; pulado?: string; feitos: string[]; erros: string[] }> {
  if (!process.env.ANTHROPIC_API_KEY) return { resumo: '', pulado: 'sem ANTHROPIC_API_KEY', feitos: [], erros: [] }
  if (!imagemPronta()) return { resumo: '', pulado: 'sem OPENAI_API_KEY', feitos: [], erros: [] }

  const hoje = diaSP(new Date())
  const campanhas = await vagasDeCampanhas(hoje, soAcao)
  const diasDeCampanha = new Set(campanhas.map((v) => v.dia))
  // campanhas primeiro; num dia com post de campanha não entra o post de dia comum
  const vagas = soAcao ? campanhas : [...campanhas, ...vagasDoPeriodo(hoje).filter((v) => v.tipo === 'data' || !diasDeCampanha.has(v.dia))]
  const ate = somar(hoje, DIAS_FRENTE + 10)

  const { data: caderno, error } = await sb.from('mkt_robo').select('chave, status, tema, foto_id, dia, criado_em').order('criado_em', { ascending: false }).limit(500)
  if (error) throw new Error(/mkt_robo|does not exist|schema cache/i.test(error.message) ? MSG_SQL_ROBO : error.message)
  const feitas = new Set(((caderno || []) as { chave: string; status: string }[]).filter((c) => c.status === 'feito').map((c) => c.chave))

  // dias que já têm post (feito pela equipe ou pelo robô)
  const { data: posts } = await sb.from('site_posts').select('titulo, quando').gte('quando', `${hoje}T00:00:00-03:00`).lte('quando', `${ate}T23:59:59-03:00`)
  const diasComPost = new Set(((posts || []) as { quando: string }[]).map((p) => diaSP(new Date(p.quando))))

  // post de campanha sai mesmo se o dia já tem outro post; os demais só em dia vazio. Campanha não conta no limite do dia.
  const pendentes = vagas.filter((v) => !feitas.has(v.chave) && (v.tipo === 'campanha' || !diasComPost.has(v.dia)))
  const fila = [...pendentes.filter((v) => v.tipo === 'campanha').slice(0, 8), ...pendentes.filter((v) => v.tipo !== 'campanha').slice(0, max)]
  if (!fila.length) return { resumo: '', pulado: `calendário dos próximos ${DIAS_FRENTE} dias já preenchido`, feitos: [], erros: [] }

  // contexto para variar
  const ultimos = (caderno || []) as { tema: string | null; foto_id: string | null; status: string }[]
  const { data: titulos } = await sb.from('site_posts').select('titulo').gte('quando', `${somar(hoje, -30)}T00:00:00-03:00`).limit(60)
  const recentes = [...ultimos.filter((c) => c.status === 'feito' && c.tema).slice(0, 15).map((c) => c.tema as string), ...((titulos || []) as { titulo: string }[]).map((t) => t.titulo)].slice(0, 30)
  const fotosRecentes = ultimos.filter((c) => c.foto_id).slice(0, 4).map((c) => c.foto_id as string)
  // visual alternando (modelo × cor × posição): começa pelo mais diferente dos últimos posts do robô
  const { data: ultArtes } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
  const visuais = filaDeVisuais(((ultArtes || []) as { arte?: Partial<Visual> | null }[]).map((p) => p.arte || {}))
  const ctx = { tecnicos: await tecnicos(), recentes, fotosRecentes, temaDia: '', visual: visuais[0], historico: await postsRecentes() }
  const usadosDia = ultimos.filter((c) => c.tema).map((c) => (c.tema as string).toLowerCase())

  const feitos: string[] = [], erros: string[] = []
  for (const [n, vaga] of fila.entries()) {
    ctx.visual = visuais[n % visuais.length]
    ctx.temaDia = TEMAS_DIA.find((t) => !usadosDia.some((u) => u.includes(t.split(' ')[0]))) || TEMAS_DIA[Math.floor(Math.random() * TEMAS_DIA.length)]
    try {
      // 07/12/2026 (Fase 3): longe da data = só pauta (texto); a arte sai ARTE_ANTES dias antes (arteDasPautas)
      const r = await fazerVaga(vaga, ctx, { soPauta: vaga.dia > somar(hoje, ARTE_ANTES) })
      // mkt_robo.tipo só aceita 'data'/'dia' (check do SQL): campanha entra como 'data'; a chave "campanha:..." diferencia
      await sb.from('mkt_robo').upsert({ chave: vaga.chave, dia: vaga.dia, tipo: vaga.tipo === 'dia' ? 'dia' : 'data', tema: r.ideia.tema, post_id: r.postId, foto_id: r.fotoId, cena: r.ideia.cena.slice(0, 1000), status: 'feito', erro: null, custo_usd: CUSTO_IDEIA_USD + (r.fotoId ? CUSTO_CENA_USD : 0) })
      ctx.recentes.unshift(r.ideia.tema); if (r.fotoId) ctx.fotosRecentes.unshift(r.fotoId); usadosDia.unshift(r.ideia.tema.toLowerCase())
      feitos.push(`${vaga.dia.slice(8)}/${vaga.dia.slice(5, 7)} ${r.ideia.arte_titulo}`)
    } catch (e) {
      const m = (e as Error).message.slice(0, 300)
      await sb.from('mkt_robo').upsert({ chave: vaga.chave, dia: vaga.dia, tipo: vaga.tipo === 'dia' ? 'dia' : 'data', status: 'erro', erro: m })
      erros.push(`${vaga.dia}: ${m}`)
      if (/Banco de fotos|ANTHROPIC|OPENAI|quota|billing|limit/i.test(m)) break   // problema geral: não adianta tentar as outras
    }
  }
  if (!feitos.length && erros.length) throw new Error(erros.join(' | '))
  return { resumo: `${feitos.length} post(s) no calendário: ${feitos.join(' · ')}${erros.length ? ` · erros: ${erros.join(' | ')}` : ''}`, feitos, erros }
}

/** 02/12/2026 (José: "deixa tal horário stories estoque e tal horário feed Mahindra… se eu quiser retirar aperto o X e
 *  gero um no lugar"): faz AGORA um post de feed sobre os tratores Mahindra para o dia/hora pedidos (sem esperar a vaga
 *  de 3 dias do robô). Instagram + Facebook; sai "Pronto" (publica sozinho) salvo status 'ideia'. */
export async function gerarFeedMahindra(dia: string, hora = HORA, status: 'ideia' | 'pronto' = 'pronto'): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{2}:\d{2}$/.test(hora)) throw new Error('dia/hora inválidos')
  if (!imagemPronta()) throw new Error('IA de imagem não configurada (OPENAI_API_KEY)')
  const { data: caderno } = await sb.from('mkt_robo').select('tema, foto_id, status').order('criado_em', { ascending: false }).limit(60)
  const ultimos = (caderno || []) as { tema: string | null; foto_id: string | null; status: string }[]
  const { data: titulos } = await sb.from('site_posts').select('titulo').gte('quando', `${somar(dia, -30)}T00:00:00-03:00`).limit(60)
  const recentes = [...ultimos.filter((c) => c.status === 'feito' && c.tema).slice(0, 15).map((c) => c.tema as string), ...((titulos || []) as { titulo: string }[]).map((t) => t.titulo)].slice(0, 30)
  const usados = recentes.map((r) => r.toLowerCase())
  const livres = TEMAS_DIA.filter((t) => !usados.some((u) => u.includes(t.split(' ').slice(0, 2).join(' ').toLowerCase())))
  const temaDia = (livres.length ? livres : TEMAS_DIA)[Math.floor(Math.random() * (livres.length || TEMAS_DIA.length))]
  const { data: ultArtes } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
  const visual = filaDeVisuais(((ultArtes || []) as { arte?: Partial<Visual> | null }[]).map((p) => p.arte || {}))[0]
  const vaga: Vaga = { chave: `feed:${dia}:${hora}:${Date.now()}`, dia, tipo: 'dia' }
  const r = await fazerVaga(vaga, { tecnicos: await tecnicos(), recentes, fotosRecentes: ultimos.filter((c) => c.foto_id).slice(0, 4).map((c) => c.foto_id as string), temaDia, visual, historico: await postsRecentes() },
    { hora, redes: ['instagram', 'facebook'], status })
  await sb.from('mkt_robo').upsert({ chave: vaga.chave, dia, tipo: 'dia', tema: r.ideia.tema, post_id: r.postId, foto_id: r.fotoId, cena: r.ideia.cena.slice(0, 1000), status: 'feito', erro: null, custo_usd: CUSTO_IDEIA_USD + CUSTO_CENA_USD })
  return r.postId
}

/** 03/12/2026 (José: "substitui os que não foram postados ainda"): refaz um post do robô (dia comum ou data) no mesmo
 *  dia, hora e redes. O novo nasce como "ideia" ANTES de apagar o antigo: se falhar, o antigo fica. */
export async function refazerPost(id: string): Promise<{ novo: string; titulo: string }> {
  const { data: p } = await sb.from('site_posts').select('id, quando, redes, etiqueta_tipo, criado_por, status').eq('id', id).maybeSingle()
  const v = p as { quando: string; redes: RedeId[] | null; etiqueta_tipo: string | null; criado_por: string; status: string } | null
  if (!v || v.criado_por !== 'Robô de posts' || v.status === 'publicado') throw new Error('post não é do robô ou já saiu')
  const dia = diaSP(new Date(v.quando))
  const hora = new Date(v.quando).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  const data = v.etiqueta_tipo === 'data' ? DATAS_AGRO.find((d) => d.d === dia) : undefined
  const vaga: Vaga = data ? { chave: `data:${data.d}:${data.nome}`, dia, tipo: 'data', data } : { chave: `dia:${dia}`, dia, tipo: 'dia' }
  const { data: caderno } = await sb.from('mkt_robo').select('tema, foto_id, status').order('criado_em', { ascending: false }).limit(60)
  const ultimos = (caderno || []) as { tema: string | null; foto_id: string | null; status: string }[]
  const recentes = ultimos.filter((c) => c.status === 'feito' && c.tema).slice(0, 15).map((c) => c.tema as string)
  const usados = recentes.map((r) => r.toLowerCase())
  const livres = TEMAS_DIA.filter((t) => !usados.some((u) => u.includes(t.split(' ').slice(0, 2).join(' ').toLowerCase())))
  const temaDia = (livres.length ? livres : TEMAS_DIA)[Math.floor(Math.random() * (livres.length || TEMAS_DIA.length))]
  const { data: ultArtes } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
  const visual = filaDeVisuais(((ultArtes || []) as { arte?: Partial<Visual> | null }[]).map((a) => a.arte || {}))[0]
  const r = await fazerVaga(vaga, { tecnicos: await tecnicos(), recentes, fotosRecentes: ultimos.filter((c) => c.foto_id).slice(0, 4).map((c) => c.foto_id as string), temaDia, visual, historico: await postsRecentes() },
    { hora, redes: v.redes?.length ? v.redes : undefined, status: 'ideia' })
  await sb.from('site_posts').delete().eq('id', id)
  await sb.from('mkt_robo').upsert({ chave: vaga.chave, dia, tipo: vaga.tipo === 'dia' ? 'dia' : 'data', tema: r.ideia.tema, post_id: r.postId, foto_id: r.fotoId, cena: r.ideia.cena.slice(0, 1000), status: 'feito', erro: null, custo_usd: CUSTO_IDEIA_USD + CUSTO_CENA_USD })
  return { novo: r.postId, titulo: r.ideia.arte_titulo }
}

/** 03/12/2026 (guia do Conteúdo, Fase 2 — "Criar post"): post de uma data do agro ou de um tema livre, no dia/hora
 *  sugeridos, como Rascunho (com data) para a pessoa revisar e aprovar. Reels = feed animado. Devolve o id. */
export async function gerarPostCriar(o: { origem: 'data' | 'tema'; dataAgro?: string; nomeData?: string; tema?: string; dia: string; hora: string; formato: 'story' | 'feed' | 'reels'; etapa?: (e: 'texto' | 'foto' | 'cena' | 'conferindo') => unknown }): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.dia) || !/^\d{2}:\d{2}$/.test(o.hora)) throw new Error('dia/hora inválidos')
  if (!imagemPronta()) throw new Error('IA de imagem não configurada (OPENAI_API_KEY)')
  const data = o.origem === 'data' ? DATAS_AGRO.find((d) => d.d === o.dataAgro && (!o.nomeData || d.nome === o.nomeData)) : undefined
  if (o.origem === 'data' && !data) throw new Error('Data do agro não encontrada.')
  const tema = (o.tema || '').trim().slice(0, 400)
  if (o.origem === 'tema' && !tema) throw new Error('Escreva o tema do post.')
  const { data: caderno } = await sb.from('mkt_robo').select('tema, foto_id, status').order('criado_em', { ascending: false }).limit(60)
  const ultimos = (caderno || []) as { tema: string | null; foto_id: string | null; status: string }[]
  const recentes = ultimos.filter((c) => c.status === 'feito' && c.tema).slice(0, 15).map((c) => c.tema as string)
  const { data: ultArtes } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
  const visual = filaDeVisuais(((ultArtes || []) as { arte?: Partial<Visual> | null }[]).map((a) => a.arte || {}))[0]
  const vaga: Vaga = data ? { chave: `criar:${Date.now()}`, dia: o.dia, tipo: 'data', data } : { chave: `criar:${Date.now()}`, dia: o.dia, tipo: 'dia' }
  const r = await fazerVaga(vaga, { tecnicos: await tecnicos(), recentes, fotosRecentes: ultimos.filter((c) => c.foto_id).slice(0, 4).map((c) => c.foto_id as string), temaDia: tema || TEMAS_DIA[0], visual, historico: await postsRecentes() },
    { hora: o.hora, status: 'ideia', story: o.formato === 'story', redes: o.formato === 'story' ? [] : undefined, etapa: o.etapa,
      extra: tema ? `O ASSUNTO DESTE POST É ESTE (pedido da equipe, NÃO troque): ${tema}` : undefined })
  if (o.formato === 'reels') {
    try { const { animarPost } = await import('./animacao'); await animarPost(r.postId) } catch (e) { console.warn('[criar] animação falhou, ficou foto:', (e as Error).message) }
  }
  return r.postId
}

/** Dias da semana em que o feed Mahindra sai ANIMADO (Reels). 0 = domingo … 6 = sábado. Padrão: seg, qua e sex.
 *  José (02/12/2026): "deixa isso automático também; quantas vezes na semana?" → 3 por semana. MARKETING_ANIMACAO_DIAS=1,3,5 */
export const diasAnimacao = () => (process.env.MARKETING_ANIMACAO_DIAS ?? '1,3,5').split(',').map((x) => Number(x.trim())).filter((n) => n >= 0 && n <= 6)

/** Agendador das 07:00: se o dia (padrão amanhã) ainda não tem post de feed, faz o feed Mahindra das 09:00 e, nos dias de
 *  animação, transforma em Reels animado. Junto com storiesDoEstoque deixa o dia seguinte inteiro pronto. */
export async function feedMahindraDoDia(dia = somar(diaSP(new Date()), 1)): Promise<{ resumo?: string; pular?: string }> {
  const { data: ja } = await sb.from('site_posts').select('id, redes').gte('quando', `${dia}T00:00:00-03:00`).lte('quando', `${dia}T23:59:59-03:00`)
  if (((ja || []) as { redes: string[] | null }[]).some((p) => (p.redes || []).length > 0)) return { pular: `${dia} já tem post de feed` }
  const id = await gerarFeedMahindra(dia, HORA)
  const animado = diasAnimacao().includes(new Date(`${dia}T12:00:00-03:00`).getUTCDay())
  if (!animado) return { resumo: `feed Mahindra de ${dia} pronto (${id})` }
  try {
    const { animarPost } = await import('./animacao')
    await animarPost(id)
    return { resumo: `feed Mahindra ANIMADO de ${dia} pronto (${id})` }
  } catch (e) {
    return { resumo: `feed Mahindra de ${dia} pronto (${id}); a animação falhou, saiu como foto: ${(e as Error).message.slice(0, 200)}` }
  }
}
