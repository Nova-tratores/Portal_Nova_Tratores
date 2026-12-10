// Painel de migrations (tela Dev): o banco não guarda quais arquivos de sql/
// foram aplicados, então cada arquivo é lido e o que ele CRIA (tabela, coluna,
// função, view) é procurado no índice do PostgREST (OpenAPI lido com a chave de
// servidor). Regras puras aqui; leitura do disco e do banco em migrations-server.ts.
//
// Limites (de propósito, para não dar falso "aplicada"):
// - só o schema public (storage.*, auth.*, cron.* ficam de fora);
// - gatilho, índice, política, grant e INSERT não aparecem no índice → não contam;
// - função que devolve trigger não aparece no índice → não conta;
// - comentários (-- e /* */) são ignorados: limpeza "opcional comentada" não pesa.

export type TipoObjeto = 'tabela' | 'coluna' | 'funcao' | 'view'

export interface ObjetoEsperado {
  tipo: TipoObjeto
  /** tabela/função/view; para coluna, "tabela.coluna" */
  nome: string
  /** true = o arquivo cria; false = o arquivo apaga (DROP) */
  existe: boolean
}

export interface IndiceBanco {
  /** tabelas e views (nome → colunas) */
  relacoes: Map<string, Set<string>>
  funcoes: Set<string>
}

export type SituacaoArquivo = 'aplicada' | 'faltando' | 'parcial' | 'sem_conferencia' | 'nao_aplicar'

/** Rollback, teste e limpeza opcional: não são para rodar no dia a dia. */
export function ehArquivoNaoAplicar(arquivo: string): boolean {
  return /(^|[-_])(rollback|limpeza)([-_.]|$)|^teste[-_]/i.test(arquivo)
}

export interface ResultadoArquivo {
  arquivo: string
  situacao: SituacaoArquivo
  conferidos: number
  ok: number
  faltam: ObjetoEsperado[]
}

const NOME = String.raw`(?:(?:"[^"]+"|[A-Za-z_][\w$]*)\s*\.\s*)?(?:"[^"]+"|[A-Za-z_][\w$]*)`

/** Separa "schema.nome" e tira aspas. Devolve null se o schema não for public. */
export function nomePublico(bruto: string): string | null {
  const partes = bruto.split('.').map((p) => p.trim().replace(/^"|"$/g, ''))
  if (partes.length === 2) {
    if (partes[0].toLowerCase() !== 'public') return null
    return partes[1]
  }
  return partes[0]
}

/** Nome sem aspas fica em minúsculas no Postgres; com aspas mantém a caixa. */
function normalizar(bruto: string): string | null {
  const ultimo = bruto.split('.').pop()!.trim()
  const n = nomePublico(bruto)
  if (n == null) return null
  return /^".*"$/.test(ultimo) ? n : n.toLowerCase()
}

export function tirarComentarios(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
}

const PALAVRAS_NAO_COLUNA = new Set(['constraint', 'primary', 'unique', 'foreign', 'check', 'exclude'])

/** O que o arquivo cria/apaga, na ordem; a última ação sobre o mesmo objeto vale. */
export function objetosDoSql(sqlBruto: string): ObjetoEsperado[] {
  const sql = tirarComentarios(sqlBruto)
  const mapa = new Map<string, ObjetoEsperado>()
  const pos: { i: number; o: ObjetoEsperado }[] = []
  const anotar = (i: number, o: ObjetoEsperado) => pos.push({ i, o })

  // CREATE TABLE (sem TEMP)
  for (const m of sql.matchAll(new RegExp(String.raw`\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(${NOME})`, 'gi'))) {
    const antes = sql.slice(Math.max(0, m.index! - 20), m.index!).toLowerCase()
    if (/temp(orary)?\s*$/.test(antes)) continue
    const n = normalizar(m[1]); if (n) anotar(m.index!, { tipo: 'tabela', nome: n, existe: true })
  }
  for (const m of sql.matchAll(new RegExp(String.raw`\bdrop\s+table\s+(?:if\s+exists\s+)?(${NOME})`, 'gi'))) {
    const n = normalizar(m[1]); if (n) anotar(m.index!, { tipo: 'tabela', nome: n, existe: false })
  }

  // VIEW (inclui materialized)
  for (const m of sql.matchAll(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+(?:if\s+not\s+exists\s+)?(${NOME})`, 'gi'))) {
    const n = normalizar(m[1]); if (n) anotar(m.index!, { tipo: 'view', nome: n, existe: true })
  }
  for (const m of sql.matchAll(new RegExp(String.raw`\bdrop\s+(?:materialized\s+)?view\s+(?:if\s+exists\s+)?(${NOME})`, 'gi'))) {
    const n = normalizar(m[1]); if (n) anotar(m.index!, { tipo: 'view', nome: n, existe: false })
  }

  // FUNCTION (gatilho não aparece no índice → fica de fora)
  for (const m of sql.matchAll(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?function\s+(${NOME})\s*\(`, 'gi'))) {
    const cabeca = sql.slice(m.index!, m.index! + 2000)
    const ret = /\breturns\s+(setof\s+)?([\w.]+)/i.exec(cabeca)
    if (ret && ret[2].toLowerCase() === 'trigger') continue
    if (ret && ret[2].toLowerCase() === 'event_trigger') continue
    const n = normalizar(m[1]); if (n) anotar(m.index!, { tipo: 'funcao', nome: n, existe: true })
  }

  // ALTER TABLE … ADD/DROP COLUMN (vários no mesmo comando)
  for (const m of sql.matchAll(new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(${NOME})([^;]*)`, 'gi'))) {
    const tabela = normalizar(m[1]); if (!tabela) continue
    const corpo = m[2]
    const base = m.index! + m[0].length - corpo.length
    for (const c of corpo.matchAll(/\badd\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?("[^"]+"|[A-Za-z_][\w$]*)/gi)) {
      const bruto = c[1]
      if (PALAVRAS_NAO_COLUNA.has(bruto.toLowerCase())) continue
      const col = /^".*"$/.test(bruto) ? bruto.slice(1, -1) : bruto.toLowerCase()
      anotar(base + c.index!, { tipo: 'coluna', nome: `${tabela}.${col}`, existe: true })
    }
    for (const c of corpo.matchAll(/\bdrop\s+column\s+(?:if\s+exists\s+)?("[^"]+"|[A-Za-z_][\w$]*)/gi)) {
      const bruto = c[1]
      const col = /^".*"$/.test(bruto) ? bruto.slice(1, -1) : bruto.toLowerCase()
      anotar(base + c.index!, { tipo: 'coluna', nome: `${tabela}.${col}`, existe: false })
    }
  }

  pos.sort((a, b) => a.i - b.i)
  for (const { o } of pos) mapa.set(`${o.tipo}:${o.nome}`, o)
  // coluna de tabela que o próprio arquivo apaga não conta
  for (const [k, o] of mapa) {
    if (o.tipo === 'coluna') {
      const t = mapa.get(`tabela:${o.nome.split('.')[0]}`)
      if (t && !t.existe) mapa.delete(k)
    }
  }
  return Array.from(mapa.values())
}

/** Lê o OpenAPI do PostgREST (GET /rest/v1/ com Accept: application/openapi+json). */
export function indiceDoOpenApi(oa: { paths?: Record<string, unknown>; definitions?: Record<string, { properties?: Record<string, unknown> }> }): IndiceBanco {
  const relacoes = new Map<string, Set<string>>()
  for (const [nome, def] of Object.entries(oa.definitions || {})) {
    relacoes.set(nome, new Set(Object.keys(def?.properties || {})))
  }
  const funcoes = new Set<string>()
  for (const p of Object.keys(oa.paths || {})) {
    if (p.startsWith('/rpc/')) funcoes.add(p.slice(5))
  }
  return { relacoes, funcoes }
}

export function existeNoBanco(o: ObjetoEsperado, idx: IndiceBanco): boolean {
  if (o.tipo === 'funcao') return idx.funcoes.has(o.nome)
  if (o.tipo === 'coluna') {
    const [t, c] = [o.nome.slice(0, o.nome.indexOf('.')), o.nome.slice(o.nome.indexOf('.') + 1)]
    return !!idx.relacoes.get(t)?.has(c)
  }
  return idx.relacoes.has(o.nome)
}

export function conferirArquivo(arquivo: string, sql: string, idx: IndiceBanco): ResultadoArquivo {
  const objs = objetosDoSql(sql)
  if (ehArquivoNaoAplicar(arquivo)) return { arquivo, situacao: 'nao_aplicar', conferidos: objs.length, ok: 0, faltam: [] }
  if (objs.length === 0) return { arquivo, situacao: 'sem_conferencia', conferidos: 0, ok: 0, faltam: [] }
  const faltam = objs.filter((o) => existeNoBanco(o, idx) !== o.existe)
  const ok = objs.length - faltam.length
  const situacao: SituacaoArquivo = faltam.length === 0 ? 'aplicada' : ok === 0 ? 'faltando' : 'parcial'
  return { arquivo, situacao, conferidos: objs.length, ok, faltam }
}

const ORDEM: Record<SituacaoArquivo, number> = { faltando: 0, parcial: 1, aplicada: 2, sem_conferencia: 3, nao_aplicar: 4 }

export function ordenarResultados(rs: ResultadoArquivo[]): ResultadoArquivo[] {
  return [...rs].sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.arquivo.localeCompare(b.arquivo))
}

export function descreverObjeto(o: ObjetoEsperado): string {
  const rot = { tabela: 'tabela', coluna: 'coluna', funcao: 'função', view: 'view' }[o.tipo]
  return o.existe ? `${rot} ${o.nome}` : `${rot} ${o.nome} (deveria ter sido apagada)`
}
