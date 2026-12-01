import { describe, it, expect, vi } from 'vitest';
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
import {
  parseValor, formatBRL, totaisItens, cabecalhoDosItens, itemDoFormulario, itemDoCatalogo, itemVazio, conferirItens,
} from '../itens';

describe('parseValor / formatBRL', () => {
  it('lê os dois formatos do Valor_Total', () => {
    expect(parseValor('17.500,00')).toBe(17500);
    expect(parseValor('15500.00')).toBe(15500);
    expect(parseValor('R$ 1.234,56')).toBe(1234.56);
    expect(parseValor('')).toBe(0);
  });
  it('formata em reais (o PDF usava o texto cru: "R$ 15500.00")', () => {
    expect(formatBRL('15500.00')).toBe('15.500,00');
  });
});

describe('totaisItens', () => {
  const trator = { ...itemVazio('trator'), modelo: 'JIVO', qtd: 2, valor_unit: 100000, desconto_unit: 5000, custo_unit: 80000 };
  const impl = { ...itemVazio('implemento'), modelo: 'Grade', qtd: 1, valor_unit: '20000', desconto_unit: 0, custo_unit: null };
  it('soma bruto, desconto, líquido e margem', () => {
    const t = totaisItens([trator, impl]);
    expect(t.bruto).toBe(220000);
    expect(t.desconto).toBe(10000);
    expect(t.liquido).toBe(210000);
    expect(t.custo).toBe(160000);       // só o item com custo
    expect(t.margem).toBe(50000);
    expect(t.qtd).toBe(3);
  });
  it('sem custo em nenhum item = margem desconhecida (null), não zero', () => {
    expect(totaisItens([impl]).margem).toBeNull();
  });
});

describe('cabecalhoDosItens', () => {
  it('1º item manda na ficha; total vai como texto "0000.00"', () => {
    const t = { ...itemVazio('trator'), marca: 'Mahindra', modelo: 'JIVO 245', specs: { motor: '24cv' }, qtd: 1, valor_unit: 86000 };
    const i = { ...itemVazio('implemento'), marca: 'Tatu', modelo: 'Grade', qtd: 1, valor_unit: 14000 };
    const c = cabecalhoDosItens([t, i]);
    expect(c.Valor_Total).toBe('100000.00');
    expect(c.Modelo).toBe('JIVO 245 + Grade');
    expect(c.Marca).toBe('Mahindra +1');
    expect(c.motor_trator).toBe('24cv');
    expect(c.motor_auto).toBeNull();
    expect(c.tipo).toBe('trator');
  });
});

describe('itemDoFormulario (proposta antiga sem itens)', () => {
  it('divide o total pela quantidade e puxa a ficha do trator', () => {
    const it = itemDoFormulario({ Marca: 'Mahindra', Modelo: '6075', Valor_Total: '178.000,00', Qtd_Eqp: '2', motor_trator: 'X', trasmissao_tras_trator: 'Y' });
    expect(it.tipo).toBe('trator');
    expect(it.valor_unit).toBe(89000);
    expect(it.qtd).toBe(2);
    expect(it.specs).toEqual({ motor: 'X', transmissao_tras: 'Y' });
  });
});

describe('itemDoCatalogo', () => {
  it('mapeia as colunas do cad_trator (nomes com erro de digitação) e mantém o preço', () => {
    const base = { ...itemVazio('trator'), valor_unit: 50000 };
    const it = itemDoCatalogo('trator', { id: 7, marca: 'M', modelo: 'Z', trasmissao_tras: 'T', oleo_trasmissao: 'O', 'finame/ncm': '123' }, base);
    expect(it.specs).toEqual({ transmissao_tras: 'T', oleo_transmissao: 'O' });
    expect(it.cad_trator_id).toBe(7);
    expect(it.finame_ncm).toBe('123');
    expect(it.valor_unit).toBe(50000);
  });
});

describe('conferirItens', () => {
  it('exige modelo e valor, e desconto não pode passar do valor', () => {
    expect(conferirItens([itemVazio()])).toEqual(['Falta o modelo.', 'Falta o valor.']);
    expect(conferirItens([{ ...itemVazio(), modelo: 'A', valor_unit: 10, desconto_unit: 20 }])).toEqual(['Desconto maior que o valor.']);
  });
});
