// POST /api/ppv/conferir-precos  { itens: [{ codigo, preco, quantidade, conta? }] }
// Confere cada item contra o preço de venda ATUAL do cadastro (Produtos_Completos — a
// mesma tabela que o PPV e o Orçamento usam na busca) e contra o custo (produtos.cmc).
// Só leitura, sem Omie. Usado pelo PPV, pelo Orçamento e pela janela de faturar.
import { NextRequest, NextResponse } from "next/server";
import { autenticar } from "@/lib/auth/server";
import { temModuloPPV } from "@/lib/ppv/server";
import { conferirPrecos, type ContaPreco, type ItemParaConferir } from "@/lib/ppv/conferencia-precos";
import { carregarCadastroECusto } from "@/lib/ppv/precos-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ITENS = 200;

export async function POST(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const podeOrc = auth.modulos.some((m) => m === "orcamentos" || m.startsWith("orcamentos:"));
  if (!temModuloPPV(auth) && !podeOrc) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  try {
    const body = await req.json().catch(() => ({}));
    const brutos: unknown[] = Array.isArray(body?.itens) ? body.itens.slice(0, MAX_ITENS) : [];
    const itens: ItemParaConferir[] = brutos.map((b) => {
      const o = (b || {}) as Record<string, unknown>;
      const c = String(o.conta || "").toUpperCase();
      return {
        codigo: String(o.codigo || "").trim(),
        preco: Number(o.preco) || 0,
        quantidade: Number(o.quantidade) || 0,
        conta: c === "NOVA" || c === "CASTRO" ? (c as ContaPreco) : null,
      };
    }).filter((i) => i.codigo);
    if (itens.length === 0) return NextResponse.json(conferirPrecos([], [], []));

    const { cadastro, custos } = await carregarCadastroECusto(itens.map((i) => i.codigo));

    return NextResponse.json(conferirPrecos(itens, cadastro, custos));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro interno";
    console.error(`[API conferir-precos] ${msg}`);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
