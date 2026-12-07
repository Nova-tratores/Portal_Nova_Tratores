import { describe, expect, it } from 'vitest';
import { eventosDoGatilho, type LinhaGatilho } from '../historico';

const l = (p: Partial<LinhaGatilho>): LinhaGatilho => ({ em: '2026-12-07T10:00:00Z', operacao: 'alterou', campo: null, de: null, para: null, usuario_id: 'u1', usuario_email: 'a@b', sistema: false, ...p });

describe('eventosDoGatilho', () => {
  it('criou', () => {
    expect(eventosDoGatilho([l({ operacao: 'criou', para: 'pedido' })])[0].descricao).toBe('Criou a requisição');
  });
  it('robô mandou ao financeiro: fase + carimbo ignorado', () => {
    const ev = eventosDoGatilho([
      l({ campo: 'status', de: 'aguardando', para: 'financeiro', usuario_id: null, sistema: true }),
      l({ campo: 'enviado_financeiro_data', de: null, para: '2026-12-07', usuario_id: null, sistema: true }),
    ]);
    expect(ev).toHaveLength(1);
    expect(ev[0].descricao).toBe('Enviou ao financeiro');
    expect(ev[0].sistema).toBe(true);
  });
  it('mesma gravação com anexo + valor vira 2 frases; instantes diferentes não se juntam', () => {
    const ev = eventosDoGatilho([
      l({ campo: 'foto_nf', de: null, para: 'x.pdf' }),
      l({ campo: 'valor_despeza', de: '0,00', para: '150,00' }),
      l({ em: '2026-12-07T11:00:00Z', campo: 'fornecedor', de: '', para: 'LOJA X' }),
    ]);
    expect(ev.map((e) => e.descricao)).toEqual(['Anexou Nota Fiscal', 'Alterou Valor', 'Alterou Fornecedor']);
    expect(ev[1].detalhe).toBe('de R$ 0,00 para R$ 150,00');
  });
  it('autorização e pago', () => {
    const ev = eventosDoGatilho([
      l({ campo: 'autorizacao_status', de: 'aguardando', para: 'autorizada' }),
      l({ em: '2026-12-07T12:00:00Z', campo: 'pago', de: 'false', para: 'true' }),
    ]);
    expect(ev.map((e) => e.descricao)).toEqual(['AUTORIZADA pelo Diretor', 'Marcou como PAGO']);
  });
});
