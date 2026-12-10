// ENDEREÇOS POR SETOR (José, 01/12/2026: "setor na frente de tudo"). Mesmo esquema da Central de Trabalho
// (lib/trabalho/rotas-central.ts): as telas CONTINUAM nas pastas antigas; o next.config faz
//   · rewrites:  /pecas/ppv  → serve a pasta /ppv (o navegador mostra o endereço novo)
//   · redirects: /ppv        → /pecas/ppv (avisos do sino, WhatsApp, e-mails e favoritos seguem valendo)
// Quem compara o endereço no código usa useRotaInterna() (devolve o antigo), então as regras de aba ativa
// e de permissão não mudaram. Links novos: rotaNova(href).
// SEM dependências (o next.config importa este arquivo).
//
// NÃO entram (de propósito): /central (já organizado em 27/11), Painéis e Visão da empresa (o José vai montar
// a Diretoria), /financeiro (já é o setor), /pops (outra sessão mexendo em 01/12 — entra depois).

/** [endereço novo, pasta antiga, só rewrite?] — do MAIS ESPECÍFICO para o mais geral (a ordem importa). */
export const MAPA_SETORES: [string, string, boolean?][] = [
  // ── Comercial (máquina no pátio é do Comercial; a tela mora no Visual Estoque)
  ['/comercial/patio', '/visual-estoque/patio'],
  ['/comercial/showroom', '/visual-estoque/showroom'],
  ['/comercial/propostas', '/propostas'],
  ['/comercial/feedbacks', '/feedbacks'],
  ['/comercial/inteligencia', '/inteligencia-vendas'],
  ['/comercial/supervisor', '/supervisor-vendas'],
  ['/comercial/crm-vendas', '/crm-vendas'],
  ['/comercial/gestao-vendas', '/gestao-vendas'],
  ['/comercial/vendas-modelo', '/vendas-modelo'],
  ['/comercial/marketing', '/marketing'],
  ['/comercial/lead', '/lead'],
  ['/comercial/anuncios', '/anuncios'],
  ['/comercial/agro', '/dashboard-agro'],
  // ── Pós-Vendas
  ['/pos-vendas/os', '/pos'],
  ['/pos-vendas/lousa', '/lousa'],
  ['/pos-vendas/orcamentos', '/orcamentos'],
  ['/pos-vendas/garantias', '/garantias'],
  ['/pos-vendas/revisoes', '/revisoes'],
  ['/pos-vendas/gestao', '/mecanicos'],
  ['/pos-vendas/sat', '/sat'],
  ['/pos-vendas/mapa', '/mapa-geral'],
  ['/pos-vendas/fotos', '/fotos-tecnicos'],
  ['/pos-vendas/meu-painel', '/meu-painel'],
  // ── Peças (Orçamentos é compartilhado: /pecas/orcamentos mostra a faixa de Peças; o endereço "oficial" é o do Pós-Vendas)
  ['/pecas/orcamentos', '/orcamentos', true],
  ['/pecas/ppv', '/ppv'],
  ['/pecas/estoque', '/estoque'],
  ['/pecas/visual-estoque', '/visual-estoque'],
  ['/pecas/remessas', '/remessas'],
  ['/pecas/ajustes', '/ajustes'],
  ['/pecas/sem-estoque', '/opa/pecas'],
  // ── Financeiro (o resto já mora em /financeiro)
  ['/financeiro/dre', '/dre-financeiro'],
  // ── Administrativo
  ['/administrativo/frota', '/frota'],
  ['/administrativo/pendencias', '/pendencias'],
  ['/administrativo/patrimonio', '/opa/patrimonio'],
  ['/administrativo/curriculos', '/admin/curriculos'],
  ['/administrativo/ocorrencias', '/ocorrencias-empresa'],
  ['/administrativo/ponto', '/ponto'],
  // ── Dia a dia (Central, Agenda, Sala e Reuniões já estão em /central)
  ['/dia-a-dia/requisicoes', '/requisicoes'],
  ['/dia-a-dia/avisos', '/avisos'],
  ['/dia-a-dia/clientes', '/clientes'],
  ['/dia-a-dia/opa', '/opa'],
  // ── Ajuda e sistema
  ['/ajuda/conhecimento', '/conhecimento'],
  ['/ajuda/treinamento', '/treinamento'],
  ['/ajuda/atividades', '/atividades'],
  // Robôs e Tratorilson são abas do Configurações admin (Fase 4) — antes do '/admin' (o específico primeiro)
  ['/ajuda/configuracoes/robos', '/agendamentos'],
  ['/ajuda/configuracoes/tratorilson', '/tratorilson'],
  ['/ajuda/configuracoes', '/admin'],
]

const casa = (p: string, base: string) => p === base || p.startsWith(base + '/')

/** Rewrites do next.config: endereço novo → pasta antiga. */
export function rewritesSetores() {
  return MAPA_SETORES.flatMap(([novo, antigo]) => [
    { source: novo, destination: antigo },
    { source: `${novo}/:resto*`, destination: `${antigo}/:resto*` },
  ])
}

/** Redirects do next.config: pasta antiga → endereço novo (a query vai junto). */
export function redirectsSetores() {
  return MAPA_SETORES.filter(([, , soRewrite]) => !soRewrite).flatMap(([novo, antigo]) => [
    { source: antigo, destination: novo, permanent: false },
    { source: `${antigo}/:resto*`, destination: `${novo}/:resto*`, permanent: false },
  ])
}

/** Endereço do navegador → a pasta real (o que o código compara). Endereço sem setor volta igual. */
export function rotaInternaSetores(pathname: string): string {
  for (const [novo, antigo] of MAPA_SETORES) {
    if (casa(pathname, novo)) return antigo + pathname.slice(novo.length)
  }
  return pathname
}

/** Pasta antiga (com ?query) → endereço novo, para gerar links sem passar pelo redirect. */
export function rotaNovaSetores(href: string): string {
  if (!href.startsWith('/')) return href
  const i = href.search(/[?#]/)
  const caminho = i < 0 ? href : href.slice(0, i)
  const resto = i < 0 ? '' : href.slice(i)
  for (const [novo, antigo, soRewrite] of MAPA_SETORES) {
    if (!soRewrite && casa(caminho, antigo)) return novo + caminho.slice(antigo.length) + resto
  }
  return href
}
