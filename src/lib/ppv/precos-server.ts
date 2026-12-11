// Leitura do preço de venda (Produtos_Completos) e do custo (produtos.cmc) das peças — servidor.
// Usada pela conferência de preço (/api/ppv/conferir-precos), pelo desconto com motivo e pela
// troca de preço do item (motivo abaixo da tabela / permissão abaixo do custo).
import { supabase } from "@/lib/estoque/supabase";
import {
  conferirPrecos, contaDaLinha, contaDoItemPPV, variantesCodigo,
  type CustoCadastro, type ItemParaConferir, type PrecoCadastro, type ContaPreco,
} from "./conferencia-precos";
import type { PrecoReferencia } from "./desconto-regras";

export async function carregarCadastroECusto(codigosBase: string[]): Promise<{ cadastro: PrecoCadastro[]; custos: CustoCadastro[] }> {
  // com as grafias sem/com zeros na frente (código colado do Excel perde os zeros)
  const codigos = [...new Set(codigosBase.flatMap((c) => variantesCodigo(c)))];
  const lotes: string[][] = [];
  for (let i = 0; i < codigos.length; i += 150) lotes.push(codigos.slice(i, i + 150));
  const respostas = await Promise.all(lotes.map((lote) => Promise.all([
    supabase.from("Produtos_Completos").select("Codigo_Produto, Descricao_Produto, Preco_Venda, Empresa, conta_omie").in("Codigo_Produto", lote),
    supabase.from("produtos").select("codigo, cmc, conta_omie").in("codigo", lote),
  ])));
  for (const [c, u] of respostas) {
    if (c.error) console.error(`[precos-server] cadastro: ${c.error.message}`);
    if (u.error) console.error(`[precos-server] custo: ${u.error.message}`);
  }
  const cadastro: PrecoCadastro[] = respostas.flatMap(([c]) => c.data || []).map((l) => ({
    codigo: String(l.Codigo_Produto),
    conta: contaDaLinha(l.conta_omie, l.Empresa),
    preco: Number(l.Preco_Venda) || 0,
    descricao: String(l.Descricao_Produto || ""),
  }));
  const custos: CustoCadastro[] = respostas.flatMap(([, c]) => c.data || []).map((l) => ({
    codigo: String(l.codigo),
    conta: contaDaLinha(l.conta_omie, ""),
    cmc: Number(l.cmc) || 0,
  }));
  return { cadastro, custos };
}

/** Preço de tabela e custo de cada peça, na empresa dela (item do PPV: "Primária/Castro" = CASTRO). */
export async function referenciasDePreco(itens: { codigo: string; empresa?: string | null; conta?: ContaPreco | null }[]): Promise<Record<string, PrecoReferencia>> {
  if (!itens.length) return {};
  const { cadastro, custos } = await carregarCadastroECusto(itens.map((i) => i.codigo));
  const paraConferir: ItemParaConferir[] = itens.map((i) => ({ codigo: i.codigo, preco: 0, quantidade: 1, conta: i.conta ?? contaDoItemPPV(i.empresa) }));
  const r = conferirPrecos(paraConferir, cadastro, custos);
  const out: Record<string, PrecoReferencia> = {};
  for (const it of r.itens) out[it.codigo] = { precoCadastro: it.precoCadastro, custo: it.custo };
  return out;
}
