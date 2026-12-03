import { NextRequest, NextResponse } from "next/server";
import { buscarProdutosEnriquecidos, agruparFamilias, buscarPecasPorTipo, autoDistribuir } from "@/lib/visual-estoque/data";
import { protegerRota, type OpcaoAcesso } from "@/lib/ajustes/permissao-server";
import { maquinasEmEstoque, ehPeca } from "@/lib/estoque/familias-maquina";

// Permissão = a da tela que pede cada modo: a Home (dashboard) é temAcesso('consulta-estoque');
// as outras são pode('consulta-estoque', <tela>). Showroom é o modo padrão.
function acessoDoModo(modo: string): OpcaoAcesso[] {
  if (modo === "dashboard") return [{ modulo: "consulta-estoque" }];
  if (modo === "alertas") return [{ modulo: "consulta-estoque", acao: "alertas" }];
  if (modo === "patio") return [{ modulo: "consulta-estoque", acao: "patio" }];
  return [{ modulo: "consulta-estoque", acao: "showroom" }];
}

// "O que é máquina" mora em lib/estoque/familias-maquina.ts (regra única do portal).

export async function GET(req: NextRequest) {
  const conta = req.nextUrl.searchParams.get("conta") || undefined;
  const modo = req.nextUrl.searchParams.get("modo") || "todos";
  const g = await protegerRota(req, acessoDoModo(modo));
  if (g.resposta) return g.resposta;

  try {
    // painel: os tipos das peças são lidos junto e reaproveitam os produtos (antes os ~11,5 mil eram lidos 2x)
    const produtosP = buscarProdutosEnriquecidos(conta);
    const pecasTipoP = modo === "dashboard" ? buscarPecasPorTipo(conta, produtosP) : null;
    const produtos = await produtosP;

    if (modo === "dashboard") {
      // Máquina vs peça é definido pela FAMÍLIA (familia_nome), não por `tipo`
      // ('tipo' é uma característica livre e não confiável). Mesma regra do Pátio.
      const maquinas = maquinasEmEstoque(produtos);
      const familias = agruparFamilias(maquinas);
      const pecasTipo = await pecasTipoP!;

      const totalProdutos = maquinas.length;
      const valorTotalEstoque = maquinas.reduce((s, p) => s + p.valor_estoque, 0);
      const custoCapitalTotal = maquinas.reduce((s, p) => s + p.custo_capital, 0);
      const custoCapitalMes = maquinas.reduce((s, p) => s + p.custo_capital_mes, 0);

      const pecas = produtos.filter(p => ehPeca(p.familia_nome) && p.estoque > 0);
      const qtdPecas = pecas.length;
      const qtdUnidades = pecas.reduce((s, p) => s + p.estoque, 0);
      const valorPecas = pecas.reduce((s, p) => s + p.valor_estoque, 0);

      return NextResponse.json({
        totalProdutos, valorTotalEstoque, custoCapitalTotal, custoCapitalMes,
        familias, pecas: { qtdPecas, qtdUnidades, valor: valorPecas }, pecasTipo,
      });
    }

    if (modo === "alertas") {
      // A tela Alertas só usa estes campos: custo (cmc, valor_estoque, custo_capital…)
      // não sai daqui.
      const enxuto = (p: (typeof produtos)[number]) => ({
        codigo_produto: p.codigo_produto, codigo: p.codigo, descricao: p.descricao,
        familia_nome: p.familia_nome, estoque: p.estoque,
      });
      const semEstoque = produtos.filter(p => p.estoque <= 0 && !p.inativo).map(enxuto);
      const baixoEstoque = produtos.filter(p => p.estoque > 0 && p.estoque <= 5 && !p.inativo).map(enxuto);
      return NextResponse.json({ semEstoque, baixoEstoque });
    }

    if (modo === "patio") {
      // Pátio = SALDO DO OMIE, igual: só entra o que tem estoque > 0 na cópia do Omie.
      // Máquinas em remessa (demonstração) têm saldo 0 no Omie e NÃO aparecem aqui;
      // elas são acompanhadas na tela Remessas (/remessas).
      const maquinas = maquinasEmEstoque(produtos);

      const ambientes: Record<string, typeof maquinas> = {
        patio: [], showroom: [], oficina: [], oficina2: [], barracao: [], fartura: [],
      };
      for (const m of maquinas) {
        // 'showroom' é o padrão para sem ambiente (ou com o antigo 'demonstracao', que saiu do mapa).
        const amb = m.ambiente && ambientes[m.ambiente] ? m.ambiente : "showroom";
        ambientes[amb].push(m);
      }

      // Distribui posições automáticas por ambiente para quem não tem pos salvo.
      for (const amb of Object.keys(ambientes)) autoDistribuir(ambientes[amb]);

      const familias = agruparFamilias(maquinas);
      return NextResponse.json({ ambientes, familias, total: maquinas.length });
    }

    // showroom: todos com filtros client-side
    return NextResponse.json(produtos.filter(p => !p.inativo));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ erro: msg }, { status: 500 });
  }
}
