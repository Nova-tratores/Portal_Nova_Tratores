import { describe, expect, it } from 'vitest';
import { dataHoraBR, eventosAlteracoes, msDoLog, ROTULOS_POS, type LinhaAlteracao } from '../alteracoes';

const em = '2026-12-07T16:14:29Z'; // 13:14:29 no Brasil
const l = (p: Partial<LinhaAlteracao>): LinhaAlteracao => ({ em, operacao: 'alterou', campo: null, de: null, para: null, usuario_email: null, sistema: true, ...p });
const base = { rotulos: ROTULOS_POS, campoFase: 'Status', oQue: 'a OS' };

describe('msDoLog / dataHoraBR', () => {
  it('hora do Brasil e ISO dão o mesmo instante', () => {
    expect(msDoLog('07/12/2026 13:14:29')).toBe(Date.parse(em));
    expect(msDoLog('2026-12-07T16:14:29Z')).toBe(Date.parse(em));
    expect(dataHoraBR(Date.parse(em))).toBe('07/12/2026 13:14:29');
    expect(dataHoraBR(Date.parse(em), false)).toBe('07/12/2026 13:14');
  });
});

describe('eventosAlteracoes', () => {
  it('pega o nome do log mais perto e mostra os valores que o log não tinha', () => {
    const ev = eventosAlteracoes([l({ campo: 'Qtd_KM', de: '10', para: '25' })], { ...base, logs: [{ t: Date.parse(em), usuario: 'Larissa Garcia' }] });
    expect(ev[0]).toMatchObject({ usuario: 'Larissa Garcia', texto: 'KM: "10" → "25"' });
  });
  it('sem log perto = Sistema; fase aparece (ninguém contou)', () => {
    const ev = eventosAlteracoes([l({ campo: 'Status', de: 'Execução', para: 'Relatório Atualizado' })], { ...base, logs: [] });
    expect(ev[0]).toMatchObject({ usuario: 'Sistema (automático)', texto: 'Fase: "Execução" → "Relatório Atualizado"' });
  });
  it('com log perto, a fase não se repete', () => {
    const ev = eventosAlteracoes([l({ campo: 'Status', de: 'A', para: 'B' })], { ...base, logs: [{ t: Date.parse(em) + 5000, usuario: 'X' }] });
    expect(ev).toHaveLength(0);
  });
  it('várias colunas na mesma gravação = uma frase; JSON vira (atualizado)', () => {
    const ev = eventosAlteracoes([
      l({ campo: 'Qtd_HR', de: '2', para: '3' }),
      l({ campo: 'Alimentacoes', de: '[]', para: '[{"v":1}]' }),
    ], { ...base, logs: [] });
    expect(ev).toHaveLength(1);
    expect(ev[0].texto).toBe('Alterou Horas, Alimentações — Horas: "2" → "3" · Alimentações: (atualizado) → (atualizado)');
  });
  it('criou: só aparece quando o módulo não registrou', () => {
    expect(eventosAlteracoes([l({ operacao: 'criou' })], { ...base, logs: [] })[0].texto).toBe('Criou a OS');
    expect(eventosAlteracoes([l({ operacao: 'criou' })], { ...base, logs: [{ t: Date.parse(em), usuario: 'X' }] })).toHaveLength(0);
  });
});
