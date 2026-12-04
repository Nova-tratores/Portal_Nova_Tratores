// =============================================================================
// Regerar um post (04/12/2026). José: "aqui precisa ter um botão para regerar os posts, todos ou um só".
// Diferente do "trocar por outro" (que apaga e gera outro assunto na vaga): regerar refaz O MESMO post — mesmo assunto,
// dia, hora e formato — com texto e imagem novos, passando pelo diretor de arte. O antigo só sai quando o novo fica
// pronto (se der erro, o antigo continua). Post que já saiu em alguma rede não é regerado.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { gerarPostMaquina, listarMaquinas, type Etapa } from './maquinasEstoque'
import { gerarPostCriar } from './robo'
import { storiesDe, type Midia } from '../redes/redes'

type Post = {
  id: string; titulo: string; legenda: string | null; quando: string | null; redes: string[] | null; midia: Midia | null
  status: string; resultado: Record<string, { ok?: boolean }> | null; maquina: string | null; criado_por: string | null; notas: string | null
}

export async function regerarPost(id: string, etapa?: (e: Etapa) => unknown): Promise<string> {
  const { data } = await sb.from('site_posts').select('id, titulo, legenda, quando, redes, midia, status, resultado, maquina, criado_por, notas').eq('id', id).maybeSingle()
  const p = data as Post | null
  if (!p) throw new Error('O post não existe mais.')
  if (['publicado', 'parcial'].includes(p.status) || Object.values(p.resultado || {}).some((x) => x?.ok)) throw new Error('Este post já saiu numa rede; não dá para regerar.')
  if (!p.quando) throw new Error('Ponha um dia e hora no post antes de regerar.')
  const dia = new Date(p.quando).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  const hora = new Date(p.quando).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  const story = !(p.redes || []).length && storiesDe(p.midia || {}).length > 0
  let novo: string | null = null
  // máquina do estoque (story do robô): mesma máquina, foto do Banco, sem cena da IA
  if (p.maquina && /máquinas do estoque/i.test(p.notas || '')) {
    const { maquinas } = await listarMaquinas()
    const m = maquinas.find((x) => x.nome.slice(0, 120) === p.maquina)
    if (m) novo = await gerarPostMaquina(m, undefined, true, etapa, { dia, hora, formato: story ? 'story' : 'feed' })
  }
  // o resto (data, campanha, tema, feed Mahindra, feito à mão): mesmo assunto, pedido como tema
  novo ??= await gerarPostCriar({
    origem: 'tema', dia, hora, formato: story ? 'story' : 'feed', etapa,
    tema: [
      'REFAZER um post que já existe: o MESMO assunto e a mesma intenção, mas melhor (título com gancho, benefício concreto, imagem nova).',
      `Título atual: "${p.titulo}".`,
      p.legenda ? `Legenda atual: ${p.legenda.replace(/\s+/g, ' ').slice(0, 700)}` : '',
    ].filter(Boolean).join('\n'),
  })
  await sb.from('site_posts').delete().eq('id', p.id)
  return novo
}
