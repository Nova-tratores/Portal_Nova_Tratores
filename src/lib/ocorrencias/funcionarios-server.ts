// Ocorrência de QUALQUER funcionário (José, 08/12/2026: "botão de ocorrência em cada requisição, podendo abrir para
// qualquer usuário do portal… a liga de cada funcionário com o mesmo método dos técnicos… espelhar em administração,
// separadas por mês e ano, e jogar lá no RH também"). SÓ SERVIDOR.
//
// - Grava na MESMA tabela dos técnicos (tecnico_ocorrencias), pelo motor registrarOcorrencia (pontos do catálogo).
//   Quem é a pessoa no portal vai em detalhes.usuario_id; a requisição em detalhes.requisicao_id.
//   Técnico entra com o nome de técnico (mecanico_tecnico_nome), então cai na liga e no painel dele do jeito de sempre.
// - Liga: técnico = regra das OS (carreira-server). Os demais não fecham OS: mês sem ocorrência = +50 (1 degrau),
//   contando de INICIO_LIGA_EMPRESA.
// - RH: cada ocorrência vira uma linha em rh_ocorrencias (sistema do RH) na ficha ligada pelo portal_user_id
//   (ou pelo nome igual). Sem suspensão e sem desconto: o RH decide depois. O resultado fica em detalhes.rh.
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { registrarOcorrencia, notificarOcorrencia } from './registrar'
import { getSubcategoria, CATALOGO_OCORRENCIAS } from './catalogo'
import type { AnexoOcorrencia } from './registrar'
import { COLS_OCORRENCIA, padronizadorOcorrencias } from '@/lib/mecanicos/ocorrencias-server'
import { paraOcorrencia, casarNome } from '@/lib/mecanicos/ocorrencias-painel'
import { carreiraDe, PONTOS_MES_LIMPO, pesoOcorrencia, proximoMes, type MesEntrada } from '@/lib/mecanicos/carreira'
import { carreiraEComissoes } from '@/lib/mecanicos/carreira-server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** a liga de quem não é técnico começa aqui (Ferro 5, saldo 0) */
export const INICIO_LIGA_EMPRESA = '2026-12'

type Rec = Record<string, unknown>
const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()

let clienteRH: SupabaseClient | null = null
function rh(): SupabaseClient | null {
  if (!process.env.RH_SUPABASE_URL || !process.env.RH_SUPABASE_SERVICE_KEY) return null
  if (!clienteRH) clienteRH = createClient(process.env.RH_SUPABASE_URL, process.env.RH_SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
  return clienteRH
}

export interface PessoaPortal { id: string; nome: string; avatar: string | null; setor: string | null; tecnicoNome: string | null }

/** Usuários ativos do portal (sem contas de teste), com o setor e o nome de técnico quando tem. */
export async function pessoasDoPortal(): Promise<PessoaPortal[]> {
  const [us, ps] = await Promise.all([
    sb.from('financeiro_usu').select('id, nome, avatar_url, ativo, teste').eq('ativo', true).limit(2000),
    sb.from('portal_permissoes').select('user_id, categoria, mecanico_role, mecanico_tecnico_nome').limit(2000),
  ])
  const perm = new Map(((ps.data || []) as Rec[]).map((p) => [String(p.user_id), p]))
  return ((us.data || []) as Rec[])
    .filter((u) => u.teste !== true && String(u.nome || '').trim())
    .map((u) => {
      const p = perm.get(String(u.id))
      const tec = p?.mecanico_role === 'tecnico' && String(p?.mecanico_tecnico_nome || '').trim() ? String(p.mecanico_tecnico_nome).trim() : null
      return { id: String(u.id), nome: String(u.nome).trim(), avatar: (u.avatar_url as string) || null, setor: (p?.categoria as string) || null, tecnicoNome: tec }
    })
    .sort((a, b) => a.nome.localeCompare(b.nome))
}

export interface NovaOcorrenciaFuncionario {
  usuarioId: string
  subcategoria: string
  observacao: string
  requisicaoId?: number | null
  anexos?: AnexoOcorrencia[]
}

export async function registrarOcorrenciaFuncionario(autor: { userId: string }, d: NovaOcorrenciaFuncionario) {
  const sub = getSubcategoria('req', d.subcategoria)
  if (!sub) return { ok: false as const, erro: 'Escolha o tipo da ocorrência.' }
  if (!d.observacao?.trim()) return { ok: false as const, erro: 'Escreva o que aconteceu.' }
  const pessoas = await pessoasDoPortal()
  const alvo = pessoas.find((p) => p.id === d.usuarioId)
  if (!alvo) return { ok: false as const, erro: 'Pessoa não encontrada (ou conta desativada).' }
  const { data: eu } = await sb.from('financeiro_usu').select('nome').eq('id', autor.userId).maybeSingle()
  const autorNome = String((eu as Rec | null)?.nome || 'Portal')
  const reqTxt = d.requisicaoId ? ` (Requisição #${d.requisicaoId})` : ''

  const r = await registrarOcorrencia(sb, {
    tecnico_nome: alvo.tecnicoNome || alvo.nome,
    categoria: 'req',
    subcategoria: sub.slug,
    observacao: d.observacao.trim(),
    id_ordem: d.requisicaoId ? `REQ-${d.requisicaoId}` : null,
    anexos: d.anexos || [],
    criado_por: autorNome,
    detalhes: { usuario_id: alvo.id, requisicao_id: d.requisicaoId ?? null },
    notificar: false,
  })
  if (!r.ok || !r.id) return { ok: false as const, erro: r.erro || 'Não gravou.' }

  // avisos: técnico pelo caminho de sempre (app + portal + admins); os demais, a própria pessoa e os admins.
  // O da própria pessoa vai como 'sistema' (obrigatório, não dá para silenciar); o dos admins como 'requisicao'.
  if (alvo.tecnicoNome) {
    await notificarOcorrencia(sb, { tecnico_nome: alvo.tecnicoNome, label: sub.label, pontos: sub.pontos, observacao: d.observacao.trim(), id_ordem: d.requisicaoId ? `REQ-${d.requisicaoId}` : null })
  } else {
    try {
      const { data: admins } = await sb.from('portal_permissoes').select('user_id').eq('is_admin', true)
      const ids = [...new Set([alvo.id, ...((admins || []) as Rec[]).map((a) => String(a.user_id))])].filter((id) => id !== autor.userId || id === alvo.id)
      await sb.from('portal_notificacoes').insert(ids.map((user_id) => user_id === alvo.id
        ? { user_id, tipo: 'sistema', titulo: `Você recebeu uma ocorrência: ${sub.label} (−${sub.pontos} pts)`, descricao: `${d.observacao.trim().slice(0, 140)}${reqTxt}`, link: d.requisicaoId ? `/requisicoes?req=${d.requisicaoId}` : '/requisicoes' }
        : { user_id, tipo: 'requisicao', titulo: `Ocorrência: ${sub.label} — ${alvo.nome}`, descricao: `−${sub.pontos} pts · ${d.observacao.trim().slice(0, 140)}${reqTxt}`, link: '/administrativo/ocorrencias' }))
    } catch { /* aviso é best-effort */ }
  }

  const rhRes = await enviarParaRH(alvo, { id: r.id, data: hojeSP(), label: sub.label, pontos: sub.pontos, observacao: d.observacao.trim(), requisicaoId: d.requisicaoId ?? null, autorNome })
  await sb.from('tecnico_ocorrencias').update({ detalhes: { usuario_id: alvo.id, requisicao_id: d.requisicaoId ?? null, rh: rhRes } }).eq('id', r.id)
  return { ok: true as const, id: r.id, pontos: sub.pontos, pessoa: alvo.nome, rh: rhRes }
}

type ResultadoRH = { status: 'enviada'; id: string; funcionario: string } | { status: 'sem_ficha' } | { status: 'erro'; erro: string } | { status: 'sem_rh' }

/** Grava em rh_ocorrencias (sistema do RH), na ficha ligada à pessoa. Nunca derruba a ocorrência do portal. */
async function enviarParaRH(p: PessoaPortal, o: { id: number; data: string; label: string; pontos: number; observacao: string; requisicaoId: number | null; autorNome: string }): Promise<ResultadoRH> {
  const c = rh()
  if (!c) return { status: 'sem_rh' }
  try {
    let { data: f } = await c.from('rh_funcionarios').select('id, nome, empresa, empresa_id, status').eq('portal_user_id', p.id).limit(1)
    if (!f?.length) {
      const todos = await c.from('rh_funcionarios').select('id, nome, empresa, empresa_id, status').neq('status', 'demitido').limit(2000)
      f = ((todos.data || []) as Rec[]).filter((x) => norm(x.nome) === norm(p.nome)) as typeof f
      if (f?.length !== 1) return { status: 'sem_ficha' }
    }
    const fun = (f as Rec[])[0]
    const { data, error } = await c.from('rh_ocorrencias').insert({
      funcionario_id: fun.id,
      empresa: fun.empresa ?? null,
      empresa_id: fun.empresa_id ?? null,
      tipo: 'outro', // o RH só aceita advertencia_verbal|advertencia_escrita|suspensao|elogio|outro; virar advertência é decisão do RH
      descricao: `[Portal #${o.id}] ${o.label}: ${o.observacao}\n−${o.pontos} pontos na liga${o.requisicaoId ? ` · Requisição #${o.requisicaoId}` : ''} · aberta por ${o.autorNome}`,
      data_ocorrencia: o.data,
      dias_suspensao: 0,
      gera_desconto: false,
      desconto_valor: 0,
    }).select('id').single()
    if (error) return { status: 'erro', erro: error.message }
    return { status: 'enviada', id: String((data as Rec).id), funcionario: String(fun.nome) }
  } catch (e) {
    return { status: 'erro', erro: (e as Error).message }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Visão da Administração: todas as ocorrências (técnicos e demais), por mês e ano, e a liga de cada um.

export interface LigaPessoa { nivel: number; seFecharAssim: number; saldo: number; saldoAgora: number; faltaProximo: number; regra: 'os' | 'mes_limpo' }
export interface LinhaPessoa extends PessoaPortal { liga: LigaPessoa | null }
export interface LinhaOcorrencia {
  id: number; data: string; pessoaId: string | null; pessoa: string; categoria: string; categoriaLabel: string
  rotulo: string; cor: string; pontos: number; vale: boolean; descricao: string; criadoPor: string | null
  requisicaoId: number | null; idOrdem: string | null; rh: ResultadoRH | null
}

export async function ocorrenciasDaEmpresa() {
  const hoje = hojeSP(), mesAtual = hoje.slice(0, 7)
  const [pessoas, { padronizar }, todas, carreira] = await Promise.all([
    pessoasDoPortal(),
    padronizadorOcorrencias(),
    sb.from('tecnico_ocorrencias').select(COLS_OCORRENCIA).order('data', { ascending: false }).limit(5000),
    carreiraEComissoes().catch(() => null),
  ])
  if (todas.error) throw new Error(todas.error.message)

  // quem é quem: pelo usuario_id gravado; senão pelo nome de técnico ou pelo nome do usuário
  const porId = new Map(pessoas.map((p) => [p.id, p]))
  const nomesTec = pessoas.filter((p) => p.tecnicoNome).map((p) => p.tecnicoNome as string)
  const nomes = pessoas.map((p) => p.nome)
  const achar = (nome: string): PessoaPortal | null => {
    const t = casarNome(nome, nomesTec)
    if (t) return pessoas.find((p) => p.tecnicoNome === t) || null
    const n = casarNome(nome, nomes)
    return n ? pessoas.find((p) => p.nome === n) || null : null
  }

  const ocorrencias: LinhaOcorrencia[] = ((todas.data || []) as Rec[]).map((raw) => {
    const o = paraOcorrencia(raw, padronizar)
    const det = o.detalhes as Rec
    const p = (det.usuario_id ? porId.get(String(det.usuario_id)) : undefined) || achar(o.tecnico)
    const cat = CATALOGO_OCORRENCIAS[String(raw.categoria) as keyof typeof CATALOGO_OCORRENCIAS]
    return {
      id: o.id, data: o.data, pessoaId: p?.id || null, pessoa: p?.nome || o.tecnico,
      categoria: String(raw.categoria || 'legado'), categoriaLabel: cat?.label || 'Antigas',
      rotulo: o.rotulo, cor: o.cor, pontos: o.pontos, vale: o.vale, descricao: o.descricao, criadoPor: o.criadoPor,
      requisicaoId: det.requisicao_id ? Number(det.requisicao_id) : null, idOrdem: o.idOrdem,
      rh: (det.rh as ResultadoRH) || null,
    }
  })

  // liga
  const ligaTec = new Map((carreira?.carreira || []).map((c) => [c.tecnico, c]))
  const tecs = [...ligaTec.keys()]
  const linhas: LinhaPessoa[] = pessoas.map((p) => {
    if (p.tecnicoNome) {
      const k = ligaTec.has(p.tecnicoNome) ? p.tecnicoNome : casarNome(p.tecnicoNome, tecs)
      const c = k ? ligaTec.get(k) : null
      return { ...p, liga: c ? { nivel: c.nivel, seFecharAssim: c.seFecharAssim, saldo: c.saldo, saldoAgora: c.saldoAgora, faltaProximo: c.faltaProximo, regra: 'os' } : null }
    }
    const porMes: Record<string, MesEntrada> = {}
    for (const o of ocorrencias) {
      if (o.pessoaId !== p.id || o.data.slice(0, 7) < INICIO_LIGA_EMPRESA) continue
      const x = (porMes[o.data.slice(0, 7)] ||= { pontos: 0, qtd: 0 })
      x.pontos += pesoOcorrencia({ pontos: o.pontos, vale: o.vale, subcategoria: null })
      if (o.vale) x.qtd++
    }
    for (let m = INICIO_LIGA_EMPRESA; m <= mesAtual; m = proximoMes(m)) {
      const x = (porMes[m] ||= { pontos: 0, qtd: 0 })
      if (x.qtd === 0) x.bonus = PONTOS_MES_LIMPO
    }
    const c = carreiraDe(p.nome, INICIO_LIGA_EMPRESA, mesAtual, porMes)
    return { ...p, liga: { nivel: c.nivel, seFecharAssim: c.seFecharAssim, saldo: c.saldo, saldoAgora: c.saldoAgora, faltaProximo: c.faltaProximo, regra: 'mes_limpo' } }
  })

  return { mesAtual, inicioLiga: INICIO_LIGA_EMPRESA, pessoas: linhas, ocorrencias }
}
