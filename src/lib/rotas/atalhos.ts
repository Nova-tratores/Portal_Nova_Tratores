// ATALHOS de endereço (08/12/2026): endereço curto → tela de verdade. Ex.: /notas → /financeiro/notas.
// Viram redirects no next.config (a query vai junto: /notas?q=8618 → /financeiro/notas?q=8618;
// maiúscula/minúscula não importa). O atalho NÃO dá acesso a nada: a tela de destino pede login e
// confere a permissão como sempre — quem não está logado cai no login.
// Para incluir um atalho: uma linha aqui. O teste __tests__/atalhos.test.ts quebra se o atalho
// colidir com uma página que já existe (pasta do app, arquivo do public ou endereço de setor).
// SEM dependências (o next.config importa este arquivo).

/** [atalho, destino] — atalho de um nível só, em minúsculas, sem barra no fim. */
export const ATALHOS: [string, string][] = [
  ['/notas', '/financeiro/notas'],
  ['/dre', '/financeiro/dre'],
  ['/caixa', '/financeiro/caixa'],
  ['/os', '/pos-vendas/os'],
  ['/req', '/dia-a-dia/requisicoes'],
]

/** Redirects do next.config. */
export function redirectsAtalhos() {
  return ATALHOS.map(([atalho, destino]) => ({ source: atalho, destination: destino, permanent: false }))
}
