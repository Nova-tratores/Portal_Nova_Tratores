# Inventário de estilo do portal — Fase 0 (01/12/2026)

> Só leitura: nada no código foi alterado. Números medidos por script sobre `src/` (3.371 arquivos .ts/.tsx/.js/.jsx/.css,
> sem testes). Script: `scratchpad/inventario.mjs` (regex; margem de erro de poucos %).
> Telas: 338 `page.*`, 797 arquivos em `src/components`.

## 1. Onde o estilo nasce hoje

| Origem | Medida | Observação |
|---|---|---|
| `src/app/globals.css` | 5.332 linhas, 345 `!important` | Tokens `:root` / `[data-theme="dark"]`, remapa do modo escuro, faixas dos módulos, auditoria do escuro (fim do arquivo) |
| `src/app/estilo-portal.css` | 122 linhas | Design system `--ep-*` (importado pelo globals) |
| `src/components/abas-modulo.css` | 50 linhas | Abas Chrome dos módulos |
| CSS modules | 9 arquivos | atividades, organograma, feedbacks, planta, frappe-gantt |
| Tailwind v4 | `@import "tailwindcss"` no globals | 920 classes `text-xs..text-9xl` (em rem — **já escalam**) e 784 `text-[NNpx]` (não escalam). ~78 arquivos usam Tailwind de verdade |
| **Estilo inline** `style={{…}}` | **32.837 objetos** | É a origem dominante de fonte e cor |
| Blocos `<style>{\`…\`}` dentro de .tsx | 111 arquivos | CSS escrito como string (ex.: `--mx-*` copiado em 6 páginas) |
| Libs de UI | nenhuma (sem MUI/Chakra/shadcn) | Tudo feito à mão |

**Tema:** `data-theme` no `<html>`. Sem piscar: script inline no `<head>` de `src/app/layout.tsx` lê `localStorage['portal-tema']`
antes da hidratação. O `PortalLayout.tsx` depois sincroniza com o banco (`financeiro_usu.tema`) e grava na troca.
Fonte: Inter (Google Fonts, `@import` no globals) + Poppins em alguns blocos; base do `body` = padrão do navegador (16px).

## 2. Tipografia

| Unidade | Ocorrências | % |
|---|---:|---:|
| Número puro em JSX (`fontSize: 13`) → px | 10.530 | 58,5 % |
| `px` explícito (`'13px'`, `font-size: 13px`) | 7.041 | 39,1 % |
| `rem` | 326 | 1,8 % |
| `em` | 11 | 0,1 % |
| `pt` (impressão/PDF) | 222 | 1,2 % |
| `font:` abreviado com px | 25 | — |

**~97,6 % das fontes estão em px fixo.** Só 45 desses estão em rota de API/PDF; o resto é tela.

Tamanhos mais usados (px): 13 (3.569) · 12 (2.851) · 14 (1.679) · **12,5 (1.674)** · 11 (1.462) · 13,5 (1.091) · 15 · 11,5 · 16 · 10 · 14,5 · 18 · 17 · 10,5 · 22 · 20.
**3.213 ocorrências abaixo de 12px** (abaixo do mínimo `--fs-xs` proposto) e ~120 com 9px ou menos.
Meio-pixels (12,5 / 13,5 / 11,5 / 14,5 / 10,5) somam ~4.100 — não cabem em nenhuma escala de 7 degraus sem mudar o visual.

### Por pasta (px + número puro)

| Pasta | Arquivos | Fontes em px |
|---|---:|---:|
| components/mecanicos | 65 | 2.511 |
| components/pos | 53 | 1.141 |
| components/ppv | 46 | 918 |
| components/inteligencia-vendas | 41 | 771 |
| app/(portal)/financeiro | 48 | 733 |
| components/feedbacks | 63 | 673 |
| app/(portal)/empresa | 15 | 641 |
| components/financeiro | 62 | 634 |
| app/(portal)/marketing | 28 | 570 |
| app/(portal)/clientes | 7 | 567 |
| components/garantias | 39 | 561 |
| components/painel-mecanicos | 8 | 519 |
| components/marketing | 40 | 456 |
| app/(portal)/frota | 22 | 437 |
| components/frota | 43 | 339 |
| components/opa | 33 | 334 |
| components/trabalho | 25 | 282 |
| components/admin | 19 | 277 |
| components/tickets | 17 | 213 |
| app/globals.css | 1 | 212 |
| components (raiz: PortalLayout etc.) | 13 | 207 |

### Os 20 piores arquivos (fontes em px)

| # | Arquivo | px |
|---:|---|---:|
| 1 | src/app/(portal)/clientes/page.tsx | 355 |
| 2 | src/components/pos/OSDrawer.tsx | 218 |
| 3 | src/app/globals.css | 212 |
| 4 | src/components/mecanicos/DinheiroOpcoes.tsx | 203 |
| 5 | src/components/painel-mecanicos/BlocoVisaoGeral.tsx | 189 |
| 6 | src/app/(portal)/empresa/page.tsx | 179 |
| 7 | src/components/ppv/CatalogoNovo.tsx | 173 |
| 8 | src/components/mecanicos/FichaOpcoes.tsx | 171 |
| 9 | src/components/mecanicos/FichaPro.tsx | 151 |
| 10 | src/components/ppv/PPVDrawer.tsx | 140 |
| 11 | src/components/feedbacks/hoje/estiloHoje.ts | 133 |
| 12 | src/components/mecanicos/FaturamentoPeriodo.tsx | 131 |
| 13 | src/app/(portal)/empresa/comercial.tsx | 128 |
| 14 | src/components/mecanicos/PainelTecnicos.tsx | 124 |
| 15 | src/app/(portal)/empresa/comercial-telas.tsx | 120 |
| 16 | src/components/pos/OSOmieAbas.tsx | 116 |
| 17 | src/components/garantias/GarantiaDrawer.tsx | 115 |
| 18 | src/app/(portal)/clientes/projetos/page.tsx | 111 |
| 19 | src/components/frota/VeiculoDrawer.tsx | 109 |
| 20 | src/components/mecanicos/SeletorOpcoes.tsx | 108 |

## 3. Cores

- **44.633 cores literais** (hex/rgb/hsl) fora dos arquivos de tokens. Maiores: components/mecanicos 8.202 · pos 2.654 · ppv 2.306 · empresa 1.761 · ajustes 1.717 · estoque 1.575 · financeiro (app) 1.557 · financeiro (components) 1.516.
- Piores arquivos: clientes/page.tsx 693 · mecanicos/FichaOpcoes 556 · empresa/page 519 · ppv/CatalogoNovo 487 · mecanicos/FichaPro 436.
- **Seletores `[style*=…]`: 459**, sendo 359 no `globals.css` (remapa do escuro) e o resto em `visualNovo*`/`visual*.ts` de PPV, POS, Central, Marketing, Opa, Financeiro.

### Tokens que já existem

| Família | Qtde | Dark | Uso |
|---|---:|---|---|
| `--portal-*` (bg, card, surface, border, text, text-secondary/muted/faint, `*-fg` das cores) | 24 | **todos têm** | É o padrão de fato: `--portal-text` 2.811 usos, `--portal-border` 2.805, `--portal-text-muted` 1.994, `--portal-bg-card` 1.405 |
| `--ep-*` (estilo-portal.css) | 10 | **todos têm** (acrescentado na auditoria de 23/11) | Pouco usado |
| `--cor-atrasado-*` / `--cor-urgente-*` | 6 | sim | Central de Trabalho |
| `--primary`, `--accent`, `--bg`, `--surface`, `--border`, `--text`, `--success/warning/danger` | ~10 | parcial | Herança antiga |
| Por módulo: `--mx-*` (Mecânicos/Garantias/Mapa), `--pos-c-*`, `--agd-*`, `--ppv-*` | dezenas | só no escuro (`var(--x, #hexDoClaro)`) | Definidos dentro de cada tela |

> Observação: o prompt diz que os `--ep-*` não têm variante escura — isso foi corrigido em 23/11; hoje todos têm.
> O que falta não é variante escura, é **um nome semântico só** (`--c-*`) apontando para os `--portal-*`.

## 4. Gráficos, mapas e canvas

| Lib | Arquivos | Fonte passada como número |
|---|---:|---|
| Recharts 2 | 16 | `tick={{ fontSize: 11 }}`, `<text>` desenhado à mão (PainelBarras, dashboards PPV/POS, estoque, frota/abastecimento, gestão de vendas) |
| Chart.js | 12 | Todo o DRE (`dre-financeiro/*`), `useChartTheme` em `src/lib/charts/` |
| Leaflet | 13 | Rótulos e popups em HTML com px |
| frappe-gantt | 4 | CSS próprio (`frappe-gantt.css`) |
| Canvas `ctx.font = '…px'` | 5 | DRE, VendasModelo, Opa Captura, CatalogoNovo, Reuniões AoVivo |
| jsPDF / pdfkit | vários | **fora do escopo** (papel, não tela) |

## 5. Alturas fixas que vão estourar com fonte maior

- **4.543** `height/minHeight/maxHeight` em px em telas (`src/app` + `src/components`, sem contar line-height).
- Piores: consorcio/PaginaConsorcio 108 · pos/OSDrawer 90 · empresa/page 81 · globals.css 72 · agenda/estilo 69 · marketing/Campanhas 67 · mecanicos/FaturamentoPeriodo 59 · clientes/page 58 · **PortalLayout 56** · mecanicos/DinheiroOpcoes 55.
- Riscos conhecidos: header de 84px (`top: 84px` está até em seletor do `.em-iframe`), grade da Agenda (altura por hora em px), cartões do kanban do PPV/POS, abas Chrome (altura fixa), badges.

## 6. Ícones

- **lucide-react** em 476 arquivos → é a biblioteca a padronizar.
- **Font Awesome 6.5.1** (CDN no `<head>`) em 323 arquivos.
- **Emoji como ícone/rótulo:** 310 ocorrências em 150 telas. Piores: estoque/recebimentos (16), feedbacks/KanbanOportunidades (9), ajustes/negativos (8), frota/MotoristaDrawer (8), crm-vendas/pedidos-contato (6).

## 7. Preferências do usuário

- Não há tabela de preferências: o perfil é **`financeiro_usu`** (colunas `tema`, `som_notificacao`, `nome`, `avatar_url`…).
- RLS já pronta (`sql/p1-rls-financeiro-usu.sql`): **UPDATE só da própria linha** (`auth.uid() = id`), SELECT para autenticados.
  O tema é gravado direto do navegador (`supabase.from('financeiro_usu').update({ tema })`) — `font_scale` pode seguir o mesmo caminho, sem rota nova.
- Tema: `localStorage['portal-tema']` + banco; o banco vence quando o perfil carrega.
- Iframe: `/split` usa iframes **da mesma origem** (`localStorage` compartilhado → não precisa de `postMessage`).
  `/crm-vendas` e `/painel-omie` (externos) recebem o tema por `?theme=`; ficam fora do escopo.

## 8. Conclusão que muda o plano

Com 97,6 % das fontes em px, **o controle A−/A/A+ da Fase 2 só vai mexer no que estiver em rem** — hoje ≈ 2 % do texto
(as classes Tailwind `text-sm` etc. e poucas telas). Sem migração, o usuário aperta A+ e quase nada muda.

## 9. Estimativa da migração (lotes)

| Lote | Escopo | Fontes px | Cores | Esforço |
|---|---|---:|---:|---|
| 1 | globals.css + estilo-portal + PortalLayout + navs/faixas dos módulos + `components/comum` | ~520 | ~1.500 | 1–2 dias |
| 2 | Dashboard (home) | ~150 | ~400 | ½ dia |
| 3 | POS + OSDrawer + PPV (incl. drawers e catálogo) | ~2.100 | ~5.000 | 3–4 dias |
| 4 | Financeiro (app + components + DRE/Chart.js) | ~1.500 | ~3.500 | 3 dias |
| 5 | Propostas + Pedidos de Máquinas + Clientes | ~800 | ~2.000 | 2 dias |
| 6 | Mecânicos + painel-mecanicos (o maior) | ~3.000 | ~9.000 | 3–4 dias |
| 7 | Demais (~25 módulos) | ~9.000 | ~23.000 | 8–12 dias |

Total ≈ **20–28 dias de trabalho** se for feito à mão, tela a tela, com revisão nos níveis 1/2/5 × claro/escuro × celular.
