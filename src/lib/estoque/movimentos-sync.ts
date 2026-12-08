// Sincroniza o LIVRO-RAZÃO de estoque da Omie para `estoque_movimentos`, por PERÍODO.
//
// Desde 04/12/2026 usa ListarMovimentoEstoque (/estoque/consulta/): todos os produtos de um
// período, páginas de 100. Antes era MovimentoEstoque, uma chamada POR PRODUTO (~11.700).
// Testado na CASTRO: novembro/2026 = 216 movimentos em 3 páginas, 215 iguais ao que já
// tínhamos (as diferenças eram desatualizações do método antigo).
//
// ⚠️ A Omie CORTA a janela em ~2 meses a partir da data inicial SEM AVISAR (o total
// anunciado já vem cortado). Toda janela é quebrada em meses (`mesesDaJanela`).
//
// Cada mês baixado SUBSTITUI o mês no banco (função estoque_mov_substituir_janela:
// upsert do que mudou + apaga o que não veio + refaz CMC anterior/efeito), com a trava
// `travaJanela` contra resposta incompleta. Regras puras em movimentos-regras.ts.
import { supabase } from './supabase';
import { omieRequest, OmieBloqueioError } from './omie';
import { type Conta } from './conta';
import {
  classificarBucket, linhaDoListar, mesesDaJanela, travaJanela, hojeBR, somarDiasISO,
  ehRespostaSemMovimento, type LinhaListar,
} from './movimentos-regras';

export { classificarBucket };

const contaLow = (c: Conta | string): string => String(c).toLowerCase();
const TBL = 'estoque_movimentos';
const TBL_ESTADO = 'estoque_movimentos_estado';
const POR_PAGINA = 100;

export class MigracaoFaltandoError extends Error {
  constructor() { super('falta aplicar sql/estoque-movimentos-completo.sql'); }
}
const faltaMigration = (msg: string) => /estoque_mov_substituir_janela|estoque_movimentos_estado|column|schema cache|does not exist|PGRST20/i.test(msg);

const isoParaBR = (iso: string) => iso.split('-').reverse().join('/');

/** Família de cada produto da conta (uma leitura por rodada). */
async function mapaFamilias(conta: Conta): Promise<Map<number, string | null>> {
  const out = new Map<number, string | null>();
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabase.from('produtos').select('codigo_produto,familia_nome')
      .eq('conta_omie', contaLow(conta)).order('codigo_produto').range(off, off + 999);
    if (error) throw new Error(`produtos: ${error.message}`);
    for (const p of (data || []) as Array<{ codigo_produto: number; familia_nome: string | null }>) out.set(Number(p.codigo_produto), p.familia_nome);
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Baixa UM mês (ou pedaço de mês) da conta, todas as páginas. */
export async function baixarMes(conta: Conta, deISO: string, ateISO: string): Promise<{ lista: Array<Record<string, unknown>>; total: number }> {
  const lista: Array<Record<string, unknown>> = [];
  let total = 0;
  for (let pagina = 1; ; pagina++) {
    let data: Record<string, unknown>;
    try {
      data = await omieRequest<Record<string, unknown>>('/estoque/consulta/', 'ListarMovimentoEstoque', {
        nPagina: pagina, nRegPorPagina: POR_PAGINA,
        dDtInicial: isoParaBR(deISO), dDtFinal: isoParaBR(ateISO), lista_local_estoque: 'TODOS',
      }, { conta, retries: 2, maxWaitMs: 60_000, prioridade: 'pesado' });
    } catch (e) {
      // "Não existem registros para a página [1]" = mês sem movimento
      if (pagina === 1 && ehRespostaSemMovimento(String((e as Error).message || ''))) return { lista: [], total: 0 };
      throw e;
    }
    if (data.faultstring) {
      if (pagina === 1 && ehRespostaSemMovimento(String(data.faultstring))) return { lista: [], total: 0 };
      throw new Error(String(data.faultstring));
    }
    const itens = (data.movProdutoListar || []) as Array<Record<string, unknown>>;
    lista.push(...itens);
    total = Number(data.nTotRegistros) || lista.length;
    const paginas = Number(data.nTotPaginas) || 1;
    if (pagina >= paginas || itens.length === 0) break;
  }
  return { lista, total };
}

async function contarNoBanco(conta: Conta, deISO: string, ateISO: string): Promise<number> {
  const { count, error } = await supabase.from(TBL).select('mov_hash', { count: 'exact', head: true })
    .eq('conta_omie', contaLow(conta)).gte('data', deISO).lte('data', ateISO);
  if (error) throw new Error(error.message);
  return count || 0;
}

export interface ResultadoMes {
  de: string; ate: string; recebidos: number; inseridos: number; atualizados: number; apagados: number;
  recusado?: string;
}

/** Baixa um mês e substitui no banco. `gravar:false` = só simula (não escreve nada). */
export async function sincronizarMes(
  conta: Conta, deISO: string, ateISO: string,
  opts: { familias?: Map<number, string | null>; gravar?: boolean; ignorarTrava?: boolean } = {},
): Promise<ResultadoMes & { linhas?: LinhaListar[] }> {
  const familias = opts.familias ?? await mapaFamilias(conta);
  const { lista, total } = await baixarMes(conta, deISO, ateISO);
  const linhas = lista.map((m) => linhaDoListar(String(conta), m, (id) => familias.get(id) ?? null)).filter((x): x is LinhaListar => !!x);
  const noBanco = await contarNoBanco(conta, deISO, ateISO);
  const recusa = opts.ignorarTrava ? null : travaJanela({ baixados: lista.length, totalOmie: total, noBanco, novos: linhas.length });
  const base = { de: deISO, ate: ateISO, recebidos: linhas.length, inseridos: 0, atualizados: 0, apagados: 0 };
  if (recusa) {
    if (opts.gravar !== false) await registrarSuspeita(conta, `${deISO}..${ateISO}: ${recusa}`);
    return { ...base, recusado: recusa, linhas: opts.gravar === false ? linhas : undefined };
  }
  if (opts.gravar === false) return { ...base, linhas };
  const { data, error } = await supabase.rpc('estoque_mov_substituir_janela', {
    p_conta: contaLow(conta), p_de: deISO, p_ate: ateISO, p_linhas: linhas,
  });
  if (error) {
    if (faltaMigration(error.message)) throw new MigracaoFaltandoError();
    throw new Error(error.message);
  }
  const r = (data || {}) as { inseridos?: number; atualizados?: number; apagados?: number };
  return { ...base, inseridos: r.inseridos || 0, atualizados: r.atualizados || 0, apagados: r.apagados || 0 };
}

export interface ResultadoJanela {
  conta: Conta; meses: number; recebidos: number; inseridos: number; atualizados: number; apagados: number;
  recusados: string[]; parouEm?: string; erro?: string;
}

/** Sincroniza [de, ate] da conta, mês a mês (mais recente primeiro). Erro da Omie para a rodada. */
export async function sincronizarJanela(
  conta: Conta, deISO: string, ateISO: string, opts: { maxMs?: number; gravar?: boolean; ordemDesc?: boolean } = {},
): Promise<ResultadoJanela> {
  const t0 = Date.now();
  const familias = await mapaFamilias(conta);
  const meses = mesesDaJanela(deISO, ateISO);
  if (opts.ordemDesc !== false) meses.reverse();
  const out: ResultadoJanela = { conta, meses: 0, recebidos: 0, inseridos: 0, atualizados: 0, apagados: 0, recusados: [] };
  for (const m of meses) {
    if (opts.maxMs && Date.now() - t0 > opts.maxMs) { out.parouEm = m.de; break; }
    try {
      const r = await sincronizarMes(conta, m.de, m.ate, { familias, gravar: opts.gravar });
      out.meses++; out.recebidos += r.recebidos; out.inseridos += r.inseridos; out.atualizados += r.atualizados; out.apagados += r.apagados;
      if (r.recusado) out.recusados.push(`${m.de.slice(0, 7)}: ${r.recusado}`);
    } catch (e) {
      if (e instanceof MigracaoFaltandoError) throw e;
      out.erro = (e instanceof OmieBloqueioError ? 'Omie bloqueada: ' : '') + (e as Error).message;
      out.parouEm = m.de;
      if (opts.gravar !== false) await marcarEstado(conta, { ultimo_erro: `${m.de}: ${out.erro}`.slice(0, 400) }).catch(() => null);
      break; // Omie com problema: não insiste nos outros meses nesta rodada
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Estado por conta
// ---------------------------------------------------------------------------
export interface EstadoMovimentos {
  recente_em: string | null; noite_em: string | null; completo_inicio: string | null;
  completo_mes: string | null; completo_em: string | null; ultimo_erro: string | null;
}

export async function lerEstado(conta: Conta | string): Promise<EstadoMovimentos | null> {
  const { data, error } = await supabase.from(TBL_ESTADO)
    .select('recente_em,noite_em,completo_inicio,completo_mes,completo_em,ultimo_erro')
    .eq('conta_omie', contaLow(conta)).maybeSingle();
  if (error) {
    if (faltaMigration(error.message)) throw new MigracaoFaltandoError();
    throw new Error(error.message);
  }
  return (data as EstadoMovimentos | null) ?? null;
}

async function marcarEstado(conta: Conta, campos: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from(TBL_ESTADO).upsert(
    { conta_omie: contaLow(conta), ...campos, atualizado_em: new Date().toISOString() }, { onConflict: 'conta_omie' });
  if (error && faltaMigration(error.message)) throw new MigracaoFaltandoError();
}

async function registrarSuspeita(conta: Conta, texto: string): Promise<void> {
  try {
    const { data } = await supabase.from(TBL_ESTADO).select('suspeitas').eq('conta_omie', contaLow(conta)).maybeSingle();
    const atual = (data as { suspeitas?: unknown } | null)?.suspeitas;
    const lista = Array.isArray(atual) ? atual : [];
    await marcarEstado(conta, { suspeitas: [{ em: new Date().toISOString(), texto }, ...lista].slice(0, 30) });
  } catch { /* só registro */ }
}

// ---------------------------------------------------------------------------
// Os três ritmos
// ---------------------------------------------------------------------------

/** Últimos `dias` (padrão 3): a cada 15 min e ao chegar aviso da Omie. */
export async function sincronizarRecentes(conta: Conta, dias = 3): Promise<ResultadoJanela> {
  const ate = hojeBR();
  const r = await sincronizarJanela(conta, somarDiasISO(ate, -(dias - 1)), ate);
  if (!r.erro && !r.recusados.length) await marcarEstado(conta, { recente_em: new Date().toISOString(), ultimo_erro: null });
  return r;
}

/** Últimos `dias` (padrão 120), mês a mês: retroativos, exclusões, CMC recalculado. */
export async function sincronizarNoite(conta: Conta, dias = 120, maxMs?: number): Promise<ResultadoJanela> {
  const ate = hojeBR();
  const r = await sincronizarJanela(conta, somarDiasISO(ate, -dias), ate, { maxMs });
  if (!r.erro && !r.parouEm) {
    const agora = new Date().toISOString();
    await marcarEstado(conta, { noite_em: agora, recente_em: agora, ultimo_erro: null });
  }
  return r;
}

/** 1º dia do mês seguinte ao de `iso`. */
function mesSeguinte(iso: string): string {
  const [y, m] = iso.slice(0, 7).split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

/**
 * Histórico inteiro desde `desdeISO`, do mês mais ANTIGO para o mais novo, retomável:
 * `completo_mes` guarda o último mês feito na passada em curso.
 */
export async function sincronizarCompleto(conta: Conta, desdeISO: string, maxMs: number): Promise<ResultadoJanela & { terminou: boolean; proximoMes: string | null }> {
  const est = await lerEstado(conta);
  const emCurso = !!est?.completo_inicio && (!est.completo_em || est.completo_inicio > est.completo_em);
  if (!emCurso) await marcarEstado(conta, { completo_inicio: new Date().toISOString(), completo_mes: null });
  const ate = hojeBR();
  let desde = emCurso && est?.completo_mes ? mesSeguinte(est.completo_mes) : desdeISO;
  if (desde > ate) desde = ate;
  const t0 = Date.now();
  const familias = await mapaFamilias(conta);
  const out: ResultadoJanela & { terminou: boolean; proximoMes: string | null } = {
    conta, meses: 0, recebidos: 0, inseridos: 0, atualizados: 0, apagados: 0, recusados: [], terminou: false, proximoMes: null,
  };
  for (const m of mesesDaJanela(desde, ate)) {
    if (Date.now() - t0 > maxMs) { out.proximoMes = m.de; break; }
    try {
      const r = await sincronizarMes(conta, m.de, m.ate, { familias });
      out.meses++; out.recebidos += r.recebidos; out.inseridos += r.inseridos; out.atualizados += r.atualizados; out.apagados += r.apagados;
      if (r.recusado) out.recusados.push(`${m.de.slice(0, 7)}: ${r.recusado}`);
      await marcarEstado(conta, { completo_mes: m.de.slice(0, 8) + '01' });
    } catch (e) {
      if (e instanceof MigracaoFaltandoError) throw e;
      out.erro = (e as Error).message; out.proximoMes = m.de;
      await marcarEstado(conta, { ultimo_erro: `${m.de}: ${out.erro}`.slice(0, 400) }).catch(() => null);
      break;
    }
  }
  if (!out.erro && !out.proximoMes) {
    out.terminou = true;
    await marcarEstado(conta, { completo_em: new Date().toISOString(), ultimo_erro: null });
  }
  return out;
}

export function resumoJanela(r: ResultadoJanela): string {
  const partes = [`${r.meses} mês(es)`, `${r.recebidos} movimentos`];
  const mud = [r.inseridos && `+${r.inseridos}`, r.atualizados && `~${r.atualizados}`, r.apagados && `−${r.apagados}`].filter(Boolean);
  partes.push(mud.length ? mud.join(' ') : 'sem mudança');
  if (r.recusados.length) partes.push(`${r.recusados.length} recusado(s): ${r.recusados[0]}`);
  if (r.erro) partes.push(`erro: ${r.erro}`);
  return `${r.conta} ${partes.join(' · ')}`;
}

// ---------------------------------------------------------------------------
// Compatibilidade (rotas antigas /api/estoque/movimentos/cron e /sync)
// ---------------------------------------------------------------------------

/** Meses (no horário de Brasília) que a janela dos últimos `dias` toca, do mais recente ao mais antigo. */
export function mesesRecentes(agora: Date, dias = 7): Array<{ mes: number; ano: number }> {
  const out: Array<{ mes: number; ano: number }> = [];
  const brt = agora.getTime() - 3 * 3600_000;
  for (let d = 0; d <= dias; d++) {
    const t = new Date(brt - d * 86400_000);
    const m = { mes: t.getUTCMonth() + 1, ano: t.getUTCFullYear() };
    if (!out.some((x) => x.mes === m.mes && x.ano === m.ano)) out.push(m);
  }
  return out;
}

/** Antes: produto a produto. Agora: a janela recente da conta (mesmo papel da rota de reserva). */
export async function sincronizarIncremental(
  conta: Conta, opts: { janelaDias?: number; maxMs?: number; grupo?: string } = {},
): Promise<{ conta: Conta; grupo: string; candidatos: number; feitos: number; movimentos: number; restantes: number; segundos: number }> {
  const t0 = Date.now();
  const r = await sincronizarNoite(conta, opts.janelaDias ?? 60, opts.maxMs);
  if (r.erro) throw new Error(r.erro);
  return { conta, grupo: 'todos', candidatos: r.meses, feitos: r.meses, movimentos: r.recebidos, restantes: r.parouEm ? 1 : 0, segundos: Math.round((Date.now() - t0) / 1000) };
}

/** Backfill manual (rota /api/estoque/movimentos/sync): a janela pedida, mês a mês. */
export async function sincronizarLote(
  conta: Conta, opts: { dataDeBR: string; dataAteBR: string; grupo?: string; batch?: number },
): Promise<{ feitos: number; restantes: number; totalGrupo: number; movimentos: number }> {
  const iso = (br: string) => br.split('/').reverse().join('-');
  const r = await sincronizarJanela(conta, iso(opts.dataDeBR), iso(opts.dataAteBR), { maxMs: 4 * 60_000, ordemDesc: false });
  if (r.erro) throw new Error(r.erro);
  return { feitos: r.meses, restantes: r.parouEm ? 1 : 0, totalGrupo: mesesDaJanela(iso(opts.dataDeBR), iso(opts.dataAteBR)).length, movimentos: r.recebidos };
}
