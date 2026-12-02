// Regras PURAS da janela "Sem departamento" (sem banco: a tela usa no navegador). 02/12/2026.
// As contas de um fornecedor vêm agrupadas por CONTRATO/DOCUMENTO e, dentro dele, pela parcela e pelo
// vencimento (José: "está tudo desordenado, as datas parecem aleatórias" — era a ordem por emissão com
// 3 contratos do Bradesco misturados). Marca também o que merece olho: parcela REPETIDA (mesmo documento,
// parcela, vencimento e valor mais de uma vez) e PAGA ANTES DE VENCER (quitada com vencimento no futuro).
import type { LancSemDep } from './sem-departamento';

export interface LinhaContrato extends LancSemDep {
  repetida: boolean;
  pagaAntes: boolean;
}
export interface Contrato {
  doc: string;
  itens: LinhaContrato[];
  total: number;
  repetidas: number;
  pagasAntes: number;
}

const SEM_DOC = '(sem documento)';
const QUITADO = new Set(['PAGO', 'RECEBIDO', 'LIQUIDADO']);
/** "013/048" → 13 (para ordenar 2 antes de 10); sem parcela → infinito */
const numParcela = (p: string | null) => { const n = parseInt(String(p || '').split('/')[0], 10); return Number.isFinite(n) ? n : Infinity; };

export function agruparPorContrato(lancs: LancSemDep[], hojeISO: string): Contrato[] {
  const mapa = new Map<string, LancSemDep[]>();
  for (const l of lancs) {
    const doc = String(l.numeroDoc || '').trim() || SEM_DOC;
    const arr = mapa.get(doc) || []; arr.push(l); mapa.set(doc, arr);
  }
  const contratos: Contrato[] = [];
  for (const [doc, arr] of mapa) {
    // repetida = MESMO documento, parcela, vencimento e valor (só "001/001" igual não basta: compras
    // diferentes sem número de documento caíam todas juntas)
    const chaveRep = (l: LancSemDep) => `${l.parcela || ''}|${String(l.vencimento || '').slice(0, 10)}|${l.valor.toFixed(2)}`;
    const vezes = new Map<string, number>();
    for (const l of arr) vezes.set(chaveRep(l), (vezes.get(chaveRep(l)) || 0) + 1);
    const itens: LinhaContrato[] = arr
      .map((l) => ({
        ...l,
        repetida: (vezes.get(chaveRep(l)) || 0) > 1,
        pagaAntes: QUITADO.has(String(l.status || '').toUpperCase()) && !!l.vencimento && l.vencimento.slice(0, 10) > hojeISO,
      }))
      .sort((a, b) => numParcela(a.parcela) - numParcela(b.parcela)
        || String(a.vencimento || '').localeCompare(String(b.vencimento || ''))
        || String(a.emissao || '').localeCompare(String(b.emissao || '')));
    contratos.push({
      doc, itens,
      total: itens.reduce((s, l) => s + l.valor, 0),
      repetidas: itens.filter((l) => l.repetida).length,
      pagasAntes: itens.filter((l) => l.pagaAntes).length,
    });
  }
  // contratos com problema primeiro; depois os maiores; "(sem documento)" por último
  return contratos.sort((a, b) => (a.doc === SEM_DOC ? 1 : 0) - (b.doc === SEM_DOC ? 1 : 0)
    || (b.repetidas + b.pagasAntes > 0 ? 1 : 0) - (a.repetidas + a.pagasAntes > 0 ? 1 : 0)
    || b.itens.length - a.itens.length || a.doc.localeCompare(b.doc));
}
