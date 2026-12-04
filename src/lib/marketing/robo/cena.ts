// =============================================================================
// Cena do post (26/11/2026, estilo aprovado pelo José: "Agora sim"). Pega a foto REAL de um trator (banco de fotos)
// e pede à OpenAI (images/edits, gpt-image-2) para montar o cenário em volta dele, mantendo o trator igual.
// A IA de texto (Claude) escreve a cena em inglês no campo `cena` da ideia; aqui só se junta com as regras fixas.
// Usa OPENAI_API_KEY (a mesma do Assistente). ~30 s e alguns centavos por cena.
//
// 30/11/2026: o modo conceito (trator de nuvem, escultura...) fica em robo/conceito.ts e usa `editar` daqui.
// =============================================================================
import sharp from 'sharp'

const MODELO = process.env.MARKETING_IMAGEM_MODELO || 'gpt-image-2'
/** Custo aproximado por cena (1024x1536, medium), para o caderno do robô. */
export const CUSTO_CENA_USD = 0.06

/** 03/12/2026 (guia do Conteúdo, trava de iluminação): "a máquina nunca pode ficar escura; é ela que vende". */
export const LUZ = 'LIGHTING (mandatory): bright daylight with the sun lighting the machine from the FRONT or the SIDE, the machine well lit, sharp and with every detail visible. NO backlight (sun behind the machine), no night, no dusk, no sunset, no dark or stormy sky, no heavy shadow on the machine, no dark cinematic filter, no vignette. True-to-life colors: Mahindra red, the original paint of the implement, readable logos.'

// 04/12/2026 (José, "10 erros mais comuns em geradores de posts": "pode aplicar o que não tem"):
// 7) mesma cara em todos os posts: sempre foto comercial real, nunca 3D/ilustração/pintura;
// 2) cores de concorrente proibidas na pintura de máquina; 8) gente em escala certa, mãos e rostos naturais;
// 6) composição com espaço livre (regra dos terços) — e o conferente agora confere isso.
export const ESTILO_FOTO = 'STYLE (mandatory, same on every post): professional commercial photograph shot on a full-frame camera with a 35mm lens, natural color grading, rule of thirds, sharp focus on the machine. NEVER a 3D render, CGI, illustration, painting, cartoon or HDR look.'
export const CORES_PROIBIDAS = 'NO competitor colors on any machine: no John Deere green and yellow, no New Holland blue, no Valtra or Massey Ferguson schemes, no mixed parts from other brands. Tractors are only Mahindra red.'
export const GENTE = 'PEOPLE (if any): correct human scale next to the machine (an adult standing is a little taller than the rear tire, never giant or tiny), natural hands with five fingers, natural faces or seen from behind, Brazilian farm workwear.'

const REGRAS = [
  'Realistic photograph, high detail, looks like a real photo taken in the countryside of São Paulo state, Brazil.',
  ESTILO_FOTO, LUZ, CORES_PROIBIDAS, GENTE,
  'Keep this exact Mahindra tractor unchanged: same shape, red and black colors, logos, model badges, cab and tires. Do not redraw or restyle the tractor.',
  // teste de 26/11: a IA trocou o "2025" do capô por "2030" e escreveu "Malnbre" nas caixas
  'Do NOT change, add or invent any numbers, model names or letters on the tractor: copy its badges exactly as they are. Any boxes, signs or objects in the scene must be plain, without printed words or logos.',
  'No text, no letters, no watermarks. No recognizable faces; hands or people seen from behind are fine.',
].join(' ')

export const imagemPronta = () => !!process.env.OPENAI_API_KEY

/** 03/12/2026: foto que serve de base para cena = trator inteiro. Close de motor/detalhe faz a IA inventar o resto
 *  (post da Supersafra: foto de um consultor com o filtro de ar → trator deformado). */
export const fotoInteira = (etiquetas: string[] = []) => !etiquetas.some((e) => ['detalhe', 'motor', 'close na marca'].includes(e))

const norm = (b: Buffer) => sharp(b, { failOn: 'none' }).rotate().resize({ width: 1536, height: 1536, fit: 'inside', withoutEnlargement: true }).png().toBuffer()

export async function editar(imagem: Buffer, prompt: string): Promise<Buffer> {
  if (!imagemPronta()) throw new Error('IA de imagem não configurada (OPENAI_API_KEY)')
  // a OpenAI pede PNG até 4 MB (e quadrado ou retrato funciona bem): normaliza aqui
  const png = await norm(imagem)
  const fd = new FormData()
  fd.append('model', MODELO)
  fd.append('size', '1024x1536')
  fd.append('quality', 'medium')
  fd.append('prompt', prompt)
  fd.append('image', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'trator.png')
  const r = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: fd, signal: AbortSignal.timeout(180_000),
  })
  const j = (await r.json().catch(() => ({}))) as { data?: { b64_json?: string }[]; error?: { message?: string } }
  const b64 = j.data?.[0]?.b64_json
  if (!r.ok || !b64) throw new Error(`IA de imagem: ${j.error?.message || `HTTP ${r.status}`}`)
  return Buffer.from(b64, 'base64')
}

// -----------------------------------------------------------------------------
// Conferente de fidelidade (03/12/2026, José: "sempre tem que comparar o nível de fidelidade dos tratores que a IA faz.
// Não pode ser diferente dos reais, tem que ser idêntico" — a IA abriu o capô do 6075 e deformou o trator no post da
// Supersafra). Cada cena gerada é comparada com a foto real; abaixo da nota mínima gera de novo; se nenhuma passar,
// a cena NÃO é usada (erro com as diferenças), para nunca sair trator diferente do real.
// -----------------------------------------------------------------------------
const NOTA_MINIMA = Number(process.env.MARKETING_FIDELIDADE_MIN || 8)
const TENTATIVAS = 3
/** nota = trator fiel ao real; edicao = parece foto real (03/12: José pediu critério "tanto no trator quanto na edição");
 *  luz = máquina bem iluminada (visão + medida); cultura_ok = cultura e cenário coerentes com a máquina (guia do Conteúdo). */
/** 04/12/2026: texto_limpo = a área onde vai o título está calma (erro 6); pessoas_ok = gente em escala, sem mão/rosto
 *  deformado (erro 8). */
export type Fidelidade = { nota: number; edicao: number; luz: number; cultura_ok: boolean; outra_marca: boolean; texto_limpo: boolean; pessoas_ok: boolean; diferencas: string[] }
const passou = (f: Fidelidade) => f.nota >= NOTA_MINIMA && f.edicao >= NOTA_MINIMA && f.luz >= LUZ_MINIMA && f.cultura_ok && !f.outra_marca && f.texto_limpo && f.pessoas_ok
const total = (f: Fidelidade) => Math.min(f.nota, f.edicao, f.luz) * 10 + f.nota + f.edicao + f.luz + (f.cultura_ok ? 20 : 0) + (f.outra_marca ? -40 : 0) + (f.texto_limpo ? 8 : 0) + (f.pessoas_ok ? 10 : 0)

// -----------------------------------------------------------------------------
// Trava de iluminação (03/12/2026): medida objetiva na caixa da máquina (a IA devolve onde ela está) + pergunta por visão.
// Limites configuráveis; calibrar com as artes boas já publicadas (scripts de calibração: ver medirLuz).
// -----------------------------------------------------------------------------
const LUZ_MINIMA = Number(process.env.MARKETING_LUZ_MIN || 7)
// Calibrado em 03/12/2026 com as cenas aprovadas/publicadas (caixa da máquina): brilho 65–148, pretos 0–26%,
// contraste 42–64. Pneu e chassi pretos puxam a média para baixo, então o mínimo fica abaixo da pior aprovada.
export const LIMITES_LUZ = {
  brilho: Number(process.env.MARKETING_LUZ_BRILHO_MIN || 58),      // média de luminância 0..255 na máquina
  pretos: Number(process.env.MARKETING_LUZ_PRETOS_MAX || 0.35),    // fração de pixels quase pretos (< 30)
  contraste: Number(process.env.MARKETING_LUZ_CONTRASTE_MIN || 25), // desvio padrão da luminância
}
export type Caixa = { x: number; y: number; w: number; h: number }   // 0..1, relativo à imagem
export type MedidaLuz = { brilho: number; pretos: number; contraste: number; ok: boolean }

/** Mede a luz numa região (padrão: imagem inteira). */
export async function medirLuz(img: Buffer, caixa?: Caixa | null): Promise<MedidaLuz> {
  let s = sharp(img, { failOn: 'none' }).rotate()
  if (caixa && caixa.w > 0.05 && caixa.h > 0.05) {
    const m = await s.metadata()
    const W = m.width || 1, H = m.height || 1
    const left = Math.max(0, Math.round(caixa.x * W)), top = Math.max(0, Math.round(caixa.y * H))
    s = sharp(img, { failOn: 'none' }).rotate().extract({ left, top, width: Math.max(8, Math.min(W - left, Math.round(caixa.w * W))), height: Math.max(8, Math.min(H - top, Math.round(caixa.h * H))) })
  }
  const { data } = await s.resize({ width: 256, height: 256, fit: 'inside' }).greyscale().raw().toBuffer({ resolveWithObject: true })
  let soma = 0, soma2 = 0, pretos = 0
  for (const v of data) { soma += v; soma2 += v * v; if (v < 30) pretos++ }
  const n = data.length || 1, brilho = soma / n
  const r = { brilho: Math.round(brilho), pretos: Math.round((pretos / n) * 100) / 100, contraste: Math.round(Math.sqrt(Math.max(0, soma2 / n - brilho * brilho))) }
  return { ...r, ok: r.brilho >= LIMITES_LUZ.brilho && r.pretos <= LIMITES_LUZ.pretos && r.contraste >= LIMITES_LUZ.contraste }
}

/** Foto de origem escura: clareia (gama + brilho, sem mexer na cor) antes de gerar. Se nem assim ficar boa, avisa. */
export async function clarearFoto(img: Buffer): Promise<Buffer> {
  const m = await medirLuz(img)
  if (m.brilho >= LIMITES_LUZ.brilho * 0.9) return img
  const ganho = Math.min(1.8, Math.max(1.1, (LIMITES_LUZ.brilho + 15) / Math.max(20, m.brilho)))
  const clara = await sharp(img, { failOn: 'none' }).rotate().gamma(2.2, 1.6).modulate({ brightness: ganho }).png().toBuffer()
  const m2 = await medirLuz(clara)
  if (m2.brilho < LIMITES_LUZ.brilho * 0.75) throw new Error(`Foto escura: a foto da máquina está escura demais (brilho ${m.brilho}, mesmo clareando ficou ${m2.brilho}). Troque a foto.`)
  console.log(`[cena] foto escura clareada: brilho ${m.brilho} → ${m2.brilho}`)
  return clara
}

const dataUrl = async (b: Buffer) => `data:image/jpeg;base64,${(await sharp(b, { failOn: 'none' }).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()).toString('base64')}`

/** Compara a máquina da foto real (1ª) com a da cena gerada (2ª). Nota 0 a 10 (10 = idêntica). */
export async function conferirFidelidade(real: Buffer, gerada: Buffer, oQue = 'trator', cultura = '', texto: 'alto' | 'baixo' = 'alto'): Promise<Fidelidade> {
  const { jsonPelaReserva } = await import('./reserva')
  const num = { type: 'number' }
  const f = await jsonPelaReserva<Fidelidade & { inteira: boolean; caixa: Caixa }>({
    nome: 'fidelidade',
    imagens: [await dataUrl(real), await dataUrl(gerada)],
    molde: { type: 'object', properties: {
      inteira: { type: 'boolean' }, nota: num, edicao: num, luz: num, cultura_ok: { type: 'boolean' }, outra_marca: { type: 'boolean' },
      texto_limpo: { type: 'boolean' }, pessoas_ok: { type: 'boolean' },
      caixa: { type: 'object', properties: { x: num, y: num, w: num, h: num }, required: ['x', 'y', 'w', 'h'], additionalProperties: false },
      diferencas: { type: 'array', items: { type: 'string' } },
    }, required: ['inteira', 'nota', 'edicao', 'luz', 'cultura_ok', 'outra_marca', 'texto_limpo', 'pessoas_ok', 'caixa', 'diferencas'], additionalProperties: false },
    sistema: 'Você é um inspetor rigoroso de fidelidade de produto para a concessionária. Compare a máquina, nunca o cenário.',
    pedido: `A 1ª imagem é a foto REAL do ${oQue}. A 2ª foi gerada por IA colocando esse ${oQue} num cenário novo.
O ${oQue} da 2ª precisa ser IDÊNTICO ao real. Compare só a máquina (ignore cenário, luz, ângulo da câmera e pessoas):
formato do capô e da carroceria; capô/portas na mesma posição (aberto x fechado); cabine ou capota/arco (presença e formato);
rodas e pneus (tamanho, quantidade, aro, desenho); cores e onde ficam; logotipos, faixas, números e letras (mesmo texto);
peças a mais ou a menos; deformações (partes tortas, derretidas, fora de proporção, misturadas, roda oval, cabine
assimétrica, mangueira hidráulica solta ou flutuando, implemento fundido no trator de jeito impossível).
${oQue === 'trator' ? 'Carreta ou implemento engatado ATRÁS do trator faz parte do cenário (pode mudar); o carregador frontal, se houver, é do trator.\n' : ''}Letra pequena que só ficou borrada ou ilegível pela distância não conta; conta texto ou número DIFERENTE (ex.: 5050 virou 5080).
Nota de 0 a 10: 10 = idêntico; 8 = só diferença mínima que um cliente não perceberia; 5 = mesmo modelo com uma peça
errada visível; 2 = deformado (capô, cabine ou rodas tortos, derretidos, fora de proporção, peças misturadas); 0 = outra
máquina. Seja muito exigente: qualquer peça mudada, capô aberto que estava fechado ou texto diferente = no máximo 5;
qualquer deformação = no máximo 2.
REGRA DE OURO: a foto real precisa mostrar a máquina INTEIRA (ou quase). Se a 1ª imagem é só um pedaço (close de motor,
pessoa na frente, detalhe), a IA inventou o resto: marque inteira=false e dê no máximo 2.
Liste as diferenças em português, curtas (vazio se não houver).
EDIÇÃO (nota "edicao", 0 a 10, só da 2ª imagem): parece UMA foto real? Desconte perspectiva/horizonte diferente entre
máquina e fundo (máquina "flutuando"), luz e sombra em direções diferentes, sem contato com o chão, borda recortada ou
serrilhada, cor/nitidez diferente do resto, escala errada perto das pessoas, pessoas ou objetos deformados, cara de 3D,
ilustração, pintura ou HDR exagerado (tem que ser foto comercial real). 10 = foto real
impecável; 8 = só um fotógrafo perceberia; 5 = dá para notar montagem; 2 = claramente colado ou artificial.
Coloque também os problemas de edição na lista de diferenças, começando com "Edição:".
LUZ (nota "luz", 0 a 10, só da 2ª imagem): a máquina está bem iluminada, nítida e com os detalhes visíveis? Desconte contraluz
(sol atrás dela), máquina escura ou em sombra pesada, noite/entardecer, céu carregado, filtro escuro ou vinheta. 10 = sol de
frente ou de lado, máquina clara; 5 = dá para ver mas está apagada; 2 = escura/contraluz. Problemas com "Luz:" na lista.
caixa: onde a máquina está na 2ª imagem (x, y, largura, altura de 0 a 1, canto de cima à esquerda).
OUTRA MARCA (outra_marca): somos concessionária Mahindra. outra_marca = true se na 2ª imagem aparece QUALQUER trator que
não seja Mahindra vermelho (ex.: New Holland azul, John Deere verde e amarelo, Massey Ferguson, Case, Valtra, logos dessas
marcas), mesmo puxando o implemento ou ao fundo. Também conta máquina pintada com as cores de concorrente (verde e amarelo
John Deere, azul New Holland). Problema com "Marca:" na lista.
ESPAÇO PARA O TEXTO (texto_limpo): o título vai ser escrito no terço de ${texto === 'baixo' ? 'BAIXO' : 'CIMA'} da 2ª imagem.
texto_limpo = true se essa faixa é calma e simples (céu, chão, parede, fundo desfocado), sem a máquina nem detalhe forte
(galhos, grade, reflexo); false se a máquina ou algo carregado ocupa essa faixa. Problema com "Espaço:" na lista.
PESSOAS (pessoas_ok): se aparece gente, está na escala certa perto da máquina (nem gigante nem minúscula), com mãos e rosto
naturais (sem dedo a mais, sem rosto derretido)? Sem gente = true. Problema com "Pessoas:" na lista.
${cultura ? `CULTURA E CENÁRIO (cultura_ok): esta máquina só pode aparecer assim: ${cultura}
cultura_ok = false se a 2ª imagem mostra cultura proibida, cultura que não está na lista, ou o momento errado (ex.: plantadeira
em lavoura já crescida, escarificador em cultura em pé, pulverizador de barra em cafezal adulto, roçadeira em soja). Problemas com "Cultura:" na lista.` : 'cultura_ok: true (não há regra de cultura para este post).'}`,
  })
  if (!f.inteira) f.nota = Math.min(f.nota, 2)
  if (!cultura) f.cultura_ok = true
  // medida objetiva na caixa da máquina: a nota por visão não passa se a medida diz que está escura
  const m = await medirLuz(gerada, f.caixa).catch(() => null)
  if (m && !m.ok) {
    f.luz = Math.min(f.luz, 4)
    f.diferencas.push(`Luz: medida na máquina reprovou (brilho ${m.brilho}, pretos ${Math.round(m.pretos * 100)}%, contraste ${m.contraste})`)
  }
  return f
}

/** Gera a cena, confere com a foto real e tenta de novo se não ficou igual. Lança erro se nenhuma passar. */
async function gerarConferido(original: Buffer, prompt: string, oQue: string, cultura = '', texto: 'alto' | 'baixo' = 'alto'): Promise<Buffer> {
  const real = await clarearFoto(original)   // trava de luz: foto de origem escura é clareada (ou recusada) antes
  let melhor: { png: Buffer; f: Fidelidade } | null = null
  for (let i = 0; i < TENTATIVAS; i++) {
    const png = await editar(real, i === 0 ? prompt
      : `${prompt}\n\nPREVIOUS ATTEMPT WAS REJECTED because: ${melhor?.f.diferencas.join('; ') || 'not identical'}. Copy the ${oQue} pixel-faithfully from the input photo, keep it brightly lit by the sun from the front or side, keep the ${texto === 'baixo' ? 'lower' : 'upper'} third calm and empty for the text, people (if any) at correct human scale${cultura ? ', and use ONLY the allowed crop and setting' : ''}.`)
    let f: Fidelidade
    try { f = await conferirFidelidade(real, png, oQue, cultura, texto) }
    catch (e) { console.warn('[cena] conferente fora do ar:', (e as Error).message); throw new Error(`Não consegui conferir se o ${oQue} ficou igual ao real (${(e as Error).message}). A cena não foi usada.`) }
    console.log(`[cena] tentativa ${i + 1}: ${oQue} ${f.nota}/10 · edição ${f.edicao}/10 · luz ${f.luz}/10 · cultura ${f.cultura_ok ? 'ok' : 'ERRADA'} · espaço ${f.texto_limpo ? 'ok' : 'SUJO'} · pessoas ${f.pessoas_ok ? 'ok' : 'ERRADAS'}`, f.diferencas.join(' | '))
    if (passou(f)) return png
    if (!melhor || total(f) > total(melhor.f)) melhor = { png, f }
  }
  const b = melhor!.f
  // o motivo principal vai no começo (erroAmigavel lê "[cultura]" / "[luz]")
  const motivo = b.outra_marca ? '[marca] ' : !b.cultura_ok ? '[cultura] ' : b.luz < LUZ_MINIMA && b.nota >= NOTA_MINIMA ? '[luz] ' : ''
  throw new Error(`${motivo}A cena não ficou boa em ${TENTATIVAS} tentativas (melhor: ${oQue} ${b.nota}/10, edição ${b.edicao}/10, luz ${b.luz}/10${b.cultura_ok ? '' : ', cultura errada'}: ${b.diferencas.join('; ')}). A cena não foi usada; tente outra foto ou outro cenário.`)
}

/** Monta a cena com o trator real. `trator` = bytes da foto (qualquer formato); devolve PNG 1024x1536. */
/** 03/12/2026: `texto` = onde a arte escreve o título (posicao do visual sorteado); a área do texto fica limpa.
 *  Antes era sempre "trator embaixo" e no visual com texto embaixo as letras caíam em cima do trator. */
export async function montarCena(trator: Buffer, cena: string, texto: 'alto' | 'baixo' = 'alto'): Promise<Buffer> {
  const lugar = texto === 'baixo'
    ? 'Place the tractor in the UPPER-MIDDLE part of the image. The lower third must be calm and simple (ground, grass or soft background) because text will be written there.'
    : 'Place the tractor in the LOWER HALF of the image. The upper third must be calm and simple (sky, wall or soft background) because text will be written there.'
  return gerarConferido(trator, `${cena.trim()}\n\n${REGRAS} ${lugar}`, 'trator', '', texto)
}

/** 02/12/2026: post de máquina do estoque. Mantém a máquina/implemento da foto igual e monta o lugar em volta. */
const REGRAS_MAQUINA = [
  'Realistic photograph, high detail, looks like a real photo taken in the countryside of São Paulo state, Brazil.',
  ESTILO_FOTO, LUZ, CORES_PROIBIDAS, GENTE,
  'Keep this exact machine/implement unchanged: same shape, colors, logos, labels, parts and proportions. Do not redraw, restyle or add parts. Remove any website watermark, text overlay or white studio background and place it naturally in the scene.',
  'Do NOT change, add or invent numbers, model names or letters. Objects in the scene must be plain, without printed words or logos.',
  // 03/12/2026 (reclamação: story da Plantadeira 1150 saiu com um trator New Holland azul puxando — veio da foto do site)
  'TRACTOR BRAND (mandatory): we are a Mahindra dealer. If a tractor pulls or carries the implement, it MUST be a red Mahindra tractor (red hood, black/grey parts). REPLACE any tractor of another brand (blue New Holland, green John Deere, red Massey Ferguson/Case logos, etc.) with a red Mahindra tractor, or show the implement without a tractor. Never show another brand\'s tractor or logo.',
  'Place the machine in the LOWER HALF of the image, fully visible. The upper third must be calm and simple (sky or soft background) because text will be written there.',
  'No text, no letters, no watermarks. No recognizable faces.',
].join(' ')
/** 02/12/2026 (José: "quero ir variando o ângulo das fotos"): enquadramentos que giram a cada post da mesma máquina. */
export const ANGULOS_MAQUINA = [
  'Camera: front three-quarter view, eye level.',
  'Camera: side profile view, slightly low angle, showing the full length of the machine.',
  'Camera: rear three-quarter view, showing the machine working away from the camera.',
  'Camera: wide shot, machine smaller in the frame, working in the field with the landscape around it.',
  'Camera: closer shot from a low angle, the machine big and strong in the frame (still fully visible).',
]
/** `cultura` (trava de cultura, 03/12/2026): o que o cadastro de compatibilidade permite, em português, para o conferente;
 *  `culturaEn`: a mesma regra em inglês para a IA de imagem. */
export async function montarCenaMaquina(foto: Buffer, cena: string, angulo = '', cultura = '', culturaEn = ''): Promise<Buffer> {
  return gerarConferido(foto, `${cena.trim()}${angulo ? `\n${angulo} Keep the machine itself identical; only the camera position and the scene change.` : ''}${culturaEn ? `\nSETTING RULE (mandatory): ${culturaEn}` : ''}\n\n${REGRAS_MAQUINA}`, 'máquina', cultura)
}
