// Desconto do PPV com motivo, distribuído entre as peças (PPV e drawer da OS).
//   GET  ?id=PPV-0001                         → registro atual + prévia (como fica cada peça)
//   POST { acao: "previa", id, cortesias, valor, percentual }   → só calcula
//   POST { acao: "salvar", id, cortesias, valor, percentual, motivo }
//   POST { acao: "remover", id }
// Plano: docs/ppv-preco-motivo-plano.md
import { NextRequest, NextResponse } from "next/server";
import { protegerRota, autorDe, type UsuarioRota } from "@/lib/ajustes/permissao-server";
import { buscarPPVPorId } from "@/lib/ppv/queries";
import {
  ErroDesconto, lerRegistroDesconto, lerAjustesPreco, previaDesconto, salvarDesconto, removerDesconto, type UsuarioDesconto,
} from "@/lib/ppv/descontos-server";
import type { Cortesia } from "@/lib/ppv/desconto-regras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACESSO = [{ modulo: "ppv" }, { modulo: "pos" }];

const usuario = (u: UsuarioRota): UsuarioDesconto => ({ id: u.id, nome: autorDe(u), isAdmin: u.isAdmin, modulos: u.modulos });

function erro(e: unknown) {
  if (e instanceof ErroDesconto) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
  console.error("[ppv/descontos]", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "Erro" }, { status: 500 });
}

export async function GET(req: NextRequest) {
  const g = await protegerRota(req, ACESSO);
  if (g.resposta) return g.resposta;
  try {
    const id = String(req.nextUrl.searchParams.get("id") || "").trim();
    if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 });
    const d = await buscarPPVPorId(id);
    if (!d) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
    const [{ reg, tabela }, ajustes] = await Promise.all([lerRegistroDesconto(id), lerAjustesPreco(id)]);
    // pedido antigo sem registro: o % gravado vira a prévia (o motivo é pedido ao salvar/faturar)
    const atual = reg || { cortesias: [], valor: 0, percentual: d.desconto || 0 };
    const previa = await previaDesconto(d, atual, usuario(g.user));
    return NextResponse.json({ registro: reg, legado: !reg && (d.desconto || 0) > 0, migracaoFaltando: !tabela, ajustes, previa });
  } catch (e) { return erro(e); }
}

export async function POST(req: NextRequest) {
  const g = await protegerRota(req, ACESSO);
  if (g.resposta) return g.resposta;
  try {
    const b = await req.json().catch(() => ({}));
    const id = String(b?.id || "").trim();
    if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 });
    const user = usuario(g.user);
    const cortesias: Cortesia[] = Array.isArray(b.cortesias) ? b.cortesias : [];
    const valor = Number(b.valor) || 0;
    const percentual = Number(b.percentual) || 0;

    if (b.acao === "previa") {
      const d = await buscarPPVPorId(id);
      if (!d) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
      return NextResponse.json({ previa: await previaDesconto(d, { cortesias, valor, percentual }, user) });
    }
    if (b.acao === "salvar") {
      const detalhes = await salvarDesconto({ id, cortesias, valor, percentual, motivo: String(b.motivo || ""), user });
      return NextResponse.json({ ok: true, detalhes });
    }
    if (b.acao === "remover") {
      const detalhes = await removerDesconto({ id, user });
      return NextResponse.json({ ok: true, detalhes });
    }
    return NextResponse.json({ error: "ação inválida" }, { status: 400 });
  } catch (e) { return erro(e); }
}
