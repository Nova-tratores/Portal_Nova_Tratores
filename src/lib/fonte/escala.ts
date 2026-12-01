// Tamanho da fonte escolhido pelo usuário (A− / A / A+). Regras puras: sem DOM, sem banco.
// O nível vira o atributo data-font-scale do <html>; o CSS (src/app/tokens.css) muda o
// font-size raiz em %, então tudo que está em rem cresce junto. Guia: docs/DESIGN.md.

export type NivelFonte = 1 | 2 | 3 | 4 | 5

export const NIVEL_PADRAO: NivelFonte = 2
export const NIVEL_MIN: NivelFonte = 1
export const NIVEL_MAX: NivelFonte = 5

/** Chave do localStorage (lida também pelo script do <head>, antes do React). */
export const CHAVE_LOCAL = 'nt.fontScale'

export const NIVEIS: { nivel: NivelFonte; rotulo: string; fator: number; basePx: number }[] = [
  { nivel: 1, rotulo: 'Pequena', fator: 0.875, basePx: 14 },
  { nivel: 2, rotulo: 'Padrão', fator: 1, basePx: 16 },
  { nivel: 3, rotulo: 'Grande', fator: 1.125, basePx: 18 },
  { nivel: 4, rotulo: 'Maior', fator: 1.25, basePx: 20 },
  { nivel: 5, rotulo: 'Máxima', fator: 1.375, basePx: 22 },
]

/** Aceita número ou texto ("3"); qualquer coisa fora de 1–5 vira o padrão. */
export function normalizarNivel(v: unknown): NivelFonte {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d+\s*$/.test(v) ? Number(v) : NaN
  return Number.isInteger(n) && n >= NIVEL_MIN && n <= NIVEL_MAX ? (n as NivelFonte) : NIVEL_PADRAO
}

export const fatorDoNivel = (n: NivelFonte) => NIVEIS[n - 1].fator
export const rotuloDoNivel = (n: NivelFonte) => NIVEIS[n - 1].rotulo

export const aumentar = (n: NivelFonte): NivelFonte => (n < NIVEL_MAX ? ((n + 1) as NivelFonte) : n)
export const diminuir = (n: NivelFonte): NivelFonte => (n > NIVEL_MIN ? ((n - 1) as NivelFonte) : n)

/** Tamanho em px para libs que só aceitam número (Recharts, Chart.js, canvas). */
export const pxEscalado = (base: number, fator: number) => Math.round(base * fator)

/**
 * Atalho de teclado → ação. Alt+Shift+(+|−|0). Usa `code` (posição da tecla), porque com
 * Shift o `key` muda conforme o teclado (ABNT2: Shift+= vira "+"). Ctrl+/− fica com o navegador.
 */
export function acaoDoAtalho(e: { altKey: boolean; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; code: string }):
  'aumentar' | 'diminuir' | 'padrao' | null {
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return null
  if (e.code === 'Equal' || e.code === 'NumpadAdd') return 'aumentar'
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') return 'diminuir'
  if (e.code === 'Digit0' || e.code === 'Numpad0') return 'padrao'
  return null
}
