import { describe, it, expect } from 'vitest';
import {
  paraISO, eventosDeHistorico, marcasLogPPV, eventosDeAudit, juntarSemRepetir, eventosSC, eventosTickets,
  eventosVendaMaquina, noPeriodo, ladoHistGenerico,
} from '../adaptadores';
import { atorDe, SEM_REGISTRO, type EventoProcesso } from '../mineracao';
import { MARCOS_VENDA, PROPOSTA_VENDIDA, PROCESSOS, processoInfo } from '../catalogo';

const nomes = { 'ana@x.com': 'Ana Souza' };

describe('paraISO', () => {
  it('lê ISO e o formato brasileiro (horário de Brasília)', () => {
    expect(paraISO('2026-12-01T11:26:43.994Z')).toBe('2026-12-01T11:26:43.994Z');
    expect(paraISO('01/12/2026 08:19')).toBe('2026-12-01T11:19:00.000Z');
    expect(paraISO('xx')).toBe('');
  });
});

describe('atorDe', () => {
  it('robôs, nomes soltos e "sem registro"', () => {
    expect(atorDe('Robô (fases do financeiro)', nomes).tipo).toBe('robo');
    expect(atorDe('Portal (conferência com a Omie)', nomes).tipo).toBe('robo');
    expect(atorDe('Roberto Lima', nomes)).toEqual({ quem: 'Roberto Lima', tipo: 'pessoa' });
    expect(atorDe('ana@x.com', nomes)).toEqual({ quem: 'Ana Souza', tipo: 'pessoa' });
    expect(atorDe(null, nomes, { vazioEhDesconhecido: true })).toEqual({ quem: SEM_REGISTRO, tipo: 'desconhecido' });
  });
});

describe('eventosDeHistorico + marcas do log', () => {
  const hist = [
    { caso: 'PPV-1', de: null, para: 'Orçamento', em: '2026-11-30T10:48:57Z' },
    { caso: 'PPV-1', de: 'Orçamento', para: 'Execução', em: '2026-11-30T11:17:19Z' },
    { caso: 'PPV-1', de: 'Execução', para: 'Concluída', em: '2026-11-30T15:00:00Z' },
  ];
  const logs = [
    { id_ppv: 'PPV-1', acao: 'Adicionou item: 2 un', usuario_email: 'Larissa Garcia', data_hora: '30/11/2026 07:48' },
    { id_ppv: 'PPV-1', acao: 'Status alterado para "Execução" (sync com OS-1)', usuario_email: 'Sistema', data_hora: '2026-11-30T11:17:19.197Z' },
  ];
  const ev = eventosDeHistorico(hist, marcasLogPPV(logs, nomes), 3 * 60000, marcasLogPPV(logs, nomes, true));
  it('criação = quem mexeu no pedido naquele minuto; sync com a OS = automático; sem log = sem registro', () => {
    expect(ev.map((e) => [e.de, e.para, e.quem, e.tipo])).toEqual([
      ['', 'Orçamento', 'Larissa Garcia', 'pessoa'],
      ['Orçamento', 'Execução', 'Automático do portal', 'robo'],
      ['Execução', 'Concluída', SEM_REGISTRO, 'desconhecido'],
    ]);
  });
});

describe('audit + histórico genérico sem contar duas vezes', () => {
  const audit = eventosDeAudit([
    { entidade_id: '10', user_nome: 'Amelia', detalhes: { de: 'gerar_boleto', para: 'pago' }, created_at: '2026-11-01T10:00:00Z' },
    { entidade_id: '10', user_nome: 'Amelia', detalhes: { campo: 'anexo' }, created_at: '2026-11-01T10:01:00Z' },
  ], nomes);
  const hist = ladoHistGenerico([
    { caso: '10', status_de: 'gerar_boleto', status_para: 'pago', usuario_id: null, usuario_email: null, criado_em: '2026-11-01T10:00:01Z' },
    { caso: '10', status_de: 'pago', status_para: 'concluido', usuario_id: 'u1', usuario_email: null, criado_em: '2026-11-02T10:00:00Z' },
  ], { u1: 'Ana Souza' }, nomes);
  it('o movimento que os dois gravaram entra uma vez; o que só o trigger viu entra também', () => {
    const r = juntarSemRepetir(audit, hist);
    expect(r.map((e) => `${e.de}>${e.para}:${e.quem}`)).toEqual(['gerar_boleto>pago:Amelia', 'pago>concluido:Ana Souza']);
  });
});

describe('eventosSC (etapa refeita pelas ações)', () => {
  const t = (tipo: string, payload: Record<string, unknown>, min: number, autor: string | null = 'u1') =>
    ({ ticket_id: 'T1', autor_id: autor, tipo, payload, created_at: new Date(Date.UTC(2026, 10, 1) + min * 60000).toISOString() });
  it('diretoria → vendedor → diretoria → financeiro → comprador → concluída', () => {
    const r = eventosSC([
      t('sc_criada', {}, 0), t('qtd_alterada', { devolvido: true }, 10), t('sc_criada', { reenvio: true }, 20),
      t('qtd_alterada', { para: 2 }, 30), t('parecer_financeiro', { decisao: 'aprovado' }, 40), t('pc_emitido', {}, 50, 'u2'),
    ], { u1: 'Ana', u2: 'Bia' });
    expect(r.map((e) => `${e.de || '·'}>${e.para}`)).toEqual(['·>diretoria', 'diretoria>vendedor', 'vendedor>diretoria', 'diretoria>financeiro', 'financeiro>comprador', 'comprador>concluida']);
    expect(r[5].quem).toBe('Bia');
  });
  it('reprovar volta à diretoria; cancelar vai para cancelada', () => {
    const r = eventosSC([t('sc_criada', {}, 0), t('qtd_alterada', {}, 1), t('parecer_financeiro', { decisao: 'reprovado' }, 2), t('status', { para: 'cancelado' }, 3)], {});
    expect(r.slice(2).map((e) => `${e.de}>${e.para}`)).toEqual(['financeiro>diretoria', 'diretoria>cancelada']);
  });
});

describe('eventosTickets', () => {
  it('criação vira marco em "aberto"; status vira seta', () => {
    const r = eventosTickets([
      { ticket_id: 'A', autor_id: null, tipo: 'status', payload: { de: 'aberto', para: 'resolvido' }, created_at: '2026-11-02T00:00:00Z' },
      { ticket_id: 'A', autor_id: 'u1', tipo: 'criacao', payload: {}, created_at: '2026-11-01T00:00:00Z' },
    ], { u1: 'Ana' });
    expect(r.map((e) => [e.de, e.para, e.quem])).toEqual([['', 'aberto', 'Ana'], ['aberto', 'resolvido', 'Automático do portal']]);
  });
});

describe('eventosVendaMaquina', () => {
  const evProp: EventoProcesso[] = [
    { caso: '5', de: '', para: 'Enviar Proposta', em: '2026-10-01T10:00:00Z', quem: 'Mariano', tipo: 'pessoa' },
    { caso: '5', de: 'Enviar Proposta', para: 'AGUARDANDO RESPOSTA CLIENTE', em: '2026-10-02T10:00:00Z', quem: 'Mariano', tipo: 'pessoa' },
    { caso: '5', de: 'AGUARDANDO RESPOSTA CLIENTE', para: PROPOSTA_VENDIDA, em: '2026-10-10T10:00:00Z', quem: 'Mariano', tipo: 'pessoa' },
  ];
  const r = eventosVendaMaquina({
    desde: '2026-08-22T00:00:00-03:00',
    propostas: [{ id: 5, criado_em: '2026-10-01T10:00:00Z', id_fabrica_ref: '7' }, { id: 6, criado_em: '2026-08-21T12:00:00Z', id_fabrica_ref: null }],
    eventosProposta: evProp,
    fabricas: [{ id: 7, criado_em: '2026-09-20T10:00:00Z' }],
    pvms: [{ id: 3, proposta_id: 5, status: 'faturado', criado_em: '2026-10-05T10:00:00Z', criado_por: 'Mariano', enviado_omie_em: '2026-10-20T10:00:00Z', faturado_omie_em: '2026-10-21T10:00:00Z', faturado_por: 'Henri', status_desde: null }],
    scs: [{ id: 'T', criado_em: '2026-10-06T10:00:00Z', criado_por: { quem: 'Mariano', tipo: 'pessoa' }, pedido_fabrica_id: null, pedido_maquina_id: 3, pc_em: '2026-10-08T10:00:00Z', pc_por: { quem: 'Mariano', tipo: 'pessoa' } }],
  }, nomes);
  it('marcos de vários módulos em ordem de tempo, um caso por proposta; backfill fica fora', () => {
    expect(new Set(r.map((e) => e.caso))).toEqual(new Set(['5']));
    expect(r.map((e) => e.para)).toEqual([
      MARCOS_VENDA.fabrica, MARCOS_VENDA.proposta, MARCOS_VENDA.enviada, MARCOS_VENDA.pvm, MARCOS_VENDA.sc,
      MARCOS_VENDA.pc, MARCOS_VENDA.vendida, MARCOS_VENDA.omie, MARCOS_VENDA.faturado,
    ]);
    expect(r[0].de).toBe('');
    expect(r[3].de).toBe(MARCOS_VENDA.enviada);
    expect(r[8].quem).toBe('Henri');
  });
});

describe('noPeriodo e catálogo', () => {
  it('recorta pelo dia de Brasília', () => {
    const e = (em: string): EventoProcesso => ({ caso: '1', de: 'a', para: 'b', em, quem: 'x', tipo: 'pessoa' });
    const r = noPeriodo([e('2026-11-01T02:59:00Z'), e('2026-11-01T03:00:00Z'), e('2026-11-03T02:59:59Z')], '2026-11-01', '2026-11-02');
    expect(r.map((x) => x.em)).toEqual(['2026-11-01T03:00:00Z', '2026-11-03T02:59:59Z']);
  });
  it('todo processo tem rótulo, unidade e fase desconhecida com visual', () => {
    for (const p of PROCESSOS) {
      expect(p.rotulo && p.unidade).toBeTruthy();
      const v = p.visual('fase_que_nao_existe');
      expect(v.label && v.text && v.bg).toBeTruthy();
    }
    expect(processoInfo('nao-existe').id).toBe('os');
  });
});
