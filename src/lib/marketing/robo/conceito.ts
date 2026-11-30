// =============================================================================
// Cena "conceito" (30/11/2026, José: "precisa ser um Mahindra; melhorar de forma que diminua as chances de erro o máximo
// possível"). Trator de nuvem, areia, escultura...
//
// Testes de 30/11:
//   - "transforme o trator da foto" num pedido só → a IA desenhava um trator genérico (parecia o da Captain);
//   - 2 passos (trator real no lugar, depois troca o material) → formato certo, mas pequeno e apagado, parecia neblina;
//   - o prompt que o José testou ("a giant Mahindra 6075E ... featuring its sloped hood, rugged grille ... completely
//     formed out of dense, realistic white cumulus clouds ... photorealistic 3D, volumetric sunlight") ficou ótimo.
// Então agora: 1 pedido no estilo do José, com o NOME do modelo (mkt_fotos.modelo), as peças que identificam esse
// trator (o Claude olha a foto e escreve) e a foto junto como molde; depois o Claude confere e refaz se precisar
// (até 2 vezes a mais, dizendo o que errou). A arte do concorrente NÃO vai para a IA de imagem (ela copiava o trator deles).
// Custo: ~US$ 0,06 por imagem + ~US$ 0,02 por conferência; no pior caso ~US$ 0,25.
// =============================================================================
import Anthropic from '@anthropic-ai/sdk'
import sharp from 'sharp'
import { editar } from './cena'

const MODELO = process.env.MARKETING_IA_MODELO || 'claude-opus-5-5'
const TENTATIVAS = 3

type Nota = { parece_mahindra: boolean; sacada_ok: boolean; nota: number; problema: string }
const MOLDE_NOTA = {
  type: 'object',
  properties: { parece_mahindra: { type: 'boolean' }, sacada_ok: { type: 'boolean' }, nota: { type: 'integer' }, problema: { type: 'string' } },
  required: ['parece_mahindra', 'sacada_ok', 'nota', 'problema'],
  additionalProperties: false,
} as const
const MOLDE_TRACOS = { type: 'object', properties: { tracos: { type: 'string' } }, required: ['tracos'], additionalProperties: false } as const

let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())
const jpg = async (b: Buffer) => (await sharp(b, { failOn: 'none' }).rotate().resize({ width: 768, height: 768, fit: 'inside' }).jpeg({ quality: 80 }).toBuffer()).toString('base64')
const foto = async (b: Buffer) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: await jpg(b) } })

async function json<T>(content: Anthropic.MessageParam['content'], molde: object): Promise<T> {
  const r = await ia().messages.create({
    model: MODELO, max_tokens: 2000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: molde as Record<string, unknown> } },
    messages: [{ role: 'user', content }],
  })
  const txt = r.content.find((b) => b.type === 'text')?.text
  if (!txt) throw new Error('a IA não respondeu')
  return JSON.parse(txt) as T
}

/** As peças que identificam ESTE trator, em inglês (como no prompt do José: "sloped hood, rugged front grille..."). */
async function tracosDoTrator(trator: Buffer, modelo: string): Promise<string> {
  const j = await json<{ tracos: string }>([
    await foto(trator),
    { type: 'text', text: `Este é o trator ${modelo || 'Mahindra'}. Em inglês, numa frase só (até 40 palavras), liste as peças que fazem reconhecer ESTE trator: formato do capô, grade e faróis, capota/arco de proteção ou cabine, para-lamas, tamanho das rodas da frente e de trás, escapamento. Ex.: "featuring its distinctive sloped hood, rugged front grille with twin headlights, large rear tires, and open-station canopy roof". Só o que aparece na foto.` },
  ], MOLDE_TRACOS)
  return j.tracos.trim()
}

/** O Claude olha a foto do Mahindra e a arte gerada e diz se o trator é o mesmo e se a sacada aparece. */
async function conferir(trator: Buffer, arte: Buffer, sacada: string, pedido: string): Promise<Nota> {
  return json<Nota>([
    { type: 'text', text: 'Imagem 1: foto real do trator Mahindra da concessionária.' },
    await foto(trator),
    { type: 'text', text: 'Imagem 2: arte gerada por IA para um post.' },
    await foto(arte),
    { type: 'text', text: [
      `A arte devia mostrar: ${sacada || pedido}`,
      'Confira com rigor:',
      '- parece_mahindra: o trator da imagem 2 tem o MESMO formato do trator da imagem 1 (capô, grade da frente, faróis, capota/arco ou cabine, para-lamas, rodas)? Se parece outro trator genérico, de outra marca, ou foi simplificado, é false.',
      '- sacada_ok: a imagem 2 mostra a ideia pedida, com força (material bem visível e denso, trator grande e no centro, apoiado onde devia)? Trator pequeno, apagado, parecendo neblina, voando solto quando devia estar pousado, ou com implemento que não existe, é false.',
      '- nota: 0 a 10 para o quanto a arte acerta as duas coisas juntas.',
      '- problema: em inglês, curto e direto, o que está errado para a IA de imagem corrigir (vazio se estiver tudo certo).',
    ].join('\n') },
  ], MOLDE_NOTA)
}

const REGRAS = [
  'The attached photo shows this exact tractor: keep its real silhouette, proportions and every part (hood, front grille, headlights, canopy or cab, fenders, front and rear wheels). Do not turn it into another tractor, do not simplify it, do not add implements or attachments.',
  // teste de 30/11: com "top 30%" a capota subiu por trás do título; o texto da arte ocupa ~40% de cima
  'Composition: the tractor is BIG and in the lower half of the frame, filling about 65% of the image width. The WHOLE tractor, including the top of the canopy or cab, stays BELOW the upper 42% of the image. The upper 42% is open sky with nothing in it, because text will be added there later.',
  'Absolutely no text, letters, numbers, logos or watermarks anywhere in the image.',
].join(' ')

/** Monta a cena conceito com conferência.
 *  `cena` = lugar, luz e onde o trator está; `transformacao` = o material (ex.: "completely formed out of dense, realistic
 *  white cumulus clouds, resting on a cloud bank"); `modelo` = nome do trator da foto (ex.: "Mahindra 6075"). */
export async function montarConceito(trator: Buffer, cena: string, transformacao: string, sacada = '', modelo = ''): Promise<{ png: Buffer; nota: Nota | null; tentativas: number; prompt: string }> {
  const nome = /mahindra/i.test(modelo) ? modelo : `Mahindra ${modelo}`.trim()
  const tracos = await tracosDoTrator(trator, nome).catch(() => '')
  const prompt = [
    `A high-end surreal commercial advertisement image. In the center, a giant ${nome} agricultural tractor${tracos ? `, ${tracos.replace(/^featuring\s*/i, 'featuring ')},` : ''} ${transformacao.trim()}`,
    cena.trim(),
    'Photorealistic 3D rendering, volumetric sunlight, rich colors, sharp detail, premium advertising look, vertical format.',
    REGRAS,
  ].join('\n\n')
  let melhor: { png: Buffer; nota: Nota | null } | null = null
  let correcao = ''
  for (let i = 1; i <= TENTATIVAS; i++) {
    const png = await editar(trator, correcao ? `${prompt}\n\nThe previous attempt was wrong: ${correcao}. Fix this.` : prompt)
    let nota: Nota | null = null
    try { nota = await conferir(trator, png, sacada, transformacao) } catch (e) { console.warn('[conceito] conferir:', (e as Error).message) }
    if (!nota) return { png, nota: null, tentativas: i, prompt }   // sem conferência: fica com essa
    if (!melhor || (melhor.nota?.nota ?? -1) < nota.nota) melhor = { png, nota }
    if (nota.parece_mahindra && nota.sacada_ok) return { png, nota, tentativas: i, prompt }
    correcao = nota.problema || 'the tractor does not look like the Mahindra tractor of the photo'
  }
  return { ...melhor!, tentativas: TENTATIVAS, prompt }
}
