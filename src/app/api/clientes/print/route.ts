import { NextRequest, NextResponse } from "next/server";
import { renderOS, renderPV, e } from "@/lib/omie/os-print";
import { contaOmie } from "@/lib/omie/contas";
import { omie } from "@/lib/omie/porta";
import { protegerRota } from "@/lib/ajustes/permissao-server";

// PDF OFICIAL do Omie (osdocs/dfedocs) — em vez da versão refeita no portal:
//   os → /servicos/osdocs/  · ObterOS       { nIdOs }  → cPdfOs
//   pv → /produtos/dfedocs/ · ObterPedVenda { nIdPed } → cPdfPed
// Se o Omie falhar (ou ?refeita=1), cai na reconstrução antiga (renderOS/renderPV).
async function pdfOficialOmie(tipo: string, cod: number, empresa: string): Promise<string | null> {
  const acc = contaOmie(empresa);
  if (!acc.key || !acc.secret) return null;
  const ep = tipo === "os" ? "/servicos/osdocs/" : "/produtos/dfedocs/";
  const call = tipo === "os" ? "ObterOS" : "ObterPedVenda";
  const param = tipo === "os" ? { nIdOs: cod } : { nIdPed: cod };
  try {
    const data: any = await omie({ appKey: acc.key, appSecret: acc.secret, rotulo: empresa }, ep, call, param, { lancarFault: false });
    if (data?.faultstring || data?.status === "error") return null;
    const url = String(data?.cPdfOs || data?.cPdfPed || "");
    return url || null;
  } catch { return null; }
}

// ====================== ROUTE ======================
export async function GET(req: NextRequest) {
  // Telas que mostram a OS/PV da Omie: Pasta Clientes, Feedbacks (cockpit e janelas),
  // Dashboard de Vendas, Mecânicos (ficha do técnico), POS e PPV. Os links abrem
  // pelo visualizador ou pelo LinksComLogin, ambos com o token.
  const g = await protegerRota(req, [
    { modulo: "clientes" }, { modulo: "feedbacks" }, { modulo: "estoque", acao: "dashboard" },
    { modulo: "mecanicos" }, { modulo: "pos" }, { modulo: "ppv" }, { modulo: "pedidos-maquinas" },
  ]);
  if (g.resposta) return g.resposta;
  const tipo = req.nextUrl.searchParams.get("tipo");
  const cod = req.nextUrl.searchParams.get("cod");
  const empresa = req.nextUrl.searchParams.get("empresa") || "Nova Tratores";
  const forcarRefeita = req.nextUrl.searchParams.get("refeita") === "1";
  // embed=1 → visualizador do portal: entrega o PDF pela mesma origem em vez de
  // redirecionar pra Omie (o navegador bloqueia o fetch que redireciona pra outro site)
  const embed = req.nextUrl.searchParams.get("embed") === "1";

  if (!tipo || !cod) {
    return NextResponse.json({ error: "?tipo=os&cod=COD_OS&empresa=X ou ?tipo=pv&cod=COD_PEDIDO&empresa=X" }, { status: 400 });
  }

  // 1º: o documento OFICIAL do Omie (mesmo layout que sai de dentro do Omie)
  if (!forcarRefeita && (tipo === "os" || tipo === "pv")) {
    const oficial = await pdfOficialOmie(tipo, Number(cod), empresa);
    if (oficial && embed) {
      try {
        const r = await fetch(oficial, { cache: "no-store" });
        const buf = Buffer.from(await r.arrayBuffer());
        if (r.ok && buf.subarray(0, 5).toString("latin1") === "%PDF-") {
          return new NextResponse(new Uint8Array(buf), {
            headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${tipo.toUpperCase()}-${cod}.pdf"` },
          });
        }
      } catch { /* cai na versão refeita */ }
    } else if (oficial) return NextResponse.redirect(oficial, 302);
  }

  // 2º (fallback): a versão reconstruída no portal
  try {
    let html: string;
    if (tipo === "os") html = await renderOS(Number(cod), empresa);
    else if (tipo === "pv") html = await renderPV(Number(cod), empresa);
    else return NextResponse.json({ error: "tipo: os ou pv" }, { status: 400 });
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new NextResponse(`<h1>Erro</h1><pre>${e(msg)}</pre>`, { status: 500, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}
