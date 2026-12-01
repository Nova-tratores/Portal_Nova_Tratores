// Regras puras dos movimentos entre Nova e Castro (sem banco) — ver transferencias.ts.
import type { Conta } from './conta';

export const CNPJ_EMPRESA: Record<Conta, string> = { NOVA: '31463139000103', CASTRO: '23268241000111' };
export const NOME_EMPRESA: Record<Conta, RegExp> = { NOVA: /NOVA\s+TRATORES\s+M/i, CASTRO: /CASTRO\s+PE/i };

export function outraEmpresa(c: Conta): Conta {
  return c === 'NOVA' ? 'CASTRO' : 'NOVA';
}

export interface ProdutoRef { codigoProduto: number; codigo: string | null; descricao: string | null }

export interface TransferenciaRef {
  outraConta: Conta;
  sentido: 'entrada' | 'saida';   // entrada = veio da outra empresa; saida = foi para ela
  outroProduto: ProdutoRef | null; // o mesmo item no cadastro da outra empresa
}

export interface ItemCandidato {
  codigoProduto: number;
  codigo?: string | null;
  descricao?: string | null;
  qtd?: number | null;
  valor?: number | null;
}

export const dig = (v: unknown) => String(v ?? '').replace(/\D+/g, '');
export const semZeros = (v: unknown) => dig(v).replace(/^0+/, '');
const normCod = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
function palavras(s: unknown): Set<string> {
  return new Set(String(s ?? '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 3));
}

/**
 * Escolhe, entre os itens de uma nota da outra empresa, o que corresponde ao
 * produto: item único; senão código igual (ou um terminando no outro — a Castro
 * grava "usa.pulv804406" e a nota leva "804406"); senão mesma quantidade e
 * valor; senão a descrição mais parecida (só se não houver empate).
 */
export function escolherItem(
  itens: ItemCandidato[],
  alvo: { codigo?: string | null; qtd?: number | null; valor?: number | null; descricao?: string | null },
): ItemCandidato | null {
  const validos = itens.filter((i) => Number(i.codigoProduto) > 0);
  if (validos.length === 0) return null;
  if (validos.length === 1) return validos[0];

  const ca = normCod(alvo.codigo);
  if (ca.length >= 4) {
    const exato = validos.filter((i) => normCod(i.codigo) === ca);
    if (exato.length === 1) return exato[0];
    const ponta = validos.filter((i) => {
      const c = normCod(i.codigo);
      return c.length >= 4 && (c.endsWith(ca) || ca.endsWith(c));
    });
    if (ponta.length === 1) return ponta[0];
  }

  if (alvo.valor != null && alvo.valor > 0) {
    const pv = validos.filter((i) => i.valor != null && Math.abs(Number(i.valor) - Number(alvo.valor)) <= 1
      && (alvo.qtd == null || i.qtd == null || Math.abs(Number(i.qtd)) === Math.abs(Number(alvo.qtd))));
    if (pv.length === 1) return pv[0];
  }

  const pa = palavras(alvo.descricao);
  if (pa.size > 0) {
    const pont = validos.map((i) => {
      let n = 0;
      for (const w of palavras(i.descricao)) if (pa.has(w)) n++;
      return { i, n };
    }).sort((a, b) => b.n - a.n);
    if (pont[0].n >= 2 && (pont.length === 1 || pont[1].n < pont[0].n)) return pont[0].i;
  }
  return null;
}

