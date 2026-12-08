// =============================================================================
// Fotos da semana (07/12/2026). José: "não dá pra gente ficar fazendo muitos posts com as mesmas fotos, precisamos
// sempre estar alimentando; criar uma tarefa pra mim mesmo, toda sexta-feira tirar fotos de alguns implementos".
// Toda sexta às 07:00 (agendador 'marketing-fotos-da-semana'): escolhe até 5 máquinas do estoque que mais precisam de
// foto nova e cria UMA tarefa para o José (portal_tarefas) + aviso no sino. Não repete na mesma semana.
// Prioridade: sem foto boa > foto do cadastro ruim > menos fotos no Banco > fotos mais usadas (repetindo nos posts).
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { listarMaquinas } from './maquinasEstoque'

const QUANTAS = 5
const RESPONSAVEL = 'José Ortiz'

type Candidata = { nome: string; fotos: number; usos: number; motivo: string; peso: number }

export async function maquinasParaFotografar(quantas = QUANTAS): Promise<Candidata[]> {
  const { maquinas } = await listarMaquinas()
  const { data } = await sb.from('mkt_fotos').select('origem_id, usada_em').like('origem_id', 'estoque:%').gte('nota', 2)
  const porModelo = new Map<string, { fotos: number; usos: number }>()
  for (const f of (data || []) as { origem_id: string; usada_em: number | null }[]) {
    const k = f.origem_id.slice('estoque:'.length)
    const a = porModelo.get(k) || { fotos: 0, usos: 0 }
    a.fotos++; a.usos += f.usada_em || 0
    porModelo.set(k, a)
  }
  return maquinas.map((m) => {
    const b = porModelo.get(m.chave) || { fotos: 0, usos: 0 }
    const ruim = m.fotoOk === false || !m.foto
    const motivo = b.fotos === 0 ? (ruim ? 'sem nenhuma foto boa' : 'só a foto do cadastro') : b.fotos < 3 ? `só ${b.fotos} foto${b.fotos > 1 ? 's' : ''} no banco` : `fotos já usadas ${b.usos} vezes`
    const peso = (b.fotos === 0 ? 1000 : 0) + (ruim ? 500 : 0) + Math.max(0, 3 - b.fotos) * 100 + b.usos * 10 + Math.min(m.dias || 0, 365) / 10
    return { nome: m.nome, fotos: b.fotos, usos: b.usos, motivo, peso }
  }).sort((a, b) => b.peso - a.peso).slice(0, quantas)
}

/** 08/12/2026 (José: "nas minhas tarefas colocar tirar mais fotos de tal parte de trator para usar em posts"): as dicas
 *  pedem close (motor, pneu, cabine, oficina…) e o robô só escolhe foto que combina com o assunto. Conta quantas fotos boas
 *  o Banco tem de cada parte e pede as que mais faltam. `meta` = quantas queremos ter para não repetir. */
const PARTES: { etiqueta: string; nome: string; como: string; meta: number }[] = [
  { etiqueta: 'motor', nome: 'Motor', como: 'capô aberto, motor limpo, de perto', meta: 15 },
  { etiqueta: 'oficina', nome: 'Oficina', como: 'trator Mahindra dentro da oficina, mecânico trabalhando', meta: 15 },
  { etiqueta: 'equipe Nova', nome: 'Equipe Nova', como: 'mecânico ou vendedor com o trator, uniforme da Nova', meta: 12 },
  { etiqueta: 'pneu', nome: 'Pneus e rodas', como: 'pneu de perto, mostrando a garra', meta: 12 },
  { etiqueta: 'cabine', nome: 'Cabine e painel', como: 'banco, volante e painel por dentro', meta: 12 },
  { etiqueta: 'detalhe', nome: 'Detalhes', como: 'hidráulico, engate de 3 pontos, tomada de força, filtros, alavancas', meta: 25 },
  { etiqueta: 'entrega', nome: 'Entrega técnica', como: 'cliente recebendo o trator, aperto de mão', meta: 10 },
]

export async function partesParaFotografar(quantas = 4): Promise<{ nome: string; como: string; tem: number; meta: number }[]> {
  const { data } = await sb.from('mkt_fotos').select('etiquetas').eq('ia_status', 'ok').gte('nota', 2).limit(5000)
  const conta = new Map<string, number>()
  for (const f of (data || []) as { etiquetas: string[] | null }[]) for (const e of f.etiquetas || []) conta.set(e, (conta.get(e) || 0) + 1)
  return PARTES.map((p) => ({ nome: p.nome, como: p.como, tem: conta.get(p.etiqueta) || 0, meta: p.meta }))
    .filter((p) => p.tem < p.meta).sort((a, b) => a.tem / a.meta - b.tem / b.meta).slice(0, quantas)
}

export async function tarefaFotosDaSemana(): Promise<{ resumo?: string; pular?: string }> {
  const { data: jo } = await sb.from('financeiro_usu').select('id').eq('nome', RESPONSAVEL).limit(1)
  const quem = (jo?.[0] as { id: string } | undefined)?.id
  if (!quem) return { pular: `não achei o usuário ${RESPONSAVEL}` }
  const semana = new Date(Date.now() - 6 * 86400_000).toISOString()
  const { data: ja } = await sb.from('portal_tarefas').select('id').eq('atribuido_a', quem).like('titulo', 'Fotos da semana%').gte('created_at', semana).limit(1)
  if (ja?.length) return { pular: 'já tem a tarefa desta semana' }
  const lista = await maquinasParaFotografar()
  const partes = await partesParaFotografar()
  if (!lista.length && !partes.length) return { pular: 'estoque vazio e banco completo' }
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const descricao = [
    'Tirar fotos novas destas máquinas no pátio (para os posts não repetirem a mesma foto):',
    ...lista.map((c, i) => `${i + 1}. ${c.nome} (${c.motivo})`),
    '',
    'Como tirar: 3 fotos de cada, ângulos diferentes (de lado, de frente em 3/4, um detalhe). Celular deitado, luz da manhã ou fim de tarde, fundo limpo. Sem trator de outra marca aparecendo.',
    'Onde mandar: Marketing → Conteúdo → Máquinas em estoque → no cartão da máquina, "mais opções" → Trocar foto.',
    ...(partes.length ? [
      '',
      'Partes do trator Mahindra para as dicas (o robô só usa foto que combina com o assunto do post):',
      ...partes.map((p, i) => `${i + 1}. ${p.nome}: ${p.como} (o banco tem ${p.tem}, queremos ${p.meta})`),
      'Como tirar: 3 a 5 fotos de cada, de perto e bem iluminadas. Onde mandar: Marketing → Conteúdo → Banco de fotos → Enviar fotos.',
    ] : []),
  ].join('\n')
  const titulo = [lista.length ? `${lista.length} implementos` : '', partes.length ? `${partes.length} partes do trator` : ''].filter(Boolean).join(' + ')
  const { error } = await sb.from('portal_tarefas').insert({
    titulo: `Fotos da semana: ${titulo}`, descricao, prioridade: 2,
    criado_por: quem, atribuido_a: quem, prazo: `${hoje}T17:00:00-03:00`,
  })
  if (error) throw new Error(`criar tarefa: ${error.message}`)
  await sb.from('portal_notificacoes').insert({
    user_id: quem, tipo: 'marketing', titulo: `Fotos da semana: ${titulo}`,
    descricao: [...lista.map((c) => c.nome), ...partes.map((p) => p.nome)].join(' · ').slice(0, 1000), link: '/marketing/conteudo', icone: '📷',
  })
  return { resumo: `tarefa criada: ${[...lista.map((c) => c.nome), ...partes.map((p) => p.nome)].join(', ')}` }
}
