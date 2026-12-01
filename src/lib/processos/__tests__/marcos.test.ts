import { describe, it, expect } from 'vitest';
import { eventosDeMarcos, combinarComHistorico, marcosRecebimentos, marcosFeedbacks, marcosCriacaoESituacao, autorQualquer } from '../marcos';
import { contarLigacoes, NOS_MAPA, SETORES_MAPA, MAPA, type DadosLigacoes } from '../mapa';
import { PROCESSOS } from '../catalogo';
import type { EventoProcesso } from '../mineracao';

describe('eventosDeMarcos', () => {
  it('ordena pelo tempo, cada marco sai do anterior; "só entrada" não vira seta', () => {
    const r = eventosDeMarcos([
      { caso: 1 as unknown as string, fase: 'b', em: '2026-11-02T10:00:00Z' },
      { caso: '1', fase: 'a', em: '2026-11-01T10:00:00Z' },
      { caso: '1', fase: 'c', em: '2026-11-03T10:00:00Z', soEntrada: true },
      { caso: '2', fase: 'a', em: null },
    ]);
    expect(r.map((e) => `${e.caso}:${e.de || '·'}>${e.para}`)).toEqual(['1:·>a', '1:a>b', '1:·>c']);
  });
});

describe('marcosRecebimentos', () => {
  it('emitida → recebida pela data; cancelada só entrada', () => {
    const ev = eventosDeMarcos(marcosRecebimentos([
      { id_receb: 10, emissao_nfe: '2026-11-01', recebido_em: '2026-11-04', status: 'Recebida', criado_em: null },
      { id_receb: 11, emissao_nfe: '2026-11-01', recebido_em: null, status: 'Cancelada', criado_em: '2026-11-02T00:00:00Z' },
      { id_receb: 12, emissao_nfe: '2026-11-01', recebido_em: null, status: 'Faturada', criado_em: null },
    ]));
    expect(ev.map((e) => `${e.caso}:${e.de || '·'}>${e.para}`)).toEqual(['10:·>emitida', '10:emitida>recebida', '11:·>emitida', '11:·>cancelada', '12:·>emitida']);
    expect(Date.parse(ev[1].em) - Date.parse(ev[0].em)).toBe(3 * 86400000);
  });
});

describe('marcosFeedbacks', () => {
  it('1ª ligação vira "em atendimento" com o atendente', () => {
    const ev = eventosDeMarcos(marcosFeedbacks(
      [{ id: 'F', aberto_em: '2026-11-01T10:00:00Z', criado_em: null, status_atendimento: 'concluido', concluido_em: '2026-11-03T10:00:00Z', atualizado_em: null, atendente_nome: 'Ana' }],
      [{ feedback_id: 'F', iniciada_em: '2026-11-02T12:00:00Z', atendente_nome: 'Bia' }, { feedback_id: 'F', iniciada_em: '2026-11-02T10:00:00Z', atendente_nome: 'Ana' }],
      {},
    ));
    expect(ev.map((e) => `${e.para}:${e.quem}`)).toEqual(['aberto:Automático do portal', 'em_atendimento:Ana', 'concluido:Ana']);
  });
});

describe('combinarComHistorico', () => {
  const e = (caso: string, de: string, para: string, h: number): EventoProcesso => ({ caso, de, para, em: new Date(Date.UTC(2026, 10, 1) + h * 3600000).toISOString(), quem: 'x', tipo: 'pessoa' });
  it('com histórico: fica a criação dos marcos + o histórico real; sem histórico, só os marcos', () => {
    const marcos = eventosDeMarcos(marcosCriacaoESituacao([
      { id: 1, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-09T00:00:00Z', status: 'aprovado' },
      { id: 2, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-05T00:00:00Z', status: 'expirado' },
    ], 'em_aberto', {}, {}));
    const r = combinarComHistorico(marcos, [e('1', '', 'em_aberto', 1), e('1', 'em_aberto', 'enviado', 24), e('1', 'enviado', 'aprovado', 48)]);
    expect(r.filter((x) => x.caso === '1').map((x) => `${x.de || '·'}>${x.para}`)).toEqual(['·>em_aberto', 'em_aberto>enviado', 'enviado>aprovado']);
    expect(r.filter((x) => x.caso === '2').map((x) => `${x.de || '·'}>${x.para}`)).toEqual(['·>em_aberto', 'em_aberto>expirado']);
  });
});

describe('autorQualquer', () => {
  it('uuid, e-mail e nome', () => {
    expect(autorQualquer('773740c6-0b4a-4594-b3d6-453e91b463b5', {}, { '773740c6-0b4a-4594-b3d6-453e91b463b5': 'Valdir' }).quem).toBe('Valdir');
    expect(autorQualquer('a@x.com', { 'a@x.com': 'Ana' }, {}).quem).toBe('Ana');
    expect(autorQualquer(null, {}, {}).tipo).toBe('desconhecido');
  });
});

describe('mapa com os módulos novos', () => {
  it('todo processo (menos a venda ponta a ponta) tem cartão, dentro da faixa do setor e do desenho', () => {
    const ids = new Set(NOS_MAPA.map((n) => n.id));
    for (const p of PROCESSOS) if (p.id !== 'venda-maquina') expect(ids.has(p.id)).toBe(true);
    for (const n of NOS_MAPA) {
      const s = SETORES_MAPA.find((x) => x.setor === n.setor)!;
      expect(n.x >= s.x && n.x + MAPA.NO_W <= s.x + s.w && n.y >= s.y + 40 && n.y + MAPA.NO_H <= s.y + s.h).toBe(true);
      expect(n.y + MAPA.NO_H <= MAPA.H && n.x + MAPA.NO_W <= MAPA.W).toBe(true);
    }
  });
  it('ligações novas: requisição/Opa → frota, OS → atendimento, orçamento → OS', () => {
    const base: DadosLigacoes = { ppv: [], garantias: [], requisicoes: [{ id: 5, ordem_servico: null, status: 'pedido' }], contasPagar: [], cobrancas: [], os: [{ Id_Ordem: 'OS-1', Ordem_Omie: '05127' }], pvms: [], scs: [], propostas: [], vinculosTicketRequisicao: 0 };
    const r = contarLigacoes({ ...base, frotaPendencias: [{ origem: 'requisicao', origem_ref: '5' }, { origem: 'requisicao', origem_ref: '99' }, { origem: 'opa', origem_ref: 'x' }], feedbacks: [{ os_ref: 'NOVA:5127' }, { os_ref: 'CASTRO:5127' }], orcamentos: [{ ordem_servico: 'OS-1' }] });
    const n = (de: string, para: string) => r.find((a) => a.de === de && a.para === para)?.n ?? 0;
    expect([n('requisicoes', 'frota-pendencias'), n('opas', 'frota-pendencias'), n('os', 'feedbacks'), n('orcamentos', 'os')]).toEqual([1, 1, 1, 1]);
  });
});
