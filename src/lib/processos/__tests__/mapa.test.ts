import { describe, it, expect } from 'vitest';
import { contarLigacoes, resumoNo, caminhoAresta, NOS_MAPA, type DadosLigacoes } from '../mapa';
import { minerarProcesso, type EventoProcesso } from '../mineracao';

const vazio: DadosLigacoes = { ppv: [], garantias: [], requisicoes: [], contasPagar: [], cobrancas: [], os: [], pvms: [], scs: [], propostas: [], vinculosTicketRequisicao: 0 };

describe('contarLigacoes', () => {
  const r = contarLigacoes({
    ...vazio,
    os: [{ Id_Ordem: 'OS-1', Ordem_Omie: '000500' }, { Id_Ordem: 'OS-2', Ordem_Omie: null }],
    ppv: [{ id_pedido: 'PPV-1', Id_Os: 'OS-1', pedido_omie: '0007001' }, { id_pedido: 'PPV-2', Id_Os: 'OS-9', pedido_omie: null }, { id_pedido: 'PPV-3', Id_Os: null, pedido_omie: '7002' }],
    garantias: [{ id_ordem: 'OS-1' }, { id_ordem: null }],
    requisicoes: [{ id: 10, ordem_servico: 'OS-2', status: 'pedido' }, { id: 11, ordem_servico: 'OS-1', status: 'lixeira' }, { id: 12, ordem_servico: null, status: 'financeiro' }],
    contasPagar: [{ requisicao_ids: [10, 12] }, { requisicao_ids: [12] }, { requisicao_ids: [11] }],
    cobrancas: [{ omie_num_os: '500', omie_num_pedido: null }, { omie_num_os: null, omie_num_pedido: '7001' }, { omie_num_os: null, omie_num_pedido: '000088' }],
    pvms: [{ id: 3, proposta_id: 50, pedido_omie: '88' }, { id: 4, proposta_id: 999, pedido_omie: null }],
    propostas: [{ id: 50, id_fabrica_ref: '7' }],
    scs: [{ payload: { pedido_fabrica_id: 7 } }, { payload: { pedido_maquina_id: 3 } }, { payload: null }],
    vinculosTicketRequisicao: 2,
  });
  const n = (de: string, para: string) => r.find((a) => a.de === de && a.para === para)?.n ?? 0;
  it('passagens do pós-venda', () => {
    expect(n('os', 'ppv')).toBe(1); // OS-9 não é do portal; PPV sem OS não conta
    expect(n('os', 'garantias')).toBe(1);
    expect(n('os', 'requisicoes')).toBe(1); // lixeira fica fora
  });
  it('requisição que virou conta a pagar conta uma vez; lixeira fica fora', () => {
    expect(n('requisicoes', 'financeiro-pagar')).toBe(2);
  });
  it('cobranças casam pelo número da Omie sem zeros', () => {
    expect(n('os', 'financeiro-receber')).toBe(1);
    expect(n('ppv', 'financeiro-receber')).toBe(1);
    expect(n('pedidos-maquinas', 'financeiro-receber')).toBe(1);
  });
  it('comercial: proposta → PVM, proposta → SC (pedido fábrica), SC → PVM', () => {
    expect(n('propostas', 'pedidos-maquinas')).toBe(1);
    expect(n('propostas', 'sc')).toBe(1);
    expect(n('sc', 'pedidos-maquinas')).toBe(1);
    expect(n('tickets', 'requisicoes')).toBe(2);
  });
  it('sem ligação não desenha seta', () => {
    expect(contarLigacoes(vazio)).toEqual([]);
  });
});

describe('resumoNo', () => {
  const ev = (caso: string, de: string, para: string, h: number): EventoProcesso => ({ caso, de, para, quem: 'Ana', tipo: 'pessoa', em: new Date(Date.UTC(2026, 9, 1) + h * 3600000).toISOString() });
  it('em aberto e gargalo ignoram fases finais', () => {
    const r = minerarProcesso([ev('1', 'A', 'B', 0), ev('2', 'A', 'B', 1), ev('3', 'A', 'Fim', 2), ev('4', 'B', 'A', 3)], { ordem: ['A', 'B', 'Fim'], finais: ['Fim'] });
    const s = resumoNo('os', r, ['Fim']);
    expect(s.emAberto).toBe(3);
    expect(s.gargalo?.fase).toBe('B');
    expect(s.pctVolta).toBeCloseTo(1 / 4);
  });
});

describe('caminhoAresta', () => {
  const no = (id: string) => NOS_MAPA.find((n) => n.id === id)!;
  it('gera caminho para todos os tipos de ligação', () => {
    for (const [a, b] of [['os', 'ppv'], ['os', 'garantias'], ['os', 'requisicoes'], ['pedidos-maquinas', 'financeiro-receber'], ['tickets', 'requisicoes']]) {
      const c = caminhoAresta(no(a), no(b));
      expect(c.d.startsWith('M')).toBe(true);
      expect(Number.isFinite(c.lx) && Number.isFinite(c.ly)).toBe(true);
    }
  });
});
