import { describe, it, expect } from 'vitest';
import { indicadores, negociosParados, alertasFunil, foraDaMeta, htmlRelatorio, type VisitaQ, type NegocioQ } from '../qualidade-semanal';
import { semRetornoJustificado, passosConcretos, implementoGenerico, maquinaEspecifica, situacaoComNumero } from '../regras-visita';

// Visitas reais do Matheus (dez/2026)
const v = (o: Partial<VisitaQ>): VisitaQ => ({ id: 1, vendedor_id: 28, propriedade_id: 10, data_visita: '2026-12-08T12:00:00Z', tipo: 'presencial', pessoa_ids: [1], maquina_ids: [], ...o });
const V2161 = v({ id: 2161, resumo: 'gostou da roçadeira kdd 130 da camac e do pulverizador [...] passei os valores para ele e as formas de pagamento', proximos_passos: 'Sem retorno: vamos conversar\nQuero negociar' });
const V2162 = v({ id: 2162, resumo: 'eles estão agora começando a tomar conta de 4 mil goiaba vão precisar de implemento agrícola e outros pro futuro um trator', proximos_passos: 'Sem retorno: vamos conversar' });
const V2170 = v({ id: 2170, tipo: 'telefonema', resumo: 'Suely e seu esposo tinha pedido orçamento de um implemento para pulverização de herbicidas', proximos_passos: 'Aguardando resposta do cliente que vai conversar com a família a respeito' });
const BOA = v({ id: 9, resumo: 'Conversei com o Fernando sobre a plantadeira de 7 linhas, 300 alqueires de soja', proximos_passos: 'Levar proposta dia 15', data_proximo_contato: '2026-12-15', negocio_id: 5, maquina_ids: [3] });

describe('regras copiadas do app', () => {
  it('mesmas respostas que o app', () => {
    expect(semRetornoJustificado('Sem retorno: vamos conversar')).toBe(false);
    expect(semRetornoJustificado('Sem retorno: Comprou com a concorrência')).toBe(true);
    expect(passosConcretos('Levar proposta')).toBe(true);
    expect(implementoGenerico(V2162.resumo)).toBe(true);
    expect(maquinaEspecifica(V2161.resumo)).toBe(true);
    expect(situacaoComNumero(V2162.resumo)).toBe(true);
  });
});

describe('indicadores da semana', () => {
  it('conta o que o relatório do Matheus mostrou', () => {
    const { ind, oportunidades } = indicadores([V2161, V2162, V2170, BOA]);
    expect(ind).toMatchObject({ visitas: 4, presenciais: 3, comMaquina: 1, comData: 1, semRetornoVago: 2, passoVago: 2, implementoGenerico: 2, pessoaCitadaFaltando: 1 });
    expect(oportunidades.map((o) => o.id).sort()).toEqual([2161, 2162, 2170]);
    expect(foraDaMeta(ind)).toMatchObject({ comMaquina: true, interesseSemNegocio: true });
  });
});

describe('negócios parados', () => {
  const arbo: NegocioQ = { id: 22, vendedor_id: 28, propriedade_id: 279737, status: 'apresentacao_proposta', valor: 103000, data_fechamento_prevista: '2026-12-04', updated_at: '2026-11-10T16:31:00Z', maquina_familia: 'Pulverizador', maquina_marca: 'KUHN', maquina_modelo: 'ARBO 2000' };
  it('vencido e parado', () => {
    const [p] = negociosParados([arbo, { ...arbo, id: 1, status: 'fechamento_positivo' }], '2026-12-10');
    expect(p.negocio.id).toBe(22);
    expect(p.motivo).toBe('fechamento previsto para 04/12/2026 já passou · sem atualização há 29 dias');
  });
  it('chave do aviso muda quando a data muda (avisa de novo só quando vencer outra vez)', () => {
    expect(alertasFunil([arbo], '2026-12-10')[0].chave).toBe('funil:22:vencido:2026-12-04');
    expect(alertasFunil([{ ...arbo, data_fechamento_prevista: '2027-01-10' }], '2026-12-10')[0].chave).toBe('funil:22:parado:1');
  });
  it('html grifa o que está fora da meta', () => {
    const { ind, oportunidades } = indicadores([V2161]);
    const html = htmlRelatorio([{ nome: 'MATHEUS', ind, oportunidades, parados: negociosParados([arbo], '2026-12-10'), negociosAbertos: 2, missoes: { abertas: 104, concluidasNaSemana: 0 } }],
      { de: '2026-12-03', ate: '2026-12-09' }, () => 'Cliente', 'https://portal.novatratores.com/comercial/crm-vendas');
    expect(html).toContain('Qualidade das visitas — 03/12/2026 a 09/12/2026');
    expect(html).toContain('ARBO 2000');
    expect(html).toContain('#fde047');
  });
});
