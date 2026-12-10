import { describe, it, expect } from 'vitest';
import {
  mesesDaJanela, chaveMovimento, linhaDoListar, travaJanela, ordenarLinhas, movimentoDaLinha,
  grupoDaFamilia, ehRespostaSemMovimento, custoEntradaPeloCmc, isoParaBR, hojeBR, somarDiasISO,
} from '../movimentos-regras';

// Linha no formato que o ListarMovimentoEstoque devolveu na CASTRO (04/12/2026).
const mov = (extra: Record<string, unknown> = {}) => ({
  idMov: 9001, idProd: 555, dtMov: '05/11/2026', codOrigem: 'VEN', desOrigem: 'Venda de Produto',
  numDoc: '9421', numPedido: '6428', idDoc: 123, idPedido: 77, idItem: 88, idAjuste: 0, idRecebimento: 0,
  qtde: -1, saldo: 4, cmc: 10, valor: 0, cancelamento: 'N', devolucao: 'N',
  codigo_local_estoque: 5154400797, tipo: 'Saída', operacao: 'Venda',
  ...extra,
});

describe('mesesDaJanela', () => {
  it('quebra em meses-calendário, cortando as pontas', () => {
    expect(mesesDaJanela('2026-10-15', '2026-12-04')).toEqual([
      { de: '2026-10-15', ate: '2026-10-31' },
      { de: '2026-11-01', ate: '2026-11-30' },
      { de: '2026-12-01', ate: '2026-12-04' },
    ]);
  });
  it('vira o ano e acerta fevereiro', () => {
    const r = mesesDaJanela('2023-12-20', '2024-02-29');
    expect(r).toEqual([
      { de: '2023-12-20', ate: '2023-12-31' },
      { de: '2024-01-01', ate: '2024-01-31' },
      { de: '2024-02-01', ate: '2024-02-29' },
    ]);
  });
  it('janela dentro de um mês e janela invertida', () => {
    expect(mesesDaJanela('2026-12-02', '2026-12-04')).toEqual([{ de: '2026-12-02', ate: '2026-12-04' }]);
    expect(mesesDaJanela('2026-12-05', '2026-12-04')).toEqual([]);
  });
});

describe('linhaDoListar', () => {
  it('converte saída: anterior = saldo − qtde, chave pelo idMov', () => {
    const r = linhaDoListar('CASTRO', mov(), () => 'Peças')!;
    expect(r.mov_hash).toBe(chaveMovimento('castro', 9001));
    expect(r.mov_hash).toBe('castro:9001');
    expect(r.conta_omie).toBe('castro');
    expect(r.data).toBe('2026-11-05');
    expect(r.qtde_anterior).toBe(5);
    expect(r.qtde_atual).toBe(4);
    expect(r.qtde_saida).toBe(-1);
    expect(r.qtde_entrada).toBe(0);
    expect(r.entrada_cmc).toBeNull();
    expect(r.bucket).toBe('venda');
    expect(r.grupo).toBe('peca');
    expect(r.codigo_local).toBe(5154400797);
    expect(r.id_ajuste).toBeNull();
    expect(r.efeito).toBe(40 - 50);
  });
  it('entrada guarda o valor e marca cancelado/devolução', () => {
    const r = linhaDoListar('nova', mov({ qtde: 3, saldo: 7, valor: 25, tipo: 'Entrada', codOrigem: 'DCP', cancelamento: 'S', devolucao: 'S' }), () => 'Tratores')!;
    expect(r.qtde_entrada).toBe(3);
    expect(r.qtde_anterior).toBe(4);
    expect(r.entrada_cmc).toBe(25);
    expect(r.cancelado).toBe(true);
    expect(r.devolucao).toBe(true);
    expect(r.grupo).toBe('maquina');
    expect(r.bucket).toBe('devolucao_compra');
  });
  it('sem idMov, produto ou data = descartada', () => {
    expect(linhaDoListar('nova', mov({ idMov: 0 }), () => null)).toBeNull();
    expect(linhaDoListar('nova', mov({ dtMov: '' }), () => null)).toBeNull();
    expect(linhaDoListar('nova', mov({ idProd: null }), () => null)).toBeNull();
  });
});

describe('travaJanela', () => {
  it('aceita resposta completa', () => {
    expect(travaJanela({ baixados: 216, totalOmie: 216, noBanco: 216, novos: 216 })).toBeNull();
    expect(travaJanela({ baixados: 0, totalOmie: 0, noBanco: 5, novos: 0 })).toBeNull();
  });
  it('recusa página faltando, janela vazia e encolhimento > 30%', () => {
    expect(travaJanela({ baixados: 200, totalOmie: 216, noBanco: 216, novos: 200 })).toMatch(/anunciou/);
    expect(travaJanela({ baixados: 0, totalOmie: 0, noBanco: 50, novos: 0 })).toMatch(/vazia/);
    expect(travaJanela({ baixados: 30, totalOmie: 30, noBanco: 100, novos: 30 })).toMatch(/encolheu/);
  });
});

describe('ordenarLinhas / movimentoDaLinha', () => {
  it('ordena por data e, no dia, pelo idMov (linha antiga sem id primeiro)', () => {
    const r = ordenarLinhas([
      { data: '2026-11-05', id_mov: 20 }, { data: '2026-11-01', id_mov: 99 },
      { data: '2026-11-05', id_mov: 10 }, { data: '2026-11-05', id_mov: null },
    ]);
    expect(r.map((x) => `${x.data}#${x.id_mov}`)).toEqual(['2026-11-01#99', '2026-11-05#null', '2026-11-05#10', '2026-11-05#20']);
  });
  it('converte a linha do banco no formato da Omie ao vivo', () => {
    const m = movimentoDaLinha({ data: '2026-11-05', cod_origem: 'ven', qtde_saida: -1, cmc_anterior: 0, cmc_atual: 12, id_doc: 5, num_pedido: 'X' });
    expect(m.data).toBe('05/11/2026');
    expect(m.codOrigem).toBe('VEN');
    expect(m.cmcAnterior).toBeNull();
    expect(m.cmcAtual).toBe(12);
    expect(m.qtdeSaida).toBe(-1);
    expect(m.idDoc).toBe(5);
    expect(m.numPedido).toBe('X');
  });
});

describe('miúdos', () => {
  it('grupo, datas e "sem movimento"', () => {
    expect(grupoDaFamilia('Peças')).toBe('peca');
    expect(grupoDaFamilia('Tratores')).toBe('maquina');
    expect(isoParaBR('2026-12-04')).toBe('04/12/2026');
    expect(somarDiasISO('2026-03-01', -1)).toBe('2026-02-28');
    expect(hojeBR(new Date('2026-12-05T01:00:00Z'))).toBe('2026-12-04');
    expect(ehRespostaSemMovimento('Não existem registros para a página [1]')).toBe(true);
    expect(ehRespostaSemMovimento('Bloqueado por consumo indevido')).toBe(false);
  });
});

describe('custoEntradaPeloCmc', () => {
  it('compra sem valor: tira o custo da mudança do CMC (caso RP-008021539N01, NOVA)', () => {
    expect(custoEntradaPeloCmc({ qtde_entrada: 2, qtde_anterior: 0, qtde_atual: 2, cmc_anterior: 0, cmc_atual: 696.675 })).toBe(696.68);
    expect(custoEntradaPeloCmc({ qtde_entrada: 1, qtde_anterior: 1, qtde_atual: 2, cmc_anterior: 734.488741, cmc_atual: 447.054371 })).toBe(159.62);
  });
  it('CT-e (sem quantidade), saldo anterior negativo e venda não têm custo de entrada', () => {
    expect(custoEntradaPeloCmc({ qtde_entrada: 0, qtde_anterior: 2, qtde_atual: 2, cmc_anterior: 696.675, cmc_atual: 734.49 })).toBeNull();
    expect(custoEntradaPeloCmc({ qtde_entrada: 3, qtde_anterior: -1, qtde_atual: 2, cmc_anterior: 10, cmc_atual: 12 })).toBeNull();
    expect(custoEntradaPeloCmc({ qtde_entrada: 0, qtde_anterior: 2, qtde_atual: 1, cmc_anterior: 5, cmc_atual: 5 })).toBeNull();
  });
  it('o valor que veio da Omie vence o calculado', () => {
    const m = movimentoDaLinha({ data: '2026-12-07', qtde_entrada: 2, qtde_anterior: 0, qtde_atual: 2, cmc_anterior: 0, cmc_atual: 300, entrada_cmc: 273.15 });
    expect(m.entradaCMC).toBe(273.15);
    expect(m.entradaCMCCalculado).toBe(false);
    const c = movimentoDaLinha({ data: '2025-09-18', qtde_entrada: 2, qtde_anterior: 0, qtde_atual: 2, cmc_anterior: 0, cmc_atual: 696.675 });
    expect(c.entradaCMC).toBe(696.68);
    expect(c.entradaCMCCalculado).toBe(true);
  });
});
