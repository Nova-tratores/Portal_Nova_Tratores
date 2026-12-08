// Contraste WCAG dos tokens de cor (src/app/tokens.css), nos dois temas.
// Uso: node scripts/design-contraste.mjs        → grava docs/design-contraste.md
//      node scripts/design-contraste.mjs --check → só confere (sai com erro se um par dos tokens novos reprovar)
// Os --portal-* antigos entram na tabela só para informação (não reprovam o script).
import fs from 'node:fs'
import path from 'node:path'

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..')
const ler = (f) => fs.readFileSync(path.join(raiz, f), 'utf8')

// Pega as declarações do 1º bloco que começa exatamente com o seletor.
function bloco(css, seletor) {
  const re = new RegExp('(^|\\n)\\s*' + seletor.replace(/[[\]"().*]/g, '\\$&') + '\\s*\\{', 'g')
  const vars = {}
  for (const m of css.matchAll(re)) {
    const ini = m.index + m[0].length
    const corpo = css.slice(ini, css.indexOf('}', ini)).replace(/\/\*[\s\S]*?\*\//g, '')
    for (const d of corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim()
  }
  return vars
}

const tokens = ler('src/app/tokens.css')
const globais = ler('src/app/globals.css')
const claro = { ...bloco(globais, ':root'), ...bloco(tokens, ':root') }
const escuro = { ...claro, ...bloco(globais, '[data-theme="dark"]'), ...bloco(tokens, '[data-theme="dark"]') }

function resolver(tema, v, prof = 0) {
  let val = tema[v]
  if (!val || prof > 5) return null
  const ref = val.match(/^var\((--[\w-]+)(?:,\s*([^)]+))?\)$/)
  if (ref) return resolver(tema, ref[1], prof + 1) ?? ref[2] ?? null
  return val
}

function rgb(cor) {
  cor = cor.trim()
  let m = cor.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (m) {
    let h = m[1]; if (h.length === 3) h = h.split('').map((c) => c + c).join('')
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  }
  m = cor.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i)
  if (m) return [m[1], m[2], m[3]].map(Number)
  return null
}
const lum = ([r, g, b]) => {
  const c = [r, g, b].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const razao = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05) }

// [frente, fundo, mínimo, uso]
const TEXTO = 4.5, UI = 3
const PARES = [
  ['--c-text', '--c-bg', TEXTO, 'Texto na página'],
  ['--c-text', '--c-surface', TEXTO, 'Texto no card'],
  ['--c-text', '--c-surface-2', TEXTO, 'Texto em área interna / zebra'],
  ['--c-text-muted', '--c-bg', TEXTO, 'Texto secundário na página'],
  ['--c-text-muted', '--c-surface', TEXTO, 'Texto secundário no card'],
  ['--c-text-muted', '--c-surface-2', TEXTO, 'Texto secundário em área interna'],
  ['--c-primary-contrast', '--c-primary', TEXTO, 'Legenda do botão primário'],
  ['--c-primary-contrast', '--c-primary-hover', TEXTO, 'Legenda do botão primário (hover)'],
  ['--c-primary', '--c-bg', UI, 'Botão primário visível na página'],
  ['--c-border-strong', '--c-surface', UI, 'Borda de input no card'],
  ['--c-border-strong', '--c-surface-2', UI, 'Borda de input em área interna'],
  ['--c-focus', '--c-surface', UI, 'Anel de foco'],
  ...['success', 'warning', 'danger', 'info'].flatMap((s) => [
    [`--c-${s}`, '--c-surface', TEXTO, `Texto/ícone ${s} no card`],
    [`--c-${s}`, '--c-surface-2', TEXTO, `Texto/ícone ${s} em área interna`],
    [`--c-${s}-fg`, `--c-${s}-bg`, TEXTO, `Badge ${s} (texto sobre fundo suave)`],
  ]),
  ...['diretoria', 'gerente', 'lider'].map((n) => [`--c-nivel-${n}-fg`, `--c-nivel-${n}-bg`, TEXTO, `Selo do nível ${n}`]),
]
const LEGADO = [
  ['--portal-text', '--portal-bg-card', TEXTO, 'Texto'],
  ['--portal-text-secondary', '--portal-bg-card', TEXTO, 'Texto secundário no card'],
  ['--portal-text-secondary', '--portal-bg-secondary', TEXTO, 'Texto secundário em área interna'],
  ['--portal-text-muted', '--portal-bg-card', TEXTO, 'Texto "muted" no card'],
  ['--portal-text-muted', '--portal-bg-secondary', TEXTO, 'Texto "muted" em área interna'],
  ['--portal-text-faint', '--portal-bg-card', TEXTO, 'Texto "faint" no card'],
  ['--portal-text-faint', '--portal-bg-secondary', TEXTO, 'Texto "faint" em área interna'],
  ['--portal-text-secondary', '--portal-bg', TEXTO, 'Texto secundário na página'],
  ...['red', 'blue', 'green', 'teal', 'violet', 'pink', 'amber'].map((c) => [`--portal-${c}-fg`, '--portal-bg-card', TEXTO, `Texto ${c}`]),
]

function avaliar(lista) {
  return lista.map(([f, b, min, uso]) => {
    const out = { f, b, min, uso }
    for (const [nome, tema] of [['claro', claro], ['escuro', escuro]]) {
      const cf = resolver(tema, f), cb = resolver(tema, b)
      const a = cf && rgb(cf), z = cb && rgb(cb)
      out[nome] = a && z ? { cf, cb, r: razao(a, z), ok: razao(a, z) >= min } : { cf, cb, r: null, ok: false }
    }
    return out
  })
}

const novos = avaliar(PARES), velhos = avaliar(LEGADO)
const fmt = (x) => x.r == null ? `? (${x.cf} / ${x.cb})` : `${x.ok ? '✅' : '❌'} ${x.r.toFixed(2)}:1 <sub>${x.cf} / ${x.cb}</sub>`
const tabela = (l) => ['| Uso | Frente / fundo | Mínimo | Claro | Escuro |', '|---|---|---:|---|---|',
  ...l.map((p) => `| ${p.uso} | \`${p.f}\` / \`${p.b}\` | ${p.min}:1 | ${fmt(p.claro)} | ${fmt(p.escuro)} |`)].join('\n')

const reprov = novos.filter((p) => !p.claro.ok || !p.escuro.ok)
const reprovVelhos = velhos.filter((p) => !p.claro.ok || !p.escuro.ok)
const md = `# Contraste dos tokens (gerado)

> Gerado por \`node scripts/design-contraste.mjs\` a partir de \`src/app/tokens.css\` e \`src/app/globals.css\`.
> Não edite à mão. Mínimos WCAG AA: texto 4.5:1 · texto grande, ícone e borda de controle 3:1.

## Tokens novos (\`--c-*\`) — ${reprov.length ? `❌ ${reprov.length} par(es) reprovado(s)` : '✅ todos passam'}

${tabela(novos)}

## Tokens antigos (\`--portal-*\`) — só informação, ${reprovVelhos.length} par(es) reprovado(s)

${tabela(velhos)}
`
if (!process.argv.includes('--check')) fs.writeFileSync(path.join(raiz, 'docs/design-contraste.md'), md)
console.log(`Tokens novos: ${novos.length - reprov.length}/${novos.length} passam · antigos reprovados: ${reprovVelhos.length}`)
for (const p of [...reprov, ...reprovVelhos]) console.log(`  ✗ ${p.uso}: claro ${p.claro.r?.toFixed(2)} · escuro ${p.escuro.r?.toFixed(2)}`)
if (reprov.length) process.exit(1)
