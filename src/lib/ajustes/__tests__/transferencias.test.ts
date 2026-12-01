import { describe, expect, it } from 'vitest';
import { escolherItem, outraEmpresa } from '../transferencias-regras';

describe('escolherItem (mesmo item na outra empresa)', () => {
  it('item único: é ele', () => {
    expect(escolherItem([{ codigoProduto: 5 }], {})?.codigoProduto).toBe(5);
  });

  it('ignora item sem produto (nCodProduto 0)', () => {
    expect(escolherItem([{ codigoProduto: 0 }], {})).toBeNull();
  });

  it('código que termina no outro (usa.pulv804406 × 804406)', () => {
    const it = escolherItem(
      [{ codigoProduto: 1, codigo: 'usa.pulv804406' }, { codigoProduto: 2, codigo: 'usa.pulv999999' }],
      { codigo: '804406' },
    );
    expect(it?.codigoProduto).toBe(1);
  });

  it('sem código: mesma quantidade e valor', () => {
    const it = escolherItem(
      [{ codigoProduto: 1, qtd: 1, valor: 13445 }, { codigoProduto: 2, qtd: 1, valor: 19650 }],
      { qtd: 1, valor: 19650 },
    );
    expect(it?.codigoProduto).toBe(2);
  });

  it('pela descrição, só sem empate', () => {
    const itens = [
      { codigoProduto: 1, descricao: 'CARRETA HIDRAULICA 5T RD' },
      { codigoProduto: 2, descricao: 'ROCADEIRA KD172 (RMB) 32880' },
    ];
    expect(escolherItem(itens, { descricao: 'ROÇADEIRA KD172 série 32880' })?.codigoProduto).toBe(2);
    expect(escolherItem([{ codigoProduto: 1, descricao: 'A B' }, { codigoProduto: 2, descricao: 'A B' }], { descricao: 'XYZ' })).toBeNull();
  });

  it('outraEmpresa', () => {
    expect(outraEmpresa('NOVA')).toBe('CASTRO');
    expect(outraEmpresa('CASTRO')).toBe('NOVA');
  });
});
