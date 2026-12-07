import { describe, expect, it } from 'vitest';
import { dataReqBR } from '../datas';

describe('dataReqBR', () => {
  it('data sem hora não volta 1 dia (era o erro da impressão)', () => {
    expect(dataReqBR('2026-12-04')).toBe('04/12/2026');
    expect(dataReqBR('2026-01-01')).toBe('01/01/2026');
  });
  it('com hora usa o dia do horário', () => {
    expect(dataReqBR('2026-12-04T15:30:00')).toBe('04/12/2026');
  });
  it('vazio ou inválido → texto de vazio', () => {
    expect(dataReqBR(null, '---')).toBe('---');
    expect(dataReqBR('', '___/___/_____')).toBe('___/___/_____');
    expect(dataReqBR('abc', '---')).toBe('---');
  });
});
