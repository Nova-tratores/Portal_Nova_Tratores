// =============================================================================
// Robô dos posts (26/11/2026): o Claude escreve a ideia de post para uma data especial ou um dia comum (seg/qua/sex).
// José: "tem que gerar ideias para o calendário de eventos especiais". Saída num molde fixo, pronta para virar
// post "ideia" no calendário; o que for preço/condição/nome que ele não sabe vem marcado em `confirmar`.
// Estilo aprovado: cena montada com o trator real (campo `cena`, em inglês, vai para a IA de imagem) + título curto.
// =============================================================================
import Anthropic from '@anthropic-ai/sdk'
import { ETIQUETAS, type Etiqueta } from '../fotos/ia'
import type { DataAgro } from '../redes/datasAgro'
import { caiNaReserva, jsonPelaReserva } from './reserva'
import { COMECOS_PROIBIDOS, PALAVRAS_PROIBIDAS } from './sorteio'
import { GUIA_VOZ } from './guiaVoz'

const MODELO = process.env.MARKETING_IA_MODELO || 'claude-opus-5-5'
export const WHATSAPP = '(14) 3351-6049'
/** Custo aproximado de uma ideia (Opus 5.5, ~3 mil tokens lidos e ~3 mil escritos). */
export const CUSTO_IDEIA_USD = 0.07

export type Ideia = {
  tema: string              // assunto em poucas palavras (para não repetir)
  titulo: string            // nome interno do post
  formato: 'feed' | 'reels' | 'story'
  arte_titulo: string       // texto grande da arte (até ~5 palavras)
  arte_frase: string        // frase curta embaixo
  arte_destaque: string     // pedaço EXATO da frase que vai colorido
  cena: string              // cena da imagem, em inglês, para a IA de imagem
  sacada: string            // 30/11: a ideia visual da referência em uma frase (vazio fora do "nossa versão")
  modo: 'foto' | 'conceito' // 'conceito' = o trator vira a ideia (nuvem, escultura...); 'foto' = trator real na cena
  transformacao: string     // modo conceito: o material novo do trator (inglês); vazio no modo foto
  fotos: Etiqueta[]         // etiquetas para achar a foto base no banco
  roteiro: string[]         // reels: cenas em ordem; feed/story: vazio
  legenda: string           // pronta para colar
  hashtags: string[]
  por_que: string
  confirmar: string[]
  diferenca: string         // 03/12: o que este post tem de diferente dos recentes (força a IA a comparar)
}

const MOLDE = {
  type: 'object',
  properties: {
    tema: { type: 'string' },
    titulo: { type: 'string' },
    formato: { type: 'string', enum: ['feed', 'reels', 'story'] },
    arte_titulo: { type: 'string' },
    arte_frase: { type: 'string' },
    arte_destaque: { type: 'string' },
    cena: { type: 'string' },
    sacada: { type: 'string' },
    modo: { type: 'string', enum: ['foto', 'conceito'] },
    transformacao: { type: 'string' },
    fotos: { type: 'array', items: { type: 'string', enum: [...ETIQUETAS] } },
    roteiro: { type: 'array', items: { type: 'string' } },
    legenda: { type: 'string' },
    hashtags: { type: 'array', items: { type: 'string' } },
    por_que: { type: 'string' },
    confirmar: { type: 'array', items: { type: 'string' } },
    diferenca: { type: 'string' },
  },
  required: ['tema', 'titulo', 'formato', 'arte_titulo', 'arte_frase', 'arte_destaque', 'cena', 'sacada', 'modo', 'transformacao', 'fotos', 'roteiro', 'legenda', 'hashtags', 'por_que', 'confirmar', 'diferenca'],
  additionalProperties: false,
} as const

const INSTRUCOES = `Você é o redator de redes sociais da Nova Tratores, concessionária Mahindra em Piraju/SP (Vale do Paranapanema: café, milho, soja, cana, pecuária, pequenas e médias propriedades).
A Nova vende tratores e implementos Mahindra, peças, faz revisão na oficina própria, entrega técnica e consórcio. A Mahindra tem a maior garantia de trator do Brasil.
WhatsApp da Nova (use exatamente este): ${WHATSAPP}.
Público: produtor rural da região, que lê no celular, quer coisa prática e confia em quem conhece pelo nome.

Escreva UMA ideia de post pelo molde JSON.
Regras (aprovadas pela Nova, siga à risca):
- arte_titulo: até 5 palavras e no máximo 28 caracteres, forte, sem ponto final. arte_frase: até 12 palavras e no máximo 70 caracteres. arte_destaque: copie um trecho EXATO da arte_frase, de 2 a 6 palavras, sem mudar nenhuma letra.
- cena: em INGLÊS, 2 a 4 frases descrevendo o cenário realista em volta do trator, que LEMBRE o assunto do post (ex.: Dia do Solo = freshly plowed red soil with deep tire tracks; Dia do Mecânico = tractor workshop, gloved hands holding a wrench, open toolbox; Natal = warm Christmas fairy lights and a decorated pine at dusk). O trator real será mantido; descreva só o lugar, a luz e os objetos. Varie o lugar entre posts. SEMPRE de dia, com sol iluminando a máquina de frente ou de lado: nunca contraluz, noite, pôr do sol, céu carregado ou sombra pesada sobre ela.
- Legenda em português do Brasil, tom de conversa, frases curtas, do ponto de vista do cliente ("você", "na sua lavoura"). Sem emoji. Termine com um convite claro com o WhatsApp ${WHATSAPP}. Até 600 caracteres.
- Ligue o assunto ao que a Nova faz de verdade. Se a data não tem gancho forte com o negócio, faça um post simples e honesto, sem forçar venda.
- NUNCA invente preço, desconto, condição de pagamento, prazo, nome de cliente ou evento. Se precisar disso, escreva entre colchetes, ex.: [desconto], e liste em "confirmar". Nomes de técnicos: use só os da lista dada no pedido.
- Reels: roteiro de 4 a 7 cenas curtas que dá para gravar com celular na loja/oficina/campo. Feed e story: roteiro vazio.
- sacada, modo e transformacao: fora do pedido "nossa versão", deixe sacada e transformacao vazias e modo "foto".
- fotos: 2 a 5 etiquetas da lista que descrevem O QUE A FOTO PRECISA MOSTRAR para combinar com o texto (a foto tem que fazer sentido com o post). Ex.: dica de motor/barulho → "motor", "detalhe"; pneu → "pneu"; oficina/revisão → "oficina", "equipe Nova", "detalhe"; serviço na lavoura → "trabalho em campo" + a cultura; cabine/conforto → "cabine". A primeira é a mais importante.
- hashtags: 3 a 5 (ex.: #NovaTratores #Mahindra #Piraju).
- tema: o assunto em até 6 palavras. por_que: uma frase dizendo por que isso funciona para a Nova.
- Assunto ESPECÍFICO, nunca genérico: "revisão" vira "revisão de 250 h: o que troca"; "economia" vira "marcha certa na gradagem gasta menos diesel".
- Se o pedido trouxer "POST DE HOJE", siga o tipo, a abertura, a cena e a chamada final sorteados. A cena usa a hora, o lugar e o enquadramento dados.
- A cena NÃO pode ter texto, letras, placas, logos nem marcas.
- PROIBIDO começar a legenda com: ${COMECOS_PROIBIDOS.map((c) => `"${c}"`).join(', ')}.
- PROIBIDO usar: ${PALAVRAS_PROIBIDAS.join(', ')}.
- Não use a estrutura "problema → a Nova resolve → chama no WhatsApp" se algum post recente já usou.
- diferenca: diga em uma frase o que este post tem de diferente dos posts recentes.`

/** 03/12/2026 (guia "Posts automáticos"): confere o texto antes de montar a arte. Lista vazia = ok. */
export function validarIdeia(p: Ideia): string[] {
  const erros: string[] = []
  const t = p.arte_titulo.trim(), leg = p.legenda.toLowerCase()
  if (t.length > 28) erros.push(`título da arte com ${t.length} caracteres (máximo 28)`)
  if (t.split(/\s+/).length > 5) erros.push('título da arte com mais de 5 palavras')
  if (p.arte_frase.length > 70) erros.push(`frase da arte com ${p.arte_frase.length} caracteres (máximo 70)`)
  if (p.arte_destaque && !p.arte_frase.includes(p.arte_destaque)) erros.push('destaque não é trecho exato da frase')
  if (p.legenda.length > 600) erros.push(`legenda com ${p.legenda.length} caracteres (máximo 600)`)
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(p.legenda)) erros.push('emoji na legenda')
  for (const w of PALAVRAS_PROIBIDAS) if (leg.includes(w)) erros.push(`palavra proibida: "${w}"`)
  for (const c of COMECOS_PROIBIDOS) if (leg.trimStart().startsWith(c.toLowerCase())) erros.push(`começo proibido: "${c}"`)
  return erros
}

/** Assuntos para os dias comuns; o robô sugere um e a IA escolhe outro se já saiu há pouco. */
// 02/12/2026 (José: "o feed vou deixar mais para os tratores Mahindra"): todo tema puxa um trator Mahindra
export const TEMAS_DIA = [
  'motor Mahindra: força e torque de sobra no trabalho pesado', 'economia de diesel do trator Mahindra no dia a dia', 'garantia Mahindra, a maior do Brasil',
  'trator Mahindra certo para café e áreas estreitas', 'Mahindra pequeno para chácara e horta', 'Linha 6000 Mahindra: conforto e robustez',
  'hidráulico do Mahindra levantando implemento pesado', 'manutenção simples do Mahindra (filtros, óleo, graxa)', 'peças originais Mahindra no balcão da Nova',
  'revisão do Mahindra na oficina da Nova antes da safra', 'entrega técnica do Mahindra: o que o cliente aprende', 'consórcio Mahindra como jeito de planejar a compra',
  'Mahindra, a maior fabricante de tratores do mundo', 'segurança na operação do trator Mahindra', 'Mahindra no preparo do solo e na pulverização',
]

let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())

async function pedirUmaVez(pedido: string, imagem?: string | null): Promise<Ideia> {
  // com imagem (post de referência de um concorrente), a IA olha a arte antes de escrever a nossa versão
  const content: Anthropic.MessageParam['content'] = imagem
    ? [{ type: 'image', source: { type: 'url', url: imagem } }, { type: 'text', text: pedido }]
    : pedido
  let j: Ideia
  try {
    const r = await ia().messages.create({
      model: MODELO,
      max_tokens: 6000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: MOLDE as unknown as Record<string, unknown> } },
      system: INSTRUCOES,
      messages: [{ role: 'user', content }],
    })
    if (r.stop_reason === 'refusal') throw new Error('a IA recusou esta ideia')
    const txt = r.content.find((b) => b.type === 'text')?.text
    if (!txt) throw new Error('a IA não respondeu')
    j = JSON.parse(txt) as Ideia
  } catch (e) {
    // limite da Anthropic (02/12/2026): o mesmo pedido vai para a IA de reserva
    if (!caiNaReserva(e)) throw e
    j = await jsonPelaReserva<Ideia>({ sistema: INSTRUCOES, pedido, imagem, molde: MOLDE as unknown as Record<string, unknown>, nome: 'ideia_post' })
  }
  j.fotos = (j.fotos || []).filter((e): e is Etiqueta => (ETIQUETAS as readonly string[]).includes(e))
  return j
}

/** 03/12/2026: pede a ideia e confere (validarIdeia). Errou: pede de novo com a lista de erros, até 2 vezes. Se ainda
 *  sobrar erro, usa a melhor e põe os erros em "confirmar" para a equipe ver. */
async function pedir(pedido: string, imagem?: string | null): Promise<Ideia> {
  let melhor: { j: Ideia; erros: string[] } | null = null
  for (let i = 0; i < 3; i++) {
    const j = await pedirUmaVez(!melhor ? pedido : `${pedido}\n\nA RESPOSTA ANTERIOR FOI RECUSADA por: ${melhor.erros.join('; ')}. Escreva de novo corrigindo isso.`, imagem)
    const erros = validarIdeia(j)
    if (!melhor || erros.length < melhor.erros.length) melhor = { j, erros }
    if (!erros.length) break
    console.warn(`[ideia] tentativa ${i + 1} recusada:`, erros.join(' | '))
  }
  const { j, erros } = melhor!
  if (j.arte_destaque && !j.arte_frase.includes(j.arte_destaque)) j.arte_destaque = ''
  if (erros.length) j.confirmar = [...j.confirmar, ...erros.map((e) => `Robô: ${e}`)]
  return j
}

export type Contexto = { tecnicos?: string[]; recentes?: string[]; extra?: string; sorteio?: string; cultura?: string }
const rodape = (c: Contexto) => [
  GUIA_VOZ,   // 07/12/2026: guia de voz (robo/guiaVoz.ts), em todo texto do robô
  c.tecnicos?.length ? `Técnicos da oficina hoje: ${c.tecnicos.join(', ')}.` : '',
  c.recentes?.length ? `Posts das últimas semanas (NÃO repita assunto, título nem cena parecida): ${c.recentes.join(' | ')}` : '',
  c.extra ? `Recado da equipe: ${c.extra}` : '',
  c.sorteio || '',   // 03/12: "POST DE HOJE" sorteado pelo código + últimos posts (robo/sorteio.ts)
  c.cultura ? `REGRA DE CULTURA (obrigatória, cadastro da Nova): ${c.cultura} A cena e o texto só podem usar o que está permitido.` : '',   // 03/12: trava de cultura (robo/compat.ts)
].filter(Boolean).join('\n')

/** Ideia para uma data especial do calendário do agro. */
export function ideiaParaData(data: DataAgro, c: Contexto = {}): Promise<Ideia> {
  return pedir([
    `Data: ${data.nome} (${data.d.split('-').reverse().join('/')}${data.ate ? ` a ${data.ate.split('-').reverse().join('/')}` : ''}).`,
    `Importância para a Nova: ${data.prior === 3 ? 'obrigatória' : data.prior === 2 ? 'boa' : 'opcional (só story)'}.`,
    `Formato sugerido: ${data.formato}.`,
    `Ideia anotada pelo Marketing: ${data.ideia}`,
    data.confirmar ? 'Atenção: a data ainda precisa ser confirmada; coloque isso em "confirmar".' : '',
    rodape(c),
  ].filter(Boolean).join('\n'))
}

/** 27/11/2026 (José: "sempre que a gente criar uma campanha de feira que não seja interna, já tem que ir para o
 *  calendário e gerar os posts automáticos"): os 4 momentos de cada campanha. */
export const ETAPAS_CAMPANHA = {
  antes7:   { nome: '7 dias antes', pedido: 'Post de anúncio, 7 dias antes: "vem aí". Convide a pessoa a marcar na agenda e a ir até lá.' },
  vespera:  { nome: 'véspera',      pedido: 'Post da véspera: "é amanhã". Lembrete curto e animado, com o lugar e o horário se souber.' },
  abertura: { nome: '1º dia',       pedido: 'Post do 1º dia: "começou, estamos lá". Chame para passar e conversar com a equipe da Nova.' },
  obrigado: { nome: 'depois',       pedido: 'Post de agradecimento, 1 dia depois de terminar: obrigado a quem passou; convite para continuar a conversa pelo WhatsApp.' },
} as const
export type EtapaCampanha = keyof typeof ETAPAS_CAMPANHA
export type CampanhaDoPost = {
  id: string; nome: string; tipo: string; descricao: string | null; objetivo: string | null
  data_inicio: string; data_fim: string | null; local_nome: string | null; cidade: string | null; uf: string | null
}
const TIPO_CAMPANHA: Record<string, string> = { feira: 'feira / exposição', acao_loja: 'ação na loja da Nova', campanha: 'campanha / promoção' }

/** Ideia para um dos 4 posts de uma campanha (feira, ação de loja, promoção). */
export function ideiaParaCampanha(a: CampanhaDoPost, etapa: EtapaCampanha, dia: string, c: Contexto = {}): Promise<Ideia> {
  const br = (d: string) => d.slice(0, 10).split('-').reverse().join('/')
  const lugar = [a.local_nome, [a.cidade, a.uf].filter(Boolean).join('/')].filter(Boolean).join(', ')
  return pedir([
    `Campanha da Nova: ${a.nome} (${TIPO_CAMPANHA[a.tipo] || a.tipo}).`,
    `Quando: ${br(a.data_inicio)}${a.data_fim && a.data_fim.slice(0, 10) !== a.data_inicio.slice(0, 10) ? ` a ${br(a.data_fim)}` : ''}.${lugar ? ` Onde: ${lugar}.` : ''}`,
    a.descricao ? `Sobre a campanha: ${a.descricao}` : '',
    a.objetivo ? `Objetivo: ${a.objetivo}` : '',
    `Este post sai em ${br(dia)}. ${ETAPAS_CAMPANHA[etapa].pedido}`,
    'Use o nome da campanha no título da arte ou na frase. Não invente atração, brinde, preço nem horário: se precisar, use colchetes e liste em "confirmar".',
    a.tipo === 'feira' ? 'A cena deve lembrar uma feira agropecuária (stand, bandeirolas, gente ao fundo desfocada, parque de exposições).' : '',
    a.tipo === 'acao_loja' ? 'A cena deve lembrar a frente de uma loja de tratores enfeitada para um evento.' : '',
    'Formato: feed.',
    rodape(c),
  ].filter(Boolean).join('\n'))
}

/** 30/11/2026 (José: "no 'Fazer a nossa versão' a IA já gera uma imagem relacionada ao post referência com os tratores
 *  Mahindra"): a IA olha o post do concorrente (imagem + texto) e escreve a versão da Nova, com cena parecida. */
export function ideiaParaReferencia(ref: { marca: string; legenda: string | null; tipo: string | null; imagem: string | null }, c: Contexto = {}): Promise<Ideia> {
  return pedir([
    `Post de referência: um post que deu muito certo no Instagram de ${ref.marca} (concorrente da Nova). Tipo: ${ref.tipo || 'post'}.`,
    ref.imagem ? 'A imagem anexada é a arte deles.' : 'Não temos a imagem, só o texto.',
    ref.legenda ? `Texto deles: ${ref.legenda.replace(/\s+/g, ' ').slice(0, 900)}` : '',
    'Faça a NOSSA versão: mesma ideia, mesmo clima e o que fez o post funcionar (assunto, emoção, tipo de cena), mas do jeito da Nova Tratores, com trator Mahindra e a realidade do produtor da região.',
    'NUNCA copie o texto, o slogan, a marca, o logo ou a cor de marca deles. Nada de verde e amarelo de outra marca, nada de citar a marca concorrente.',
    // 30/11/2026: antes pedia só "mesmo lugar, luz e enquadramento" e a IA perdia a ideia (trator de nuvem virou foto comum)
    'PRIMEIRO olhe a imagem e ache a SACADA VISUAL dela: o truque criativo que faz a pessoa parar de rolar (ex.: trator formado por nuvens no céu, trator em miniatura numa mão, trator desenhado a giz, trator saindo de um livro). Escreva essa sacada em uma frase no campo "sacada". Se for só uma foto bonita de trator no campo, diga isso.',
    'A nossa cena TEM que repetir a mesma sacada visual com o trator Mahindra, não só o cenário. A arte_titulo e a arte_frase devem conversar com a sacada.',
    'modo: use "conceito" quando a sacada transforma ou recria o trator (feito de nuvem, areia, luz, escultura, desenho, miniatura, gigante); use "foto" quando o trator aparece normal, de verdade, num lugar.',
    // 30/11/2026 (José: "precisa ser um Mahindra"; o prompt dele com "a giant Mahindra 6075E ... formed out of dense, realistic
    // white cumulus clouds" ficou ótimo): o pedido da imagem é montado em robo/conceito.ts com o NOME do modelo e as peças do
    // trator; aqui a IA só escreve o material (transformacao) e o lugar (cena), no mesmo estilo.
    'cena (em inglês): no modo "conceito", o LUGAR, a luz e no que o trator se apoia, copiando a composição da referência, sem descrever o trator (ex.: "Resting on a cloud bank against a rich, deep blue gradient sky. Below the horizon, a vibrant green cultivated crop field with perspective lines stretches into the distance, illuminated by warm golden hour sunlight from the right."). No modo "foto", descreva só o lugar, a luz e os objetos em volta do trator real, parecidos com os da referência. Nunca acrescente implemento nem objeto que a referência não tem.',
    'transformacao (em inglês, só no modo "conceito"; no modo "foto" deixe vazio): como o trator vira o material da sacada, forte e bem visível, copiando a textura da referência (ex.: "completely formed out of dense, realistic white cumulus clouds"; "sculpted entirely from golden sand"). Material denso e marcado, nunca neblina transparente.',
    'Formato: feed.',
    rodape(c),
  ].filter(Boolean).join('\n'), ref.imagem)
}

/** Ideia para um dia comum (seg/qua/sex), sem data especial. */
export function ideiaParaDia(dia: string, temaSugerido: string, c: Contexto = {}): Promise<Ideia> {
  const sem = new Date(`${dia}T12:00:00-03:00`).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' })
  return pedir([
    `Dia comum: ${sem}, ${dia.split('-').reverse().join('/')} (sem data comemorativa).`,
    `Assunto sugerido: ${temaSugerido}. Se esse assunto já saiu nos posts recentes, escolha outro útil para o produtor.`,
    'Formato: feed.',
    rodape(c),
  ].filter(Boolean).join('\n'))
}

/** 02/12/2026 (José: "conectar o estoque aqui, pra gente sempre conseguir gerar post de cada máquina em estoque";
 *  "sem preço"): post de uma máquina/implemento que está no estoque da Nova, pronta entrega. A foto é a da própria
 *  máquina; a cena descreve só o lugar em volta DELA (não de um trator). */
type PontoForte = { titulo: string; texto: string; numero: string | null }
/** 07/12/2026: pontos = os APROVADOS da biblioteca (folder/manual do fabricante); foco = o assunto da vez na fila. */
export type MaquinaDoPost = { nome: string; descricao: string; familia: string; marca: string; qtd: number; usada: boolean; pontos?: PontoForte[]; foco?: PontoForte | null }
/** 02/12/2026 (José: "posts por problemas que elas solucionam, vantagens, o que é bom para ela fazer"): o tema gira
 *  a cada post da mesma máquina. */
export const TEMAS_MAQUINA = {
  problema: 'O PROBLEMA QUE ELA RESOLVE: comece pela dor do produtor no dia a dia (ex.: pasto tomado, adubo mal distribuído, perda de tempo) e mostre que esta máquina resolve.',
  vantagem: 'AS VANTAGENS DELA: o que o produtor ganha com ela (tempo, economia, qualidade do serviço, menos mão de obra), em frases curtas e concretas.',
  utilidade: 'A UTILIDADE NA PRÁTICA: o melhor trabalho para ela fazer, em que cultura/época, mostrando ela em uso para o cliente entender para que serve.',
} as const
export type TemaMaquina = keyof typeof TEMAS_MAQUINA
export function ideiaParaMaquina(m: MaquinaDoPost, c: Contexto = {}, tema?: TemaMaquina, formato: 'feed' | 'story' = 'feed'): Promise<Ideia> {
  return pedir([
    `Post de MÁQUINA EM ESTOQUE (pronta entrega na Nova): ${m.nome}.`,
    tema ? `Tema deste post: ${TEMAS_MAQUINA[tema]}` : '',
    formato === 'story' ? 'É um STORY (tela em pé, some em 24 h): arte_titulo bem curto e forte, arte_frase direta; a cena deve mostrar a máquina TRABALHANDO no tema acima.' : '',
    `Descrição no sistema: ${m.descricao}. Família: ${m.familia}.${m.marca ? ` Marca: ${m.marca}.` : ''}`,
    m.usada ? 'É SEMINOVA/USADA: diga "seminova" e coloque em "confirmar" o estado e o ano para a equipe conferir.' : 'É NOVA.',
    m.qtd > 1 ? `Há ${m.qtd} unidades.` : '',
    'Objetivo: mostrar a máquina, para que ela serve na lavoura da região e chamar no WhatsApp. NÃO fale preço nem condição (nada de [preço]).',
    m.foco ? `ASSUNTO DESTE POST (fila aprovada pela equipe): "${m.foco.titulo}": ${m.foco.texto}${m.foco.numero ? ` (${m.foco.numero})` : ''}. O post fala SÓ disso; arte_titulo e arte_frase giram em torno deste ponto.` : '',
    m.pontos?.length ? `PONTOS FORTES APROVADOS desta máquina (do folder/manual do fabricante; pode citar estes números como estão):\n${m.pontos.map((p) => `- ${p.titulo}: ${p.texto}${p.numero ? ` [${p.numero}]` : ''}`).join('\n')}` : '',
    m.pontos?.length ? 'NÃO invente especificação além da descrição e dos pontos aprovados acima; se precisar de outra, ponha entre colchetes e em "confirmar".' : 'NÃO invente especificação técnica que não esteja na descrição; se precisar, ponha entre colchetes e em "confirmar".',
    'cena: em INGLÊS, o lugar em volta DESTA máquina (não é um trator): a foto real dela será mantida igual. Ex.: roçadeira = pasture with tall grass partly mowed; pulverizador = young soybean rows in bright morning sun; adubadeira = field ready for planting. Se o pedido trouxer a REGRA DE CULTURA, use SÓ a cultura e o cenário permitidos, e o texto não pode citar cultura proibida nem prometer trabalho que a máquina não faz.',
    'arte_titulo: o nome comercial curto da máquina (até 5 palavras). arte_frase: o benefício + "pronta entrega".',
    `fotos: deixe vazio. Formato: ${formato}.`,
    rodape(c),
  ].filter(Boolean).join('\n'))
}

/** 03/12/2026 (guia do Conteúdo, Fase 2 — "Tenho uma foto"): a equipe manda a foto (de verdade, da Nova) e a IA escreve o
 *  post em cima dela. A foto entra como está na arte; a cena não é usada. */
export function ideiaParaFoto(foto: string, tema: string, formato: 'feed' | 'story', c: Contexto = {}): Promise<Ideia> {
  return pedir([
    'A imagem anexada é uma FOTO REAL da Nova Tratores, enviada pela equipe. Escreva o post sobre o que aparece nela.',
    tema ? `O que a equipe disse sobre a foto (siga isso): ${tema}` : 'A equipe não escreveu nada: descreva com cuidado só o que dá para ver, sem inventar nome de cliente, lugar ou modelo que não esteja legível.',
    'Se aparecer gente, não invente nomes; se precisar do nome, use [nome] e liste em "confirmar".',
    'cena: deixe vazio (a foto real é usada como está). fotos: deixe vazio.',
    `Formato: ${formato}.`,
    rodape(c),
  ].filter(Boolean).join('\n'), foto)
}
