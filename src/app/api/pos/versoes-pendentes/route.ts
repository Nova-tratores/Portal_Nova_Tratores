import { NextRequest, NextResponse } from "next/server";
import { protegerRota } from "@/lib/ajustes/permissao-server";
import { listarPendentes, aprovadorDasVersoes } from "@/lib/pos/versoes-relatorio-server";

// Versões do relatório esperando aprovação (selo no cabeçalho do POS) — José, 08/12/2026.
// Só a líder do Pós-Vendas (quem aprova) recebe a lista; para os outros volta vazia e o selo não aparece.
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: "pos" }]);
  if (g.resposta) return g.resposta;
  const aprovador = await aprovadorDasVersoes();
  if (!aprovador || aprovador !== g.user.id) return NextResponse.json({ ok: true, pendentes: [] });
  return NextResponse.json({ ok: true, pendentes: await listarPendentes() });
}
