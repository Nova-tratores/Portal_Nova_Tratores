import { describe, expect, it } from 'vitest';
import {
  CANAIS_PADRAO, META_PADRAO, agruparMaquinas, alertasDaMaquina, alertasDoAnuncio, canalDoLink, classificarTipo, cobertura,
  duplicadoDe, kpis, podeAnunciar, statusEfetivo, tarefasDoDia, type Anuncio, type Contexto, type ItemEstoque, type Maquina,
} from '../regras';
import { gerarExemplos } from '../exemplos';

const HOJE = '2026-12-10';
const item = (o: Partial<ItemEstoque>): ItemEstoque => ({
  codigo: 'X1', codigoProduto: 1, conta: 'nova', descricao: 'ROCADEIRA KDD 150 S', familia: 'Roçadeira', marca: 'Kamaq',
  estoque: 1, dias: 10, foto: null, valorOmie: 19000, modelo: 'ROCADEIRA KDD 150 S', ...o,
});
const anuncio = (o: Partial<Anuncio>): Anuncio => ({
  id: 'a1', codigo: 'A1', maquinaId: 'm:ROCADEIRA KDD 150 S', canalId: 'olx', link: 'https://olx.com.br/x', conta: 'Conta da Nova',
  dono: 'Vendedor 1', donoAtivo: true, publicadoEm: '2026-12-05', renovadoEm: null, preco: 19000, status: 'ativo', ...o,
});
const ctx = (maquinas: Maquina[], anuncios: Anuncio[]): Contexto => ({ maquinas, anuncios, canais: CANAIS_PADRAO, meta: META_PADRAO, hoje: HOJE });

describe('classificarTipo', () => {
  it('usado pela família ou pelo código USA-', () => {
    expect(classificarTipo({ familia: 'Implemento Seminovo', descricao: '', codigo: 'X', modelo: 'X' })).toBe('usado');
    expect(classificarTipo({ familia: 'Distribuidor', descricao: '', codigo: 'USA-30771', modelo: 'X' })).toBe('usado');
  });
  it('trator pela família ou modelo Mahindra; o resto é implemento', () => {
    expect(classificarTipo({ familia: 'Trator Novo', descricao: '', codigo: 'X', modelo: 'X' })).toBe('trator');
    expect(classificarTipo({ familia: '', descricao: '', codigo: 'X', modelo: 'trator Mahindra 6075E' })).toBe('trator');
    expect(classificarTipo({ familia: 'Roçadeira', descricao: '', codigo: 'X', modelo: 'ROCADEIRA KD 132' })).toBe('implemento');
  });
});

describe('agruparMaquinas', () => {
  it('novo iguais viram UM modelo (soma e junta empresas); usado fica por unidade', () => {
    const ms = agruparMaquinas([
      item({ codigo: 'A' }), item({ codigo: 'B', conta: 'castro', dias: 40 }),
      item({ codigo: 'USA-1', familia: 'Implemento Seminovo' }), item({ codigo: 'USA-2', familia: 'Implemento Seminovo' }),
    ], [], HOJE);
    const novo = ms.find((m) => m.unidade === 'modelo')!;
    expect(novo.qtd).toBe(2);
    expect(novo.empresas).toEqual(['NOVA', 'CASTRO']);
    expect(novo.dias).toBe(40);
    expect(ms.filter((m) => m.unidade === 'unidade')).toHaveLength(2);
  });
  it('modelo só fica Reservado quando todas as unidades estão reservadas', () => {
    const reserva = [{ codigo: 'A', desde: '2026-12-01', pedido: 'PVM-0009' }];
    expect(agruparMaquinas([item({ codigo: 'A' }), item({ codigo: 'B' })], reserva, HOJE)[0].status).toBe('disponivel');
    const so = agruparMaquinas([item({ codigo: 'A' })], reserva, HOJE)[0];
    expect(so.status).toBe('reservada');
    expect(so.reservadaDias).toBe(9);
    expect(so.pedido).toBe('PVM-0009');
  });
});

describe('status e alertas', () => {
  const [m] = agruparMaquinas([item({})], [], HOJE);
  const comPreco: Maquina = { ...m, preco: 19000 };

  it('máquina vendida derruba o anúncio ativo para Pendente de remoção', () => {
    expect(statusEfetivo({ status: 'ativo' }, { status: 'vendida' })).toBe('pendente_remocao');
    expect(statusEfetivo({ status: 'removido' }, { status: 'vendida' })).toBe('removido');
    expect(statusEfetivo({ status: 'ativo' }, { status: 'disponivel' })).toBe('ativo');
  });
  it('renovar pelo prazo DO CANAL', () => {
    const c = ctx([comPreco], [anuncio({ canalId: 'fb-marketplace', publicadoEm: '2026-12-01' }), anuncio({ id: 'a2', canalId: 'olx', publicadoEm: '2026-12-01' })]);
    expect(alertasDoAnuncio(c.anuncios[0], c)).toContain('renovar');      // 9 dias > 7 do Marketplace
    expect(alertasDoAnuncio(c.anuncios[1], c)).not.toContain('renovar');  // 9 dias < 15 da OLX
  });
  it('conta de quem saiu, preço diferente e duplicado', () => {
    const c = ctx([comPreco], [anuncio({ donoAtivo: false, preco: 20000 }), anuncio({ id: 'a2' })]);
    const al = alertasDoAnuncio(c.anuncios[0], c);
    expect(al).toEqual(expect.arrayContaining(['conta_saiu', 'preco_diferente', 'duplicado']));
    expect(duplicadoDe(comPreco.id, 'olx', c)?.id).toBe('a1');
    expect(duplicadoDe(comPreco.id, 'mercadolivre', c)).toBeNull();
  });
  it('sem divulgação só a partir de 3 dias no estoque', () => {
    expect(alertasDaMaquina({ ...comPreco, dias: 2 }, ctx([], []))).not.toContain('sem_divulgacao');
    expect(alertasDaMaquina({ ...comPreco, dias: 3 }, ctx([], []))).toContain('sem_divulgacao');
  });
  it('post do Marketing conta como divulgação e como canal da meta', () => {
    const mk = { ...comPreco, postsMarketing: 2 };
    expect(alertasDaMaquina(mk, ctx([mk], []))).not.toContain('sem_divulgacao');
  });
  it('usado sem ficha não anuncia; vendida também não', () => {
    const usado: Maquina = { ...comPreco, tipo: 'usado', ficha: { completa: false, fotos: 2 } };
    expect(podeAnunciar(usado).ok).toBe(false);
    expect(alertasDaMaquina(usado, ctx([usado], []))).toContain('falta_ficha');
    expect(podeAnunciar({ ...usado, ficha: { completa: true, fotos: 7 } }).ok).toBe(true);
    expect(podeAnunciar({ ...comPreco, status: 'vendida' }).ok).toBe(false);
  });
  it('cobertura pela meta do tipo', () => {
    const c = ctx([comPreco], [anuncio({}), anuncio({ id: 'a2', canalId: 'wa-status' })]);
    const cob = cobertura(comPreco, c);
    expect(cob.meta).toEqual(META_PADRAO.implemento);
    expect(cob.faltam).toEqual(['fb-marketplace']);
    expect(cob.pct).toBe(67);
  });
});

describe('fila do dia e números', () => {
  it('remover vem antes de tudo e é do dono do anúncio', () => {
    const [m] = agruparMaquinas([item({})], [], HOJE);
    const vendida: Maquina = { ...m, status: 'vendida', pedido: 'PVM-0001' };
    const outra: Maquina = { ...m, id: 'm:OUTRA', nome: 'Outra', dias: 10 };
    const c = ctx([vendida, outra], [anuncio({ dono: 'Vendedor 2' })]);
    const t = tarefasDoDia(c);
    expect(t[0].tipo).toBe('remover');
    expect(t[0].dono).toBe('Vendedor 2');
    expect(t.some((x) => x.tipo === 'anunciar' && x.maquinaId === 'm:OUTRA')).toBe(true);
    const k = kpis(c);
    expect(k.pendentesRemocao).toBe(1);
    expect(k.disponiveis).toBe(1);
    expect(k.semAnuncio).toBe(1);
  });
});

describe('canalDoLink', () => {
  it('reconhece o canal pelo endereço', () => {
    expect(canalDoLink('https://sp.olx.com.br/regiao/agro/anuncio-123')).toBe('olx');
    expect(canalDoLink('https://produto.mercadolivre.com.br/MLB-123')).toBe('mercadolivre');
    expect(canalDoLink('https://www.facebook.com/marketplace/item/1')).toBe('fb-marketplace');
    expect(canalDoLink('https://www.facebook.com/groups/abc/posts/1')).toBe('fb-grupo');
    expect(canalDoLink('https://exemplo.com')).toBeNull();
  });
});

describe('exemplos', () => {
  it('determinísticos, com vendida e duplicado garantidos', () => {
    const ms = agruparMaquinas([item({ codigo: 'A' }), item({ codigo: 'B', modelo: 'PULVERIZADOR 600', descricao: 'PULVERIZADOR 600' })], [], HOJE);
    const e1 = gerarExemplos(ms, HOJE), e2 = gerarExemplos(ms, HOJE);
    expect(e1).toEqual(e2);
    expect(e1.maquinas.some((m) => m.status === 'vendida')).toBe(true);
    const c = ctx(e1.maquinas, e1.anuncios);
    expect(e1.anuncios.some((a) => alertasDoAnuncio(a, c).includes('duplicado'))).toBe(true);
  });
});
