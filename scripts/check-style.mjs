// Trava de estilo: confere só as linhas ADICIONADAS (docs/DESIGN.md §9).
//
//   npm run lint:estilo                 → o que mudou e ainda não foi commitado (inclui arquivos novos)
//   node scripts/check-style.mjs --base=origin/main   → o que o branch mudou desde a main (CI)
//
// Falha (saída 1) se achar tamanho de fonte em px; cor hexadecimal solta só avisa (--estrito trava).
// Escape consciente: comentário "estilo-ok: <motivo>" na linha ou na linha de cima.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { conferirDiff, arquivoEntra } from './check-style-regras.mjs'

const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3)
const base = arg('base')
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })

let diff
if (base) {
  diff = git('diff', '-U0', '--no-color', '--diff-filter=AM', `${base}...HEAD`)
} else {
  diff = git('diff', '-U0', '--no-color', '--diff-filter=AM', 'HEAD')
  // arquivos novos ainda fora do git: todas as linhas contam como adicionadas
  for (const arq of git('ls-files', '--others', '--exclude-standard').split(/\r?\n/).filter(Boolean)) {
    if (!arquivoEntra(arq)) continue
    const linhas = fs.readFileSync(arq, 'utf8').split(/\r?\n/)
    diff += `\n+++ b/${arq}\n@@ -0,0 +1,${linhas.length} @@\n` + linhas.map((l) => '+' + l).join('\n')
  }
}

const estrito = process.argv.includes('--estrito')
const achados = conferirDiff(diff)
// fonte em px TRAVA; cor solta só AVISA (a migração das cores ainda está em andamento:
// travar faria toda linha mexida por outro motivo virar migração de cor). --estrito trava as duas.
const trava = (a) => a.regra === 'fonte-px' || estrito
const DICA = {
  'fonte-px': 'use var(--fs-xs|sm|md|lg|xl|2xl|kpi)',
  'cor-solta': 'use var(--c-*) (tabela em docs/DESIGN.md)',
}
const erros = achados.filter(trava), avisos = achados.filter((a) => !trava(a))
for (const a of [...erros, ...avisos]) {
  const nivel = trava(a) ? 'ERRO ' : 'aviso'
  console.log(`${nivel} ${a.arquivo}:${a.linha}  ${a.regra}  ${a.trecho}  → ${DICA[a.regra]}`)
  if (process.env.GITHUB_ACTIONS) console.log(`::${trava(a) ? 'error' : 'warning'} file=${a.arquivo},line=${a.linha}::${a.regra}: ${a.trecho} — ${DICA[a.regra]}`)
}
console.log(`
estilo: ${erros.length} erro(s), ${avisos.length} aviso(s) de cor.` +
  (erros.length ? ' Escape consciente: comentário "estilo-ok: <motivo>" na linha.' : ' ok'))
process.exit(erros.length ? 1 : 0)
