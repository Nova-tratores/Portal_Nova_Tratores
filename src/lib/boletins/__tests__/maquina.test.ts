import { describe, expect, it } from 'vitest';
import { boletinsDaMaquina, maquinaDoTexto, marcaCasa, mesmoChassi, modeloDaMaquina, type BoletimBase } from '../maquina';

const base = (b: Partial<BoletimBase>): BoletimBase => ({
  id: 'x', fabrica: 'Mahindra', numero: 'BPV 001/24', tipo: 'procedimento', status: 'publicado', exige_acao: false,
  modelos: ['6075'], chassi_corte: null, chassi_afetados: 'antes', chassi_inclusivo: true,
  referencia: 'Ref', resumo: null, acao: null, data_emissao: '2024-01-02', validade_ate: null, ...b,
});

// BPV 017/21 real: reaperto do eixo nos 6065/6075 nacionais com chassi inferior a MDI07502TM0001744
const EIXO = base({
  id: 'eixo', numero: 'BPV 017/21', tipo: 'campanha_campo', exige_acao: true, modelos: ['6065', '6075'],
  chassi_corte: 'MDI07502TM0001744', chassi_afetados: 'antes', chassi_inclusivo: false, data_emissao: '2021-10-07',
});

describe('modelo e chassi da máquina', () => {
  it('lê o modelo na forma do boletim', () => {
    expect(modeloDaMaquina('6075 E CAB')).toBe('6075E');
    expect(modeloDaMaquina('9500 S CAB')).toBe('9500S');
    expect(modeloDaMaquina('JIVO 2025')).toBe('2025');
    expect(modeloDaMaquina('6075.0')).toBe('6075');
    expect(modeloDaMaquina('')).toBe('');
  });

  it('lê do texto da OS: linhas rotuladas e, sem elas, o projeto', () => {
    expect(maquinaDoTexto('MAHINDRA 6075\nModelo: 6065\nChassis: MDI07502TM0001000\nHorimetro: 300')).toEqual({ modelo: '6065', chassi: 'MDI07502TM0001000' });
    expect(maquinaDoTexto('MAHINDRA 6075 MDI07502TM0001000\nModelo: \nChassis: ')).toEqual({ modelo: '6075', chassi: 'MDI07502TM0001000' });
    expect(maquinaDoTexto('')).toEqual({ modelo: '', chassi: '' });
  });

  it('mesmo chassi pelo texto limpo ou pelo final de 7', () => {
    expect(mesmoChassi('MDI07513V50005756', 'mdi-07513v50005756')).toBe(true);
    expect(mesmoChassi('MDI07513V50005756', 'XYZ0005756')).toBe(true);
    expect(mesmoChassi('MDI07513V50005756', '5756')).toBe(false);
  });

  it('marca da máquina × fábrica do boletim', () => {
    expect(marcaCasa('MAHINDRA', 'Mahindra')).toBe(true);
    expect(marcaCasa('Mahindra do Brasil', 'Mahindra')).toBe(true);
    expect(marcaCasa('Kuhn', 'Mahindra')).toBe(false);
  });
});

describe('boletinsDaMaquina', () => {
  it('sem modelo não decide nada', () => {
    expect(boletinsDaMaquina([EIXO], { chassi: 'MDI07502TM0001000' })).toEqual([]);
  });

  it('modelo certo e chassi antes do corte = campanha pendente', () => {
    const [b] = boletinsDaMaquina([EIXO], { modelo: '6075', chassi: 'MDI07502TM0001000', marca: 'Mahindra' });
    expect(b.situacao).toBe('afetado');
    expect(b.campanha).toBe(true);
    expect(b.estado).toBe('pendente');
  });

  it('chassi depois do corte, outra origem ou outro modelo = fora', () => {
    expect(boletinsDaMaquina([EIXO], { modelo: '6075', chassi: 'MDI07502TM0001744' })).toEqual([]);
    expect(boletinsDaMaquina([EIXO], { modelo: '6075', chassi: 'ABC07502TM0001000' })).toEqual([]);
    expect(boletinsDaMaquina([EIXO], { modelo: '9500S', chassi: 'MDI07502TM0001000' })).toEqual([]);
  });

  it('sem chassi ou numeração de outra linha = conferir, e não entra na campanha', () => {
    const [semChassi] = boletinsDaMaquina([EIXO], { modelo: '6075' });
    expect(semChassi.situacao).toBe('conferir');
    expect(semChassi.campanha).toBe(false);
    const [outraLinha] = boletinsDaMaquina([EIXO], { modelo: '6075', chassi: 'MDI09999TM0001000' });
    expect(outraLinha.situacao).toBe('conferir');
    expect(outraLinha.campanha).toBe(true);
  });

  it('estado da campanha vem da marca do trator (casada pelo final do chassi)', () => {
    const [b] = boletinsDaMaquina([EIXO], { modelo: '6075', chassi: 'MDI07502TM0001000' },
      [{ boletim_id: 'eixo', chassi: 'MDI-07502TM0001000', status: 'feito', os: '812' }, { boletim_id: 'outro', chassi: 'MDI07502TM0001000', status: 'nao_se_aplica' }]);
    expect(b.estado).toBe('feito');
    expect(b.os_campanha).toBe('812');
  });

  it('rascunho, comunicado e marca de outra fábrica não aparecem', () => {
    const lista = [
      base({ id: 'r', status: 'rascunho' }),
      base({ id: 'c', tipo: 'comunicado' }),
      base({ id: 'k', fabrica: 'Kuhn' }),
      base({ id: 'ok' }),
    ];
    expect(boletinsDaMaquina(lista, { modelo: '6075', marca: 'Mahindra' }).map((b) => b.id)).toEqual(['ok']);
    // sem marca conhecida, o boletim do modelo certo entra mesmo assim
    expect(boletinsDaMaquina(lista, { modelo: '6075' }).map((b) => b.id).sort()).toEqual(['k', 'ok']);
  });

  it('"todos os tratores" só entra com a marca certa e quando pede ação', () => {
    const regraGeral = base({ id: 'geral', modelos: ['*'], tipo: 'garantia', exige_acao: false });
    const lubrificar = base({ id: 'lub', modelos: ['*'], exige_acao: true });
    expect(boletinsDaMaquina([regraGeral, lubrificar], { modelo: '6075', marca: 'Mahindra' }).map((b) => b.id)).toEqual(['lub']);
    expect(boletinsDaMaquina([regraGeral, lubrificar], { modelo: '6075' })).toEqual([]);
    expect(boletinsDaMaquina([lubrificar], { modelo: 'GA 7501', marca: 'Kuhn' })).toEqual([]);
  });

  it('ordem: campanha pendente → pede ação → mais novo', () => {
    const novo = base({ id: 'novo', data_emissao: '2025-05-01' });
    const velho = base({ id: 'velho', data_emissao: '2020-05-01' });
    const acao = base({ id: 'acao', exige_acao: true, data_emissao: '2019-01-01' });
    const ids = boletinsDaMaquina([velho, novo, acao, EIXO], { modelo: '6075', chassi: 'MDI07502TM0001000' }).map((b) => b.id);
    expect(ids).toEqual(['eixo', 'acao', 'novo', 'velho']);
  });
});
