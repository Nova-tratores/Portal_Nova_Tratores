import { describe, it, expect } from 'vitest';
import { categoriaTexto, acoesAudit, atividadesDeAudit, atividadesDeTexto, resumirAtividades } from '../atividades';
import type { EventoProcesso } from '../mineracao';

describe('categoriaTexto', () => {
  it('tira números, valores e o que vem depois de ":"', () => {
    expect(categoriaTexto('Horas alterado: de "2" para "3"')).toBe('Horas alterado');
    expect(categoriaTexto('Técnico 2 alterado')).toBe('Técnico alterado');
    expect(categoriaTexto('PPV PPV-0612 gerado automaticamente')).toBe('PPV gerado automaticamente');
    expect(categoriaTexto('Remessa 3797 faturada — NF-e 8555')).toBe('Remessa faturada');
    expect(categoriaTexto('')).toBe('Sem descrição');
  });
});

describe('acoesAudit', () => {
  it('edição vira uma ação por campo; código conhecido ganha nome', () => {
    expect(acoesAudit('editar', { mudancas: [{ rotulo: 'Valor' }, { campo: 'obs', rotulo: 'Observação' }] })).toEqual(['Editou: Valor', 'Editou: Observação']);
    expect(acoesAudit('enviar_omie', null)).toEqual(['Enviou à Omie']);
    expect(acoesAudit('regravar_tela', null)).toEqual(['Regravar tela']);
  });
});

describe('resumirAtividades', () => {
  const t = (h: number) => new Date(Date.UTC(2026, 10, 1) + h * 3600000).toISOString();
  const ev = (caso: string, de: string, para: string, h: number): EventoProcesso => ({ caso, de, para, em: t(h), quem: 'x', tipo: 'pessoa' });
  const eventos = [ev('1', '', 'A', 0), ev('1', 'A', 'B', 10), ev('1', 'B', 'Fim', 20), ev('2', '', 'A', 0)];
  const ativ = [
    ...atividadesDeTexto([
      { caso: '1', acao: 'Horas alterado: de "1" para "2"', usuario: 'Ana', em: t(5) },
      { caso: '1', acao: 'Horas alterado', usuario: 'Ana', em: t(12) },
      { caso: '1', acao: 'Impressão de PDF realizada', usuario: 'Bia', em: t(25) },
      { caso: '2', acao: 'Horas alterado', usuario: 'Bia', em: t(1) },
    ], {}),
    ...atividadesDeAudit([{ entidade_id: '1', user_nome: 'Ana', acao: 'mover_status', detalhes: null, created_at: t(10) }], {}),
  ];
  const r = resumirAtividades(ativ, eventos, ['Fim']);
  it('conta ações e pessoas, ignora troca de fase do audit', () => {
    expect(r.total).toBe(4);
    expect(r.porAcao[0]).toEqual(['Horas alterado', 3]);
    expect(r.porPessoa.map(([q, n]) => `${q}=${n}`)).toEqual(['Ana=2', 'Bia=2']);
  });
  it('põe cada ação na fase em que o caso estava', () => {
    expect(r.porFase.A.n).toBe(2);
    expect(r.porFase.B.n).toBe(1);
    expect(r.porFase.Fim.n).toBe(1);
  });
  it('retrabalho = ação depois de encerrado; casos mais trabalhosos', () => {
    expect(r.depoisDeEncerrado).toMatchObject({ n: 1, casos: 1 });
    expect(r.maisTrabalhosos[0]).toMatchObject({ caso: '1', n: 3, fase: 'Fim' });
  });
});
