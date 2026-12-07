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

export async function tarefaFotosDaSemana(): Promise<{ resumo?: string; pular?: string }> {
  const { data: jo } = await sb.from('financeiro_usu').select('id').eq('nome', RESPONSAVEL).limit(1)
  const quem = (jo?.[0] as { id: string } | undefined)?.id
  if (!quem) return { pular: `não achei o usuário ${RESPONSAVEL}` }
  const semana = new Date(Date.now() - 6 * 86400_000).toISOString()
  const { data: ja } = await sb.from('portal_tarefas').select('id').eq('atribuido_a', quem).like('titulo', 'Fotos da semana%').gte('created_at', semana).limit(1)
  if (ja?.length) return { pular: 'já tem a tarefa desta semana' }
  const lista = await maquinasParaFotografar()
  if (!lista.length) return { pular: 'estoque vazio' }
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const descricao = [
    'Tirar fotos novas destas máquinas no pátio (para os posts não repetirem a mesma foto):',
    ...lista.map((c, i) => `${i + 1}. ${c.nome} (${c.motivo})`),
    '',
    'Como tirar: 3 fotos de cada, ângulos diferentes (de lado, de frente em 3/4, um detalhe). Celular deitado, luz da manhã ou fim de tarde, fundo limpo. Sem trator de outra marca aparecendo.',
    'Onde mandar: Marketing → Conteúdo → Máquinas em estoque → no cartão da máquina, "mais opções" → Trocar foto.',
  ].join('\n')
  const { error } = await sb.from('portal_tarefas').insert({
    titulo: `Fotos da semana: ${lista.length} implementos no pátio`, descricao, prioridade: 2,
    criado_por: quem, atribuido_a: quem, prazo: `${hoje}T17:00:00-03:00`,
  })
  if (error) throw new Error(`criar tarefa: ${error.message}`)
  await sb.from('portal_notificacoes').insert({
    user_id: quem, tipo: 'marketing', titulo: `Fotos da semana: ${lista.length} implementos para fotografar`,
    descricao: lista.map((c) => c.nome).join(' · ').slice(0, 1000), link: '/marketing/conteudo', icone: '📷',
  })
  return { resumo: `tarefa criada: ${lista.map((c) => c.nome).join(', ')}` }
}
