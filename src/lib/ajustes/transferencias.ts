/* eslint-disable @typescript-eslint/no-explicit-any */
// ============================================================================
// Movimentos de estoque entre as duas empresas do grupo (Nova ↔ Castro).
//
// Caso comum (verificado 30/11/2026): a máquina fica numa empresa (demonstração,
// estoque), a outra "compra" dela pelo custo e revende ao cliente no mesmo dia.
// Cada Omie cadastra a máquina com um código próprio, então a movimentação de
// uma empresa mostra só metade da história. Aqui marcamos o movimento que é com
// a outra empresa e achamos o produto correspondente lá pela chave da NF-e:
//   - saída para a irmã  → recebimento da irmã com a mesma chave → item
//   - entrada da irmã    → NF de saída da irmã com a mesma chave → pedido →
//                          vendas_itens; sem pedido (remessa), pelo código do item
// ============================================================================

import type { Conta } from './conta';
import { supabase } from './supabase';
import {
  CNPJ_EMPRESA, NOME_EMPRESA, outraEmpresa, escolherItem, dig, semZeros,
  type ItemCandidato, type ProdutoRef, type TransferenciaRef,
} from './transferencias-regras';

export { CNPJ_EMPRESA, outraEmpresa, escolherItem };
export type { ItemCandidato, ProdutoRef, TransferenciaRef };

/** Movimento como vem da Omie (obterMovimentosProduto) — só o que usamos. */
interface MovBruto {
  idDoc?: unknown; idRecebimento?: unknown; numDoc?: unknown;
  qtdeEntrada?: number | null; qtdeSaida?: number | null;
}
/** Movimento já montado (MovimentoProduto) — só o que lemos/gravamos. */
interface MovMontado {
  clienteFornecedor: string | null;
  valorVendaTotal: number | null;
  transferencia?: TransferenciaRef | null;
}

interface Pendente {
  i: number;
  sentido: 'entrada' | 'saida';
  chave: string | null;
  numDoc: string;
  alvo: { codigo?: string | null; qtd?: number | null; valor?: number | null; descricao?: string | null };
  codigoItemNota: string | null; // código do item na nota (entrada), p/ o fallback
}

/**
 * Marca em `out[i].transferencia` os movimentos com a outra empresa do grupo.
 * Best-effort: qualquer falha deixa o movimento como estava.
 */
export async function marcarTransferencias(
  conta: Conta,
  idProd: number,
  produto: { codigo: string | null; descricao: string | null },
  brutos: MovBruto[],
  out: MovMontado[],
): Promise<void> {
  const outra = outraEmpresa(conta);
  const cnpjOutra = CNPJ_EMPRESA[outra];

  // notas deste lado (pelo nCodNF do movimento) e recebimentos (entradas)
  const idsDoc = [...new Set(brutos.map((m) => Number(m.idDoc)).filter((n) => n > 0))];
  const notaPorId: Record<string, { doc: string; chave: string | null }> = {};
  if (idsDoc.length > 0) {
    const { data } = await supabase.from('notas_fiscais_docs').select('n_cod_nf,parte_doc,chave_nfe')
      .eq('conta_omie', conta).in('n_cod_nf', idsDoc.slice(0, 500));
    for (const r of (data || []) as any[]) notaPorId[String(r.n_cod_nf)] = { doc: dig(r.parte_doc), chave: r.chave_nfe || null };
  }
  const idsReceb = [...new Set(brutos.map((m) => Number(m.idRecebimento)).filter((n) => n > 0))];
  const recPorId: Record<string, { cnpj: string; chave: string | null; produtos: any[] }> = {};
  if (idsReceb.length > 0) {
    const { data } = await supabase.from('recebimentos_nfe').select('id_receb,fornecedor_cnpj,chave_nfe,produtos')
      .eq('conta_omie', conta.toLowerCase()).in('id_receb', idsReceb.slice(0, 500));
    for (const r of (data || []) as any[]) {
      recPorId[String(r.id_receb)] = { cnpj: dig(r.fornecedor_cnpj), chave: r.chave_nfe || null, produtos: Array.isArray(r.produtos) ? r.produtos : [] };
    }
  }

  const pendentes: Pendente[] = [];
  brutos.forEach((m, i) => {
    const nota = notaPorId[String(Number(m.idDoc))];
    const rec = recPorId[String(Number(m.idRecebimento))];
    const ehOutra = nota?.doc === cnpjOutra || rec?.cnpj === cnpjOutra
      || NOME_EMPRESA[outra].test(out[i]?.clienteFornecedor || '');
    if (!ehOutra) return;
    const entrada = Math.abs(Number(m.qtdeEntrada) || 0) > 0;
    const qtd = Math.abs(Number(entrada ? m.qtdeEntrada : m.qtdeSaida) || 0) || null;
    const item = rec?.produtos.find((p: any) => Number(p.nCodProduto) === idProd) || null;
    pendentes.push({
      i,
      sentido: entrada ? 'entrada' : 'saida',
      chave: rec?.chave || nota?.chave || null,
      numDoc: semZeros(m.numDoc),
      alvo: entrada
        ? { codigo: item?.cCodigo ?? null, qtd: item?.nQtde ?? qtd, valor: item?.vTotal ?? null, descricao: item?.cDescricao ?? produto.descricao }
        : { codigo: produto.codigo, qtd, valor: out[i]?.valorVendaTotal ?? null, descricao: produto.descricao },
      codigoItemNota: item?.cCodigo ? String(item.cCodigo) : null,
    });
  });
  if (pendentes.length === 0) return;

  // saída sem chave (nota não indexada pelo nCodNF): tenta pelo nº da NF
  const semChave = pendentes.filter((p) => !p.chave && p.sentido === 'saida' && p.numDoc);
  if (semChave.length > 0) {
    const { data } = await supabase.from('notas_fiscais_docs').select('numero,chave_nfe')
      .eq('conta_omie', conta).eq('tipo', 'saida_produto').eq('parte_doc', cnpjOutra)
      .in('numero', [...new Set(semChave.map((p) => p.numDoc))]);
    const porNum: Record<string, string> = {};
    for (const r of (data || []) as any[]) if (r.chave_nfe) porNum[semZeros(r.numero)] = r.chave_nfe;
    for (const p of semChave) p.chave = porNum[p.numDoc] || null;
  }

  const escolhido: Record<number, number> = {}; // índice do movimento -> codigo_produto na outra empresa

  // 1) saída para a outra empresa: o recebimento dela com a mesma chave
  const chavesSaida = [...new Set(pendentes.filter((p) => p.sentido === 'saida' && p.chave).map((p) => p.chave as string))];
  if (chavesSaida.length > 0) {
    const { data } = await supabase.from('recebimentos_nfe').select('chave_nfe,produtos')
      .eq('conta_omie', outra.toLowerCase()).in('chave_nfe', chavesSaida);
    const itensPorChave: Record<string, ItemCandidato[]> = {};
    for (const r of (data || []) as any[]) {
      itensPorChave[r.chave_nfe] = (Array.isArray(r.produtos) ? r.produtos : []).map((p: any) => ({
        codigoProduto: Number(p.nCodProduto) || 0, codigo: p.cCodigo ?? null, descricao: p.cDescricao ?? null,
        qtd: p.nQtde ?? null, valor: p.vTotal ?? null,
      }));
    }
    for (const p of pendentes) {
      if (p.sentido !== 'saida' || !p.chave) continue;
      const it = escolherItem(itensPorChave[p.chave] || [], p.alvo);
      if (it) escolhido[p.i] = it.codigoProduto;
    }
  }

  // 2) entrada vinda da outra empresa: NF de saída dela -> pedido -> itens vendidos
  const entradas = pendentes.filter((p) => p.sentido === 'entrada');
  const chavesEntrada = [...new Set(entradas.filter((p) => p.chave).map((p) => p.chave as string))];
  if (chavesEntrada.length > 0) {
    const { data: notas } = await supabase.from('notas_fiscais_docs').select('chave_nfe,pedido_num')
      .eq('conta_omie', outra).eq('tipo', 'saida_produto').in('chave_nfe', chavesEntrada);
    const pedidoPorChave: Record<string, string> = {};
    for (const r of (notas || []) as any[]) if (r.pedido_num) pedidoPorChave[r.chave_nfe] = semZeros(r.pedido_num);
    const pedidos = [...new Set(Object.values(pedidoPorChave))];
    const itensPorPedido: Record<string, ItemCandidato[]> = {};
    if (pedidos.length > 0) {
      const variantes = pedidos.flatMap((k) => [k, k.padStart(9, '0'), k.padStart(15, '0')]);
      const { data: vi } = await supabase.from('vendas_itens')
        .select('numero_pedido,codigo_produto,descricao,quantidade,valor_total')
        .eq('conta_omie', outra).in('numero_pedido', variantes);
      for (const v of (vi || []) as any[]) {
        const k = semZeros(v.numero_pedido);
        (itensPorPedido[k] ||= []).push({
          codigoProduto: Number(v.codigo_produto) || 0, descricao: v.descricao ?? null,
          qtd: v.quantidade ?? null, valor: v.valor_total ?? null,
        });
      }
    }
    for (const p of entradas) {
      const ped = p.chave ? pedidoPorChave[p.chave] : undefined;
      const it = ped ? escolherItem(itensPorPedido[ped] || [], { ...p.alvo, codigo: null }) : null;
      if (it) escolhido[p.i] = it.codigoProduto;
    }
  }

  // 3) entrada sem pedido (remessa de demonstração etc.): pelo código do item na nota
  for (const p of entradas.slice(0, 20)) {
    if (escolhido[p.i] || !p.codigoItemNota) continue;
    const c = p.codigoItemNota.trim();
    if (c.length < 4) continue;
    const { data } = await supabase.from('produtos').select('codigo_produto,codigo')
      .eq('conta_omie', outra.toLowerCase()).ilike('codigo', `%${c.replace(/[%_]/g, '')}`).limit(3);
    const cand = ((data || []) as any[]).map((r) => ({ codigoProduto: Number(r.codigo_produto) || 0, codigo: r.codigo }));
    const it = escolherItem(cand, { codigo: c });
    if (it && cand.length >= 1) escolhido[p.i] = it.codigoProduto;
  }

  // 4) o que sobrou (ex.: demonstração mandada para a outra empresa, que não dá
  //    entrada lá): o mesmo código de produto no cadastro da outra empresa
  const restantes = pendentes.filter((p) => !escolhido[p.i]);
  const codProprio = (produto.codigo || '').trim();
  if (restantes.length > 0 && codProprio.length >= 4) {
    const { data } = await supabase.from('produtos').select('codigo_produto')
      .eq('conta_omie', outra.toLowerCase()).eq('codigo', codProprio).limit(2);
    const rows = (data || []) as any[];
    if (rows.length === 1) for (const p of restantes) escolhido[p.i] = Number(rows[0].codigo_produto);
  }

  // cadastro dos produtos achados na outra empresa
  const ids = [...new Set(Object.values(escolhido))];
  const cadastro: Record<string, ProdutoRef> = {};
  if (ids.length > 0) {
    const { data } = await supabase.from('produtos').select('codigo_produto,codigo,descricao')
      .eq('conta_omie', outra.toLowerCase()).in('codigo_produto', ids.map(String));
    for (const r of (data || []) as any[]) {
      cadastro[String(r.codigo_produto)] = { codigoProduto: Number(r.codigo_produto), codigo: r.codigo ?? null, descricao: r.descricao ?? null };
    }
  }

  for (const p of pendentes) {
    const id = escolhido[p.i];
    out[p.i].transferencia = {
      outraConta: outra,
      sentido: p.sentido,
      outroProduto: id ? (cadastro[String(id)] || { codigoProduto: id, codigo: null, descricao: null }) : null,
    };
  }
}
