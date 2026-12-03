import { describe, it, expect } from 'vitest';
import { ehMaquina, ehMaquinaNova, ehPeca, maquinasEmEstoque } from '../familias-maquina';
import { familiaDeMaquina } from '../separar-maquinas';

describe('o que é máquina (regra única)', () => {
  it('famílias de máquina do Omie', () => {
    for (const f of ['Trator Novo', 'Trator Seminovo', 'Roçadeira', 'Pulverizador', 'ATV E UTV', 'Implemento Seminovo', 'TRINCHA']) {
      expect(ehMaquina(f)).toBe(true);
    }
  });

  it('peças, consumo e o que não é para vender ficam fora (ignora maiúscula e acento)', () => {
    for (const f of ['Peças', 'PECAS', 'Agricultura de Precisão', 'agricultura de precisao', '####Requisição####', 'Requisicao', 'KIT REVISÃO', 'Ativo Imobilizado', '.Inativo', 'Sem família']) {
      expect(ehMaquina(f)).toBe(false);
    }
  });

  it('sem família conta como máquina (produto do Dar entrada sem família)', () => {
    expect(ehMaquina('')).toBe(true);
    expect(ehMaquina(null)).toBe(true);
  });

  it('máquina nova = família de máquina com "Novo"', () => {
    expect(ehMaquinaNova('Trator Novo')).toBe(true);
    expect(ehMaquinaNova('Implemento Novo')).toBe(true);
    expect(ehMaquinaNova('Trator Seminovo')).toBe(true); // "Seminovo" também contém "novo" (igual ao filtro antigo *novo*)
    expect(ehMaquinaNova('Roçadeira')).toBe(false);
  });

  it('peça', () => {
    expect(ehPeca('Peças')).toBe(true);
    expect(ehPeca('Trator Novo')).toBe(false);
  });

  it('em estoque = saldo > 0, ativa e família de máquina', () => {
    const lista = [
      { familia_nome: 'Roçadeira', estoque: 1 },
      { familia_nome: 'Roçadeira', estoque: 0 },
      { familia_nome: 'Trator Novo', estoque: -1 },
      { familia_nome: '####Requisição####', estoque: 53.83 },
      { familia_nome: 'Pulverizador', estoque: 1, inativo: true },
    ];
    expect(maquinasEmEstoque(lista)).toEqual([{ familia_nome: 'Roçadeira', estoque: 1 }]);
  });

  it('separar máquinas usa a mesma regra, mas exige família preenchida', () => {
    expect(familiaDeMaquina('Distribuidor')).toBe(true);
    expect(familiaDeMaquina('####Requisição####')).toBe(false);
    expect(familiaDeMaquina('')).toBe(false);
  });
});
