// Biblioteca de pontos fortes + fila de assuntos (07/12/2026). SQL: sql/marketing-pontos-fortes.sql.
// José: "uma biblioteca de pontos fortes de cada máquina, pra anunciar mesmo" · "uma fila pronta, com os assuntos que
// vai falar". Os pontos vieram da análise dos folders, fichas técnicas e manuais de serviço do portal
// (scripts/marketing/carregar-pontos-fortes.mjs), cada um com arquivo + página. Regra: o robô só usa ponto APROVADO.
import { createClient } from '@supabase/supabase-js'

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', { auth: { persistSession: false, autoRefreshToken: false } })

export type SituacaoPonto = 'rascunho' | 'aprovado' | 'fora'
export type Ponto = { id: string; titulo: string; texto: string; numero: string | null; fonte: string; pagina: number | null; situacao: SituacaoPonto; origem: string }
export type Ficha = { id: string; modelo: string; marca: string | null; tipo: string | null; pontos: Ponto[]; ideal_para: string[]; numeros: Record<string, unknown>; observacao: string | null; termos_estoque: string[]; atualizado_por: string | null; atualizado_em: string }
export type ItemFila = { id: string; ordem: number; modelo: string; ponto_id: string; formato: 'story' | 'feed'; situacao: 'na_fila' | 'usado' | 'pulado'; post_id: string | null; criado_em: string; usado_em: string | null }

const MSG_SQL = 'Rode sql/marketing-pontos-fortes.sql no projeto do portal.'
const erroSql = (m: string) => (/mkt_pontos_fortes|mkt_fila_assuntos|does not exist|schema cache/i.test(m) ? MSG_SQL : m)
export const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export async function listarFichas(): Promise<Ficha[]> {
  const { data, error } = await sb.from('mkt_pontos_fortes').select('*').order('tipo').order('modelo')
  if (error) throw new Error(erroSql(error.message))
  return (data || []) as Ficha[]
}

export async function listarFila(): Promise<ItemFila[]> {
  const { data, error } = await sb.from('mkt_fila_assuntos').select('*').eq('situacao', 'na_fila').order('ordem').limit(200)
  if (error) throw new Error(erroSql(error.message))
  return (data || []) as ItemFila[]
}

/** Muda um ponto: situação (aprovar/tirar/voltar a rascunho) e/ou o texto. Mudou o texto de um aprovado → continua
 *  aprovado (quem edita é quem aprova). */
export async function atualizarPonto(modelo: string, pontoId: string, mudar: Partial<Pick<Ponto, 'situacao' | 'titulo' | 'texto' | 'numero'>>, quem: string): Promise<Ficha> {
  const { data, error } = await sb.from('mkt_pontos_fortes').select('*').eq('modelo', modelo).maybeSingle()
  if (error) throw new Error(erroSql(error.message))
  if (!data) throw new Error('Máquina não encontrada na biblioteca.')
  const f = data as Ficha
  const i = f.pontos.findIndex((p) => p.id === pontoId)
  if (i < 0) throw new Error('Ponto não encontrado.')
  const p = { ...f.pontos[i] }
  if (mudar.situacao && ['rascunho', 'aprovado', 'fora'].includes(mudar.situacao)) p.situacao = mudar.situacao
  if (typeof mudar.titulo === 'string') { const t = mudar.titulo.trim().slice(0, 80); if (!t) throw new Error('O título não pode ficar vazio.'); p.titulo = t }
  if (typeof mudar.texto === 'string') { const t = mudar.texto.trim().slice(0, 300); if (!t) throw new Error('O texto não pode ficar vazio.'); p.texto = t }
  if (mudar.numero !== undefined) p.numero = mudar.numero ? String(mudar.numero).trim().slice(0, 60) : null
  const pontos = [...f.pontos]; pontos[i] = p
  const up = await sb.from('mkt_pontos_fortes').update({ pontos, atualizado_por: quem, atualizado_em: new Date().toISOString() }).eq('modelo', modelo).select('*').single()
  if (up.error) throw new Error(erroSql(up.error.message))
  // ponto que saiu (fora/rascunho) não pode continuar esperando na fila
  if (p.situacao !== 'aprovado') await sb.from('mkt_fila_assuntos').update({ situacao: 'pulado' }).eq('modelo', modelo).eq('ponto_id', pontoId).eq('situacao', 'na_fila')
  return up.data as Ficha
}

/** A ficha bate com esta máquina do estoque? Termo com letras (ex.: "accura 1600") vale sozinho; termo só de número
 *  (ex.: "1600") precisa também da marca, para "1600" de outra marca não pegar a ficha errada. */
export function fichaBate(f: Pick<Ficha, 'termos_estoque' | 'marca'>, descricao: string, marca = ''): boolean {
  const d = ` ${norm(descricao)} `, m = norm(`${marca} ${descricao}`)
  const temMarca = !!f.marca && norm(f.marca).split(' ').some((w) => w.length > 2 && m.includes(w))
  return (f.termos_estoque || []).some((t) => {
    const x = norm(t)
    if (!x) return false
    if (/^\d+[a-z]?$/.test(x)) return temMarca && new RegExp(`\\b${x}\\b`).test(d)
    return x.length >= 4 && d.includes(` ${x}`)
  })
}

/** Pontos aprovados da máquina do estoque (para o robô). */
export async function pontosDaMaquina(descricao: string, marca = ''): Promise<{ ficha: Ficha | null; pontos: Ponto[] }> {
  const fichas = await listarFichas().catch(() => [] as Ficha[])
  const ficha = fichas.find((f) => fichaBate(f, descricao, marca)) || null
  return { ficha, pontos: ficha ? ficha.pontos.filter((p) => p.situacao === 'aprovado') : [] }
}

/** Próximo assunto da fila para esta máquina (o primeiro na ordem), com o ponto. */
export async function proximoAssunto(modelo: string): Promise<{ item: ItemFila; ponto: Ponto } | null> {
  const { data } = await sb.from('mkt_fila_assuntos').select('*').eq('modelo', modelo).eq('situacao', 'na_fila').order('ordem').limit(1)
  const item = (data || [])[0] as ItemFila | undefined
  if (!item) return null
  const { data: f } = await sb.from('mkt_pontos_fortes').select('pontos').eq('modelo', modelo).maybeSingle()
  const ponto = ((f?.pontos || []) as Ponto[]).find((p) => p.id === item.ponto_id && p.situacao === 'aprovado')
  return ponto ? { item, ponto } : null
}

export async function marcarUsado(itemId: string, postId: string | null) {
  await sb.from('mkt_fila_assuntos').update({ situacao: 'usado', post_id: postId, usado_em: new Date().toISOString() }).eq('id', itemId)
}

/** Monta (completa) a fila com N assuntos: só pontos APROVADOS; máquinas do estoque primeiro; um ponto por máquina
 *  a cada rodada (não fala da mesma máquina seguido); não repete ponto que já está na fila ou já virou post. */
export async function montarFila(n: number, estoque: { descricao: string; marca: string }[], quem: string): Promise<number> {
  const fichas = (await listarFichas()).filter((f) => f.pontos.some((p) => p.situacao === 'aprovado'))
  const { data: ja } = await sb.from('mkt_fila_assuntos').select('modelo, ponto_id, ordem, situacao')
  const usados = new Set((ja || []).filter((x) => x.situacao !== 'pulado').map((x) => `${x.modelo}|${x.ponto_id}`))
  let ordem = Math.max(0, ...(ja || []).filter((x) => x.situacao === 'na_fila').map((x) => Number(x.ordem) || 0))
  const noEstoque = (f: Ficha) => estoque.some((e) => fichaBate(f, e.descricao, e.marca))
  const ordenadas = [...fichas].sort((a, b) => Number(noEstoque(b)) - Number(noEstoque(a)))
  const restantes = new Map(ordenadas.map((f) => [f.modelo, f.pontos.filter((p) => p.situacao === 'aprovado' && !usados.has(`${f.modelo}|${p.id}`))]))
  const novos: Omit<ItemFila, 'id' | 'criado_em' | 'usado_em' | 'post_id'>[] = []
  while (novos.length < n) {
    let algum = false
    for (const f of ordenadas) {
      if (novos.length >= n) break
      const p = restantes.get(f.modelo)?.shift()
      if (!p) continue
      algum = true
      novos.push({ ordem: ++ordem, modelo: f.modelo, ponto_id: p.id, formato: novos.length % 3 === 2 ? 'feed' : 'story', situacao: 'na_fila' })
    }
    if (!algum) break
  }
  if (!novos.length) return 0
  const { error } = await sb.from('mkt_fila_assuntos').insert(novos.map((x) => ({ ...x, criado_por: quem })))
  if (error) throw new Error(erroSql(error.message))
  return novos.length
}

/** Sobe/desce um assunto (troca a ordem com o vizinho) ou tira da fila. */
export async function mexerNaFila(id: string, acao: 'subir' | 'descer' | 'tirar') {
  if (acao === 'tirar') { await sb.from('mkt_fila_assuntos').update({ situacao: 'pulado' }).eq('id', id); return }
  const fila = await listarFila()
  const i = fila.findIndex((x) => x.id === id), j = acao === 'subir' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= fila.length) return
  await sb.from('mkt_fila_assuntos').update({ ordem: fila[j].ordem }).eq('id', fila[i].id)
  await sb.from('mkt_fila_assuntos').update({ ordem: fila[i].ordem }).eq('id', fila[j].id)
}

/** 07/12/2026 (molde de oferta): até 3 números da ficha do modelo para a faixa da arte (potência, câmbio, levante/torque). */
export async function fichaDoModelo(modelo: string): Promise<{ valor: string; rotulo: string }[]> {
  const { data } = await sb.from('mkt_pontos_fortes').select('numeros').eq('modelo', modelo).maybeSingle()
  const n = ((data as { numeros?: Record<string, unknown> } | null)?.numeros || {}) as Record<string, unknown>
  const num = (v: unknown) => Number(String(v ?? '').replace(',', '.').match(/[\d.]+/)?.[0] || NaN)
  const br = (v: number, casas = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
  const out: { valor: string; rotulo: string }[] = []
  const cv = num(n.potencia_cv)
  if (cv) out.push({ valor: `${br(cv, cv % 1 ? 1 : 0)} cv`, rotulo: 'Potência' })
  const cambio = String(n.cambio || '').match(/(\d+)\s*F\s*[+x×]\s*(\d+)\s*R/i)
  if (cambio) out.push({ valor: `${cambio[1]}F+${cambio[2]}R`, rotulo: 'Câmbio' })
  const lev = num(n.levante_kg)
  if (lev) out.push({ valor: `${br(lev)} kg`, rotulo: 'Levante' })
  else { const tq = num(n.torque_nm); if (tq) out.push({ valor: `${br(tq)} Nm`, rotulo: 'Torque' }) }
  return out.slice(0, 3)
}
