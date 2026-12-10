/* eslint-disable @typescript-eslint/no-explicit-any */
// Inventários programados — banco (service role) e Omie. SERVER-ONLY.
// Regras puras em ./regras.ts. Rotas em /api/ajustes/inventario/{programas,rodadas,config}.
// Migration: sql/inventario-programado.sql (sem ela tudo responde `migracaoFaltando`).

import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { migrationFaltou } from '@/lib/marketing/erros';
import { paginar } from '@/lib/db/paginar';
import { filtrarDestinatarios, type PrefsDestinatario } from '@/lib/notif/prefs';
import { registrarAuditLog } from '@/lib/server/audit-notify';
import { ehMaquina } from '@/lib/estoque/familias-maquina';
import { gestorDe } from '@/lib/requisicoes/lembretes';
import { lerLista as lerRemessas } from '@/lib/remessas/server';
import { SITUACOES_QUE_SEGURAM, SITUACOES } from '@/lib/remessas/regras';
import { posicaoPorLocal, localSugerido, ajustarEstoque, type ItemAjusteBody } from '../ajuste-estoque';
import { listarFamilias } from '../familias';
import { numeroBR } from '../ajuste-estoque-regras';
import type { Conta } from '../conta';
import {
  ETAPAS_ABERTAS, aplicaveis, destinoAoConcluir, divergente, idDaVez, lotes, motivoOmie, novaQtd,
  numeroRodada, podeAcao, proximaDataDepoisDe, saldoMudou, somarDias, validarEnvio, resumo,
  acharPorCodigo, chaveCodigo, cmpLocacao, limiteItens, localPrincipal, locacaoMudou, precisaRecontar, textoLocal, totalAchado,
  unificarLeituras, contagemDobrada, pedeRecontagem, type LeituraRegra,
  type AcaoRodada, type Decisao, type Etapa, type LocalAchado, type LocalPos, type Recorrencia,
} from './regras';
import { posDeCar } from '../posicao';

export const BUCKET = 'inventario-anexos';
export const MSG_MIGRATION =
  'O banco dos inventários programados ainda não foi preparado: rode sql/inventario-programado.sql no SQL Editor do Supabase.';
export const MSG_MIGRATION_DEMOS =
  'Para incluir as máquinas em demonstração falta rodar sql/inventario-programado-demos.sql no SQL Editor do Supabase.';
export const MSG_MIGRATION_ANUAL =
  'Para o inventário em dupla falta rodar sql/inventario-programado-anual.sql no SQL Editor do Supabase.';
export const MSG_MIGRATION_PARTES =
  'Para contar em partes (um notebook por parte) falta rodar sql/inventario-programado-partes.sql no SQL Editor do Supabase.';
const LINK = (id: string) => `/ajustes/inventario/programados/${id}`;
const sb = supabaseAdmin as any;

export class ErroInv extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}
const falhar = (status: number, msg: string): never => { throw new ErroInv(status, msg); };

/** Transforma erro do banco em ErroInv (migration faltando = 503). */
function erroBanco(e: any): never {
  if (migrationFaltou(e)) throw new ErroInv(503, MSG_MIGRATION);
  throw new ErroInv(500, e?.message || 'erro no banco');
}
async function q<T = any>(p: PromiseLike<{ data: T; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) erroBanco(error);
  return data;
}

export function hojeBR(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export interface Usuario { id: string; nome: string }

// ---------------------------------------------------------------------------
// Usuários, avisos e linha do tempo
// ---------------------------------------------------------------------------
export async function usuariosAtivos(): Promise<{ id: string; nome: string; avatar_url: string | null; funcao: string | null }[]> {
  const { data } = await sb.from('financeiro_usu').select('id, nome, avatar_url, funcao, ativo').order('nome');
  return (data || []).filter((u: any) => u.ativo !== false && u.nome).map((u: any) => ({
    id: u.id, nome: u.nome, avatar_url: u.avatar_url || null, funcao: u.funcao || null,
  }));
}

async function nomesDe(ids: (string | null | undefined)[]): Promise<Record<string, { nome: string; avatar_url: string | null }>> {
  const unicos = [...new Set(ids.filter(Boolean))] as string[];
  if (!unicos.length) return {};
  const { data } = await sb.from('financeiro_usu').select('id, nome, avatar_url').in('id', unicos);
  const out: Record<string, { nome: string; avatar_url: string | null }> = {};
  for (const u of data || []) out[u.id] = { nome: u.nome, avatar_url: u.avatar_url || null };
  return out;
}

async function notificar(ids: (string | null | undefined)[], autorId: string | null, titulo: string, descricao: string, link: string) {
  try {
    const alvo = [...new Set(ids.filter(Boolean))].filter((u) => u !== autorId) as string[];
    if (!alvo.length) return;
    const { data: prefs } = await sb.from('portal_permissoes').select('user_id, categoria, notif_silenciado').in('user_id', alvo);
    const ok = new Set(filtrarDestinatarios('sistema', (prefs || []) as PrefsDestinatario[]));
    const comLinha = new Set((prefs || []).map((p: any) => p.user_id));
    const finais = alvo.filter((u) => !comLinha.has(u) || ok.has(u));
    if (finais.length) {
      await sb.from('portal_notificacoes').insert(finais.map((user_id) => ({ user_id, tipo: 'sistema', titulo, descricao, link })));
    }
  } catch (e) { console.error('[inventario-programado] aviso:', e); }
}

async function evento(p: { rodadaId?: string | null; programaId?: string | null; tipo: string; descricao: string; detalhes?: any; autor?: Usuario | null }) {
  await sb.from('inv_eventos').insert({
    rodada_id: p.rodadaId || null, programa_id: p.programaId || null, tipo: p.tipo, descricao: p.descricao.slice(0, 500),
    detalhes: p.detalhes ?? null, autor: p.autor?.nome || 'Robô', autor_id: p.autor?.id || null,
  });
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
export async function lerConfig(): Promise<{ responsavel_sistema_id: string | null; prazo_padrao_dias: number }> {
  const d = await q(sb.from('inv_config').select('responsavel_sistema_id, prazo_padrao_dias').eq('id', true).maybeSingle());
  return { responsavel_sistema_id: d?.responsavel_sistema_id || null, prazo_padrao_dias: Number(d?.prazo_padrao_dias || 7) };
}

export async function salvarConfig(body: any, autor: Usuario) {
  const prazo = Math.max(1, Math.min(90, Number(body?.prazo_padrao_dias) || 7));
  await q(sb.from('inv_config').upsert({
    id: true, responsavel_sistema_id: body?.responsavel_sistema_id || null, prazo_padrao_dias: prazo,
    atualizado_em: new Date().toISOString(), atualizado_por: autor.nome,
  }));
  return lerConfig();
}

/** Gestor do responsável no organograma (sugestão do 1º aprovador). */
export async function sugerirChefe(userId: string): Promise<string | null> {
  const { data } = await sb.from('org_pessoas').select('pessoa_chave, gestor_chave');
  return gestorDe(userId, (data || []) as any);
}

// ---------------------------------------------------------------------------
// Escopo: famílias e produtos do espelho `produtos`
// ---------------------------------------------------------------------------
export interface FamiliaEscopo { conta: Conta; codigo: number; nome: string }
export interface ProdutoEscopo { conta: Conta; codigo_produto: number; codigo?: string | null; descricao?: string | null }
export interface Escopo { familias: FamiliaEscopo[]; produtos: ProdutoEscopo[]; so_com_saldo: boolean; foto_plaqueta: boolean; incluir_demos: boolean;
  /** Custo unitário mínimo (CMC, R$) dos produtos vindos das FAMÍLIAS; null = todos. Produto avulso entra sempre. */
  valor_minimo: number | null;
  /** Inventário em DUPLA (anual de peças): conta pelo depósito, grava o local achado, ordena pela locação. */
  dupla: boolean;
  /** Contagem cega: o saldo não aparece antes de digitar; diferença alta pede recontagem. */
  cego: boolean;
  limite_qtd: number | null; limite_valor: number | null }

const CONTAS_VALIDAS: Conta[] = ['NOVA', 'CASTRO'];
function normConta(c: unknown): Conta | null {
  const s = String(c || '').toUpperCase();
  return (CONTAS_VALIDAS as string[]).includes(s) ? (s as Conta) : null;
}

export function normalizarEscopo(raw: any): Escopo {
  const familias: FamiliaEscopo[] = [];
  for (const f of Array.isArray(raw?.familias) ? raw.familias : []) {
    const conta = normConta(f?.conta);
    const codigo = Number(f?.codigo);
    if (conta && codigo) familias.push({ conta, codigo, nome: String(f?.nome || '').slice(0, 120) });
  }
  const produtos: ProdutoEscopo[] = [];
  for (const p of Array.isArray(raw?.produtos) ? raw.produtos : []) {
    const conta = normConta(p?.conta);
    const id = Number(p?.codigo_produto);
    if (conta && id) produtos.push({ conta, codigo_produto: id, codigo: p?.codigo || null, descricao: p?.descricao || null });
  }
  const vm = Number(raw?.valor_minimo);
  const valor_minimo = Number.isFinite(vm) && vm > 0 ? Math.round(vm * 100) / 100 : null;
  const lim = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && v !== '' && v != null ? n : null; };
  const dupla = raw?.dupla === true;
  return {
    familias, produtos, so_com_saldo: raw?.so_com_saldo === true, foto_plaqueta: raw?.foto_plaqueta === true, incluir_demos: raw?.incluir_demos === true, valor_minimo,
    dupla, cego: dupla && raw?.cego === true, limite_qtd: lim(raw?.limite_qtd), limite_valor: lim(raw?.limite_valor),
  };
}

/** Famílias de cada conta com quantos produtos ativos (e com saldo) há em cada. Cache 10 min. */
let cacheFamilias: { em: number; dados: any } | null = null;
export async function familiasComContagem() {
  if (cacheFamilias && Date.now() - cacheFamilias.em < 10 * 60_000) return cacheFamilias.dados;
  const out: { conta: Conta; codigo: number; nome: string; maquina: boolean; produtos: number; comSaldo: number }[] = [];
  for (const conta of CONTAS_VALIDAS) {
    let fams: { codigo_familia: number; nome: string }[] = [];
    try { fams = await listarFamilias(conta); } catch { fams = []; }
    const { data: prods } = await paginar<any>((de, ate) => sb.from('produtos')
      .select('codigo_produto, codigo_familia, estoque, inativo, arquivado')
      .eq('conta_omie', conta.toLowerCase()).order('codigo_produto').range(de, ate));
    const cont = new Map<number, { n: number; s: number }>();
    for (const p of prods) {
      if (p.inativo === true || p.arquivado === true || p.codigo_familia == null) continue;
      const c = cont.get(Number(p.codigo_familia)) || { n: 0, s: 0 };
      c.n++; if (Number(p.estoque || 0) !== 0) c.s++;
      cont.set(Number(p.codigo_familia), c);
    }
    for (const f of fams) {
      const c = cont.get(f.codigo_familia);
      if (!c) continue;
      out.push({ conta, codigo: f.codigo_familia, nome: f.nome, maquina: ehMaquina(f.nome), produtos: c.n, comSaldo: c.s });
    }
  }
  cacheFamilias = { em: Date.now(), dados: out };
  return out;
}

interface LinhaProduto { conta: Conta; codigo_produto: number; codigo: string | null; descricao: string | null; familia: string | null; estoque: number; cmc: number; locacao?: LocalPos | null }

/** Locação cadastrada (#PRATELEIRA/#ANDAR/#CAIXA) de cada produto, pelo espelho de características. */
async function locacoesDe(linhas: { conta: Conta; codigo_produto: number }[]): Promise<Map<string, LocalPos>> {
  const out = new Map<string, LocalPos>();
  for (const conta of CONTAS_VALIDAS) {
    const ids = linhas.filter((l) => l.conta === conta).map((l) => l.codigo_produto);
    for (const lote of lotes(ids, 300)) {
      const { data } = await sb.from('produtos_caracteristicas').select('codigo_produto, caracteristicas').eq('conta_omie', conta).in('codigo_produto', lote);
      for (const c of data || []) {
        const p = posDeCar(c.caracteristicas || {});
        if (p.temLoc) out.set(`${conta}:${c.codigo_produto}`, { prat: p.prat, andar: p.andar, caixa: p.caixa });
      }
    }
  }
  return out;
}

/** Produtos que o escopo cobre, lidos do espelho (ordem: família, código). */
export async function produtosDoEscopo(escopoRaw: any): Promise<LinhaProduto[]> {
  const escopo = normalizarEscopo(escopoRaw);
  const mapa = new Map<string, LinhaProduto>();
  const linha = (conta: Conta, p: any): LinhaProduto => ({
    conta, codigo_produto: Number(p.codigo_produto), codigo: p.codigo || null, descricao: p.descricao || null,
    familia: p.familia_nome || null, estoque: Number(p.estoque || 0), cmc: Number(p.cmc || 0),
  });
  const cols = 'codigo_produto, codigo, descricao, familia_nome, estoque, cmc, inativo, arquivado';
  for (const conta of CONTAS_VALIDAS) {
    const cods = escopo.familias.filter((f) => f.conta === conta).map((f) => f.codigo);
    if (cods.length) {
      const { data, error } = await paginar<any>((de, ate) => sb.from('produtos').select(cols)
        .eq('conta_omie', conta.toLowerCase()).in('codigo_familia', cods).order('codigo_produto').range(de, ate));
      if (error) throw new ErroInv(500, error.message);
      for (const p of data) {
        if (p.inativo === true || p.arquivado === true) continue;
        if (escopo.so_com_saldo && Number(p.estoque || 0) === 0) continue;
        if (escopo.valor_minimo != null && Number(p.cmc || 0) < escopo.valor_minimo) continue;
        mapa.set(`${conta}:${p.codigo_produto}`, linha(conta, p));
      }
    }
    const ids = escopo.produtos.filter((p) => p.conta === conta).map((p) => p.codigo_produto);
    if (ids.length) {
      const data = await q(sb.from('produtos').select(cols).eq('conta_omie', conta.toLowerCase()).in('codigo_produto', ids));
      for (const p of data || []) mapa.set(`${conta}:${p.codigo_produto}`, linha(conta, p)); // avulso entra mesmo zerado
    }
  }
  const lista = [...mapa.values()];
  if (escopo.dupla) {
    // dupla anda pelo depósito: ordem da locação cadastrada (sem locação no fim)
    const locs = await locacoesDe(lista);
    for (const l of lista) l.locacao = locs.get(`${l.conta}:${l.codigo_produto}`) || null;
    return lista.sort((a, b) => a.conta.localeCompare(b.conta) || cmpLocacao(a, b));
  }
  return lista.sort((a, b) =>
    (a.familia || '').localeCompare(b.familia || '') || (a.codigo || '').localeCompare(b.codigo || '', 'pt-BR', { numeric: true }));
}

export interface DemoInfo { id_remessa: number; numero: string; destinatario: string; emissao: string | null; prazo: string | null; situacao: string; situacao_rotulo: string }
interface LinhaDemo extends LinhaProduto { demo: DemoInfo }

/**
 * Máquinas em DEMONSTRAÇÃO aberta (NF 5.912/6.912 emitida e sem volta, mesma regra do /remessas),
 * das duas empresas. A remessa tira a máquina do estoque da Omie, por isso ela não vem pelas famílias.
 */
export async function demosDoEscopo(escopoRaw: any): Promise<LinhaDemo[]> {
  const escopo = normalizarEscopo(escopoRaw);
  if (!escopo.incluir_demos) return [];
  const { linhas } = await lerRemessas();
  const abertas = linhas.filter((l) => l.tipo === 'demonstracao' && SITUACOES_QUE_SEGURAM.includes(l.situacao));
  if (!abertas.length) return [];
  const out = new Map<string, LinhaDemo>();
  for (const conta of CONTAS_VALIDAS) {
    const daConta = abertas.filter((l) => l.conta === conta.toLowerCase());
    if (!daConta.length) continue;
    const esp = await q(sb.from('remessas').select('id_remessa, itens').eq('conta_omie', conta.toLowerCase())
      .in('id_remessa', daConta.map((l) => l.idRemessa)));
    const itensPor = new Map<number, any[]>();
    for (const e of esp || []) {
      let it = e.itens;
      if (typeof it === 'string') { try { it = JSON.parse(it); } catch { it = []; } }
      itensPor.set(Number(e.id_remessa), Array.isArray(it) ? it : []);
    }
    const ids = [...new Set(daConta.flatMap((l) => (itensPor.get(l.idRemessa) || []).map((i) => Number(i.nCodProduto)).filter(Boolean)))];
    const cad = new Map<number, any>();
    for (const lote of lotes(ids, 300)) {
      const data = await q(sb.from('produtos').select('codigo_produto, codigo, descricao, familia_nome, cmc').eq('conta_omie', conta.toLowerCase()).in('codigo_produto', lote));
      for (const p of data || []) cad.set(Number(p.codigo_produto), p);
    }
    for (const l of daConta) {
      for (const i of itensPor.get(l.idRemessa) || []) {
        const id = Number(i.nCodProduto);
        if (!id) continue;
        const p = cad.get(id);
        out.set(`${conta}:${id}`, {
          conta, codigo_produto: id, codigo: p?.codigo || null, descricao: p?.descricao || String(i.cDescricao || '') || null,
          familia: p?.familia_nome || 'Em demonstração', estoque: 0, cmc: Number(p?.cmc || 0) || Number(i.nValUnit || 0),
          demo: {
            id_remessa: l.idRemessa, numero: l.numero, destinatario: l.destinatario, emissao: l.emissao, prazo: l.prazoAte,
            situacao: l.situacao, situacao_rotulo: SITUACOES[l.situacao]?.rotulo || l.situacao,
          },
        });
      }
    }
  }
  return [...out.values()].sort((a, b) => a.conta.localeCompare(b.conta) || (a.descricao || '').localeCompare(b.descricao || ''));
}

export async function previaEscopo(escopoRaw: any) {
  const [prods, demos] = await Promise.all([produtosDoEscopo(escopoRaw), demosDoEscopo(escopoRaw)]);
  return {
    demos: demos.length,
    produtos: prods.length,
    comSaldo: prods.filter((p) => p.estoque !== 0).length,
    valor: prods.reduce((s, p) => s + Math.max(0, p.estoque) * p.cmc, 0),
    amostra: prods.slice(0, 8).map((p) => ({ conta: p.conta, codigo: p.codigo, descricao: p.descricao })),
  };
}

// ---------------------------------------------------------------------------
// Programas
// ---------------------------------------------------------------------------

function validarPrograma(body: any) {
  const nome = String(body?.nome || '').trim();
  if (nome.length < 3) falhar(400, 'Dê um nome ao inventário (pelo menos 3 letras).');
  const escopo = normalizarEscopo(body?.escopo);
  if (!escopo.familias.length && !escopo.produtos.length && !escopo.incluir_demos) falhar(400, 'Escolha ao menos uma família, um produto ou as máquinas em demonstração.');
  for (const k of ['responsavel_id', 'aprovador1_id', 'aprovador2_id']) if (!body?.[k]) falhar(400, 'Escolha quem conta e os dois aprovadores.');
  if (body.aprovador1_id === body.aprovador2_id) falhar(400, 'O chefe do setor e o responsável pelo sistema precisam ser pessoas diferentes.');
  if (body.responsavel_id === body.aprovador1_id || body.responsavel_id === body.aprovador2_id) {
    falhar(400, 'Quem conta não pode aprovar a própria contagem.');
  }
  const recorrencia = String(body?.recorrencia || 'unica') as Recorrencia;
  if (!['unica', 'semanal', 'quinzenal', 'mensal', 'trimestral', 'semestral'].includes(recorrencia)) falhar(400, 'Recorrência inválida.');
  const inicio = String(body?.inicio || hojeBR()).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) falhar(400, 'Data de início inválida.');
  const prazo = Math.max(1, Math.min(90, Number(body?.prazo_dias) || 7));
  const contas = escopo.incluir_demos ? [...CONTAS_VALIDAS] : [...new Set([...escopo.familias.map((f) => f.conta), ...escopo.produtos.map((p) => p.conta)])];
  return { nome: nome.slice(0, 120), instrucoes: String(body?.instrucoes || '').trim().slice(0, 2000) || null, escopo, recorrencia, inicio, prazo, contas };
}

export async function listarProgramas() {
  const programas = await q(sb.from('inv_programas').select('*').order('criado_em', { ascending: false }).limit(300));
  const ids = (programas || []).map((p: any) => p.id);
  const rodadas = ids.length
    ? await q(sb.from('inv_rodadas').select('id, programa_id, numero, etapa, aberta_em, prazo, aplicada_em').in('programa_id', ids).order('criado_em', { ascending: false }))
    : [];
  const ultima = new Map<string, any>();
  for (const r of rodadas || []) if (!ultima.has(r.programa_id)) ultima.set(r.programa_id, r);
  const pessoas = await nomesDe((programas || []).flatMap((p: any) => [p.responsavel_id, p.aprovador1_id, p.aprovador2_id]));
  return (programas || []).map((p: any) => ({ ...p, ultima: ultima.get(p.id) || null, pessoas }));
}

export async function criarPrograma(body: any, autor: Usuario) {
  const v = validarPrograma(body);
  const hoje = hojeBR();
  const prog = await q(sb.from('inv_programas').insert({
    nome: v.nome, instrucoes: v.instrucoes, contas: v.contas, escopo: v.escopo,
    responsavel_id: body.responsavel_id, aprovador1_id: body.aprovador1_id, aprovador2_id: body.aprovador2_id,
    recorrencia: v.recorrencia, proxima_em: v.inicio, prazo_dias: v.prazo, criado_por: autor.id, criado_por_nome: autor.nome,
  }).select('*').single());
  await evento({ programaId: prog.id, tipo: 'programa_criado', descricao: `Criou o inventário "${v.nome}"`, autor });
  await registrarAuditLog({ userId: autor.id, userName: autor.nome, sistema: 'inventario', acao: 'programa_criado', entidade: 'inv_programas', entidadeId: prog.id, entidadeLabel: v.nome, detalhes: { escopo: v.escopo, recorrencia: v.recorrencia } });
  let rodada = null;
  if (v.inicio <= hoje) rodada = await abrirRodada(prog.id, autor);
  return { programa: prog, rodada };
}

export async function editarPrograma(id: string, body: any, autor: Usuario) {
  const atual = await q(sb.from('inv_programas').select('*').eq('id', id).maybeSingle());
  if (!atual) falhar(404, 'Inventário não encontrado.');
  if (atual.excluido_em) falhar(409, 'Este inventário foi excluído.');
  if (body?.acao === 'excluir') return excluirPrograma(atual, body, autor);
  if (body?.acao === 'pausar' || body?.acao === 'retomar') {
    const ativo = body.acao === 'retomar';
    await q(sb.from('inv_programas').update({ ativo, atualizado_em: new Date().toISOString() }).eq('id', id));
    await evento({ programaId: id, tipo: ativo ? 'programa_retomado' : 'programa_pausado', descricao: ativo ? 'Retomou o inventário' : 'Pausou o inventário', autor });
    return { ok: true };
  }
  if (body?.acao === 'abrir_agora') return { rodada: await abrirRodada(id, autor) };
  const v = validarPrograma({ ...atual, ...body, inicio: body?.inicio || atual.proxima_em || hojeBR() });
  await q(sb.from('inv_programas').update({
    nome: v.nome, instrucoes: v.instrucoes, contas: v.contas, escopo: v.escopo,
    responsavel_id: body.responsavel_id ?? atual.responsavel_id, aprovador1_id: body.aprovador1_id ?? atual.aprovador1_id,
    aprovador2_id: body.aprovador2_id ?? atual.aprovador2_id, recorrencia: v.recorrencia,
    proxima_em: v.recorrencia === 'unica' && !body?.inicio ? atual.proxima_em : v.inicio, prazo_dias: v.prazo,
    atualizado_em: new Date().toISOString(),
  }).eq('id', id));
  await evento({ programaId: id, tipo: 'programa_editado', descricao: 'Alterou o inventário (vale para as próximas rodadas)', autor });
  return { ok: true };
}

export const MSG_MIGRATION_EXCLUIR =
  'Para excluir inventários falta rodar sql/inventario-programado-excluir.sql no SQL Editor do Supabase.';

/**
 * "Excluir" NÃO apaga nada: marca o inventário como excluído (quando, quem, motivo), para de abrir
 * contagens e cancela a que estiver aberta. Tudo (contagens, itens, anexos, decisões, ajustes feitos
 * na Omie, linha do tempo) continua no banco e aparece em "Ver excluídos".
 */
async function excluirPrograma(atual: any, body: any, autor: Usuario) {
  const motivo = String(body?.motivo || '').trim();
  if (motivo.length < 3) falhar(400, 'Escreva o motivo da exclusão.');
  const rods = await q(sb.from('inv_rodadas').select('*').eq('programa_id', atual.id)
    .in('etapa', ['contando', 'com_chefe', 'com_sistema', 'aplicando', 'aplicada_parcial']));
  if ((rods || []).some((r: any) => r.etapa === 'aplicando')) falhar(409, 'Há uma correção sendo gravada na Omie agora. Espere terminar e tente de novo.');
  const agora = new Date().toISOString();
  const { error } = await sb.from('inv_programas').update({
    ativo: false, proxima_em: null, excluido_em: agora, excluido_por: autor.id, excluido_por_nome: autor.nome,
    excluido_motivo: motivo.slice(0, 500), atualizado_em: agora,
  }).eq('id', atual.id);
  if (error) {
    if (error.code === '42703' || error.code === 'PGRST204') falhar(503, MSG_MIGRATION_EXCLUIR);
    erroBanco(error);
  }
  for (const r of rods || []) {
    await mudarEtapa(r, 'cancelada', { cancelada_motivo: `Inventário excluído — ${motivo}`.slice(0, 500) });
    await evento({ rodadaId: r.id, tipo: 'cancelada', descricao: `Cancelada porque o inventário foi excluído — ${motivo}`, autor });
    await notificar([r.responsavel_id, r.aprovador1_id, r.aprovador2_id], autor.id, `Inventário excluído: ${atual.nome}`, motivo, LINK(r.id));
  }
  await evento({ programaId: atual.id, tipo: 'programa_excluido', descricao: `Excluiu o inventário — ${motivo}`, autor });
  await registrarAuditLog({ userId: autor.id, userName: autor.nome, sistema: 'inventario', acao: 'programa_excluido', entidade: 'inv_programas', entidadeId: atual.id, entidadeLabel: atual.nome, detalhes: { motivo, rodadas_canceladas: (rods || []).map((r: any) => r.numero) } });
  return { ok: true, canceladas: (rods || []).length };
}

/** Abre a rodada do programa (lê o escopo no espelho). Uma aberta por programa. */
export async function abrirRodada(programaId: string, autor: Usuario | null) {
  const prog = await q(sb.from('inv_programas').select('*').eq('id', programaId).maybeSingle());
  if (!prog) falhar(404, 'Inventário não encontrado.');
  if (prog.excluido_em) falhar(409, 'Este inventário foi excluído.');
  const aberta = await q(sb.from('inv_rodadas').select('id, numero').eq('programa_id', programaId).in('etapa', ETAPAS_ABERTAS).maybeSingle());
  if (aberta) falhar(409, `Já existe uma rodada aberta deste inventário (${numeroRodada(aberta.numero)}).`);
  const [prods0, demos] = await Promise.all([produtosDoEscopo(prog.escopo), demosDoEscopo(prog.escopo)]);
  // produto que está em demonstração entra como demonstração (não como item de estoque)
  const emDemo = new Set(demos.map((d) => `${d.conta}:${d.codigo_produto}`));
  const prods = prods0.filter((p) => !emDemo.has(`${p.conta}:${p.codigo_produto}`));
  if (!prods.length && !demos.length) falhar(400, 'O escopo não tem nenhum produto ativo nem máquina em demonstração agora.');
  const escopo = normalizarEscopo(prog.escopo);
  const limite = limiteItens(escopo.dupla);
  if (prods.length + demos.length > limite) falhar(400, `O escopo tem ${prods.length} produtos; o limite por rodada é ${limite}. Divida em inventários menores.`);
  const hoje = hojeBR();
  const rod = await q(sb.from('inv_rodadas').insert({
    programa_id: programaId, etapa: 'contando', responsavel_id: prog.responsavel_id,
    aprovador1_id: prog.aprovador1_id, aprovador2_id: prog.aprovador2_id, prazo: somarDias(hoje, prog.prazo_dias || 7),
  }).select('*').single());
  const linhas = prods.map((p, i) => ({
    rodada_id: rod.id, conta: p.conta, codigo_produto: p.codigo_produto, codigo: p.codigo, descricao: p.descricao,
    familia: p.familia, saldo_abertura: p.estoque, cmc: p.cmc, ordem: i,
    // inserção em lote manda as MESMAS colunas em todas as linhas (coluna ausente vira NULL, não o
    // default): com demonstração no lote, a linha de estoque precisa dizer a origem explicitamente.
    ...(demos.length ? { origem: 'estoque', demo: null, saldo_na_contagem: null, local_nome: null } : {}),
    ...(escopo.dupla ? { locacao_cadastro: p.locacao || null } : {}),
  }));
  // demonstração: saldo esperado 1 = "está no cliente"; quem conta confirma (1) ou não (0)
  const linhasDemo = demos.map((d, i) => ({
    rodada_id: rod.id, conta: d.conta, codigo_produto: d.codigo_produto, codigo: d.codigo, descricao: d.descricao,
    familia: d.familia, saldo_abertura: 1, saldo_na_contagem: 1, cmc: d.cmc, ordem: linhas.length + i,
    local_nome: `Em demonstração · ${d.demo.destinatario}`, origem: 'demo', demo: d.demo,
    ...(escopo.dupla ? { locacao_cadastro: null } : {}),
  }));
  for (const lote of lotes<any>([...linhas, ...linhasDemo], 500)) {
    const { error } = await sb.from('inv_rodada_itens').insert(lote);
    if (error) {
      await sb.from('inv_rodadas').delete().eq('id', rod.id);
      const coluna = error.code === '42703' || error.code === 'PGRST204'; // coluna não existe = migration faltando
      if (linhasDemo.length && coluna && /origem|demo/.test(String(error.message || ''))) falhar(503, MSG_MIGRATION_DEMOS);
      if (escopo.dupla && coluna && /locacao/.test(String(error.message || ''))) falhar(503, MSG_MIGRATION_ANUAL);
      erroBanco(error);
    }
  }
  // próxima abertura (recorrente) ou nada (única)
  const base = prog.proxima_em && prog.proxima_em <= hoje ? prog.proxima_em : hoje;
  await sb.from('inv_programas').update({ proxima_em: proximaDataDepoisDe(prog.recorrencia, base, hoje) }).eq('id', programaId);
  await evento({ rodadaId: rod.id, programaId, tipo: 'rodada_aberta', descricao: `Abriu ${numeroRodada(rod.numero)} com ${linhas.length + linhasDemo.length} itens${linhasDemo.length ? ` (${linhasDemo.length} em demonstração)` : ''}`, autor });
  await notificar([prog.responsavel_id], autor?.id || null, `Inventário para contar: ${prog.nome}`,
    `${numeroRodada(rod.numero)} · ${linhas.length + linhasDemo.length} itens · prazo ${rod.prazo.split('-').reverse().join('/')}`, LINK(rod.id));
  return rod;
}

// ---------------------------------------------------------------------------
// Rodadas: leitura
// ---------------------------------------------------------------------------
export async function listarRodadas(opts: { userId: string; minhas?: boolean; participo?: boolean; etapa?: string | null }) {
  // quem digita uma parte (inventário em partes) também participa daquela rodada
  const minhasPartes = new Set<string>();
  if (opts.minhas || opts.participo) {
    const { data: ps } = await sb.from('inv_partes').select('rodada_id, status').eq('pessoa_id', opts.userId).limit(200);
    for (const p of ps || []) if (p.status === 'contando') minhasPartes.add(p.rodada_id);
  }
  const montar = (cols: string) => {
    let query = sb.from('inv_rodadas').select(`*, inv_programas(${cols})`).order('criado_em', { ascending: false }).limit(200);
    if (opts.etapa) query = query.eq('etapa', opts.etapa);
    if (opts.minhas || opts.participo) {
      const extra = minhasPartes.size ? `,id.in.(${[...minhasPartes].join(',')})` : '';
      query = query.or(`responsavel_id.eq.${opts.userId},aprovador1_id.eq.${opts.userId},aprovador2_id.eq.${opts.userId}${extra}`);
    }
    return query;
  };
  let res = await montar('nome, recorrencia, excluido_em');
  if (res.error && (res.error.code === '42703' || res.error.code === 'PGRST204' || /excluido_em/.test(res.error.message))) res = await montar('nome, recorrencia'); // sem a migration
  if (res.error) erroBanco(res.error);
  // rodadas de inventário excluído saem das listas (continuam no banco e abrem pelo link)
  const rodadas = (res.data || []).filter((r: any) => !r.inv_programas?.excluido_em);
  const ids = (rodadas || []).map((r: any) => r.id);
  const cont = new Map<string, { total: number; contados: number; divergentes: number }>();
  if (ids.length) {
    const { data: itens } = await paginar<any>((de, ate) => sb.from('inv_rodada_itens')
      .select('id, rodada_id, saldo_na_contagem, qtd_contada').in('rodada_id', ids).order('id').range(de, ate));
    for (const i of itens) {
      const c = cont.get(i.rodada_id) || { total: 0, contados: 0, divergentes: 0 };
      c.total++; if (i.qtd_contada != null) c.contados++; if (divergente(i)) c.divergentes++;
      cont.set(i.rodada_id, c);
    }
  }
  const pessoas = await nomesDe((rodadas || []).flatMap((r: any) => [r.responsavel_id, r.aprovador1_id, r.aprovador2_id]));
  let lista = (rodadas || []).map((r: any) => ({
    ...r, nome: r.inv_programas?.nome || '', recorrencia: r.inv_programas?.recorrencia || 'unica',
    contagem: cont.get(r.id) || { total: 0, contados: 0, divergentes: 0 },
    daVez: r.etapa === 'contando' && minhasPartes.has(r.id) ? opts.userId : idDaVez(r),
  }));
  if (opts.minhas) lista = lista.filter((r: any) => r.daVez === opts.userId);
  return { rodadas: lista, pessoas };
}

async function lerRodada(id: string) {
  const r = await q(sb.from('inv_rodadas').select('*').eq('id', id).maybeSingle());
  if (!r) falhar(404, 'Rodada não encontrada.');
  return r;
}

async function lerItens(rodadaId: string): Promise<any[]> {
  const { data, error } = await paginar<any>((de, ate) => sb.from('inv_rodada_itens').select('*')
    .eq('rodada_id', rodadaId).order('ordem').order('id').range(de, ate));
  if (error) erroBanco(error);
  return data;
}

export async function carregarRodada(id: string, userId: string, isAdmin: boolean) {
  const rodada = await lerRodada(id);
  const programa = await q(sb.from('inv_programas').select('*').eq('id', rodada.programa_id).maybeSingle());
  const itens = await lerItens(id);
  const anexos = await q(sb.from('inv_anexos').select('*').eq('rodada_id', id).order('criado_em'));
  const eventos = await q(sb.from('inv_eventos').select('*').eq('rodada_id', id).order('criado_em', { ascending: false }).limit(200));
  const urls = await urlsAssinadas((anexos || []).map((a: any) => a.path));
  const pessoas = await nomesDe([rodada.responsavel_id, rodada.aprovador1_id, rodada.aprovador2_id]);
  const acoes: AcaoRodada[] = ['contar', 'atualizar_saldos', 'enviar', 'decidir', 'concluir_etapa', 'previa_omie', 'aplicar', 'cancelar', 'anexar', 'locacao'];
  const pode = Object.fromEntries(acoes.map((a) => [a, podeAcao(a, rodada, userId, isAdmin)]));
  const partes = programa?.escopo?.dupla === true ? await resumoPartes(rodada, userId, itens) : null;
  if (partes) Object.assign(pessoas, await nomesDe(partes.partes.map((x: any) => x.pessoa_id)));
  return {
    rodada: { ...rodada, nome: programa?.nome || '', daVez: idDaVez(rodada) },
    programa, itens, resumo: resumo(itens), partes,
    anexos: (anexos || []).map((a: any) => ({ ...a, url: urls[a.path] || null })),
    eventos: eventos || [], pessoas, pode,
  };
}

// ---------------------------------------------------------------------------
// Rodadas: ações
// ---------------------------------------------------------------------------
function exigir(acao: AcaoRodada, r: any, u: Usuario, isAdmin: boolean) {
  if (!podeAcao(acao, r, u.id, isAdmin)) falhar(403, 'Esta ação não é sua nesta etapa do inventário.');
}

async function saldoAoVivo(conta: Conta, idProd: number, codLocal: number | null) {
  const locais = await posicaoPorLocal(conta, idProd);
  const id = codLocal ?? localSugerido(locais);
  const local = locais.find((l) => l.id === id) || locais[0];
  return { codLocal: local?.id ?? null, localNome: local?.nome ?? null, saldo: local?.fisico ?? 0, cmc: local?.cmc ?? 0 };
}

export async function contarItem(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('contar', r, u, isAdmin);
  const item = await q(sb.from('inv_rodada_itens').select('*').eq('id', body?.itemId).eq('rodada_id', rodadaId).maybeSingle());
  if (!item) falhar(404, 'Item não encontrado.');
  const patch: any = {};
  if ('observacao' in (body || {})) patch.observacao = String(body.observacao || '').trim().slice(0, 1000) || null;
  if ('qtd' in (body || {})) {
    const bruto = body.qtd;
    if (bruto == null || String(bruto).trim() === '') {
      Object.assign(patch, { qtd_contada: null, saldo_na_contagem: null, contado_por: null, contado_em: null });
    } else {
      const qtd = numeroBR(bruto); // "12,5" e "12.5" valem; "1.234,5" também
      if (qtd == null || qtd < 0) falhar(400, 'Quantidade inválida.');
      if (item.origem === 'demo') {
        // demonstração: 1 = está no cliente, 0 = não está (não relê a Omie: lá o saldo é 0 de propósito)
        if (qtd !== 0 && qtd !== 1) falhar(400, 'Máquina em demonstração: marque se está ou não no cliente.');
        Object.assign(patch, { qtd_contada: qtd, saldo_na_contagem: 1, contado_por: u.nome, contado_em: new Date().toISOString() });
        const novoDemo = await q(sb.from('inv_rodada_itens').update({ ...patch }).eq('id', item.id).select('*').single());
        return { item: novoDemo };
      }
      const s = await saldoAoVivo(item.conta, Number(item.codigo_produto), item.cod_local ? Number(item.cod_local) : null);
      Object.assign(patch, {
        qtd_contada: qtd as number, saldo_na_contagem: s.saldo, cod_local: s.codLocal, local_nome: s.localNome, cmc: s.cmc || item.cmc,
        contado_por: u.nome, contado_em: new Date().toISOString(),
      });
    }
  }
  if (!Object.keys(patch).length) return { item };
  const novo = await q(sb.from('inv_rodada_itens').update(patch).eq('id', item.id).select('*').single());
  return { item: novo };
}

// ---------------------------------------------------------------------------
// Inventário em DUPLA: código + quantidade + local achado, pelo depósito
// ---------------------------------------------------------------------------
function colunaFaltou(e: any): boolean {
  return e?.code === '42703' || e?.code === 'PGRST204' || /locais_achados|locacao_|qtd_contagem1|incluido_na_contagem/.test(String(e?.message || ''));
}
async function escopoDaRodada(r: any): Promise<{ escopo: Escopo; contas: Conta[] }> {
  const prog = await q(sb.from('inv_programas').select('escopo, contas').eq('id', r.programa_id).maybeSingle());
  const contas = ((prog?.contas || []) as string[]).map(normConta).filter(Boolean) as Conta[];
  return { escopo: normalizarEscopo(prog?.escopo), contas: contas.length ? contas : [...CONTAS_VALIDAS] };
}

/** Peça achada no depósito que não estava na lista: procura no cadastro (código com/sem RP-, zeros). */
async function acharNoCadastro(contas: Conta[], codigo: string): Promise<(LinhaProduto & { conta: Conta }) | null> {
  const bruto = codigo.trim().toUpperCase();
  const k = chaveCodigo(bruto);
  const variantes = [...new Set([bruto, k, `RP-${k}`, ...(/^\d+$/.test(k) ? [k.padStart(10, '0'), k.padStart(13, '0'), `RP-${k.padStart(10, '0')}`] : [])])].filter(Boolean);
  for (const conta of contas) {
    const { data } = await sb.from('produtos').select('codigo_produto, codigo, descricao, familia_nome, estoque, cmc, inativo')
      .eq('conta_omie', conta.toLowerCase()).in('codigo', variantes).limit(5);
    const p = (data || []).find((x: any) => x.inativo !== true) || (data || [])[0];
    if (p) return { conta, codigo_produto: Number(p.codigo_produto), codigo: p.codigo, descricao: p.descricao, familia: p.familia_nome || null, estoque: Number(p.estoque || 0), cmc: Number(p.cmc || 0) };
  }
  return null;
}

function lerLocal(raw: any): LocalPos {
  const t = (v: unknown) => String(v ?? '').trim().toUpperCase().slice(0, 20);
  return { prat: t(raw?.prat), andar: t(raw?.andar), caixa: t(raw?.caixa) };
}

/**
 * Uma leitura da dupla: código + quantidade no local onde estão agora.
 * Contagem cega: se a soma achada até aqui diverge muito do saldo, NÃO grava e pede para
 * contarem de novo (sem revelar o saldo); a 2ª contagem grava e revela.
 * "Tem mais em outro lugar" grava sem conferir (a conferência vale quando o último local entrar).
 */
export async function contarDupla(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  if (body?.parteId) return lerNaParte(rodadaId, body, u);
  const r = await lerRodada(rodadaId);
  exigir('contar', r, u, isAdmin);
  const { escopo, contas } = await escopoDaRodada(r);
  const qtd = numeroBR(body?.qtd);
  if (qtd == null || qtd < 0) falhar(400, 'Quantidade inválida.');
  const local = lerLocal(body?.local);

  let item: any = null;
  if (body?.itemId) {
    item = await q(sb.from('inv_rodada_itens').select('*').eq('id', body.itemId).eq('rodada_id', rodadaId).maybeSingle());
    if (!item) falhar(404, 'Item não encontrado.');
  } else {
    const codigo = String(body?.codigo || '').trim();
    if (!codigo) falhar(400, 'Digite o código da peça.');
    const { data: leves, error } = await paginar<any>((de, ate) => sb.from('inv_rodada_itens')
      .select('id, codigo, conta, descricao, origem').eq('rodada_id', rodadaId).order('id').range(de, ate));
    if (error) erroBanco(error);
    let achados = acharPorCodigo(leves, codigo).filter((i: any) => i.origem !== 'demo');
    if (body?.conta) achados = achados.filter((i: any) => i.conta === normConta(body.conta));
    if (achados.length > 1) return { escolher: achados.map((i: any) => ({ id: i.id, conta: i.conta, codigo: i.codigo, descricao: i.descricao })) };
    if (achados.length === 1) {
      item = await q(sb.from('inv_rodada_itens').select('*').eq('id', achados[0].id).single());
    } else {
      const prod = await acharNoCadastro(body?.conta ? [normConta(body.conta) as Conta].filter(Boolean) : contas, codigo);
      if (!prod) falhar(404, `O código ${codigo} não está na lista nem no cadastro da Omie. Confira o código na etiqueta.`);
      const ja = (leves as any[]).find((i) => i.conta === prod!.conta && chaveCodigo(i.codigo) === chaveCodigo(prod!.codigo));
      if (ja) item = await q(sb.from('inv_rodada_itens').select('*').eq('id', ja.id).single());
      else {
        const locs = await locacoesDe([prod!]);
        const { data: novo, error: e2 } = await sb.from('inv_rodada_itens').insert({
          rodada_id: rodadaId, conta: prod!.conta, codigo_produto: prod!.codigo_produto, codigo: prod!.codigo, descricao: prod!.descricao,
          familia: prod!.familia, saldo_abertura: prod!.estoque, cmc: prod!.cmc, ordem: 900000,
          incluido_na_contagem: true, locacao_cadastro: locs.get(`${prod!.conta}:${prod!.codigo_produto}`) || null,
        }).select('*').single();
        if (e2) { if (colunaFaltou(e2)) falhar(503, MSG_MIGRATION_ANUAL); erroBanco(e2); }
        item = novo;
        await evento({ rodadaId, tipo: 'item_incluido', descricao: `Incluiu ${prod!.codigo} (achado no depósito, fora da lista)`, autor: u });
      }
    }
  }
  if (item.origem === 'demo') falhar(400, 'Máquina em demonstração: marque na lista se está no cliente.');

  const s = await saldoAoVivo(item.conta, Number(item.codigo_produto), item.cod_local ? Number(item.cod_local) : null);
  const cmc = s.cmc || Number(item.cmc || 0);
  const locais: LocalAchado[] = Array.isArray(item.locais_achados) ? item.locais_achados : [];
  const total = Math.round((totalAchado(locais) + (qtd as number)) * 1e6) / 1e6;
  const bruto1 = body?.recontagem;
  const contagem1 = bruto1 == null || String(bruto1).trim() === '' ? null : numeroBR(bruto1);
  const alta = precisaRecontar({ contado: total, saldo: s.saldo, cmc, limiteQtd: escopo.limite_qtd, limiteValor: escopo.limite_valor });
  const resumoItem = { id: item.id, conta: item.conta, codigo: item.codigo, descricao: item.descricao, local: textoLocal(local) };
  if (escopo.cego && alta && contagem1 == null && body?.maisEmOutroLocal !== true) {
    return { recontar: true, item: resumoItem }; // nada gravado; o saldo não sai daqui
  }
  const agora = new Date().toISOString();
  const patch: any = {
    locais_achados: [...locais, { ...local, qtd, por: u.nome, em: agora }],
    qtd_contada: total, saldo_na_contagem: s.saldo, cod_local: s.codLocal, local_nome: s.localNome, cmc,
    contado_por: u.nome, contado_em: agora,
  };
  if (contagem1 != null) patch.qtd_contagem1 = Math.round((totalAchado(locais) + contagem1) * 1e6) / 1e6;
  const { data: novo, error } = await sb.from('inv_rodada_itens').update(patch).eq('id', item.id).select('*').single();
  if (error) { if (colunaFaltou(error)) falhar(503, MSG_MIGRATION_ANUAL); erroBanco(error); }
  // revela o saldo: fora do modo cego sempre; no cego, só depois da recontagem de uma diferença alta
  const revelar = !escopo.cego || (contagem1 != null && alta);
  return { item: novo, revelar, alta, maisEmOutroLocal: body?.maisEmOutroLocal === true };
}

/** Tira uma leitura errada (ex.: digitou 50 em vez de 5). */
export async function desfazerLocal(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('contar', r, u, isAdmin);
  const item = await q(sb.from('inv_rodada_itens').select('*').eq('id', body?.itemId).eq('rodada_id', rodadaId).maybeSingle());
  if (!item) falhar(404, 'Item não encontrado.');
  const locais: LocalAchado[] = Array.isArray(item.locais_achados) ? [...item.locais_achados] : [];
  const idx = Number(body?.indice);
  if (!(idx >= 0 && idx < locais.length)) falhar(400, 'Leitura não encontrada.');
  const [tirada] = locais.splice(idx, 1);
  if (!locais.length && item.incluido_na_contagem) {
    await q(sb.from('inv_rodada_itens').delete().eq('id', item.id));
    await evento({ rodadaId, tipo: 'item_removido', descricao: `Tirou ${item.codigo} (incluído por engano)`, autor: u });
    return { removido: true };
  }
  const patch: any = locais.length
    ? { locais_achados: locais, qtd_contada: totalAchado(locais) }
    : { locais_achados: [], qtd_contada: null, saldo_na_contagem: null, contado_por: null, contado_em: null, qtd_contagem1: null };
  const novo = await q(sb.from('inv_rodada_itens').update(patch).eq('id', item.id).select('*').single());
  await evento({ rodadaId, tipo: 'leitura_desfeita', descricao: `Desfez a leitura de ${item.codigo}: ${fmtQtd(tirada?.qtd)} em ${textoLocal(tirada) || 'local não informado'}`, autor: u });
  return { item: novo };
}
const fmtQtd = (n: unknown) => String(Number(n) || 0).replace('.', ',');

/**
 * Fim da contagem: o que a dupla não achou em lugar nenhum vira "contado 0" de uma vez,
 * com a explicação "Não encontrada na contagem" (o chefe vê e decide item a item).
 * O saldo de comparação é o da abertura (para reler, "Atualizar saldos" antes).
 */
export async function zerarNaoEncontradas(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('contar', r, u, isAdmin);
  if (body?.confirmar !== true) falhar(400, 'Confirme para marcar as não encontradas.');
  const faltam = (await lerItens(rodadaId)).filter((i) => i.qtd_contada == null && i.origem !== 'demo');
  if (!faltam.length) return { marcadas: 0 };
  const agora = new Date().toISOString();
  const grupos = new Map<string, string[]>();
  for (const i of faltam) {
    const chave = `${Number(i.saldo_abertura || 0)}|${String(i.observacao || '').trim() ? 1 : 0}`;
    grupos.set(chave, [...(grupos.get(chave) || []), i.id]);
  }
  for (const [chave, ids] of grupos) {
    const [saldo, temObs] = chave.split('|');
    for (const lote of lotes(ids, 300)) {
      await q(sb.from('inv_rodada_itens').update({
        qtd_contada: 0, saldo_na_contagem: Number(saldo), contado_por: u.nome, contado_em: agora,
        ...(temObs === '1' ? {} : { observacao: 'Não encontrada na contagem' }),
      }).in('id', lote));
    }
  }
  await evento({ rodadaId, tipo: 'nao_encontradas', descricao: `Marcou ${faltam.length} item(ns) não encontrado(s) como contado 0`, autor: u });
  return { marcadas: faltam.length };
}

/** Valores permitidos de Prateleira/Andar/Caixa (lista fixa da Omie) das empresas do inventário. */
const cacheOpcoes = new Map<string, { em: number; dados: any }>();
export async function opcoesLocacaoRodada(rodadaId: string) {
  const r = await lerRodada(rodadaId);
  const { contas } = await escopoDaRodada(r);
  const { opcoesLocacao } = await import('../localizacao');
  const porEmpresa: Record<string, any> = {};
  for (const c of contas) {
    const cache = cacheOpcoes.get(c);
    if (cache && Date.now() - cache.em < 30 * 60_000) { porEmpresa[c] = cache.dados; continue; }
    try { const d = await opcoesLocacao(c); porEmpresa[c] = d; cacheOpcoes.set(c, { em: Date.now(), dados: d }); }
    catch { porEmpresa[c] = { prat: [], andar: [], caixa: [] }; }
  }
  return { porEmpresa };
}

/**
 * Grava na Omie a locação onde a dupla achou cada peça (o local com mais peças).
 * Em partes de 12 por clique (cada peça são até 3 características na Omie, que tem freio).
 */
export async function aplicarLocacoes(rodadaId: string, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('locacao', r, u, isAdmin);
  const itens = await lerItens(rodadaId);
  const fila = itens.filter((i) => !i.locacao_aplicada_em && locacaoMudou(i.locacao_cadastro, localPrincipal(i.locais_achados)));
  const { definirLocalizacao } = await import('../localizacao');
  let feitos = 0; const erros: { item: string; erro: string }[] = [];
  for (const i of fila.slice(0, 12)) {
    const destino = localPrincipal(i.locais_achados)!;
    try {
      await definirLocalizacao({ empresa: i.conta, codigo_produto: i.codigo_produto }, { prateleira: destino.prat, andar: destino.andar, caixa: destino.caixa }, { userId: u.id, userName: u.nome });
      await sb.from('inv_rodada_itens').update({ locacao_aplicada_em: new Date().toISOString(), locacao_erro: null, locacao_cadastro: destino }).eq('id', i.id);
      feitos++;
    } catch (e: any) {
      const erro = String(e?.message || e).slice(0, 400);
      await sb.from('inv_rodada_itens').update({ locacao_erro: erro }).eq('id', i.id);
      erros.push({ item: i.codigo || String(i.codigo_produto), erro });
    }
  }
  if (feitos || erros.length) {
    await evento({ rodadaId, tipo: 'locacao_omie', descricao: `Gravou a locação de ${feitos} peça(s) na Omie${erros.length ? `; ${erros.length} com erro` : ''}`, detalhes: { erros }, autor: u });
  }
  return { feitos, erros, restantes: Math.max(0, fila.length - feitos - erros.length) };
}

export async function atualizarSaldos(rodadaId: string, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('atualizar_saldos', r, u, isAdmin);
  const itens = (await lerItens(rodadaId)).filter((i) => i.qtd_contada == null && i.origem !== 'demo').slice(0, 40);
  let ok = 0; const erros: string[] = [];
  for (const i of itens) {
    try {
      const s = await saldoAoVivo(i.conta, Number(i.codigo_produto), i.cod_local ? Number(i.cod_local) : null);
      await sb.from('inv_rodada_itens').update({ saldo_abertura: s.saldo, cmc: s.cmc || i.cmc, cod_local: s.codLocal, local_nome: s.localNome }).eq('id', i.id);
      ok++;
    } catch (e: any) { erros.push(`${i.codigo || i.codigo_produto}: ${e.message}`); }
  }
  return { atualizados: ok, erros, restantes: Math.max(0, (await lerItens(rodadaId)).filter((i) => i.qtd_contada == null && i.origem !== 'demo').length - ok) };
}

/** Foto da plaqueta obrigatória (opção do inventário) + quantas fotos cada item já tem. */
async function opcoesDeEnvio(r: any) {
  const prog = await q(sb.from('inv_programas').select('escopo').eq('id', r.programa_id).maybeSingle());
  if (prog?.escopo?.foto_plaqueta !== true) return { fotoObrigatoria: false };
  const anexos = await q(sb.from('inv_anexos').select('item_id, tipo').eq('rodada_id', r.id).not('item_id', 'is', null));
  const fotosPorItem: Record<string, number> = {};
  for (const a of anexos || []) if (String(a.tipo || '').startsWith('image/')) fotosPorItem[a.item_id] = (fotosPorItem[a.item_id] || 0) + 1;
  return { fotoObrigatoria: true, fotosPorItem };
}

export async function enviar(rodadaId: string, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('enviar', r, u, isAdmin);
  const itens = await lerItens(rodadaId);
  await exigirUnificada(r, itens);
  const opcoes = await opcoesDeEnvio(r);
  const v = validarEnvio(itens, opcoes);
  if (!v.ok) falhar(400, v.mensagem);
  await mudarEtapa(r, 'com_chefe', { enviada_em: new Date().toISOString() });
  const res = resumo(itens);
  await evento({ rodadaId, tipo: 'enviada', descricao: `Enviou para aprovação: ${res.divergentes} diferença(s) em ${res.total} itens`, autor: u });
  await notificar([r.aprovador1_id], u.id, `Inventário para aprovar: ${numeroRodada(r.numero)}`,
    `${u.nome} terminou a contagem · ${res.divergentes} diferença(s)`, LINK(rodadaId));
  return { ok: true };
}

async function mudarEtapa(r: any, etapa: Etapa, extra: any = {}) {
  const { data, error } = await sb.from('inv_rodadas').update({ etapa, ...extra }).eq('id', r.id).eq('etapa', r.etapa).select('id');
  if (error) erroBanco(error);
  if (!data?.length) falhar(409, 'O inventário mudou de etapa enquanto você trabalhava. Recarregue a página.');
}

export async function decidir(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('decidir', r, u, isAdmin);
  const decisao = String(body?.decisao || '') as Decisao;
  if (!['aprovado', 'recusado', 'recontar'].includes(decisao)) falhar(400, 'Decisão inválida.');
  const motivo = String(body?.motivo || '').trim().slice(0, 500);
  if (decisao !== 'aprovado' && motivo.length < 3) falhar(400, 'Escreva o motivo (para recusar ou pedir recontagem).');
  const ids: string[] = (Array.isArray(body?.itens) ? body.itens : []).map(String).slice(0, 2000);
  if (!ids.length) falhar(400, 'Nenhum item escolhido.');
  const col = r.etapa === 'com_chefe' ? 'chefe' : 'sistema';
  await q(sb.from('inv_rodada_itens').update({ [`decisao_${col}`]: decisao, [`motivo_${col}`]: motivo || null })
    .eq('rodada_id', rodadaId).in('id', ids));
  const rot = decisao === 'aprovado' ? 'aprovou' : decisao === 'recusado' ? 'recusou' : 'pediu recontagem de';
  await evento({ rodadaId, tipo: `item_${decisao}`, descricao: `${rot} ${ids.length} item(ns)${motivo ? ` — ${motivo}` : ''}`, detalhes: { itens: ids }, autor: u });
  return { ok: true };
}

export async function concluirEtapa(rodadaId: string, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('concluir_etapa', r, u, isAdmin);
  const itens = await lerItens(rodadaId);
  const dest = destinoAoConcluir(itens, r.etapa);
  if (!dest.ok) falhar(400, dest.mensagem || 'Não dá para concluir agora.');
  const agora = new Date().toISOString();
  const carimbo = r.etapa === 'com_chefe' ? { chefe_em: agora, chefe_por: u.nome } : { sistema_em: agora, sistema_por: u.nome };

  if (dest.proxima === 'contando') {
    const col = r.etapa === 'com_chefe' ? 'decisao_chefe' : 'decisao_sistema';
    const reabrir = itens.filter((i) => i[col] === 'recontar').map((i) => i.id);
    await q(sb.from('inv_rodada_itens').update({
      qtd_contada: null, saldo_na_contagem: null, contado_por: null, contado_em: null,
      decisao_chefe: null, decisao_sistema: null,
    }).in('id', reabrir));
    await mudarEtapa(r, 'contando', carimbo);
    await evento({ rodadaId, tipo: 'devolvida', descricao: `Devolveu ${reabrir.length} item(ns) para recontar`, autor: u });
    await notificar([r.responsavel_id], u.id, `Recontar itens: ${numeroRodada(r.numero)}`, `${u.nome} pediu recontagem de ${reabrir.length} item(ns)`, LINK(rodadaId));
    return { etapa: 'contando' as Etapa };
  }
  if (dest.proxima === 'com_sistema') {
    await mudarEtapa(r, 'com_sistema', carimbo);
    await evento({ rodadaId, tipo: 'aprovada_chefe', descricao: 'Chefe do setor concluiu a aprovação', autor: u });
    await notificar([r.aprovador2_id], u.id, `Inventário para aprovar: ${numeroRodada(r.numero)}`, `${u.nome} (chefe do setor) aprovou. Falta você conferir e corrigir na Omie.`, LINK(rodadaId));
    return { etapa: 'com_sistema' as Etapa };
  }
  if (dest.proxima === 'aplicada') {
    await mudarEtapa(r, 'aplicada', { ...carimbo, aplicada_em: agora, resultado: { aplicados: 0, nada: true } });
    await evento({ rodadaId, tipo: 'concluida', descricao: 'Concluído sem correção na Omie (nenhuma diferença aprovada)', autor: u });
    await notificar([r.responsavel_id, r.aprovador1_id], u.id, `Inventário concluído: ${numeroRodada(r.numero)}`, 'Nenhuma diferença precisou de correção na Omie.', LINK(rodadaId));
    return { etapa: 'aplicada' as Etapa };
  }
  await mudarEtapa(r, 'aplicando', carimbo);
  await evento({ rodadaId, tipo: 'aprovada_sistema', descricao: 'Responsável pelo sistema aprovou; corrigindo na Omie', autor: u });
  return { etapa: 'aplicando' as Etapa, aplicar: true };
}

/** Itens candidatos à Omie na prévia (aprovados pelo chefe e não recusados pelo sistema). */
function candidatosOmie(itens: any[]) {
  return itens.filter((i) => i.origem !== 'demo' && divergente(i) && i.decisao_chefe === 'aprovado'
    && i.decisao_sistema !== 'recusado' && i.decisao_sistema !== 'recontar' && !i.ajuste_codigo);
}

export async function previaOmie(rodadaId: string, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('previa_omie', r, u, isAdmin);
  const itens = candidatosOmie(await lerItens(rodadaId));
  if (itens.length > 60) falhar(400, `São ${itens.length} itens; a prévia ao vivo vai até 60. Aplique e confira pelo resultado.`);
  const linhas: any[] = [];
  for (const i of itens) {
    try {
      const s = await saldoAoVivo(i.conta, Number(i.codigo_produto), i.cod_local ? Number(i.cod_local) : null);
      linhas.push({
        itemId: i.id, conta: i.conta, codigo: i.codigo, descricao: i.descricao, local: s.localNome,
        saldoNaContagem: Number(i.saldo_na_contagem || 0), contado: Number(i.qtd_contada), saldoHoje: s.saldo,
        novaQtd: novaQtd(s.saldo, i), mudou: saldoMudou(i, s.saldo), cmc: s.cmc,
        erro: novaQtd(s.saldo, i) < 0 ? 'ficaria negativo' : null,
      });
    } catch (e: any) {
      linhas.push({ itemId: i.id, conta: i.conta, codigo: i.codigo, descricao: i.descricao, erro: e.message });
    }
  }
  return { linhas };
}

/** Aplica na Omie, em lotes de 10 (cada lote tudo-ou-nada). Só o aprovador 2. */
export async function aplicar(rodadaId: string, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('aplicar', r, u, isAdmin);
  // trava contra clique duplo / duas abas (lease de 10 min)
  const limite = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: travou, error: eTrava } = await sb.from('inv_rodadas').update({ aplicando_desde: new Date().toISOString() })
    .eq('id', rodadaId).or(`aplicando_desde.is.null,aplicando_desde.lt."${limite}"`).select('id');
  if (eTrava) erroBanco(eTrava);
  if (!travou?.length) falhar(409, 'A correção na Omie já está rodando para este inventário. Aguarde.');

  const programa = await q(sb.from('inv_programas').select('nome').eq('id', r.programa_id).maybeSingle());
  const motivo = motivoOmie(r.numero, programa?.nome || '', r.chefe_por || 'chefe', r.sistema_por || u.nome);
  const todos = await lerItens(rodadaId);
  const fila = aplicaveis(todos) as any[];
  let aplicados = 0; const falhas: { item: string; erro: string }[] = [];
  try {
    for (const lote of lotes(fila, 10)) {
      const corpo: ItemAjusteBody[] = [];
      const doLote: any[] = [];
      for (const i of lote) {
        try {
          const s = await saldoAoVivo(i.conta, Number(i.codigo_produto), i.cod_local ? Number(i.cod_local) : null);
          const nova = novaQtd(s.saldo, i);
          if (nova < 0) throw new Error(`ficaria negativo (saldo hoje ${s.saldo}, diferença ${Number(i.qtd_contada) - Number(i.saldo_na_contagem || 0)})`);
          corpo.push({ conta: i.conta, codigoProduto: i.codigo_produto, codLocal: s.codLocal, codigo: i.codigo, descricao: i.descricao, novaQtd: nova });
          doLote.push(i);
        } catch (e: any) {
          falhas.push({ item: i.codigo || String(i.codigo_produto), erro: e.message });
          await sb.from('inv_rodada_itens').update({ ajuste_erro: e.message }).eq('id', i.id);
        }
      }
      if (!corpo.length) continue;
      let res: any;
      try { res = await ajustarEstoque({ itens: corpo, motivo, gravar: true }, { id: u.id, nome: u.nome }); }
      catch (e: any) { res = { ok: false, erro: e.message }; }
      if (res?.ok && res.gravado) {
        const agora = new Date().toISOString();
        for (const i of doLote) {
          const aj = (res.ajustes || []).find((a: any) => a.conta === i.conta && Number(a.codigoProduto) === Number(i.codigo_produto));
          await sb.from('inv_rodada_itens').update({ ajuste_codigo: String(aj?.codigoAjuste ?? 'ok'), ajuste_erro: null, aplicado_em: agora }).eq('id', i.id);
          aplicados++;
        }
      } else {
        const erro = res?.erro || res?.problemas?.map((p: any) => p.erro).join('; ') || 'a Omie recusou o lote';
        for (const i of doLote) {
          await sb.from('inv_rodada_itens').update({ ajuste_erro: erro }).eq('id', i.id);
          falhas.push({ item: i.codigo || String(i.codigo_produto), erro });
        }
      }
    }
  } finally {
    const etapa: Etapa = falhas.length ? 'aplicada_parcial' : 'aplicada';
    await sb.from('inv_rodadas').update({
      etapa, aplicando_desde: null, aplicada_em: new Date().toISOString(),
      resultado: { aplicados, falhas, em: new Date().toISOString(), por: u.nome },
    }).eq('id', rodadaId);
  }
  await evento({
    rodadaId, tipo: falhas.length ? 'omie_parcial' : 'omie_ok',
    descricao: falhas.length ? `Corrigiu ${aplicados} item(ns) na Omie; ${falhas.length} com falha` : `Corrigiu ${aplicados} item(ns) na Omie`,
    detalhes: { falhas }, autor: u,
  });
  await registrarAuditLog({ userId: u.id, userName: u.nome, sistema: 'inventario', acao: 'inventario_aplicado', entidade: 'inv_rodadas', entidadeId: rodadaId, entidadeLabel: numeroRodada(r.numero), detalhes: { aplicados, falhas, motivo } });
  await notificar([r.responsavel_id, r.aprovador1_id], u.id, `Inventário ${falhas.length ? 'com falha em parte' : 'corrigido na Omie'}: ${numeroRodada(r.numero)}`,
    `${aplicados} item(ns) corrigido(s)${falhas.length ? ` · ${falhas.length} com falha` : ''}`, LINK(rodadaId));
  return { aplicados, falhas };
}

export async function cancelar(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('cancelar', r, u, isAdmin);
  const motivo = String(body?.motivo || '').trim();
  if (motivo.length < 3) falhar(400, 'Escreva o motivo do cancelamento.');
  await mudarEtapa(r, 'cancelada', { cancelada_motivo: motivo.slice(0, 500) });
  await evento({ rodadaId, tipo: 'cancelada', descricao: `Cancelou — ${motivo}`, autor: u });
  await notificar([r.responsavel_id, r.aprovador1_id, r.aprovador2_id], u.id, `Inventário cancelado: ${numeroRodada(r.numero)}`, motivo, LINK(rodadaId));
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Anexos (bucket privado, URL assinada)
// ---------------------------------------------------------------------------
const TIPOS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic',
  'application/pdf': 'pdf', 'text/xml': 'xml', 'application/xml': 'xml',
};

export async function urlsAssinadas(paths: string[]): Promise<Record<string, string>> {
  const unicos = [...new Set(paths.filter(Boolean))];
  if (!unicos.length) return {};
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(unicos, 3600);
  if (error) { console.error('[inventario-programado] urls:', error.message); return {}; }
  const out: Record<string, string> = {};
  for (const d of data || []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

export async function urlDeUpload(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('anexar', r, u, isAdmin);
  const tipo = String(body?.tipo || '');
  const ext = TIPOS[tipo];
  if (!ext) falhar(400, 'Tipo de arquivo não aceito (foto, PDF ou XML).');
  if (Number(body?.tamanho || 0) > 15 * 1024 * 1024) falhar(400, 'Arquivo grande demais (até 15 MB).');
  const path = `${rodadaId}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) falhar(500, `Não deu para preparar o envio: ${error?.message || ''}`);
  return { path, token: data.token, signedUrl: data.signedUrl };
}

export async function salvarAnexo(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('anexar', r, u, isAdmin);
  const path = String(body?.path || '');
  if (!path.startsWith(`${rodadaId}/`)) falhar(400, 'Arquivo inválido.');
  let itemId: string | null = body?.itemId ? String(body.itemId) : null;
  if (itemId) {
    const it = await q(sb.from('inv_rodada_itens').select('id').eq('id', itemId).eq('rodada_id', rodadaId).maybeSingle());
    if (!it) itemId = null;
  }
  const a = await q(sb.from('inv_anexos').insert({
    rodada_id: rodadaId, item_id: itemId, path, nome: String(body?.nome || 'arquivo').slice(0, 200),
    tipo: String(body?.tipo || '').slice(0, 80), tamanho: Number(body?.tamanho || 0) || null, enviado_por: u.nome, enviado_por_id: u.id,
  }).select('*').single());
  await evento({ rodadaId, tipo: 'anexo', descricao: `Anexou "${a.nome}"${itemId ? ' num item' : ''}`, autor: u });
  return { anexo: a };
}

export async function removerAnexo(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('anexar', r, u, isAdmin);
  const a = await q(sb.from('inv_anexos').select('*').eq('id', body?.anexoId).eq('rodada_id', rodadaId).maybeSingle());
  if (!a) falhar(404, 'Anexo não encontrado.');
  if (a.enviado_por_id !== u.id && !isAdmin) falhar(403, 'Só quem anexou pode remover.');
  await sb.storage.from(BUCKET).remove([a.path]);
  await q(sb.from('inv_anexos').delete().eq('id', a.id));
  await evento({ rodadaId, tipo: 'anexo_removido', descricao: `Removeu o anexo "${a.nome}"`, autor: u });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Robô diário (agendador: 'inventario-programado')
// ---------------------------------------------------------------------------
export async function rodarAgendado(): Promise<{ resumo: string }> {
  const hoje = hojeBR();
  const progs = await q(sb.from('inv_programas').select('id, nome').eq('ativo', true).not('proxima_em', 'is', null).lte('proxima_em', hoje));
  let abertas = 0; const puladas: string[] = [];
  for (const p of progs || []) {
    try { await abrirRodada(p.id, null); abertas++; }
    catch (e: any) { puladas.push(`${p.nome}: ${e.message}`); }
  }
  // lembretes: uma vez por dia por rodada
  const rods = await q(sb.from('inv_rodadas').select('*, inv_programas(nome)').in('etapa', ['contando', 'com_chefe', 'com_sistema', 'aplicada_parcial']));
  let lembretes = 0;
  const desde = (iso: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : 0);
  for (const r of rods || []) {
    if (r.lembrete_em && desde(r.lembrete_em) < 1) continue;
    const nome = r.inv_programas?.nome || '';
    let alvo: string[] = []; let msg = '';
    if (r.etapa === 'contando' && r.prazo && r.prazo < hoje) {
      const atraso = desde(`${r.prazo}T12:00:00-03:00`);
      alvo = atraso >= 3 ? [r.responsavel_id, r.aprovador1_id] : [r.responsavel_id];
      msg = `Contagem atrasada (prazo ${r.prazo.split('-').reverse().join('/')})`;
    } else if (r.etapa !== 'contando') {
      const parada = desde(r.etapa === 'com_chefe' ? r.enviada_em : r.etapa === 'com_sistema' ? r.chefe_em : r.aplicada_em);
      if (parada >= 3) { const v = idDaVez(r); if (v) alvo = [v]; msg = `Aguardando você há ${parada} dias`; }
    }
    if (!alvo.length) continue;
    await notificar(alvo, null, `Inventário ${numeroRodada(r.numero)}: ${nome}`, msg, LINK(r.id));
    await sb.from('inv_rodadas').update({ lembrete_em: new Date().toISOString() }).eq('id', r.id);
    lembretes++;
  }
  return { resumo: `${abertas} rodada(s) aberta(s), ${lembretes} lembrete(s)${puladas.length ? ` · ${puladas.length} pulada(s): ${puladas.join(' | ').slice(0, 300)}` : ''}` };
}


// ---------------------------------------------------------------------------
// Contagem em PARTES (inventário anual): cada notebook tem a sua lista.
// As leituras ficam em inv_leituras (só INSERT, um notebook nunca mexe na linha do outro)
// e viram a contagem da peça quando o responsável UNIFICA as partes.
// ---------------------------------------------------------------------------
function tabelaPartesFaltou(e: any): boolean {
  return e?.code === '42P01' || e?.code === 'PGRST205' || e?.code === '42703' || e?.code === 'PGRST204'
    || /inv_partes|inv_leituras|unificada_/.test(String(e?.message || ''));
}
async function lerPartes(rodadaId: string): Promise<any[] | null> {
  const { data, error } = await sb.from('inv_partes').select('*').eq('rodada_id', rodadaId).order('criado_em');
  if (error) { if (tabelaPartesFaltou(error)) return null; erroBanco(error); }
  return data || [];
}
async function lerLeituras(rodadaId: string, parteId?: string): Promise<any[]> {
  const { data, error } = await paginar<any>((de, ate) => {
    let qy = sb.from('inv_leituras').select('*').eq('rodada_id', rodadaId);
    if (parteId) qy = qy.eq('parte_id', parteId);
    return qy.order('id').range(de, ate);
  });
  if (error) { if (tabelaPartesFaltou(error)) falhar(503, MSG_MIGRATION_PARTES); erroBanco(error); }
  return data;
}
const ehResponsavel = (r: any, u: Usuario) => r.responsavel_id === u.id;
/** Digitar numa parte: o responsável da rodada ou a pessoa daquela parte, na contagem, antes de unificar. */
function podeDigitarParte(r: any, parte: any, userId: string): boolean {
  return r.etapa === 'contando' && !r.unificada_em && parte.status === 'contando'
    && (r.responsavel_id === userId || (!!parte.pessoa_id && parte.pessoa_id === userId));
}
function exigirResponsavelContando(r: any, u: Usuario) {
  if (r.etapa !== 'contando' || !ehResponsavel(r, u)) falhar(403, 'Só quem responde pela contagem organiza as partes, na etapa de contagem.');
}

async function resumoPartes(r: any, userId: string, itens: any[]) {
  const partes = await lerPartes(r.id);
  if (partes == null) return { migracaoFaltando: true, partes: [], lidos: {}, dobradas: [], unificada: false, organizar: false };
  const leituras = partes.length ? await lerLeituras(r.id) : [];
  const nome = new Map(partes.map((p: any) => [p.id, p.nome]));
  const porParte = new Map<string, { leituras: number; pecas: Set<string> }>();
  for (const l of leituras) {
    if (l.desfeita_em) continue;
    const x = porParte.get(l.parte_id) || { leituras: 0, pecas: new Set<string>() };
    x.leituras++; x.pecas.add(l.item_id); porParte.set(l.parte_id, x);
  }
  // antes de unificar: quanto cada peça já tem lido (soma das partes), para acompanhar
  const lidos: Record<string, { qtd: number; partes: string[] }> = {};
  if (!r.unificada_em) {
    for (const [id, u] of unificarLeituras(leituras as LeituraRegra[], (pid) => nome.get(pid) || '?')) lidos[id] = { qtd: u.qtd, partes: u.partes };
  }
  const porId = new Map(itens.map((i) => [i.id, i]));
  const dobradas = contagemDobrada(leituras as LeituraRegra[]).map((d) => ({
    ...d, partes: d.partes.map((p) => nome.get(p) || '?'),
    codigo: porId.get(d.item_id)?.codigo || null, descricao: porId.get(d.item_id)?.descricao || null, conta: porId.get(d.item_id)?.conta || null,
  }));
  return {
    unificada: !!r.unificada_em, unificada_em: r.unificada_em || null, unificada_por: r.unificada_por || null,
    organizar: r.etapa === 'contando' && r.responsavel_id === userId,
    partes: partes.map((p: any) => ({
      ...p, leituras: porParte.get(p.id)?.leituras || 0, pecas: porParte.get(p.id)?.pecas.size || 0,
      possoDigitar: podeDigitarParte(r, p, userId),
    })),
    lidos, dobradas,
  };
}

export async function criarParte(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  exigirResponsavelContando(r, u);
  if (r.unificada_em) falhar(409, 'As partes já foram unificadas. Desfaça a unificação para mudar as partes.');
  const nome = String(body?.nome || '').trim().slice(0, 60);
  if (!nome) falhar(400, 'Dê um nome para a parte (ex.: Notebook 1).');
  const conta = body?.conta ? normConta(body.conta) : null;
  const { data, error } = await sb.from('inv_partes').insert({
    rodada_id: rodadaId, nome, conta, area: String(body?.area || '').trim().slice(0, 200) || null,
    pessoa_id: body?.pessoaId || null, criado_por: u.nome,
  }).select('*').single();
  if (error) { if (tabelaPartesFaltou(error)) falhar(503, MSG_MIGRATION_PARTES); erroBanco(error); }
  await evento({ rodadaId, tipo: 'parte_criada', descricao: `Criou a parte "${nome}"${conta ? ` (${conta})` : ''}${data.area ? ` · ${data.area}` : ''}`, autor: u });
  if (data.pessoa_id && data.pessoa_id !== u.id) {
    await notificar([data.pessoa_id], u.id, `Inventário: você digita a parte "${nome}"`, `${numeroRodada(r.numero)}${data.area ? ` · ${data.area}` : ''}`, LINK(rodadaId));
  }
  return { parte: data };
}

export async function editarParte(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  exigirResponsavelContando(r, u);
  const parte = await q(sb.from('inv_partes').select('*').eq('id', body?.parteId).eq('rodada_id', rodadaId).maybeSingle());
  if (!parte) falhar(404, 'Parte não encontrada.');
  const patch: any = {};
  if ('nome' in body) { const n = String(body.nome || '').trim().slice(0, 60); if (!n) falhar(400, 'Nome vazio.'); patch.nome = n; }
  if ('area' in body) patch.area = String(body.area || '').trim().slice(0, 200) || null;
  if ('pessoaId' in body) patch.pessoa_id = body.pessoaId || null;
  if ('conta' in body) patch.conta = body.conta ? normConta(body.conta) : null;
  if (body?.status === 'finalizada' || body?.status === 'contando') {
    if (r.unificada_em) falhar(409, 'As partes já foram unificadas.');
    patch.status = body.status;
    patch.finalizada_em = body.status === 'finalizada' ? new Date().toISOString() : null;
    patch.finalizada_por = body.status === 'finalizada' ? u.nome : null;
  }
  if (!Object.keys(patch).length) return { parte };
  const novo = await q(sb.from('inv_partes').update(patch).eq('id', parte.id).select('*').single());
  if (patch.status) await evento({ rodadaId, tipo: patch.status === 'finalizada' ? 'parte_finalizada' : 'parte_reaberta', descricao: `${patch.status === 'finalizada' ? 'Finalizou' : 'Reabriu'} a parte "${novo.nome}"`, autor: u });
  if (patch.pessoa_id && patch.pessoa_id !== parte.pessoa_id && patch.pessoa_id !== u.id) {
    await notificar([patch.pessoa_id], u.id, `Inventário: você digita a parte "${novo.nome}"`, numeroRodada(r.numero), LINK(rodadaId));
  }
  return { parte: novo };
}

/** Quem digita uma parte também pode finalizá-la (o responsável faz tudo). */
export async function finalizarParte(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  const parte = await q(sb.from('inv_partes').select('*').eq('id', body?.parteId).eq('rodada_id', rodadaId).maybeSingle());
  if (!parte) falhar(404, 'Parte não encontrada.');
  if (!podeDigitarParte(r, parte, u.id)) falhar(403, 'Esta parte não é sua, já foi finalizada ou as partes já foram unificadas.');
  const novo = await q(sb.from('inv_partes').update({ status: 'finalizada', finalizada_em: new Date().toISOString(), finalizada_por: u.nome }).eq('id', parte.id).select('*').single());
  await evento({ rodadaId, tipo: 'parte_finalizada', descricao: `Finalizou a parte "${parte.nome}"`, autor: u });
  if (r.responsavel_id !== u.id) await notificar([r.responsavel_id], u.id, `Parte finalizada: ${parte.nome}`, `${u.nome} terminou a parte "${parte.nome}" do ${numeroRodada(r.numero)}`, LINK(rodadaId));
  return { parte: novo };
}

export async function removerParte(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  exigirResponsavelContando(r, u);
  const parte = await q(sb.from('inv_partes').select('*').eq('id', body?.parteId).eq('rodada_id', rodadaId).maybeSingle());
  if (!parte) falhar(404, 'Parte não encontrada.');
  const { count } = await sb.from('inv_leituras').select('id', { count: 'exact', head: true }).eq('parte_id', parte.id).is('desfeita_em', null);
  if (count) falhar(409, `A parte "${parte.nome}" já tem ${count} leitura(s). Finalize em vez de apagar.`);
  await q(sb.from('inv_partes').delete().eq('id', parte.id));
  await evento({ rodadaId, tipo: 'parte_removida', descricao: `Apagou a parte "${parte.nome}" (sem leituras)`, autor: u });
  return { ok: true };
}

/** A lista de UM notebook: as leituras da parte, a mais nova primeiro, com a peça. */
export async function leiturasDaParte(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  const parte = await q(sb.from('inv_partes').select('*').eq('id', body?.parteId).eq('rodada_id', rodadaId).maybeSingle());
  if (!parte) falhar(404, 'Parte não encontrada.');
  const pode = isAdmin || ehResponsavel(r, u) || parte.pessoa_id === u.id || [r.aprovador1_id, r.aprovador2_id].includes(u.id);
  if (!pode) falhar(403, 'Sem acesso a esta parte.');
  const leituras = await lerLeituras(rodadaId, parte.id);
  const ids = [...new Set(leituras.map((l) => l.item_id))];
  const itens = new Map<string, any>();
  for (const lote of lotes(ids, 300)) {
    const { data } = await sb.from('inv_rodada_itens').select('id, conta, codigo, descricao, incluido_na_contagem').in('id', lote);
    for (const i of data || []) itens.set(i.id, i);
  }
  const { escopo } = await escopoDaRodada(r);
  const lista = leituras.slice().reverse().map((l) => ({
    id: l.id, item_id: l.item_id, prat: l.prat, andar: l.andar, caixa: l.caixa, qtd: Number(l.qtd), por: l.por, em: l.em,
    desfeita_em: l.desfeita_em, saldo: escopo.cego ? null : l.saldo_omie,
    conta: itens.get(l.item_id)?.conta || null, codigo: itens.get(l.item_id)?.codigo || null,
    descricao: itens.get(l.item_id)?.descricao || null, fora: !!itens.get(l.item_id)?.incluido_na_contagem,
  }));
  return { parte, leituras: lista, possoDigitar: podeDigitarParte(r, parte, u.id) };
}

/** Acha a peça da rodada pelo código (ou inclui do cadastro, quando foi achada fora da lista). */
async function acharOuIncluir(rodadaId: string, codigo: string, contas: Conta[], u: Usuario): Promise<{ item?: any; escolher?: any[] }> {
  const { data: leves, error } = await paginar<any>((de, ate) => sb.from('inv_rodada_itens')
    .select('id, codigo, conta, descricao, origem').eq('rodada_id', rodadaId).order('id').range(de, ate));
  if (error) erroBanco(error);
  const achados = acharPorCodigo(leves, codigo).filter((i: any) => i.origem !== 'demo' && contas.includes(i.conta));
  if (achados.length > 1) return { escolher: achados.map((i: any) => ({ id: i.id, conta: i.conta, codigo: i.codigo, descricao: i.descricao })) };
  if (achados.length === 1) return { item: achados[0] };
  const prod = await acharNoCadastro(contas, codigo);
  if (!prod) falhar(404, `O código ${codigo} não está na lista nem no cadastro da Omie${contas.length === 1 ? ` (${contas[0]})` : ''}. Confira o código na etiqueta.`);
  const ja = (leves as any[]).find((i) => i.conta === prod!.conta && chaveCodigo(i.codigo) === chaveCodigo(prod!.codigo));
  if (ja) return { item: ja };
  const locs = await locacoesDe([prod!]);
  const { data: novo, error: e2 } = await sb.from('inv_rodada_itens').insert({
    rodada_id: rodadaId, conta: prod!.conta, codigo_produto: prod!.codigo_produto, codigo: prod!.codigo, descricao: prod!.descricao,
    familia: prod!.familia, saldo_abertura: prod!.estoque, cmc: prod!.cmc, ordem: 900000,
    incluido_na_contagem: true, locacao_cadastro: locs.get(`${prod!.conta}:${prod!.codigo_produto}`) || null,
  }).select('id, codigo, conta, descricao, origem').single();
  if (e2) {
    // outro notebook incluiu a mesma peça no mesmo instante
    if (e2.code === '23505') {
      const outra = await q(sb.from('inv_rodada_itens').select('id, codigo, conta, descricao, origem').eq('rodada_id', rodadaId)
        .eq('conta', prod!.conta).eq('codigo_produto', prod!.codigo_produto).maybeSingle());
      if (outra) return { item: outra };
    }
    if (colunaFaltou(e2)) falhar(503, MSG_MIGRATION_ANUAL);
    erroBanco(e2);
  }
  await evento({ rodadaId, tipo: 'item_incluido', descricao: `Incluiu ${prod!.codigo} (achado no depósito, fora da lista)`, autor: u });
  return { item: novo };
}

/** Uma leitura numa parte: grava SÓ na lista da parte (a recontagem às cegas vem depois de unificar). */
async function lerNaParte(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  const parte = await q(sb.from('inv_partes').select('*').eq('id', body.parteId).eq('rodada_id', rodadaId).maybeSingle());
  if (!parte) falhar(404, 'Parte não encontrada.');
  if (!podeDigitarParte(r, parte, u.id)) {
    falhar(403, r.unificada_em ? 'As partes já foram unificadas: não entram mais leituras.' : parte.status !== 'contando' ? `A parte "${parte.nome}" já foi finalizada.` : 'Você não digita esta parte.');
  }
  const { escopo, contas } = await escopoDaRodada(r);
  const qtd = numeroBR(body?.qtd);
  if (qtd == null || qtd < 0) falhar(400, 'Quantidade inválida.');
  const local = lerLocal(body?.local);
  const contasParte: Conta[] = parte.conta ? [parte.conta as Conta] : body?.conta ? ([normConta(body.conta)].filter(Boolean) as Conta[]) : contas;
  const campos = 'id, codigo, conta, descricao, origem, codigo_produto, cod_local, cmc, incluido_na_contagem';
  let item: any;
  if (body?.itemId) {
    item = await q(sb.from('inv_rodada_itens').select(campos).eq('id', body.itemId).eq('rodada_id', rodadaId).maybeSingle());
    if (!item) falhar(404, 'Item não encontrado.');
  } else {
    const codigo = String(body?.codigo || '').trim();
    if (!codigo) falhar(400, 'Digite o código da peça.');
    const a = await acharOuIncluir(rodadaId, codigo, contasParte, u);
    if (a.escolher) return { escolher: a.escolher };
    item = await q(sb.from('inv_rodada_itens').select(campos).eq('id', a.item.id).single());
  }
  if (item.origem === 'demo') falhar(400, 'Máquina em demonstração: marque na lista se está no cliente.');
  // saldo AO VIVO na hora da leitura (Omie fora = sem saldo; a unificação usa o da abertura)
  let saldo: number | null = null; let cmc: number | null = null;
  try {
    const s = await saldoAoVivo(item.conta, Number(item.codigo_produto), item.cod_local ? Number(item.cod_local) : null);
    saldo = s.saldo; cmc = s.cmc || null;
  } catch { /* Omie fora: segue sem saldo */ }
  const { data: lida, error } = await sb.from('inv_leituras').insert({
    rodada_id: rodadaId, parte_id: parte.id, item_id: item.id, prat: local.prat || null, andar: local.andar || null, caixa: local.caixa || null,
    qtd, saldo_omie: saldo, cmc, por: u.nome, por_id: u.id,
  }).select('*').single();
  if (error) { if (tabelaPartesFaltou(error)) falhar(503, MSG_MIGRATION_PARTES); erroBanco(error); }
  return {
    leitura: {
      id: lida.id, item_id: item.id, prat: lida.prat, andar: lida.andar, caixa: lida.caixa, qtd: Number(lida.qtd), por: lida.por, em: lida.em,
      desfeita_em: null, saldo: escopo.cego ? null : saldo, conta: item.conta, codigo: item.codigo, descricao: item.descricao, fora: !!item.incluido_na_contagem,
    },
  };
}

/** Tira uma leitura da parte (fica no histórico com quem tirou). */
export async function desfazerLeitura(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  const l = await q(sb.from('inv_leituras').select('*').eq('id', Number(body?.leituraId)).eq('rodada_id', rodadaId).maybeSingle());
  if (!l) falhar(404, 'Leitura não encontrada.');
  const parte = await q(sb.from('inv_partes').select('*').eq('id', l.parte_id).single());
  if (!podeDigitarParte(r, parte, u.id)) falhar(403, 'Não dá para mexer nesta parte agora.');
  if (l.desfeita_em) return { ok: true };
  await q(sb.from('inv_leituras').update({ desfeita_em: new Date().toISOString(), desfeita_por: u.nome }).eq('id', l.id));
  return { ok: true };
}

/** O que a unificação vai fazer (nada é gravado). */
export async function previaUnificar(rodadaId: string, u: Usuario) {
  const r = await lerRodada(rodadaId);
  exigirResponsavelContando(r, u);
  const partes = (await lerPartes(rodadaId)) ?? falhar(503, MSG_MIGRATION_PARTES);
  const leituras = await lerLeituras(rodadaId);
  const itens = (await lerItens(rodadaId)).filter((i) => i.origem !== 'demo');
  const uni = unificarLeituras(leituras as LeituraRegra[]);
  const nome = new Map(partes.map((p: any) => [p.id, p.nome]));
  const porId = new Map(itens.map((i) => [i.id, i]));
  const dobradas = contagemDobrada(leituras as LeituraRegra[]).map((d) => ({
    ...d, partes: d.partes.map((p) => nome.get(p) || '?'), codigo: porId.get(d.item_id)?.codigo || null, conta: porId.get(d.item_id)?.conta || null, descricao: porId.get(d.item_id)?.descricao || null,
  }));
  const emMaisDeUma = [...uni.values()].filter((x) => x.partes.length > 1).length;
  return {
    partes: partes.map((p: any) => ({ id: p.id, nome: p.nome, status: p.status })),
    abertas: partes.filter((p: any) => p.status !== 'finalizada').map((p: any) => p.nome),
    itens: itens.length, lidas: itens.filter((i) => uni.has(i.id)).length,
    naoAchadas: itens.filter((i) => !uni.has(i.id) && !i.incluido_na_contagem).length,
    foraDaLista: itens.filter((i) => i.incluido_na_contagem && uni.has(i.id)).length,
    emMaisDeUma, dobradas,
  };
}

/**
 * Unifica as listas: cada peça recebe a soma das partes (com os locais e quem achou).
 * O que nenhuma parte achou fica sem contagem ou vira 0 ("Não encontrada na contagem").
 * Unificar de novo (depois de desfazer) refaz tudo a partir das leituras.
 */
export async function unificar(rodadaId: string, body: any, u: Usuario) {
  const r = await lerRodada(rodadaId);
  exigirResponsavelContando(r, u);
  if (r.unificada_em) falhar(409, 'As partes já estão unificadas.');
  const partes = (await lerPartes(rodadaId)) ?? falhar(503, MSG_MIGRATION_PARTES);
  if (!partes.length) falhar(400, 'Não há partes para unificar.');
  const abertas = partes.filter((p: any) => p.status !== 'finalizada');
  if (abertas.length && body?.forcar !== true) falhar(409, `Ainda contando: ${abertas.map((p: any) => p.nome).join(', ')}. Finalize as partes (ou confirme unificar assim mesmo).`);
  const nome = new Map(partes.map((p: any) => [p.id, p.nome]));
  const leituras = await lerLeituras(rodadaId);
  const uni = unificarLeituras(leituras as LeituraRegra[], (pid) => nome.get(pid) || '?');
  const itens = await lerItens(rodadaId);
  const agora = new Date().toISOString();
  const zerar = body?.zerarNaoAchadas === true;
  const linhas: any[] = []; const apagar: string[] = [];
  let lidas = 0, zeradas = 0, semContagem = 0;
  for (const i of itens) {
    if (i.origem === 'demo') continue;
    const x = uni.get(i.id);
    const base = { id: i.id, rodada_id: i.rodada_id, conta: i.conta, codigo_produto: i.codigo_produto, qtd_contagem1: null };
    if (x) {
      lidas++;
      linhas.push({ ...base, qtd_contada: x.qtd, locais_achados: x.locais, saldo_na_contagem: x.saldo ?? i.saldo_abertura ?? 0,
        cmc: x.cmc ?? i.cmc, contado_por: x.partes.join(', ').slice(0, 200), contado_em: x.ultimaEm || agora, observacao: i.observacao ?? null });
    } else if (i.incluido_na_contagem) {
      apagar.push(i.id); // entrou por uma leitura que depois foi desfeita
    } else if (zerar) {
      zeradas++;
      linhas.push({ ...base, qtd_contada: 0, locais_achados: [], saldo_na_contagem: i.saldo_abertura ?? 0, cmc: i.cmc,
        contado_por: 'Nenhuma parte achou', contado_em: agora, observacao: String(i.observacao || '').trim() ? i.observacao : 'Não encontrada na contagem' });
    } else {
      semContagem++;
      linhas.push({ ...base, qtd_contada: null, locais_achados: [], saldo_na_contagem: null, cmc: i.cmc, contado_por: null, contado_em: null, observacao: i.observacao ?? null });
    }
  }
  for (const lote of lotes(linhas, 500)) {
    const { error } = await sb.from('inv_rodada_itens').upsert(lote, { onConflict: 'id' });
    if (error) { if (colunaFaltou(error)) falhar(503, MSG_MIGRATION_ANUAL); erroBanco(error); }
  }
  for (const lote of lotes(apagar, 300)) await sb.from('inv_rodada_itens').delete().in('id', lote);
  const { data: marcou, error: eU } = await sb.from('inv_rodadas').update({ unificada_em: agora, unificada_por: u.nome }).eq('id', r.id).is('unificada_em', null).select('id');
  if (eU) { if (tabelaPartesFaltou(eU)) falhar(503, MSG_MIGRATION_PARTES); erroBanco(eU); }
  if (!marcou?.length) falhar(409, 'Outra pessoa unificou ao mesmo tempo. Recarregue a página.');
  const dobradas = contagemDobrada(leituras as LeituraRegra[]).length;
  await evento({ rodadaId, tipo: 'partes_unificadas', descricao: `Unificou ${partes.length} parte(s): ${lidas} peça(s) contada(s)${zeradas ? `, ${zeradas} não achada(s) = 0` : ''}${semContagem ? `, ${semContagem} sem contagem` : ''}${dobradas ? ` · ${dobradas} possível(is) contagem(ns) dobrada(s)` : ''}`, autor: u });
  const { escopo } = await escopoDaRodada(r);
  const recontar = linhas.filter((l) => pedeRecontagem({ ...l, origem: null }, { cego: escopo.cego, unificada: true, limiteQtd: escopo.limite_qtd, limiteValor: escopo.limite_valor })).length;
  if (r.aprovador1_id !== u.id) await notificar([r.aprovador1_id], u.id, `Contagem unificada: ${numeroRodada(r.numero)}`, `${lidas} peça(s) contada(s); o relatório NOVA × CASTRO já pode ser visto.`, LINK(rodadaId));
  return { lidas, zeradas, semContagem, removidas: apagar.length, recontar, dobradas };
}

export async function desfazerUnificacao(rodadaId: string, u: Usuario) {
  const r = await lerRodada(rodadaId);
  exigirResponsavelContando(r, u);
  if (!r.unificada_em) return { ok: true };
  await q(sb.from('inv_rodadas').update({ unificada_em: null, unificada_por: null }).eq('id', r.id));
  await evento({ rodadaId, tipo: 'unificacao_desfeita', descricao: 'Desfez a unificação: as partes voltam a receber leituras (unificar de novo refaz a contagem)', autor: u });
  return { ok: true };
}

/** Às cegas, depois de unificar: a 2ª contagem de uma peça com diferença alta (revela o saldo). */
export async function recontarItem(rodadaId: string, body: any, u: Usuario, isAdmin: boolean) {
  const r = await lerRodada(rodadaId);
  exigir('contar', r, u, isAdmin);
  if (!r.unificada_em) falhar(409, 'A recontagem vem depois de unificar as partes.');
  const { escopo } = await escopoDaRodada(r);
  const item = await q(sb.from('inv_rodada_itens').select('*').eq('id', body?.itemId).eq('rodada_id', rodadaId).maybeSingle());
  if (!item) falhar(404, 'Item não encontrado.');
  if (!pedeRecontagem(item, { cego: escopo.cego, unificada: true, limiteQtd: escopo.limite_qtd, limiteValor: escopo.limite_valor })) falhar(409, 'Esta peça não precisa de recontagem.');
  const qtd = numeroBR(body?.qtd);
  if (qtd == null || qtd < 0) falhar(400, 'Quantidade inválida.');
  const novo = await q(sb.from('inv_rodada_itens').update({
    qtd_contagem1: item.qtd_contada, qtd_contada: qtd, contado_por: `${item.contado_por || ''} · recontou ${u.nome}`.slice(0, 200), contado_em: new Date().toISOString(),
  }).eq('id', item.id).select('*').single());
  await evento({ rodadaId, tipo: 'recontagem', descricao: `Recontou ${item.codigo}: 1ª ${fmtQtd(item.qtd_contada)} → 2ª ${fmtQtd(qtd)}`, autor: u });
  return { item: novo };
}

/** Enviar exige as partes unificadas e (às cegas) as recontagens feitas. */
async function exigirUnificada(r: any, itens: any[]) {
  const partes = await lerPartes(r.id);
  if (!partes?.length) return;
  if (!r.unificada_em) falhar(400, 'Unifique as partes antes de enviar para aprovação.');
  const { escopo } = await escopoDaRodada(r);
  const n = itens.filter((i) => pedeRecontagem(i, { cego: escopo.cego, unificada: true, limiteQtd: escopo.limite_qtd, limiteValor: escopo.limite_valor })).length;
  if (n) falhar(400, `Faltam ${n} recontagem(ns) de peças com diferença alta.`);
}

/**
 * Outro inventário para juntar no relatório NOVA × CASTRO (quando cada empresa teve o seu).
 * Só os campos do relatório; quem vê = quem participa da outra rodada ou gere os inventários.
 */
export async function itensParaCruzar(outraId: string, userId: string, gestor: boolean) {
  const o = await lerRodada(outraId);
  const participa = [o.responsavel_id, o.aprovador1_id, o.aprovador2_id].includes(userId);
  if (!participa && !gestor) falhar(403, 'Você não participa desse outro inventário.');
  const prog = await q(sb.from('inv_programas').select('nome, escopo').eq('id', o.programa_id).maybeSingle());
  if (prog?.escopo?.cego === true && o.etapa === 'contando' && !o.unificada_em) {
    // às cegas, o saldo da outra empresa só aparece depois que ela terminar de contar
    falhar(409, `O ${numeroRodada(o.numero)} ainda está contando às cegas: junte depois de unificar as partes dele.`);
  }
  const { data, error } = await paginar<any>((de, ate) => sb.from('inv_rodada_itens')
    .select('id, conta, codigo, descricao, origem, saldo_na_contagem, saldo_abertura, qtd_contada, cmc').eq('rodada_id', outraId).order('id').range(de, ate));
  if (error) erroBanco(error);
  return { rodada: { id: o.id, numero: o.numero, nome: prog?.nome || '' }, itens: data };
}

/** Rodadas em dupla que dá para juntar no relatório (a não ser esta). */
export async function rodadasParaCruzar(rodadaId: string, userId: string, gestor: boolean) {
  const { data } = await sb.from('inv_rodadas').select('id, numero, etapa, responsavel_id, aprovador1_id, aprovador2_id, inv_programas(nome, escopo, contas)')
    .neq('id', rodadaId).neq('etapa', 'cancelada').order('criado_em', { ascending: false }).limit(60);
  return {
    rodadas: (data || []).filter((r: any) => r.inv_programas?.escopo?.dupla === true
      && (gestor || [r.responsavel_id, r.aprovador1_id, r.aprovador2_id].includes(userId)))
      .map((r: any) => ({ id: r.id, numero: r.numero, nome: r.inv_programas?.nome || '', contas: r.inv_programas?.contas || [], etapa: r.etapa })),
  };
}
