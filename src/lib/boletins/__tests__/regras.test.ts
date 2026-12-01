import { describe, expect, it } from 'vitest';
import {
  areasDoTexto, compararChassi, corteDoTexto, dataDoTexto, lerBoletim, modelosDoTexto, normalizarModelo,
  numeroDoNome, numeroDoTexto, temListaDeTratores, tratoresDoBoletim, validadeDoTexto,
} from '../regras';

// Trechos reais dos PDFs da Mahindra (texto como o pdfjs devolve, com os espaços quebrados).
const BPV_009_22 = `BOLETIM INFORMATIVO DE PÓS -VENDAS
Data:   02  de junho  de  202 2. BPV 00 9/2 2
Referência:  Alteração do s valores de mão de obra e deslocamento em garantias
Área afetada:  Serviços,  Garantias  e Peças
MODELO : todos os tratores comercializados pela Mahindra do Brasil Industrial Ltda
DESCRIÇÃO:  com vistas a atualizar os valores praticados para serviços que envolvam garantia
Pós-vendas Mahindra do Brasil
Contato: (51) 3191-2020`;

const BPV_017_21 = `Data: 07 de outubro de 2021 BPV 017/21
Referência: Reaperto dos parafusos de fixação do eixo dianteiro 6065 e 6075 BR
Área afetada: Pós-Vendas
MODELO: Tratores 6065 e 6075 nacionalizados.
DESCRIÇÃO: Esse procedimento deverá ser realizado em todos os tratores 6065 e 6075 nacionais fabricados até o dia 30/09/2021.
Chassi/monoblocos inferiores a MDI07502TM0001744. Para os tratores já entregues este procedimento deverá ser realizado em campo, o mais breve possível.`;

describe('número do boletim', () => {
  it('lê o número com espaços quebrados', () => {
    expect(numeroDoTexto('Data: x BPV 00 9/2 2')).toEqual({ serie: 'BPV', seq: 9, ano: 2022 });
    expect(numeroDoTexto('BG 001 / 2020 Referência')).toEqual({ serie: 'BG', seq: 1, ano: 2020 });
    expect(numeroDoTexto('ARQUIVAMENTO BPV Área afetada')).toBeNull();
  });
  it('lê pelo nome do arquivo', () => {
    expect(numeroDoNome('BPV0018_21 - Lubrificação.pdf')).toEqual({ serie: 'BPV', seq: 18, ano: 2021 });
    expect(numeroDoNome('BPV 019 2023 - EMISSÃO DE NF.pdf')).toEqual({ serie: 'BPV', seq: 19, ano: 2023 });
    expect(numeroDoNome('BS 002 2020 manutencoes.pdf')).toEqual({ serie: 'BS', seq: 2, ano: 2020 });
    expect(numeroDoNome('Faixa.pdf')).toBeNull();
  });
  it('ano do número errado no PDF: vale o nome quando ele bate com a data', () => {
    const c = lerBoletim('Data: 18 de março de 2022 BPV 002/21 Referência: Borra no motor', 'BPV 002_22  Borra no motor.pdf');
    expect(c.numero).toBe('BPV 002/22');
  });
});

describe('cabeçalho', () => {
  it('data por extenso com ano quebrado', () => {
    expect(dataDoTexto('Data:  02  de janeiro  de  202 4 BPV')).toBe('2024-01-02');
    expect(dataDoTexto('Data: 22 de março de 2023')).toBe('2023-03-22');
  });
  it('áreas viram a lista fixa (pós-vendas não conta como vendas)', () => {
    expect(areasDoTexto('Pós-Venda (serviços e garantias); Administrativo')).toEqual(['Pós-Vendas', 'Serviços', 'Garantias', 'Administrativo']);
    expect(areasDoTexto('Serviços, vendas, marketing')).toEqual(['Serviços', 'Vendas', 'Marketing']);
    expect(areasDoTexto('Pós-vendas')).toEqual(['Pós-Vendas']);
  });
  it('lê o boletim inteiro', () => {
    const c = lerBoletim(BPV_009_22, 'BPV 009_22 - Alteração.pdf');
    expect(c.numero).toBe('BPV 009/22');
    expect(c.data_emissao).toBe('2022-06-02');
    expect(c.referencia).toMatch(/^Alteração do s valores de mão de obra/);
    expect(c.areas).toEqual(['Serviços', 'Garantias', 'Peças']);
    expect(c.modelos).toEqual(['*']);
    expect(c.tipo).toBe('garantia');
    expect(c.descricao).not.toMatch(/Contato/);
  });
});

describe('modelos', () => {
  it('modelos do boletim', () => {
    expect(modelosDoTexto('8000 S e 9500 S')).toEqual(['8000S', '9500S']);
    expect(modelosDoTexto('Tratores da linha S – com motorização MAR-1')).toEqual(['8000S', '9500S']);
    expect(modelosDoTexto('6065, 6065E, 6075 e 6075E')).toEqual(['6065', '6065E', '6075', '6075E']);
    expect(modelosDoTexto('Tratores 6065 e 6075 nacionalizados.')).toEqual(['6065', '6075']);
    expect(modelosDoTexto('Tratores 6075 E, rodados aro 28')).toEqual(['6075E']);
    expect(modelosDoTexto('TODOS EQUIPAMENTOS')).toEqual(['*']);
    expect(modelosDoTexto('86-110P.')).toEqual(['86-110P']);
  });
  it('modelo do controle de revisões', () => {
    expect(normalizarModelo('6075.0')).toBe('6075');
    expect(normalizarModelo('9500 S CAB')).toBe('9500S');
    expect(normalizarModelo('JIVO 2025')).toBe('2025');
    expect(normalizarModelo('2025.0')).toBe('2025');
    expect(normalizarModelo('86.110P CAB')).toBe('86-110P');
    expect(normalizarModelo('60750BR')).toBe('6075');
    expect(normalizarModelo('6075 BR')).toBe('6075');
    expect(normalizarModelo('6075E PLAT ')).toBe('6075E');
  });
});

describe('chassi de corte', () => {
  it('"inferiores a X" não inclui o próprio X', () => {
    const c = corteDoTexto(BPV_017_21)!;
    expect(c.chassi).toBe('MDI07502TM0001744');
    expect(c.inclusivo).toBe(false);
    expect(c.afetados).toBe('antes');
  });
  it('"até o número de série X" inclui X; final ...N0001992 vira corte parcial', () => {
    expect(corteDoTexto('fabricados até o número de série MDI09553EL0001069. DESCRIÇÃO')!.inclusivo).toBe(true);
    expect(corteDoTexto('Anteriores ao chassi final ...N0001992')!.chassi).toBe('N0001992');
  });
  it('chassi de exemplo do formulário não é corte', () => {
    expect(corteDoTexto('Chassi: MDI09524XX0009999')).toBeNull();
  });
  it('compara pela sequência no mesmo prefixo', () => {
    const corte = { chassi: 'MDI07502TM0001744', afetados: 'antes' as const, inclusivo: false };
    expect(compararChassi('MDI07502TM0001500', corte).situacao).toBe('afetado');
    expect(compararChassi('MDI07502TM0001744', corte).situacao).toBe('fora');
    expect(compararChassi('MDI07502VN0002100', corte).situacao).toBe('fora');
    expect(compararChassi('MBNYHBKYVKND00217', corte).situacao).toBe('fora'); // importado
    expect(compararChassi('MDI06501TM0000100', corte).situacao).toBe('conferir'); // outra linha
    expect(compararChassi('0001500', corte).situacao).toBe('conferir'); // cadastro incompleto
  });
  it('lista os tratores do boletim', () => {
    const tratores = [
      { chassi: 'MDI07502TM0001500', modelo: '6075BR', cliente: 'A', cidade: '', entrega: '' },
      { chassi: 'MDI07502TM0001900', modelo: '6075.0', cliente: 'B', cidade: '', entrega: '' },
      { chassi: 'MDI07507HP0000100', modelo: '6075E CAB', cliente: 'C', cidade: '', entrega: '' },
      { chassi: 'MDI07502TM0001500', modelo: '6075', cliente: 'A de novo', cidade: '', entrega: '' },
    ];
    const r = tratoresDoBoletim(tratores, { modelos: ['6065', '6075'], chassi_corte: 'MDI07502TM0001744', chassi_afetados: 'antes', chassi_inclusivo: false });
    expect(r.map((t) => t.cliente)).toEqual(['A']);
  });
});

describe('lista de tratores', () => {
  it('só campanha de campo com modelo específico', () => {
    expect(temListaDeTratores({ tipo: 'campanha_campo', exige_acao: true, modelos: ['6075'] })).toBe(true);
    expect(temListaDeTratores({ tipo: 'procedimento', exige_acao: true, modelos: ['8000S'] })).toBe(false);
    expect(temListaDeTratores({ tipo: 'campanha_campo', exige_acao: true, modelos: ['*'] })).toBe(false);
  });
});

describe('validade e tipo', () => {
  it('validade = última data do trecho', () => {
    expect(validadeDoTexto('Validade da Campanha de 26/dez/22 à 23/jan/23, ou enquanto durarem')).toBe('2023-01-23');
  });
  it('campanha de campo com chassi exige ação', () => {
    const c = lerBoletim(BPV_017_21, 'BPV017_21 - Reaperto.pdf');
    expect(c.tipo).toBe('campanha_campo');
    expect(c.exige_acao).toBe(true);
    expect(c.modelos).toEqual(['6065', '6075']);
  });
});
