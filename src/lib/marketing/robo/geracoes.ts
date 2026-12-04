// =============================================================================
// Gerações em segundo plano (03/12/2026, guia do Conteúdo, Fase 2). Antes o "Fazer story" segurava o pedido HTTP
// até a IA terminar (1 a 3 min; se a conexão caía, o resultado se perdia). Agora:
//   POST /api/marketing/gerar → grava a tarefa em mkt_geracoes e responde na hora com o id;
//   a tarefa roda depois da resposta (after) e vai gravando a etapa; a tela consulta a cada poucos segundos;
//   no fim avisa no sino quem pediu (pronto ou o motivo simples do erro).
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { erroAmigavel } from './erroAmigavel'
import { gerarPostMaquina, listarMaquinas, type Etapa } from './maquinasEstoque'
import { gerarPostCriar } from './robo'
import { gerarPostDeFoto } from './criarDeFoto'

export type Origem = 'estoque' | 'data' | 'tema' | 'foto'
export type Geracao = {
  id: string; origem: Origem; referencia_id: string | null; pedido: Record<string, unknown>
  etapa: 'fila' | Etapa | 'fim'; status: 'fila' | 'gerando' | 'pronto' | 'erro'
  erro_amigavel: string | null; erro_tecnico: string | null; post_id: string | null
  created_by: string | null; created_by_nome: string | null; criado_em: string; atualizado_em: string
}
export const MSG_SQL_GERACOES = 'Gerações não ativadas: rode sql/marketing-criar-post.sql no projeto do portal.'
/** Tarefa "gerando" há mais que isto morreu no meio (servidor reiniciou): vira erro. */
const PRAZO_MIN = 12

export async function criarGeracao(g: { origem: Origem; referencia_id?: string | null; pedido?: Record<string, unknown>; userId?: string; nome?: string }): Promise<string> {
  const { data, error } = await sb.from('mkt_geracoes').insert({
    origem: g.origem, referencia_id: g.referencia_id || null, pedido: g.pedido || {}, created_by: g.userId || null, created_by_nome: g.nome || null,
  }).select('id').single()
  if (error) throw new Error(/mkt_geracoes|does not exist|schema cache/i.test(error.message) ? MSG_SQL_GERACOES : error.message)
  return String(data.id)
}

const atualizar = (id: string, x: Partial<Geracao>) => sb.from('mkt_geracoes').update({ ...x, atualizado_em: new Date().toISOString() }).eq('id', id).then(() => {}, () => {})

async function sino(userId: string | null, titulo: string, descricao: string, link: string) {
  if (!userId) return
  await sb.from('portal_notificacoes').insert({ user_id: userId, tipo: 'sistema', titulo: titulo.slice(0, 200), descricao: descricao.slice(0, 1000), link }).then(() => {}, () => {})
}

/** Roda uma geração do começo ao fim (chamado depois da resposta). Nunca lança: o erro fica gravado na tarefa. */
// 04/12/2026 ("Regerar todos"): no máximo SIMULTANEAS gerações ao mesmo tempo neste servidor; as outras esperam na
// fila (a IA tem limite por minuto e 7 de uma vez estouravam). MARKETING_GERACOES_JUNTAS.
const SIMULTANEAS = Math.max(1, Number(process.env.MARKETING_GERACOES_JUNTAS) || 2)
let rodando = 0
const esperando: (() => void)[] = []
async function vez(): Promise<() => void> {
  if (rodando >= SIMULTANEAS) await new Promise<void>((ok) => esperando.push(ok))
  rodando++
  return () => { rodando--; esperando.shift()?.() }
}

export async function rodarGeracao(id: string): Promise<void> {
  const solta = await vez()
  try { await rodarUma(id) } finally { solta() }
}

async function rodarUma(id: string): Promise<void> {
  const { data } = await sb.from('mkt_geracoes').select('*').eq('id', id).maybeSingle()
  const g = data as Geracao | null
  if (!g || g.status !== 'fila') return
  await atualizar(id, { status: 'gerando' })
  let nome = 'post'
  try {
    let postId: string
    const etapa = (e: Etapa) => atualizar(id, { etapa: e })
    const pd = g.pedido as { semCena?: boolean; formato?: string; tema?: string; dia?: string; hora?: string; foto?: string; refazer?: boolean }
    const formato = pd.formato === 'feed' || pd.formato === 'reels' ? pd.formato : 'story'
    const quando = pd.dia && pd.hora ? { dia: pd.dia, hora: pd.hora } : null
    if (pd.refazer && g.referencia_id) {
      // 04/12/2026: botão "Regerar" (mesmo post, texto e imagem novos)
      nome = 'post refeito'
      const { regerarPost } = await import('./regerar')
      postId = await regerarPost(g.referencia_id, etapa)
    } else if (g.origem === 'estoque') {
      const { maquinas } = await listarMaquinas()
      const m = maquinas.find((x) => x.chave === g.referencia_id)
      if (!m) throw new Error('Máquina não está mais no estoque.')
      nome = `${formato === 'story' ? 'story' : 'post'} da ${m.nome}`
      postId = await gerarPostMaquina(m, undefined, !!pd.semCena, etapa, quando ? { ...quando, formato: formato === 'story' ? 'story' : 'feed' } : null)
    } else {
      if (!quando) throw new Error('Escolha o dia e a hora.')
      if (g.origem === 'foto') {
        nome = 'post da sua foto'
        postId = await gerarPostDeFoto({ foto: String(pd.foto || ''), tema: pd.tema, ...quando, formato, etapa })
      } else {
        const [dataAgro, ...resto] = String(g.referencia_id || '').split('|')
        nome = g.origem === 'data' ? `post de ${resto.join('|') || 'data do agro'}` : 'post do seu tema'
        postId = await gerarPostCriar({ origem: g.origem, dataAgro, nomeData: resto.join('|') || undefined, tema: pd.tema, ...quando, formato, etapa })
      }
    }
    await atualizar(id, { status: 'pronto', etapa: 'fim', post_id: postId })
    await sino(g.created_by, `${nome[0].toUpperCase()}${nome.slice(1)} pronto`, 'Abra para revisar, escolher o dia e marcar Pronto.', `/marketing/conteudo?post=${postId}`)
  } catch (e) {
    const tecnico = (e as Error).message
    const amigavel = erroAmigavel(tecnico).texto
    await atualizar(id, { status: 'erro', erro_amigavel: amigavel, erro_tecnico: tecnico.slice(0, 4000) })
    await sino(g.created_by, `${nome[0].toUpperCase()}${nome.slice(1)} não saiu`, amigavel, '/marketing/conteudo')
  }
}

/** As gerações de uma pessoa nas últimas 24 h (ou as pedidas por id). Marca como erro as que morreram no meio. */
export async function lerGeracoes(o: { userId?: string; ids?: string[] }): Promise<Geracao[]> {
  let q = sb.from('mkt_geracoes').select('*').order('criado_em', { ascending: false }).limit(30)
  q = o.ids?.length ? q.in('id', o.ids) : q.eq('created_by', o.userId || '').gte('criado_em', new Date(Date.now() - 864e5).toISOString())
  const { data, error } = await q
  if (error) throw new Error(/mkt_geracoes|does not exist|schema cache/i.test(error.message) ? MSG_SQL_GERACOES : error.message)
  const lista = (data || []) as Geracao[]
  const limite = Date.now() - PRAZO_MIN * 6e4
  for (const g of lista) {
    if (['fila', 'gerando'].includes(g.status) && new Date(g.atualizado_em).getTime() < limite) {
      g.status = 'erro'; g.erro_amigavel = 'Parou no meio (o servidor reiniciou). Tente de novo.'; g.erro_tecnico = `sem andamento há mais de ${PRAZO_MIN} min`
      await atualizar(g.id, { status: 'erro', erro_amigavel: g.erro_amigavel, erro_tecnico: g.erro_tecnico })
    }
  }
  return lista
}
