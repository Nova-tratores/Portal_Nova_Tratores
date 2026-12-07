// =============================================================================
// Sorteio do post (03/12/2026, guia "Posts automáticos" do José: "os posts saem parecidos").
// A IA é ruim de sortear e cai sempre no mesmo esqueleto (problema → a Nova resolve → WhatsApp). Aqui o CÓDIGO
// sorteia o tipo, a abertura, a cena e a chamada final, evitando o que saiu nos últimos posts; a IA só escreve.
// O sorteio fica guardado em site_posts.arte.sorteio (sem coluna nova) para o próximo sorteio saber o que evitar.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'

export const TIPOS = {
  dica_pratica: 'uma coisa que o produtor consegue fazer amanhã no trator ou implemento',
  erro_comum: 'um erro que a oficina vê muito e o que ele causa',
  pergunta_de_balcao: 'dúvida comum de cliente no balcão, com a resposta direta',
  checklist: '3 a 5 itens curtos para conferir, em linhas separadas',
  mito_verdade: 'uma crença comum no campo e o que é verdade',
  calendario: 'ligado à época da safra ou ao clima da região agora',
  bastidor: 'o que acontece na oficina, nas peças ou na entrega técnica',
  produto: 'um trator Mahindra e para que ele serve na prática',
} as const
export const ABERTURAS = {
  pergunta: 'começa com uma pergunta direta ao produtor',
  cena: 'começa descrevendo uma situação concreta do campo em uma frase',
  numero: 'começa com um número, medida ou intervalo de horas',
  contraria: 'começa com uma afirmação que vai contra o senso comum',
  direta: 'começa já dando a informação, sem introdução',
} as const
/** 03/12/2026 (trava de iluminação): só horários com sol na máquina; saíram neblina, fim de tarde, nublado e pós-chuva. */
export const HORAS = ['bright morning sun from the side', 'clear midday sun', 'sunny mid-afternoon, sun behind the camera', 'bright day with a few white clouds'] as const
export const LUGARES = ['coffee rows on a slope', 'corn field at harvest', 'sugarcane edge road', 'cattle pasture with fence', 'dealer workshop bay', 'farm shed with tools', 'red dirt road'] as const
/** Só distância da câmera: girar o trator obriga a IA a redesenhar e ele sai diferente do real (conferente de fidelidade). */
export const ENQUADRAMENTOS = ['wide shot, landscape around the tractor', 'medium shot, tractor filling half of the frame'] as const
export const CTAS = ['pergunta pelo WhatsApp', 'manda foto do trator no WhatsApp', 'agenda revisão pelo WhatsApp', 'pede o checklist pelo WhatsApp', 'chama o pessoal das peças no WhatsApp'] as const

export type TipoPost = keyof typeof TIPOS
export type Abertura = keyof typeof ABERTURAS
export type Sorteio = { tipo?: TipoPost; abertura: Abertura; hora: string; lugar?: string; enquadramento: string; cta: string }

/** Começos e palavras que viraram vício. Aumentar sempre que notar um novo. */
export const COMECOS_PROIBIDOS = ['Você sabia', 'Na Nova Tratores', 'Sabemos que', 'Já pensou', 'Quem trabalha no campo']
export const PALAVRAS_PROIBIDAS = ['parceiro', 'solução', 'qualidade', 'excelência', 'confiança', 'potência', 'não perca', 'conte com', 'estamos à disposição', 'faça já']

function sortear<T>(lista: readonly T[], usados: (T | undefined)[]): T {
  const livres = lista.filter((x) => !usados.includes(x))
  const pool = livres.length ? livres : lista
  return pool[Math.floor(Math.random() * pool.length)]
}

export type Recente = { titulo: string; legenda: string; sorteio?: Partial<Sorteio> }

/** Últimos 8 posts do robô (título, começo da legenda e o que foi sorteado). */
export async function postsRecentes(): Promise<Recente[]> {
  const { data } = await sb.from('site_posts').select('titulo, legenda, arte').eq('criado_por', 'Robô de posts').order('criado_em', { ascending: false }).limit(8)
  return ((data || []) as { titulo: string | null; legenda: string | null; arte?: { sorteio?: Partial<Sorteio> } | null }[])
    .map((p) => ({ titulo: p.titulo || '', legenda: p.legenda || '', sorteio: p.arte?.sorteio }))
}

/** Sorteia o post de hoje evitando o que saiu nos últimos. `comTipo`/`comLugar`: só no dia comum (data e campanha já
 *  têm o assunto e o lugar delas). */
export function sortearPost(r: Recente[], o: { comTipo: boolean; comLugar: boolean; tipos?: TipoPost[] }): Sorteio {
  const ult = <K extends keyof Sorteio>(k: K, n: number) => r.slice(0, n).map((p) => p.sorteio?.[k]) as Sorteio[K][]
  return {
    // 07/12/2026 (José: informativos e ofertas do Mahindra): tipos = só estes (quarta = produto; seg/sex = sem produto)
    ...(o.comTipo ? { tipo: sortear(o.tipos?.length ? o.tipos : (Object.keys(TIPOS) as TipoPost[]), ult('tipo', 4)) } : {}),
    abertura: sortear(Object.keys(ABERTURAS) as Abertura[], ult('abertura', 3)),
    hora: sortear(HORAS, ult('hora', 2)),
    ...(o.comLugar ? { lugar: sortear(LUGARES, ult('lugar', 3)) } : {}),
    enquadramento: sortear(ENQUADRAMENTOS, ult('enquadramento', 1)),
    cta: sortear(CTAS, ult('cta', 3)),
  }
}

/** Bloco "POST DE HOJE" + histórico, que vai no pedido para a IA. */
export function blocoDoSorteio(s: Sorteio, r: Recente[]): string {
  return [
    'POST DE HOJE (obrigatório seguir):',
    s.tipo ? `- Tipo: ${s.tipo} = ${TIPOS[s.tipo]}.` : '',
    `- Abertura da legenda: ${s.abertura} = ${ABERTURAS[s.abertura]}.`,
    `- Cena: ${s.hora}${s.lugar ? `, ${s.lugar}` : ''}, ${s.enquadramento}.`,
    `- Chamada final: ${s.cta} (escreva do seu jeito, com o número do WhatsApp).`,
    r.length ? `POSTS RECENTES (não repetir título, palavras do título, abertura, estrutura, cena nem chamada final):\n${r.map((p) =>
      `- [${p.sorteio?.tipo || '?'}/${p.sorteio?.abertura || '?'}] "${p.titulo}" | início: ${p.legenda.replace(/\s+/g, ' ').slice(0, 80)}...`).join('\n')}` : '',
  ].filter(Boolean).join('\n')
}
