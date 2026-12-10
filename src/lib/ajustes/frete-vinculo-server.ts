/* eslint-disable @typescript-eslint/no-explicit-any */
// Frete (CT-e) ↔ nota de produto — banco + Omie. Regras puras em ./frete-vinculo.ts.
// Não importar ./recebimentos daqui (ele importa este arquivo).

import type { Conta } from './conta';
import { supabase } from './supabase';
import { consultarRecebimentoFinanceiro, omieRequest } from './omie';
import {
  candidatasDoFrete, fretesDaNota, notaDoResponsavel, avaliarTravaFrete, chaveEhCte,
  atribuirFretesPorTransportadora, transportadoraDoXml, diaMs, AUTO_DIAS_ANTES, AUTO_DIAS_DEPOIS,
  type NotaEspelho, type Candidata, type NotaLigadaEstado, type TravaFrete, type NotaComTransporte,
} from './frete-vinculo';

const COLS = 'id_receb,numero_nfe,chave_nfe,emissao_nfe,fornecedor_cnpj,fornecedor,total_nfe,status';
const TABELA = 'recebimento_frete_vinculos';

const low = (c: string) => String(c).toLowerCase();

function nota(l: any): NotaEspelho {
  return {
    idReceb: Number(l.id_receb), numero: l.numero_nfe ?? null, chave: l.chave_nfe ?? null,
    emissao: l.emissao_nfe ?? null, cnpj: l.fornecedor_cnpj ?? null, fornecedor: l.fornecedor ?? null,
    valor: Number(l.total_nfe) || 0, status: l.status ?? null,
  };
}

const tabelaFalta = (e: any) => !!e && (e.code === 'PGRST205' || e.code === '42P01' || /recebimento_frete_vinculos/.test(e.message || ''));

async function linha(conta: string, id: number): Promise<NotaEspelho | null> {
  const { data } = await supabase.from('recebimentos_nfe').select(COLS).eq('conta_omie', low(conta)).eq('id_receb', id).maybeSingle();
  return data ? nota(data) : null;
}

/** Notas do espelho destes fornecedores (CNPJ como gravado), mais novas primeiro. */
async function notasDosCnpjs(conta: string, cnpjs: string[]): Promise<NotaEspelho[]> {
  const lista = [...new Set(cnpjs.filter(Boolean))];
  if (!lista.length) return [];
  const { data, error } = await supabase.from('recebimentos_nfe').select(COLS)
    .eq('conta_omie', low(conta)).in('fornecedor_cnpj', lista).order('id_receb', { ascending: false }).limit(3000);
  if (error) throw new Error(error.message);
  return ((data || []) as any[]).map(nota);
}

export interface VinculoFrete { nfes: number[]; semNota: string | null; auto: boolean }

/** Quem gravou o vínculo quando foi o robô (ligação pela transportadora). */
export const AUTOR_AUTOMATICO = 'Automático (transportadora)';

/** Vínculos salvos por CT-e. `faltaTabela` = migration não aplicada (tudo vazio). */
export async function lerVinculos(conta: string, ctes: number[]): Promise<{ mapa: Map<number, VinculoFrete>; faltaTabela: boolean }> {
  const mapa = new Map<number, VinculoFrete>();
  if (!ctes.length) return { mapa, faltaTabela: false };
  const { data, error } = await supabase.from(TABELA).select('id_receb_cte,id_receb_nfe,motivo_sem_nota,vinculado_por')
    .eq('conta_omie', low(conta)).in('id_receb_cte', ctes);
  if (error) return { mapa, faltaTabela: tabelaFalta(error) };
  for (const v of (data || []) as any[]) {
    const k = Number(v.id_receb_cte);
    const atual = mapa.get(k) || { nfes: [], semNota: null, auto: true };
    if (v.vinculado_por !== AUTOR_AUTOMATICO) atual.auto = false;
    if (Number(v.id_receb_nfe) > 0) atual.nfes.push(Number(v.id_receb_nfe));
    else atual.semNota = v.motivo_sem_nota || 'sem nota de produto';
    mapa.set(k, atual);
  }
  return { mapa, faltaTabela: false };
}

/** Troca os vínculos do CT-e. nfes vazio + motivo = "sem nota de produto". */
export async function salvarVinculos(conta: string, idCte: number, nfes: number[], semNotaMotivo: string | null, autor: { nome?: string | null; id?: string | null }): Promise<{ ok: boolean; faltaTabela?: boolean }> {
  const del = await supabase.from(TABELA).delete().eq('conta_omie', low(conta)).eq('id_receb_cte', idCte);
  if (del.error) return { ok: false, faltaTabela: tabelaFalta(del.error) };
  const linhas = (nfes.length ? nfes.map((n) => ({ id_receb_nfe: n, motivo_sem_nota: null })) : semNotaMotivo ? [{ id_receb_nfe: 0, motivo_sem_nota: semNotaMotivo }] : [])
    .map((x) => ({ conta_omie: low(conta), id_receb_cte: idCte, ...x, vinculado_por: autor.nome || null, vinculado_por_id: autor.id || null }));
  if (linhas.length) {
    const ins = await supabase.from(TABELA).insert(linhas);
    if (ins.error) return { ok: false, faltaTabela: tabelaFalta(ins.error) };
  }
  return { ok: true };
}

/** Janela do CT-e: notas candidatas + as já ligadas. */
export async function notasDoFrete(conta: string, idCte: number) {
  const cte = await linha(conta, idCte);
  if (!cte || !chaveEhCte(cte.chave)) return { cte, candidatas: [] as Candidata[], ligadas: [] as number[], semNota: null as string | null, auto: false, faltaTabela: false };
  if (cte.status !== 'Recebida') await ligarFretesAutomatico(conta, { ctes: [idCte], maxOmie: 4 }).catch(() => null);
  const [notas, vinc] = await Promise.all([notasDosCnpjs(conta, [cte.cnpj || '']), lerVinculos(conta, [idCte])]);
  const v = vinc.mapa.get(idCte) || { nfes: [], semNota: null, auto: false };
  const candidatas = candidatasDoFrete(cte, notas);
  // ligada fora da janela (escolhida à mão) também aparece
  const fora = v.nfes.filter((id) => !candidatas.some((c) => c.idReceb === id));
  for (const id of fora) { const l = await linha(conta, id); if (l) candidatas.push({ ...l, distanciaDias: NaN }); }
  return { cte, candidatas, ligadas: v.nfes, semNota: v.semNota, auto: v.nfes.length > 0 && v.auto, faltaTabela: vinc.faltaTabela };
}

/** Aba "Frete (CT-e)" da nota de produto: CT-e pendentes que podem ser dela + os já ligados. */
export async function fretesDaNotaServer(conta: string, idNfe: number) {
  const nf = await linha(conta, idNfe);
  if (!nf || chaveEhCte(nf.chave)) return { fretes: [] as (Candidata & { ligado: boolean; ligadoOutra: boolean; auto: boolean })[], faltaTabela: false };
  if (nf.cnpj) await ligarFretesAutomatico(conta, { remetentes: [nf.cnpj], maxOmie: 4 }).catch(() => null);
  const todas = await notasDosCnpjs(conta, [nf.cnpj || '']);
  const ctes = todas.filter((t) => chaveEhCte(t.chave));
  const vinc = await lerVinculos(conta, ctes.map((t) => t.idReceb));
  const ligadosAqui = new Set(ctes.filter((t) => vinc.mapa.get(t.idReceb)?.nfes.includes(idNfe)).map((t) => t.idReceb));
  const fretes = fretesDaNota(nf, ctes, ligadosAqui).map((t) => {
    const v = vinc.mapa.get(t.idReceb);
    return { ...t, ligado: ligadosAqui.has(t.idReceb), auto: ligadosAqui.has(t.idReceb) && !!v?.auto, ligadoOutra: !!v && !ligadosAqui.has(t.idReceb) && (v.nfes.length > 0 || !!v.semNota) };
  });
  return { fretes, faltaTabela: vinc.faltaTabela };
}

/**
 * Trava antes de dar entrada no CT-e. `nfes`/`semNotaMotivo` vindos da janela valem
 * (e são salvos); sem eles usa o que está salvo. Confere AO VIVO na Omie se cada nota
 * ligada já foi recebida e a data de registro dela.
 */
export async function conferirFrete(conta: Conta, idCte: number, args: {
  nfes?: number[] | null; semNotaMotivo?: string | null; dRegistroCte?: string | null;
  autor: { nome?: string | null; id?: string | null };
}): Promise<TravaFrete & { ligadas: NotaLigadaEstado[] }> {
  let nfes = Array.isArray(args.nfes) ? args.nfes.map(Number).filter((n) => n > 0) : null;
  let semNota = args.semNotaMotivo?.trim() || null;
  if (nfes || semNota) await salvarVinculos(conta, idCte, nfes || [], nfes?.length ? null : semNota, args.autor);
  else {
    const v = (await lerVinculos(conta, [idCte])).mapa.get(idCte);
    nfes = v?.nfes || [];
    semNota = v?.semNota || null;
  }
  const ligadas: NotaLigadaEstado[] = [];
  for (const id of nfes || []) {
    const [fin, l] = await Promise.all([consultarRecebimentoFinanceiro(conta, id), linha(conta, id)]);
    ligadas.push({ idReceb: id, numero: l?.numero || null, recebida: fin.recebido, dRegistro: fin.dRegistro });
  }
  // data de registro do CT-e: a da janela; senão a que já está na Omie
  let dCte = args.dRegistroCte || null;
  if (!dCte) { try { dCte = (await consultarRecebimentoFinanceiro(conta, idCte)).dRegistro; } catch { /* a Omie decide */ } }
  return { ...avaliarTravaFrete({ ligadas, semNotaMotivo: semNota, dRegistroCte: dCte }), ligadas };
}

/**
 * Para herdar o responsável: CT-e (com o CNPJ do REMETENTE e a emissão) → nota da carga.
 * Ligada > única candidata. Erro = mapa vazio (fica o padrão por tipo).
 */
export async function notaDaCargaPorFrete(conta: string, ctes: { idReceb: number; remetenteCnpj: string | null; emissao: string | null; chave: string | null }[]): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  if (!ctes.length) return out;
  try {
    const [notas, vinc] = await Promise.all([
      notasDosCnpjs(conta, ctes.map((c) => c.remetenteCnpj || '')),
      lerVinculos(conta, ctes.map((c) => c.idReceb)),
    ]);
    for (const c of ctes) {
      const v = vinc.mapa.get(c.idReceb);
      const cand = candidatasDoFrete({ idReceb: c.idReceb, numero: null, chave: c.chave, emissao: c.emissao, cnpj: c.remetenteCnpj, fornecedor: null, valor: 0, status: null }, notas);
      const nf = notaDoResponsavel(v?.nfes || [], cand);
      if (nf) out.set(c.idReceb, nf);
    }
  } catch { /* sem herança */ }
  return out;
}

// ── Ligação automática CT-e → NF-e pela transportadora (10/12/2026) ───────────────────
// Regra em ./frete-vinculo.ts (atribuirFretesPorTransportadora). Só liga CT-e PENDENTE
// sem vínculo nenhum (nunca mexe no que uma pessoa ligou ou marcou "sem nota") e nunca dá
// entrada: a entrada continua na janela da nota (o CT-e ligado já vem marcado e entra
// logo depois dela). A transportadora da NF-e vem do XML guardado no portal (nota já
// recebida) ou do ConsultarRecebimento da Omie (nota pendente), com teto por rodada.

const cacheTransp = new Map<string, { cnpj: string; em: number }>();
const TRANSP_TTL_MS = 12 * 3600 * 1000;
const dig = (s: unknown) => String(s || '').replace(/\D/g, '');

async function transportadorasDasNotas(conta: string, notas: NotaEspelho[], maxOmie: number): Promise<{ mapa: Map<number, string>; consultasOmie: number }> {
  const up = conta.toUpperCase();
  const mapa = new Map<number, string>();
  const agora = Date.now();
  const faltam: NotaEspelho[] = [];
  for (const n of notas) {
    const c = cacheTransp.get(`${up}:${n.idReceb}`);
    if (c && agora - c.em < TRANSP_TTL_MS) mapa.set(n.idReceb, c.cnpj);
    else faltam.push(n);
  }
  const guardar = (n: NotaEspelho, cnpj: string) => { mapa.set(n.idReceb, cnpj); cacheTransp.set(`${up}:${n.idReceb}`, { cnpj, em: agora }); };

  // 1) XML guardado no arquivo de notas (nota já recebida)
  const porChave = new Map(faltam.filter((n) => dig(n.chave).length === 44).map((n) => [dig(n.chave), n]));
  if (porChave.size) {
    const { data } = await supabase.from('notas_fiscais_docs').select('chave_nfe,xml_path')
      .eq('conta_omie', up).eq('tipo', 'entrada').in('chave_nfe', [...porChave.keys()]).not('xml_path', 'is', null);
    for (const d of (data || []) as any[]) {
      const n = porChave.get(dig(d.chave_nfe));
      if (!n || mapa.has(n.idReceb)) continue;
      try {
        const arq = await supabase.storage.from('notas-fiscais').download(d.xml_path);
        if (arq.data) guardar(n, transportadoraDoXml(await arq.data.text()));
      } catch { /* cai para a Omie */ }
    }
  }

  // 2) recebimento na Omie (nota pendente ou sem XML guardado)
  let consultasOmie = 0;
  for (const n of faltam) {
    if (mapa.has(n.idReceb)) continue;
    if (consultasOmie >= maxOmie) break;
    consultasOmie++;
    try {
      const r: any = await omieRequest('/produtos/recebimentonfe/', 'ConsultarRecebimento', { nIdReceb: n.idReceb }, up as Conta);
      guardar(n, dig(r?.transporte?.cCnpjCpfTransp));
    } catch { /* tenta na próxima rodada */ }
  }
  return { mapa, consultasOmie };
}

export interface ResultadoLigacaoAuto {
  alvos: number;        // CT-e pendentes sem vínculo olhados
  ligados: number;      // CT-e que ganharam vínculo agora
  notas: number;        // vínculos (CT-e × NF-e) gravados
  empatadas: number;    // NF-e que casaram igual com 2 CT-e (ficam para a pessoa)
  consultasOmie: number;
  faltaTabela?: boolean;
  previa?: { cte: number; nfes: number[] }[];
}

/**
 * Liga sozinho os CT-e pendentes à(s) NF-e da carga. Alvo: `ctes` (ids), ou os pendentes
 * destes `remetentes`, ou (sem nada) todos os pendentes emitidos nos últimos `diasCtes`.
 */
export async function ligarFretesAutomatico(conta: string, opts: {
  ctes?: number[]; remetentes?: string[]; maxOmie?: number; diasCtes?: number;
  /** false = só simula (devolve `previa`), não grava. */
  gravar?: boolean;
} = {}): Promise<ResultadoLigacaoAuto> {
  const low = conta.toLowerCase();
  const vazio: ResultadoLigacaoAuto = { alvos: 0, ligados: 0, notas: 0, empatadas: 0, consultasOmie: 0 };
  let q = supabase.from('recebimentos_nfe').select(COLS).eq('conta_omie', low).neq('status', 'Recebida').neq('status', 'Cancelada');
  if (opts.ctes?.length) q = q.in('id_receb', opts.ctes);
  else if (opts.remetentes?.length) q = q.in('fornecedor_cnpj', opts.remetentes.filter(Boolean));
  const { data, error } = await q.limit(2000);
  if (error) throw new Error(error.message);
  const limite = Date.now() - (opts.diasCtes ?? 60) * 86400000;
  let pendentes = ((data || []) as any[]).map(nota).filter((c) => chaveEhCte(c.chave));
  if (!opts.ctes?.length) pendentes = pendentes.filter((c) => (diaMs(c.emissao) ?? 0) >= limite);
  if (!pendentes.length) return vazio;

  const vinc = await lerVinculos(low, pendentes.map((c) => c.idReceb));
  if (vinc.faltaTabela) return { ...vazio, faltaTabela: true };
  const alvos = pendentes.filter((c) => !vinc.mapa.has(c.idReceb));
  if (!alvos.length) return vazio;

  const notas = await notasDosCnpjs(low, alvos.map((c) => c.cnpj || ''));
  const ctesGrupo = notas.filter((n) => chaveEhCte(n.chave) && n.status !== 'Cancelada');
  const DIA = 86400000;
  const naJanela = (n: NotaEspelho) => {
    const dn = diaMs(n.emissao);
    return dn != null && alvos.some((c) => {
      const e = diaMs(c.emissao);
      if (e == null || dig(c.cnpj) !== dig(n.cnpj)) return false;
      const d = (e - dn) / DIA;
      return d <= AUTO_DIAS_ANTES && d >= -AUTO_DIAS_DEPOIS;
    });
  };
  const nfes = notas.filter((n) => !chaveEhCte(n.chave) && n.status !== 'Cancelada' && naJanela(n));
  if (!nfes.length) return { ...vazio, alvos: alvos.length };

  const { mapa: transp, consultasOmie } = await transportadorasDasNotas(low, nfes, opts.maxOmie ?? 10);
  const comTransp: NotaComTransporte[] = nfes.map((n) => ({ ...n, transpCnpj: transp.get(n.idReceb) || null }));
  const r = atribuirFretesPorTransportadora(ctesGrupo, comTransp);

  let ligados = 0, gravadas = 0;
  const previa: { cte: number; nfes: number[] }[] = [];
  for (const c of alvos) {
    const nfs = r.porCte.get(c.idReceb);
    if (!nfs?.length) continue;
    if (opts.gravar === false) { previa.push({ cte: c.idReceb, nfes: nfs }); continue; }
    // alguém ligou à mão no meio tempo? não mexe
    const agora = await lerVinculos(low, [c.idReceb]);
    if (agora.mapa.has(c.idReceb)) continue;
    const ins = await supabase.from(TABELA).insert(nfs.map((nf) => ({
      conta_omie: low, id_receb_cte: c.idReceb, id_receb_nfe: nf, motivo_sem_nota: null, vinculado_por: AUTOR_AUTOMATICO, vinculado_por_id: null,
    })));
    if (ins.error) { if (tabelaFalta(ins.error)) return { ...vazio, faltaTabela: true }; continue; }
    ligados++; gravadas += nfs.length;
  }
  return { alvos: alvos.length, ligados, notas: gravadas, empatadas: r.empatadas.length, consultasOmie, ...(opts.gravar === false ? { previa } : {}) };
}
