// Folha impressa da contagem (A4 em pé). Serve para contar no papel (Contado/Observação em branco)
// e como registro do que já foi contado (vem preenchido). Gerada no navegador e impressa por um
// iframe escondido: nada vai ao servidor. Impressão é sempre clara (cores fixas de propósito).
/* estilo-ok: folha de impressão em HTML próprio, fora do tema do portal (sempre fundo branco) */

export interface LinhaFolha {
  conta: string; codigo: string | null; descricao: string | null; familia: string | null; local: string | null;
  saldo: number | null; contado: number | null; observacao: string | null; demo: boolean; demoInfo?: string | null;
}
export interface CabecalhoFolha {
  numero: string; nome: string; etapa: string; aberta: string; prazo: string | null;
  responsavel: string; chefe: string; sistema: string; instrucoes: string | null;
  totalItens: number; filtro: string | null;
  /** Contagem às cegas: a folha de quem conta sai sem o saldo da Omie. */
  semSaldo?: boolean;
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const num = (n: number | null) => (n == null ? '' : n.toLocaleString('pt-BR', { maximumFractionDigits: 3 }));

export function htmlFolha(cab: CabecalhoFolha, linhas: LinhaFolha[]): string {
  const agora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const contados = linhas.filter((l) => l.contado != null).length;
  const corpo = linhas.map((l, i) => `
    <tr>
      <td class="n">${i + 1}</td>
      <td>${esc(l.conta)}</td>
      <td class="mono">${esc(l.codigo)}</td>
      <td>${esc(l.descricao)}${l.demo && l.demoInfo ? `<div class="sub">Demonstração: ${esc(l.demoInfo)}</div>` : ''}<div class="sub">${esc([l.familia, l.local].filter(Boolean).join(' · '))}</div></td>
      ${cab.semSaldo ? '' : `<td class="d">${l.demo ? 'Demonstração' : esc(num(l.saldo))}</td>`}
      <td class="d caixa">${l.demo
        ? (l.contado == null ? '( ) Sim &nbsp; ( ) Não' : l.contado > 0 ? 'Sim, no cliente' : 'Não está')
        : esc(num(l.contado))}</td>
      <td class="obs">${esc(l.observacao)}</td>
    </tr>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(cab.numero)} ${esc(cab.nome)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 9.5pt; margin: 0; }
  h1 { font-size: 14pt; margin: 0 0 2mm; }
  .topo { border-bottom: 2px solid #111; padding-bottom: 3mm; margin-bottom: 3mm; }
  .meta { display: flex; flex-wrap: wrap; gap: 1mm 6mm; font-size: 9pt; }
  .meta b { font-weight: 700; }
  .instr { margin-top: 2mm; padding: 2mm; border: 1px solid #999; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  th { background: #eee; text-align: left; font-size: 8.5pt; border: 1px solid #777; padding: 1.5mm; }
  td { border: 1px solid #999; padding: 1.5mm; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .n { width: 7mm; text-align: right; color: #555; }
  .mono { font-family: Consolas, monospace; white-space: nowrap; }
  .d { text-align: right; white-space: nowrap; }
  .caixa { width: 24mm; height: 9mm; }
  .obs { width: 45mm; }
  .sub { color: #555; font-size: 8pt; margin-top: 0.5mm; }
  .assin { display: flex; gap: 10mm; margin-top: 10mm; page-break-inside: avoid; }
  .assin div { flex: 1; border-top: 1px solid #111; padding-top: 1mm; font-size: 8.5pt; text-align: center; }
  .rod { margin-top: 3mm; font-size: 8pt; color: #555; }
</style></head><body>
  <div class="topo">
    <h1>${esc(cab.numero)} · ${esc(cab.nome)}</h1>
    <div class="meta">
      <span><b>Etapa:</b> ${esc(cab.etapa)}</span>
      <span><b>Aberta:</b> ${esc(cab.aberta)}</span>
      ${cab.prazo ? `<span><b>Prazo:</b> ${esc(cab.prazo)}</span>` : ''}
      <span><b>Conta:</b> ${esc(cab.responsavel)}</span>
      <span><b>Chefe:</b> ${esc(cab.chefe)}</span>
      <span><b>Sistema:</b> ${esc(cab.sistema)}</span>
      <span><b>Itens:</b> ${linhas.length}${linhas.length !== cab.totalItens ? ` de ${cab.totalItens}` : ''} · ${contados} contado(s)</span>
    </div>
    ${cab.filtro ? `<div class="rod">Filtro aplicado na tela: ${esc(cab.filtro)}</div>` : ''}
    ${cab.instrucoes ? `<div class="instr"><b>Instruções:</b> ${esc(cab.instrucoes)}</div>` : ''}
  </div>
  <table>
    <thead><tr><th class="n">#</th><th>Empresa</th><th>Código</th><th>Descrição · família · local</th>${cab.semSaldo ? '' : '<th class="d">Saldo Omie</th>'}<th class="d">Contado</th><th>Observação</th></tr></thead>
    <tbody>${corpo}</tbody>
  </table>
  <div class="assin"><div>Contado por / data</div><div>Conferido por (chefe do setor) / data</div></div>
  <div class="rod">Impresso em ${esc(agora)} pelo Portal Nova Tratores. O que for anotado no papel precisa ser lançado na tela da contagem para valer.</div>
</body></html>`;
}

/** Imprime por um iframe escondido (não depende de pop-up liberado). */
export function imprimirHtml(html: string) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(f);
  const doc = f.contentDocument!;
  doc.open(); doc.write(html); doc.close();
  setTimeout(() => {
    try { f.contentWindow?.focus(); f.contentWindow?.print(); } finally { setTimeout(() => f.remove(), 60_000); }
  }, 300);
}
