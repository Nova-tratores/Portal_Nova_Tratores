import { describe, expect, it } from 'vitest';
import { checklistReq, pendenciaPrincipal, proximoPasso, tituloSemTipo } from '../pendencia';

const base = { id: 1, status: 'pedido', tipo: 'Peças', valor_despeza: '100,00', fornecedor: 'Loja X', foto_nf: 'a.pdf' };

describe('pendenciaPrincipal', () => {
  it('nada faltando → null', () => {
    expect(pendenciaPrincipal(base)).toBeNull();
  });
  it('autorização vem antes de tudo', () => {
    expect(pendenciaPrincipal({ ...base, valor_despeza: '0', autorizacao_status: 'aguardando' })?.chave).toBe('esperando_diretor');
    expect(pendenciaPrincipal({ ...base, autorizacao_status: 'falta_pedir' })?.chave).toBe('pedir_autorizacao');
    expect(pendenciaPrincipal({ ...base, status: 'recusada' })?.chave).toBe('nao_autorizada');
  });
  it('falta valor > sem fornecedor > falta NF > a cobrar', () => {
    const tudo = { ...base, valor_despeza: '0,00', fornecedor: '', foto_nf: '' };
    expect(pendenciaPrincipal(tudo, { aCobrar: true })?.chave).toBe('falta_valor');
    expect(pendenciaPrincipal({ ...tudo, valor_despeza: '5' }, { aCobrar: true })?.chave).toBe('sem_fornecedor');
    expect(pendenciaPrincipal({ ...tudo, valor_despeza: '5', fornecedor: 'F' }, { aCobrar: true })?.chave).toBe('falta_nf');
    expect(pendenciaPrincipal(base, { aCobrar: true })?.chave).toBe('a_cobrar');
  });
  it('recibo não vale como NF em Peças; nota achada no Omie troca o "falta NF"', () => {
    const r = { ...base, foto_nf: '', recibo_fornecedor: 'r.jpg' };
    expect(pendenciaPrincipal(r)?.chave).toBe('falta_nf');
    expect(pendenciaPrincipal(r, { notaAchada: true })?.chave).toBe('nota_achada');
  });
  it('alimentação: sem fornecedor ok; precisa de anexo (recibo serve)', () => {
    const a = { ...base, tipo: 'Alimentação', fornecedor: '', foto_nf: '' };
    expect(pendenciaPrincipal(a)?.chave).toBe('falta_anexo');
    expect(pendenciaPrincipal({ ...a, recibo_fornecedor: 'r.jpg' })).toBeNull();
  });
  it('lixeira não mostra nada', () => {
    expect(pendenciaPrincipal({ ...base, status: 'lixeira', valor_despeza: '0' })).toBeNull();
  });
});

describe('tituloSemTipo', () => {
  it('tira o prefixo igual ao tipo (sem ligar para acento/caixa)', () => {
    expect(tituloSemTipo('Alimentação - OS OS-0921 (5050)', 'Alimentação')).toBe('OS OS-0921 (5050)');
    expect(tituloSemTipo('ALIMENTACAO: ALMOÇO', 'Alimentação')).toBe('ALMOÇO');
  });
  it('não mexe quando não é prefixo inteiro', () => {
    expect(tituloSemTipo('ABASTECIMENTO FOX', 'Veicular Abastecimento')).toBe('ABASTECIMENTO FOX');
    expect(tituloSemTipo('PEÇASXYZ', 'Peças')).toBe('PEÇASXYZ');
  });
  it('nunca fica vazio', () => {
    expect(tituloSemTipo('ALIMENTAÇÃO', 'Alimentação')).toBe('ALIMENTAÇÃO');
  });
});


describe('checklistReq', () => {
  it('Peças: fornecedor, valor, NF, pago', () => {
    const c = checklistReq({ id: 1, tipo: 'Peças', fornecedor: 'F', valor_despeza: '0', foto_nf: 'x', pago: false });
    expect(c.map((i) => [i.chave, i.ok])).toEqual([['fornecedor', true], ['valor', false], ['nf', true], ['pago', false]]);
  });
  it('Alimentação: sem fornecedor, anexo no lugar da NF', () => {
    const c = checklistReq({ id: 1, tipo: 'Alimentação', valor_despeza: '30', recibo_fornecedor: 'r' });
    expect(c.map((i) => i.chave)).toEqual(['valor', 'anexo', 'pago']);
    expect(c.find((i) => i.chave === 'anexo')?.ok).toBe(true);
  });
});

describe('proximoPasso', () => {
  it('pedido → botão para aguardando nota', () => {
    expect(proximoPasso({ id: 1, status: 'pedido' }).avancarPara).toBe('aguardando');
  });
  it('aguardando → botão para o financeiro', () => {
    expect(proximoPasso({ id: 1, status: 'aguardando' }).avancarPara).toBe('financeiro');
  });
  it('autorização travada: sem botão', () => {
    expect(proximoPasso({ id: 1, status: 'pedido', autorizacao_status: 'falta_pedir' }).avancarPara).toBeNull();
    expect(proximoPasso({ id: 1, status: 'completa', autorizacao_status: 'aguardando' }).avancarPara).toBeNull();
    expect(proximoPasso({ id: 1, status: 'recusada' }).avancarPara).toBeNull();
  });
  it('autorizada na fase de autorização → pode seguir para aguardando nota', () => {
    expect(proximoPasso({ id: 1, status: 'completa', autorizacao_status: 'autorizada' }).avancarPara).toBe('aguardando');
  });
  it('financeiro: fim', () => {
    expect(proximoPasso({ id: 1, status: 'financeiro' }).avancarPara).toBeNull();
  });
});
