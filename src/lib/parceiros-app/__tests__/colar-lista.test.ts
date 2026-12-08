import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/parceiros-app/db', () => ({ sql: vi.fn() }));

const { lerLinha } = await import('@/lib/parceiros-app/pecas');

describe('colar lista: formatos de linha', () => {
  it.each([
    ['006016642V91 2', '006016642V91', 2],
    ['006016642V91;2', '006016642V91', 2],
    ['006016642V91 x2', '006016642V91', 2],
    ['006016642V91 - 2 un', '006016642V91', 2],
    ['006016642V91\t3', '006016642V91', 3],
    ['2x 87059S96', '87059S96', 2],
    ['2 un 87059S96', '87059S96', 2],
    ['87059S96', '87059S96', 1],
    ['6075.P22-5155 1,5', '6075.P22-5155', 1.5],
  ])('"%s" → %s × %s', (linha, codigo, qtd) => {
    expect(lerLinha(linha)).toEqual({ codigo, quantidade: qtd });
  });

  it('frase sem código não vira item (vai como "sem código")', () => {
    expect(lerLinha('filtro do hidraulico do 6075')).toBeNull();
    expect(lerLinha('')).toBeNull();
  });
});
