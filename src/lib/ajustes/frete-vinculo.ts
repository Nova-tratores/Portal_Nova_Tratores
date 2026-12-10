// Frete (CT-e) ↔ nota de produto (NF-e). Regras PURAS — servidor e tela usam as mesmas.
//
// A API da Omie não diz a qual NF-e um CT-e recebido se refere (o XML do CT-e de terceiro
// não sai pela API — ObterCTe só serve para CT-e que nós emitimos; conferido 27/11/2026).
// Então o portal SUGERE pelas pistas que temos e a pessoa confirma:
//  - o "fornecedor" que a Omie grava no CT-e é o REMETENTE da carga = o fornecedor da NF-e;
//  - a NF-e é emitida antes (ou no mesmo dia) do CT-e: janela de 10 dias antes a 2 depois.
// Medido no espelho (2026): 466 CT-e → 220 com 1 candidata, 212 com várias (Mahindra/Kuhn
// mandam um CT-e para várias NF), 34 sem nenhuma.
//
// Decisões do usuário (27/11/2026):
//  - o responsável do frete é o responsável da nota de produto;
//  - o CT-e só entra DEPOIS da nota de produto: a NF ligada precisa estar recebida e a data
//    de registro do CT-e não pode ser anterior à dela (a Omie soma o frete no custo pela
//    data de registro: CT-e antes da NF, com o estoque zerado, o frete some do CMC);
//  - o CT-e pode ser aprovado junto da nota, na aba "Frete (CT-e)" da janela Dar entrada.

export const DIAS_NF_ANTES_DO_CTE = 10;
export const DIAS_NF_DEPOIS_DO_CTE = 2;

const DIA = 86400000;

/** "2026-11-20", "20/11/2026" (com ou sem hora) → ms UTC do dia; null se não der. */
export function diaMs(s: unknown): number | null {
  const t = String(s || '').trim().split(/[T ]/)[0];
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
  return null;
}

/** ms UTC → "DD/MM/AAAA" (formato da Omie). */
export function dataBRDe(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

const dig = (s: unknown) => String(s || '').replace(/\D/g, '');

export function chaveEhCte(chave: unknown): boolean {
  const d = dig(chave);
  return d.length === 44 && d.slice(20, 22) === '57';
}

/** Linha do espelho (recebimentos_nfe) que interessa ao casamento. */
export interface NotaEspelho {
  idReceb: number;
  numero: string | null;
  chave: string | null;
  emissao: string | null;
  cnpj: string | null;      // fornecedor_cnpj do espelho (no CT-e = remetente da carga)
  fornecedor: string | null;
  valor: number;
  status: string | null;    // Faturada (pendente) | Recebida | Cancelada
}

export interface Candidata extends NotaEspelho { distanciaDias: number }

/** NF-e de produto que podem ser a carga deste CT-e (mais perto da data primeiro). */
export function candidatasDoFrete(cte: NotaEspelho, notas: NotaEspelho[]): Candidata[] {
  const e = diaMs(cte.emissao);
  const c = dig(cte.cnpj);
  if (e == null || !c) return [];
  return notas
    .filter((n) => n.idReceb !== cte.idReceb && !chaveEhCte(n.chave) && n.status !== 'Cancelada' && dig(n.cnpj) === c)
    .map((n) => ({ ...n, distanciaDias: diaMs(n.emissao) == null ? NaN : (e - (diaMs(n.emissao) as number)) / DIA }))
    .filter((n) => n.distanciaDias <= DIAS_NF_ANTES_DO_CTE && n.distanciaDias >= -DIAS_NF_DEPOIS_DO_CTE)
    .sort((a, b) => Math.abs(a.distanciaDias) - Math.abs(b.distanciaDias) || b.idReceb - a.idReceb);
}

/** CT-e que podem ser o frete desta NF-e (pendentes ou já ligados a ela). */
export function fretesDaNota(nf: NotaEspelho, ctes: NotaEspelho[], ligados: Set<number>): Candidata[] {
  return ctes
    .filter((t) => chaveEhCte(t.chave) && t.status !== 'Cancelada')
    .filter((t) => ligados.has(t.idReceb) || (t.status !== 'Recebida' && candidatasDoFrete(t, [nf]).length > 0))
    .map((t) => ({ ...t, distanciaDias: ((diaMs(t.emissao) ?? 0) - (diaMs(nf.emissao) ?? 0)) / DIA }))
    .sort((a, b) => Number(ligados.has(b.idReceb)) - Number(ligados.has(a.idReceb)) || Math.abs(a.distanciaDias) - Math.abs(b.distanciaDias));
}

// ── Ligação automática pela TRANSPORTADORA (10/12/2026) ──────────────────────────────
// A chave do CT-e traz o CNPJ de quem o emitiu (posições 7–20 = a transportadora); o
// recebimento/XML da NF-e traz a transportadora da carga (<transporta><CNPJ>). Mesmo
// remetente + mesma transportadora + data perto = a carga. Medido em 2026 contra a
// verdade da Omie (movimentos CTR do estoque, que apontam a NF da carga): de 333 CT-e,
// 313 com as notas exatas, 19 com uma nota A MAIS (só faz esperar a entrada dela) e 1
// errado. A Omie usa o XML do CT-e para ratear o frete — o vínculo do portal só decide
// a ordem das entradas (trava) e o responsável; nota a mais não estraga o custo.

/** Janela da ligação automática: NF emitida até 5 dias antes do CT-e ou 1 depois. */
export const AUTO_DIAS_ANTES = 5;
export const AUTO_DIAS_DEPOIS = 1;

/** CNPJ de quem emitiu o CT-e (a transportadora), tirado da chave; '' se não for CT-e. */
export function cnpjEmitenteCte(chave: unknown): string {
  const d = dig(chave);
  return chaveEhCte(d) ? d.slice(6, 20) : '';
}

export interface NotaComTransporte extends NotaEspelho {
  /** CNPJ da transportadora da carga (XML ou recebimento da Omie); null = não sabemos. */
  transpCnpj: string | null;
}

export interface AtribuicaoFretes {
  /** CT-e → NF-e da carga (só onde não houve empate). */
  porCte: Map<number, number[]>;
  /** NF-e que casaram igualmente bem com mais de um CT-e (ninguém leva). */
  empatadas: number[];
}

/**
 * Cada NF-e vai para UM CT-e: o de mesmo remetente e mesma transportadora (CNPJ igual
 * vale mais que só a mesma empresa, 8 primeiros dígitos) com a data mais próxima —
 * CT-e emitido no dia da nota ou depois vale mais que antes. Empate = a nota fica sem
 * CT-e. Um CT-e pode levar várias NF-e (Mahindra/Kuhn: um frete para a carga toda).
 * Entram aqui também os CT-e já recebidos: eles disputam as notas com os pendentes.
 */
export function atribuirFretesPorTransportadora(ctes: NotaEspelho[], nfes: NotaComTransporte[]): AtribuicaoFretes {
  const pares = new Map<number, { cte: number; peso: number }[]>();
  for (const c of ctes) {
    const emit = cnpjEmitenteCte(c.chave);
    const e = diaMs(c.emissao);
    const rem = dig(c.cnpj);
    if (!emit || e == null || !rem || c.status === 'Cancelada') continue;
    for (const n of nfes) {
      if (chaveEhCte(n.chave) || n.status === 'Cancelada' || dig(n.cnpj) !== rem) continue;
      const tp = dig(n.transpCnpj);
      if (tp.length !== 14) continue;
      const exato = tp === emit;
      if (!exato && tp.slice(0, 8) !== emit.slice(0, 8)) continue;
      const dn = diaMs(n.emissao);
      if (dn == null) continue;
      const d = (e - dn) / DIA;
      if (d > AUTO_DIAS_ANTES || d < -AUTO_DIAS_DEPOIS) continue;
      const peso = (exato ? 0 : 100) + (d >= 0 ? d : AUTO_DIAS_ANTES - d);
      const lista = pares.get(n.idReceb) || [];
      lista.push({ cte: c.idReceb, peso });
      pares.set(n.idReceb, lista);
    }
  }
  const porCte = new Map<number, number[]>();
  const empatadas: number[] = [];
  for (const [nf, lista] of pares) {
    lista.sort((a, b) => a.peso - b.peso);
    if (lista.length > 1 && lista[1].peso === lista[0].peso && lista[1].cte !== lista[0].cte) { empatadas.push(nf); continue; }
    const k = lista[0].cte;
    porCte.set(k, [...(porCte.get(k) || []), nf]);
  }
  return { porCte, empatadas };
}

/** <transporta><CNPJ> do XML da NF-e ('' se não houver). */
export function transportadoraDoXml(xml: string): string {
  const m = /<transporta>[\s\S]*?<CNPJ>(\d{14})<\/CNPJ>[\s\S]*?<\/transporta>/.exec(String(xml || ''));
  return m ? m[1] : '';
}

/** NF da carga para herdar o responsável: a ligada; senão a única candidata; senão nenhuma. */
export function notaDoResponsavel(ligadas: number[], candidatas: Candidata[]): number | null {
  if (ligadas.length) return ligadas[0];
  return candidatas.length === 1 ? candidatas[0].idReceb : null;
}

export interface NotaLigadaEstado {
  idReceb: number;
  numero: string | null;
  recebida: boolean;
  dRegistro: string | null; // DD/MM/AAAA
}

export type TravaFrete =
  | { ok: false; erro: string }
  | { ok: true; dRegistro: string | null; ajustada: boolean };

/**
 * Pode dar entrada no CT-e? Exige a NF-e da carga (ou "sem nota de produto" com motivo)
 * já recebida e devolve a data de registro a usar: a do CT-e, ou a mais nova das NF-e
 * quando a do CT-e for anterior (ajustada = true). `dRegistroCte` vazio = a Omie decide
 * (o dia da entrada, que já é ≥ o da NF recebida antes).
 */
export function avaliarTravaFrete(args: {
  ligadas: NotaLigadaEstado[];
  semNotaMotivo: string | null;
  dRegistroCte: string | null;
}): TravaFrete {
  const { ligadas, semNotaMotivo } = args;
  if (!ligadas.length) {
    if (semNotaMotivo && semNotaMotivo.trim().length >= 5) return { ok: true, dRegistro: args.dRegistroCte || null, ajustada: false };
    return { ok: false, erro: 'Antes de dar entrada no frete, diga de qual nota de produto ele é (aba "Frete (CT-e)" da nota, ou "Nota da carga" aqui). Sem nota no portal: marque "Este frete não tem nota de produto" e explique.' };
  }
  const faltam = ligadas.filter((n) => !n.recebida);
  if (faltam.length) {
    const nums = faltam.map((n) => String(n.numero || n.idReceb).replace(/^0+(?=\d)/, '')).join(', ');
    return { ok: false, erro: `Dê entrada primeiro na nota de produto ${nums}: o frete só entra depois dela, senão a Omie pode não somar o frete no custo das peças.` };
  }
  const maisNova = Math.max(...ligadas.map((n) => diaMs(n.dRegistro) ?? -Infinity));
  const cte = diaMs(args.dRegistroCte);
  if (!Number.isFinite(maisNova)) return { ok: true, dRegistro: args.dRegistroCte || null, ajustada: false };
  if (cte == null) return { ok: true, dRegistro: null, ajustada: false };
  if (cte >= maisNova) return { ok: true, dRegistro: dataBRDe(cte), ajustada: false };
  return { ok: true, dRegistro: dataBRDe(maisNova), ajustada: true };
}
