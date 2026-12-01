'use client'
// O endereço "de dentro" (a pasta real) — use NO LUGAR de usePathname() quando for comparar com rotas do código.
// O navegador mostra /pecas/ppv ou /central/agenda, mas as regras do portal (aba ativa, permissão por tela,
// contagem de uso) foram escritas com /ppv e /agenda. Endereços novos: lib/rotas/setores-url.ts e
// lib/trabalho/rotas-central.ts (01/12/2026).
import { usePathname } from 'next/navigation'
import { rotaInternaSetores, rotaNovaSetores } from './setores-url'
import { rotaInterna as rotaInternaCentral, rotaNova as rotaNovaCentral } from '@/lib/trabalho/rotas-central'

/** Endereço do navegador → pasta real (setores e Central). */
export function rotaInterna(pathname: string): string {
  return rotaInternaCentral(rotaInternaSetores(pathname))
}

/** Pasta real (com ?query) → endereço novo, para os links não passarem pelo redirect. */
export function rotaNova(href: string): string {
  const central = rotaNovaCentral(href.split(/[?#]/)[0])
  if (central !== href.split(/[?#]/)[0]) return central + href.slice(href.split(/[?#]/)[0].length)
  return rotaNovaSetores(href)
}

export function useRotaInterna(): string {
  return rotaInterna(usePathname() ?? '')
}
