// Estilo POS NewPortal (docs/estilo-pos-newportal.md) no módulo de POPs inteiro — José, 01/12/2026:
// "aplica a fonte do new portal, mas sem ícones e sem fonte cinza, e tela cheia".
// As telas usam estilo inline; esta camada (sob .pops-vn, montada em app/(portal)/pops/layout.tsx) ajusta todas de
// uma vez, como o Opa (components/opa/visualOpa.ts) e a tela de Agendamentos.
// Ícones: somem em tudo, MENOS na execução no celular (/pops/executar), onde o ✓ do passo feito e o círculo de
// "concluído" são a própria informação. Botão que só tinha ícone passa a mostrar o nome (aria-label).

// O React grava o estilo do jeito do navegador: "font-weight: 700" e "color: rgb(107, 114, 128)".
// No HTML do servidor vem "font-weight:700" e "color:#6b7280". Casar as formas.
const ambos = (prop: string, v: string | number) => [`[style*="${prop}:${v}"]`, `[style*="${prop}: ${v}"]`]

const PESADO = [600, 700, 800, 900].flatMap((p) => ambos('font-weight', p))
  .map((s) => `.pops-vn ${s}:not(svg)`).join(',\n')

const CAIXA_ALTA = ambos('text-transform', 'uppercase').map((s) => `.pops-vn ${s}`).join(', ')

// cinzas usados nas telas (hex como está no código + rgb como o navegador escreve)
const CINZAS: [string, string][] = [
  ['#6b7280', 'rgb(107, 114, 128)'], ['#9ca3af', 'rgb(156, 163, 175)'], ['#4b5563', 'rgb(75, 85, 99)'],
  ['#374151', 'rgb(55, 65, 81)'], ['#475569', 'rgb(71, 85, 105)'], ['#64748b', 'rgb(100, 116, 139)'],
  ['#94a3b8', 'rgb(148, 163, 184)'], ['#888', 'rgb(136, 136, 136)'], ['#999', 'rgb(153, 153, 153)'], ['#555', 'rgb(85, 85, 85)'],
]
const SEM_CINZA = CINZAS.flatMap(([hex, rgb]) => [...ambos('color', hex), ...ambos('color', rgb)])
  .map((s) => `.pops-vn ${s}`).join(',\n')

const FAIXA = [3, 4, 5].flatMap((n) => ambos('border-left', `${n}px`)).map((s) => `.pops-vn ${s}`).join(',\n')

export const ESTILO_POPS_VN = `
/* sem faixa colorida do lado do cartão */
${FAIXA} { border-left-width: 1px !important; border-left-color: var(--portal-border, #e2e8f0) !important }

/* texto escuro: as cores "secundária" e "apagada" do tema viram a cor do texto (vale no claro e no escuro) */
.pops-vn { --portal-text-secondary: var(--portal-text); --portal-text-muted: var(--portal-text); color: var(--portal-text, #0f172a) }
${SEM_CINZA} { color: var(--portal-text, #0f172a) !important }
/* o texto de exemplo dentro do campo continua mais claro, senão parece já preenchido */
.pops-vn ::placeholder { color: #94a3b8 !important; opacity: 1 }

/* sem negrito: no máximo 500 */
${PESADO},
.pops-vn b, .pops-vn strong, .pops-vn h1, .pops-vn h2, .pops-vn h3, .pops-vn h4, .pops-vn th { font-weight: 500 !important }

/* sem caixa alta */
${CAIXA_ALTA} { text-transform: none !important; letter-spacing: 0 !important }
.pops-vn th { text-transform: none !important; letter-spacing: 0 !important }

/* campos com cantos 10 */
.pops-vn input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), .pops-vn select, .pops-vn textarea { border-radius: 10px }

/* sem ícones (fora da execução no celular) */
.pops-sem-icone svg.lucide { display: none !important }
/* botão que só tinha o ícone mostra o nome dele */
.pops-sem-icone :is(button, a)[aria-label]:has(> svg.lucide:only-child)::after { content: attr(aria-label); font-size: 13px }
/* o "tirar" pequenininho dentro das etiquetas vira um × */
.pops-sem-icone button[aria-label^="Tirar"]:has(> svg.lucide:only-child)::after { content: "×"; font-size: 15px; line-height: 1 }
/* campo de busca: tira o espaço que era da lupa */
.pops-sem-icone input[style*="padding-left"] { padding-left: 12px !important }
`
