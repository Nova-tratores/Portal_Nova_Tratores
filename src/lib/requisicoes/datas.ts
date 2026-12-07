// Datas das Requisições na tela/impressão (07/12/2026).
// O banco guarda "data" e "enviado_financeiro_data" SEM hora ("2026-12-04"). O JavaScript lê isso
// como meia-noite UTC, que no Brasil (UTC-3) é 21h do dia ANTERIOR → a impressão saía 1 dia antes.
// Aqui a data sem hora é lida ao meio-dia (nenhum fuso muda o dia); com hora, segue normal.

const SO_DIA = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-04" → "04/12/2026". Com hora (ISO completo) usa o dia local. Vazio/inválido → `vazio`. */
export function dataReqBR(valor: unknown, vazio = ''): string {
  const s = String(valor ?? '').trim();
  if (!s) return vazio;
  const d = new Date(SO_DIA.test(s) ? `${s}T12:00:00` : s);
  return Number.isNaN(d.getTime()) ? vazio : d.toLocaleDateString('pt-BR');
}
