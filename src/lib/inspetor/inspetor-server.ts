// Inspetor do Portal — a rodada (tarefa 'inspetor-portal' do agendador, 4 vezes por dia; sql/inspetor-portal.sql).
// 1) escolhe a próxima etapa da jornada (frentes.ts) · 2) junta código + números + uso + OPAs (coletar-server.ts)
// 3) o Claude lê e devolve achados (bug, fluxo, design, ideia) · 4) grava em portal_inspetor_achados sem repetir
// 5) avisa no sino os admins/devs quando aparece coisa nova de gravidade alta ou média.
// Só lê o banco do negócio; escreve apenas nas duas tabelas do inspetor e no sino. Desligar: INSPETOR_PORTAL=off.
import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { filtrarDestinatarios, type PrefsDestinatario } from '@/lib/notif/prefs'
import { semDesativados } from '@/lib/auth/ativo'
import { frentesComOutros, limparAchados, proximaFrente, ESFORCOS, GRAVIDADES, TIPOS, type Frente } from './frentes'
import { coletar, lerDoc, pastasDoPortal, planejarCodigo, type Pedaco, type Plano } from './coletar-server'

export const MODELO_INSPETOR = process.env.INSPETOR_IA_MODELO || 'claude-sonnet-5-5'   // 07/12/2026: Opus → Sonnet (gasto)
const LINK = '/agendamentos?maquina=inspetor-portal'

const ESQUEMA = {
  type: 'object', additionalProperties: false, required: ['resumo', 'achados'],
  properties: {
    resumo: { type: 'string' },
    achados: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['tipo', 'gravidade', 'titulo', 'onde', 'o_que_acontece', 'por_que_importa', 'sugestao', 'evidencia', 'esforco', 'repete_de'],
        properties: {
          tipo: { type: 'string', enum: [...TIPOS] },
          gravidade: { type: 'string', enum: [...GRAVIDADES] },
          titulo: { type: 'string' }, onde: { type: 'string' }, o_que_acontece: { type: 'string' },
          por_que_importa: { type: 'string' }, sugestao: { type: 'string' }, evidencia: { type: 'string' },
          esforco: { type: 'string', enum: [...ESFORCOS] }, repete_de: { type: 'string' },
        },
      },
    },
  },
} as const

const INSTRUCOES = `Você é o Inspetor do Portal da Nova Tratores: uma concessionária Mahindra em Piraju/SP (interior, produtor rural pequeno e médio), com duas empresas no Omie (NOVA e CASTRO). O portal interno (Next.js + Supabase) é onde a empresa inteira trabalha: venda de máquinas, oficina, peças, garantia, financeiro, equipe.

Seu trabalho: a cada rodada você recebe UMA etapa da jornada da empresa (do trator chegando da fábrica até a venda, a manutenção, a revisão, a venda de peças ou serviço avulso, o financeiro e a equipe) e aponta o que melhorar no portal naquela etapa. Quatro tipos de achado:
- "bug": algo que está errado no código e vai dar problema (erro que não é tratado, dado que se perde, conta errada, condição invertida, tela que quebra, permissão furada). Aponte o arquivo e o trecho.
- "fluxo": o caminho do trabalho está mal feito (passo manual que podia ser automático, informação digitada duas vezes, fase que aceita qualquer pulo, coisa que fica parada sem ninguém ser avisado, a pessoa precisa ir em várias telas para fazer uma coisa só, uma área não conversa com a outra). Use os NÚMEROS e o USO como prova sempre que puder.
- "design": tela com cara diferente do resto do portal, texto cinza difícil de ler, botão sem retorno, coisa que quebra no celular, excesso de informação, falta de "o que fazer agora".
- "ideia": algo novo que ajudaria a empresa a vender mais, atender melhor ou perder menos dinheiro, baseado no que você viu.

Regras:
- No máximo 8 achados, os mais importantes primeiro. Prefira 4 bons a 8 fracos. Se não achou nada que valha, devolva poucos.
- Só aponte o que dá para sustentar com o material recebido (código, números, uso, OPAs, tickets). Na "evidencia" diga de onde tirou (arquivo e o que tem lá, ou o número medido). Não invente número.
- Escreva em português do Brasil, frases curtas, para o dono da empresa e para o programador. "titulo" até 10 palavras e diz o problema, não a solução. "onde" = tela e arquivo(s). "sugestao" = o que fazer, concreto, em até 4 frases.
- gravidade: "alta" = perde dinheiro, perde dado, trava o trabalho ou engana quem usa; "media" = atrapalha todo dia; "baixa" = acabamento.
- Lista "JÁ CONHECIDOS": se o seu achado é o mesmo problema de um deles, coloque o número dele em "repete_de" (só os dígitos) e não precisa reescrever com cuidado; se não, "repete_de" = "". Os DESCARTADOS foram recusados pela empresa: não sugira de novo, a não ser que tenha prova nova forte.
- O código vem em partes (arquivos podem estar cortados). Não acuse bug só porque um trecho não aparece.
- "resumo": 2 frases sobre como está esta etapa.`

async function contextoFixo(): Promise<string> {
  const [mapa, portal] = await Promise.all([lerDoc('docs/mapa-da-empresa/levantamento.md', 16_000), lerDoc('docs/como-funciona-o-portal.md', 14_000)])
  return [mapa && `===== Mapa da empresa (fluxos, decisões e furos já conhecidos)\n${mapa}`, portal && `===== Como funciona o portal\n${portal}`].filter(Boolean).join('\n\n')
}

interface Conhecido { id: number; titulo: string; status: string; tipo: string }

async function conhecidos(etapa: string): Promise<Conhecido[]> {
  const { data } = await sb.from('portal_inspetor_achados').select('id, titulo, status, tipo').eq('etapa', etapa).order('ultima_vez', { ascending: false }).limit(120)
  return (data || []) as Conhecido[]
}

async function avisar(etapa: Frente, novos: { titulo: string; gravidade: string }[]): Promise<number> {
  const importantes = novos.filter((n) => n.gravidade !== 'baixa')
  if (!importantes.length) return 0
  const { data } = await sb.from('portal_permissoes').select('user_id, categoria, notif_silenciado, is_admin, is_dev').or('is_admin.eq.true,is_dev.eq.true')
  const ids = await semDesativados(filtrarDestinatarios('agendamentos', (data || []) as PrefsDestinatario[]))
  if (!ids.length) return 0
  const titulo = `Inspetor do Portal: ${importantes.length} melhoria${importantes.length > 1 ? 's' : ''} nova${importantes.length > 1 ? 's' : ''} em ${etapa.nome}`
  const descricao = importantes.slice(0, 4).map((n) => `• ${n.titulo}`).join('\n') + (importantes.length > 4 ? `\n… e mais ${importantes.length - 4}` : '')
  const { error } = await sb.from('portal_notificacoes').insert(ids.map((user_id) => ({ user_id, tipo: 'agendamentos', titulo, descricao, link: LINK })))
  return error ? 0 : ids.length
}

export async function rodarInspetor(parametros: Record<string, unknown> = {}): Promise<{ resumo?: string; pular?: string }> {
  if (process.env.INSPETOR_PORTAL === 'off') return { pular: 'INSPETOR_PORTAL=off' }
  if (!process.env.ANTHROPIC_API_KEY) return { pular: 'sem ANTHROPIC_API_KEY no servidor' }
  const t0 = Date.now()

  const frentes = frentesComOutros(await pastasDoPortal())
  // O que já foi lido: assinatura de cada pedaço de código lido com sucesso (sql/inspetor-portal-assinatura.sql).
  const { data: lidas, error: eLidas } = await sb.from('portal_inspetor_rodadas').select('etapa, assinatura, iniciado_em')
    .is('erro', null).not('assinatura', 'is', null).order('iniciado_em', { ascending: false }).limit(2000)
  if (eLidas) throw new Error(`portal_inspetor_rodadas.assinatura: ${eLidas.message} (rodar sql/inspetor-portal-assinatura.sql)`)
  const jaLido = new Set((lidas || []).map((r) => `${r.etapa}|${r.assinatura}`))

  // José (30/11/2026): "até eu não mudar nada não precisa ficar rodando, aí pausa sozinho".
  // Procura, a partir da etapa seguinte à última, o primeiro pedaço ainda não lido ou que MUDOU (código publicado).
  // Nada novo em lugar nenhum → pula sem chamar a IA (custo zero) e volta sozinho quando o código mudar.
  const pedida = typeof parametros.etapa === 'string' ? frentes.find((f) => f.id === parametros.etapa) : undefined
  const ordem = pedida ? [pedida] : (() => {
    const ini = frentes.indexOf(proximaFrente(frentes, lidas?.[0]?.etapa))
    return [...frentes.slice(ini), ...frentes.slice(0, ini)]
  })()
  let etapa: Frente | null = null
  let plano: Plano | null = null
  let pedaco: Pedaco | null = null
  let assinatura = ''
  for (const f of ordem) {
    const p = await planejarCodigo(f)
    const pend = p.temCodigo
      ? p.pedacos.find((x) => !jaLido.has(`${f.id}|${x.assinatura}`))
      : (jaLido.has(`${f.id}|sem-codigo`) ? undefined : { indice: 0, arquivos: [], assinatura: 'sem-codigo' })
    if (pend) { etapa = f; plano = p; pedaco = p.temCodigo ? pend : null; assinatura = pend.assinatura; break }
  }
  if (!etapa || !plano) return { pular: 'nada mudou no portal desde a última leitura: todas as etapas já foram lidas (volta sozinho quando o código mudar)' }

  const { data: rod, error: eRod } = await sb.from('portal_inspetor_rodadas').insert({ etapa: etapa.id, modelo: MODELO_INSPETOR }).select('id').single()
  if (eRod) throw new Error(`portal_inspetor_rodadas: ${eRod.message} (rodar sql/inspetor-portal.sql)`)
  const rodadaId = rod.id as number

  try {
    const [mat, fixo, ja] = await Promise.all([coletar(etapa, plano, pedaco), contextoFixo(), conhecidos(etapa.id)])
    const abertos = ja.filter((k) => k.status !== 'descartado')
    const descartados = ja.filter((k) => k.status === 'descartado')
    const entrada = [
      `ETAPA DESTA RODADA: ${etapa.nome}\n${etapa.descricao}\nMódulos: ${etapa.modulos.join(', ')}`,
      `JÁ CONHECIDOS (em aberto ou em andamento):\n${abertos.map((k) => `  #${k.id} [${k.tipo}/${k.status}] ${k.titulo}`).join('\n') || '  (nenhum)'}`,
      `DESCARTADOS pela empresa:\n${descartados.map((k) => `  #${k.id} ${k.titulo}`).join('\n') || '  (nenhum)'}`,
      `NÚMEROS DO BANCO (agora):\n${mat.numeros.join('\n') || '(esta etapa não tem medição de fases)'}`,
      `USO DO PORTAL:\n${mat.uso.join('\n') || '(sem dados de uso)'}`,
      `VOZ DA EQUIPE E ROBÔS:\n${mat.equipe.join('\n') || '(nada recente)'}`,
      mat.docs && `REFERÊNCIA DE DESIGN DO PORTAL:\n${mat.docs}`,
      mat.codigo.temCodigo
        ? `CÓDIGO (parte ${mat.codigo.parte} de ${mat.codigo.partes}; ${mat.codigo.arquivos.length} de ${mat.codigo.totalArquivos} arquivos desta etapa):\n${mat.codigo.texto}`
        : 'CÓDIGO: o servidor não tem o código-fonte; analise só com números, uso e a voz da equipe.',
    ].filter(Boolean).join('\n\n')

    const ia = new Anthropic({ timeout: 15 * 60_000, maxRetries: 1 })
    const resp = await ia.beta.messages.stream({
      model: MODELO_INSPETOR,
      max_tokens: 32_000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: (process.env.INSPETOR_IA_ESFORCO as 'low' | 'medium' | 'high') || 'high', format: { type: 'json_schema', schema: ESQUEMA as unknown as Record<string, unknown> } },
      // instruções + contexto da empresa mudam pouco: ficam no cache entre as rodadas
      system: [{ type: 'text', text: `${INSTRUCOES}\n\n${fixo}`, cache_control: { type: 'ephemeral', ttl: '1h' } }],
      messages: [{ role: 'user', content: entrada }],
    }).finalMessage()
    if (resp.stop_reason === 'refusal') throw new Error('a IA recusou a análise')
    const txt = resp.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
    let bruto: unknown = {}
    try { bruto = JSON.parse(txt) } catch { throw new Error(`resposta da IA não é JSON (${resp.stop_reason})`) }
    const achados = limparAchados(bruto)
    const resumo = String((bruto as { resumo?: unknown }).resumo || '').slice(0, 600)

    // grava: repetido → soma uma visita; novo → linha nova
    const idsConhecidos = new Set(ja.map((k) => String(k.id)))
    const agora = new Date().toISOString()
    const novos: { titulo: string; gravidade: string }[] = []
    let repetidos = 0
    for (const a of achados) {
      if (a.repete_de && idsConhecidos.has(a.repete_de)) {
        const { data: antigo } = await sb.from('portal_inspetor_achados').select('vezes_visto').eq('id', Number(a.repete_de)).single()
        await sb.from('portal_inspetor_achados').update({ vezes_visto: ((antigo?.vezes_visto as number) || 1) + 1, ultima_vez: agora }).eq('id', Number(a.repete_de))
        repetidos++
        continue
      }
      const campos: Partial<typeof a> = { ...a }
      delete campos.repete_de
      const { error } = await sb.from('portal_inspetor_achados').insert({ ...campos, etapa: etapa.id, rodada_id: rodadaId })
      if (!error) novos.push({ titulo: a.titulo, gravidade: a.gravidade })
    }

    const u = resp.usage
    const custo = ((u.input_tokens || 0) * 4 + (u.cache_creation_input_tokens || 0) * 4 * 2 + (u.cache_read_input_tokens || 0) * 0.4 + (u.output_tokens || 0) * 20) / 1e6
    const avisados = await avisar(etapa, novos).catch(() => 0)
    await sb.from('portal_inspetor_rodadas').update({
      duracao_ms: Date.now() - t0, arquivos: mat.codigo.arquivos.length, novos: novos.length, repetidos, resumo, assinatura, parte: mat.codigo.parte || null,
      custo_usd: Math.round(custo * 10000) / 10000, modelo: resp.model,
    }).eq('id', rodadaId)
    return { resumo: `${etapa.nome}: ${novos.length} novo(s), ${repetidos} repetido(s) · ${mat.codigo.arquivos.length} arquivo(s) lidos (parte ${mat.codigo.parte}/${mat.codigo.partes}) · US$ ${custo.toFixed(2)} · ${avisados} avisado(s)` }
  } catch (e) {
    await sb.from('portal_inspetor_rodadas').update({ erro: (e as Error).message.slice(0, 500), duracao_ms: Date.now() - t0 }).eq('id', rodadaId)
    throw e
  }
}
