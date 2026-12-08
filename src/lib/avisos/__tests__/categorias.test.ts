import { describe, it, expect } from 'vitest';
import { categoriaAviso, previaCodigo, tituloComCodigo, erroColunaFaltando, CATEGORIAS_AVISO } from '../categorias';

describe('categorias de aviso', () => {
  it('siglas são únicas e em maiúsculas', () => {
    const s = CATEGORIAS_AVISO.map((c) => c.sigla);
    expect(new Set(s).size).toBe(s.length);
    s.forEach((x) => expect(x).toBe(x.toUpperCase()));
  });
  it('acha a categoria sem diferenciar caixa; sigla desconhecida vira rótulo cru', () => {
    expect(categoriaAviso('rh')?.label).toBe('RH / Pessoas');
    expect(categoriaAviso('XYZ')?.label).toBe('XYZ');
    expect(categoriaAviso(null)).toBeNull();
  });
  it('prévia e título com código', () => {
    expect(previaCodigo('fin')).toBe('FIN-…');
    expect(previaCodigo('')).toBe('');
    expect(tituloComCodigo('RH-100', 'Férias')).toBe('RH-100 · Férias');
    expect(tituloComCodigo(null, 'Férias')).toBe('Férias');
  });
  it('reconhece coluna faltando', () => {
    expect(erroColunaFaltando({ code: '42703' })).toBe(true);
    expect(erroColunaFaltando({ code: 'PGRST204' })).toBe(true);
    expect(erroColunaFaltando({ code: '23505' })).toBe(false);
  });
});
