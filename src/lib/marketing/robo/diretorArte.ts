// =============================================================================
// Diretor de arte (04/12/2026). José: "era pra ser criterioso como um designer sênior e um profissional do marketing"
// (o conferente da cena dava 8/10 porque só pergunta "o trator ficou igual à foto?"; ninguém olhava o post final).
//
// Olha a ARTE FINAL (a que vai para a rede) junto com as últimas artes do robô e dá nota em 6 critérios:
//   produto · leitura · composição · variedade · texto · coerência.
// Passa com nota final ≥ MARKETING_DIRETOR_NOTA (8) e nenhum critério abaixo de 6. Não passou: refaz trocando o texto
// que ele sugerir e/ou o visual (estilo/cor), até MARKETING_DIRETOR_TENTATIVAS (3). Se nenhuma passar, fica a melhor,
// marcada aprovado=false → o post fica em Rascunho com "Falta: revisão da arte" e os motivos nas notas.
// Desligar: MARKETING_DIRETOR=off.
// =============================================================================
import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { desenhar, gerarPecas, type Camadas, type Pecas } from './camadas'
import { PALETAS_EM_ORDEM, type Estilo, type Paleta } from './paletas'
import { caiNaReserva, jsonPelaReserva } from './reserva'
import { clichesNoTexto } from './guiaVoz'

const NOTA_MIN = () => Number(process.env.MARKETING_DIRETOR_NOTA) || 8
const TENTATIVAS = () => Math.max(1, Math.min(5, Number(process.env.MARKETING_DIRETOR_TENTATIVAS) || 2))   // 07/12/2026: 3 → 2 (gasto)
const CRITERIOS = ['produto', 'leitura', 'composicao', 'variedade', 'texto', 'coerencia'] as const
type Criterio = typeof CRITERIOS[number]

export type Revisao = NonNullable<Camadas['revisao']>
type Parecer = {
  notas: Record<Criterio, number>; nota_final: number; problemas: string[]
  titulo_novo: string; frase_nova: string; destaque_novo: string; trocar_visual: boolean
  dicas: string[]
  checklist: Checklist
}
/** 07/12/2026 (plano do gerador, Fase 3: "diretor de arte vira checklist objetivo"): o que decide é a conferência; a nota
 *  fica só como informação. Gosto (se ficou bonito) é decisão de uma pessoa. */
type Checklist = { maquina_mahindra_reconhecivel: boolean; outra_marca: boolean; texto_legivel: boolean; texto_sobre_maquina: boolean;
  letreiro_inventado: boolean; combina_com_assunto: boolean; erro_portugues: boolean }
const ITENS: Record<keyof Checklist, { ok: boolean; falha: string }> = {
  maquina_mahindra_reconhecivel: { ok: true, falha: 'a máquina do post não aparece ou não dá para reconhecer' },
  outra_marca: { ok: false, falha: 'aparece máquina de outra marca' },
  texto_legivel: { ok: true, falha: 'o texto não está legível no celular' },
  texto_sobre_maquina: { ok: false, falha: 'o texto está em cima da máquina' },
  letreiro_inventado: { ok: false, falha: 'tem letreiro ou texto estranho dentro da foto' },
  combina_com_assunto: { ok: true, falha: 'a imagem não combina com o assunto' },
  erro_portugues: { ok: false, falha: 'tem erro de português no texto' },
}
/** Decide pela conferência + clichês proibidos do guia de voz. */
function decidir(p: Parecer, c: Camadas, legenda: string): { aprovado: boolean; falhas: string[] } {
  const falhas = (Object.keys(ITENS) as (keyof Checklist)[]).filter((k) => p.checklist && Boolean(p.checklist[k]) !== ITENS[k].ok).map((k) => ITENS[k].falha)
  const cl = clichesNoTexto(`${c.titulo} ${c.frase} ${legenda}`)
  if (cl.length) falhas.push(`clichê proibido: ${cl.map((x) => '"' + x + '"').join(', ')}`)
  // 07/12/2026: lacuna que o robô deixou para a equipe preencher (ex.: "[função da G300]") não pode ir para o ar
  const lacunas = `${c.titulo} ${c.frase} ${legenda}`.match(/\[[^\]]{2,80}\]/g)
  if (lacunas?.length) falhas.push(`texto com lacuna para preencher: ${[...new Set(lacunas)].slice(0, 3).join(', ')}`)
  if (!p.checklist) falhas.push('a conferência não veio completa')
  return { aprovado: !falhas.length, falhas }
}

const SISTEMA = [
  'Você é diretor de arte sênior e gerente de marketing de uma concessionária Mahindra (Nova Tratores, Piraju-SP). O público é produtor rural do interior de SP e norte do PR, que vê o post no celular, rolando o feed.',
  'Seu trabalho é BARRAR post mediano antes de ir para o ar. Seja exigente como numa agência boa: nota 8 é post que você assinaria; 6 é "dá para o gasto" (reprovado); abaixo disso, ruim.',
  // 04/12/2026 (José: "analisar como um designer e marketing profissional, de forma que ele consiga dar dicas do que
  // melhorar para o post ficar o mais profissional possível")
  'Analise como designer sênior E profissional de marketing ao mesmo tempo, e aja como consultor: além da nota, diga o que fazer para este post ficar o mais profissional possível. Dicas práticas, específicas deste post, que a equipe consiga fazer no editor (texto, cor, posição, estilo da arte, foto, chamada para ação, legenda).',
].join('\n')

const MOLDE = {
  type: 'object',
  properties: {
    notas: { type: 'object', properties: Object.fromEntries(CRITERIOS.map((c) => [c, { type: 'number' }])), required: [...CRITERIOS], additionalProperties: false },
    nota_final: { type: 'number' },
    problemas: { type: 'array', items: { type: 'string' } },
    titulo_novo: { type: 'string' }, frase_nova: { type: 'string' }, destaque_novo: { type: 'string' },
    trocar_visual: { type: 'boolean' },
    dicas: { type: 'array', items: { type: 'string' } },
    checklist: { type: 'object', additionalProperties: false, required: ['maquina_mahindra_reconhecivel', 'outra_marca', 'texto_legivel', 'texto_sobre_maquina', 'letreiro_inventado', 'combina_com_assunto', 'erro_portugues'],
      properties: { maquina_mahindra_reconhecivel: { type: 'boolean' }, outra_marca: { type: 'boolean' }, texto_legivel: { type: 'boolean' }, texto_sobre_maquina: { type: 'boolean' }, letreiro_inventado: { type: 'boolean' }, combina_com_assunto: { type: 'boolean' }, erro_portugues: { type: 'boolean' } } },
  },
  required: ['notas', 'nota_final', 'problemas', 'titulo_novo', 'frase_nova', 'destaque_novo', 'trocar_visual', 'dicas', 'checklist'],
  additionalProperties: false,
} as const

function pedido(c: Camadas, o: { formato: 'feed' | 'story'; legenda: string; assunto: string }, recentes: { titulo: string }[]): string {
  return [
    `IMAGEM 1 = o post em análise (${o.formato === 'story' ? 'story, 1080×1920' : 'feed, 1080×1350'}).${recentes.length ? ` IMAGENS 2 a ${recentes.length + 1} = as últimas artes já feitas (o feed que o seguidor vê junto).` : ''}`,
    `Assunto do post: ${o.assunto}`,
    `Título na arte: "${c.titulo}" · Frase: "${c.frase}"${c.destaque ? ` · Destaque: "${c.destaque}"` : ''}`,
    `Legenda: ${o.legenda.slice(0, 900)}`,
    recentes.length ? `Títulos recentes: ${recentes.map((r) => `"${r.titulo}"`).join(', ')}` : '',
    '',
    'checklist (é o que DECIDE se o post sai; responda com cuidado, sim ou não):',
    '- maquina_mahindra_reconhecivel: a máquina DO ASSUNTO aparece e dá para reconhecer o que é (trator Mahindra vermelho, ou o implemento/máquina do estoque que o post anuncia; close de detalhe bem feito conta). Foto pixelada, borrada ou recortada mal = false.',
    '- outra_marca: aparece trator/máquina de OUTRA marca (verde/amarelo, azul, etc.)?',
    '- texto_legivel: título e frase dá para ler no celular (tamanho e contraste)?',
    '- texto_sobre_maquina: o texto da arte fica em cima da máquina, tapando parte dela?',
    '- letreiro_inventado: dentro da FOTO há letras/placa/letreiro deformado ou inventado (texto da arte e logos verdadeiros não contam)?',
    // 08/12/2026 (José: "a foto precisa fazer sentido com o post"; dica de barulho no motor saiu com trator parado de catálogo)
    '- combina_com_assunto: a FOTO mostra a situação ou a parte de que o texto fala? Seja rígido: dica de motor/barulho/manutenção precisa mostrar motor, oficina, mecânico ou o detalhe citado; serviço no campo precisa mostrar o trator trabalhando; trator parado de catálogo (fundo branco ou liso) só combina com post de produto/oferta. Foto genérica que serviria para qualquer post = false.',
    '- erro_portugues: título, frase ou legenda têm erro de português?',
    'Depois, só como informação (não decide), dê nota de 0 a 10 (pode usar meio ponto) em cada critério:',
    '- produto: a máquina/produto aparece INTEIRA, reconhecível, nítida e bem iluminada; nada cortado pela borda ou pelo quadro; peça cortada ou close sem mostrar o que é = no máximo 4. Trator que NÃO seja Mahindra (azul, verde, amarelo, de outra marca, ou marca que não dá para ver em trator de outra cor) = 0.',
    '- leitura: hierarquia clara (título → frase → contato), contraste bom, letra legível no celular, texto não fica em cima da máquina.',
    '- composicao: equilíbrio e respiro; foto bem aproveitada; sem "caixa dentro de caixa" (foto com fundo preto/branco dentro de moldura sobre outra cor), sem área morta, sem aspecto de montagem amadora.',
    '- variedade: compare com as imagens recentes. Mesma estrutura E mesmas cores de alguma recente = no máximo 4; só a mesma estrutura = no máximo 6. Sem recentes = 10.',
    '- texto: título com gancho ESPECÍFICO (não genérico), frase com benefício concreto para o produtor, português correto, sem repetir clichê dos títulos recentes (ex.: "pronta entrega" em todos), coerente com a legenda. Erro de português = no máximo 4.',
    '- coerencia: a imagem combina com o assunto (feira → algo que lembre feira/estande ou chamada clara para ir; manutenção → mostra a parte certa; implemento → trabalhando no uso certo ou bem apresentado).',
    `nota_final: média dos 6; se algum critério ficou abaixo de 6, nota_final no máximo 6.`,
    'problemas: o que está errado, frases curtas em português, do mais grave ao menos grave (vazio se nada).',
    'Se texto < 8: titulo_novo (até 28 letras, sem ponto final), frase_nova (até 70 letras) e destaque_novo (um trecho EXATO da frase_nova, 1 a 4 palavras) melhores; senão os três vazios.',
    'trocar_visual: true se variedade ou composição ficou abaixo de 8 (o código troca o estilo e a cor).',
    'dicas: 3 a 5 dicas práticas e específicas para este post ficar profissional, cada uma começando com um verbo (ex.: "Troque o título por um benefício concreto", "Use a foto da máquina trabalhando no campo em vez da de catálogo", "Mude para o estilo Faixa: a foto fica maior e o texto não briga com ela", "Termine a legenda chamando para o WhatsApp com um motivo"). Mesmo com nota alta, dê pelo menos 2 dicas de refinamento.',
  ].filter((x) => x !== '').join('\n')
}

let cliente: Anthropic | null = null
const ia = () => (cliente ??= new Anthropic())

async function avaliar(arte: Buffer, c: Camadas, o: { formato: 'feed' | 'story'; legenda: string; assunto: string }, recentes: { titulo: string; arte: string }[]): Promise<Parecer> {
  const texto = pedido(c, o, recentes)
  const b64 = arte.toString('base64')
  try {
    const r = await ia().messages.create({
      model: process.env.MARKETING_IA_MODELO_DIRETOR || 'claude-sonnet-5-5', max_tokens: 3000, system: SISTEMA,   /* 07/12/2026 (José: gasto): conferência objetiva = Sonnet */
      output_config: { format: { type: 'json_schema', schema: MOLDE as unknown as Record<string, unknown> } },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
        ...recentes.map((r) => ({ type: 'image' as const, source: { type: 'url' as const, url: r.arte } })),
        { type: 'text', text: texto },
      ] }],
    })
    const t = r.content.find((b) => b.type === 'text')?.text
    if (!t) throw new Error('o diretor de arte não respondeu')
    return JSON.parse(t) as Parecer
  } catch (e) {
    if (!caiNaReserva(e)) throw e
    return jsonPelaReserva<Parecer>({ sistema: SISTEMA, pedido: texto, imagens: [`data:image/jpeg;base64,${b64}`, ...recentes.map((r) => r.arte)], molde: MOLDE as unknown as Record<string, unknown>, nome: 'diretor_de_arte' })
  }
}

/** As últimas artes do robô (a do formato que vai para a rede), para a nota de variedade. */
async function artesRecentes(formato: 'feed' | 'story', n = 6): Promise<{ titulo: string; arte: string; estilo?: Estilo; paleta?: Paleta }[]> {
  const { data } = await sb.from('site_posts').select('titulo, midia, arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(n)
  return ((data || []) as { titulo: string; midia: Record<string, string> | null; arte: Partial<Camadas> | null }[])
    .map((p) => ({ titulo: p.titulo, arte: (formato === 'story' ? p.midia?.vertical : p.midia?.feed) || p.midia?.feed || '', estilo: p.arte?.estilo, paleta: p.arte?.paleta }))
    .filter((p) => /^https:\/\//.test(p.arte))
}

function aplicarTexto(c: Camadas, p: Parecer): Camadas {
  const t = p.titulo_novo.trim(), f = p.frase_nova.trim(), d = p.destaque_novo.trim()
  if (!t || !f || t.length > 32 || f.length > 80) return c
  return { ...c, titulo: t, frase: f, destaque: d && f.includes(d) ? d : '' }
}

/** Próximo visual: estilo/cor que não repete a tentativa atual nem os 2 últimos posts. */
function outroVisual(c: Camadas, estilos: Estilo[], usados: { estilo?: Estilo; paleta?: Paleta }[]): Camadas {
  const ja = new Set(usados.map((u) => `${u.estilo || 'cena'}|${u.paleta}`))
  const atual = estilos.indexOf(c.estilo || 'cena')
  const ordem = [...estilos.slice(atual + 1), ...estilos.slice(0, atual + 1)]
  for (const e of ordem) for (const p of PALETAS_EM_ORDEM) {
    if (e === (c.estilo || 'cena') && p === c.paleta) continue
    if (!ja.has(`${e}|${p}`)) return { ...c, estilo: e, paleta: p, posicao: e === 'cena' ? c.posicao : 'alto' }
  }
  return c
}

const agora = () => new Date().toISOString()

/**
 * Gera as peças com revisão do diretor de arte. `estilos`: os modelos que servem para este post (foto real sem cena da
 * IA não vai em "cena inteira"). Devolve a melhor tentativa, com `camadas.revisao` preenchida.
 */
export async function pecasRevisadas(c0: Camadas, o: { formato: 'feed' | 'story'; legenda: string; assunto: string; estilos?: Estilo[] }): Promise<{ pecas: Pecas & { erroVideo?: string }; camadas: Camadas; revisao: Revisao }> {
  const estilos = o.estilos?.length ? o.estilos : (['cena', 'faixa', 'quadro'] as Estilo[])
  if (process.env.MARKETING_DIRETOR === 'off') {
    const revisao = { nota: 0, aprovado: true, problemas: ['revisão desligada (MARKETING_DIRETOR=off)'], em: agora() }
    return { pecas: await gerarPecas(c0), camadas: { ...c0, revisao }, revisao }
  }
  const recentes = await artesRecentes(o.formato).catch(() => [])
  let c = c0
  if (!estilos.includes(c.estilo || 'cena')) c = { ...c, estilo: estilos[0], posicao: 'alto' }
  // já começa diferente dos 2 últimos posts (mesmo estilo e mesma cor seguidos = clone no feed)
  if (recentes.slice(0, 2).some((r) => (r.estilo || 'cena') === (c.estilo || 'cena') && r.paleta === c.paleta)) c = outroVisual(c, estilos, recentes.slice(0, 2))
  let melhor: { c: Camadas; r: Revisao } | null = null
  const fundo = Buffer.from(await (await fetch(c.cena, { signal: AbortSignal.timeout(30_000) })).arrayBuffer())
  for (let i = 0; i < TENTATIVAS(); i++) {
    const arte = await desenhar(c, o.formato === 'story' ? 1920 : 1350, fundo)
    let p: Parecer
    try { p = await avaliar(arte, c, o, recentes) } catch (e) {
      // sem revisão não aprova: fica em Rascunho para alguém olhar
      const r = { nota: 0, aprovado: false, problemas: [`a revisão da arte não rodou (${(e as Error).message.slice(0, 160)})`], em: agora() }
      melhor ??= { c, r }
      break
    }
    const min = Math.min(...CRITERIOS.map((k) => Number(p.notas[k]) || 0))
    const nota = Math.round(Math.min(Number(p.nota_final) || 0, min < 6 ? 6 : 10) * 10) / 10
    const d = decidir(p, c, o.legenda)
    const r: Revisao = { nota, aprovado: d.aprovado, problemas: [...d.falhas, ...p.problemas].slice(0, 6).map((x) => String(x).slice(0, 200)), dicas: (p.dicas || []).slice(0, 5).map((x) => String(x).slice(0, 240)), em: agora() }
    console.log(`[diretor] tentativa ${i + 1}: ${nota}/10 ${CRITERIOS.map((k) => `${k} ${p.notas[k]}`).join(' · ')}${r.problemas.length ? ` · ${r.problemas[0]}` : ''}`)
    if (!melhor || (r.aprovado && !melhor.r.aprovado) || (r.aprovado === melhor.r.aprovado && r.nota > melhor.r.nota)) melhor = { c, r }
    if (r.aprovado) break
    let prox = aplicarTexto(c, p)
    if (c.molde) {
      // 07/12/2026 (moldes novos): estilo/paleta não mudam o molde; no story troca o fundo de marca, senão só o texto conta
      if (c.molde.tipo === 'story' && (p.trocar_visual || prox === c)) {
        const fundos = ['grafite', 'vermelho', 'claro'] as const
        prox = { ...prox, molde: { ...c.molde, fundoStory: fundos[(fundos.indexOf(c.molde.fundoStory || 'grafite') + 1) % 3] } }
      }
    } else if (p.trocar_visual || (p.notas.variedade < 8) || (p.notas.composicao < 8) || prox === c) prox = outroVisual(prox, estilos, [...recentes.slice(0, 2), { estilo: c.estilo, paleta: c.paleta }])
    if (prox === c) break   // nada mais para trocar aqui (o problema é a foto ou a cena)
    c = prox
  }
  const final = { ...melhor!.c, revisao: melhor!.r }
  return { pecas: await gerarPecas(final), camadas: final, revisao: melhor!.r }
}

/** Linha para as notas do post. */
export const notaDaRevisao = (r: Revisao) => r.aprovado
  ? `Conferência da arte: tudo certo (nota de gosto ${r.nota}/10, só informação: quem decide se ficou bonito é a equipe).`
  : `Falta: conferência da arte. O que não passou:\n${r.problemas.map((x) => `- ${x}`).join('\n')}${r.dicas?.length ? `\nDicas para melhorar:\n${r.dicas.map((x) => `- ${x}`).join('\n')}` : ''}`

/** 04/12/2026 (José: edição à mão "com aprovação do designer"): uma revisão da arte como está, sem refazer nada.
 *  Usada ao Guardar no "Editar arte" e no botão "Pedir nova revisão". */
export async function revisarArte(c: Camadas, o: { formato: 'feed' | 'story'; legenda: string; assunto: string }): Promise<Revisao> {
  if (process.env.MARKETING_DIRETOR === 'off') return { nota: 0, aprovado: true, problemas: ['revisão desligada (MARKETING_DIRETOR=off)'], dicas: [], em: agora() }
  const recentes = await artesRecentes(o.formato, 7).catch(() => [])
  const arte = await desenhar(c, o.formato === 'story' ? 1920 : 1350)
  try {
    const p = await avaliar(arte, c, o, recentes.filter((r) => r.arte !== c.cena).slice(0, 6))
    const min = Math.min(...CRITERIOS.map((k) => Number(p.notas[k]) || 0))
    const nota = Math.round(Math.min(Number(p.nota_final) || 0, min < 6 ? 6 : 10) * 10) / 10
    const d = decidir(p, c, o.legenda)
    return { nota, aprovado: d.aprovado, problemas: [...d.falhas, ...p.problemas].slice(0, 6).map((x) => String(x).slice(0, 200)), dicas: (p.dicas || []).slice(0, 5).map((x) => String(x).slice(0, 240)), em: agora() }
  } catch (e) {
    return { nota: 0, aprovado: false, problemas: [`a revisão não rodou (${(e as Error).message.slice(0, 160)})`], dicas: [], em: agora() }
  }
}
