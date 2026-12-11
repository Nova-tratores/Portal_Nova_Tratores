// =============================================================================
// Anúncios das máquinas — escritas e robô (Fase 1, 10/12/2026). Só servidor (service role).
// Toda escrita registra em mkt_anuncio_eventos e no audit_log (sistema 'marketing').
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import type { Autenticado } from '@/lib/auth/server';
import { logMarketing, nomeDoUsuario } from '@/lib/marketing/server';
import { migrationFaltou } from '@/lib/marketing/erros';
import {
  CAMPOS_FICHA, ROTEIRO_FOTOS_USADO, canalDoLink, decidirLink, situacaoDoLink, tarefasDoDia, tarefasPorPessoa, textoResumo,
  vendidaPelaSaida,
  type Canal, type Ficha, type Maquina, type RespostaLink, type TipoMaquina,
} from './regras';
import { BUCKET_FOTOS, aCaminhoDe, hojeSP, lerComprasACaminho, lerConfig, lerDados, lerEstoque, retratoDe, type Poderes } from './server';

export class ErroAnuncio extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');
const limpar = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max);

async function evento(anuncioId: string | null, maquinaId: string, acao: string, detalhe: string, por: string) {
  const { error } = await sb.from('mkt_anuncio_eventos').insert({ anuncio_id: anuncioId, maquina_id: maquinaId, acao, detalhe: detalhe.slice(0, 1000), por_nome: por });
  if (error) console.warn('[anuncios] evento:', error.message);
}

/** Garante o retrato da máquina (precisa existir antes do anúncio/preço/ficha). */
async function garantirRetrato(maquinaId: string): Promise<{ id: string; nome: string; tipo: TipoMaquina; preco: number | null }> {
  const { data, error } = await sb.from('mkt_anuncio_maquinas').select('id, nome, tipo, preco').eq('id', maquinaId).maybeSingle();
  if (error) throw error;
  if (data) return { ...data, preco: data.preco != null ? Number(data.preco) : null } as never;
  const { estoque } = await lerEstoque();
  const m = estoque.find((x) => x.id === maquinaId);
  if (!m) throw new ErroAnuncio('Máquina não encontrada no estoque.', 404);
  const { error: e2 } = await sb.from('mkt_anuncio_maquinas').upsert(retratoDe(m), { onConflict: 'id', ignoreDuplicates: true });
  if (e2) throw e2;
  return { id: m.id, nome: m.nome, tipo: m.tipo, preco: null };
}

// ------------------------------------------------------------------ registrar

export interface NovoAnuncio { maquinaId: string; canalId: string; link?: string; conta?: string; motivo?: string; custo?: number | null }

export async function registrarAnuncios(auth: Autenticado, novos: NovoAnuncio[]): Promise<{ codigos: string[] }> {
  if (!Array.isArray(novos) || !novos.length) throw new ErroAnuncio('Nada para registrar.');
  if (novos.length > 40) throw new ErroAnuncio('No máximo 40 anúncios de uma vez.');
  const por = await nomeDoUsuario(auth);
  const { data: canais, error: eC } = await sb.from('mkt_anuncio_canais').select('id, automatico');
  if (eC) throw eC;
  const canalOk = new Map((canais || []).map((c) => [c.id as string, c.automatico as boolean]));
  const linhas = [];
  for (const n of novos) {
    const canalId = limpar(n.canalId, 80);
    if (!canalOk.has(canalId)) throw new ErroAnuncio(`Canal desconhecido: ${canalId}`);
    if (canalOk.get(canalId)) throw new ErroAnuncio('O canal do Marketing entra sozinho pelos posts.');
    const r = await garantirRetrato(limpar(n.maquinaId, 200));
    const link = limpar(n.link, 1000);
    if (link && !/^https?:\/\//i.test(link)) throw new ErroAnuncio(`Link inválido: ${link}`);
    // duplicado: mesma máquina + canal já no ar → só com motivo
    const { data: dup } = await sb.from('mkt_anuncios').select('codigo, dono_nome').eq('maquina_id', r.id).eq('canal_id', canalId).eq('status', 'ativo').limit(1);
    const motivo = limpar(n.motivo, 300);
    if (dup?.length && motivo.length < 5) throw new ErroAnuncio(`${r.nome} já está anunciada nesse canal por ${dup[0].dono_nome || 'outra pessoa'} (${dup[0].codigo}). Diga o motivo para anunciar de novo.`, 409);
    linhas.push({
      maquina_id: r.id, canal_id: canalId, link: link || null, conta: limpar(n.conta, 120) || 'Conta da Nova', dono_id: auth.userId, dono_nome: por,
      preco: r.preco, custo: n.custo != null && Number.isFinite(Number(n.custo)) ? Number(n.custo) : null,
      motivo_duplicado: dup?.length ? motivo : null, criado_por: por,
    });
  }
  const { data, error } = await sb.from('mkt_anuncios').insert(linhas).select('id, codigo, maquina_id, canal_id');
  if (error) throw error;
  for (const a of data || []) await evento(a.id, a.maquina_id, 'registrar', `Anúncio ${a.codigo} em ${a.canal_id}`, por);
  await logMarketing(auth, { acao: 'anuncio_registrar', entidade: 'anuncio', entidadeLabel: (data || []).map((a) => a.codigo).join(', '), detalhes: { quantos: linhas.length } });
  return { codigos: (data || []).map((a) => a.codigo as string) };
}

// ------------------------------------------------------------------ ações de 1 clique

export type AcaoAnuncio = 'renovar' | 'pausar' | 'reativar' | 'remover' | 'corrigir_preco' | 'expirado';

export async function agirNoAnuncio(auth: Autenticado, poderes: Poderes, id: string, acao: AcaoAnuncio, extra?: { link?: string }): Promise<void> {
  const { data: a, error } = await sb.from('mkt_anuncios').select('id, codigo, maquina_id, canal_id, dono_id, status').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!a) throw new ErroAnuncio('Anúncio não encontrado.', 404);
  if (!poderes.todos && a.dono_id && a.dono_id !== auth.userId) throw new ErroAnuncio('Esse anúncio é de outra pessoa.', 403);
  const por = await nomeDoUsuario(auth);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const agora = new Date().toISOString();
  let mudar: Record<string, unknown> = {};
  let texto = '';
  switch (acao) {
    case 'renovar': mudar = { renovado_em: hoje, status: 'ativo' }; texto = 'Renovado hoje'; break;
    case 'pausar': mudar = { status: 'pausado' }; texto = 'Pausado'; break;
    case 'reativar': mudar = { status: 'ativo', renovado_em: hoje, avisado_remocao_em: null, escalado_em: null }; texto = 'Reativado'; break;
    case 'expirado': mudar = { status: 'expirado' }; texto = 'Marcado como expirado'; break;
    case 'remover': mudar = { status: 'removido', removido_em: agora, removido_por: por }; texto = 'Removido do ar'; break;
    case 'corrigir_preco': {
      const { data: m } = await sb.from('mkt_anuncio_maquinas').select('preco').eq('id', a.maquina_id).maybeSingle();
      mudar = { preco: m?.preco ?? null }; texto = `Preço do anúncio igualado ao da máquina (${m?.preco ?? '—'})`; break;
    }
    default: throw new ErroAnuncio('Ação desconhecida.');
  }
  if (extra?.link !== undefined) {
    const link = limpar(extra.link, 1000);
    if (link && !/^https?:\/\//i.test(link)) throw new ErroAnuncio('Link inválido.');
    mudar.link = link || null;
  }
  if (a.status === 'removido' && acao !== 'reativar') throw new ErroAnuncio('Esse anúncio já foi removido.', 409);
  const { error: e2 } = await sb.from('mkt_anuncios').update({ ...mudar, atualizado_em: agora }).eq('id', id);
  if (e2) throw e2;
  await evento(id, a.maquina_id, acao, `${a.codigo}: ${texto}`, por);
  await logMarketing(auth, { acao: `anuncio_${acao}`, entidade: 'anuncio', entidadeId: id, entidadeLabel: a.codigo });
}

export async function editarAnuncio(auth: Autenticado, poderes: Poderes, id: string, campos: { link?: string; conta?: string; custo?: number | null; observacao?: string }): Promise<void> {
  const { data: a, error } = await sb.from('mkt_anuncios').select('id, codigo, maquina_id, dono_id').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!a) throw new ErroAnuncio('Anúncio não encontrado.', 404);
  if (!poderes.todos && a.dono_id && a.dono_id !== auth.userId) throw new ErroAnuncio('Esse anúncio é de outra pessoa.', 403);
  const mudar: Record<string, unknown> = {};
  if (campos.link !== undefined) {
    const link = limpar(campos.link, 1000);
    if (link && !/^https?:\/\//i.test(link)) throw new ErroAnuncio('Link inválido.');
    mudar.link = link || null;
  }
  if (campos.conta !== undefined) mudar.conta = limpar(campos.conta, 120) || 'Conta da Nova';
  if (campos.custo !== undefined) mudar.custo = campos.custo != null && Number.isFinite(Number(campos.custo)) ? Number(campos.custo) : null;
  if (campos.observacao !== undefined) mudar.observacao = limpar(campos.observacao, 500) || null;
  if (!Object.keys(mudar).length) return;
  const { error: e2 } = await sb.from('mkt_anuncios').update({ ...mudar, atualizado_em: new Date().toISOString() }).eq('id', id);
  if (e2) throw e2;
  await evento(id, a.maquina_id, 'editar', `${a.codigo}: ${Object.keys(mudar).join(', ')}`, await nomeDoUsuario(auth));
}

// ------------------------------------------------------------------ preço (ação explícita)

export async function definirPreco(auth: Autenticado, poderes: Poderes, maquinaId: string, valor: number | null): Promise<void> {
  if (!poderes.preco) throw new ErroAnuncio('Só quem tem a permissão "Definir preço" muda o preço.', 403);
  if (valor != null && (!Number.isFinite(valor) || valor <= 0 || valor > 50_000_000)) throw new ErroAnuncio('Preço inválido.');
  const r = await garantirRetrato(maquinaId);
  if ((r.preco ?? null) === (valor ?? null)) return;
  const por = await nomeDoUsuario(auth);
  const agora = new Date().toISOString();
  const { error } = await sb.from('mkt_anuncio_maquinas').update({ preco: valor, preco_em: agora, preco_por: por }).eq('id', r.id);
  if (error) throw error;
  await sb.from('mkt_anuncio_precos').insert({ maquina_id: r.id, de: r.preco, para: valor, por_id: auth.userId, por_nome: por });
  await evento(null, r.id, 'preco', `Preço ${r.preco ?? '—'} → ${valor ?? '—'}`, por);
  await logMarketing(auth, { acao: 'anuncio_preco', entidade: 'maquina', entidadeId: r.id, entidadeLabel: r.nome, detalhes: { de: r.preco, para: valor } });
}

// ------------------------------------------------------------------ ficha e fotos do usado

export async function salvarFicha(auth: Autenticado, maquinaId: string, ficha: Ficha): Promise<void> {
  const r = await garantirRetrato(maquinaId);
  if (r.tipo !== 'usado') throw new ErroAnuncio('Ficha é só do usado.');
  const limpa: Ficha = {};
  for (const c of CAMPOS_FICHA) { const v = limpar(ficha?.[c.id], c.id === 'observacoes' || c.id === 'opcionais' ? 800 : 80); if (v) limpa[c.id] = v; }
  const por = await nomeDoUsuario(auth);
  const { error } = await sb.from('mkt_anuncio_maquinas').update({ ficha: limpa, ficha_por: por, ficha_em: new Date().toISOString() }).eq('id', r.id);
  if (error) throw error;
  await evento(null, r.id, 'ficha', 'Ficha do usado salva', por);
}

const caminhoFoto = (maquinaId: string, posicao: number) =>
  `${semAcento(maquinaId).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 120)}/${posicao}-${Date.now()}.jpg`;

export async function salvarFoto(auth: Autenticado, maquinaId: string, posicao: number, arquivo: Blob): Promise<void> {
  if (!Number.isInteger(posicao) || posicao < 0 || posicao >= ROTEIRO_FOTOS_USADO.length) throw new ErroAnuncio('Posição da foto inválida.');
  if (!/^image\//.test(arquivo.type)) throw new ErroAnuncio('Mande uma imagem.');
  if (arquivo.size > 12 * 1024 * 1024) throw new ErroAnuncio('Foto grande demais (máx. 12 MB).');
  const r = await garantirRetrato(maquinaId);
  if (r.tipo !== 'usado') throw new ErroAnuncio('Fotos do roteiro são só do usado.');
  const caminho = caminhoFoto(r.id, posicao);
  const { error } = await sb.storage.from(BUCKET_FOTOS).upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
  if (error) throw error;
  const { data: antiga } = await sb.from('mkt_anuncio_fotos').select('caminho').eq('maquina_id', r.id).eq('posicao', posicao).maybeSingle();
  const por = await nomeDoUsuario(auth);
  const { error: e2 } = await sb.from('mkt_anuncio_fotos').upsert({ maquina_id: r.id, posicao, caminho, por_nome: por, em: new Date().toISOString() }, { onConflict: 'maquina_id,posicao' });
  if (e2) throw e2;
  if (antiga?.caminho) await sb.storage.from(BUCKET_FOTOS).remove([antiga.caminho]);
  await evento(null, r.id, 'foto', `Foto: ${ROTEIRO_FOTOS_USADO[posicao]}`, por);
}

/** Detalhe da máquina para a janela: histórico de preço, ficha, fotos (URL assinada) e eventos. */
export async function detalheMaquina(maquinaId: string) {
  const [rM, rP, rF, rE] = await Promise.all([
    sb.from('mkt_anuncio_maquinas').select('ficha, ficha_por, ficha_em, preco, preco_em, preco_por').eq('id', maquinaId).maybeSingle(),
    sb.from('mkt_anuncio_precos').select('de, para, por_nome, em').eq('maquina_id', maquinaId).order('em', { ascending: false }).limit(30),
    sb.from('mkt_anuncio_fotos').select('posicao, caminho, por_nome, em').eq('maquina_id', maquinaId).order('posicao'),
    sb.from('mkt_anuncio_eventos').select('acao, detalhe, por_nome, em').eq('maquina_id', maquinaId).order('em', { ascending: false }).limit(60),
  ]);
  for (const r of [rM, rP, rF, rE]) if (r.error) throw r.error;
  const fotos = (rF.data || []) as { posicao: number; caminho: string; por_nome: string | null; em: string }[];
  const assinadas = fotos.length ? (await sb.storage.from(BUCKET_FOTOS).createSignedUrls(fotos.map((f) => f.caminho), 3600)).data || [] : [];
  return {
    ficha: (rM.data?.ficha as Ficha) || null, fichaPor: rM.data?.ficha_por || null, fichaEm: rM.data?.ficha_em || null,
    precos: rP.data || [],
    fotos: fotos.map((f, i) => ({ posicao: f.posicao, url: assinadas[i]?.signedUrl || null, por: f.por_nome, em: f.em })),
    eventos: rE.data || [],
  };
}

// ------------------------------------------------------------------ canais e configuração

export async function incluirCanal(auth: Autenticado, c: { nome: string; tipo: Canal['tipo']; renovarDias?: number }): Promise<Canal> {
  const nome = limpar(c.nome, 120);
  if (nome.length < 3) throw new ErroAnuncio('Dê um nome ao canal.');
  const tipo = (['gratuito', 'pago', 'grupo'] as const).includes(c.tipo) ? c.tipo : 'grupo';
  const { data: existe } = await sb.from('mkt_anuncio_canais').select('id, nome, tipo, renovar_dias, confere_link, automatico, ativo').ilike('nome', nome).maybeSingle();
  if (existe) {
    if (!existe.ativo) await sb.from('mkt_anuncio_canais').update({ ativo: true }).eq('id', existe.id);
    return { id: existe.id, nome: existe.nome, tipo: existe.tipo, renovarDias: existe.renovar_dias, confereLink: existe.confere_link, automatico: existe.automatico };
  }
  const base = semAcento(nome).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'canal';
  const id = `${base}-${Date.now().toString(36).slice(-4)}`;
  const renovarDias = Math.min(365, Math.max(1, Math.round(Number(c.renovarDias) || (tipo === 'pago' ? 30 : 7))));
  const por = await nomeDoUsuario(auth);
  const { error } = await sb.from('mkt_anuncio_canais').insert({ id, nome, tipo, renovar_dias: renovarDias, confere_link: canalDoLink(nome) === 'olx', criado_por: por });
  if (error) throw error;
  await logMarketing(auth, { acao: 'anuncio_canal_novo', entidade: 'anuncio_canal', entidadeId: id, entidadeLabel: nome });
  return { id, nome, tipo, renovarDias, confereLink: false };
}

export async function salvarCanais(auth: Autenticado, poderes: Poderes, canais: { id: string; nome: string; tipo: Canal['tipo']; renovarDias: number; ativo: boolean; ordem: number }[]): Promise<void> {
  if (!poderes.config) throw new ErroAnuncio('Sem permissão para configurar os anúncios.', 403);
  for (const c of canais.slice(0, 200)) {
    const nome = limpar(c.nome, 120);
    if (nome.length < 2) throw new ErroAnuncio('Canal sem nome.');
    const { error } = await sb.from('mkt_anuncio_canais').update({
      nome, tipo: (['gratuito', 'pago', 'grupo'] as const).includes(c.tipo) ? c.tipo : 'gratuito',
      renovar_dias: Math.min(365, Math.max(1, Math.round(Number(c.renovarDias) || 7))), ativo: !!c.ativo, ordem: Math.round(Number(c.ordem) || 100),
    }).eq('id', limpar(c.id, 80));
    if (error) throw error;
  }
  await logMarketing(auth, { acao: 'anuncio_canais', entidade: 'anuncio_canal', detalhes: { quantos: canais.length } });
}

export async function salvarConfig(auth: Autenticado, poderes: Poderes, c: {
  meta?: Record<TipoMaquina, string[]>; diasSemDivulgacao?: number; diasReservaLonga?: number; diasEscalarRemocao?: number;
  avisarRemocao?: string[]; responsavelUsadoId?: string | null; resumoPara?: string[];
}): Promise<void> {
  if (!poderes.config) throw new ErroAnuncio('Sem permissão para configurar os anúncios.', 403);
  const mudar: Record<string, unknown> = { atualizado_por: await nomeDoUsuario(auth), atualizado_em: new Date().toISOString() };
  const dia = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v))));
  if (c.meta) {
    const meta: Record<string, string[]> = {};
    for (const t of ['trator', 'implemento', 'usado'] as TipoMaquina[]) meta[t] = (c.meta[t] || []).map((x) => limpar(x, 80)).filter(Boolean).slice(0, 30);
    mudar.meta = meta;
  }
  if (c.diasSemDivulgacao != null) mudar.dias_sem_divulgacao = dia(c.diasSemDivulgacao, 1, 60);
  if (c.diasReservaLonga != null) mudar.dias_reserva_longa = dia(c.diasReservaLonga, 1, 90);
  if (c.diasEscalarRemocao != null) mudar.dias_escalar_remocao = dia(c.diasEscalarRemocao, 1, 30);
  if (c.avisarRemocao) {
    if (c.avisarRemocao.length > 2) throw new ErroAnuncio('Escolha até 2 pessoas para o aviso de remoção.');
    mudar.avisar_remocao = c.avisarRemocao.filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  }
  if (c.resumoPara) {
    if (c.resumoPara.length > 3) throw new ErroAnuncio('Escolha até 3 pessoas para o resumo da manhã.');
    mudar.resumo_para = c.resumoPara.filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  }
  if (c.responsavelUsadoId !== undefined) mudar.responsavel_usado_id = c.responsavelUsadoId && /^[0-9a-f-]{36}$/i.test(c.responsavelUsadoId) ? c.responsavelUsadoId : null;
  const { error } = await sb.from('mkt_anuncio_config').upsert({ id: 1, ...mudar }, { onConflict: 'id' });
  if (error) throw error;
  await logMarketing(auth, { acao: 'anuncio_config', entidade: 'anuncio_config', detalhes: c as Record<string, unknown> });
}

// ------------------------------------------------------------------ títulos dos links colados (carga inicial)

export async function titulosDosLinks(links: string[]): Promise<{ link: string; titulo: string | null }[]> {
  const lista = [...new Set(links.map((l) => limpar(l, 1000)).filter((l) => /^https?:\/\//i.test(l)))].slice(0, 30);
  return Promise.all(lista.map(async (link) => {
    const host = (() => { try { return new URL(link).hostname; } catch { return ''; } })();
    // só os portais públicos (OLX e Mercado Livre); Facebook exige login
    if (!/(^|\.)(olx\.com\.br|mercadolivre\.com\.br|mercadolibre\.com)$/i.test(host)) return { link, titulo: null };
    try {
      const r = await fetch(link, { signal: AbortSignal.timeout(8000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; PortalNovaTratores/1.0)', accept: 'text/html' } });
      if (!r.ok) return { link, titulo: null };
      const html = (await r.text()).slice(0, 300_000);
      const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1];
      const t = og || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || null;
      return { link, titulo: t ? t.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim().slice(0, 200) : null };
    } catch { return { link, titulo: null }; }
  }));
}

// ------------------------------------------------------------------ robô: máquina vendida → sino

async function sino(ids: string[], titulo: string, descricao: string, link: string): Promise<number> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (!unicos.length) return 0;
  const { error } = await sb.from('portal_notificacoes').insert(unicos.map((user_id) => ({ user_id, tipo: 'site', titulo: titulo.slice(0, 200), descricao: descricao.slice(0, 1000), link })));
  if (error) console.warn('[anuncios] sino:', error.message);
  return error ? 0 : unicos.length;
}

/**
 * Tarefa 'marketing-anuncios-vendidas' (agendador, 30 min): atualiza o retrato das máquinas do estoque, marca as que
 * saíram, avisa o dono do anúncio que tem de sair do ar e, passado o prazo, as pessoas da configuração. Máquina que
 * voltou (venda desfeita): limpa a saída e avisa quem tinha removido que pode reanunciar.
 */
export async function roboVendidas(): Promise<string> {
  const agora = Date.now();
  const agoraIso = new Date(agora).toISOString();
  const { estoque, faturadas } = await lerEstoque();
  const noEstoque = new Map(estoque.map((m) => [m.id, m]));
  const config = await lerConfig();
  const scs = await lerComprasACaminho();

  // 1) retrato das máquinas do estoque (visto agora; voltou = limpa a saída)
  const { data: ret, error } = await sb.from('mkt_anuncio_maquinas').select('id, nome, tipo, saiu_em, visto_em');
  if (error) throw error;
  const retratos = (ret || []) as { id: string; nome: string; tipo: TipoMaquina; saiu_em: string | null; visto_em: string }[];
  const voltaram = retratos.filter((r) => r.saiu_em && noEstoque.has(r.id));
  const linhas = estoque.map((m) => ({ ...retratoDe(m), visto_em: agoraIso, saiu_em: null }));
  for (let i = 0; i < linhas.length; i += 200) {
    const { error: e } = await sb.from('mkt_anuncio_maquinas').upsert(linhas.slice(i, i + 200), { onConflict: 'id' });
    if (e) throw e;
  }
  // 2) saíram agora
  const sairam = retratos.filter((r) => !r.saiu_em && !noEstoque.has(r.id));
  for (const r of sairam) await sb.from('mkt_anuncio_maquinas').update({ saiu_em: r.visto_em || agoraIso }).eq('id', r.id);

  // 3) vendidas: usado na hora, modelo depois de 24 h, ou pedido faturado
  const vendidas = new Map<string, { nome: string; pedido: string | null }>();
  for (const r of retratos) {
    const saiu = noEstoque.has(r.id) ? null : (r.saiu_em || r.visto_em);
    const unidade: Maquina['unidade'] = r.tipo === 'usado' ? 'unidade' : 'modelo';
    // modelo com compra para o estoque a caminho (SC): outra unidade vem aí, não pede remoção
    if (!noEstoque.has(r.id) && aCaminhoDe(r, scs)) continue;
    const fat = faturadas.get(r.id);
    const usadoFaturado = fat && unidade === 'unidade';
    if (vendidaPelaSaida(unidade, saiu, agora) || usadoFaturado || (fat && !noEstoque.has(r.id))) vendidas.set(r.id, { nome: r.nome, pedido: fat?.pedido || null });
  }

  let avisados = 0, escalados = 0, reanunciar = 0;
  if (vendidas.size) {
    const { data: ativos, error: eA } = await sb.from('mkt_anuncios').select('id, codigo, maquina_id, canal_id, dono_id, avisado_remocao_em, escalado_em')
      .in('maquina_id', [...vendidas.keys()]).in('status', ['ativo', 'pausado']);
    if (eA) throw eA;
    const { data: canais } = await sb.from('mkt_anuncio_canais').select('id, nome');
    const nomeCanal = new Map((canais || []).map((c) => [c.id as string, c.nome as string]));
    for (const a of ativos || []) {
      const v = vendidas.get(a.maquina_id)!;
      const onde = nomeCanal.get(a.canal_id) || a.canal_id;
      if (!a.avisado_remocao_em) {
        await sino([a.dono_id], `Tire do ar: ${v.nome} foi vendida`, `Anúncio ${a.codigo} em ${onde}${v.pedido ? ` · ${v.pedido}` : ''}. Depois de tirar, clique em "Já removi".`, '/anuncios');
        await sb.from('mkt_anuncios').update({ avisado_remocao_em: agoraIso }).eq('id', a.id);
        avisados++;
      } else if (!a.escalado_em && agora - Date.parse(a.avisado_remocao_em) >= config.dias_escalar_remocao * 864e5 && config.avisar_remocao.length) {
        await sino(config.avisar_remocao, `Anúncio de máquina vendida ainda no ar: ${v.nome}`, `${a.codigo} em ${onde}: o dono foi avisado há mais de ${config.dias_escalar_remocao} dia(s) e não confirmou a remoção.`, '/marketing/anuncios');
        await sb.from('mkt_anuncios').update({ escalado_em: agoraIso }).eq('id', a.id);
        escalados++;
      }
    }
  }

  // 4) voltou ao estoque (venda desfeita): quem tinha removido pode reanunciar; pendentes voltam a valer
  for (const r of voltaram) {
    const { data: rem } = await sb.from('mkt_anuncios').select('id, dono_id').eq('maquina_id', r.id).eq('status', 'removido').gte('removido_em', r.saiu_em!);
    reanunciar += await sino((rem || []).map((x) => x.dono_id as string), `${r.nome} voltou ao estoque`, 'A venda foi desfeita: você pode anunciar de novo.', '/anuncios');
    await sb.from('mkt_anuncios').update({ avisado_remocao_em: null, escalado_em: null }).eq('maquina_id', r.id).in('status', ['ativo', 'pausado']);
  }

  // 5) usado no estoque: avisa uma vez o responsável pela ficha e pelas fotos (Fase 2)
  const usadosAvisados = await avisarUsadosNovos(estoque, config.responsavel_usado_id);

  return `${estoque.length} no estoque · ${sairam.length} saíram · ${voltaram.length} voltaram · ${vendidas.size} vendidas · ${avisados} donos avisados · ${escalados} escalados · ${reanunciar} avisos de reanunciar${usadosAvisados ? ` · ${usadosAvisados} usado(s) novo(s) avisado(s)` : ''}`;
}

// ------------------------------------------------------------------ Fase 2: "já avisei"

/** Marca a chave como avisada. true = é a primeira vez (pode avisar); false = já tinha; null = falta o SQL da Fase 2. */
async function primeiraVez(chave: string): Promise<boolean | null> {
  const { data, error } = await sb.from('mkt_anuncio_avisos').upsert({ chave }, { onConflict: 'chave', ignoreDuplicates: true }).select('chave');
  if (error) { if (migrationFaltou(error)) return null; throw error; }
  return (data || []).length > 0;
}

async function avisarUsadosNovos(estoque: Maquina[], responsavel: string | null): Promise<number> {
  if (!responsavel) return 0;
  const usados = estoque.filter((m) => m.tipo === 'usado' && m.status !== 'vendida');
  if (!usados.length) return 0;
  const { data: comFicha } = await sb.from('mkt_anuncio_maquinas').select('id, ficha').in('id', usados.map((m) => m.id));
  const temFicha = new Set(((comFicha || []) as { id: string; ficha: Ficha | null }[]).filter((r) => r.ficha && Object.keys(r.ficha).length).map((r) => r.id));
  let n = 0;
  for (const m of usados) {
    if (temFicha.has(m.id)) continue;
    const pv = await primeiraVez(`usado-novo:${m.id}`);
    if (pv === null) return n;
    if (!pv) continue;
    n += await sino([responsavel], `Usado no estoque: ${m.nome}`, `${m.codigos[0] || ''} · ${m.empresas.join('/')}. Faça a ficha e as ${ROTEIRO_FOTOS_USADO.length} fotos do roteiro para poder anunciar.`, '/marketing/anuncios');
  }
  return n;
}

// ------------------------------------------------------------------ Fase 2: conferência dos links (OLX e Mercado Livre)

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function abrirLink(link: string): Promise<RespostaLink | null> {
  try {
    const r = await fetch(link, { signal: AbortSignal.timeout(12_000), redirect: 'follow', headers: { 'user-agent': UA, accept: 'text/html', 'accept-language': 'pt-BR,pt;q=0.9' } });
    const html = r.status >= 200 && r.status < 400 ? (await r.text()).slice(0, 400_000) : '';
    return { status: r.status, urlFinal: r.url || link, html };
  } catch { return null; }
}

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/**
 * Tarefa 'marketing-anuncios-links' (diária): abre o link de cada anúncio vivo da OLX e do Mercado Livre.
 * Fora do ar 2 dias seguidos (ou 404/410 na hora): máquina vendida → Removido (confirma a remoção pendente);
 * senão → Expirado e o dono recebe "renove e cole o link novo". Bloqueio/captcha = 'incerto' (não mexe).
 */
export async function roboLinks(opcoes: { limite?: number } = {}): Promise<string> {
  const limite = Math.min(400, Math.max(1, opcoes.limite ?? 200));
  const { data: canais, error: eC } = await sb.from('mkt_anuncio_canais').select('id, nome').eq('confere_link', true);
  if (eC) throw eC;
  const nomeCanal = new Map((canais || []).map((c) => [c.id as string, c.nome as string]));
  if (!nomeCanal.size) return 'nenhum canal com conferência de link';
  const ontem = new Date(Date.now() - 20 * 36e5).toISOString();
  const { data, error } = await sb.from('mkt_anuncios')
    .select('id, codigo, maquina_id, canal_id, link, dono_id, status, avisado_remocao_em, link_fora_vezes')
    .in('canal_id', [...nomeCanal.keys()]).in('status', ['ativo', 'pausado']).not('link', 'is', null)
    .or(`link_conferido_em.is.null,link_conferido_em.lt.${ontem}`)
    .order('link_conferido_em', { ascending: true, nullsFirst: true }).limit(limite);
  if (error) { if (migrationFaltou(error) || (error as { code?: string }).code === '42703') return 'pulado: falta aplicar sql/marketing-anuncios-robos.sql'; throw error; }
  const lista = (data || []) as { id: string; codigo: string; maquina_id: string; canal_id: string; link: string; dono_id: string | null; status: string; avisado_remocao_em: string | null; link_fora_vezes: number }[];
  const { data: nomes } = await sb.from('mkt_anuncio_maquinas').select('id, nome').in('id', [...new Set(lista.map((a) => a.maquina_id))]);
  const nomeMaquina = new Map((nomes || []).map((m) => [m.id as string, m.nome as string]));

  const conta = { no_ar: 0, fora: 0, incerto: 0, expirados: 0, removidos: 0 };
  for (const a of lista) {
    const resp = await abrirLink(a.link);
    const { situacao, motivo } = situacaoDoLink(a.canal_id, a.link, resp);
    const { foraVezes, agir } = decidirLink(situacao, motivo, a.link_fora_vezes || 0);
    conta[situacao]++;
    const agora = new Date().toISOString();
    const mudar: Record<string, unknown> = { link_conferido_em: agora, link_situacao: situacao, link_detalhe: motivo.slice(0, 300), link_fora_vezes: foraVezes };
    const onde = nomeCanal.get(a.canal_id) || a.canal_id;
    const nome = nomeMaquina.get(a.maquina_id) || 'Máquina';
    if (agir) {
      if (a.avisado_remocao_em) {
        Object.assign(mudar, { status: 'removido', removido_em: agora, removido_por: 'Robô (link fora do ar)' });
        conta.removidos++;
        await evento(a.id, a.maquina_id, 'remover', `${a.codigo}: remoção confirmada pelo robô (${motivo})`, 'Robô dos links');
      } else {
        Object.assign(mudar, { status: 'expirado' });
        conta.expirados++;
        await evento(a.id, a.maquina_id, 'expirado', `${a.codigo}: o link saiu do ar (${motivo})`, 'Robô dos links');
        await sino([a.dono_id || ''], `Anúncio fora do ar: ${nome}`, `${a.codigo} em ${onde}: ${motivo}. Anuncie de novo e cole o link novo (ou marque como removido).`, '/anuncios');
      }
    }
    const { error: eU } = await sb.from('mkt_anuncios').update(mudar).eq('id', a.id);
    if (eU) console.warn('[anuncios] link:', eU.message);
    await espera(1500);
  }
  return `${lista.length} links conferidos · ${conta.no_ar} no ar · ${conta.fora} fora · ${conta.incerto} sem conseguir abrir · ${conta.expirados} expirados · ${conta.removidos} remoções confirmadas`;
}

// ------------------------------------------------------------------ Fase 2: resumo da manhã

/**
 * Tarefa 'marketing-anuncios-resumo' (diária, 07:15): um sino por pessoa com as tarefas de hoje
 * ("2 para tirar do ar · 3 para renovar"). Uma vez por pessoa por dia. Quem saiu da empresa não recebe.
 */
export async function roboResumo(): Promise<string> {
  const dados = await lerDados();
  if (dados.migracaoFaltando) return 'pulado: falta aplicar sql/marketing-anuncios.sql';
  const ctx = { maquinas: dados.maquinas, anuncios: dados.anuncios, canais: dados.canais, meta: dados.meta, hoje: dados.hoje, limites: dados.limites };
  const tarefas = tarefasDoDia(ctx);
  const resumoPara = dados.config.resumo_para.length ? dados.config.resumo_para : dados.config.avisar_remocao;
  const porPessoa = tarefasPorPessoa(tarefas, { resumoPara, responsavelUsado: dados.config.responsavel_usado_id });
  const ativo = new Map(dados.usuarios.map((u) => [u.id, u.ativo]));
  const geral = new Set(resumoPara);
  const dia = hojeSP();
  let enviados = 0, jaTinha = 0;
  for (const [id, lista] of porPessoa) {
    if (ativo.get(id) === false || !lista.length) continue;
    const pv = await primeiraVez(`resumo:${dia}:${id}`);
    if (pv === null) return 'pulado: falta aplicar sql/marketing-anuncios-robos.sql';
    if (!pv) { jaTinha++; continue; }
    const texto = textoResumo(lista);
    const link = geral.has(id) || id === dados.config.responsavel_usado_id ? '/marketing/anuncios' : '/anuncios';
    enviados += await sino([id], `Anúncios de hoje: ${lista.length} tarefa${lista.length === 1 ? '' : 's'}`, texto, link);
  }
  const semDono = tarefas.filter((t) => !t.donoId).length;
  return `${tarefas.length} tarefas · ${enviados} resumos enviados${jaTinha ? ` · ${jaTinha} já enviados hoje` : ''}${semDono && !resumoPara.length ? ' · ⚠️ ninguém configurado para as tarefas gerais' : ''}`;
}
