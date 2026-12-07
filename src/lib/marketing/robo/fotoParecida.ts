// =============================================================================
// Foto do Mahindra na MESMA POSIÇÃO da referência (30/11/2026, José: "ele não está acertando na referência; não precisa
// usar só as que têm no banco, pode pesquisar também, para que fique na posição o mais próximo possível").
// A IA de imagem respeita o ângulo da foto que recebe: se a referência mostra o trator de frente em 3/4 e a foto do
// banco é de lado, a arte sai de lado. Então:
//   1. o Claude pesquisa na web (web_search + web_fetch da própria Anthropic) fotos reais de trator Mahindra no mesmo
//      ângulo e do mesmo tipo (compacto com arco, capota, cabine) e devolve os links diretos das imagens;
//   2. cada link é baixado e testado (imagem de verdade, tamanho bom);
//   3. junto com as fotos do banco, o Claude olha a referência e as candidatas e escolhe a de posição mais parecida.
// Custo: ~US$ 0,05 a 0,15 (busca + leitura das imagens). Se algo falhar, devolve null e quem chamou usa o banco.
// =============================================================================
import Anthropic from '@anthropic-ai/sdk'
import sharp from 'sharp'

const MODELO = process.env.MARKETING_IA_MODELO_SIMPLES || 'claude-sonnet-5-5'   // 07/12/2026: comparar fotos = tarefa simples (economia)
let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())

export type Candidata = { url: string; modelo: string | null; foto_id?: string | null; origem: 'banco' | 'web' }
export type Escolhida = Candidata & { bytes: Buffer; motivo: string; espelhada: boolean }

const jpg = async (b: Buffer, lado = 512) => (await sharp(b, { failOn: 'none' }).rotate().resize({ width: lado, height: lado, fit: 'inside' }).jpeg({ quality: 78 }).toBuffer()).toString('base64')
const img = async (b: Buffer) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: await jpg(b) } })

/** Baixa e testa: precisa ser imagem, com pelo menos 500 px no lado maior. */
async function baixarImagem(url: string): Promise<Buffer | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', Accept: 'image/*' } })
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) { console.warn(`[fotoParecida] ${r.status} ${r.headers.get('content-type')} ${url}`); return null }
    const b = Buffer.from(await r.arrayBuffer())
    const m = await sharp(b, { failOn: 'none' }).metadata()
    return Math.max(m.width || 0, m.height || 0) >= 500 ? b : null
  } catch { return null }
}

/** O Claude pesquisa na web fotos de trator Mahindra na mesma posição da referência. Devolve links diretos de imagem. */
async function buscarNaWeb(referencia: Buffer): Promise<Candidata[]> {
  const messages: Anthropic.MessageParam[] = [{
    role: 'user',
    content: [
      await img(referencia),
      { type: 'text', text: [
        'Esta é a arte de referência de outra marca. Preciso de FOTOS REAIS de trator da marca MAHINDRA na posição mais parecida possível com o trator desta arte: o mesmo ângulo de câmera (ex.: frente em 3/4 virado para a esquerda, de lado, de frente), a mesma altura de câmera e o mesmo tipo de trator (compacto com arco de proteção, com capota, com cabine, grande ou pequeno).',
        // teste de 30/11: sem abrir as páginas, os 8 links vinham inventados e nenhum baixava
        'Pesquise na web (site oficial da Mahindra Brasil/Índia/EUA, revendas, catálogos, notícias), ABRA as páginas com web_fetch e COPIE os endereços reais das imagens que estão no HTML (src das tags img, .jpg/.jpeg/.png/.webp). NUNCA invente nem monte um link: só copie o que aparece na página aberta.',
        'Regras: só trator Mahindra (nunca outra marca), o trator INTEIRO aparecendo, SEM implemento (sem pá carregadeira, retroescavadeira, roçadeira), de preferência fundo limpo ou campo, sem texto grande por cima, boa resolução.',
        'Responda no final SÓ com um JSON assim: {"fotos":[{"url":"https://...","modelo":"Mahindra 6075"}]} com 4 a 8 fotos, as mais parecidas primeiro.',
      ].join('\n') },
    ],
  }]
  let texto = ''
  for (let volta = 0; volta < 4; volta++) {
    const r = await ia().messages.create({
      model: MODELO, max_tokens: 8000,
      tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 6 }, { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 8 }],
      messages,
    })
    texto = r.content.filter((b) => b.type === 'text').map((b) => (b as Anthropic.TextBlock).text).join('\n')
    if (r.stop_reason !== 'pause_turn') break
    messages.push({ role: 'assistant', content: r.content })
  }
  const m = texto.match(/\{[\s\S]*"fotos"[\s\S]*\}/)
  if (!m) { console.warn('[fotoParecida] a busca não devolveu a lista:', texto.slice(-300)); return [] }
  try {
    const j = JSON.parse(m[0]) as { fotos?: { url?: string; modelo?: string }[] }
    return (j.fotos || []).filter((f) => /^https:\/\//.test(f.url || '')).slice(0, 8)
      .map((f) => ({ url: f.url!, modelo: f.modelo || null, origem: 'web' as const }))
  } catch { return [] }
}

/** O Claude olha a referência e as candidatas e escolhe a de posição mais parecida (sempre Mahindra inteiro). */
async function escolher(referencia: Buffer, cands: (Candidata & { bytes: Buffer })[], podeEspelhar: boolean): Promise<{ i: number; motivo: string; modelo: string; espelhar: boolean } | null> {
  const content: Anthropic.ContentBlockParam[] = [{ type: 'text', text: 'REFERÊNCIA (arte de outra marca):' }, await img(referencia)]
  for (let i = 0; i < cands.length; i++) content.push({ type: 'text', text: `Candidata ${i}:` }, await img(cands[i].bytes))
  content.push({ type: 'text', text: [
    'Qual candidata tem o trator na posição MAIS PARECIDA com o da referência (ângulo da câmera, para que lado está virado, altura da câmera) e do tipo mais parecido (arco de proteção, capota ou cabine; compacto ou grande)?',
    podeEspelhar ? 'A foto pode ser ESPELHADA (virada como num espelho): então uma candidata no ângulo certo mas virada para o lado contrário também serve; nesse caso responda espelhar = true. Prefira o ângulo e o tipo certos ao lado certo.' : 'A foto NÃO pode ser espelhada (o logo ficaria ao contrário): espelhar = false sempre.',
    'Só vale candidata que seja trator MAHINDRA (vermelho, logo Mahindra) aparecendo INTEIRO e sem implemento na frente ou atrás. Se nenhuma servir, responda -1.',
    'modelo: o modelo do trator da candidata escolhida, se der para ver (ex.: "Mahindra 6075"); senão "Mahindra".',
  ].join('\n') })
  const r = await ia().messages.create({
    model: MODELO, max_tokens: 1500,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: {
      type: 'object', properties: { indice: { type: 'integer' }, motivo: { type: 'string' }, modelo: { type: 'string' }, espelhar: { type: 'boolean' } },
      required: ['indice', 'motivo', 'modelo', 'espelhar'], additionalProperties: false,
    } } },
    messages: [{ role: 'user', content }],
  })
  const txt = r.content.find((b) => b.type === 'text')?.text
  if (!txt) return null
  const j = JSON.parse(txt) as { indice: number; motivo: string; modelo: string; espelhar: boolean }
  return j.indice >= 0 && j.indice < cands.length ? { i: j.indice, motivo: j.motivo, modelo: j.modelo, espelhar: podeEspelhar && j.espelhar } : null
}

/** Acha a foto de Mahindra na posição mais parecida com a da referência (web + banco). null = use o jeito de antes. */
/** `podeEspelhar`: só no modo conceito (trator de nuvem etc.), onde não há letreiro para sair ao contrário. */
export async function fotoParecida(referencia: Buffer, banco: Candidata[], podeEspelhar = false): Promise<Escolhida | null> {
  const web = await buscarNaWeb(referencia).catch((e) => { console.warn('[fotoParecida] busca:', (e as Error).message); return [] as Candidata[] })
  const todas = [...web, ...banco.slice(0, 14)]
  const baixadas = (await Promise.all(todas.map(async (c) => ({ ...c, bytes: await baixarImagem(c.url) }))))
    .filter((c): c is Candidata & { bytes: Buffer } => !!c.bytes).slice(0, 16)
  console.log(`[fotoParecida] ${web.length} da web, ${baixadas.filter((c) => c.origem === 'web').length} baixaram; ${baixadas.filter((c) => c.origem === 'banco').length} do banco`)
  if (!baixadas.length) return null
  const e = await escolher(referencia, baixadas, podeEspelhar)
  if (!e) return null
  const c = baixadas[e.i]
  const bytes = e.espelhar ? await sharp(c.bytes, { failOn: 'none' }).rotate().flop().png().toBuffer() : c.bytes
  return { ...c, bytes, modelo: c.modelo || e.modelo, motivo: e.motivo, espelhada: e.espelhar }
}
