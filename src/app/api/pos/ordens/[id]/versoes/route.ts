import { NextRequest, NextResponse } from "next/server";
import { protegerRota, autorDe } from "@/lib/ajustes/permissao-server";
import { listarVersoes, decidirVersao, aprovadorDasVersoes } from "@/lib/pos/versoes-relatorio-server";

// Versões do relatório do técnico (José, 08/12/2026): lista + aprovar/reprovar (só o responsável do Pós Vendas).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: "pos" }, { modulo: "ppv" }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  try {
    const [versoes, aprovador] = await Promise.all([listarVersoes(id), aprovadorDasVersoes()]);
    return NextResponse.json({ ok: true, versoes, podeAprovar: !!aprovador && aprovador === g.user.id });
  } catch (e) {
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: "pos" }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  const body = await req.json().catch(() => null) as { versao?: number; acao?: string; motivo?: string } | null;
  const versao = Number(body?.versao);
  if (!Number.isInteger(versao) || versao < 2) return NextResponse.json({ ok: false, erro: "Versão inválida." }, { status: 400 });
  const r = await decidirVersao({ os: id, versao, acao: body?.acao, motivo: body?.motivo, userId: g.user.id, userNome: autorDe(g.user) });
  if (!r.ok) return NextResponse.json({ ok: false, erro: r.erro }, { status: r.status });
  return NextResponse.json({ ok: true });
}
