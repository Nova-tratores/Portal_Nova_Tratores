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
  type AcaoRodada, type Decisao, type Etapa, type Recorrencia,
} from './regras';

export const BUCKET = 'inventario-anexos';
export const MSG_MIGRATION =
  'O banco dos inventários programados ainda não foi preparado: rode sql/inventario-programado.sql no SQL Editor do Supabase.';
export const MSG_MIGRATION_DEMOS =
  'Para incluir as máquinas em demonstração falta rodar sql/inventario-programado-demos.sql no SQL Editor do Supabase.';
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
  valor_minimo: number | null }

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
  return { familias, produtos, so_com_saldo: raw?.so_com_saldo === true, foto_plaqueta: raw?.foto_plaqueta === true, incluir_demos: raw?.incluir_demos === true, valor_minimo };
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

interface LinhaProduto { conta: Conta; codigo_produto: number; codigo: string | null; descricao: string | null; familia: string | null; estoque: number; cmc: number }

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
  return [...mapa.values()].sort((a, b) =>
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
const LIMITE_ITENS = 1500;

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
  if (prods.length + demos.length > LIMITE_ITENS) falhar(400, `O escopo tem ${prods.length} produtos; o limite por rodada é ${LIMITE_ITENS}. Divida em inventários menores.`);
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
  }));
  // demonstração: saldo esperado 1 = "está no cliente"; quem conta confirma (1) ou não (0)
  const linhasDemo = demos.map((d, i) => ({
    rodada_id: rod.id, conta: d.conta, codigo_produto: d.codigo_produto, codigo: d.codigo, descricao: d.descricao,
    familia: d.familia, saldo_abertura: 1, saldo_na_contagem: 1, cmc: d.cmc, ordem: linhas.length + i,
    local_nome: `Em demonstração · ${d.demo.destinatario}`, origem: 'demo', demo: d.demo,
  }));
  for (const lote of lotes<any>([...linhas, ...linhasDemo], 500)) {
    const { error } = await sb.from('inv_rodada_itens').insert(lote);
    if (error) {
      await sb.from('inv_rodadas').delete().eq('id', rod.id);
      const coluna = error.code === '42703' || error.code === 'PGRST204'; // coluna não existe = migration faltando
      if (linhasDemo.length && coluna && /origem|demo/.test(String(error.message || ''))) falhar(503, MSG_MIGRATION_DEMOS);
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
  const montar = (cols: string) => {
    let query = sb.from('inv_rodadas').select(`*, inv_programas(${cols})`).order('criado_em', { ascending: false }).limit(200);
    if (opts.etapa) query = query.eq('etapa', opts.etapa);
    if (opts.minhas || opts.participo) query = query.or(`responsavel_id.eq.${opts.userId},aprovador1_id.eq.${opts.userId},aprovador2_id.eq.${opts.userId}`);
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
    contagem: cont.get(r.id) || { total: 0, contados: 0, divergentes: 0 }, daVez: idDaVez(r),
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
  const acoes: AcaoRodada[] = ['contar', 'atualizar_saldos', 'enviar', 'decidir', 'concluir_etapa', 'previa_omie', 'aplicar', 'cancelar', 'anexar'];
  const pode = Object.fromEntries(acoes.map((a) => [a, podeAcao(a, rodada, userId, isAdmin)]));
  return {
    rodada: { ...rodada, nome: programa?.nome || '', daVez: idDaVez(rodada) },
    programa, itens, resumo: resumo(itens),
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
