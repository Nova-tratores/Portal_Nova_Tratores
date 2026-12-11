// =============================================
// DESCONTO DO PPV — regras PURAS (navegador e servidor). Plano: docs/ppv-preco-motivo-plano.md
//
// Caso de origem (PPV-0555, 27/11/2026): três filtros de uma revisão foram dados de cortesia
// mudando o preço para R$ 1,00, sem motivo. A Omie/SEFAZ não aceitam peça a R$ 0, então o
// valor das peças dadas vira DESCONTO DISTRIBUÍDO entre todas as peças do pedido: cada uma
// sai com o preço de tabela e um pedaço do desconto, e nenhuma chega a zero.
// =============================================

import { precoDifere } from "./conferencia-precos";

/** Ação explícita (o "acesso total" ao PPV/POS não dá): vender peça abaixo do custo. */
export const ACAO_ABAIXO_CUSTO = "preco_abaixo_custo";
export const PERM_ABAIXO_CUSTO = `ppv:${ACAO_ABAIXO_CUSTO}`;

export function podeAbaixoCusto(isAdmin: boolean, modulos: readonly string[]): boolean {
  return isAdmin || modulos.includes(PERM_ABAIXO_CUSTO);
}

/** Respostas prontas do "por que o desconto / o preço abaixo da tabela?" (o usuário também escreve). */
export const MOTIVOS_DESCONTO = [
  "Cortesia para o cliente",
  "Garantia",
  "Erro nosso (retrabalho)",
  "Combinado na venda da máquina",
  "Negociado com o cliente",
  "Preço da tabela desatualizado",
] as const;

/** Menor valor que uma peça pode ficar, por unidade (a Omie/SEFAZ recusam item a zero). */
export const LIQUIDO_MINIMO_UN = 0.01;

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Peça do pedido com saldo (saídas − devoluções), no preço gravado. */
export interface ItemDesconto {
  codigo: string;
  descricao?: string;
  quantidade: number;
  preco: number;
}

export interface Cortesia { codigo: string; quantidade: number }

/** O que foi dado: peças de cortesia (o valor delas) + um valor em R$ + um % sobre o pedido. */
export interface RegistroDesconto {
  cortesias: Cortesia[];
  valor: number;
  percentual: number;
  motivo: string;
  por?: string;
  em?: string;
}

export function motivoValido(motivo: string | null | undefined): boolean {
  return String(motivo || "").trim().length >= 3;
}

/** Só entram na conta as peças com saldo e preço (a "não cobrada" fica a R$ 0 e fica de fora). */
export function itensDistribuiveis(itens: ItemDesconto[]): ItemDesconto[] {
  return itens.filter((i) => i.quantidade > 0.0005 && i.preco > 0);
}

export function totalDosItens(itens: ItemDesconto[]): number {
  return r2(itensDistribuiveis(itens).reduce((s, i) => s + i.quantidade * i.preco, 0));
}

/** Quanto vale o desconto: cortesias (limitadas ao saldo) + valor + % do total. */
export function valorDoDesconto(itens: ItemDesconto[], reg: Pick<RegistroDesconto, "cortesias" | "valor" | "percentual">) {
  const base = itensDistribuiveis(itens);
  const total = totalDosItens(base);
  let cortesia = 0;
  for (const c of reg.cortesias || []) {
    const it = base.find((i) => i.codigo === c.codigo);
    if (!it) continue;
    cortesia += Math.min(Math.max(0, Number(c.quantidade) || 0), it.quantidade) * it.preco;
  }
  cortesia = r2(cortesia);
  const valor = r2(Math.max(0, Number(reg.valor) || 0));
  const percentual = r2(total * Math.max(0, Number(reg.percentual) || 0) / 100);
  return { total, cortesia, valor, percentual, desconto: r2(cortesia + valor + percentual) };
}

export interface Distribuicao {
  /** desconto em R$ de cada peça (total da linha, não por unidade) */
  porItem: Record<string, number>;
  total: number;
  desconto: number;
  erro?: string;
}

/**
 * Reparte `desconto` entre as peças na proporção do valor de cada uma (qtd × preço).
 * Arredonda por centavo e põe a sobra na peça de maior valor, para a soma bater exata.
 * Recusa se alguma peça ficaria abaixo de R$ 0,01 por unidade (inclui desconto ≥ total).
 */
export function distribuirDesconto(itens: ItemDesconto[], desconto: number): Distribuicao {
  const base = itensDistribuiveis(itens);
  const total = totalDosItens(base);
  const d = r2(Math.max(0, desconto));
  const porItem: Record<string, number> = {};
  if (d <= 0 || !base.length) return { porItem, total, desconto: 0 };
  const erroZero = "O desconto deixaria uma peça a zero, e a Omie não aceita. Para não cobrar nada, use \"não cobrar\" (vai em remessa).";
  if (d >= total) return { porItem, total, desconto: d, erro: erroZero };

  let soma = 0;
  let maior = base[0];
  for (const it of base) {
    const linha = it.quantidade * it.preco;
    const parte = r2(linha * d / total);
    porItem[it.codigo] = r2((porItem[it.codigo] || 0) + parte);
    soma += parte;
    if (linha > maior.quantidade * maior.preco) maior = it;
  }
  const sobra = r2(d - soma);
  if (sobra !== 0) porItem[maior.codigo] = r2(porItem[maior.codigo] + sobra);

  for (const it of base) {
    const liquidoUn = (it.quantidade * it.preco - (porItem[it.codigo] || 0)) / it.quantidade;
    if (liquidoUn < LIQUIDO_MINIMO_UN - 1e-9) return { porItem: {}, total, desconto: d, erro: erroZero };
  }
  return { porItem, total, desconto: d };
}

/**
 * Desconto de cada peça do pedido: pelo registro (com motivo) ou, em pedido antigo sem
 * registro, pelo % gravado no pedido (`desconto_percentual`).
 */
export function descontoDosItens(itens: ItemDesconto[], reg: RegistroDesconto | null, percentualLegado = 0): Distribuicao {
  if (reg) return distribuirDesconto(itens, valorDoDesconto(itens, reg).desconto);
  const total = totalDosItens(itens);
  const perc = Math.max(0, Number(percentualLegado) || 0);
  return distribuirDesconto(itens, r2(total * perc / 100));
}

/** % equivalente, para a coluna antiga `pedidos.desconto_percentual` (valor do PPV, da OS, relatórios). */
export function percentualEquivalente(total: number, desconto: number): number {
  if (!(total > 0) || !(desconto > 0)) return 0;
  return Math.round((desconto / total) * 100 * 1e6) / 1e6;
}

export interface PrecoReferencia { precoCadastro: number | null; custo: number | null }

/** O que um preço unitário (já líquido do desconto) exige: motivo (abaixo da tabela) e permissão (abaixo do custo). */
export function exigenciasDoPreco(precoUn: number, ref: PrecoReferencia) {
  const abaixoTabela = ref.precoCadastro !== null && ref.precoCadastro > 0 && precoUn < ref.precoCadastro && precoDifere(precoUn, ref.precoCadastro);
  const abaixoCusto = ref.custo !== null && ref.custo > 0 && precoUn < ref.custo - 0.005;
  return { abaixoTabela, abaixoCusto, precisaMotivo: abaixoTabela || abaixoCusto };
}

export interface PecaAbaixo {
  codigo: string;
  descricao?: string;
  quantidade: number;
  preco: number;
  liquidoUn: number;
  precoCadastro: number | null;
  custo: number | null;
  abaixoTabela: boolean;
  abaixoCusto: boolean;
}

/** Peças que saem (depois do desconto) abaixo da tabela ou do custo. */
export function pecasAbaixo(itens: ItemDesconto[], porItem: Record<string, number>, refs: Record<string, PrecoReferencia>): PecaAbaixo[] {
  const out: PecaAbaixo[] = [];
  for (const it of itensDistribuiveis(itens)) {
    const liquidoUn = r2((it.quantidade * it.preco - (porItem[it.codigo] || 0)) / it.quantidade);
    const ref = refs[it.codigo] || { precoCadastro: null, custo: null };
    const e = exigenciasDoPreco(liquidoUn, ref);
    if (e.precisaMotivo) out.push({ codigo: it.codigo, descricao: it.descricao, quantidade: it.quantidade, preco: it.preco, liquidoUn, precoCadastro: ref.precoCadastro, custo: ref.custo, abaixoTabela: e.abaixoTabela, abaixoCusto: e.abaixoCusto });
  }
  return out;
}

/** Texto curto do desconto para o histórico do PPV. */
export function resumoDesconto(itens: ItemDesconto[], reg: RegistroDesconto): string {
  const v = valorDoDesconto(itens, reg);
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const partes: string[] = [];
  if (v.cortesia > 0) partes.push(`cortesia de ${reg.cortesias.length} peça(s) ${brl(v.cortesia)}`);
  if (v.valor > 0) partes.push(`valor ${brl(v.valor)}`);
  if (v.percentual > 0) partes.push(`${reg.percentual}% ${brl(v.percentual)}`);
  return `Desconto ${brl(v.desconto)} (${partes.join(" + ") || "zerado"}) distribuído em ${itensDistribuiveis(itens).length} peça(s) — motivo: ${reg.motivo}`;
}
