import { describe, expect, it } from 'vitest';
import {
  alertasDaMaquina, compraACaminho, decidirLink, idDoAnuncio, situacaoDoLink, tarefasPorPessoa, textoResumo,
  type Contexto, type Maquina, type Tarefa,
} from '../regras';

const OLX = 'https://sp.olx.com.br/regiao-de-bauru-e-marilia/agro-e-industria/trator-mahindra-6075-1234567890';
const ML = 'https://produto.mercadolivre.com.br/MLB-4455667788-trator-mahindra-6075-_JM';

describe('Fase 2 · conferência do link', () => {
  it('acha o número do anúncio no endereço', () => {
    expect(idDoAnuncio('olx', OLX)).toBe('1234567890');
    expect(idDoAnuncio('mercadolivre', ML)).toBe('4455667788');
    expect(idDoAnuncio('mercadolivre', 'https://www.mercadolivre.com.br/trator/p/MLB12345678')).toBe('12345678');
  });

  it('404 = fora; bloqueio e erro do site = incerto; página aberta = no ar', () => {
    expect(situacaoDoLink('olx', OLX, { status: 404, urlFinal: OLX, html: '' }).situacao).toBe('fora');
    expect(situacaoDoLink('olx', OLX, { status: 403, urlFinal: OLX, html: '' }).situacao).toBe('incerto');
    expect(situacaoDoLink('olx', OLX, { status: 503, urlFinal: OLX, html: '' }).situacao).toBe('incerto');
    expect(situacaoDoLink('olx', OLX, null).situacao).toBe('incerto');
    expect(situacaoDoLink('olx', OLX, { status: 200, urlFinal: OLX, html: '<meta property="og:title" content="Trator">' }).situacao).toBe('no_ar');
  });

  it('frase de "acabou" ou voltar para a lista = fora', () => {
    expect(situacaoDoLink('mercadolivre', ML, { status: 200, urlFinal: ML, html: '<h1>Publicação finalizada</h1>' }).situacao).toBe('fora');
    expect(situacaoDoLink('olx', OLX, { status: 200, urlFinal: OLX, html: 'Este anúncio não está mais disponível' }).situacao).toBe('fora');
    expect(situacaoDoLink('olx', OLX, { status: 200, urlFinal: 'https://sp.olx.com.br/agro-e-industria', html: '<title>Agro</title>' }).situacao).toBe('fora');
  });

  it('age só no 2º dia seguido fora (ou na hora com 404); no ar zera', () => {
    expect(decidirLink('fora', 'o link voltou para a lista', 0)).toEqual({ foraVezes: 1, agir: false });
    expect(decidirLink('fora', 'o link voltou para a lista', 1)).toEqual({ foraVezes: 2, agir: true });
    expect(decidirLink('fora', 'a página respondeu 404 (não existe)', 0).agir).toBe(true);
    expect(decidirLink('incerto', 'bloqueou', 1)).toEqual({ foraVezes: 1, agir: false });
    expect(decidirLink('no_ar', 'abriu', 3)).toEqual({ foraVezes: 0, agir: false });
  });
});

describe('Fase 2 · compra a caminho', () => {
  const scs = [{ numero: 36, produto: 'Mahindra 6075', modelo: '6075', marca: 'Mahindra' }, { numero: 40, produto: 'Roçadeira KDD 180 S' }];
  it('casa pelo modelo, exigindo o número', () => {
    expect(compraACaminho('Mahindra 6075', scs)?.numero).toBe(36);
    expect(compraACaminho('Roçadeira KDD 180 S', scs)?.numero).toBe(40);
    expect(compraACaminho('Roçadeira KDD 150 S', scs)).toBeNull();
    expect(compraACaminho('Grade Aradora', scs)).toBeNull();
  });

  it('modelo sem unidade esperando a SC não cobra anunciar', () => {
    const m: Maquina = {
      id: 'm:X', unidade: 'modelo', nome: 'Mahindra 6075', descricao: '', tipo: 'trator', marca: '', empresas: ['NOVA'], qtd: 0, dias: 10,
      foto: null, codigos: [], status: 'disponivel', reservadaDias: null, pedido: null, valorOmie: 0, preco: 100, ficha: null, postsMarketing: 0, aCaminho: 'SC #36',
    };
    const ctx: Contexto = { maquinas: [m], anuncios: [], canais: [], meta: { trator: ['olx'], implemento: [], usado: [] }, hoje: '2026-12-11' };
    expect(alertasDaMaquina(m, ctx)).not.toContain('sem_divulgacao');
    expect(alertasDaMaquina({ ...m, aCaminho: null }, ctx)).toContain('sem_divulgacao');
  });
});

describe('Fase 2 · resumo da manhã', () => {
  const t = (tipo: Tarefa['tipo'], donoId: string | null = null): Tarefa => ({ id: `${tipo}${Math.random()}`, tipo, urgencia: 1, maquinaId: 'm', titulo: '', detalhe: '', dono: null, donoId });
  it('distribui: dono, responsável do usado e pessoas do resumo', () => {
    const r = tarefasPorPessoa([t('renovar', 'ana'), t('remover', 'ana'), t('completar_ficha'), t('anunciar'), t('definir_preco')], { resumoPara: ['bia', 'caio'], responsavelUsado: 'dan' });
    expect(r.get('ana')?.length).toBe(2);
    expect(r.get('dan')?.map((x) => x.tipo)).toEqual(['completar_ficha']);
    expect(r.get('bia')?.length).toBe(2);
    expect(r.get('caio')?.length).toBe(2);
  });
  it('texto na ordem de urgência, com plural', () => {
    expect(textoResumo([t('renovar'), t('remover'), t('renovar'), t('anunciar')])).toBe('1 para tirar do ar · 1 máquina sem anúncio · 2 para renovar');
    expect(textoResumo([])).toBe('');
  });
});
