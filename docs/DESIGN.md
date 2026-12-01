# Guia de estilo do portal (obrigatório)

> Vale para **toda tela nova ou alterada**. Complementa `docs/padrao-telas.md` (tela cheia, abas Chrome, celular).
> Tokens em `src/app/tokens.css`. Contraste conferido por `node scripts/design-contraste.mjs` → `docs/design-contraste.md`.
> Inventário do legado: `docs/design-inventario.md`.

## 1. Princípios

1. **Legível antes de bonito.** Ninguém deve forçar a vista: fonte mínima 12px, contraste AA nos dois temas.
2. **O número importante é grande e aparece por inteiro.** Valor de KPI em `--fs-kpi`, nunca cortado por reticências.
3. **Uma ação primária por tela.** Só um botão vermelho cheio; o resto é secundário ou fantasma.
4. **Mesmo jeito de navegar em todos os módulos.** Faixa do módulo + abas Chrome (`padrao-telas.md`).
5. **Tudo cresce junto.** Fonte e espaço em `rem`: o controle A−/A/A+ do usuário aumenta a tela inteira, sem cortar nada.

## 2. Tokens

### Tipografia

| Token | rem | px (nível Padrão) | Uso |
|---|---|---|---|
| `--fs-xs` | 0.75 | 12 | legenda, badge, rodapé de tabela — **mínimo absoluto** |
| `--fs-sm` | 0.875 | 14 | tabela, input, botão, texto secundário |
| `--fs-md` | 1 | 16 | texto padrão |
| `--fs-lg` | 1.125 | 18 | subtítulo de card |
| `--fs-xl` | 1.375 | 22 | título de seção |
| `--fs-2xl` | 1.75 | 28 | título de página |
| `--fs-kpi` | 2.25 | 36 | número grande de KPI |

`--lh-tight` 1.2 (títulos, KPI) · `--lh-normal` 1.45 (texto) · `--fw-regular` 400 · `--fw-medium` 500 · `--fw-bold` 700.
`--font-sans` (Inter) em tudo; `--font-mono` para código de peça, nº de NF, chave de acesso, chassi.

### Cor (nunca use nome de cor no componente)

| Token | Uso |
|---|---|
| `--c-bg` | fundo da página |
| `--c-surface` | card, modal, tabela |
| `--c-surface-2` | área interna, cabeçalho de tabela, zebra, input desabilitado |
| `--c-border` | borda decorativa (card, divisória) |
| `--c-border-strong` | borda que identifica um controle (input, select, checkbox) |
| `--c-text` / `--c-text-muted` | texto principal / secundário |
| `--c-primary` / `-hover` / `-contrast` | **fundo** do botão primário (vermelho Nova) / legenda sobre ele |
| `--c-focus` | anel de foco do teclado |
| `--c-success` `--c-warning` `--c-danger` `--c-info` | texto ou ícone de status sobre `--c-surface` |
| `--c-*-bg` + `--c-*-fg` | badge/faixa: fundo suave + texto sobre ele (sempre em par) |

`--c-primary` não é cor de texto: texto vermelho = `--c-danger`.

### Espaço, raio, sombra, camadas

`--sp-1..8` = 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px (em rem). `--alvo-toque` = 40px (altura mínima de botão/linha clicável no celular).
`--radius-sm` 6 (badge, chip) · `--radius-md` 10 (botão, input, card) · `--radius-lg` 14 (modal, painel).
`--shadow-1` (card) · `--shadow-2` (modal, popover).
`--z-dropdown` 1000 · `--z-modal` 10000 · `--z-chat` 59000 (Tratorilson) · `--z-toast` 70000.

### Equivalência com os tokens antigos (para migrar)

| Antigo | Novo | Observação |
|---|---|---|
| `--portal-bg` | `--c-bg` | igual |
| `--portal-bg-card`, `--portal-surface` | `--c-surface` | igual |
| `--portal-bg-secondary` | `--c-surface-2` | igual |
| `--portal-border` | `--c-border` | novo é um pouco mais visível no claro (#ebebeb × #f0f0f0) |
| `--portal-text` | `--c-text` | igual |
| `--portal-text-secondary` | `--c-text-muted` | corrigido em 01/12: #737373 → #636363 no claro (reprovava sobre `surface-2`) |
| `--portal-text-muted`, `--portal-text-faint` | `--c-text-muted` | corrigidos em 01/12 (eram 2,5:1 e 1,5:1 no claro): #6b6b6b e #707070 |
| `--portal-red-fg` / `green` / `amber` / `blue` | `--c-danger` / `success` / `warning` / `info` | igual |
| `--ep-*` | já são apelidos dos `--c-*` | |
| `--mx-*`, `--pos-c-*`, `--agd-*` (por módulo) | `--c-*` | trocar ao migrar o módulo |

### Tamanho em px → token (ao migrar)

| px antigo | Token |
|---|---|
| ≤ 12,5 | `--fs-xs` (sobe para 12) |
| 13 – 14,5 | `--fs-sm` |
| 15 – 16,5 | `--fs-md` |
| 17 – 19 | `--fs-lg` |
| 20 – 24 | `--fs-xl` |
| 25 – 31 | `--fs-2xl` |
| ≥ 32 | `--fs-kpi` |

## 3. Tipografia por tipo de tela

| Tela | Título | Seção | Corpo | Detalhe |
|---|---|---|---|---|
| Lista / tabela | — (as abas dizem onde está) | `--fs-lg` bold | célula `--fs-sm` | rodapé/legenda `--fs-xs` |
| Detalhe (modal/gaveta) | `--fs-xl` bold | `--fs-md` bold | `--fs-sm` | `--fs-xs` muted |
| Dashboard | — | `--fs-lg` | rótulo do KPI `--fs-sm` muted | valor `--fs-kpi` bold `tabular-nums` |
| Formulário | `--fs-xl` | `--fs-md` bold | rótulo `--fs-sm` medium, campo `--fs-md` | ajuda/erro `--fs-xs` |

Números em tabela e KPI: `font-variant-numeric: tabular-nums`.

## 4. Cor e tema

- Verde = ok/pago/concluído · amarelo = atenção/vence logo · vermelho = atrasado/erro · azul = informativo.
- **Status nunca só por cor**: sempre com texto ("Atrasada") ou ícone + `aria-label`.
- Todo par texto/fundo AA nos dois temas (conferido pelo script). Cor nova = token novo + rodar o script.

```tsx
// ✅ certo
<span className="nt-badge nt-badge--erro">Atrasada</span>  {/* src/app/componentes.css */}
// ❌ errado
<span style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 11 }}>●</span>
```

## 5. Componentes base

Classes prontas em `src/app/componentes.css` (prefixo `nt-`): `nt-btn` + `--primario|--secundario|--perigo|--fantasma` (`--sm`), `nt-campo`/`nt-input`/`nt-ajuda`/`nt-erro`, `nt-badge` + `--ok|--atencao|--erro|--info|--neutro`, `nt-card`, `nt-kpi` (`__rotulo`, `__valor`, `__variacao--sobe|--desce`), `nt-tabela-rolagem` + `nt-tabela` (`nt-num`), `nt-vazio`/`nt-carregando`/`nt-falha`.


| Componente | Regra |
|---|---|
| **Botão** | Primário (fundo `--c-primary`, texto `--c-primary-contrast`), Secundário (`--c-surface` + `--c-border-strong`), Perigo (`--c-danger` contorno; cheio só em confirmação), Fantasma (sem borda). Tamanhos: `sm` = `--fs-sm` + `--sp-1`/`--sp-3`; `md` = `--fs-sm` + `--sp-2`/`--sp-4` e `min-height: var(--alvo-toque)`. Texto = verbo ("Salvar proposta"). |
| **Input / Select** | `--fs-md` (evita zoom no iPhone), borda `--c-border-strong`, raio `--radius-md`, `min-height: var(--alvo-toque)`, foco `outline: 2px solid var(--c-focus)`. Rótulo sempre visível acima. |
| **Tabela** | Cabeçalho fixo `--c-surface-2` `--fs-xs` bold; células `--fs-sm`; zebra `--c-surface-2`; texto à esquerda, número à direita com `tabular-nums`; rola **dentro do cartão** no celular. |
| **Card de KPI** | Rótulo `--fs-sm` muted · valor `--fs-kpi` bold · variação `--fs-xs` com seta e cor de status + texto ("+12% vs mês anterior"). |
| **Badge de status** | `--c-*-bg` + `--c-*-fg`, `--fs-xs` medium, raio `--radius-sm`, padding `--sp-1 --sp-2`. |
| **Modal** | `--c-surface`, `--radius-lg`, `--shadow-2`, `--z-modal`; no celular, tela cheia. Título `--fs-xl`; ações no rodapé, primária à direita. |
| **Toast** | `--z-toast`, some em 4–6 s, texto `--fs-sm`, status com ícone. |
| **Vazio** | Ícone lucide 32px muted + frase do que fazer ("Nenhuma OS nesta fase. Arraste uma OS para cá."). |
| **Carregando** | Esqueleto no formato do conteúdo; nunca tela branca. |
| **Erro** | `--c-danger-bg/fg`, o que aconteceu em português + botão "Tentar de novo". |

## 6. Formatação

- Moeda: `new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` → `R$ 1.234,56`.
- Data `dd/mm/aaaa`; data e hora `dd/mm/aaaa hh:mm` (fuso de Brasília).
- Percentual com 1 casa (`12,5%`); números grandes com separador de milhar (`12.345`).

## 7. Texto

- Português com acento. Sem jargão técnico para o usuário final (nada de TTL, cache, IP, ID interno, "payload").
- Botão com verbo e objeto: "Salvar proposta", "Enviar para a Omie" — não "OK", "Submit".
- Mensagem de erro diz o que fazer, não o código do erro.

## 8. Ícones

- **Uma biblioteca: `lucide-react`** (476 arquivos já usam). Font Awesome sai ao migrar cada módulo.
- **Sem emoji como ícone.** Ícone sozinho leva `aria-label` ou `title`.
- Tamanho do ícone acompanha a fonte: `size="1em"` ou `width: 1.25em`.

## 9. Responsivo e iframe

- Larguras de corte oficiais: **640px** (celular) e **900px** (tablet/coluna única). Teste em **390px** e **768px** (`padrao-telas.md` §5).
- Media query em `px`/`em` (largura real da tela; não muda com o nível de fonte).
- Modo `em-iframe` (dentro da `/split`): o topo do portal some; o controle de fonte continua pelo atalho **Alt+Shift+(+/−/0)**,
  e a preferência é a mesma (iframe da mesma origem divide o `localStorage`).

## 10. Proibido (checagem antes de entregar)

- [ ] `font-size` / `fontSize` em px ou número puro (`fontSize: 13`) → use `var(--fs-*)`.
- [ ] hex/rgb/hsl fora de `tokens.css` (e de `globals.css` legado) → use `var(--c-*)`.
- [ ] `style={{}}` para cor ou fonte → classe ou CSS module.
- [ ] `height` / `max-height` em px em elemento com texto → `min-height` em rem + padding.
- [ ] Seletor `[style*=…]`.
- [ ] Emoji como ícone; texto sem acento; status só por cor.
- [ ] `zoom` ou `transform: scale` para aumentar a tela.
- [ ] Testado em nível de fonte Padrão e Máximo, claro e escuro, 390px e desktop.

### Trava automática (Fase 4, 01/12/2026)

`npm run lint:estilo` (local, olha o que ainda não foi commitado, inclusive arquivo novo) e o workflow
**Estilo - fontes e cores** (`.github/workflows/estilo.yml`, em push na main e em PR) conferem **só as linhas
adicionadas** — o código antigo não é cobrado até alguém mexer nele.

| Regra | Nível | O que pega |
|---|---|---|
| `fonte-px` | **erro** (falha) | `fontSize: 13`, `fontSize: '13px'`, `font-size: 13px` |
| `cor-solta` | aviso (`--estrito` vira erro) | `#dc2626` direto; `var(--x, #hex)` é aceito |

- Ficam de fora: `tokens.css`, `globals.css`, `lib/tema/`, testes, `src/app/api/` (HTML de servidor), e-mail,
  PDF/impressão/etiqueta (papel tem tamanho fixo de propósito) — regras em `scripts/check-style-regras.mjs` (testes em
  `src/lib/estilo/__tests__/check-style.test.ts`).
- Escape consciente: comentário `estilo-ok: <motivo>` na linha (ou na de cima). Ex.: `fontSize: 9, // estilo-ok: etiqueta térmica 40×25`.
- O CI não segura o deploy do Railway (ele sobe do main de qualquer jeito): marca o commit e anota a linha no GitHub.
