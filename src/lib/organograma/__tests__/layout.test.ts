import { describe, it, expect } from 'vitest';
import { layoutAutomatico, posicoesFinais, ligacoes, caminhoLinha, naGrade, CARTAO_L, CARTAO_A } from '../layout';
import type { NoOrg, PessoaOrg } from '../arvore';

const p = (chave: string): PessoaOrg => ({ chave, nome: chave, foto: null, cargo: null, setor: null, empresa: null, origem: 'portal', papeis: [], pratica: [] });
const no = (chave: string, filhos: NoOrg[] = []): NoOrg => ({ pessoa: p(chave), filhos });

// topo → [chefe (com 2 folhas), folha1, folha2]
const arvore = [no('t', [no('c', [no('a'), no('b')]), no('f1'), no('f2')])];

describe('layoutAutomatico', () => {
  const pos = layoutAutomatico(arvore);
  it('põe todo mundo na tela, filhos abaixo do chefe', () => {
    expect([...pos.keys()].sort()).toEqual(['a', 'b', 'c', 'f1', 'f2', 't']);
    expect(pos.get('c')!.y).toBeGreaterThan(pos.get('t')!.y + CARTAO_A);
  });
  it('quem não tem equipe fica empilhado na mesma coluna', () => {
    expect(pos.get('f1')!.x).toBe(pos.get('f2')!.x);
    expect(pos.get('f2')!.y).toBeGreaterThan(pos.get('f1')!.y);
    expect(pos.get('a')!.x).toBe(pos.get('b')!.x);
  });
  it('chefe e pilha lado a lado, sem se sobrepor', () => {
    expect(pos.get('f1')!.x).toBeGreaterThanOrEqual(pos.get('c')!.x + CARTAO_L);
  });
});

describe('posicoesFinais e ligacoes', () => {
  it('posição salva vence a automática', () => {
    const auto = layoutAutomatico(arvore);
    const fim = posicoesFinais(auto, new Map([['a', { x: 900, y: 40 }]]));
    expect(fim.get('a')).toEqual({ x: 900, y: 40 });
    expect(fim.get('b')).toEqual(auto.get('b'));
  });
  it('uma linha por pessoa com chefe', () => {
    expect(ligacoes(arvore)).toHaveLength(5);
  });
});

describe('caminhoLinha e naGrade', () => {
  it('chefe acima: sai de baixo e entra por cima', () => {
    expect(caminhoLinha({ x: 0, y: 0 }, { x: 300, y: 300 })).toBe(`M${CARTAO_L / 2},${CARTAO_A} V${CARTAO_A + 26} H${300 + CARTAO_L / 2} V300`);
  });
  it('pessoa ao lado: liga pelas laterais', () => {
    expect(caminhoLinha({ x: 0, y: 0 }, { x: 400, y: 0 })).toMatch(/^M210,/);
  });
  it('grade de 10 px e sem coordenada negativa', () => {
    expect(naGrade({ x: 123.4, y: -8 })).toEqual({ x: 120, y: 0 });
  });
});
