// Patrimônio Loja — acesso ao banco (SÓ servidor, service role). As rotas
// /api/patrimonio/* checam o módulo 'patrimonio' antes de chamar aqui.

import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { lugaresDoItem, mesmoLugar, mudouOnde, type DestinoUnidades, type ItemPat, type Movimentacao, type ParteLugar } from './tipos'

/** Banco sem o sql/patrimonio-01.sql (tabela/coluna inexistente). */
export function semMigracao(e: { code?: string; message?: string } | null | undefined): boolean {
  return !!e && (e.code === '42P01' || e.code === 'PGRST205' || /patrimonio_\w+.*does not exist|Could not find the table/i.test(e.message || ''))
}

/** Banco sem o sql/patrimonio-02.sql (coluna quantidade / etiqueta_impressa_em). */
export function semMigracao02(e: { code?: string; message?: string } | null | undefined): boolean {
  return !!e && (e.code === '42703' || e.code === 'PGRST204') && /quantidade|etiqueta_impressa_em/i.test(e.message || '')
}

/** Marca a etiqueta como impressa agora (os itens impressos). */
export async function marcarEtiquetas(ids: string[]): Promise<number> {
  let n = 0
  for (let i = 0; i < ids.length; i += 500) {
    const { data, error } = await supabaseAdmin.from('patrimonio_itens')
      .update({ etiqueta_impressa_em: new Date().toISOString() }).in('id', ids.slice(i, i + 500)).select('id')
    if (error) throw error
    n += data?.length || 0
  }
  return n
}

const SELECT_ITEM = '*, patrimonio_fotos(id, storage_path, ordem)'

type Linha = Omit<ItemPat, 'fotos'> & { patrimonio_fotos: ItemPat['fotos'] | null; valor_atual: number | string | null; valor_compra: number | string | null }

function normalizar(l: Linha): ItemPat {
  const { patrimonio_fotos, ...resto } = l
  const num = (v: number | string | null) => (v == null || v === '' ? null : Number(v))
  return {
    ...resto,
    valor_atual: num(l.valor_atual),
    valor_compra: num(l.valor_compra),
    tags: l.tags || [],
    quantidade: Number((l as { quantidade?: number }).quantidade) || 1,
    fotos: [...(patrimonio_fotos || [])].sort((a, b) => a.ordem - b.ordem),
  }
}

/** Unidades separadas em outros lugares (sql/patrimonio-03). Sem a tabela ainda → nenhuma (a tela segue igual). */
async function anexarPartes(itens: ItemPat[]): Promise<ItemPat[]> {
  if (!itens.length) return itens
  const por: Record<string, ParteLugar[]> = {}
  const ids = itens.map((i) => i.id)
  // os lotes de 300 vão todos juntos (antes: um depois do outro) — velocidade, 01/12/2026
  const lotes: string[][] = []
  for (let k = 0; k < ids.length; k += 300) lotes.push(ids.slice(k, k + 300))
  const respostas = await Promise.all(lotes.map((lote) => supabaseAdmin.from('patrimonio_partes')
    .select('id, item_id, quantidade, local_id, local_tecnico, responsavel, situacao').in('item_id', lote).order('criado_em')))
  for (const { data, error } of respostas) {
    if (error) { if (semMigracao(error)) return itens; throw error }
    for (const p of (data || []) as (ParteLugar & { item_id: string })[]) {
      const { item_id, ...parte } = p
      ;(por[item_id] ||= []).push({ ...parte, quantidade: Number(parte.quantidade) || 0 })
    }
  }
  return itens.map((i) => ({ ...i, partes: por[i.id] || [] }))
}

export async function listarItens(): Promise<ItemPat[]> {
  const out: ItemPat[] = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabaseAdmin.from('patrimonio_itens').select(SELECT_ITEM)
      .is('deleted_at', null).order('criado_em', { ascending: false }).range(de, de + 999)
    if (error) throw error
    out.push(...((data || []) as Linha[]).map(normalizar))
    if (!data || data.length < 1000) break
  }
  return anexarPartes(out)
}

export async function buscarItem(idOuCodigo: string): Promise<ItemPat | null> {
  const porCodigo = /^PAT-/i.test(idOuCodigo)
  const { data, error } = await supabaseAdmin.from('patrimonio_itens').select(SELECT_ITEM)
    .eq(porCodigo ? 'codigo' : 'id', porCodigo ? idOuCodigo.toUpperCase() : idOuCodigo).is('deleted_at', null).maybeSingle()
  if (error) throw error
  return data ? (await anexarPartes([normalizar(data as Linha)]))[0] : null
}

/** Separar / mover unidades de um lugar do item (o principal ou uma parte) para outro (José, 19/11/2026).
 *  Destino igual ao principal ou a uma parte = junta lá; parte que fica com 0 some. Registra no histórico. */
export async function moverUnidades(itemId: string, de: string, quantidade: number, para: DestinoUnidades, motivo: string | null, quem: Quem): Promise<ItemPat> {
  const item = await buscarItem(itemId)
  if (!item) throw new Error('Item não encontrado.')
  const qtd = Math.floor(quantidade)
  if (!Number.isFinite(qtd) || qtd < 1) throw new Error('Diga quantas unidades.')
  if (!para.local_id) throw new Error('Escolha para onde vão.')
  const origem = lugaresDoItem(item).find((l) => l.id === de)
  if (!origem) throw new Error('Esse lugar não tem mais unidades — recarregue a página.')
  if (qtd > origem.quantidade) throw new Error(`Lá só tem ${origem.quantidade} unidade(s).`)
  const destino = { local_id: para.local_id, local_tecnico: para.local_tecnico.trim() || null, responsavel: para.responsavel.trim() || null, situacao: para.situacao }
  if (mesmoLugar(origem, destino)) throw new Error('A origem e o destino são o mesmo lugar.')

  const agora = new Date().toISOString()
  const partes = supabaseAdmin.from('patrimonio_partes')
  const checar = (e: { code?: string; message?: string } | null) => {
    if (!e) return
    if (semMigracao(e) || e.code === '42703' || e.code === 'PGRST204') throw new Error('Falta rodar o sql/patrimonio-03.sql no banco.')
    throw e
  }
  // 1) tira da origem (o principal diminui sozinho quando uma parte cresce)
  if (origem.id !== 'principal') {
    const resto = origem.quantidade - qtd
    const { error } = resto > 0
      ? await partes.update({ quantidade: resto, atualizado_em: agora }).eq('id', origem.id)
      : await supabaseAdmin.from('patrimonio_partes').delete().eq('id', origem.id)
    checar(error)
  }
  // 2) põe no destino: o principal (só devolve), uma parte igual (soma) ou uma parte nova
  const principal = { local_id: item.local_id, local_tecnico: item.local_tecnico, responsavel: item.responsavel, situacao: item.situacao }
  if (!mesmoLugar(principal, destino)) {
    const igual = (item.partes || []).find((p) => p.id !== origem.id && mesmoLugar(p, destino))
    const { error } = igual
      ? await supabaseAdmin.from('patrimonio_partes').update({ quantidade: igual.quantidade + qtd, atualizado_em: agora }).eq('id', igual.id)
      : await supabaseAdmin.from('patrimonio_partes').insert({ item_id: item.id, quantidade: qtd, ...destino })
    checar(error)
  }
  const { error: em } = await supabaseAdmin.from('patrimonio_movimentacoes').insert({
    item_id: item.id, quantidade: qtd,
    de_local_id: origem.local_id, de_local_tecnico: origem.local_tecnico, de_responsavel: origem.responsavel,
    para_local_id: destino.local_id, para_local_tecnico: destino.local_tecnico, para_responsavel: destino.responsavel,
    situacao: destino.situacao, motivo: (motivo || '').trim().slice(0, 500) || null, por: quem.id, por_nome: nomeDe(quem),
  })
  checar(em)
  return (await buscarItem(item.id))!
}

export async function listarMovimentacoes(itemId: string): Promise<Movimentacao[]> {
  const { data, error } = await supabaseAdmin.from('patrimonio_movimentacoes').select('*').eq('item_id', itemId).order('em', { ascending: false })
  if (error) throw error
  return (data || []) as Movimentacao[]
}

type Quem = { id: string; nome?: string; email?: string }
const nomeDe = (q: Quem) => q.nome || q.email || null

export async function criarItem(dados: Record<string, unknown>, fotos: string[], quem: Quem): Promise<ItemPat> {
  const { data, error } = await supabaseAdmin.from('patrimonio_itens')
    .insert({ ...dados, criado_por: quem.id, atualizado_por: quem.id }).select('id').single()
  if (error) throw error
  const id = (data as { id: string }).id
  if (fotos.length) {
    const { error: ef } = await supabaseAdmin.from('patrimonio_fotos').insert(fotos.map((p, i) => ({ item_id: id, storage_path: p, ordem: i })))
    if (ef) throw ef
  }
  await supabaseAdmin.from('patrimonio_movimentacoes').insert({
    item_id: id, para_local_id: dados.local_id ?? null, para_local_tecnico: dados.local_tecnico ?? null,
    para_responsavel: dados.responsavel ?? null, situacao: dados.situacao ?? null, motivo: 'Cadastro', por: quem.id, por_nome: nomeDe(quem),
  })
  return (await buscarItem(id))!
}

/** Atualiza; se mudou de lugar/mão/situação, registra a movimentação (com o motivo). */
export async function atualizarItem(id: string, dados: Record<string, unknown>, quem: Quem, motivo?: string | null): Promise<ItemPat> {
  const antes = await buscarItem(id)
  if (!antes) throw new Error('Item não encontrado.')
  const separadas = (antes.partes || []).reduce((s, p) => s + p.quantidade, 0)
  if (separadas && typeof dados.quantidade === 'number' && dados.quantidade < separadas) {
    throw new Error(`Tem ${separadas} unidade(s) em outros lugares — a quantidade total não pode ser menor que isso. Junte antes de diminuir.`)
  }
  const { error } = await supabaseAdmin.from('patrimonio_itens')
    .update({ ...dados, atualizado_por: quem.id, atualizado_em: new Date().toISOString() }).eq('id', antes.id)
  if (error) throw error
  const depois = (await buscarItem(antes.id))!
  if (mudouOnde(antes, depois)) {
    await supabaseAdmin.from('patrimonio_movimentacoes').insert({
      item_id: antes.id,
      de_local_id: antes.local_id, de_local_tecnico: antes.local_tecnico, de_responsavel: antes.responsavel,
      para_local_id: depois.local_id, para_local_tecnico: depois.local_tecnico, para_responsavel: depois.responsavel,
      situacao: depois.situacao, motivo: (motivo || '').trim().slice(0, 500) || null, por: quem.id, por_nome: nomeDe(quem),
    })
  }
  return depois
}

export async function adicionarFotos(itemId: string, paths: string[]): Promise<void> {
  if (!paths.length) return
  const { data } = await supabaseAdmin.from('patrimonio_fotos').select('ordem').eq('item_id', itemId).order('ordem', { ascending: false }).limit(1)
  const base = ((data?.[0] as { ordem?: number } | undefined)?.ordem ?? -1) + 1
  const { error } = await supabaseAdmin.from('patrimonio_fotos').insert(paths.map((p, i) => ({ item_id: itemId, storage_path: p, ordem: base + i })))
  if (error) throw error
}

export async function removerFoto(itemId: string, fotoId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.from('patrimonio_fotos').delete().eq('id', fotoId).eq('item_id', itemId).select('storage_path').maybeSingle()
  if (error) throw error
  return (data as { storage_path?: string } | null)?.storage_path || null
}

/** Excluir = some da lista (deleted_at), o histórico fica. */
export async function excluirItem(id: string, quem: Quem): Promise<void> {
  const { error } = await supabaseAdmin.from('patrimonio_itens')
    .update({ deleted_at: new Date().toISOString(), atualizado_por: quem.id, atualizado_em: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}
