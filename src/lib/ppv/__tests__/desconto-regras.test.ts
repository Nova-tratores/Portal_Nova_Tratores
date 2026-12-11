import { describe, it, expect } from "vitest";
import {
  distribuirDesconto, valorDoDesconto, descontoDosItens, percentualEquivalente,
  exigenciasDoPreco, pecasAbaixo, podeAbaixoCusto, motivoValido, type ItemDesconto,
} from "../desconto-regras";

// PPV-0555 (revisão 900 h, 27/11/2026) no preço de tabela
const PPV0555: ItemDesconto[] = [
  { codigo: "RP-006044919V01", descricao: "FILTRO DE COMBUSTIVEL", quantidade: 1, preco: 120 },
  { codigo: "RP-008021539N01", descricao: "FILTRO DE AR PRIMARIO", quantidade: 1, preco: 280 },
  { codigo: "RP-008021540N01", descricao: "FILTRO DE AR SECUNDARIO", quantidade: 1, preco: 260 },
  { codigo: "RP-006042865J91", descricao: "FILTRO DE OLEO", quantidade: 1, preco: 60 },
  { codigo: "RP-000013427P04", descricao: "FILTRO DE SUCCAO", quantidade: 1, preco: 270 },
];
const soma = (o: Record<string, number>) => Math.round(Object.values(o).reduce((s, v) => s + v, 0) * 100) / 100;

describe("desconto distribuído", () => {
  it("cortesia de 3 filtros do PPV-0555 vira R$ 450 repartido sem zerar peça", () => {
    const v = valorDoDesconto(PPV0555, { cortesias: [
      { codigo: "RP-006044919V01", quantidade: 1 }, { codigo: "RP-006042865J91", quantidade: 1 }, { codigo: "RP-000013427P04", quantidade: 1 },
    ], valor: 0, percentual: 0 });
    expect(v.total).toBe(990);
    expect(v.desconto).toBe(450);
    const d = distribuirDesconto(PPV0555, v.desconto);
    expect(d.erro).toBeUndefined();
    expect(soma(d.porItem)).toBe(450);
    expect(120 - d.porItem["RP-006044919V01"]).toBeCloseTo(65.45, 2);
    expect(280 - d.porItem["RP-008021539N01"]).toBeCloseTo(152.73, 1);
    for (const it of PPV0555) expect(it.preco - d.porItem[it.codigo]).toBeGreaterThan(0);
  });

  it("soma bate no centavo com dízima (sobra na peça de maior valor)", () => {
    const itens: ItemDesconto[] = [{ codigo: "A", quantidade: 3, preco: 10 }, { codigo: "B", quantidade: 1, preco: 10 }, { codigo: "C", quantidade: 1, preco: 10 }];
    const d = distribuirDesconto(itens, 10);
    expect(soma(d.porItem)).toBe(10);
  });

  it("recusa desconto que zera o pedido ou uma peça", () => {
    expect(distribuirDesconto(PPV0555, 990).erro).toMatch(/zero/);
    expect(distribuirDesconto(PPV0555, 989.99).erro).toMatch(/zero/);
    expect(distribuirDesconto(PPV0555, 900).erro).toBeUndefined();
  });

  it("peça não cobrada (preço 0) e devolvida (saldo 0) ficam de fora", () => {
    const itens: ItemDesconto[] = [{ codigo: "A", quantidade: 1, preco: 100 }, { codigo: "B", quantidade: 1, preco: 0 }, { codigo: "C", quantidade: 0, preco: 50 }];
    const d = distribuirDesconto(itens, 10);
    expect(d.porItem).toEqual({ A: 10 });
  });

  it("cortesia não passa do saldo da peça", () => {
    const v = valorDoDesconto([{ codigo: "A", quantidade: 2, preco: 50 }, { codigo: "B", quantidade: 1, preco: 100 }], { cortesias: [{ codigo: "A", quantidade: 5 }], valor: 0, percentual: 0 });
    expect(v.cortesia).toBe(100);
  });

  it("pedido antigo sem registro usa o % gravado", () => {
    const itens: ItemDesconto[] = [{ codigo: "A", quantidade: 1, preco: 55 }, { codigo: "B", quantidade: 1, preco: 3600 }];
    const d = descontoDosItens(itens, null, 5);
    expect(d.porItem.A).toBe(2.75);
    expect(d.porItem.B).toBe(180);
  });

  it("% equivalente para a coluna antiga", () => {
    expect(percentualEquivalente(990, 450)).toBeCloseTo(45.454545, 5);
    expect(percentualEquivalente(0, 10)).toBe(0);
  });
});

describe("preço abaixo da tabela/custo", () => {
  it("motivo abaixo da tabela, permissão abaixo do custo", () => {
    expect(exigenciasDoPreco(120, { precoCadastro: 120, custo: 70 }).precisaMotivo).toBe(false);
    expect(exigenciasDoPreco(119.5, { precoCadastro: 120, custo: 70 }).precisaMotivo).toBe(false); // tolerância 1%
    expect(exigenciasDoPreco(100, { precoCadastro: 120, custo: 70 })).toMatchObject({ abaixoTabela: true, abaixoCusto: false });
    expect(exigenciasDoPreco(1, { precoCadastro: 120, custo: 70 })).toMatchObject({ abaixoTabela: true, abaixoCusto: true });
    expect(exigenciasDoPreco(150, { precoCadastro: 120, custo: 70 }).precisaMotivo).toBe(false);
    expect(exigenciasDoPreco(50, { precoCadastro: null, custo: null }).precisaMotivo).toBe(false);
  });

  it("lista as peças que saem abaixo depois do desconto", () => {
    const d = distribuirDesconto(PPV0555, 450);
    const abaixo = pecasAbaixo(PPV0555, d.porItem, { "RP-008021539N01": { precoCadastro: 280, custo: 450.92 } });
    expect(abaixo).toHaveLength(1);
    expect(abaixo[0]).toMatchObject({ codigo: "RP-008021539N01", abaixoTabela: true, abaixoCusto: true });
  });

  it("permissão e motivo", () => {
    expect(podeAbaixoCusto(false, ["ppv"])).toBe(false);
    expect(podeAbaixoCusto(false, ["ppv:preco_abaixo_custo"])).toBe(true);
    expect(podeAbaixoCusto(true, [])).toBe(true);
    expect(motivoValido("  ")).toBe(false);
    expect(motivoValido("Cortesia")).toBe(true);
  });
});
