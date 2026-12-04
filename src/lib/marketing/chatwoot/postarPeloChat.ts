// =============================================================================
// Postar pelo Chatwoot (04/12/2026). José: "conectar com o Chatwoot da empresa, de forma que se a gente enviar uma
// foto já caia aqui, com um comando 'Postar'; aí pergunta as redes disponíveis e horário, ou agora; aí dá uma
// estimativa de tempo" · "se alguém mandar uma foto de feed, redimensionar caso queira postar nos stories também" ·
// "tudo isso tem que passar pela verificação, mas esses posts não precisam de aprovação".
//
// Quem pode: contato com a etiqueta "funcionario" (MARKETING_CHAT_ETIQUETA), na caixa do Pós-Vendas (MARKETING_CHAT_INBOX).
// Qualquer outra mensagem é ignorada (cliente que escrever "postar" não publica nada).
// Conversa: foto(s) → "Postar" → verificação da foto → redes (números) → hora ("agora", "15:30", "amanhã 9h") →
// legenda da IA (OK ou outro texto) → post criado em Pronto (marcado chatwoot:…, sem aprovação) → sai agora ou na hora.
// Música: ainda não (o Instagram não deixa usar a biblioteca dele por fora do app).
// =============================================================================
import sharp from 'sharp'
import { createHmac } from 'node:crypto'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { chatwootGet, enviarTextoConversa } from '@/lib/chatwoot/cliente'
import { ideiaParaFoto } from '@/lib/marketing/robo/ideia'
import { jsonPelaReserva } from '@/lib/marketing/robo/reserva'
import { TIPOS_POST } from '@/lib/marketing/redes/etiquetas'
import { publicarAgora } from '@/lib/marketing/redes/publicar'

/** 04/12/2026 (José: "já usamos o Chatwoot, é só pegar o que já tem"): a senha do endereço sai da chave do Chatwoot que o
 *  portal já tem (CHATWOOT_API_TOKEN), sem variável nova. MARKETING_CHAT_TOKEN, se existir, ganha. */
export function tokenDoChat(): string {
  if (process.env.MARKETING_CHAT_TOKEN) return process.env.MARKETING_CHAT_TOKEN
  const base = process.env.CHATWOOT_API_TOKEN || ''
  return base ? createHmac('sha256', base).update('marketing-chat-postar').digest('hex').slice(0, 40) : ''
}

const ETIQUETA = () => norm(process.env.MARKETING_CHAT_ETIQUETA || 'funcionario')
const INBOX = () => Number(process.env.MARKETING_CHAT_INBOX) || 1   // 1 = POS VENDAS
const VALIDADE_MIN = 120   // foto mandada há mais que isso não vale para o "Postar"
const FUSO = 'America/Sao_Paulo'
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

type Estado = {
  conversa_id: number; contato_id: number | null; contato_nome: string | null
  etapa: 'fotos' | 'redes' | 'quando' | 'legenda' | 'gerando' | 'fim'
  fotos: string[]; redes: string[]; stories: string[]; agora: boolean; quando: string | null
  legenda: string | null; titulo: string | null; tipo: string | null; gente_real: boolean | null
  post_id: string | null; ultima_msg: number; atualizado_em: string
}
export type Aviso = {
  event?: string; id?: number; content?: string | null; message_type?: string | number; private?: boolean
  attachments?: { file_type?: string; data_url?: string }[]
  conversation?: { id?: number; display_id?: number; inbox_id?: number; contact_inbox?: { contact_id?: number } }
  sender?: { id?: number; name?: string; type?: string }
  inbox?: { id?: number }
}

const OPCOES = [
  { n: '1', nome: 'Instagram (feed)', redes: ['instagram'], stories: [] },
  { n: '2', nome: 'Stories do Instagram', redes: [], stories: ['instagram'] },
  { n: '3', nome: 'Facebook (feed)', redes: ['facebook'], stories: [] },
  { n: '4', nome: 'Stories do Facebook', redes: [], stories: ['facebook'] },
  { n: '5', nome: 'Todas (feed e stories do Instagram e do Facebook)', redes: ['instagram', 'facebook'], stories: ['instagram', 'facebook'] },
]

const responder = (conv: number, texto: string) => enviarTextoConversa(conv, texto).catch((e) => console.warn('[chat-postar] responder:', (e as Error).message))

async function lerEstado(conv: number): Promise<Estado | null> {
  const { data, error } = await sb.from('mkt_chat_postar').select('*').eq('conversa_id', conv).maybeSingle()
  if (error) throw new Error(/mkt_chat_postar|does not exist|schema cache/i.test(error.message) ? 'Rode sql/marketing-chatwoot-postar.sql no projeto do portal.' : error.message)
  return data as Estado | null
}
async function gravar(conv: number, x: Partial<Estado>): Promise<void> {
  const { error } = await sb.from('mkt_chat_postar').upsert({ conversa_id: conv, ...x, atualizado_em: new Date().toISOString() }, { onConflict: 'conversa_id' })
  if (error) throw new Error(error.message)
}
const zerado = (): Partial<Estado> => ({ etapa: 'fotos', fotos: [], redes: [], stories: [], agora: false, quando: null, legenda: null, titulo: null, tipo: null, gente_real: null, post_id: null })

/** O contato tem a etiqueta de funcionário no Chatwoot? */
async function ehFuncionario(contatoId: number): Promise<boolean> {
  // 04/12/2026 (José: "tem etiqueta sim, é a do Pós-Vendas"): no NovaZap a marca de funcionário é o campo do contato
  // tipo_contato = "funcionario" (o mesmo que o vigia de conversas usa, lib/assistente/vigia-conversas-regras.ts).
  // Etiqueta comum do Chatwoot com o mesmo nome também vale.
  const c = await chatwootGet<{ payload?: { custom_attributes?: Record<string, unknown> } }>(`/contacts/${contatoId}`).catch(() => null)
  const ca = c?.payload?.custom_attributes || {}
  if (norm(String(ca.tipo_contato || '')) === ETIQUETA() || ca.funcionario === true || ca.funcionario === 'true') return true
  const r = await chatwootGet<{ payload?: string[] }>(`/contacts/${contatoId}/labels`).catch(() => ({ payload: [] as string[] }))
  return (r.payload || []).some((l) => norm(l) === ETIQUETA())
}

/** Encaixa a foto num tamanho sem cortar a máquina: proporção parecida = preenche; senão inteira sobre ela mesma desfocada. */
async function encaixar(buf: Buffer, w: number, h: number): Promise<Buffer> {
  const img = sharp(buf, { failOn: 'none' }).rotate()
  const meta = await img.metadata()
  const ar = (meta.width || 1) / (meta.height || 1), alvo = w / h
  if (Math.abs(ar - alvo) / alvo < 0.12) return img.resize(w, h, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer()
  const fundo = await sharp(buf, { failOn: 'none' }).rotate().resize(w, h, { fit: 'cover' }).blur(30).modulate({ brightness: 0.6 }).toBuffer()
  const frente = await sharp(buf, { failOn: 'none' }).rotate().resize(w, h, { fit: 'inside' }).toBuffer()
  return sharp(fundo).composite([{ input: frente, gravity: 'center' }]).jpeg({ quality: 90 }).toBuffer()
}

async function subir(buf: Buffer, nome: string): Promise<string> {
  const caminho = `posts/chat/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${nome}.jpg`
  const up = await sb.storage.from('site-produtos').upload(caminho, buf, { contentType: 'image/jpeg', upsert: false })
  if (up.error) throw new Error(`guardar a foto: ${up.error.message}`)
  return sb.storage.from('site-produtos').getPublicUrl(caminho).data.publicUrl
}

/** Verificação da foto (a mesma régua do robô): trator de outra marca, escura, tremida/ruim. */
async function verificar(url: string): Promise<{ ok: boolean; motivo: string; tipo: string; tem_pessoas: boolean }> {
  const tipos = TIPOS_POST.map((t) => t.id)
  const r = await jsonPelaReserva<{ outra_marca: boolean; escura: boolean; qualidade: number; tem_pessoas: boolean; tipo: string; motivo: string }>({
    nome: 'foto_chat', imagem: url,
    pedido: [
      'Foto mandada pela equipe de uma concessionária Mahindra (Nova Tratores) para postar no Instagram/Facebook.',
      'outra_marca: aparece algum TRATOR que não seja Mahindra (New Holland azul, John Deere verde/amarelo, Massey, Valtra, Case...)? Implemento de outra marca não conta.',
      'escura: a foto está escura demais / contra a luz a ponto de não ver direito o assunto?',
      'qualidade: 0 a 10 para post profissional (nítida, sem tremer, enquadramento ok).',
      `tem_pessoas: aparece gente de verdade? tipo: um destes: ${tipos.join(', ')}. motivo: uma frase curta em português sobre o que está ruim (vazio se nada).`,
    ].join('\n'),
    molde: { type: 'object', properties: { outra_marca: { type: 'boolean' }, escura: { type: 'boolean' }, qualidade: { type: 'number' }, tem_pessoas: { type: 'boolean' }, tipo: { type: 'string', enum: tipos }, motivo: { type: 'string' } }, required: ['outra_marca', 'escura', 'qualidade', 'tem_pessoas', 'tipo', 'motivo'], additionalProperties: false },
  })
  const motivo = r.outra_marca ? 'aparece trator de outra marca (só pode Mahindra)' : r.escura ? 'a foto está escura demais' : r.qualidade < 6 ? `a foto não está boa para post (${r.motivo || 'tremida ou mal enquadrada'})` : ''
  return { ok: !motivo, motivo, tipo: r.tipo, tem_pessoas: r.tem_pessoas }
}

/** "agora" · "15:30" · "15h" · "amanhã 9h" · "06/12 10:00" → data ISO (ou erro em português). */
export function lerQuando(t: string, agoraMs = Date.now()): { agora: true } | { quando: string } | { erro: string } {
  const s = norm(t)
  if (/^(agora|ja|já|now)\b/.test(s)) return { agora: true }
  const hoje = new Date(agoraMs).toLocaleDateString('en-CA', { timeZone: FUSO })
  const h = s.match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/)
  if (!h) return { erro: 'Não entendi a hora. Mande *agora*, ou uma hora como *15:30*, *amanhã 9h* ou *06/12 10:00*.' }
  const hh = Number(h[1]), mm = Number(h[2] || 0)
  if (hh > 23 || mm > 59) return { erro: 'Essa hora não existe. Mande algo como *15:30*.' }
  let dia = hoje
  const d = s.match(/(\d{1,2})\/(\d{1,2})/)
  if (/amanha/.test(s)) dia = new Date(new Date(`${hoje}T12:00:00-03:00`).getTime() + 864e5).toLocaleDateString('en-CA', { timeZone: FUSO })
  else if (d) { const ano = Number(hoje.slice(0, 4)); dia = `${ano}-${String(d[2]).padStart(2, '0')}-${String(d[1]).padStart(2, '0')}`; if (dia < hoje) dia = `${ano + 1}${dia.slice(4)}` }
  const iso = new Date(`${dia}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00-03:00`)
  if (isNaN(iso.getTime())) return { erro: 'Não entendi o dia. Mande como *06/12 10:00*.' }
  if (iso.getTime() < agoraMs + 60_000) return { erro: 'Essa hora já passou. Mande *agora* ou uma hora mais tarde.' }
  return { quando: iso.toISOString() }
}
const falar = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Trata um aviso do Chatwoot. Nunca lança: erro vira mensagem no chat (ou log). */
export async function tratarAviso(a: Aviso): Promise<string> {
  if (a.event && a.event !== 'message_created') return 'evento ignorado'
  if (!(a.message_type === 'incoming' || a.message_type === 0) || a.private) return 'não é mensagem recebida'
  const inbox = a.conversation?.inbox_id ?? a.inbox?.id
  if (inbox !== INBOX()) return 'outra caixa'
  const conv = Number(a.conversation?.display_id ?? a.conversation?.id)
  const contato = Number(a.sender?.id ?? a.conversation?.contact_inbox?.contact_id)
  if (!conv || !contato) return 'sem conversa/contato'
  const texto = norm(String(a.content || ''))
  const fotos = (a.attachments || []).filter((x) => x.file_type === 'image' && x.data_url)
  // nada de foto nem comando de postar: não gasta consulta (é conversa normal do Pós-Vendas)
  const est0 = await lerEstado(conv)
  const emConversa = est0 && !['fotos', 'fim'].includes(est0.etapa) && Date.now() - new Date(est0.atualizado_em).getTime() < VALIDADE_MIN * 6e4
  if (!fotos.length && !/^postar\b/.test(texto) && !emConversa) return 'mensagem comum'
  if (!(await ehFuncionario(contato))) return 'contato sem a etiqueta de funcionário'
  if (a.id && est0 && a.id === est0.ultima_msg) return 'repetida'   // o Chatwoot reenviou o mesmo aviso
  const base: Partial<Estado> = { contato_id: contato, contato_nome: a.sender?.name || null, ultima_msg: a.id || 0 }
  const est: Estado = (est0 || { conversa_id: conv, ...zerado(), ultima_msg: 0, atualizado_em: new Date(0).toISOString() }) as Estado

  try {
    if (texto === 'cancelar') { await gravar(conv, { ...base, ...zerado() }); await responder(conv, 'Cancelado. Quando quiser, mande a foto e escreva *Postar*.'); return 'cancelado' }

    // 1) fotos: guarda (vale por 2 h)
    if (fotos.length) {
      const antigas = Date.now() - new Date(est.atualizado_em).getTime() > VALIDADE_MIN * 6e4 || est.etapa === 'fim' ? [] : est.fotos
      const novas: string[] = []
      for (const f of fotos) {
        const r = await fetch(f.data_url!, { signal: AbortSignal.timeout(30_000) })
        if (!r.ok) continue
        novas.push(await subir(await sharp(Buffer.from(await r.arrayBuffer()), { failOn: 'none' }).rotate().jpeg({ quality: 92 }).toBuffer(), 'original'))
      }
      await gravar(conv, { ...base, ...(est.etapa === 'fim' ? zerado() : {}), etapa: 'fotos', fotos: [...antigas, ...novas] })
      // guarda em silêncio: funcionário também manda foto para o Pós-Vendas por outros motivos (oficina, peça)
      if (!/^postar\b/.test(texto)) return 'foto guardada'
      est.fotos = [...antigas, ...novas]
    }

    // 2) "Postar": verifica a foto e pergunta as redes
    if (/^postar\b/.test(texto)) {
      // foto e "Postar" chegam quase juntos e são tratados em paralelo: dá uns segundos para a foto ser guardada
      for (let i = 0; i < 4 && !fotos.length && !est.fotos.length; i++) {
        await new Promise((ok) => setTimeout(ok, 3000))
        est.fotos = (await lerEstado(conv))?.fotos || []
      }
      const foto = est.fotos[est.fotos.length - 1]
      if (!foto) { await responder(conv, 'Mande a foto primeiro e depois escreva *Postar*.'); return 'sem foto' }
      await responder(conv, 'Conferindo a foto… (uns 15 s)')
      const v = await verificar(foto)
      if (!v.ok) { await gravar(conv, { ...base, etapa: 'fotos' }); await responder(conv, `Essa foto não passou na verificação: ${v.motivo}. Mande outra foto e escreva *Postar* de novo.`); return 'reprovada' }
      await gravar(conv, { ...base, etapa: 'redes', tipo: v.tipo, gente_real: v.tem_pessoas })
      await responder(conv, [`Foto aprovada${est.fotos.length > 1 ? ' (vou usar a última que você mandou)' : ''}. Onde vai sair? Mande os números:`, ...OPCOES.map((o) => `*${o.n}* ${o.nome}`), 'Ex.: *1 2* para Instagram feed e stories. *Cancelar* para parar.'].join('\n'))
      return 'perguntou redes'
    }

    // 3) redes
    if (est.etapa === 'redes') {
      const ns = [...new Set(texto.match(/[1-5]/g) || [])]
      if (!ns.length) { await responder(conv, 'Mande os números das redes (ex.: *1 2*), ou *Cancelar*.'); return 'redes?' }
      const esc = OPCOES.filter((o) => ns.includes(o.n))
      const redes = [...new Set(esc.flatMap((o) => o.redes))], stories = [...new Set(esc.flatMap((o) => o.stories))]
      await gravar(conv, { ...base, etapa: 'quando', redes, stories })
      await responder(conv, `Vai sair em: ${esc.map((o) => o.nome).join(', ')}.\nQuando? Mande *agora*, ou uma hora (*15:30*, *amanhã 9h*, *06/12 10:00*).`)
      return 'perguntou hora'
    }

    // 4) hora → escreve a legenda
    if (est.etapa === 'quando') {
      const q = lerQuando(String(a.content || ''))
      if ('erro' in q) { await responder(conv, q.erro); return 'hora?' }
      await gravar(conv, { ...base, etapa: 'gerando', agora: 'agora' in q, quando: 'quando' in q ? q.quando : null })
      await responder(conv, 'Escrevendo a legenda… (uns 30 s)')
      const foto = est.fotos[est.fotos.length - 1]
      const ideia = await ideiaParaFoto(foto, '', est.redes.length ? 'feed' : 'story')
      const legenda = `${ideia.legenda.trim()}\n\n${ideia.hashtags.join(' ')}`.trim().slice(0, 2200)
      await gravar(conv, { ...base, etapa: 'legenda', legenda, titulo: ideia.titulo.slice(0, 120) })
      await responder(conv, `Legenda:\n\n${legenda}\n\nResponda *OK* para usar esta, ou mande o texto que você quer.`)
      return 'mandou legenda'
    }

    // 5) legenda → cria o post e publica / agenda
    if (est.etapa === 'legenda') {
      const legenda = /^(ok|sim|pode|blz|beleza|isso)\b/.test(texto) ? est.legenda : String(a.content || '').trim().length >= 10 ? String(a.content).trim().slice(0, 2200) : null
      if (!legenda) { await responder(conv, 'Responda *OK* para usar a legenda, ou mande o texto inteiro que você quer.'); return 'legenda?' }
      await gravar(conv, { ...base, etapa: 'gerando', legenda })
      const n = est.redes.length + est.stories.length
      await responder(conv, est.agora ? `Preparando e publicando em ${n} lugar${n > 1 ? 'es' : ''}… leva uns ${n > 2 ? '2 min' : '1 min'}.` : `Preparando… em uns 30 s fica agendado para ${falar(est.quando!)}.`)
      const original = est.fotos[est.fotos.length - 1]
      const buf = Buffer.from(await (await fetch(original, { signal: AbortSignal.timeout(30_000) })).arrayBuffer())
      // 04/12: foto de feed vira também a versão em pé para os stories (sem cortar)
      const [feed, vertical] = await Promise.all([est.redes.length ? subir(await encaixar(buf, 1080, 1350), 'feed') : null, est.stories.length ? subir(await encaixar(buf, 1080, 1920), 'stories') : null])
      const midia: Record<string, string> = { ...(feed ? { feed } : {}), ...(vertical ? { vertical } : {}), ...(est.stories.length ? { stories: est.stories.join(',') } : {}) }
      const { data: p, error } = await sb.from('site_posts').insert({
        titulo: (est.titulo || 'Post pelo chat').slice(0, 120), legenda, redes: est.redes, formato: est.redes.length ? 'feed' : 'story', midia,
        quando: est.agora ? new Date().toISOString() : est.quando, status: est.agora ? 'agendado' : 'pronto', resultado: {},
        etiqueta_tipo: est.tipo || 'bastidor', gente_real: !!est.gente_real, gancho: 'outro',
        origem_ref: `chatwoot:${conv}:${Date.now()}`,
        notas: `Veio do Chatwoot (${a.sender?.name || 'funcionário'}). Foto conferida na verificação; post pelo chat não precisa de aprovação.`,
        criado_por: `Chatwoot: ${(a.sender?.name || 'funcionário').slice(0, 60)}`, atualizado_por: 'Chatwoot',
      }).select('id').single()
      if (error) throw new Error(`criar o post: ${error.message}`)
      await gravar(conv, { ...base, etapa: 'fim', post_id: String(p.id) })
      if (!est.agora) { await responder(conv, `Pronto! Agendado para ${falar(est.quando!)}. Sai sozinho. Dá para ver e mudar no portal em Marketing → Conteúdo.`); return 'agendado' }
      const r = await publicarAgora(String(p.id))
      const linhas = Object.entries(r.resultado).map(([k, x]) => `${x.ok ? '✅' : '⚠️'} ${k.replace('stories:', 'Stories do ').replace('instagram', 'Instagram').replace('facebook', 'Facebook')}${x.ok ? (x.link ? `: ${x.link}` : '') : `: ${x.erro || 'deu erro'}`}`)
      await responder(conv, `Publicado:\n${linhas.join('\n')}`)
      return 'publicado'
    }
    return 'nada a fazer'
  } catch (e) {
    console.warn('[chat-postar]', (e as Error).message)
    await gravar(conv, { ...base, etapa: 'fotos' }).catch(() => {})
    await responder(conv, `Não consegui terminar (${(e as Error).message.slice(0, 160)}). Mande *Postar* de novo para tentar.`)
    return `erro: ${(e as Error).message}`
  }
}

// -----------------------------------------------------------------------------
// 04/12/2026 (José: "mas não já está conectado?"): usa o aviso que o NovaZap JÁ manda ao portal a cada mensagem de
// contato (/api/assistente/novazap/mensagem-nova, o mesmo do Tratorilson). O aviso não traz a foto nem quem mandou;
// então o portal lê as últimas mensagens da conversa pela API e trata as novas, em ordem. Sem webhook novo no Chatwoot.
// -----------------------------------------------------------------------------
const filaPorConversa = new Map<number, Promise<unknown>>()

/** Chamado pelo aviso do NovaZap. Nunca lança. */
export function tratarConversa(conv: number): Promise<string> {
  const antes = filaPorConversa.get(conv) || Promise.resolve()
  // uma por vez por conversa (dois avisos seguidos não respondem em dobro)
  const agora = antes.then(() => tratarConversaAgora(conv)).catch((e) => `erro: ${(e as Error).message}`)
  filaPorConversa.set(conv, agora)
  agora.finally(() => { if (filaPorConversa.get(conv) === agora) filaPorConversa.delete(conv) })
  return agora
}

async function tratarConversaAgora(conv: number): Promise<string> {
  const { listarMensagensConversa } = await import('@/lib/chatwoot/cliente')
  const msgs = (await listarMensagensConversa(conv).catch(() => [])) as {
    id?: number; content?: string | null; message_type?: number | string; private?: boolean; created_at?: number
    attachments?: { file_type?: string; data_url?: string }[]; sender?: { id?: number; name?: string; type?: string }; inbox_id?: number
  }[]
  const est = await lerEstado(conv).catch(() => null)
  const desde = Date.now() / 1000 - 10 * 60   // só o que chegou nos últimos 10 min (aviso velho não reabre conversa)
  const novas = msgs
    .filter((m) => (m.message_type === 0 || m.message_type === 'incoming') && !m.private && (m.id || 0) > (est?.ultima_msg || 0) && (m.created_at || 0) >= desde)
    .sort((a, b) => (a.id || 0) - (b.id || 0))
  const res: string[] = []
  for (const m of novas) {
    const r = await tratarAviso({
      event: 'message_created', id: m.id, content: m.content, message_type: 'incoming', private: false, attachments: m.attachments,
      conversation: { display_id: conv, inbox_id: m.inbox_id }, sender: m.sender, inbox: { id: m.inbox_id },
    })
    res.push(r)
    // marca como tratada mesmo quando não era comando (o próximo aviso não relê a mesma)
    if (m.id && /^(mensagem comum|contato sem a etiqueta|outra caixa)/.test(r) && est) await gravar(conv, { ultima_msg: m.id }).catch(() => {})
  }
  return res.join(' · ') || 'nada novo'
}
