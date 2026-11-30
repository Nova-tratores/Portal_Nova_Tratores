// Inspetor do Portal — junta o material de UMA etapa para a IA ler: o código das telas (do disco do servidor:
// o Railway/nixpacks copia o repositório inteiro), os números do banco (o que está parado em cada fase), o uso
// (telas abertas e idas-e-voltas entre telas), OPAs e tickets recentes e as máquinas com problema.
// SÓ LÊ. Cada consulta é limitada e embrulhada em try: se uma tabela mudar, a rodada segue sem aquele pedaço.
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { resumirFases, textoFases, type Frente } from './frentes'

const RAIZ = () => process.cwd()
const EXT = /\.(tsx?|jsx?|css)$/i
const PULAR = /(__tests__|\.test\.|\.spec\.|\.d\.ts$)/i
const MAX_ARQ = 20_000 // por arquivo (cabeça do arquivo; o resto é cortado e avisado)
const ORCAMENTO_CODIGO = 450_000 // por rodada (~120 mil tokens). José, 30/11/2026: leituras maiores, o portal inteiro em ~25 dias
const DIA = 86_400_000

async function existe(p: string) { try { await fs.access(p); return true } catch { return false } }

async function listar(dir: string, out: string[] = []): Promise<string[]> {
  let itens: import('node:fs').Dirent[] = []
  try { itens = await fs.readdir(dir, { withFileTypes: true }) } catch { return out }
  for (const it of itens) {
    const p = path.join(dir, it.name)
    if (it.isDirectory()) { if (it.name !== 'node_modules') await listar(p, out) }
    else if (EXT.test(it.name) && !PULAR.test(p)) out.push(p)
  }
  return out
}

/** Pastas de tela do portal (para a etapa "Outros módulos"). */
export async function pastasDoPortal(): Promise<string[]> {
  const nomes: string[] = []
  for (const base of ['src/app/(portal)', 'src/app/(portal)/(servicos)']) {
    try { for (const it of await fs.readdir(path.join(RAIZ(), base), { withFileTypes: true })) if (it.isDirectory()) nomes.push(it.name) } catch { /* sem código */ }
  }
  return nomes
}

/** Peso para a ordem: telas primeiro, depois componentes, rotas de API e por último lib. */
function peso(rel: string) {
  if (/page\.tsx$/.test(rel)) return 0
  if (rel.startsWith('src/components')) return 1
  if (rel.startsWith('src/app/(portal)') || rel.startsWith('src/app/')) return rel.includes('/api/') ? 2 : 1
  return 3
}

export interface Codigo { texto: string; arquivos: string[]; totalArquivos: number; parte: number; partes: number; temCodigo: boolean }

/** Um pedaço de código que cabe numa rodada: as telas (sempre) + uma parte do resto, com a impressão digital. */
export interface Pedaco { indice: number; arquivos: string[]; assinatura: string }
export interface Plano { temCodigo: boolean; totalArquivos: number; pedacos: Pedaco[]; ler: (p: Pedaco) => Promise<Codigo> }

/**
 * Planeja o código da etapa. As telas (page.tsx) entram em todo pedaço; o resto é dividido em partes que cabem
 * no orçamento. Cada pedaço tem uma assinatura (sha1 dos nomes + conteúdos): se ela não mudou desde a última
 * leitura, não há o que reler (José, 30/11/2026: "até eu não mudar nada não precisa ficar rodando").
 */
export async function planejarCodigo(f: Frente): Promise<Plano> {
  const raiz = RAIZ()
  const vazio: Plano = { temCodigo: false, totalArquivos: 0, pedacos: [], ler: async () => ({ texto: '', arquivos: [], totalArquivos: 0, parte: 0, partes: 0, temCodigo: false }) }
  if (!(await existe(path.join(raiz, 'src')))) return vazio
  const alvos = new Set<string>()
  for (const m of f.modulos) {
    for (const base of ['src/app/(portal)', 'src/app/(portal)/(servicos)', 'src/app', 'src/components', 'src/lib', 'src/app/api']) alvos.add(path.join(raiz, base, m))
  }
  for (const e of f.extras || []) alvos.add(path.join(raiz, e))
  const todos = new Set<string>()
  for (const a of alvos) {
    try {
      const st = await fs.stat(a)
      if (st.isDirectory()) for (const p of await listar(a)) todos.add(p)
      else if (EXT.test(a)) todos.add(a)
    } catch { /* pasta não existe nesta etapa */ }
  }
  const rel = [...todos].map((p) => path.relative(raiz, p).split(path.sep).join('/')).sort((a, b) => peso(a) - peso(b) || a.localeCompare(b))
  if (!rel.length) return vazio

  // lê tudo uma vez (alguns MB no máximo): serve para a assinatura e para o texto
  const conteudo = new Map<string, string>()
  for (const r of rel) conteudo.set(r, await fs.readFile(path.join(raiz, r), 'utf8').catch(() => ''))
  const cortado = (r: string) => { const t = conteudo.get(r) || ''; return t.length > MAX_ARQ ? `${t.slice(0, MAX_ARQ)}\n/* … arquivo cortado: ${t.length} caracteres no total */` : t }

  const telas: string[] = []
  let gasto = 0
  for (const r of rel.filter((x) => peso(x) === 0)) {
    if (gasto > ORCAMENTO_CODIGO * 0.45) break
    telas.push(r); gasto += cortado(r).length
  }
  const resto = rel.filter((r) => !telas.includes(r))
  const sobra = Math.max(20_000, ORCAMENTO_CODIGO - gasto)
  const partes: string[][] = [[]]
  let acc = 0
  for (const r of resto) {
    const tam = cortado(r).length
    if (acc + tam > sobra && partes[partes.length - 1].length) { partes.push([]); acc = 0 }
    partes[partes.length - 1].push(r); acc += tam
  }
  const docs = (f.docs || []).join('|')
  const pedacos: Pedaco[] = partes.map((p, indice) => {
    const arquivos = [...telas, ...p]
    const h = createHash('sha1').update(docs)
    for (const r of arquivos) h.update(`\0${r}\0`).update(conteudo.get(r) || '')
    return { indice, arquivos, assinatura: h.digest('hex') }
  })
  return {
    temCodigo: true, totalArquivos: rel.length, pedacos,
    ler: async (p) => ({
      texto: p.arquivos.map((r) => `===== ${r}\n${cortado(r)}`).join('\n\n'), arquivos: p.arquivos,
      totalArquivos: rel.length, parte: p.indice + 1, partes: pedacos.length, temCodigo: true,
    }),
  }
}

export async function lerDoc(rel: string, max = 20_000): Promise<string> {
  const t = await fs.readFile(path.join(RAIZ(), rel), 'utf8').catch(() => '')
  return t.length > max ? `${t.slice(0, max)}\n…(cortado)` : t
}

// ---------------------------------------------------------------- números do banco
async function medir(f: Frente): Promise<string[]> {
  const out: string[] = []
  for (const m of f.medicoes || []) {
    try {
      const cols = [m.fase, m.data].filter(Boolean).join(', ')
      let q = sb.from(m.tabela).select(cols).limit(4000)
      if (m.semExcluir) q = q.is(m.semExcluir, null)
      if (m.data) q = q.order(m.data, { ascending: false, nullsFirst: false })
      const { data, error } = await q
      if (error) { out.push(`${m.rotulo}: não deu para medir (${error.message})`); continue }
      const linhas = ((data || []) as unknown as Record<string, unknown>[]).map((r) => ({ fase: r[m.fase], data: m.data ? r[m.data] : null }))
      out.push(textoFases(m.rotulo, resumirFases(linhas)))
    } catch (e) { out.push(`${m.rotulo}: erro ao medir (${(e as Error).message})`) }
  }
  return out
}

async function uso(f: Frente): Promise<string[]> {
  if (!f.rotas.length) return []
  const desde = new Date(Date.now() - 14 * DIA).toISOString().slice(0, 10)
  const casa = (r: string) => f.rotas.some((p) => r === p || r.startsWith(`${p}/`) || r.startsWith(`${p}?`))
  const out: string[] = []
  try {
    const { data } = await sb.from('portal_uso_paginas').select('rota, user_id, acessos').gte('dia', desde).limit(20000)
    const m = new Map<string, { acessos: number; pessoas: Set<string> }>()
    for (const r of (data || []) as { rota: string; user_id: string; acessos: number }[]) {
      if (!r.rota || !casa(r.rota)) continue
      const x = m.get(r.rota) || { acessos: 0, pessoas: new Set<string>() }
      x.acessos += r.acessos || 0; x.pessoas.add(r.user_id); m.set(r.rota, x)
    }
    const top = [...m.entries()].sort((a, b) => b[1].acessos - a[1].acessos).slice(0, 15)
    if (top.length) out.push('Telas mais abertas (14 dias):\n' + top.map(([r, x]) => `  - ${r}: ${x.acessos} acessos, ${x.pessoas.size} pessoa(s)`).join('\n'))
    else out.push('Uso (14 dias): ninguém abriu as telas desta etapa (ou o monitor de uso está desligado).')
  } catch { /* sem tabela de uso */ }
  try {
    const { data } = await sb.from('portal_uso_transicoes').select('de, para, n, n_volta, n_rapida, soma_gap_s').gte('dia', desde).limit(20000)
    const m = new Map<string, { n: number; volta: number; rapida: number; gap: number }>()
    for (const r of (data || []) as { de: string; para: string; n: number; n_volta: number; n_rapida: number; soma_gap_s: number }[]) {
      if (!casa(r.de || '') && !casa(r.para || '')) continue
      const k = `${r.de} → ${r.para}`
      const x = m.get(k) || { n: 0, volta: 0, rapida: 0, gap: 0 }
      x.n += r.n || 0; x.volta += r.n_volta || 0; x.rapida += r.n_rapida || 0; x.gap += r.soma_gap_s || 0; m.set(k, x)
    }
    const top = [...m.entries()].filter(([, x]) => x.n >= 3).sort((a, b) => (b[1].volta + b[1].rapida) - (a[1].volta + a[1].rapida) || b[1].n - a[1].n).slice(0, 15)
    if (top.length) out.push('Idas e voltas entre telas (14 dias; "voltou" = foi e voltou para a tela anterior, "rápida" = saiu em segundos — sinais de que a pessoa está caçando informação):\n'
      + top.map(([k, x]) => `  - ${k}: ${x.n} vezes, voltou ${x.volta}, rápida ${x.rapida}, média ${Math.round(x.gap / Math.max(1, x.n))} s`).join('\n'))
  } catch { /* sem tabela */ }
  try {
    const sist = new Set(f.modulos)
    const { data } = await sb.from('audit_log').select('sistema, acao').gte('created_at', new Date(Date.now() - 14 * DIA).toISOString()).limit(20000)
    const m = new Map<string, number>()
    for (const r of (data || []) as { sistema: string; acao: string }[]) if (sist.has(r.sistema)) m.set(`${r.sistema}: ${r.acao}`, (m.get(`${r.sistema}: ${r.acao}`) || 0) + 1)
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)
    if (top.length) out.push('Ações registradas (14 dias):\n' + top.map(([k, n]) => `  - ${k}: ${n}`).join('\n'))
  } catch { /* ok */ }
  return out
}

/** O que as pessoas reclamaram (OPAs e tickets que falam de erro/sistema) e as máquinas com problema. Vai em toda rodada. */
async function vozDaEquipe(): Promise<string[]> {
  const out: string[] = []
  const desde = new Date(Date.now() - 30 * DIA).toISOString()
  try {
    const { data } = await sb.from('portal_opas').select('titulo, descricao, status, local, departamento, created_at').gte('created_at', desde).order('created_at', { ascending: false }).limit(25)
    if (data?.length) out.push('OPAs dos últimos 30 dias (alguém da equipe apontou algo fora do lugar):\n'
      + (data as Record<string, unknown>[]).map((o) => `  - [${o.status}] ${String(o.titulo || '').slice(0, 120)}: ${String(o.descricao || '').replace(/\s+/g, ' ').slice(0, 200)}${o.departamento ? ` (${o.departamento})` : ''}`).join('\n'))
  } catch { /* ok */ }
  try {
    const { data } = await sb.from('tickets').select('numero, titulo, descricao, status, categoria').gte('created_at', desde)
      .or('titulo.ilike.%erro%,titulo.ilike.%bug%,titulo.ilike.%portal%,titulo.ilike.%sistema%,titulo.ilike.%funciona%,titulo.ilike.%tela%')
      .order('created_at', { ascending: false }).limit(20)
    if (data?.length) out.push('Tickets recentes que falam do sistema:\n'
      + (data as Record<string, unknown>[]).map((t) => `  - #${t.numero} [${t.status}] ${String(t.titulo || '').slice(0, 120)}: ${String(t.descricao || '').replace(/\s+/g, ' ').slice(0, 160)}`).join('\n'))
  } catch { /* ok */ }
  try {
    const { data } = await sb.from('cron_runs').select('job, status, detalhe, iniciado_em').in('status', ['erro', 'interrompida'])
      .gte('iniciado_em', new Date(Date.now() - 3 * DIA).toISOString()).order('iniciado_em', { ascending: false }).limit(40)
    const m = new Map<string, string>()
    for (const r of (data || []) as { job: string; detalhe: string | null }[]) if (!m.has(r.job)) m.set(r.job, String(r.detalhe || '').replace(/\s+/g, ' ').slice(0, 160))
    if (m.size) out.push('Robôs (agendamentos) que falharam nos últimos 3 dias:\n' + [...m.entries()].slice(0, 12).map(([j, d]) => `  - ${j}: ${d}`).join('\n'))
  } catch { /* ok */ }
  return out
}

export interface Material { codigo: Codigo; numeros: string[]; uso: string[]; equipe: string[]; docs: string }

/** Junta o material de UM pedaço já escolhido (o código vem do plano; o resto é medido agora). */
export async function coletar(f: Frente, plano: Plano, pedaco: Pedaco | null): Promise<Material> {
  const [codigo, numeros, usoTxt, equipe, docs] = await Promise.all([
    pedaco ? plano.ler(pedaco) : plano.ler({ indice: 0, arquivos: [], assinatura: '' }), medir(f), uso(f), vozDaEquipe(),
    Promise.all((f.docs || []).map(async (d) => { const t = await lerDoc(d, 12_000); return t ? `===== ${d}\n${t}` : '' })).then((l) => l.filter(Boolean).join('\n\n')),
  ])
  return { codigo, numeros, uso: usoTxt, equipe, docs }
}
