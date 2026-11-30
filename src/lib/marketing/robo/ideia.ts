// =============================================================================
// Robô dos posts (26/11/2026): o Claude escreve a ideia de post para uma data especial ou um dia comum (seg/qua/sex).
// José: "tem que gerar ideias para o calendário de eventos especiais". Saída num molde fixo, pronta para virar
// post "ideia" no calendário; o que for preço/condição/nome que ele não sabe vem marcado em `confirmar`.
// Estilo aprovado: cena montada com o trator real (campo `cena`, em inglês, vai para a IA de imagem) + título curto.
// =============================================================================
import Anthropic from '@anthropic-ai/sdk'
import { ETIQUETAS, type Etiqueta } from '../fotos/ia'
import type { DataAgro } from '../redes/datasAgro'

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
  },
  required: ['tema', 'titulo', 'formato', 'arte_titulo', 'arte_frase', 'arte_destaque', 'cena', 'sacada', 'modo', 'transformacao', 'fotos', 'roteiro', 'legenda', 'hashtags', 'por_que', 'confirmar'],
  additionalProperties: false,
} as const

const INSTRUCOES = `Você é o redator de redes sociais da Nova Tratores, concessionária Mahindra em Piraju/SP (Vale do Paranapanema: café, milho, soja, cana, pecuária, pequenas e médias propriedades).
A Nova vende tratores e implementos Mahindra, peças, faz revisão na oficina própria, entrega técnica e consórcio. A Mahindra tem a maior garantia de trator do Brasil.
WhatsApp da Nova (use exatamente este): ${WHATSAPP}.
Público: produtor rural da região, que lê no celular, quer coisa prática e confia em quem conhece pelo nome.

Escreva UMA ideia de post pelo molde JSON.
Regras (aprovadas pela Nova, siga à risca):
- arte_titulo: até 5 palavras, forte, sem ponto final. arte_frase: uma frase curta (até 12 palavras). arte_destaque: um pedaço que aparece EXATAMENTE igual dentro da arte_frase (2 a 6 palavras).
- cena: em INGLÊS, 2 a 4 frases descrevendo o cenário realista em volta do trator, que LEMBRE o assunto do post (ex.: Dia do Solo = freshly plowed red soil with deep tire tracks; Dia do Mecânico = tractor workshop, gloved hands holding a wrench, open toolbox; Natal = warm Christmas fairy lights and a decorated pine at dusk). O trator real será mantido; descreva só o lugar, a luz e os objetos. Varie a hora do dia, o ângulo e o lugar entre posts.
- Legenda em português do Brasil, tom de conversa, frases curtas, do ponto de vista do cliente ("você", "na sua lavoura"). Sem emoji. Termine com um convite claro com o WhatsApp ${WHATSAPP}. Até 600 caracteres.
- Ligue o assunto ao que a Nova faz de verdade. Se a data não tem gancho forte com o negócio, faça um post simples e honesto, sem forçar venda.
- NUNCA invente preço, desconto, condição de pagamento, prazo, nome de cliente ou evento. Se precisar disso, escreva entre colchetes, ex.: [desconto], e liste em "confirmar". Nomes de técnicos: use só os da lista dada no pedido.
- Reels: roteiro de 4 a 7 cenas curtas que dá para gravar com celular na loja/oficina/campo. Feed e story: roteiro vazio.
- sacada, modo e transformacao: fora do pedido "nossa versão", deixe sacada e transformacao vazias e modo "foto".
- fotos: 2 a 5 etiquetas da lista para achar a foto do trator no banco.
- hashtags: 3 a 5 (ex.: #NovaTratores #Mahindra #Piraju).
- tema: o assunto em até 6 palavras. por_que: uma frase dizendo por que isso funciona para a Nova.`

/** Assuntos para os dias comuns; o robô sugere um e a IA escolhe outro se já saiu há pouco. */
export const TEMAS_DIA = [
  'dica de manutenção do trator (filtros, óleo, graxa)', 'revisão na oficina da Nova antes da safra', 'peças originais Mahindra no balcão',
  'garantia Mahindra, a maior do Brasil', 'trator certo para café e áreas estreitas', 'consórcio Mahindra como jeito de planejar a compra',
  'implementos para preparo do solo', 'economia de diesel no dia a dia', 'entrega técnica: o que o cliente aprende',
  'segurança na operação do trator', 'trator pequeno para chácara e horta', 'pulverização com regulagem certa',
  'bastidor da equipe da Nova', 'curiosidade sobre a Mahindra no mundo', 'cuidados com o trator na época de chuva',
]

let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())

async function pedir(pedido: string, imagem?: string | null): Promise<Ideia> {
  // com imagem (post de referência de um concorrente), a IA olha a arte antes de escrever a nossa versão
  const content: Anthropic.MessageParam['content'] = imagem
    ? [{ type: 'image', source: { type: 'url', url: imagem } }, { type: 'text', text: pedido }]
    : pedido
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
  const j = JSON.parse(txt) as Ideia
  j.fotos = (j.fotos || []).filter((e): e is Etiqueta => (ETIQUETAS as readonly string[]).includes(e))
  if (j.arte_destaque && !j.arte_frase.includes(j.arte_destaque)) j.arte_destaque = ''
  return j
}

export type Contexto = { tecnicos?: string[]; recentes?: string[]; extra?: string }
const rodape = (c: Contexto) => [
  c.tecnicos?.length ? `Técnicos da oficina hoje: ${c.tecnicos.join(', ')}.` : '',
  c.recentes?.length ? `Posts das últimas semanas (NÃO repita assunto, título nem cena parecida): ${c.recentes.join(' | ')}` : '',
  c.extra ? `Recado da equipe: ${c.extra}` : '',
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
