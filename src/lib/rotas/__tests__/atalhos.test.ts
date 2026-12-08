import { describe, it, expect } from 'vitest'
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ATALHOS, redirectsAtalhos } from '../atalhos'
import { MAPA_SETORES } from '../setores-url'

const RAIZ = process.cwd()

/** 1º nível de endereço de cada pasta do app (pastas "(grupo)" não contam no endereço). */
function enderecosDoApp(dir = join(RAIZ, 'src/app')): Set<string> {
  const out = new Set<string>()
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (!statSync(p).isDirectory()) continue
    if (nome.startsWith('(') && nome.endsWith(')')) enderecosDoApp(p).forEach((e) => out.add(e))
    else out.add('/' + nome.toLowerCase())
  }
  return out
}

const primeiro = (p: string) => '/' + p.split('/')[1].toLowerCase()

describe('atalhos de endereço', () => {
  it('formato: um nível, minúsculas, sem repetir', () => {
    const vistos = new Set<string>()
    for (const [a] of ATALHOS) {
      expect(a, a).toMatch(/^\/[a-z0-9-]+$/)
      expect(vistos.has(a), `repetido: ${a}`).toBe(false)
      vistos.add(a)
    }
  })

  it('não colide com página, arquivo do public ou endereço de setor', () => {
    const ocupados = enderecosDoApp()
    for (const nome of readdirSync(join(RAIZ, 'public'))) ocupados.add('/' + nome.toLowerCase().replace(/\.[^.]+$/, ''))
    for (const [novo, antigo] of MAPA_SETORES) { ocupados.add(primeiro(novo)); ocupados.add(primeiro(antigo)) }
    for (const [a] of ATALHOS) expect(ocupados.has(a), `${a} já é um endereço do portal`).toBe(false)
  })

  it('destino começa num endereço que existe', () => {
    const existentes = enderecosDoApp()
    for (const [novo] of MAPA_SETORES) existentes.add(primeiro(novo))
    existentes.add('/central')
    for (const [, d] of ATALHOS) expect(existentes.has(primeiro(d)), d).toBe(true)
  })

  it('vira redirect temporário', () => {
    expect(redirectsAtalhos()[0]).toEqual({ source: '/notas', destination: '/financeiro/notas', permanent: false })
  })
})
