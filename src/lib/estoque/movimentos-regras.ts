// Livro-razão de estoque no nosso banco (`estoque_movimentos`) — regras PURAS
// (sem Omie nem banco). Usadas pela sync por período (movimentos-sync.ts) e pela tela
// de movimentação de produto, que lê do banco (Omie fora = tela continua).

const num = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export type GrupoMov = 'peca' | 'maquina';

/** Peça = família com "peça"; o resto é máquina (mesma regra do listarProdutos do sync). */
export function grupoDaFamilia(familia: string | null | undefined): GrupoMov {
  return /pe[çc]a/i.test(String(familia || '')) ? 'peca' : 'maquina';
}

export function parseDataBR(d: string): { iso: string; ano: number; mes: number } | null {
  const m = String(d || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return null;
  return { iso: `${m[3]}-${m[2]}-${m[1]}`, ano: +m[3], mes: +m[2] };
}

export function isoParaBR(iso: string): string {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
}

// Ordem de origem → bucket da Reconciliação (igual ao que já estava no sync).
export function classificarBucket(cod: string, des: string): string {
  const c = String(cod || '').toUpperCase();
  const mapa: Record<string, string> = {
    COM: 'compra', VEN: 'venda', AJU: 'ajuste', REM: 'remessa', CTR: 'frete',
    DVP: 'devolucao_venda', DCP: 'devolucao_compra', RRE: 'entrada_nf',
  };
  if (mapa[c]) return mapa[c];
  const d = String(des || '').toLowerCase();
  if (/devolu/.test(d)) return /fornecedor|compra/.test(d) ? 'devolucao_compra' : 'devolucao_venda';
  if (/compra/.test(d)) return 'compra';
  if (/venda/.test(d)) return 'venda';
  if (/remessa|demonstra|consigna/.test(d)) return 'remessa';
  if (/transporte|frete|conhecimento/.test(d)) return 'frete';
  if (/ajuste|manual|invent/.test(d)) return 'ajuste';
  if (/entrada/.test(d)) return 'entrada_nf';
  return 'outro';
}

/**
 * Custo unitário de uma ENTRADA tirado da mudança do custo médio, para as linhas que não
 * trouxeram o valor (a sincronização antiga, produto a produto, não guardava):
 * (saldo depois × CMC depois − saldo antes × CMC antes) ÷ quantidade que entrou.
 * Só com saldo anterior ≥ 0 (com estoque negativo a Omie não faz a média assim).
 */
export function custoEntradaPeloCmc(r: {
  qtde_entrada?: unknown; qtde_anterior?: unknown; qtde_atual?: unknown; cmc_anterior?: unknown; cmc_atual?: unknown;
}): number | null {
  const q = num(r.qtde_entrada);
  const antes = num(r.qtde_anterior);
  const depois = num(r.qtde_atual);
  const cmcDepois = num(r.cmc_atual);
  if (q <= 0 || antes < 0 || depois <= 0 || cmcDepois <= 0) return null;
  const v = (depois * cmcDepois - antes * Math.max(0, num(r.cmc_anterior))) / q;
  return v > 0 ? Math.round(v * 100) / 100 : null;
}

/** Linha do banco → o formato que obterMovimentosProduto (Omie ao vivo) devolve. */
export function movimentoDaLinha(r: Partial<LinhaListar> & { data: string }) {
  const pos = (v: unknown) => { const n = num(v); return n > 0 ? n : null; };
  return {
    data: isoParaBR(r.data),
    codOrigem: String(r.cod_origem || '').toUpperCase(),
    desOrigem: r.des_origem || null,
    numDoc: r.num_doc || null,
    numPedido: r.num_pedido || null,
    cancelado: !!r.cancelado,
    devolucao: !!r.devolucao,
    idDoc: r.id_doc ?? null,
    idRecebimento: r.id_recebimento ?? null,
    idAjuste: num(r.id_ajuste),
    operacao: r.operacao || null,
    qtdeEntrada: num(r.qtde_entrada),
    entradaCMC: r.entrada_cmc ?? (r.cancelado ? null : custoEntradaPeloCmc(r)),
    // true = o custo da entrada foi calculado pela mudança do CMC (a Omie não mandou o valor)
    entradaCMCCalculado: r.entrada_cmc == null && !r.cancelado && custoEntradaPeloCmc(r) != null,
    qtdeSaida: num(r.qtde_saida),
    cmcAnterior: pos(r.cmc_anterior),
    qtdeAnterior: num(r.qtde_anterior),
    cmcAtual: pos(r.cmc_atual),
    qtdeAtual: num(r.qtde_atual),
    raw: r.raw || null,
  };
}

/** Ordena por data e, no mesmo dia, pelo id do movimento (linhas antigas sem id vêm antes). */
export function ordenarLinhas<T extends { data: string; id_mov?: number | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (Number(a.id_mov) || 0) - (Number(b.id_mov) || 0)));
}

/** "Não existem movimentações" é resposta vazia; qualquer outro erro NÃO pode apagar nada. */
export function ehRespostaSemMovimento(msg: string): boolean {
  return /n[aã]o existem (registros|movimenta)|sem movimenta|nenhum (registro|movimento)/i.test(String(msg || ''));
}

// ===========================================================================
// ListarMovimentoEstoque (por PERÍODO, todos os produtos) — 04/12/2026.
// Testado na CASTRO: páginas de no máximo 100; a Omie CORTA a janela em ~2 meses a partir
// de dDtInicial SEM AVISAR (o nTotRegistros já vem cortado: 01/01–31/12/2025 devolveu só
// até 01/03). Por isso toda janela é quebrada em MESES (`mesesDaJanela`).
// Cada linha traz o saldo e o CMC DEPOIS do movimento; o "antes" de quantidade é
// saldo − qtde e o CMC anterior é calculado no banco (linha anterior do produto+local).
// ===========================================================================

/** Quebra [de, ate] (ISO) em pedaços de no máximo um mês-calendário. */
export function mesesDaJanela(deISO: string, ateISO: string): Array<{ de: string; ate: string }> {
  const out: Array<{ de: string; ate: string }> = [];
  if (!deISO || !ateISO || deISO > ateISO) return out;
  let [y, m] = deISO.slice(0, 7).split('-').map(Number);
  for (let guard = 0; guard < 600; guard++) {
    const ini = `${y}-${String(m).padStart(2, '0')}-01`;
    const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const fim = `${y}-${String(m).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
    const de = ini < deISO ? deISO : ini;
    const ate = fim > ateISO ? ateISO : fim;
    if (de <= ate) out.push({ de, ate });
    if (fim >= ateISO) break;
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}

/** Chave estável do movimento (idMov da Omie, único por conta). */
export function chaveMovimento(conta: string, idMov: number | string): string {
  return `${String(conta).toLowerCase()}:${idMov}`;
}

export interface LinhaListar {
  mov_hash: string; id_mov: number; conta_omie: string; codigo_produto: number; codigo_local: number | null;
  familia: string | null; grupo: string; data: string; ano: number; mes: number;
  cod_origem: string; des_origem: string; num_doc: string; num_pedido: string | null;
  id_doc: number | null; id_pedido: number | null; id_item: number | null; id_recebimento: number | null; id_ajuste: number | null;
  qtde_anterior: number; qtde_atual: number; cmc_atual: number; cmc_anterior: number;
  qtde_entrada: number; qtde_saida: number; entrada_cmc: number | null; efeito: number;
  bucket: string; cancelado: boolean; devolucao: boolean; operacao: string | null; raw: Record<string, unknown>;
}

/** Movimento do ListarMovimentoEstoque → linha de estoque_movimentos. null = sem idMov/data. */
export function linhaDoListar(
  conta: string, m: Record<string, unknown>, familiaDe: (idProd: number) => string | null,
): LinhaListar | null {
  const idMov = num(m.idMov);
  const dt = parseDataBR(String(m.dtMov || ''));
  const idProd = num(m.idProd);
  if (!idMov || !dt || !idProd) return null;
  const qtde = num(m.qtde);
  const saldo = num(m.saldo);
  const cmc = num(m.cmc);
  const entrada = String(m.tipo || '').toLowerCase().startsWith('entr') || qtde > 0;
  const cod = String(m.codOrigem || '').toUpperCase();
  const des = String(m.desOrigem || '');
  const familia = familiaDe(idProd);
  const idOuNull = (v: unknown) => { const x = num(v); return x > 0 ? x : null; };
  const anterior = saldo - qtde;
  return {
    mov_hash: chaveMovimento(conta, idMov), id_mov: idMov, conta_omie: String(conta).toLowerCase(),
    codigo_produto: idProd, codigo_local: idOuNull(m.codigo_local_estoque),
    familia, grupo: grupoDaFamilia(familia), data: dt.iso, ano: dt.ano, mes: dt.mes,
    cod_origem: cod, des_origem: des, num_doc: String(m.numDoc || ''),
    num_pedido: m.numPedido ? String(m.numPedido) : null,
    id_doc: idOuNull(m.idDoc), id_pedido: idOuNull(m.idPedido), id_item: idOuNull(m.idItem),
    id_recebimento: idOuNull(m.idRecebimento), id_ajuste: idOuNull(m.idAjuste),
    qtde_anterior: anterior, qtde_atual: saldo, cmc_atual: cmc,
    cmc_anterior: cmc, // provisório: o banco troca pelo CMC da linha anterior do produto+local
    qtde_entrada: qtde > 0 ? qtde : 0, qtde_saida: qtde < 0 ? qtde : 0,
    entrada_cmc: entrada && num(m.valor) > 0 ? num(m.valor) : null,
    efeito: saldo * cmc - anterior * cmc,
    bucket: classificarBucket(cod, des), cancelado: m.cancelamento === 'S', devolucao: m.devolucao === 'S',
    operacao: m.operacao ? String(m.operacao) : null, raw: m,
  };
}

/**
 * Trava antes de SUBSTITUIR uma janela (apaga o que não veio). Recusa quando a resposta
 * parece incompleta: veio menos que o total anunciado, ou encolheu demais contra o banco.
 */
export function travaJanela(
  p: { baixados: number; totalOmie: number; noBanco: number; novos: number },
): string | null {
  if (p.baixados !== p.totalOmie) return `a Omie anunciou ${p.totalOmie} e vieram ${p.baixados}`;
  if (p.noBanco > 20 && p.novos === 0) return `a Omie devolveu a janela vazia e o banco tem ${p.noBanco}`;
  if (p.noBanco > 20 && p.novos < p.noBanco * 0.7) return `a janela encolheu de ${p.noBanco} para ${p.novos} (mais de 30%)`;
  return null;
}

/** Hoje (ISO) no horário de Brasília. */
export function hojeBR(agora = new Date()): string {
  return new Date(agora.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
}

export function somarDiasISO(iso: string, dias: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
