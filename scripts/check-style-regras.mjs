// Regras da trava de estilo (docs/DESIGN.md §9). PURO: sem git, sem disco — testado em
// src/lib/estilo/__tests__/check-style.test.ts. O script scripts/check-style.mjs lê o diff
// e chama estas funções só com as linhas ADICIONADAS (o código antigo não é cobrado).
//
// O que trava:
//   fonte-px  → tamanho de fonte em número/px (fontSize: 13, fontSize: '13px', font-size: 13px).
//               Use var(--fs-*). Só o que está em rem cresce com o A−/A/A+.
//   cor-solta → cor hexadecimal escrita direto (#dc2626). Use var(--c-*).
//               Aceito: hex como reserva dentro de var(--x, #hex).
// Escape: "estilo-ok" num comentário na mesma linha (ou na linha de cima), com o motivo.

/** Arquivos que a trava olha. */
const EXT = /\.(tsx|ts|jsx|js|mjs|css)$/

/** Onde px/hex são do próprio formato: tokens, temas, e-mail, PDF, impressão, rotas de servidor. */
const FORA = [
  /^src\/app\/tokens\.css$/,
  /^src\/app\/globals\.css$/, // remapeamento do modo escuro é feito por hex; migra por lote
  /^src\/lib\/tema\//,
  /(^|\/)__tests__\//,
  /\.(test|spec)\.[jt]sx?$/,
  /^src\/app\/api\//, // HTML de impressão/e-mail montado no servidor
  /(^|\/)(email|e-mail)[^/]*\//i,
  /pdf|print|impress|danfe|etiqueta/i, // papel: tamanho fixo é o certo
  /^public\//,
  /^scripts\//,
]

/** @param {string} caminho caminho relativo à raiz, com "/" */
export function arquivoEntra(caminho) {
  const c = caminho.replace(/\\/g, '/')
  if (!c.startsWith('src/')) return false
  if (!EXT.test(c)) return false
  return !FORA.some((re) => re.test(c))
}

const RE_FONTSIZE_JS = /\bfontSize\s*[:=]\s*\{?\s*(['"`]?)(\d+(?:\.\d+)?)(px)?\1\s*(?=[,}\s)\]]|$)/
const RE_FONTSIZE_CSS = /font-size\s*:\s*\d+(?:\.\d+)?px/i
const RE_HEX = /#[0-9a-fA-F]{3,8}\b/g

/** hex que está como reserva dentro de var(--x, #hex) não conta */
function hexSoltos(linha) {
  const semReserva = linha.replace(/var\(\s*--[\w-]+\s*,\s*#[0-9a-fA-F]{3,8}\s*\)/g, '')
  // âncoras de link (#secao) e ids de cor em comentário não interessam: só conta hex de 3, 4, 6 ou 8
  return (semReserva.match(RE_HEX) || []).filter((h) => [4, 5, 7, 9].includes(h.length))
}

/**
 * Confere uma linha adicionada.
 * @param {string} linha
 * @param {string} [anterior] linha logo acima (para o escape "estilo-ok")
 * @returns {{regra: 'fonte-px'|'cor-solta', trecho: string}[]}
 */
export function conferirLinha(linha, anterior = '') {
  if (/estilo-ok/.test(linha) || /estilo-ok/.test(anterior)) return []
  const t = linha.trim()
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return []
  /** @type {{regra: 'fonte-px'|'cor-solta', trecho: string}[]} */
  const achados = []
  const js = linha.match(RE_FONTSIZE_JS)
  if (js) achados.push({ regra: 'fonte-px', trecho: js[0].trim() })
  const css = linha.match(RE_FONTSIZE_CSS)
  if (css) achados.push({ regra: 'fonte-px', trecho: css[0] })
  for (const h of hexSoltos(linha)) achados.push({ regra: 'cor-solta', trecho: h })
  return achados
}

/**
 * Lê a saída de `git diff -U0` e devolve as linhas adicionadas por arquivo.
 * @param {string} diff
 * @returns {{arquivo: string, linha: number, texto: string, anterior: string}[]}
 */
export function linhasAdicionadas(diff) {
  const out = []
  let arquivo = null, n = 0, anterior = ''
  for (const l of diff.split(/\r?\n/)) {
    if (l.startsWith('+++ ')) { arquivo = l.slice(4).replace(/^b\//, ''); if (arquivo === '/dev/null') arquivo = null; continue }
    if (l.startsWith('--- ')) continue
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/)
    if (h) { n = Number(h[1]); anterior = ''; continue }
    if (!arquivo) continue
    if (l.startsWith('+')) { out.push({ arquivo, linha: n, texto: l.slice(1), anterior }); anterior = l.slice(1); n++ }
  }
  return out
}

/**
 * Tudo junto: diff → achados (só arquivos que entram).
 * @param {string} diff
 */
export function conferirDiff(diff) {
  const achados = []
  for (const a of linhasAdicionadas(diff)) {
    if (!arquivoEntra(a.arquivo)) continue
    for (const x of conferirLinha(a.texto, a.anterior)) achados.push({ arquivo: a.arquivo, linha: a.linha, ...x })
  }
  return achados
}
