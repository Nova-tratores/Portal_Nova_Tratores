import { describe, it, expect } from 'vitest';
import { termoDeNota, mesmoNumero, avisosDoRecebimento, linkRecebimentos, linkNotas } from '../no-recebimento';

describe('termoDeNota', () => {
  it('número com ou sem zeros vira número sem zeros', () => {
    expect(termoDeNota('000003259')).toEqual({ tipo: 'numero', valor: '3259' });
    expect(termoDeNota(' 3.259 ')).toEqual({ tipo: 'numero', valor: '3259' });
  });
  it('chave de 44 dígitos (com espaços do DANFE)', () => {
    const chave = '3526 1012 3456 7800 0190 5500 1000 0032 5910 0000 3259';
    expect(termoDeNota(chave)?.tipo).toBe('chave');
    expect(termoDeNota(chave)?.valor).toHaveLength(44);
  });
  it('texto, vazio e número curto demais não procuram', () => {
    expect(termoDeNota('cambuci')).toBeNull();
    expect(termoDeNota('nf 3259')).toBeNull();
    expect(termoDeNota('')).toBeNull();
    expect(termoDeNota('12')).toBeNull();
  });
});

describe('mesmoNumero', () => {
  it('ignora os zeros à esquerda e não casa por pedaço', () => {
    expect(mesmoNumero('000003259', '3259')).toBe(true);
    expect(mesmoNumero('000013259', '3259')).toBe(false);
    expect(mesmoNumero('', '3259')).toBe(false);
  });
});

describe('avisosDoRecebimento', () => {
  const hoje = new Date(2026, 11, 10);
  const linhas = [
    { id_receb: 1, conta_omie: 'castro', chave_nfe: 'C1', numero_nfe: '000003259', status: 'Cancelada', emissao_nfe: '2026-09-18' },
    { id_receb: 2, conta_omie: 'nova', chave_nfe: 'C2', numero_nfe: '000003259', status: 'Recebida', recebido_em: '2026-12-09', total_nfe: '10.5' },
    { id_receb: 3, conta_omie: 'castro', chave_nfe: 'C3', numero_nfe: '000003259', status: 'Faturada', emissao_nfe: '2026-09-18', fornecedor: 'MARKA' },
    { id_receb: 4, conta_omie: 'nova', chave_nfe: 'C4', numero_nfe: '3259', status: 'Recebida' },
  ];
  const r = avisosDoRecebimento(linhas, new Map([['C4', 'NOVA']]), hoje);
  it('pendente primeiro, depois recebida que ainda não chegou, a que já está aqui e a cancelada', () => {
    expect(r.map((x) => x.situacao)).toEqual(['pendente', 'recebida_atraso', 'recebida_aqui', 'cancelada']);
  });
  it('pendente conta os dias desde a emissão e normaliza conta/número', () => {
    expect(r[0]).toMatchObject({ idReceb: '3', conta: 'CASTRO', numero: '3259', dias: 83, emissao: '18/09/2026', fornecedor: 'MARKA' });
  });
  it('recebida guarda a data e em qual empresa já está em Notas', () => {
    expect(r[1]).toMatchObject({ recebidoEm: '09/12/2026', valor: 10.5, contaEmNotas: null });
    expect(r[2].contaEmNotas).toBe('NOVA');
  });
});

describe('links', () => {
  it('pendente abre a nota; recebida procura em Concluídos; cancelada só procura', () => {
    expect(linkRecebimentos({ conta: 'CASTRO', idReceb: '9', numero: '3259', situacao: 'pendente' })).toBe('/estoque/recebimentos?conta=CASTRO&q=3259&nota=9');
    expect(linkRecebimentos({ conta: 'NOVA', idReceb: '9', numero: '3259', situacao: 'recebida_atraso' })).toBe('/estoque/recebimentos?conta=NOVA&q=3259&aba=concluidos');
    expect(linkRecebimentos({ conta: 'NOVA', idReceb: '9', numero: '3259', situacao: 'cancelada' })).toBe('/estoque/recebimentos?conta=NOVA&q=3259');
  });
  it('Notas na empresa certa, já na aba Entrada', () => {
    expect(linkNotas('CASTRO', '3259')).toBe('/financeiro/notas?q=3259&campo=nota&tipo=entrada&empresa=castro');
  });
});
