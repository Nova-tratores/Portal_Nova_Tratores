import { NextRequest, NextResponse } from "next/server";
import { protegerRota } from "@/lib/ajustes/permissao-server";
import { dadosParaPdfDaVersao, gravarPdfDaVersao } from "@/lib/pos/versoes-relatorio-server";

// PDF de uma versão do relatório feito pelo Portal (José, 09/12/2026, OS-0965): quando o envio pelo app falhou,
// o Pós-Vendas toca "Gerar PDF". GET = dados para o navegador montar o PDF; POST = grava o PDF montado.
const LIMITE = 40 * 1024 * 1024; // fotos dentro do PDF: folga grande

function versaoDe(v: unknown): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 2 ? n : null;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: "pos" }, { modulo: "ppv" }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  const versao = versaoDe(req.nextUrl.searchParams.get("versao"));
  if (!versao) return NextResponse.json({ ok: false, erro: "Versão inválida." }, { status: 400 });
  const r = await dadosParaPdfDaVersao(id, versao);
  return NextResponse.json(r, { status: r.ok ? 200 : 409 });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: "pos" }, { modulo: "ppv" }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  const form = await req.formData().catch(() => null);
  const versao = versaoDe(form?.get("versao"));
  const arquivo = form?.get("pdf");
  if (!versao || !(arquivo instanceof Blob)) return NextResponse.json({ ok: false, erro: "Faltou a versão ou o PDF." }, { status: 400 });
  if (arquivo.size < 1000 || arquivo.size > LIMITE) return NextResponse.json({ ok: false, erro: "O PDF veio vazio ou grande demais." }, { status: 400 });
  const bytes = await arquivo.arrayBuffer();
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return NextResponse.json({ ok: false, erro: "O arquivo não é um PDF." }, { status: 400 });
  const r = await gravarPdfDaVersao(id, versao, bytes);
  return NextResponse.json(r, { status: r.ok ? 200 : 409 });
}
