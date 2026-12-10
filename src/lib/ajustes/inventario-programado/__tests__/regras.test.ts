import { describe, it, expect } from 'vitest';
import {
  proximaData, proximaDataDepoisDe, somarMeses, diferenca, divergente, novaQtd, validarEnvio, precisaFoto,
  pendentesDeDecisao, destinoAoConcluir, aplicaveis, lotes, resumo, podeAcao, papelDaVez,
  saldoMudou, motivoOmie, numeroRodada, acharPorCodigo, cmpLocacao, totalAchado, localPrincipal, locacaoMudou, precisaRecontar, limiteItens,
  unificarLeituras, contagemDobrada, pedeRecontagem, cruzarEmpresas, totaisCruzados,
  type ItemRegra, type RodadaPapeis,
} from '../regras';

const item = (p: Partial<ItemRegra>): ItemRegra => ({ saldo_na_contagem: 2, qtd_contada: null, cmc: 100, ...p });

describe('datas e recorrência', () => {
  it('mensal respeita o fim do mês', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(proximaData('mensal', '2026-12-15')).toBe('2027-01-15');
  });
  it('semanal/quinzenal/trimestral/semestral e única', () => {
    expect(proximaData('semanal', '2026-12-03')).toBe('2026-12-10');
    expect(proximaData('quinzenal', '2026-12-03')).toBe('2026-12-17');
    expect(proximaData('trimestral', '2026-12-03')).toBe('2027-03-03');
    expect(proximaData('semestral', '2026-12-03')).toBe('2027-06-03');
    expect(proximaData('unica', '2026-12-03')).toBeNull();
  });
  it('pula as datas que ficaram para trás', () => {
    expect(proximaDataDepoisDe('semanal', '2026-11-01', '2026-11-20')).toBe('2026-11-22');
  });
});

describe('diferença e aplicação', () => {
  it('diferença = contado − saldo na contagem', () => {
    expect(diferenca(item({ qtd_contada: 1 }))).toBe(-1);
    expect(diferenca(item({ qtd_contada: null }))).toBeNull();
    expect(divergente(item({ qtd_contada: 2 }))).toBe(false);
  });
  it('aplica a diferença sobre o saldo do dia (venda no meio não se perde)', () => {
    // contou 1 com saldo 2 (falta 1); depois vendeu 1 → saldo hoje 1 → fica 0
    const i = item({ qtd_contada: 1 });
    expect(novaQtd(1, i)).toBe(0);
    expect(saldoMudou(i, 1)).toBe(true);
    expect(saldoMudou(i, 2)).toBe(false);
  });
});

describe('envio para aprovação', () => {
  it('exige tudo contado e diferença explicada', () => {
    const r = validarEnvio([item({ qtd_contada: 1 }), item({ qtd_contada: null })]);
    expect(r.ok).toBe(false);
    expect(r.semContagem).toBe(1);
    expect(r.semExplicacao).toBe(1);
    expect(validarEnvio([item({ qtd_contada: 1, observacao: 'vendida sem nota' })]).ok).toBe(true);
    expect(validarEnvio([]).ok).toBe(false);
  });
  it('máquina em demonstração não exige foto da plaqueta', () => {
    const demo = item({ id: 'd1', qtd_contada: 1, saldo_na_contagem: 1, origem: 'demo' });
    expect(precisaFoto(demo)).toBe(false);
    expect(validarEnvio([demo], { fotoObrigatoria: true, fotosPorItem: {} }).ok).toBe(true);
  });

  it('foto da plaqueta obrigatória: item contado > 0 precisa de foto; contado 0 não', () => {
    const itens = [item({ id: 'a', qtd_contada: 2 }), item({ id: 'b', qtd_contada: 0, observacao: 'não está no pátio' })];
    expect(validarEnvio(itens).ok).toBe(true);
    const sem = validarEnvio(itens, { fotoObrigatoria: true, fotosPorItem: {} });
    expect(sem).toMatchObject({ ok: false, semFoto: 1 });
    expect(sem.mensagem).toMatch(/foto da plaqueta/);
    expect(validarEnvio(itens, { fotoObrigatoria: true, fotosPorItem: { a: 1 } }).ok).toBe(true);
  });
});

describe('aprovação por item', () => {
  const itens = [
    item({ id: 'a', qtd_contada: 1, observacao: 'x x x' }),
    item({ id: 'b', qtd_contada: 3, observacao: 'x x x' }),
    item({ id: 'c', qtd_contada: 2 }), // sem diferença: não precisa decidir
  ];
  it('chefe só decide as diferenças', () => {
    expect(pendentesDeDecisao(itens, 'com_chefe').map((i) => i.id)).toEqual(['a', 'b']);
    expect(destinoAoConcluir(itens, 'com_chefe').ok).toBe(false);
  });
  it('chefe aprova um e recusa outro → vai para o sistema só com o aprovado', () => {
    const d = itens.map((i) => i.id === 'a' ? { ...i, decisao_chefe: 'aprovado' as const } : i.id === 'b' ? { ...i, decisao_chefe: 'recusado' as const } : i);
    expect(destinoAoConcluir(d, 'com_chefe')).toMatchObject({ ok: true, proxima: 'com_sistema' });
    expect(pendentesDeDecisao(d, 'com_sistema').map((i) => i.id)).toEqual(['a']);
    const s = d.map((i) => i.id === 'a' ? { ...i, decisao_sistema: 'aprovado' as const } : i);
    expect(destinoAoConcluir(s, 'com_sistema')).toMatchObject({ ok: true, proxima: 'aplicando' });
    expect(aplicaveis(s).map((i) => i.id)).toEqual(['a']);
  });
  it('recontar devolve para a contagem', () => {
    const d = itens.map((i) => i.id === 'a' ? { ...i, decisao_chefe: 'recontar' as const } : i.id === 'b' ? { ...i, decisao_chefe: 'aprovado' as const } : i);
    expect(destinoAoConcluir(d, 'com_chefe')).toMatchObject({ ok: true, proxima: 'contando', recontar: 1 });
  });
  it('nada aprovado pelos dois → conclui sem ir à Omie', () => {
    const d = itens.map((i) => ({ ...i, decisao_chefe: 'recusado' as const }));
    expect(destinoAoConcluir(d, 'com_chefe').proxima).toBe('com_sistema');
    expect(destinoAoConcluir(d, 'com_sistema').proxima).toBe('aplicada');
  });
  it('item já aplicado não vai de novo', () => {
    const i = item({ qtd_contada: 1, decisao_chefe: 'aprovado', decisao_sistema: 'aprovado', ajuste_codigo: '123' });
    expect(aplicaveis([i])).toEqual([]);
  });
});

describe('máquina em demonstração', () => {
  // saldo esperado 1 = "está no cliente"; 0 contado = não estava
  const demo = (p: Partial<ItemRegra>) => item({ origem: 'demo', saldo_na_contagem: 1, ...p });
  it('confirmada no cliente não diverge; fora do cliente pede explicação', () => {
    expect(divergente(demo({ qtd_contada: 1 }))).toBe(false);
    expect(validarEnvio([demo({ qtd_contada: 0 })]).semExplicacao).toBe(1);
  });
  it('nunca vai para a Omie, mesmo aprovada', () => {
    const d = demo({ qtd_contada: 0, observacao: 'voltou para a loja', decisao_chefe: 'aprovado', decisao_sistema: 'aprovado' });
    expect(aplicaveis([d])).toEqual([]);
    expect(destinoAoConcluir([d], 'com_sistema').proxima).toBe('aplicada');
  });
  it('resumo separa as demonstrações da sobra/falta de estoque', () => {
    const r = resumo([demo({ qtd_contada: 0 }), demo({ qtd_contada: 1 }), item({ qtd_contada: 1 })]);
    expect(r).toMatchObject({ demos: 2, demosForaDoCliente: 1, divergentes: 2, faltas: 1, valorFalta: -100 });
  });
});

describe('lotes e resumo', () => {
  it('lotes de 10', () => {
    expect(lotes(Array.from({ length: 23 }, (_, i) => i)).map((l) => l.length)).toEqual([10, 10, 3]);
  });
  it('resumo soma sobras e faltas em R$', () => {
    const r = resumo([item({ qtd_contada: 1 }), item({ qtd_contada: 4 }), item({ qtd_contada: 2 })]);
    expect(r).toMatchObject({ total: 3, contados: 3, divergentes: 2, sobras: 1, faltas: 1, valorSobra: 200, valorFalta: -100, valorLiquido: 100 });
  });
});

describe('quem pode', () => {
  const r = (etapa: RodadaPapeis['etapa']): RodadaPapeis => ({ etapa, responsavel_id: 'mar', aprovador1_id: 'chefe', aprovador2_id: 'henri' });
  it('só o responsável conta, e só na contagem', () => {
    expect(podeAcao('contar', r('contando'), 'mar')).toBe(true);
    expect(podeAcao('contar', r('contando'), 'chefe')).toBe(false);
    expect(podeAcao('contar', r('com_chefe'), 'mar')).toBe(false);
  });
  it('aprovação em sequência', () => {
    expect(papelDaVez('com_chefe')).toBe('aprovador1');
    expect(podeAcao('decidir', r('com_chefe'), 'chefe')).toBe(true);
    expect(podeAcao('decidir', r('com_chefe'), 'henri')).toBe(false);
    expect(podeAcao('decidir', r('com_sistema'), 'henri')).toBe(true);
    expect(podeAcao('decidir', r('com_sistema'), 'chefe', true)).toBe(false); // admin não aprova por outro
  });
  it('só o aprovador 2 corrige a Omie', () => {
    expect(podeAcao('aplicar', r('aplicando'), 'henri')).toBe(true);
    expect(podeAcao('aplicar', r('aplicando'), 'chefe', true)).toBe(false);
    expect(podeAcao('aplicar', r('aplicada_parcial'), 'henri')).toBe(true);
  });
});

describe('textos', () => {
  it('número e motivo', () => {
    expect(numeroRodada(7)).toBe('INV-0007');
    expect(motivoOmie(7, 'Máquinas <loja>', 'Ana', 'Henri')).not.toMatch(/[<>]/);
  });
});

describe('inventário em dupla', () => {
  it('acha a peça pelo código com e sem RP- e sem os zeros da frente', () => {
    const itens = [{ codigo: 'RP-0734309419' }, { codigo: '0501047895R' }, { codigo: '001264' }];
    expect(acharPorCodigo(itens, 'rp-0734309419')).toHaveLength(1);
    expect(acharPorCodigo(itens, '734309419')[0].codigo).toBe('RP-0734309419');
    expect(acharPorCodigo(itens, '1264')[0].codigo).toBe('001264');
    expect(acharPorCodigo(itens, '0501047895')).toHaveLength(0);
  });
  it('ordena pelo depósito e manda quem não tem locação (ou tem XXX/000) para o fim', () => {
    const l = [
      { codigo: 'A', locacao: null },
      { codigo: 'B', locacao: { prat: 'B', andar: '01', caixa: '02' } },
      { codigo: 'C', locacao: { prat: 'A', andar: '10', caixa: '01' } },
      { codigo: 'D', locacao: { prat: 'A', andar: '2', caixa: '01' } },
      { codigo: 'E', locacao: { prat: 'XXX', andar: '000', caixa: '000' } },
    ];
    expect([...l].sort(cmpLocacao).map((x) => x.codigo)).toEqual(['D', 'C', 'B', 'A', 'E']);
  });
  it('soma os locais e escolhe o principal pelo maior', () => {
    const locais = [{ prat: 'A', andar: '1', caixa: '1', qtd: 2 }, { prat: 'C', andar: '3', caixa: '', qtd: 5 }];
    expect(totalAchado(locais)).toBe(7);
    expect(localPrincipal(locais)).toEqual({ prat: 'C', andar: '3', caixa: '' });
    expect(locacaoMudou({ prat: 'C', andar: '03', caixa: '' }, localPrincipal(locais))).toBe(false);
    expect(locacaoMudou({ prat: 'XXX', andar: '000', caixa: '000' }, localPrincipal(locais))).toBe(true);
  });
  it('contagem cega: diferença pequena grava, alta pede recontagem', () => {
    expect(precisaRecontar({ contado: 10, saldo: 10, cmc: 50 })).toBe(false);
    expect(precisaRecontar({ contado: 9, saldo: 10, cmc: 50 })).toBe(false);
    expect(precisaRecontar({ contado: 6, saldo: 10, cmc: 1 })).toBe(true);
    expect(precisaRecontar({ contado: 9, saldo: 10, cmc: 900 })).toBe(true);
    expect(precisaRecontar({ contado: 9, saldo: 10, cmc: 900, limiteValor: 1000 })).toBe(false);
  });
  it('modo dupla aceita a empresa inteira', () => {
    expect(limiteItens(true)).toBeGreaterThan(1700);
    expect(limiteItens(false)).toBe(1500);
  });
});

describe('contagem em partes (um notebook por parte)', () => {
  const L = (p: Record<string, unknown>) => ({ item_id: 'i1', parte_id: 'p1', qtd: 1, prat: 'A', andar: '1', caixa: '', em: '2026-12-20T10:00:00Z', ...p }) as never;
  it('unifica somando as partes e guarda onde cada uma achou', () => {
    const m = unificarLeituras([
      L({ qtd: 3, saldo_omie: 5, cmc: 10 }),
      L({ parte_id: 'p2', qtd: 2, prat: 'C', em: '2026-12-20T11:00:00Z', saldo_omie: 4 }),
      L({ qtd: 9, desfeita_em: '2026-12-20T10:05:00Z' }),
      L({ qtd: 1, em: '2026-12-20T10:30:00Z' }),
    ], (id) => (id === 'p1' ? 'Notebook 1' : 'Notebook 2'));
    const u = m.get('i1')!;
    expect(u.qtd).toBe(6);
    expect(u.saldo).toBe(4);
    expect(u.cmc).toBe(10);
    expect(u.partes).toEqual(['Notebook 1', 'Notebook 2']);
    expect(u.locais.find((l) => l.prat === 'A')!.qtd).toBe(4);
  });
  it('acusa a mesma peça no mesmo local em duas partes', () => {
    const d = contagemDobrada([L({}), L({ parte_id: 'p2', qtd: 1 }), L({ parte_id: 'p2', prat: 'B' }), L({ item_id: 'i2', prat: '', andar: '' }), L({ item_id: 'i2', parte_id: 'p2', prat: '', andar: '' })]);
    expect(d).toHaveLength(1);
    expect(d[0].partes.sort()).toEqual(['p1', 'p2']);
  });
  it('recontagem às cegas só depois de unificar e só uma vez', () => {
    const i = { qtd_contada: 10, saldo_na_contagem: 2, cmc: 1, qtd_contagem1: null };
    expect(pedeRecontagem(i, { cego: true, unificada: false })).toBe(false);
    expect(pedeRecontagem(i, { cego: true, unificada: true })).toBe(true);
    expect(pedeRecontagem({ ...i, qtd_contagem1: 9 }, { cego: true, unificada: true })).toBe(false);
    expect(pedeRecontagem(i, { cego: false, unificada: true })).toBe(false);
  });
  it('limite em dupla aceita as duas empresas', () => {
    expect(limiteItens(true)).toBeGreaterThanOrEqual(6000);
  });
});

describe('relatório NOVA × CASTRO', () => {
  const it2 = (p: Record<string, unknown>) => ({ id: String(Math.random()), conta: 'NOVA', codigo: 'X1', descricao: 'Filtro', saldo_na_contagem: 5, saldo_abertura: 5, qtd_contada: 5, cmc: 10, ...p }) as never;
  it('casa o código com e sem RP- e acha peça lançada na empresa errada', () => {
    const l = cruzarEmpresas([it2({ codigo: 'RP-0123', qtd_contada: 2 }), it2({ conta: 'CASTRO', codigo: '123', saldo_na_contagem: 1, qtd_contada: 4 })]);
    expect(l).toHaveLength(1);
    expect(l[0].duas).toBe(true);
    expect(l[0].sistema).toBe(6);
    expect(l[0].contado).toBe(6);
    expect(l[0].situacao).toBe('outra_empresa');
  });
  it('classifica sobra, falta, parte compensada e não contada', () => {
    const l = cruzarEmpresas([
      it2({ codigo: 'A', qtd_contada: 7 }),
      it2({ codigo: 'B', qtd_contada: 1 }),
      it2({ codigo: 'C', qtd_contada: 2 }), it2({ conta: 'CASTRO', codigo: 'C', saldo_na_contagem: 0, qtd_contada: 1 }),
      it2({ codigo: 'D', qtd_contada: null }),
      it2({ codigo: 'E', origem: 'demo' }),
    ]);
    const s = Object.fromEntries(l.map((x) => [x.codigo, x.situacao]));
    expect(s).toEqual({ A: 'sobra', B: 'falta', C: 'compensa_parte', D: 'nao_contada' });
    const t = totaisCruzados(l);
    expect(t.valorSobra).toBe(30);
    expect(t.valorFalta).toBe(70);
    expect(t.porSituacao.sobra).toBe(1);
  });
});
