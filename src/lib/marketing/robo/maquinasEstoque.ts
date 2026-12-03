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
import { ANGULOS_MAQUINA, CUSTO_CENA_USD, imagemPronta, montarCenaMaquina } from './cena'
import { gerarPecas, guardarCena, type Camadas } from './camadas'
import { filaDeVisuais, type Visual } from './robo'
import type { RedeId } from '../redes/redes'
import { caiNaReserva, jsonPelaReserva } from './reserva'
import { regraDaMaquina, type Compat } from './compat'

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
export async function gerarPostMaquina(m: MaquinaEstoque, visual?: Visual, semCena = false, etapa?: (e: Etapa) => unknown, quando: { dia: string; hora: string; formato: 'story' | 'feed' } | null = null): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('IA de texto não configurada (ANTHROPIC_API_KEY)')
  if (!imagemPronta()) throw new Error('IA de imagem não configurada (OPENAI_API_KEY)')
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
    const regra = await regraDaMaquina(m.chave, m.nome, o.quando)
    const { data: tit } = await sb.from('site_posts').select('titulo').eq('maquina', m.nome.slice(0, 120)).order('criado_em', { ascending: false }).limit(12)
    await o.etapa?.('texto')
    const ideia = await ideiaParaMaquina({ nome: m.nome, descricao: m.descricao, familia: m.familia, marca: m.marca, qtd: m.qtd, usada: m.usada },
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
    }
    await o.etapa?.('conferindo')
    const pecas = await gerarPecas(camadas)
    const midia: Record<string, string> = { feed: pecas.feed, vertical: pecas.vertical, ...(pecas.video && o.formato === 'feed' ? { video: pecas.video } : {}), stories: 'instagram,facebook' }
    const notas = [
      `Criado pelo robô das máquinas do estoque (${m.nome}, ${m.qtd} un., ${m.dias} dias no estoque)${o.tema ? `, tema: ${o.tema}` : ''}.${o.status === 'pronto' ? ' Sai sozinho na hora marcada; apague ou edite se algo estiver errado.' : ' Confira antes de marcar Pronto.'}`,
      // 03/12/2026: aviso de época (fora da janela de uso) só avisa, não bloqueia
      [regra.avisoEpoca, ...ideia.confirmar].filter(Boolean).length ? `Conferir:\n${[regra.avisoEpoca, ...ideia.confirmar].filter(Boolean).map((c) => `- ${c}`).join('\n')}` : '',
    ].filter(Boolean).join('\n\n')
    const { data: p, error } = await sb.from('site_posts').insert({
      titulo: ideia.titulo.slice(0, 120), legenda: `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.slice(0, 5000),
      redes: o.redes, formato: o.formato === 'story' ? 'story' : 'feed', midia, quando: o.quando, status: o.status, resultado: {}, notas,
      arte: camadas, etiqueta_tipo: 'maquina', gente_real: false, gancho: 'outro', maquina: m.nome.slice(0, 120), criado_por: 'Robô de posts', atualizado_por: 'Robô de posts',
    }).select('id').single()
    if (error) throw new Error(`criar o post: ${error.message}`)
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
const HORAS_STORIES = ['08:00', '10:00', '12:00', '15:00', '18:00']
const TEMAS_RODA: TemaMaquina[] = ['problema', 'vantagem', 'utilidade']
const PREFIXO_STORY = 'story:'

/** `hora`: faz só 1 story naquela hora (botão "Gerar" da vaga no calendário, depois de apagar um no X). */
export async function storiesDoEstoque(dia = somarDias(hojeSP(), 1), quantos = Math.max(1, Math.min(10, Number(process.env.MARKETING_STORIES_ESTOQUE_DIA) || 5)), hora?: string): Promise<{ resumo?: string; pular?: string }> {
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
        chave: `${PREFIXO_STORY}${m.chave}:${dia}${hora ? `:${Date.now()}` : ''}`, foto, formato: 'story', redes: [], status: 'pronto',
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
async function fotosDoModelo(m: MaquinaEstoque): Promise<{ url: string; id: string }[]> {
  const { data } = await sb.from('mkt_fotos').select('id, url, usada_em').eq('origem_id', ORIGEM(m.chave)).order('usada_em').order('criado_em')
  return ((data || []) as { id: string; url: string }[]).map((f) => ({ id: f.id, url: f.url }))
}
async function guardarNoBanco(chave: string, nome: string, url: string, descricao: string) {
  const { data: tem } = await sb.from('mkt_fotos').select('id').eq('origem_id', ORIGEM(chave)).eq('url', url).maybeSingle()
  if (tem) return
  const { error } = await sb.from('mkt_fotos').insert({
    url, miniatura: url, origem: 'envio', origem_id: ORIGEM(chave), origem_titulo: `Estoque: ${nome}`, descricao: descricao.slice(0, 300),
    etiquetas: ['implemento', 'estoque'], modelo: nome.slice(0, 120), nota: 4, ia_status: 'ok', criado_por: 'Estoque (Omie)',
  })
  if (error) console.warn('[maquinas] banco de fotos:', error.message)
}
/** Até 3 fotos conferidas por modelo: completa com opções do Bing (de outro ângulo) que a IA aprovar. */
async function completarAngulos(chave: string, nome: string, descricao: string, marca: string, jaTem: number) {
  if (jaTem >= 3) return
  let falta = 3 - jaTem
  for (const o of (await buscarOpcoesFoto(termoFoto(descricao, marca), 10)).slice(0, 6)) {
    if (falta <= 0) break
    const v = await fotoEDaMaquina(o.miniatura, nome, descricao).catch(() => ({ ok: false, motivo: '' }))
    if (!v.ok) continue
    // guarda no armazenamento do portal (a original de outro site pode sumir ou bloquear)
    const b = await fetch(o.original, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10_000) }).then(async (r) => (r.ok && /^image\//.test(r.headers.get('content-type') || '') ? { buf: Buffer.from(await r.arrayBuffer()), tipo: r.headers.get('content-type')!.split(';')[0] } : null)).catch(() => null)
      || await fetch(o.miniatura).then(async (r) => (r.ok ? { buf: Buffer.from(await r.arrayBuffer()), tipo: 'image/jpeg' } : null)).catch(() => null)
    if (!b || b.buf.length < 6000) continue
    const caminho = `estoque/${chave.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.${b.tipo.includes('png') ? 'png' : 'jpg'}`
    const up = await sb.storage.from('fotos-maquinas').upload(caminho, b.buf, { contentType: b.tipo, upsert: true })
    if (up.error) continue
    await guardarNoBanco(chave, nome, sb.storage.from('fotos-maquinas').getPublicUrl(caminho).data.publicUrl, v.motivo)
    falta--
  }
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
type Veredito = { ok: boolean; motivo: string; em: string }
const AREA_CONF = 'mkt_fotos_conferidas'
async function lerConferidas(): Promise<Record<string, Veredito>> {
  const { data } = await sb.from('empresa_painel').select('dados').eq('area', AREA_CONF).maybeSingle()
  return ((data?.dados as Record<string, Veredito> | null) || {})
}
async function gravarConferidas(c: Record<string, Veredito>) {
  const { error } = await sb.from('empresa_painel').upsert({ area: AREA_CONF, dados: c, calculado_em: new Date().toISOString(), erro: null }, { onConflict: 'area' })
  if (error) console.warn('[maquinas] conferidas:', error.message)
}

let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())
const MOLDE_FOTO = { type: 'object', properties: { ok: { type: 'boolean' }, motivo: { type: 'string' } }, required: ['ok', 'motivo'], additionalProperties: false } as const

/** A IA olha a foto: é esta máquina (ou uma igual do mesmo tipo/modelo)? */
export async function fotoEDaMaquina(url: string, nome: string, descricao: string): Promise<{ ok: boolean; motivo: string }> {
  const texto = [
    `Esta foto vai num post de venda da máquina "${nome}" (descrição no sistema: ${descricao.slice(0, 200)}).`,
    'ok = true só se a foto mostra claramente essa máquina/implemento (o mesmo tipo de equipamento e, se der para ver, a mesma marca/modelo), inteira ou quase, sem ser cartaz, catálogo cheio de texto, peça solta ou outro equipamento.',
    'ok = false se for outra coisa (casa, pessoa, cartaz, logo, outro tipo de máquina) ou se não dá para reconhecer. motivo: uma frase curta em português.',
  ].join('\n')
  let txt: string | undefined
  try {
    const r = await ia().messages.create({
      model: process.env.MARKETING_IA_MODELO || 'claude-opus-5-5', max_tokens: 400,
      output_config: { format: { type: 'json_schema', schema: MOLDE_FOTO as unknown as Record<string, unknown> } },
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'url', url } }, { type: 'text', text: texto }] }],
    })
    txt = r.content.find((b) => b.type === 'text')?.text
  } catch (e) {
    // limite da Anthropic (02/12/2026): a IA de reserva olha a mesma foto
    if (!caiNaReserva(e)) throw e
    return jsonPelaReserva<{ ok: boolean; motivo: string }>({ pedido: texto, imagem: url, molde: MOLDE_FOTO as unknown as Record<string, unknown>, nome: 'foto_confere' })
  }
  if (!txt) return { ok: false, motivo: 'a IA não respondeu' }
  return JSON.parse(txt) as { ok: boolean; motivo: string }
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
      if (v.ok) { certas++; await guardarNoBanco(slug(termoFoto(it.descricao, null)), nome, it.imagem_url, v.motivo); continue }
      // errada: procura outra e confere (olha a miniatura do Bing, que sempre abre; guarda a original)
      let achou: string | null = null
      for (const o of (await buscarOpcoesFoto(termoFoto(it.descricao, it.marca), 8)).slice(0, 5)) {
        const w = await fotoEDaMaquina(o.miniatura, nome, it.descricao).catch(() => ({ ok: false, motivo: '' }))
        if (!w.ok) continue
        achou = await guardarFoto(it.codigo_produto, it.conta_omie, o.original, o.miniatura)
        if (achou) { conf[achou] = { ok: true, motivo: w.motivo, em: new Date().toISOString() }; await guardarNoBanco(slug(termoFoto(it.descricao, null)), nome, achou, w.motivo); break }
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
    if (tem.length >= 3) continue
    await completarAngulos(m.chave, m.nome, m.descricao, m.marca, Math.max(1, tem.length)).catch((e) => console.warn('[maquinas] ângulos:', (e as Error).message))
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
