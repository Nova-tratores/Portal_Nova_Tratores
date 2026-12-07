import { describe, expect, it } from 'vitest';
import { pendenciaPrincipal, tituloSemTipo } from '../pendencia';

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
