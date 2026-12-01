# Contraste dos tokens (gerado)

> Gerado por `node scripts/design-contraste.mjs` a partir de `src/app/tokens.css` e `src/app/globals.css`.
> Não edite à mão. Mínimos WCAG AA: texto 4.5:1 · texto grande, ícone e borda de controle 3:1.

## Tokens novos (`--c-*`) — ✅ todos passam

| Uso | Frente / fundo | Mínimo | Claro | Escuro |
|---|---|---:|---|---|
| Texto na página | `--c-text` / `--c-bg` | 4.5:1 | ✅ 16.67:1 <sub>#1a1a1a / #fafafa</sub> | ✅ 17.58:1 <sub>#f5f5f5 / #0f0f0f</sub> |
| Texto no card | `--c-text` / `--c-surface` | 4.5:1 | ✅ 17.40:1 <sub>#1a1a1a / #ffffff</sub> | ✅ 15.96:1 <sub>#f5f5f5 / #1a1a1a</sub> |
| Texto em área interna / zebra | `--c-text` / `--c-surface-2` | 4.5:1 | ✅ 15.96:1 <sub>#1a1a1a / #f5f5f5</sub> | ✅ 13.88:1 <sub>#f5f5f5 / #262626</sub> |
| Texto secundário na página | `--c-text-muted` / `--c-bg` | 4.5:1 | ✅ 5.11:1 <sub>#6b6b6b / #fafafa</sub> | ✅ 7.60:1 <sub>#a3a3a3 / #0f0f0f</sub> |
| Texto secundário no card | `--c-text-muted` / `--c-surface` | 4.5:1 | ✅ 5.33:1 <sub>#6b6b6b / #ffffff</sub> | ✅ 6.90:1 <sub>#a3a3a3 / #1a1a1a</sub> |
| Texto secundário em área interna | `--c-text-muted` / `--c-surface-2` | 4.5:1 | ✅ 4.89:1 <sub>#6b6b6b / #f5f5f5</sub> | ✅ 6.00:1 <sub>#a3a3a3 / #262626</sub> |
| Legenda do botão primário | `--c-primary-contrast` / `--c-primary` | 4.5:1 | ✅ 4.83:1 <sub>#ffffff / #dc2626</sub> | ✅ 4.83:1 <sub>#ffffff / #dc2626</sub> |
| Legenda do botão primário (hover) | `--c-primary-contrast` / `--c-primary-hover` | 4.5:1 | ✅ 6.47:1 <sub>#ffffff / #b91c1c</sub> | ✅ 6.47:1 <sub>#ffffff / #b91c1c</sub> |
| Botão primário visível na página | `--c-primary` / `--c-bg` | 3:1 | ✅ 4.63:1 <sub>#dc2626 / #fafafa</sub> | ✅ 3.97:1 <sub>#dc2626 / #0f0f0f</sub> |
| Borda de input no card | `--c-border-strong` / `--c-surface` | 3:1 | ✅ 3.36:1 <sub>#8c8c8c / #ffffff</sub> | ✅ 3.78:1 <sub>#757575 / #1a1a1a</sub> |
| Borda de input em área interna | `--c-border-strong` / `--c-surface-2` | 3:1 | ✅ 3.08:1 <sub>#8c8c8c / #f5f5f5</sub> | ✅ 3.28:1 <sub>#757575 / #262626</sub> |
| Anel de foco | `--c-focus` / `--c-surface` | 3:1 | ✅ 5.17:1 <sub>#2563eb / #ffffff</sub> | ✅ 6.85:1 <sub>#60a5fa / #1a1a1a</sub> |
| Texto/ícone success no card | `--c-success` / `--c-surface` | 4.5:1 | ✅ 5.02:1 <sub>#15803d / #ffffff</sub> | ✅ 9.05:1 <sub>#34d399 / #1a1a1a</sub> |
| Texto/ícone success em área interna | `--c-success` / `--c-surface-2` | 4.5:1 | ✅ 4.60:1 <sub>#15803d / #f5f5f5</sub> | ✅ 7.87:1 <sub>#34d399 / #262626</sub> |
| Badge success (texto sobre fundo suave) | `--c-success-fg` / `--c-success-bg` | 4.5:1 | ✅ 6.49:1 <sub>#166534 / #dcfce7</sub> | ✅ 9.76:1 <sub>#86efac / #163324</sub> |
| Texto/ícone warning no card | `--c-warning` / `--c-surface` | 4.5:1 | ✅ 5.02:1 <sub>#b45309 / #ffffff</sub> | ✅ 10.43:1 <sub>#fbbf24 / #1a1a1a</sub> |
| Texto/ícone warning em área interna | `--c-warning` / `--c-surface-2` | 4.5:1 | ✅ 4.61:1 <sub>#b45309 / #f5f5f5</sub> | ✅ 9.07:1 <sub>#fbbf24 / #262626</sub> |
| Badge warning (texto sobre fundo suave) | `--c-warning-fg` / `--c-warning-bg` | 4.5:1 | ✅ 6.37:1 <sub>#92400e / #fef3c7</sub> | ✅ 9.22:1 <sub>#fcd34d / #3a2e12</sub> |
| Texto/ícone danger no card | `--c-danger` / `--c-surface` | 4.5:1 | ✅ 6.47:1 <sub>#b91c1c / #ffffff</sub> | ✅ 6.29:1 <sub>#f87171 / #1a1a1a</sub> |
| Texto/ícone danger em área interna | `--c-danger` / `--c-surface-2` | 4.5:1 | ✅ 5.93:1 <sub>#b91c1c / #f5f5f5</sub> | ✅ 5.47:1 <sub>#f87171 / #262626</sub> |
| Badge danger (texto sobre fundo suave) | `--c-danger-fg` / `--c-danger-bg` | 4.5:1 | ✅ 6.80:1 <sub>#991b1b / #fee2e2</sub> | ✅ 8.01:1 <sub>#fca5a5 / #3d1c1c</sub> |
| Texto/ícone info no card | `--c-info` / `--c-surface` | 4.5:1 | ✅ 6.70:1 <sub>#1d4ed8 / #ffffff</sub> | ✅ 6.85:1 <sub>#60a5fa / #1a1a1a</sub> |
| Texto/ícone info em área interna | `--c-info` / `--c-surface-2` | 4.5:1 | ✅ 6.15:1 <sub>#1d4ed8 / #f5f5f5</sub> | ✅ 5.95:1 <sub>#60a5fa / #262626</sub> |
| Badge info (texto sobre fundo suave) | `--c-info-fg` / `--c-info-bg` | 4.5:1 | ✅ 7.15:1 <sub>#1e40af / #dbeafe</sub> | ✅ 7.92:1 <sub>#93c5fd / #182b45</sub> |

## Tokens antigos (`--portal-*`) — só informação, 0 par(es) reprovado(s)

| Uso | Frente / fundo | Mínimo | Claro | Escuro |
|---|---|---:|---|---|
| Texto | `--portal-text` / `--portal-bg-card` | 4.5:1 | ✅ 17.40:1 <sub>#1a1a1a / #ffffff</sub> | ✅ 15.96:1 <sub>#f5f5f5 / #1a1a1a</sub> |
| Texto secundário no card | `--portal-text-secondary` / `--portal-bg-card` | 4.5:1 | ✅ 6.01:1 <sub>#636363 / #ffffff</sub> | ✅ 6.90:1 <sub>#a3a3a3 / #1a1a1a</sub> |
| Texto secundário em área interna | `--portal-text-secondary` / `--portal-bg-secondary` | 4.5:1 | ✅ 5.51:1 <sub>#636363 / #f5f5f5</sub> | ✅ 6.00:1 <sub>#a3a3a3 / #262626</sub> |
| Texto "muted" no card | `--portal-text-muted` / `--portal-bg-card` | 4.5:1 | ✅ 5.33:1 <sub>#6b6b6b / #ffffff</sub> | ✅ 5.74:1 <sub>#949494 / #1a1a1a</sub> |
| Texto "muted" em área interna | `--portal-text-muted` / `--portal-bg-secondary` | 4.5:1 | ✅ 4.89:1 <sub>#6b6b6b / #f5f5f5</sub> | ✅ 4.99:1 <sub>#949494 / #262626</sub> |
| Texto "faint" no card | `--portal-text-faint` / `--portal-bg-card` | 4.5:1 | ✅ 4.95:1 <sub>#707070 / #ffffff</sub> | ✅ 5.38:1 <sub>#8f8f8f / #1a1a1a</sub> |
| Texto "faint" em área interna | `--portal-text-faint` / `--portal-bg-secondary` | 4.5:1 | ✅ 4.54:1 <sub>#707070 / #f5f5f5</sub> | ✅ 4.68:1 <sub>#8f8f8f / #262626</sub> |
| Texto secundário na página | `--portal-text-secondary` / `--portal-bg` | 4.5:1 | ✅ 5.76:1 <sub>#636363 / #fafafa</sub> | ✅ 7.60:1 <sub>#a3a3a3 / #0f0f0f</sub> |
| Texto red | `--portal-red-fg` / `--portal-bg-card` | 4.5:1 | ✅ 6.47:1 <sub>#b91c1c / #ffffff</sub> | ✅ 6.29:1 <sub>#f87171 / #1a1a1a</sub> |
| Texto blue | `--portal-blue-fg` / `--portal-bg-card` | 4.5:1 | ✅ 6.70:1 <sub>#1d4ed8 / #ffffff</sub> | ✅ 6.85:1 <sub>#60a5fa / #1a1a1a</sub> |
| Texto green | `--portal-green-fg` / `--portal-bg-card` | 4.5:1 | ✅ 5.02:1 <sub>#15803d / #ffffff</sub> | ✅ 9.05:1 <sub>#34d399 / #1a1a1a</sub> |
| Texto teal | `--portal-teal-fg` / `--portal-bg-card` | 4.5:1 | ✅ 5.47:1 <sub>#0f766e / #ffffff</sub> | ✅ 9.35:1 <sub>#2dd4bf / #1a1a1a</sub> |
| Texto violet | `--portal-violet-fg` / `--portal-bg-card` | 4.5:1 | ✅ 7.10:1 <sub>#6d28d9 / #ffffff</sub> | ✅ 6.40:1 <sub>#a78bfa / #1a1a1a</sub> |
| Texto pink | `--portal-pink-fg` / `--portal-bg-card` | 4.5:1 | ✅ 6.04:1 <sub>#be185d / #ffffff</sub> | ✅ 6.57:1 <sub>#f472b6 / #1a1a1a</sub> |
| Texto amber | `--portal-amber-fg` / `--portal-bg-card` | 4.5:1 | ✅ 5.02:1 <sub>#b45309 / #ffffff</sub> | ✅ 10.43:1 <sub>#fbbf24 / #1a1a1a</sub> |
