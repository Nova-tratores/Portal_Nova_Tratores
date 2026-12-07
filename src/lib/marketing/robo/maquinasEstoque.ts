// =============================================================================
// Posts das máquinas do estoque (02/12/2026). José: "conectar o estoque aqui, pra gente sempre conseguir gerar post de
// cada máquina em estoque" · "sem preço" · "1 de cada máquina no estoque".
//
// Lista: a mesma do Pátio/Visual Estoque (empresa_painel, área 'maquinas', vinda do Omie), sem as de demonstração,
// agrupada por MODELO (4 roçadeiras KD 132 iguais = 1 post). A chave do modelo sai da descrição sem série/chassi.
// Cada modelo ganha 1 post (Rascunho, sem data, em "Ideias sem data"): ideia (Claude) → foto real da máquina →
// cena (OpenAI mantém a máquina) → arte feed + em pé (+ Stories ligados). Caderno: mkt_robo, chave "maquina:<modelo>"
// (apagar o post = descartar; não refaz). Máquina nova que entra no estoque ganha o dela na próxima rodada.
//
// FOTOS (02/12, José: "que isso?" ao ver uma sala de estar no lugar do misturador de calda): a foto vem da busca
// automática do Bing e às vezes é qualquer coisa. A IA confere cada foto; errada → busca outra e confere; só gera
// post com foto conferida. Veredito em empresa_painel, área 'mkt_fotos_conferidas' ({ [url]: { ok, motivo, em } }).
// =============================================================================
import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { buscarOpcoesFoto, guardarFoto, termoFoto } from '@/lib/empresa/maquinas'
import { recalcular } from '@/lib/empresa/painel-gravado'
import { CUSTO_IDEIA_USD, ideiaParaMaquina, type TemaMaquina } from './ideia'
import { marcarUsado, pontosDaMaquina, proximoAssunto } from './pontosFortes'
import { ANGULOS_MAQUINA, CUSTO_CENA_USD, imagemPronta, montarCenaMaquina } from './cena'
import { caixaDaMaquina, gerarPecas, guardarCena, type Camadas } from './camadas'
import { notaDaRevisao, pecasRevisadas } from './diretorArte'
import { filaDeVisuais, type Visual } from './robo'
import type { RedeId } from '../redes/redes'
import { caiNaReserva, jsonPelaReserva } from './reserva'
import { regraDaMaquina, type Compat, type Regra } from './compat'

/** 03/12/2026 (Fase 2): etapas da geração, para a tela mostrar o andamento. */
export type Etapa = 'foto' | 'texto' | 'cena' | 'conferindo'

type Item = { codigo_produto: number; conta_omie: string; descricao: string; familia_nome: string; marca: string; estoque: number; dias_em_estoque: number; imagem_url: string }
export type MaquinaEstoque = {
  chave: string; nome: string; descricao: string; familia: string; marca: string; foto: string | null
  qtd: number; dias: number; usada: boolean
  /** foto conferida pela IA: true = é a máquina; false = errada (e não achou outra); null = ainda não conferida */
  fotoOk: boolean | null; fotoMotivo?: string | null
  itens: { codigo: number; conta: string; foto: string | null }[]
  post: { id: string; titulo: string; status: string; quando: string | null; arte: string | null } | null
  situacao: 'sem_post' | 'sem_foto' | 'com_post' | 'erro' | 'descartado'; erro?: string | null
  /** 03/12/2026 (trava de cultura): tipo e compatibilidade (null = ainda não sugerida) */
  tipo?: string | null; compat?: Pick<Compat, 'culturas_ok' | 'culturas_proibidas' | 'cenario' | 'observacao' | 'meses' | 'porte_trator'> & { confirmado: boolean } | null
}

const SOCIAIS: RedeId[] = ['instagram', 'facebook']
const PREFIXO = 'maquina:'
/** Máquina com post nestes dias conta como "já tem post" (guia do Conteúdo, Fase 1). MARKETING_DIAS_COM_POST */
export const DIAS_COM_POST = Math.max(1, Number(process.env.MARKETING_DIAS_COM_POST) || 30)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
const slug = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/\bANO\b.*$/, '').replace(/[^A-Z0-9]+/g, ' ').trim().slice(0, 60)
// nome bonito: "ROCADEIRA KD 132 (RMB)" → "Roçadeira KD 132 (RMB)"
const bonito = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(Kd|Kdd|Hd|Ii|Atv|Utv|Lts|Gat|Arbo)\b/g, (x) => x.toUpperCase()).replace(/Rocadeira/g, 'Roçadeira')
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

async function itensDoEstoque(): Promise<{ itens: Item[]; atualizado: string | null }> {
  const { data, error } = await sb.from('empresa_painel').select('dados, calculado_em').eq('area', 'maquinas').maybeSingle()
  if (error) throw new Error(error.message)
  const amb = ((data?.dados as { ambientes?: Record<string, Item[]> } | null)?.ambientes) || {}
  return { itens: Object.entries(amb).filter(([k]) => k !== 'demonstracao').flatMap(([, v]) => v || []), atualizado: (data?.calculado_em as string) || null }
}

/** Máquinas do estoque agrupadas por modelo, com a foto conferida e o post de cada uma (se já tem). */
export async function listarMaquinas(): Promise<{ maquinas: MaquinaEstoque[]; atualizado: string | null }> {
  const { itens, atualizado } = await itensDoEstoque()
  const grupos = new Map<string, MaquinaEstoque>()
  for (const it of itens) {
    const termo = termoFoto(it.descricao, null)
    const chave = slug(termo)
    if (!chave) continue
    const item = { codigo: it.codigo_produto, conta: it.conta_omie, foto: it.imagem_url || null }
    const g = grupos.get(chave)
    if (g) { g.qtd += Number(it.estoque) || 1; g.dias = Math.max(g.dias, it.dias_em_estoque || 0); g.itens.push(item); continue }
    grupos.set(chave, {
      chave, nome: bonito(termo), descricao: it.descricao, familia: it.familia_nome || '', marca: it.marca || '', foto: it.imagem_url || null,
      qtd: Number(it.estoque) || 1, dias: it.dias_em_estoque || 0, usada: /seminov|usad/i.test(`${it.familia_nome} ${it.descricao}`),
      fotoOk: null, itens: [item], post: null, situacao: 'sem_post',
    })
  }
  const lista = [...grupos.values()]
  // foto: vale a conferida; se todas as fotos do modelo foram olhadas e nenhuma serve, fica "sem foto"
  const conf = await lerConferidas()
  for (const m of lista) {
    const comFoto = m.itens.filter((i) => i.foto)
    const boa = comFoto.find((i) => conf[i.foto!]?.ok)
    const ruim = comFoto.find((i) => conf[i.foto!] && !conf[i.foto!].ok)
    m.foto = boa?.foto || comFoto[0]?.foto || null
    m.fotoOk = boa ? true : !comFoto.length || (ruim && comFoto.every((i) => conf[i.foto!])) ? false : null
    m.fotoMotivo = !boa && ruim ? conf[ruim.foto!]?.motivo || null : !comFoto.length ? 'sem foto' : null
  }
  // 03/12/2026 (guia do Conteúdo, Fase 1: "24 sem post" com 5 já postadas): vale QUALQUER post da máquina nos últimos
  // DIAS_COM_POST dias (botão, story diário do robô, feito à mão), em qualquer situação. Antes só via o do botão.
  const desde = new Date(Date.now() - DIAS_COM_POST * 864e5).toISOString()
  const { data: posts } = await sb.from('site_posts').select('id, titulo, status, quando, midia, maquina, criado_em')
    .in('maquina', lista.map((m) => m.nome.slice(0, 120))).or(`criado_em.gte.${desde},quando.gte.${desde}`).order('criado_em', { ascending: false }).limit(1000)
  const porMaquina = new Map<string, { id: string; titulo: string; status: string; quando: string | null; midia: Record<string, string> | null; criado_em: string }>()
  for (const p of (posts || []) as { id: string; titulo: string; status: string; quando: string | null; midia: Record<string, string> | null; maquina: string; criado_em: string }[]) if (!porMaquina.has(p.maquina)) porMaquina.set(p.maquina, p)
  // caderno do robô: a última tentativa do botão deu erro? (mostra o erro mesmo se já tiver post antigo)
  const { data: cad } = await sb.from('mkt_robo').select('chave, status, erro').like('chave', `${PREFIXO}%`)
  const porChave = new Map(((cad || []) as { chave: string; status: string; erro: string | null }[]).map((c) => [c.chave.slice(PREFIXO.length), c]))
  for (const m of lista) {
    const p = porMaquina.get(m.nome.slice(0, 120)), c = porChave.get(m.chave)
    if (p) { m.post = { id: p.id, titulo: p.titulo, status: p.status, quando: p.quando, arte: p.midia?.feed || p.midia?.vertical || null }; m.situacao = 'com_post' }
    if (c?.status === 'erro') { m.erro = c.erro; if (!p) m.situacao = 'erro' }
    else if (c && !p) m.situacao = 'descartado'   // o post foi apagado: a equipe descartou
    if (m.situacao === 'sem_post' && m.fotoOk === false) m.situacao = 'sem_foto'
  }
  // 03/12/2026 (Fase 1: "o card não muda de posição depois de gerar"): ordem só pelos dias parada, nunca pela situação
  // 03/12/2026 (trava de cultura): tipo e compatibilidade de cada modelo (sem as tabelas, fica sem: o SQL ainda não rodou)
  const { data: tipos } = await sb.from('mkt_maquina_tipo').select('chave, tipo').in('chave', lista.map((m) => m.chave))
  const tipoDe = new Map(((tipos || []) as { chave: string; tipo: string }[]).map((t) => [t.chave, t.tipo]))
  const { data: cs } = tipoDe.size ? await sb.from('mkt_compat').select('*').in('tipo', [...new Set(tipoDe.values())]) : { data: [] }
  for (const m of lista) {
    const tipo = tipoDe.get(m.chave) || null
    const c = ((cs || []) as Compat[]).filter((x) => x.tipo === tipo).sort((a, b) => (b.modelo === m.chave ? 1 : 0) - (a.modelo === m.chave ? 1 : 0)).find((x) => !x.modelo || x.modelo === m.chave)
    m.tipo = tipo
    m.compat = c ? { culturas_ok: c.culturas_ok, culturas_proibidas: c.culturas_proibidas, cenario: c.cenario, observacao: c.observacao, meses: c.meses, porte_trator: c.porte_trator, confirmado: !!c.confirmado_em } : null
  }
  lista.sort((a, b) => b.dias - a.dias || a.chave.localeCompare(b.chave))
  return { maquinas: lista, atualizado }
}

/** Gera o story de um modelo (botão do cartão). Devolve o id do post.
 *  02/12/2026 (José: "tudo que é variável, como produto em estoque, divulgação de evento, eu quero mais para o stories;
 *  o feed vou deixar mais para os tratores Mahindra"): máquina do estoque não vai mais para o feed. */
export async function gerarPostMaquina(m: MaquinaEstoque, visual?: Visual, semCena = process.env.MARKETING_CENA_IA !== 'on' /* 07/12/2026: foto real por padrão */, etapa?: (e: Etapa) => unknown, quando: { dia: string; hora: string; formato: 'story' | 'feed' } | null = null): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('IA de texto não configurada (ANTHROPIC_API_KEY)')
  if (!imagemPronta()) throw new Error('IA de imagem não configurada (OPENAI_API_KEY)')
  // 04/12/2026: usa a melhor foto do Banco do modelo (conferida na regra nova, a menos usada); senão a do estoque
  const doBanco = (await fotosDoModelo(m))[0]
  if (doBanco) return montarPeca(m, { chave: PREFIXO + m.chave, foto: doBanco, formato: 'story', redes: [], quando: null, status: 'ideia', visual, semCena, etapa,
    ...(quando ? { formato: quando.formato, redes: quando.formato === 'feed' ? SOCIAIS : [], quando: new Date(`${quando.dia}T${quando.hora}:00-03:00`).toISOString() } : {}) })
  if (!m.foto || m.fotoOk === false) throw new Error('Máquina sem foto certa. Toque em "Trocar foto" e escolha uma foto dela.')
  if (m.fotoOk === null) {   // ainda não conferida: confere agora (não gera post com foto de sala de estar)
    const v = await fotoEDaMaquina(m.foto, m.nome, m.descricao)
    const conf = await lerConferidas(); conf[m.foto] = { ...v, em: new Date().toISOString() }; await gravarConferidas(conf)
    if (!v.ok) throw new Error(`A foto do estoque não é desta máquina (${v.motivo}). Toque em "Trocar foto".`)
  }
  return montarPeca(m, { chave: PREFIXO + m.chave, foto: { url: m.foto }, formato: 'story', redes: [], quando: null, status: 'ideia', visual, semCena, etapa,
    // 03/12/2026 ("Criar post"): com dia/hora sugeridos vira Rascunho naquele dia; feed vai para Instagram e Facebook
    ...(quando ? { formato: quando.formato, redes: quando.formato === 'feed' ? SOCIAIS : [], quando: new Date(`${quando.dia}T${quando.hora}:00-03:00`).toISOString() } : {}) })
}

/** Faz um post de máquina (feed ou story) e anota no caderno do robô. Devolve o id do post. */
async function montarPeca(m: MaquinaEstoque, o: {
  chave: string; foto: { url: string; id?: string }; formato: 'feed' | 'story'; redes: RedeId[]; quando: string | null; status: 'ideia' | 'pronto'
  tema?: TemaMaquina; angulo?: string; visual?: Visual
  /** 03/12/2026 (Fase 1, "Fazer só com texto"): sem IA de imagem; a foto real entra num quadro sobre fundo de cor */
  semCena?: boolean
  etapa?: (e: Etapa) => unknown
}): Promise<string> {
  try {
    // 03/12/2026 (trava de cultura): sem compatibilidade confirmada, não gera (erro "Sem cultura confirmada")
    // 04/12/2026 (José: "gera os posts do estoque pra hoje"): só com a foto real (sem cena da IA) a lavoura não aparece
    // na imagem, então a falta de confirmação não barra; o texto fica proibido de citar cultura.
    const regra: Pick<Regra, 'texto' | 'textoEn' | 'avisoEpoca'> = await regraDaMaquina(m.chave, m.nome, o.quando).catch((e: Error) => {
      if (o.semCena && /^Sem cultura confirmada/.test(e.message)) return { texto: 'Lavoura desta máquina ainda não confirmada: NÃO cite cultura, lavoura nem época de uso; fale só da máquina e do que ela resolve.', textoEn: '', avisoEpoca: null }
      throw e
    })
    const { data: tit } = await sb.from('site_posts').select('titulo').eq('maquina', m.nome.slice(0, 120)).order('criado_em', { ascending: false }).limit(12)
    await o.etapa?.('texto')
    // 07/12/2026 (José: biblioteca de pontos fortes + fila de assuntos): pontos APROVADOS da máquina e o assunto da vez
    const { ficha, pontos } = await pontosDaMaquina(m.descricao, m.marca).catch(() => ({ ficha: null, pontos: [] }))
    const assunto = ficha ? await proximoAssunto(ficha.modelo).catch(() => null) : null
    const ideia = await ideiaParaMaquina({ nome: m.nome, descricao: m.descricao, familia: m.familia, marca: m.marca, qtd: m.qtd, usada: m.usada,
      pontos: pontos.map((x) => ({ titulo: x.titulo, texto: x.texto, numero: x.numero })), foco: assunto ? { titulo: assunto.ponto.titulo, texto: assunto.ponto.texto, numero: assunto.ponto.numero } : null },
      { recentes: ((tit || []) as { titulo: string }[]).map((t) => t.titulo), cultura: regra.texto }, o.tema, o.formato)
    await o.etapa?.('foto')
    const r = await fetch(o.foto.url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) })
    if (!r.ok) throw new Error(`não consegui baixar a foto da máquina (HTTP ${r.status})`)
    const base = Buffer.from(await r.arrayBuffer())
    let visual = o.visual
    if (!visual) {
      const { data: ult } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
      visual = filaDeVisuais(((ult || []) as { arte?: Partial<Visual> | null }[]).map((p) => p.arte || {}))[0]
    }
    await o.etapa?.('cena')
    const camadas: Camadas = {
      cena: await guardarCena(o.semCena ? base : await montarCenaMaquina(base, ideia.cena, o.angulo, regra.texto, regra.textoEn)), data: null,
      titulo: ideia.arte_titulo, frase: ideia.arte_frase, destaque: ideia.arte_destaque || '',
      paleta: visual.paleta, posicao: o.semCena ? 'alto' : visual.posicao, estilo: o.semCena ? 'quadro' : visual.estilo, foto_url: o.foto.url, foto_id: o.foto.id || null, cena_pedido: ideia.cena.slice(0, 1000),
      ...(o.semCena ? { encaixe: 'inteira' as const } : {}),
    }
    // 07/12/2026 (moldes novos aprovados pelo José): story = foto grande recortada em volta da máquina + fundo de marca
    // que alterna (grafite / vermelho / claro) + selo "pronta entrega". MARKETING_MOLDES=off volta ao desenho antigo.
    if (o.semCena && process.env.MARKETING_MOLDES !== 'off') {
      const fundos = ['grafite', 'vermelho', 'claro'] as const
      const giro = [...m.chave].reduce((s, ch) => s + ch.charCodeAt(0), 0) + new Date().getDate()
      camadas.molde = o.formato === 'story'
        ? { tipo: 'story', selo: 'Pronta entrega', fundoStory: fundos[giro % 3] }
        : { tipo: 'dica', chapeu: 'Pronta entrega na Nova' }
      camadas.molde.caixa = await caixaDaMaquina(base)
    }
    await o.etapa?.('conferindo')
    // 04/12/2026: diretor de arte; foto real (sem cena da IA) só nos modelos com quadro/faixa, sempre inteira
    const rev = await pecasRevisadas(camadas, { formato: o.formato, legenda: ideia.legenda, assunto: `${m.nome} (${m.qtd} un. no estoque)${o.tema ? `, tema: ${o.tema}` : ''}`, estilos: o.semCena ? ['quadro', 'faixa'] : undefined })
    const pecas = rev.pecas
    Object.assign(camadas, rev.camadas)
    const status = rev.revisao.aprovado ? o.status : 'ideia'
    const midia: Record<string, string> = { feed: pecas.feed, vertical: pecas.vertical, ...(pecas.video && o.formato === 'feed' ? { video: pecas.video } : {}), stories: 'instagram,facebook' }
    const notas = [
      notaDaRevisao(rev.revisao),
      assunto ? `Assunto da fila: "${assunto.ponto.titulo}" (fonte: ${assunto.ponto.fonte}${assunto.ponto.pagina ? `, pág. ${assunto.ponto.pagina}` : ''}).` : '',
      `Criado pelo robô das máquinas do estoque (${m.nome}, ${m.qtd} un., ${m.dias} dias no estoque)${o.tema ? `, tema: ${o.tema}` : ''}.${status === 'pronto' ? ' Sai sozinho na hora marcada; apague ou edite se algo estiver errado.' : ' Confira antes de marcar Pronto.'}`,
      // 03/12/2026: aviso de época (fora da janela de uso) só avisa, não bloqueia
      [regra.avisoEpoca, ...ideia.confirmar].filter(Boolean).length ? `Conferir:\n${[regra.avisoEpoca, ...ideia.confirmar].filter(Boolean).map((c) => `- ${c}`).join('\n')}` : '',
    ].filter(Boolean).join('\n\n')
    const { data: p, error } = await sb.from('site_posts').insert({
      titulo: ideia.titulo.slice(0, 120), legenda: `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.slice(0, 5000),
      redes: o.redes, formato: o.formato === 'story' ? 'story' : 'feed', midia, quando: o.quando, status, resultado: {}, notas,
      arte: camadas, etiqueta_tipo: 'maquina', gente_real: false, gancho: 'outro', maquina: m.nome.slice(0, 120), criado_por: 'Robô de posts', atualizado_por: 'Robô de posts',
    }).select('id').single()
    if (error) throw new Error(`criar o post: ${error.message}`)
    if (assunto) await marcarUsado(assunto.item.id, String(p.id)).catch(() => {})
    if (o.foto.id) { const { data: f } = await sb.from('mkt_fotos').select('usada_em').eq('id', o.foto.id).maybeSingle(); await sb.from('mkt_fotos').update({ usada_em: ((f?.usada_em as number) || 0) + 1 }).eq('id', o.foto.id) }
    // mkt_robo.tipo só aceita 'data'/'dia' (check do SQL): entra como 'data'; a chave "maquina:"/"story:" diferencia
    await sb.from('mkt_robo').upsert({ chave: o.chave, dia: o.quando ? o.quando.slice(0, 10) : hojeSP(), tipo: 'data', tema: o.tema || ideia.tema, post_id: p.id, foto_id: o.foto.id || null, cena: ideia.cena.slice(0, 1000), status: 'feito', erro: null, custo_usd: CUSTO_IDEIA_USD + CUSTO_CENA_USD })
    return String(p.id)
  } catch (e) {
    await sb.from('mkt_robo').upsert({ chave: o.chave, dia: hojeSP(), tipo: 'data', status: 'erro', erro: (e as Error).message.slice(0, 2000) })   // 03/12: inteiro (a tela mostra em "ver detalhes")
    throw e
  }
}

// ------------------------------------------------------------------ stories do estoque
// 02/12/2026 (José: "postar no stories todo dia 5 posts do estoque de cada máquina diferente, depois 5 até acabar
// todas e recomeça, até sair do estoque" · "variando o ângulo das fotos, e dividindo sobre os temas").
// Todo dia o robô prepara os 5 stories de AMANHÃ (dá um dia para a equipe olhar): as 5 máquinas há mais tempo sem story
// (nunca teve = primeiro). Para cada uma: o próximo tema (problema → vantagem → utilidade), o próximo ângulo e a foto
// do Banco menos usada daquele modelo. Saem como "Pronto" nos horários da meta (o agendador publica).
// 07/12/2026 (José, plano do gerador, Fase 1): de 5 para 2 stories do estoque por dia (o rodízio ficava óbvio)
const HORAS_STORIES = ['10:00', '17:00', '08:00', '12:00', '15:00']   // as 2 primeiras são as do dia; o resto só se pedirem mais
const TEMAS_RODA: TemaMaquina[] = ['problema', 'vantagem', 'utilidade']
const PREFIXO_STORY = 'story:'

/** `hora`: faz só 1 story naquela hora (botão "Gerar" da vaga no calendário, depois de apagar um no X). */
export async function storiesDoEstoque(dia = somarDias(hojeSP(), 1), quantos = Math.max(1, Math.min(10, Number(process.env.MARKETING_STORIES_ESTOQUE_DIA) || 2)), hora?: string): Promise<{ resumo?: string; pular?: string }> {
  if (!process.env.ANTHROPIC_API_KEY || !imagemPronta()) return { pular: 'IA não configurada' }
  const { maquinas } = await listarMaquinas()
  const prontas = maquinas.filter((m) => m.fotoOk === true && m.foto)
  if (!prontas.length) return { pular: 'nenhuma máquina do estoque com foto conferida' }
  // histórico de stories por modelo
  const { data: cad } = await sb.from('mkt_robo').select('chave, dia, status, post_id').like('chave', `${PREFIXO_STORY}%`).eq('status', 'feito')
  // story apagado no X não conta como feito naquele dia (a vaga volta a ficar livre)
  const ids = ((cad || []) as { post_id: string | null }[]).map((c) => c.post_id).filter(Boolean) as string[]
  const { data: vivos } = ids.length ? await sb.from('site_posts').select('id, quando').in('id', ids) : { data: [] }
  const quandoDe = new Map(((vivos || []) as { id: string; quando: string | null }[]).map((p) => [String(p.id), p.quando]))
  const horasOcupadas = new Set<string>()
  const hist = new Map<string, { n: number; ultimo: string }>()
  const jaNoDia = new Set<string>()
  for (const c of (cad || []) as { chave: string; dia: string; post_id: string | null }[]) {
    const [, modelo, d] = c.chave.split(':')
    const h = hist.get(modelo) || { n: 0, ultimo: '' }
    h.n++; if (c.dia > h.ultimo) h.ultimo = c.dia
    hist.set(modelo, h)
    // apagado no X: conta na roda (não volta a mesma máquina) mas libera a vaga do dia
    if (d === dia && quandoDe.has(String(c.post_id))) { jaNoDia.add(modelo); const q = quandoDe.get(String(c.post_id)); if (q) horasOcupadas.add(new Date(q).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })) }
  }
  const faltam = hora ? 1 : quantos - jaNoDia.size
  if (faltam <= 0) return { pular: `os ${quantos} stories de ${dia} já estão prontos` }
  // a roda: quem está há mais tempo sem story vai primeiro; empate = a mais parada
  const fila = prontas.filter((m) => !jaNoDia.has(m.chave))
    .sort((a, b) => (hist.get(a.chave)?.ultimo || '').localeCompare(hist.get(b.chave)?.ultimo || '') || b.dias - a.dias)
    .slice(0, faltam)
  const { data: ult } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
  const visuais = filaDeVisuais(((ult || []) as { arte?: Partial<Visual> | null }[]).map((p) => p.arte || {}))
  const horasLivres = hora ? [hora] : HORAS_STORIES.filter((h) => !horasOcupadas.has(h))
  const feitos: string[] = [], erros: string[] = []
  for (const [i, m] of fila.entries()) {
    const n = hist.get(m.chave)?.n || 0
    const fotos = await fotosDoModelo(m)
    const foto = fotos[n % fotos.length] || { url: m.foto! }
    try {
      await montarPeca(m, {
        chave: `${PREFIXO_STORY}${m.chave}:${dia}${hora ? `:${Date.now()}` : ''}`, foto, formato: 'story', redes: [], status: 'ideia', semCena: process.env.MARKETING_CENA_IA !== 'on',   // 07/12/2026: foto real (sem cena da IA)
          // 07/12/2026 (José, plano do gerador, Fase 0): nada do estoque sai sozinho; alguém marca Pronto ('ideia' com data = Rascunho na tela; o banco não aceita 'rascunho')
        quando: new Date(`${dia}T${horasLivres[i] || '18:00'}:00-03:00`).toISOString(),
        tema: TEMAS_RODA[n % TEMAS_RODA.length], angulo: ANGULOS_MAQUINA[n % ANGULOS_MAQUINA.length], visual: visuais[i % visuais.length],
      })
      feitos.push(`${m.nome} (${TEMAS_RODA[n % TEMAS_RODA.length]})`)
    } catch (e) { erros.push(`${m.nome}: ${(e as Error).message}`); if (/ANTHROPIC|OPENAI|quota|billing|usage limits/i.test((e as Error).message)) break }
  }
  if (!feitos.length && erros.length) throw new Error(erros.join(' | '))
  return { resumo: `${feitos.length} stories do estoque para ${dia}: ${feitos.join(' · ')}${erros.length ? ` · erros: ${erros.join(' | ')}` : ''}` }
}
const somarDias = (dia: string, n: number) => new Date(new Date(`${dia}T12:00:00-03:00`).getTime() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

// ------------------------------------------------------------------ banco de fotos
// 02/12/2026 (José: "sempre que tiver máquinas em estoque, pode juntar no banco de imagens para fazer os posts"):
// toda foto conferida de máquina do estoque entra no Banco de fotos (origem_id "estoque:<modelo>"), até 3 por modelo,
// de ângulos diferentes. Os stories giram entre elas.
const ORIGEM = (chave: string) => `estoque:${chave}`
/** Fotos boas do modelo no Banco (nota ≥ 2; as reprovadas ficam com nota 1), a menos usada primeiro. */
async function fotosDoModelo(m: MaquinaEstoque): Promise<{ url: string; id: string }[]> {
  const { data } = await sb.from('mkt_fotos').select('id, url, usada_em').eq('origem_id', ORIGEM(m.chave)).gte('nota', 2).order('usada_em').order('criado_em')
  return ((data || []) as { id: string; url: string }[]).map((f) => ({ id: f.id, url: f.url }))
}
async function guardarNoBanco(chave: string, nome: string, url: string, descricao: string, extra: { cenario?: string; qualidade?: number } = {}) {
  const { data: tem } = await sb.from('mkt_fotos').select('id').eq('origem_id', ORIGEM(chave)).eq('url', url).maybeSingle()
  if (tem) return
  const { error } = await sb.from('mkt_fotos').insert({
    url, miniatura: url, origem: 'envio', origem_id: ORIGEM(chave), origem_titulo: `Estoque: ${nome}`, descricao: descricao.slice(0, 300),
    etiquetas: ['implemento', 'estoque', `conf${VERSAO_CONF}`, ...(extra.cenario ? [extra.cenario] : [])], modelo: nome.slice(0, 120),
    nota: extra.qualidade != null && extra.qualidade >= 8 ? 5 : 4, ia_status: 'ok', criado_por: 'Estoque (Omie)',
  })
  if (error) console.warn('[maquinas] banco de fotos:', error.message)
}

// 04/12/2026 (José: "pesquisar fotos desses implementos, pois nós somos revendedores, temos autorização, porém eles não
// têm um banco de dados para nos enviar; só não pode aparecer trator de outras marcas"): até FOTOS_POR_MODELO fotos boas
// por modelo. Confere de novo as do Banco (regra nova da marca) e procura com vários termos (catálogo, em campo,
// trabalhando). Só guarda foto grande (≥ 700 px), da máquina inteira, sem trator de outra marca.
const FOTOS_POR_MODELO = Math.max(1, Math.min(8, Number(process.env.MARKETING_FOTOS_POR_MODELO) || 4))
const baixarImagem = (u: string) => fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12_000) })
  .then(async (r) => (r.ok && /^image\//.test(r.headers.get('content-type') || '') ? { buf: Buffer.from(await r.arrayBuffer()), tipo: r.headers.get('content-type')!.split(';')[0] } : null)).catch(() => null)

/** 04/12/2026: links de foto do equipamento achados pela busca na web da OpenAI (sites do fabricante e de revendas).
 *  A busca de imagem do Bing que o portal usava devolvia capa de filme e cartão do Canva para "motobomba"/"plantadeira".
 *  O link pode estar errado ou morto: quem decide é o download + a conferência (fotoEDaMaquina). */
async function fotosNaWeb(m: Pick<MaquinaEstoque, 'nome' | 'descricao' | 'marca'>): Promise<{ original: string; pagina: string }[]> {
  // 07/12/2026 (José: "precisamos economizar"): busca na web (OpenAI, de hora em hora) desligada; liga com MARKETING_FOTOS_WEB=on
  if (!process.env.OPENAI_API_KEY || process.env.MARKETING_FOTOS_WEB !== 'on') return []
  const modelo = process.env.MARKETING_IA_RESERVA && process.env.MARKETING_IA_RESERVA !== 'off' ? process.env.MARKETING_IA_RESERVA : 'gpt-5.5'
  const pedido = [
    `Equipamento agrícola no estoque de uma revenda autorizada: "${m.nome}". Descrição no sistema (abreviada): ${m.descricao.slice(0, 200)}.${m.marca ? ` Marca no cadastro: ${m.marca}.` : ''}`,
    'Descubra que equipamento é (fabricante, tipo e modelo; corrija a abreviação do sistema) e pesquise na web páginas do FABRICANTE e de revendas/lojas que mostram esse modelo.',
    'Devolva até 10 URLs DIRETAS de imagem (arquivo .jpg/.jpeg/.png/.webp, de preferência grande) que mostrem ESTE equipamento: foto de produto do fabricante e fotos dele trabalhando no campo.',
    'Evite fotos em que apareça trator que não seja Mahindra. Não invente URL: só links que você viu nas páginas. Em "pagina", a página onde a imagem está.',
  ].join('\n')
  for (let tentativa = 0; tentativa < 3; tentativa++) try {
    const r = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelo, tools: [{ type: 'web_search' }], input: pedido,
        text: { format: { type: 'json_schema', name: 'fotos_web', strict: true, schema: {
          type: 'object', additionalProperties: false, required: ['equipamento', 'imagens'],
          properties: {
            equipamento: { type: 'string' },
            imagens: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['url', 'pagina'], properties: { url: { type: 'string' }, pagina: { type: 'string' } } } },
          },
        } } },
      }),
      signal: AbortSignal.timeout(240_000),
    })
    const j = (await r.json().catch(() => ({}))) as { output?: { type: string; content?: { type: string; text?: string }[] }[]; error?: { message?: string } }
    if (r.status === 429 && tentativa < 2) {
      // limite por minuto da OpenAI (a busca na web gasta muitos tokens): espera o que ela pede e tenta de novo
      const s = Number(j.error?.message?.match(/try again in ([\d.]+)s/)?.[1]) || 20
      await new Promise((ok) => setTimeout(ok, (s + 2) * 1000)); continue
    }
    if (!r.ok) { console.warn('[fotos] busca na web:', j.error?.message || r.status); return [] }
    const txt = (j.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).find((c) => c.type === 'output_text')?.text
    if (!txt) return []
    const res = JSON.parse(txt) as { equipamento: string; imagens: { url: string; pagina: string }[] }
    console.log(`[fotos] ${m.nome} = ${res.equipamento} · ${res.imagens.length} link(s)`)
    return res.imagens.filter((x) => /^https:\/\//.test(x.url)).map((x) => ({ original: x.url, pagina: x.pagina }))
  } catch (e) { console.warn('[fotos] busca na web:', (e as Error).message); return [] }
  return []
}

export async function pesquisarFotos(m: Pick<MaquinaEstoque, 'chave' | 'nome' | 'descricao' | 'marca'>, o: { maxConferir?: number } = {}): Promise<{ boas: number; novas: number; reprovadas: string[] }> {
  const sharp = (await import('sharp')).default
  const reprovadas: string[] = []
  // 1) as que já estão no Banco e foram conferidas na regra antiga
  const { data: ja } = await sb.from('mkt_fotos').select('id, url, etiquetas, nota').eq('origem_id', ORIGEM(m.chave))
  let boas = 0
  for (const f of (ja || []) as { id: string; url: string; etiquetas: string[] | null; nota: number | null }[]) {
    if ((f.nota ?? 3) < 2) continue
    if ((f.etiquetas || []).includes(`conf${VERSAO_CONF}`)) { boas++; continue }
    const bytes = await baixarImagem(f.url)
    if (!bytes) continue   // não abriu agora: tenta na próxima rodada (não reprova por erro de conexão)
    const v = await fotoEDaMaquina(bytes.buf, m.nome, m.descricao).catch(() => null)
    if (!v) continue
    if (v.ok) { boas++; await sb.from('mkt_fotos').update({ etiquetas: [...new Set([...(f.etiquetas || []), `conf${VERSAO_CONF}`, ...(v.cenario ? [v.cenario] : [])])] }).eq('id', f.id) }
    else { reprovadas.push(v.motivo); await sb.from('mkt_fotos').update({ nota: 1, descricao: `Reprovada (04/12): ${v.motivo}`.slice(0, 300) }).eq('id', f.id) }
  }
  // 2) procura novas
  let novas = 0, olhadas = 0
  const maxConferir = o.maxConferir ?? 14
  // fontes: busca na web (fabricante e revendas); o Bing só entra se a web não trouxe nada
  const daWeb = await fotosNaWeb(m)
  const fontes = daWeb.length ? [daWeb] : [await buscarOpcoesFoto(termoFoto(m.descricao, m.marca), 12).catch(() => [])]
  const vistas = new Set(((ja || []) as { url: string }[]).map((f) => f.url))
  for (const opcoes of fontes) {
    if (boas >= FOTOS_POR_MODELO || olhadas >= maxConferir) break
    for (const op of opcoes.slice(0, 12)) {
      if (boas >= FOTOS_POR_MODELO || olhadas >= maxConferir) break
      if (vistas.has(op.original)) continue
      vistas.add(op.original)
      // baixa primeiro: foto pequena nem vale a conferência
      const b = await baixarImagem(op.original)
      if (!b || b.buf.length < 15000) continue
      const meta = await sharp(b.buf, { failOn: 'none' }).metadata().catch(() => null)
      if (!meta?.width || Math.max(meta.width, meta.height || 0) < 700) continue
      olhadas++
      const v = await fotoEDaMaquina(b.buf, m.nome, m.descricao).catch(() => null)
      if (!v?.ok) { if (v?.motivo) reprovadas.push(v.motivo); continue }
      // guarda no armazenamento do portal (a original de outro site pode sumir ou bloquear)
      const caminho = `estoque/${m.chave.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.${b.tipo.includes('png') ? 'png' : 'jpg'}`
      const up = await sb.storage.from('fotos-maquinas').upload(caminho, b.buf, { contentType: b.tipo, upsert: true })
      if (up.error) continue
      await guardarNoBanco(m.chave, m.nome, sb.storage.from('fotos-maquinas').getPublicUrl(caminho).data.publicUrl, v.motivo, v)
      boas++; novas++
    }
  }
  return { boas, novas, reprovadas }
}

/** Agendador: confere as fotos novas e guarda no Banco de fotos. Post de feed por máquina saiu (02/12: estoque só
 *  no stories, ver storiesDoEstoque). Com MARKETING_MAQUINAS_FEED=on volta a fazer o post de feed dos modelos sem post. */
export async function rodarMaquinas(max = Math.max(1, Math.min(10, Number(process.env.MARKETING_MAQUINAS_POR_VEZ) || 3))): Promise<{ resumo?: string; pular?: string }> {
  const fotos = await conferirFotos()
  if (process.env.MARKETING_MAQUINAS_FEED !== 'on') return fotos ? { resumo: `fotos do estoque: ${fotos}` } : { pular: 'nenhuma foto nova do estoque' }
  const { maquinas } = await listarMaquinas()
  const fila = maquinas.filter((m) => m.situacao === 'sem_post' && m.foto && m.fotoOk === true).slice(0, max)
  if (!fila.length) return { pular: `nenhuma máquina com foto conferida e sem post${fotos ? ` · fotos: ${fotos}` : ''}` }
  const { data: ult } = await sb.from('site_posts').select('arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(6)
  const visuais = filaDeVisuais(((ult || []) as { arte?: Partial<Visual> | null }[]).map((p) => p.arte || {}))
  const feitos: string[] = [], erros: string[] = []
  for (const [i, m] of fila.entries()) {
    try { await montarPeca(m, { chave: PREFIXO + m.chave, foto: { url: m.foto! }, formato: 'feed', redes: SOCIAIS, quando: null, status: 'ideia', visual: visuais[i % visuais.length] }); feitos.push(m.nome) }
    catch (e) { erros.push(`${m.nome}: ${(e as Error).message}`); if (/ANTHROPIC|OPENAI|quota|billing/i.test((e as Error).message)) break }
  }
  const falta = maquinas.filter((m) => m.situacao === 'sem_post').length - feitos.length
  return { resumo: `${feitos.length} post(s) de máquina: ${feitos.join(' · ')}${erros.length ? ` · erros: ${erros.join(' | ')}` : ''} · faltam ${falta}${fotos ? ` · fotos: ${fotos}` : ''}` }
}

// ------------------------------------------------------------------ conferência das fotos
type Veredito = { ok: boolean; motivo: string; em: string; v?: number }
const AREA_CONF = 'mkt_fotos_conferidas'
/** Só valem as conferidas na versão atual (VERSAO_CONF): as antigas não olhavam a marca do trator e são olhadas de novo. */
async function lerConferidas(): Promise<Record<string, Veredito>> {
  const { data } = await sb.from('empresa_painel').select('dados').eq('area', AREA_CONF).maybeSingle()
  return Object.fromEntries(Object.entries((data?.dados as Record<string, Veredito> | null) || {}).filter(([, x]) => x.v === VERSAO_CONF))
}
async function gravarConferidas(c: Record<string, Veredito>) {
  for (const x of Object.values(c)) x.v = VERSAO_CONF
  const { error } = await sb.from('empresa_painel').upsert({ area: AREA_CONF, dados: c, calculado_em: new Date().toISOString(), erro: null }, { onConflict: 'area' })
  if (error) console.warn('[maquinas] conferidas:', error.message)
}

let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())
const MOLDE_FOTO = {
  type: 'object',
  properties: {
    e_a_maquina: { type: 'boolean' }, outra_marca: { type: 'boolean' }, inteira: { type: 'boolean' },
    qualidade: { type: 'number' }, cenario: { type: 'string', enum: ['catalogo', 'campo', 'patio', 'outro'] }, motivo: { type: 'string' },
  },
  required: ['e_a_maquina', 'outra_marca', 'inteira', 'qualidade', 'cenario', 'motivo'], additionalProperties: false,
} as const
export type VereditoFoto = { ok: boolean; motivo: string; cenario?: string; qualidade?: number }
/** Versão da conferência: foto conferida numa versão antiga é olhada de novo (04/12: entrou a regra da marca). */
const VERSAO_CONF = 2

/** A IA olha a foto: é esta máquina (ou uma igual do mesmo tipo/modelo)? 04/12/2026 (José: "pesquisar fotos desses
 *  implementos ... só não pode aparecer trator de outras marcas"): reprova também trator que não seja Mahindra,
 *  máquina cortada e foto ruim. */
export async function fotoEDaMaquina(urlOuBytes: string | Buffer, nome: string, descricao: string): Promise<VereditoFoto> {
  // 04/12/2026: com os bytes na mão a IA não precisa baixar (a de reserva falhava em sites que bloqueiam)
  const sharp = (await import('sharp')).default
  const url = typeof urlOuBytes === 'string' ? urlOuBytes
    : `data:image/jpeg;base64,${(await sharp(urlOuBytes, { failOn: 'none' }).rotate().resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer()).toString('base64')}`
  const fonte = url.startsWith('data:')
    ? { type: 'base64' as const, media_type: 'image/jpeg' as const, data: url.slice(url.indexOf(',') + 1) }
    : { type: 'url' as const, url }
  const texto = [
    `Esta foto vai num post de venda da máquina "${nome}" (descrição no sistema: ${descricao.slice(0, 200)}). A Nova Tratores é revenda autorizada da marca do implemento e concessionária Mahindra.`,
    'e_a_maquina: a foto mostra claramente essa máquina/implemento (o mesmo tipo de equipamento e, se der para ver, a mesma marca/modelo); false se for outra coisa (casa, pessoa, cartaz, logo, peça solta, outro equipamento) ou se não dá para reconhecer.',
    'outra_marca: aparece algum TRATOR que não seja Mahindra (New Holland azul, John Deere verde/amarelo, Massey Ferguson, Valtra, Case, Ford, Fendt...)? Trator vermelho sem marca visível que não pareça Mahindra também conta. Implemento de outra marca NÃO conta (só trator).',
    'inteira: a máquina aparece inteira ou quase (nada importante cortado pela borda).',
    'qualidade: 0 a 10 para post profissional (nítida, bem iluminada, sem marca d\'água grande, sem texto/catálogo por cima, boa resolução).',
    'cenario: catalogo (fundo liso de estúdio) · campo (trabalhando na lavoura/pasto) · patio (parada em pátio/loja/feira) · outro.',
    'motivo: uma frase curta em português.',
  ].join('\n')
  type R = { e_a_maquina: boolean; outra_marca: boolean; inteira: boolean; qualidade: number; cenario: string; motivo: string }
  let r: R
  try {
    const resp = await ia().messages.create({
      model: process.env.MARKETING_IA_MODELO_SIMPLES || 'claude-sonnet-5-5', max_tokens: 500,   /* 07/12: conferir foto = tarefa simples */
      output_config: { format: { type: 'json_schema', schema: MOLDE_FOTO as unknown as Record<string, unknown> } },
      messages: [{ role: 'user', content: [{ type: 'image', source: fonte }, { type: 'text', text: texto }] }],
    })
    const txt = resp.content.find((b) => b.type === 'text')?.text
    if (!txt) return { ok: false, motivo: 'a IA não respondeu' }
    r = JSON.parse(txt) as R
  } catch (e) {
    // limite da Anthropic (02/12/2026): a IA de reserva olha a mesma foto
    if (!caiNaReserva(e)) throw e
    r = await jsonPelaReserva<R>({ pedido: texto, imagem: url, molde: MOLDE_FOTO as unknown as Record<string, unknown>, nome: 'foto_confere' })
  }
  const motivo = !r.e_a_maquina ? r.motivo : r.outra_marca ? `aparece trator de outra marca (${r.motivo})` : !r.inteira ? `máquina cortada (${r.motivo})` : r.qualidade < 6 ? `foto fraca, nota ${r.qualidade} (${r.motivo})` : r.motivo
  return { ok: r.e_a_maquina && !r.outra_marca && r.inteira && r.qualidade >= 6, motivo, cenario: r.cenario, qualidade: r.qualidade }
}

/** Confere as fotos ainda não olhadas; troca as erradas por uma certa da internet. Devolve um resumo curto. */
export async function conferirFotos(max = 12): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) return ''
  const { itens: todos } = await itensDoEstoque()
  const conf = await lerConferidas()
  const itens = todos.filter((i) => i.imagem_url && !conf[i.imagem_url]).slice(0, max)
  let certas = 0, trocadas = 0, sem = 0, mudou = false
  for (const it of itens) {
    const nome = bonito(termoFoto(it.descricao, null))
    try {
      const v = await fotoEDaMaquina(it.imagem_url, nome, it.descricao)
      conf[it.imagem_url] = { ...v, em: new Date().toISOString() }
      if (v.ok) { certas++; await guardarNoBanco(slug(termoFoto(it.descricao, null)), nome, it.imagem_url, v.motivo, v); continue }
      // errada: procura outra e confere (olha a miniatura do Bing, que sempre abre; guarda a original)
      let achou: string | null = null
      for (const o of (await buscarOpcoesFoto(termoFoto(it.descricao, it.marca), 8)).slice(0, 5)) {
        const w: VereditoFoto = await fotoEDaMaquina(o.miniatura, nome, it.descricao).catch(() => ({ ok: false, motivo: '' }))
        if (!w.ok) continue
        achou = await guardarFoto(it.codigo_produto, it.conta_omie, o.original, o.miniatura)
        if (achou) { conf[achou] = { ok: true, motivo: w.motivo, em: new Date().toISOString() }; await guardarNoBanco(slug(termoFoto(it.descricao, null)), nome, achou, w.motivo, w); break }
      }
      if (achou) { trocadas++; mudou = true } else sem++
    } catch (e) { console.warn('[maquinas] conferir foto:', it.descricao.slice(0, 40), (e as Error).message) }
  }
  await gravarConferidas(conf)
  if (mudou) await recalcular('maquinas').catch(() => {})   // o Pátio/Visual Estoque pegam as fotos novas
  // ângulos a mais para os stories: completa até 3 fotos por modelo (poucos modelos por rodada, para não gastar muito)
  const { maquinas } = await listarMaquinas()
  let completou = 0
  for (const m of maquinas.filter((x) => x.fotoOk === true)) {
    if (completou >= 4) break
    const tem = await fotosDoModelo(m)
    if (!tem.length && m.foto) await guardarNoBanco(m.chave, m.nome, m.foto, 'foto do estoque')
    if (tem.length >= FOTOS_POR_MODELO) continue
    await pesquisarFotos(m, { maxConferir: 8 }).catch((e) => console.warn('[maquinas] pesquisar fotos:', (e as Error).message))
    completou++
  }
  return itens.length ? `${certas} certa(s), ${trocadas} trocada(s), ${sem} sem foto boa` : ''
}

/** "Trocar foto" pela tela: opção da internet ou foto do celular. Vale para todas as unidades do modelo. */
export async function trocarFotoModelo(m: MaquinaEstoque, foto: { url?: string; miniatura?: string; arquivo?: Buffer; tipo?: string }): Promise<string> {
  const { codigo, conta } = m.itens[0]
  let publico: string | null = null
  if (foto.arquivo) {
    const tipo = /^image\/(jpeg|png|webp)$/.test(foto.tipo || '') ? foto.tipo! : 'image/jpeg'
    const caminho = `maquinas/${conta}-${codigo}.${tipo.split('/')[1].replace('jpeg', 'jpg')}`
    const up = await sb.storage.from('fotos-maquinas').upload(caminho, foto.arquivo, { contentType: tipo, upsert: true })
    if (up.error) throw new Error(up.error.message)
    publico = `${sb.storage.from('fotos-maquinas').getPublicUrl(caminho).data.publicUrl}?v=${Date.now()}`
  } else if (foto.url) publico = await guardarFoto(codigo, conta, foto.url, foto.miniatura)
  if (!publico) throw new Error('Essa foto não deu para baixar (o site bloqueia). Escolha outra.')
  for (const i of m.itens) await sb.from('produtos').update({ imagem_url: publico }).eq('codigo_produto', i.codigo).eq('conta_omie', i.conta)
  const conf = await lerConferidas()
  conf[publico] = { ok: true, motivo: 'escolhida pela equipe', em: new Date().toISOString() }
  await gravarConferidas(conf)
  await guardarNoBanco(m.chave, m.nome, publico, 'escolhida pela equipe')
  await recalcular('maquinas').catch(() => {})
  return publico
}
