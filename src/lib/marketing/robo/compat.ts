// =============================================================================
// Trava de cultura e cenário (03/12/2026, guia "Conteúdo e publicar", Fase 2).
// "Post de máquina não pode mostrar ou dizer uso errado" (plantadeira em lavoura crescida, roçadeira em soja...).
//
// Cadastro (sql/marketing-criar-post.sql):
//   mkt_culturas      → culturas da região, preenchidas e confirmadas pela equipe comercial (o código não chuta)
//   mkt_maquina_tipo  → o tipo de cada modelo do estoque (roçadeira, pulverizador de barra...)
//   mkt_compat        → por tipo (com exceção por modelo): culturas ok/proibidas, cenário, porte, meses
// A IA só SUGERE; sem confirmação de alguém, a engine não gera post daquela máquina.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { jsonPelaReserva } from './reserva'

export const CENARIOS = ['solo preparado ou nu', 'palhada (plantio direto)', 'cultura em pé (fase inicial)', 'cultura em pé (adulta)', 'entrelinha de café/pomar', 'pasto', 'pátio/estrada (transporte)'] as const
const CENARIO_EN: Record<string, string> = {
  'solo preparado ou nu': 'bare or freshly prepared soil, no standing crop',
  'palhada (plantio direto)': 'no-till field covered with dry straw residue',
  'cultura em pé (fase inicial)': 'young crop rows, plants still small',
  'cultura em pé (adulta)': 'tall mature crop',
  'entrelinha de café/pomar': 'between the rows of a coffee plantation or orchard',
  'pasto': 'cattle pasture',
  'pátio/estrada (transporte)': 'farm yard or dirt road (transport)',
}

export type Compat = {
  id?: string; tipo: string; modelo: string; culturas_ok: string[]; culturas_proibidas: string[]; cenario: string[]
  porte_trator: string | null; observacao: string | null; meses: number[]
  sugerido_pela_ia: boolean; confirmado_por: string | null; confirmado_em: string | null
}
export type Regra = { tipo: string; compat: Compat; texto: string; textoEn: string; avisoEpoca: string | null }

export const MSG_SQL_COMPAT = 'Trava de cultura não ativada: rode sql/marketing-criar-post.sql no projeto do portal.'
const semTabela = (m: string) => /mkt_compat|mkt_culturas|mkt_maquina_tipo|does not exist|schema cache/i.test(m)

export async function culturasDaRegiao(): Promise<{ cultura: string; ativo: boolean; confirmado_por: string | null }[]> {
  const { data, error } = await sb.from('mkt_culturas').select('cultura, ativo, confirmado_por').order('cultura')
  if (error) throw new Error(semTabela(error.message) ? MSG_SQL_COMPAT : error.message)
  return (data || []) as { cultura: string; ativo: boolean; confirmado_por: string | null }[]
}

/** Tipo + compatibilidade de um modelo (a exceção do modelo ganha da regra do tipo). */
export async function compatDoModelo(chave: string): Promise<{ tipo: string | null; compat: Compat | null }> {
  const { data: t, error } = await sb.from('mkt_maquina_tipo').select('tipo').eq('chave', chave).maybeSingle()
  if (error) throw new Error(semTabela(error.message) ? MSG_SQL_COMPAT : error.message)
  const tipo = (t as { tipo?: string } | null)?.tipo || null
  if (!tipo) return { tipo: null, compat: null }
  const { data: cs } = await sb.from('mkt_compat').select('*').eq('tipo', tipo).in('modelo', ['', chave])
  const lista = (cs || []) as Compat[]
  return { tipo, compat: lista.find((c) => c.modelo === chave) || lista.find((c) => !c.modelo) || null }
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Regra confirmada para gerar o post. Sem tipo ou sem confirmação: erro "Sem cultura confirmada" (não gera). */
export async function regraDaMaquina(chave: string, nome: string, dia?: string | null): Promise<Regra> {
  const { tipo, compat } = await compatDoModelo(chave)
  if (!tipo || !compat || !compat.confirmado_em) throw new Error(`Sem cultura confirmada para "${nome}"${tipo ? ` (tipo ${tipo})` : ''}. Confirme em Conteúdo → Máquinas em estoque antes de gerar.`)
  const c = compat
  const texto = [
    `${nome} (${tipo}).`,
    c.culturas_ok.length ? `Culturas certas: ${c.culturas_ok.join(', ')}.` : '',
    c.culturas_proibidas.length ? `PROIBIDO mostrar ou citar: ${c.culturas_proibidas.join(', ')}.` : '',
    c.cenario.length ? `Cenário: ${c.cenario.join(' ou ')}.` : '',
    c.porte_trator ? `Trator: ${c.porte_trator}.` : '',
    c.observacao ? `Obs.: ${c.observacao}` : '',
  ].filter(Boolean).join(' ')
  const textoEn = [
    c.culturas_ok.length ? `Show it ONLY with these crops: ${c.culturas_ok.join(', ')} (Portuguese names).` : '',
    c.culturas_proibidas.length ? `NEVER show: ${c.culturas_proibidas.join(', ')}.` : '',
    c.cenario.length ? `Setting: ${c.cenario.map((x) => CENARIO_EN[x] || x).join(' or ')}.` : '',
    c.observacao ? `Note: ${c.observacao}` : '',
  ].filter(Boolean).join(' ')
  const mes = dia ? Number(dia.slice(5, 7)) : new Date().getMonth() + 1
  const avisoEpoca = c.meses.length && !c.meses.includes(mes) ? `${tipo} em ${MESES[mes - 1]}: fora da época de uso (${c.meses.map((m) => MESES[m - 1]).join(', ')}). Confirma?` : null
  return { tipo, compat: c, texto, textoEn, avisoEpoca }
}

/** A IA sugere o tipo e a compatibilidade; grava como SUGESTÃO (sem confirmado_em). Não sobrescreve o que já foi confirmado. */
export async function sugerirCompat(m: { chave: string; nome: string; descricao: string; familia: string; marca: string }): Promise<{ tipo: string; compat: Compat }> {
  const culturas = (await culturasDaRegiao()).filter((c) => c.ativo).map((c) => c.cultura)
  const { data: tipos } = await sb.from('mkt_compat').select('tipo').eq('modelo', '')
  const conhecidos = [...new Set(((tipos || []) as { tipo: string }[]).map((t) => t.tipo))]
  const r = await jsonPelaReserva<{ tipo: string; culturas_ok: string[]; culturas_proibidas: string[]; cenario: string[]; porte_trator: string; observacao: string; meses: number[] }>({
    nome: 'compat_maquina',
    sistema: 'Você é agrônomo e vendedor de implementos agrícolas no Vale do Paranapanema (SP). Responda curto e certo.',
    pedido: [
      `Máquina do estoque: ${m.nome}. Descrição: ${m.descricao}. Família: ${m.familia}.${m.marca ? ` Marca: ${m.marca}.` : ''}`,
      `tipo: o tipo de máquina em poucas palavras, minúsculo (ex.: roçadeira, pulverizador de barra, pulverizador costal/estacionário, plantadeira, escarificador, distribuidor de adubo, carreta tanque, misturador de calda, guincho, quadriciclo).${conhecidos.length ? ` Se for um destes, use o nome igual: ${conhecidos.join(', ')}.` : ''}`,
      culturas.length ? `Culturas da região (use SÓ estas nomes): ${culturas.join(', ')}.` : 'Culturas: use nomes simples (café, soja, milho, cana, pastagem, citros, hortifrúti, eucalipto).',
      'culturas_ok: onde ela trabalha de verdade. culturas_proibidas: onde seria erro mostrar (ex.: roçadeira em soja; pulverizador de barra em café adulto).',
      `cenario: 1 ou 2 destes, exatamente: ${CENARIOS.join(' | ')}.`,
      'porte_trator: faixa de cv ou "estreito/fruteiro" se fizer diferença; senão vazio. observacao: uma frase se precisar (ex.: costal = horta ou pomar pequeno). meses: meses típicos de uso (1 a 12); vazio se o ano todo.',
    ].join('\n'),
    molde: { type: 'object', properties: {
      tipo: { type: 'string' }, culturas_ok: { type: 'array', items: { type: 'string' } }, culturas_proibidas: { type: 'array', items: { type: 'string' } },
      cenario: { type: 'array', items: { type: 'string', enum: [...CENARIOS] } }, porte_trator: { type: 'string' }, observacao: { type: 'string' }, meses: { type: 'array', items: { type: 'integer' } },
    }, required: ['tipo', 'culturas_ok', 'culturas_proibidas', 'cenario', 'porte_trator', 'observacao', 'meses'], additionalProperties: false },
  })
  const tipo = r.tipo.trim().toLowerCase().slice(0, 60)
  await sb.from('mkt_maquina_tipo').upsert({ chave: m.chave, nome: m.nome.slice(0, 120), tipo }, { onConflict: 'chave' })
  const { data: ja } = await sb.from('mkt_compat').select('*').eq('tipo', tipo).eq('modelo', '').maybeSingle()
  if (ja && (ja as Compat).confirmado_em) return { tipo, compat: ja as Compat }
  const compat = {
    tipo, modelo: '', culturas_ok: r.culturas_ok.slice(0, 12), culturas_proibidas: r.culturas_proibidas.slice(0, 12), cenario: r.cenario.slice(0, 3),
    porte_trator: r.porte_trator.trim() || null, observacao: r.observacao.trim() || null, meses: r.meses.filter((x) => x >= 1 && x <= 12),
    sugerido_pela_ia: true, confirmado_por: null, confirmado_em: null, atualizado_em: new Date().toISOString(),
  }
  const { data: salvo, error } = await sb.from('mkt_compat').upsert(compat, { onConflict: 'tipo,modelo' }).select('*').single()
  if (error) throw new Error(semTabela(error.message) ? MSG_SQL_COMPAT : error.message)
  return { tipo, compat: salvo as Compat }
}

const lista = (v: unknown, n = 12) => (Array.isArray(v) ? v : []).map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, n)

/** Confirma (ou corrige e confirma) a compatibilidade de um tipo, ou a exceção de um modelo. */
export async function confirmarCompat(b: Partial<Compat> & { tipo: string; chave?: string }, quem: string): Promise<Compat> {
  const tipo = String(b.tipo || '').trim().toLowerCase().slice(0, 60)
  if (!tipo) throw new Error('Diga o tipo da máquina.')
  if (b.chave) await sb.from('mkt_maquina_tipo').upsert({ chave: b.chave, tipo, confirmado_por: quem, confirmado_em: new Date().toISOString() }, { onConflict: 'chave' })
  const linha = {
    tipo, modelo: String(b.modelo || '').slice(0, 120),
    culturas_ok: lista(b.culturas_ok), culturas_proibidas: lista(b.culturas_proibidas),
    cenario: (Array.isArray(b.cenario) ? b.cenario : []).filter((x) => (CENARIOS as readonly string[]).includes(x)).slice(0, 3),
    porte_trator: b.porte_trator ? String(b.porte_trator).slice(0, 80) : null, observacao: b.observacao ? String(b.observacao).slice(0, 400) : null,
    meses: (Array.isArray(b.meses) ? b.meses : []).map(Number).filter((x) => x >= 1 && x <= 12),
    confirmado_por: quem, confirmado_em: new Date().toISOString(), atualizado_em: new Date().toISOString(),
  }
  if (!linha.culturas_ok.length && !linha.cenario.length) throw new Error('Marque pelo menos uma cultura ou um cenário.')
  const { data, error } = await sb.from('mkt_compat').upsert(linha, { onConflict: 'tipo,modelo' }).select('*').single()
  if (error) throw new Error(semTabela(error.message) ? MSG_SQL_COMPAT : error.message)
  return data as Compat
}

/** Culturas da região: a equipe comercial liga/desliga e confirma. */
export async function salvarCulturas(culturas: { cultura: string; ativo: boolean }[], quem: string): Promise<void> {
  const linhas = culturas.map((c) => ({ cultura: String(c.cultura).trim().toLowerCase().slice(0, 40), ativo: !!c.ativo, confirmado_por: quem, confirmado_em: new Date().toISOString() })).filter((c) => c.cultura)
  if (!linhas.length) return
  const { error } = await sb.from('mkt_culturas').upsert(linhas, { onConflict: 'cultura' })
  if (error) throw new Error(semTabela(error.message) ? MSG_SQL_COMPAT : error.message)
}
