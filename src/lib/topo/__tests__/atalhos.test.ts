import { describe, expect, it } from 'vitest';
import { normalizarPref, pesoPorItem, idsDoTopo, alternarFavorito, moverFavorito, MAX_FAVORITOS, PREF_PADRAO, favDaUrl, podeAbrirUrl, renomearFavorito } from '../atalhos';

const itens = [
  { id: 'dashboard', href: '/dashboard' },
  { id: 'estoque', href: '/estoque' },
  { id: 'notas', href: '/estoque/notas-entrada' },
  { id: 'ppv', href: '/ppv' },
  { id: 'pos', href: '/pos' },
];

describe('atalhos do topo', () => {
  it('normaliza o que vem do banco', () => {
    expect(normalizarPref(null)).toEqual(PREF_PADRAO);
    expect(normalizarPref({ modo: 'favoritos', favoritos: ['ppv', 'ppv', '', 3] })).toEqual({ modo: 'favoritos', favoritos: ['ppv', '3'] });
    expect(normalizarPref({ modo: 'xx', favoritos: 'ppv' })).toEqual(PREF_PADRAO);
    expect(normalizarPref({ favoritos: Array.from({ length: 30 }, (_, i) => `m${i}`) }).favoritos).toHaveLength(MAX_FAVORITOS);
  });

  it('peso vai para a rota mais específica', () => {
    const p = pesoPorItem([{ rota: '/estoque/notas-entrada', peso: 5 }, { rota: '/estoque/dashboard', peso: 2 }, { rota: '/ppv', peso: 1 }, { rota: '/dashboard', peso: 9 }], itens);
    expect(p.get('notas')).toBe(5);
    expect(p.get('estoque')).toBe(2);
    expect(p.get('ppv')).toBe(1);
    expect(p.has('dashboard')).toBe(false);
  });

  it('mais usados: ordem por peso, sem dashboard', () => {
    expect(idsDoTopo(itens, PREF_PADRAO, { pos: 1, ppv: 4, dashboard: 99 })).toEqual(['ppv', 'pos']);
  });

  it('favoritos: na ordem da pessoa, só os que ela ainda vê', () => {
    expect(idsDoTopo(itens, { modo: 'favoritos', favoritos: ['pos', 'sumiu', 'estoque'] }, {})).toEqual(['pos', 'estoque']);
  });

  it('alterna e move favoritos', () => {
    let p = alternarFavorito({ modo: 'favoritos', favoritos: [] }, 'ppv');
    p = alternarFavorito(p, 'pos');
    expect(p.favoritos).toEqual(['ppv', 'pos']);
    expect(moverFavorito(p, 'pos', -1).favoritos).toEqual(['pos', 'ppv']);
    expect(moverFavorito(p, 'ppv', -1).favoritos).toEqual(['ppv', 'pos']);
    expect(alternarFavorito(p, 'ppv').favoritos).toEqual(['pos']);
  });
});

describe('favorito de uma tela qualquer (url:)', () => {
  const nav = [{ id: 'garantias', href: '/garantias' }, { id: 'financeiro', href: '/financeiro' }, { id: 'caixa', href: '/financeiro/caixa' }];
  const telas = [
    { href: '/garantias?aba=faturar', permitida: false },
    { href: '/garantias?aba=finalizadas', permitida: true },
  ];

  it('id da url: tira #, ? vazio e barra do fim', () => {
    expect(favDaUrl('/garantias?aba=finalizadas#x')).toBe('url:/garantias?aba=finalizadas');
    expect(favDaUrl('/financeiro/caixa/vencidos/?')).toBe('url:/financeiro/caixa/vencidos');
  });

  it('pode abrir: tela do catálogo decide; senão o módulo mais específico', () => {
    const perm = new Set(['garantias', 'caixa']);
    expect(podeAbrirUrl('/garantias?aba=finalizadas', nav, perm, telas)).toBe(true);
    expect(podeAbrirUrl('/garantias?aba=faturar', nav, perm, telas)).toBe(false);
    expect(podeAbrirUrl('/financeiro/caixa/vencidos', nav, perm, telas)).toBe(true);
    expect(podeAbrirUrl('/financeiro/notas', nav, perm, telas)).toBe(false);
    expect(podeAbrirUrl('/meu-painel', nav, perm, telas)).toBe(true);
  });

  it('normaliza: url inválida sai, nome só de url que ficou', () => {
    const p = normalizarPref({ modo: 'favoritos', favoritos: ['pos', 'url:/a?b=1', 'url:semBarra'], nomes: { 'url:/a?b=1': '  Minha  ', pos: 'x', 'url:/z': 'y' } });
    expect(p).toEqual({ modo: 'favoritos', favoritos: ['pos', 'url:/a?b=1'], nomes: { 'url:/a?b=1': 'Minha' } });
  });

  it('renomear e tirar limpam o nome', () => {
    let p = alternarFavorito({ modo: 'favoritos', favoritos: [] }, 'url:/a');
    p = renomearFavorito(p, 'url:/a', 'Vencidos');
    expect(p.nomes).toEqual({ 'url:/a': 'Vencidos' });
    expect(alternarFavorito(p, 'url:/a')).toEqual({ modo: 'favoritos', favoritos: [] });
  });

  it('topo: url só aparece se podeUrl deixar', () => {
    const pref = { modo: 'favoritos' as const, favoritos: ['ppv', 'url:/x', 'url:/y'] };
    expect(idsDoTopo(itens, pref, {}, (id) => id === 'url:/x')).toEqual(['ppv', 'url:/x']);
    expect(idsDoTopo(itens, pref, {})).toEqual(['ppv']);
  });
});
