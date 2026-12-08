// VERSÕES DO RELATÓRIO DO TÉCNICO (José, 08/12/2026) — regras puras, sem banco.
// O técnico corrige o relatório já enviado mandando uma versão nova pelo app (NT_Mecanicos, mesma regra em
// src/lib/versoesRelatorio.ts de lá). A versão fica pendente até o responsável do setor Pós Vendas aprovar.
//  - v1 = o original; até 3 versões por OS.
//  - Uma pendente por vez.
//  - Só até a OS ser faturada.
//  - Aprovada vira a principal; reprovada fica no histórico.

export const LIMITE_VERSOES = 3
export const SETOR_APROVADOR = "Pós Vendas";

export type SituacaoVersao = "original" | "pendente" | "aprovada" | "reprovada";

export interface VersaoRelatorio {
  id: number;
  ordem_servico: string;
  versao: number;
  situacao: SituacaoVersao;
  pdf_url: string | null;
  o_que_mudou: string | null;
  tecnico_nome: string | null;
  enviado_em: string;
  decidido_por_nome: string | null;
  decidido_em: string | null;
  motivo_reprovacao: string | null;
}

const normFase = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const FASES_FATURADA = new Set(["Enviado Para Omie", "Cobrando Cliente", "Concluída", "Cancelada"].map(normFase));
export const osJaFaturada = (status: unknown) => FASES_FATURADA.has(normFase(String(status ?? "")));

/** a versão que vale hoje: a última aprovada; sem nenhuma aprovada, a original (v1). */
export function versaoPrincipal(versoes: Pick<VersaoRelatorio, "versao" | "situacao">[]): number {
  const aprovadas = versoes.filter((v) => v.situacao === "aprovada").map((v) => v.versao);
  return aprovadas.length ? Math.max(...aprovadas) : 1;
}

export function rotuloSituacao(v: Pick<VersaoRelatorio, "versao" | "situacao">, principal: number): string {
  if (v.versao === principal) return "Principal";
  if (v.situacao === "pendente") return "Aguardando aprovação";
  if (v.situacao === "reprovada") return "Reprovada";
  return "Substituída";
}

/** confere o pedido de decisão; devolve o erro em texto ou null */
export function validarDecisao(
  v: Pick<VersaoRelatorio, "situacao"> | null,
  acao: unknown,
  motivo: unknown,
): string | null {
  if (acao !== "aprovar" && acao !== "reprovar") return "Ação inválida.";
  if (!v) return "Versão não encontrada.";
  if (v.situacao !== "pendente") return "Esta versão já foi decidida.";
  if (acao === "reprovar" && !String(motivo ?? "").trim()) return "Escreva o motivo da reprovação (o técnico vê no app).";
  return null;
}
