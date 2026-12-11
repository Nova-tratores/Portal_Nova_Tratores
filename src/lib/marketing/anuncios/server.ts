// =============================================================================
// Anúncios das máquinas — servidor (Fase 1, 10/12/2026).
//
// Leitura (carregarPainel): estoque real (empresa_painel área 'maquinas', sem 'demonstracao') + Pedidos de
// Máquinas (aberto = Reservada; faturado = Vendida) + retrato das máquinas (mkt_anuncio_maquinas: preço, ficha,
// quando saiu do estoque) + anúncios, canais, configuração e posts do Marketing.
// Máquina que SAIU do estoque e tem retrato = vendida (usado na hora; modelo novo depois de 24 h).
// Sem a migration (sql/marketing-anuncios.sql) a leitura mostra só o estoque e avisa; as escritas dão 503.
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import { termoFoto } from '@/lib/empresa/maquinas';
import type { Autenticado } from '@/lib/auth/server';
import { migrationFaltou } from '@/lib/marketing/erros';
import {
  CANAIS_PADRAO, LIMITES_PADRAO, META_PADRAO, ROTEIRO_FOTOS_USADO, agruparMaquinas, chaveModelo, classificarTipo, compraACaminho, diasEntre,
  faltasDaFicha, nomeBonito, vendidaPelaSaida,
  type Anuncio, type Canal, type Ficha, type ItemEstoque, type Limites, type Maquina, type Reserva, type ScEmAndamento, type SituacaoLink,
  type StatusAnuncio, type TipoMaquina,
} from './regras';

export const BUCKET_FOTOS = 'anuncios-fotos';
const ABERTOS = ['em_montagem', 'aguardando_credito', 'aguardando_maquina', 'enviado_omie'];
const DIAS_VENDIDAS = 45;

export const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

// ------------------------------------------------------------------ permissões

export interface Poderes {
  /** vê e mexe em todos os anúncios (aba do Marketing) */
  todos: boolean;
  /** "Definir preço" (ação EXPLÍCITA: o módulo Marketing inteiro não dá) */
  preco: boolean;
  /** canais, meta e pessoas */
  config: boolean;
}

export function poderesDe(auth: Autenticado): Poderes | null {
  const m = auth.modulos;
  const tela = auth.isAdmin || m.includes('marketing') || m.includes('marketing:anuncios') || m.some((x) => x.startsWith('marketing:anuncios:'));
  const satelite = m.includes('anuncios');
  if (!tela && !satelite) return null;
  return {
    todos: tela,
    preco: auth.isAdmin || m.includes('marketing:anuncios:preco'),
    config: auth.isAdmin || m.includes('marketing') || m.includes('marketing:anuncios:config'),
  };
}

// ------------------------------------------------------------------ tipos do banco

type ProdutoPainel = {
  codigo: string; codigo_produto: number; conta_omie: string; descricao: string; familia_nome: string; marca: string;
  estoque: number; dias_em_estoque: number; imagem_url: string; valor_unitario: number;
};
type ItemPvm = { codigo: string | null; codigo_produto: number | null; descricao: string | null; familia: string | null; marca: string | null };
type Pvm = { id_pedido: string; status: string; status_desde: string | null; criado_em: string; faturado_omie_em: string | null; empresa: string | null; pedidos_maquinas_itens: ItemPvm[] | null };
export type Retrato = {
  id: string; nome: string; tipo: TipoMaquina; descricao: string | null; empresas: string[]; codigos: string[]; foto: string | null;
  preco: number | null; preco_em: string | null; preco_por: string | null; ficha: Ficha | null; visto_em: string; saiu_em: string | null;
};
type LinhaAnuncio = {
  id: string; codigo: string; maquina_id: string; canal_id: string; link: string | null; conta: string; dono_id: string | null; dono_nome: string | null;
  publicado_em: string; renovado_em: string | null; preco: number | null; custo: number | null; status: StatusAnuncio; observacao: string | null;
  link_conferido_em?: string | null; link_situacao?: SituacaoLink | null; link_detalhe?: string | null;
};
type LinhaCanal = { id: string; nome: string; tipo: Canal['tipo']; renovar_dias: number; confere_link: boolean; automatico: boolean; ativo: boolean; ordem: number };
export type Config = {
  meta: Record<TipoMaquina, string[]>; dias_sem_divulgacao: number; dias_reserva_longa: number; dias_escalar_remocao: number;
  avisar_remocao: string[]; responsavel_usado_id: string | null;
  /** Fase 2: quem recebe no resumo da manhã as tarefas gerais (anunciar, preço, meta). Vazio = as pessoas da remoção. */
  resumo_para: string[];
};
export type Usuario = { id: string; nome: string; ativo: boolean };

export const CONFIG_PADRAO: Config = {
  meta: META_PADRAO, dias_sem_divulgacao: LIMITES_PADRAO.diasSemDivulgacao, dias_reserva_longa: LIMITES_PADRAO.diasReservaLonga,
  dias_escalar_remocao: 1, avisar_remocao: [], responsavel_usado_id: null, resumo_para: [],
};

// ------------------------------------------------------------------ estoque

function itensDoPainel(dados: unknown): ItemEstoque[] {
  const amb = ((dados as { ambientes?: Record<string, ProdutoPainel[]> } | null)?.ambientes) || {};
  return Object.entries(amb).filter(([k]) => k !== 'demonstracao').flatMap(([, v]) => v || []).map((p) => ({
    codigo: String(p.codigo || p.codigo_produto), codigoProduto: Number(p.codigo_produto) || 0, conta: String(p.conta_omie || '').toLowerCase(),
    descricao: String(p.descricao || ''), familia: String(p.familia_nome || ''), marca: String(p.marca || ''),
    estoque: Number(p.estoque) || 1, dias: Number(p.dias_em_estoque) || 0, foto: p.imagem_url || null,
    valorOmie: Number(p.valor_unitario) || 0, modelo: termoFoto(p.descricao, null),
  }));
}

/** Máquinas do estoque agora + reservas/vendas dos Pedidos de Máquinas. */
export async function lerEstoque(): Promise<{ estoque: Maquina[]; faturadas: Map<string, { pedido: string; em: string; m: Maquina }>; atualizado: string | null; avisos: string[] }> {
  const hoje = hojeSP();
  const avisos: string[] = [];
  const { data: painel, error } = await sb.from('empresa_painel').select('dados, calculado_em').eq('area', 'maquinas').maybeSingle();
  if (error) throw new Error(`estoque das máquinas: ${error.message}`);
  const itens = itensDoPainel(painel?.dados);

  const reservas: Reserva[] = [];
  const faturadas = new Map<string, { pedido: string; em: string; m: Maquina }>();
  const desde = new Date(Date.now() - DIAS_VENDIDAS * 864e5).toISOString();
  const { data: pvms, error: ePvm } = await sb.from('pedidos_maquinas')
    .select('id_pedido, status, status_desde, criado_em, faturado_omie_em, empresa, pedidos_maquinas_itens(codigo, codigo_produto, descricao, familia, marca)')
    .or(`status.in.(${ABERTOS.join(',')}),faturado_omie_em.gte.${desde}`)
    .limit(500);
  if (ePvm) avisos.push(`Pedidos de Máquinas não lidos (${ePvm.message}): Reservada/Vendida pelo pedido não aparecem.`);
  for (const p of (pvms || []) as Pvm[]) {
    for (const it of p.pedidos_maquinas_itens || []) {
      if (ABERTOS.includes(p.status)) {
        reservas.push({ codigo: it.codigo || undefined, codigoProduto: it.codigo_produto || undefined, desde: (p.status_desde || p.criado_em).slice(0, 10), pedido: p.id_pedido });
      } else if (p.status === 'faturado' && p.faturado_omie_em) {
        const conta = /castro/i.test(p.empresa || '') ? 'castro' : 'nova';
        const descricao = String(it.descricao || it.codigo || '');
        const modelo = termoFoto(descricao, null);
        const tipo = classificarTipo({ familia: it.familia || '', descricao, codigo: String(it.codigo || ''), modelo });
        const id = tipo === 'usado' ? `u:${conta}:${it.codigo}` : `m:${chaveModelo(modelo)}`;
        faturadas.set(id, {
          pedido: p.id_pedido, em: p.faturado_omie_em,
          m: {
            id, unidade: tipo === 'usado' ? 'unidade' : 'modelo', nome: nomeBonito(modelo || descricao), descricao, tipo, marca: it.marca || '',
            empresas: [conta.toUpperCase()], qtd: 0, dias: diasEntre(p.faturado_omie_em, hoje), foto: null, codigos: [String(it.codigo || '')],
            status: 'vendida', reservadaDias: null, pedido: p.id_pedido, valorOmie: 0, preco: null, ficha: null, postsMarketing: 0,
          },
        });
      }
    }
  }
  return { estoque: agruparMaquinas(itens, reservas, hoje), faturadas, atualizado: (painel?.calculado_em as string) || null, avisos };
}

// ------------------------------------------------------------------ compra a caminho (SC para o estoque)

const DIAS_PC_A_CAMINHO = 75;

/** SCs "Compra para estoque" em andamento ou com PC emitido nos últimos 75 dias (a máquina ainda pode estar vindo). */
export async function lerComprasACaminho(avisos?: string[]): Promise<ScEmAndamento[]> {
  const desde = new Date(Date.now() - DIAS_PC_A_CAMINHO * 864e5).toISOString();
  const { data, error } = await sb.from('tickets').select('numero, sc_etapa, payload, fechado_em')
    .eq('tipo', 'compras').in('sc_etapa', ['diretoria', 'financeiro', 'comprador', 'concluida']).limit(500);
  if (error) { avisos?.push(`Solicitações de compra não lidas (${error.message}): "compra a caminho" não aparece.`); return []; }
  return ((data || []) as { numero: number; sc_etapa: string; payload: Record<string, unknown> | null; fechado_em: string | null }[])
    .filter((t) => t.payload?.destino === 'estoque' && (t.sc_etapa !== 'concluida' || !t.fechado_em || t.fechado_em >= desde))
    .map((t) => ({ numero: t.numero, produto: String(t.payload?.produto || ''), modelo: (t.payload?.modelo as string) || null, marca: (t.payload?.marca as string) || null }));
}

/** Modelo (não usado) que saiu do estoque com compra a caminho: rótulo "SC #36"; senão null. */
export function aCaminhoDe(r: { nome: string; tipo: TipoMaquina }, scs: ScEmAndamento[]): string | null {
  if (r.tipo === 'usado') return null;
  const sc = compraACaminho(r.nome, scs);
  return sc ? `SC #${sc.numero}` : null;
}

// ------------------------------------------------------------------ leitura do painel

export interface Painel {
  hoje: string;
  atualizado: string | null;
  avisos: string[];
  migracaoFaltando: boolean;
  maquinas: Maquina[];
  anuncios: Anuncio[];
  canais: Canal[];
  /** todos os canais (inclusive desligados) para a janela de configuração */
  canaisConfig: (Canal & { ativo: boolean; ordem: number })[];
  meta: Record<TipoMaquina, string[]>;
  limites: Limites;
  config: Config;
  usuarios: Usuario[];
  poderes: Poderes;
  eu: { id: string; nome: string };
}

export async function lerConfig(): Promise<Config> {
  const { data, error } = await sb.from('mkt_anuncio_config').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  if (!data) return CONFIG_PADRAO;
  return {
    meta: { ...META_PADRAO, ...((data.meta as Config['meta']) || {}) },
    dias_sem_divulgacao: Number(data.dias_sem_divulgacao) || CONFIG_PADRAO.dias_sem_divulgacao,
    dias_reserva_longa: Number(data.dias_reserva_longa) || CONFIG_PADRAO.dias_reserva_longa,
    dias_escalar_remocao: Number(data.dias_escalar_remocao) || 1,
    avisar_remocao: (data.avisar_remocao as string[]) || [],
    responsavel_usado_id: (data.responsavel_usado_id as string) || null,
    resumo_para: (data.resumo_para as string[] | undefined) || [],
  };
}

export const canalDaLinha = (c: LinhaCanal): Canal => ({ id: c.id, nome: c.nome, tipo: c.tipo, renovarDias: c.renovar_dias, confereLink: c.confere_link, automatico: c.automatico });

/** Retrato a partir da máquina do estoque (o que se grava em mkt_anuncio_maquinas). */
export const retratoDe = (m: Maquina) => ({
  id: m.id, nome: m.nome.slice(0, 200), tipo: m.tipo, descricao: m.descricao.slice(0, 400), empresas: m.empresas, codigos: m.codigos.slice(0, 50), foto: m.foto,
});

const COLUNAS_ANUNCIO = 'id, codigo, maquina_id, canal_id, link, conta, dono_id, dono_nome, publicado_em, renovado_em, preco, custo, status, observacao';
const COLUNAS_LINK = ', link_conferido_em, link_situacao, link_detalhe';

/** Anúncios vivos + removidos nos últimos 30 dias. Sem o SQL da Fase 2 (colunas do link), relê sem elas. */
async function lerAnuncios(desdeRemovido: string) {
  const ler = (cols: string) => sb.from('mkt_anuncios').select(cols).or(`status.neq.removido,removido_em.gte.${desdeRemovido}`).limit(5000);
  const r = await ler(COLUNAS_ANUNCIO + COLUNAS_LINK);
  if (r.error && (r.error as { code?: string }).code === '42703') return ler(COLUNAS_ANUNCIO);
  return r;
}

export async function carregarPainel(auth: Autenticado, poderes: Poderes): Promise<Painel> {
  const dados = await lerDados();
  return {
    ...dados, usuarios: dados.usuarios.filter((u) => u.ativo), poderes,
    eu: { id: auth.userId, nome: dados.usuarios.find((u) => u.id === auth.userId)?.nome || auth.email || 'Você' },
  };
}

export type Dados = Omit<Painel, 'poderes' | 'eu'>;

/** Tudo o que a tela e os robôs leem (sem login): máquinas, anúncios, canais, configuração, usuários (todos). */
export async function lerDados(): Promise<Dados> {
  const hoje = hojeSP();
  const agora = Date.now();
  const { estoque, faturadas, atualizado, avisos } = await lerEstoque();
  let migracaoFaltando = false;
  const naoDeu = (e: unknown, oque: string) => {
    if (migrationFaltou(e)) { migracaoFaltando = true; return; }
    avisos.push(`${oque} não lido (${(e as Error)?.message || e}).`);
  };

  const [rRet, rAnu, rCan, rFot, rUsu, scs] = await Promise.all([
    sb.from('mkt_anuncio_maquinas').select('id, nome, tipo, descricao, empresas, codigos, foto, preco, preco_em, preco_por, ficha, visto_em, saiu_em'),
    lerAnuncios(new Date(agora - 30 * 864e5).toISOString()),
    sb.from('mkt_anuncio_canais').select('id, nome, tipo, renovar_dias, confere_link, automatico, ativo, ordem').order('ordem').order('nome'),
    sb.from('mkt_anuncio_fotos').select('maquina_id, posicao'),
    sb.from('financeiro_usu').select('id, nome, ativo').limit(2000),
    lerComprasACaminho(avisos),
  ]);
  if (rRet.error) naoDeu(rRet.error, 'Preços e fichas');
  if (rAnu.error) naoDeu(rAnu.error, 'Anúncios');
  if (rCan.error) naoDeu(rCan.error, 'Canais');
  let config = CONFIG_PADRAO;
  try { config = await lerConfig(); } catch (e) { naoDeu(e, 'Configuração'); }

  const usuarios: Usuario[] = ((rUsu.data || []) as { id: string; nome: string | null; ativo: boolean | null }[])
    .map((u) => ({ id: u.id, nome: String(u.nome || '').trim() || 'Sem nome', ativo: u.ativo !== false }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const usuario = new Map(usuarios.map((u) => [u.id, u]));
  const retratos = new Map(((rRet.data || []) as Retrato[]).map((r) => [r.id, r]));
  const fotosPor = new Map<string, number[]>();
  for (const f of (rFot.data || []) as { maquina_id: string; posicao: number }[]) fotosPor.set(f.maquina_id, [...(fotosPor.get(f.maquina_id) || []), f.posicao]);
  const linhas = (rAnu.data || []) as unknown as LinhaAnuncio[];

  const comRetrato = (m: Maquina): Maquina => {
    const r = retratos.get(m.id);
    if (!r) return m;
    const ficha = m.tipo === 'usado' ? { completa: faltasDaFicha(r.ficha, fotosPor.get(m.id) || []).length === 0, fotos: (fotosPor.get(m.id) || []).filter((p) => p < ROTEIRO_FOTOS_USADO.length).length } : null;
    return { ...m, preco: r.preco != null ? Number(r.preco) : null, ficha };
  };

  // 1) no estoque agora
  const noEstoque = new Set(estoque.map((m) => m.id));
  const maquinas: Maquina[] = estoque.map((m) => {
    const fat = faturadas.get(m.id);
    // usado faturado mas ainda no painel (o painel atualiza depois): já vale como vendida
    if (fat && m.unidade === 'unidade') return comRetrato({ ...m, status: 'vendida', pedido: fat.pedido, dias: diasEntre(fat.em, hoje) });
    return comRetrato(m);
  });

  // 2) saiu do estoque: retrato sem máquina no estoque (vendida) ou pedido faturado
  const comAnuncioVivo = new Set(linhas.filter((a) => a.status !== 'removido').map((a) => a.maquina_id));
  for (const r of retratos.values()) {
    if (noEstoque.has(r.id)) continue;
    const saiu = r.saiu_em || r.visto_em;
    const fat = faturadas.get(r.id);
    const unidade: Maquina['unidade'] = r.tipo === 'usado' ? 'unidade' : 'modelo';
    // modelo sem unidade no estoque, mas com compra para o estoque a caminho: os anúncios continuam
    const aCaminho = aCaminhoDe(r, scs);
    if (aCaminho) {
      maquinas.push(comRetrato({
        id: r.id, unidade, nome: r.nome, descricao: r.descricao || '', tipo: r.tipo, marca: '', empresas: r.empresas || [], qtd: 0,
        dias: diasEntre(saiu, hoje), foto: r.foto, codigos: r.codigos || [], status: 'disponivel', reservadaDias: null,
        pedido: fat?.pedido || null, valorOmie: 0, preco: null, ficha: null, postsMarketing: 0, aCaminho,
      }));
      continue;
    }
    if (!fat && !vendidaPelaSaida(unidade, saiu, agora)) continue;
    if (!comAnuncioVivo.has(r.id) && diasEntre(saiu, hoje) > DIAS_VENDIDAS) continue;
    maquinas.push(comRetrato({
      id: r.id, unidade, nome: r.nome, descricao: r.descricao || '', tipo: r.tipo, marca: '', empresas: r.empresas || [], qtd: 0,
      dias: diasEntre(fat?.em || saiu, hoje), foto: r.foto, codigos: r.codigos || [], status: 'vendida', reservadaDias: null,
      pedido: fat?.pedido || null, valorOmie: 0, preco: null, ficha: null, postsMarketing: 0,
    }));
  }
  // 3) faturadas sem retrato (venda antes de existir o módulo) só aparecem se tiverem anúncio (não terão): ficam de fora.

  // retratos que faltam (máquina nova no estoque): grava já, para a saída dela ser percebida
  const faltam = estoque.filter((m) => !retratos.has(m.id));
  if (faltam.length && !migracaoFaltando && !rRet.error) {
    const { error } = await sb.from('mkt_anuncio_maquinas').upsert(faltam.map(retratoDe), { onConflict: 'id', ignoreDuplicates: true });
    if (error && !migrationFaltou(error)) avisos.push(`Retrato das máquinas não gravado (${error.message}).`);
  }

  // posts do Marketing nos últimos 30 dias (site_posts.maquina = nome "bonito" do modelo)
  const nomes = [...new Set(maquinas.map((m) => m.nome.slice(0, 120)))];
  if (nomes.length) {
    const d30 = new Date(agora - 30 * 864e5).toISOString();
    const { data: posts, error: ePosts } = await sb.from('site_posts').select('maquina').in('maquina', nomes).gte('criado_em', d30).limit(2000);
    if (ePosts) avisos.push(`Posts do Marketing não lidos (${ePosts.message}).`);
    const conta = new Map<string, number>();
    for (const p of (posts || []) as { maquina: string }[]) conta.set(p.maquina, (conta.get(p.maquina) || 0) + 1);
    for (const m of maquinas) m.postsMarketing = conta.get(m.nome.slice(0, 120)) || 0;
  }
  maquinas.sort((a, b) => (a.status === 'vendida' ? 1 : 0) - (b.status === 'vendida' ? 1 : 0) || b.dias - a.dias || a.nome.localeCompare(b.nome));

  const anuncios: Anuncio[] = linhas.map((a) => {
    const u = a.dono_id ? usuario.get(a.dono_id) : undefined;
    return {
      id: a.id, codigo: a.codigo, maquinaId: a.maquina_id, canalId: a.canal_id, link: a.link || '', conta: a.conta,
      dono: u?.nome || a.dono_nome || 'Sem dono', donoId: a.dono_id, donoAtivo: u ? u.ativo : true,
      publicadoEm: a.publicado_em, renovadoEm: a.renovado_em, preco: a.preco != null ? Number(a.preco) : null, status: a.status,
      observacao: a.observacao || undefined, custo: a.custo != null ? Number(a.custo) : null,
      conferencia: a.link_conferido_em && a.link_situacao ? { situacao: a.link_situacao, em: a.link_conferido_em, detalhe: a.link_detalhe || null } : null,
    };
  });
  // quem só tem o satélite "Anúncios" VÊ todos (para não duplicar), mas só mexe nos dele (checado na escrita)

  const canaisBanco = ((rCan.data || []) as LinhaCanal[]);
  const canais = canaisBanco.length ? canaisBanco.filter((c) => c.ativo || linhas.some((a) => a.canal_id === c.id)).map(canalDaLinha) : CANAIS_PADRAO;

  return {
    hoje, atualizado, avisos, migracaoFaltando, maquinas, anuncios, canais, meta: config.meta,
    canaisConfig: canaisBanco.map((c) => ({ ...canalDaLinha(c), ativo: c.ativo, ordem: c.ordem })),
    limites: { diasSemDivulgacao: config.dias_sem_divulgacao, diasReservaLonga: config.dias_reserva_longa },
    config, usuarios,
  };
}
