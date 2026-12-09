// Estilo da tela Compensar devoluções — só tokens (docs/DESIGN.md). Celular: cartões e janela em tela cheia.
export const CSS_DEVOLUCOES = `
.dv { display:flex; flex-direction:column; gap:var(--sp-3); color:var(--c-text); font-size:var(--fs-sm); }
.dv-barra { display:flex; gap:var(--sp-2); align-items:center; flex-wrap:wrap; }
.dv-chip { min-height:var(--alvo-toque); padding:0 var(--sp-3); border-radius:999px; border:1px solid var(--c-border-strong); background:transparent; color:var(--c-text); cursor:pointer; font-size:var(--fs-sm); }
.dv-chip[aria-pressed="true"] { background:var(--c-info); border-color:var(--c-info); color:var(--c-primary-contrast); }
.dv-busca { flex:1 1 12rem; min-height:var(--alvo-toque); padding:0 var(--sp-3); border:1px solid var(--c-border-strong); border-radius:var(--radius-md); background:var(--c-surface); color:var(--c-text); font-size:var(--fs-sm); }
.dv-btn { min-height:var(--alvo-toque); padding:0 var(--sp-4); border-radius:var(--radius-md); border:1px solid var(--c-border-strong); background:var(--c-surface); color:var(--c-text); cursor:pointer; font-size:var(--fs-sm); font-weight:var(--fw-medium); }
.dv-btn:disabled { opacity:.5; cursor:not-allowed; }
.dv-btn-prim { background:var(--c-primary); border-color:var(--c-primary); color:var(--c-primary-contrast); }
.dv-btn-prim:hover:not(:disabled) { background:var(--c-primary-hover); }
.dv-faixa { border-radius:var(--radius-md); padding:var(--sp-3) var(--sp-4); line-height:var(--lh-normal); }
.dv-faixa-aviso { background:var(--c-warning-bg); color:var(--c-warning-fg); }
.dv-faixa-erro { background:var(--c-danger-bg); color:var(--c-danger-fg); }
.dv-faixa-ok { background:var(--c-success-bg); color:var(--c-success-fg); }
.dv-faixa-info { background:var(--c-info-bg); color:var(--c-info-fg); }
.dv-cartao { border:1px solid var(--c-border); border-radius:var(--radius-md); background:var(--c-surface); box-shadow:var(--shadow-1); }
.dv-kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap:var(--sp-3); }
.dv-kpi { padding:var(--sp-3) var(--sp-4); }
.dv-kpi b { display:block; font-size:var(--fs-xl); line-height:var(--lh-tight); font-variant-numeric:tabular-nums; }
.dv-kpi span { color:var(--c-text-muted); font-size:var(--fs-xs); }
.dv-tab { width:100%; overflow-x:auto; }
.dv-tab table { width:100%; border-collapse:collapse; min-width:52rem; }
.dv-tab th { text-align:left; background:var(--c-surface-2); color:var(--c-text-muted); font-weight:var(--fw-medium); font-size:var(--fs-xs); padding:var(--sp-2) var(--sp-3); position:sticky; top:0; }
.dv-tab td { padding:var(--sp-2) var(--sp-3); border-top:1px solid var(--c-border); vertical-align:top; }
.dv-tab tr.dv-linha { cursor:pointer; }
.dv-tab tr.dv-linha:hover td { background:var(--c-surface-2); }
.dv-num { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
.dv-mono { font-family:var(--font-mono); font-size:var(--fs-xs); }
.dv-mut { color:var(--c-text-muted); font-size:var(--fs-xs); }
.dv-selo { display:inline-block; padding:0 var(--sp-2); border-radius:var(--radius-sm); font-size:var(--fs-xs); white-space:nowrap; }
.dv-selo-aberto { background:var(--c-warning-bg); color:var(--c-warning-fg); }
.dv-selo-credito { background:var(--c-info-bg); color:var(--c-info-fg); }
.dv-selo-ok { background:var(--c-success-bg); color:var(--c-success-fg); }
.dv-selo-neutro { background:var(--c-surface-2); color:var(--c-text-muted); }
.dv-selo-erro { background:var(--c-danger-bg); color:var(--c-danger-fg); }
.dv-cards { display:none; }
.dv-vazio { padding:var(--sp-6); text-align:center; color:var(--c-text-muted); }
.dv-fundo { position:fixed; inset:0; z-index:var(--z-modal); background:rgba(0,0,0,.45); display:flex; align-items:flex-start; justify-content:center; overflow-y:auto; padding:clamp(0rem, 3vw, 2rem); }
.dv-janela { width:100%; max-width:60rem; background:var(--c-bg); border-radius:var(--radius-lg); box-shadow:var(--shadow-2); }
.dv-jtopo { display:flex; align-items:center; gap:var(--sp-3); padding:var(--sp-3) var(--sp-4); border-bottom:1px solid var(--c-border); position:sticky; top:0; background:var(--c-bg); border-radius:var(--radius-lg) var(--radius-lg) 0 0; z-index:1; }
.dv-jtopo h2 { margin:0; font-size:var(--fs-lg); }
.dv-jcorpo { padding:var(--sp-4); display:flex; flex-direction:column; gap:var(--sp-4); }
.dv-grade { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap:var(--sp-3); padding:var(--sp-3) var(--sp-4); }
.dv-grade div > span { display:block; color:var(--c-text-muted); font-size:var(--fs-xs); }
.dv-opcao { display:flex; gap:var(--sp-3); align-items:flex-start; padding:var(--sp-2) var(--sp-3); min-height:var(--alvo-toque); border-top:1px solid var(--c-border); cursor:pointer; }
.dv-opcao:first-child { border-top:none; }
.dv-opcao input { width:1.25rem; height:1.25rem; margin-top:.15rem; flex:none; }
.dv-opcao .dv-o-txt { flex:1; min-width:0; }
.dv-fechar { width:var(--alvo-toque); height:var(--alvo-toque); border:none; background:transparent; color:var(--c-text); font-size:var(--fs-xl); cursor:pointer; }
.dv-sec h3 { margin:0 0 var(--sp-2); font-size:var(--fs-md); }
.dv-radio { display:flex; gap:var(--sp-2); align-items:center; min-height:var(--alvo-toque); cursor:pointer; }
.dv-area { width:100%; min-height:4.5rem; padding:var(--sp-2) var(--sp-3); border:1px solid var(--c-border-strong); border-radius:var(--radius-md); background:var(--c-surface); color:var(--c-text); font:inherit; }
@media (max-width: 720px) {
  .dv-tab { display:none; }
  .dv-cards { display:flex; flex-direction:column; gap:var(--sp-2); }
  .dv-card { padding:var(--sp-3); display:flex; flex-direction:column; gap:var(--sp-1); text-align:left; width:100%; color:var(--c-text); cursor:pointer; font-size:var(--fs-sm); }
  .dv-fundo { padding:0; }
  .dv-janela { border-radius:0; min-height:100vh; }
  .dv-jtopo { border-radius:0; }
}
`
