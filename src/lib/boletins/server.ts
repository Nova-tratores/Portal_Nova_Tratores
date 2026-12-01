// Boletins das fábricas — banco, arquivo (bucket privado), leitura do PDF e IA.
// Regras puras em ./regras.ts. Migration: sql/boletins-fabrica.sql (sem ela as rotas respondem 503).
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import Anthropic from '@anthropic-ai/sdk';
import { registrarAuditLog } from '@/lib/server/audit-notify';
import { notificarUsuarios } from '@/lib/faturamento/alerta-ti';
import {
  lerBoletim, textoBusca, tratoresDoBoletim, dataISO, semAcento, temListaDeTratores,
  type TipoBoletim, type StatusTrator, type TratorBase,
} from './regras';

// linha crua do banco (as colunas variam por consulta)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Linha = Record<string, any>;

export const BUCKET = 'boletins';
export const MSG_MIGRACAO = 'Falta aplicar sql/boletins-fabrica.sql no banco.';

export class ErroBoletim extends Error {
  constructor(msg: string, public status = 400, public extra: Record<string, unknown> = {}) { super(msg); }
}

function faltaTabela(e: { code?: string; message?: string } | null): boolean {
  return !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));
}
function checar(e: { code?: string; message?: string } | null) {
  if (!e) return;
  if (faltaTabela(e)) throw new ErroBoletim(MSG_MIGRACAO, 503, { migracaoFaltando: true });
  throw new ErroBoletim(e.message || 'erro no banco', 500);
}

export interface Autor { id: string; nome?: string; email?: string }
const nomeDe = (a: Autor) => a.nome || a.email || 'usuário';

const COLS_LISTA = 'id, fabrica, serie, numero, data_emissao, referencia, areas, modelos, modelos_texto, tipo, exige_acao, acao, resumo, validade_ate, chassi_corte, chassi_afetados, chassi_inclusivo, chassi_trecho, pecas, arquivo_nome, anexos, complementa_id, status, origem, criado_por_nome, criado_em, publicado_por_nome, publicado_em';

// ── PDF → texto ──────────────────────────────────────────────────────────────

export async function textoDoPdf(bytes: Uint8Array): Promise<string> {
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    // cópia: o pdfjs "consome" o buffer que recebe, e os mesmos bytes ainda vão para o storage
    const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
    let t = '';
    try {
      for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
        const tc = await (await doc.getPage(i)).getTextContent();
        t += tc.items.map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : '')).join('') + '\n';
      }
    } finally {
      try { await doc.destroy(); } catch { /* */ }
    }
    return t.slice(0, 120000);
  } catch {
    return '';
  }
}

// Resumo pelo Claude (pedido do usuário, 01/12/2026). Chave: ANTHROPIC_API_KEY.
export const MODELO_RESUMO = process.env.BOLETINS_IA_MODELO || 'claude-opus-5-5';
export const iaResumoConfigurada = () => !!process.env.ANTHROPIC_API_KEY;
let claude: Anthropic | null = null;

const INSTRUCOES_RESUMO =
  'Você lê boletins técnicos de fábricas de tratores e implementos para a Nova Tratores, uma concessionária. ' +
  'Escreva em português simples, para técnicos e atendentes do pós-vendas.\n' +
  '- resumo: 2 a 3 frases dizendo o que o boletim comunica.\n' +
  '- acao: o que a concessionária precisa FAZER, com modelos, chassis, prazos e códigos de peça quando o boletim trouxer ' +
  '(ex.: "Reapertar os parafusos do eixo dianteiro em todos os 6065 e 6075 nacionais com chassi inferior a MDI07502TM0001744"). ' +
  'Seja direto: no máximo 5 frases curtas. Não copie o passo a passo, torques nem listas de peças; quando houver procedimento, ' +
  'termine com "Procedimento completo no PDF." Deixe vazio quando o boletim for só informativo.\n' +
  'Use apenas o que está no texto. Não invente números, datas, códigos nem chassis.';

const ESQUEMA_RESUMO = {
  type: 'object',
  properties: { resumo: { type: 'string' }, acao: { type: 'string' } },
  required: ['resumo', 'acao'],
  additionalProperties: false,
} as const;

/** Resumo de 2–3 frases e o que a Nova precisa fazer. Sem chave, recusa ou erro = vazio (a pessoa escreve). */
export async function resumirComIA(texto: string, tipo: TipoBoletim): Promise<{ resumo: string; acao: string }> {
  if (!iaResumoConfigurada() || texto.trim().length < 80) return { resumo: '', acao: '' };
  try {
    if (!claude) claude = new Anthropic({ timeout: 90_000, maxRetries: 2 });
    const resp = await claude.beta.messages.create({
      model: MODELO_RESUMO,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA_RESUMO } },
      system: INSTRUCOES_RESUMO,
      messages: [{ role: 'user', content: `Tipo provável: ${tipo}\n\nTexto do boletim:\n${texto}` }],
    });
    if (resp.stop_reason !== 'end_turn') return { resumo: '', acao: '' };
    const txt = resp.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const j = JSON.parse(txt) as { resumo?: string; acao?: string };
    return { resumo: String(j.resumo || '').trim().slice(0, 1200), acao: String(j.acao || '').trim().slice(0, 1500) };
  } catch (e) {
    console.warn('[boletins] resumo IA:', e instanceof Error ? e.message : e);
    return { resumo: '', acao: '' };
  }
}

/** Botão "Gerar resumo com IA" da conferência: devolve o texto (não grava; quem confere revisa e salva). */
export async function sugerirResumo(id: string): Promise<{ resumo: string; acao: string }> {
  if (!iaResumoConfigurada()) throw new ErroBoletim('O Claude não está configurado neste servidor (falta ANTHROPIC_API_KEY).', 503);
  const { data, error } = await sb.from('boletins').select('texto, tipo').eq('id', id).maybeSingle();
  checar(error);
  if (!data) throw new ErroBoletim('Boletim não encontrado', 404);
  if (!String(data.texto || '').trim()) throw new ErroBoletim('Este PDF não tem texto legível (é imagem). Escreva o resumo à mão.', 422);
  const r = await resumirComIA(String(data.texto), data.tipo as TipoBoletim);
  if (!r.resumo) throw new ErroBoletim('A IA não respondeu agora. Tente de novo em instantes.', 502);
  return r;
}

// ── fábricas = marcas do catálogo ────────────────────────────────────────────

export async function fabricasDoCatalogo(): Promise<string[]> {
  const { data } = await sb.from('catalogo_modelos').select('marca');
  const set = new Set<string>();
  for (const r of (data || []) as { marca: string | null }[]) if (r.marca?.trim()) set.add(r.marca.trim());
  if (!set.size) set.add('Mahindra');
  return [...set].sort((a, b) => (a === 'Mahindra' ? -1 : b === 'Mahindra' ? 1 : a.localeCompare(b, 'pt-BR')));
}

// ── leitura ──────────────────────────────────────────────────────────────────

export async function listarBoletins(opts: { incluirRascunhos: boolean; busca?: string }) {
  let q = sb.from('boletins').select(COLS_LISTA).neq('status', 'arquivado').order('data_emissao', { ascending: false, nullsFirst: false }).limit(2000);
  if (!opts.incluirRascunhos) q = q.eq('status', 'publicado');
  for (const palavra of textoBusca(opts.busca || '').split(' ').filter((p) => p.length >= 2).slice(0, 6)) {
    q = q.ilike('texto_busca', `%${palavra.replace(/[%_,()]/g, ' ')}%`);
  }
  const { data, error } = await q;
  checar(error);
  return data || [];
}

export async function obterBoletim(id: string) {
  const { data, error } = await sb.from('boletins').select(`${COLS_LISTA}, arquivo_path`).eq('id', id).maybeSingle();
  checar(error);
  if (!data) throw new ErroBoletim('Boletim não encontrado', 404);
  return data as Linha;
}

/** arquivo do boletim (anexo = índice em anexos[]) */
export async function baixarArquivo(id: string, anexo: number | null): Promise<{ bytes: ArrayBuffer; nome: string; tipo: string }> {
  const b = await obterBoletim(id);
  const alvo = anexo == null ? { path: b.arquivo_path, nome: b.arquivo_nome } : (b.anexos || [])[anexo];
  if (!alvo?.path) throw new ErroBoletim('Arquivo não encontrado', 404);
  const { data, error } = await sb.storage.from(BUCKET).download(alvo.path);
  if (error || !data) throw new ErroBoletim('Não foi possível abrir o arquivo', 404);
  return { bytes: await data.arrayBuffer(), nome: alvo.nome || 'boletim.pdf', tipo: data.type || 'application/pdf' };
}

// ── criar a partir do arquivo ────────────────────────────────────────────────

function slug(s: string) {
  return semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'outro';
}

export async function subirArquivo(fabrica: string, nome: string, bytes: Uint8Array, mime: string): Promise<string> {
  const ext = (nome.match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'pdf').toLowerCase();
  const path = `${slug(fabrica)}/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: mime || 'application/pdf', upsert: false });
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new ErroBoletim(MSG_MIGRACAO, 503, { migracaoFaltando: true });
    throw new ErroBoletim(`Não foi possível guardar o arquivo: ${error.message}`, 500);
  }
  return path;
}

export async function criarDeArquivo(p: {
  fabrica: string; nome: string; bytes: Uint8Array; mime: string; autor: Autor;
  origem?: 'manual' | 'importacao'; anexos?: { nome: string; path: string; tipo: string }[]; usarIA?: boolean;
  /** campos que o PDF não trouxe (ex.: data da planilha antiga) — só preenche o que ficou vazio */
  preencher?: Record<string, unknown>;
  /** número escolhido por fora (ex.: dois documentos com o mesmo número na pasta antiga) */
  numero?: string;
}) {
  const texto = /pdf/i.test(p.mime) || /\.pdf$/i.test(p.nome) ? await textoDoPdf(p.bytes) : '';
  const c = lerBoletim(texto, p.nome);
  if (p.numero) c.numero = p.numero;

  if (c.numero) {
    const { data: dup, error } = await sb.from('boletins').select('id, status').ilike('fabrica', p.fabrica).eq('numero', c.numero).neq('status', 'arquivado').maybeSingle();
    checar(error);
    if (dup) throw new ErroBoletim(`O ${c.numero} da ${p.fabrica} já está no arquivo.`, 409, { duplicado: dup.id });
  }

  const ia = p.usarIA === false ? { resumo: '', acao: '' } : await resumirComIA(texto, c.tipo);
  const path = await subirArquivo(p.fabrica, p.nome, p.bytes, p.mime);
  const linha = {
    fabrica: p.fabrica,
    serie: c.serie, numero: c.numero, data_emissao: c.data_emissao, referencia: c.referencia,
    areas: c.areas, modelos: c.modelos, modelos_texto: c.modelos_texto, tipo: c.tipo, exige_acao: c.exige_acao,
    acao: ia.acao || null, resumo: ia.resumo || (c.descricao ? c.descricao.slice(0, 400) : null),
    validade_ate: c.validade_ate, chassi_corte: c.chassi_corte, chassi_afetados: c.chassi_afetados,
    chassi_inclusivo: c.chassi_inclusivo, chassi_trecho: c.chassi_trecho, pecas: c.pecas,
    texto, texto_busca: textoBusca(c.numero, c.referencia, c.modelos_texto, texto),
    arquivo_path: path, arquivo_nome: p.nome, anexos: p.anexos || [],
    status: 'rascunho', origem: p.origem || 'manual',
    criado_por: p.autor.id, criado_por_nome: nomeDe(p.autor),
  };
  const l = linha as Record<string, unknown>;
  for (const [k, v] of Object.entries(p.preencher || {})) if (l[k] == null || l[k] === '') l[k] = v;
  const { data, error } = await sb.from('boletins').insert(linha).select(COLS_LISTA).single();
  if (error) {
    await sb.storage.from(BUCKET).remove([path]);
    checar(error);
  }
  await registrarAuditLog({
    userId: p.autor.id, userName: nomeDe(p.autor), sistema: 'boletins', acao: 'boletim_criado',
    entidade: 'boletim', entidadeId: data!.id, entidadeLabel: `${p.fabrica} ${c.numero || p.nome}`, detalhes: { origem: linha.origem },
  });
  if (linha.origem === 'manual') await avisarConferentes(data!.id, `${p.fabrica} ${c.numero || ''}`.trim(), c.referencia, p.autor.id);
  return data;
}

/** Quem confere: quem tem boletins:publicar; sem ninguém, o José Ortiz (decisão de 01/12/2026). */
async function avisarConferentes(id: string, titulo: string, referencia: string, menos: string) {
  try {
    const { data } = await sb.from('portal_permissoes').select('user_id').contains('modulos_permitidos', ['boletins:publicar']);
    let ids = ((data || []) as { user_id: string }[]).map((r) => r.user_id);
    if (!ids.length) {
      const { data: jo } = await sb.from('financeiro_usu').select('id').eq('nome', 'José Ortiz').limit(1);
      ids = ((jo || []) as { id: string }[]).map((r) => r.id);
    }
    await notificarUsuarios(ids.filter((x) => x !== menos), {
      titulo: `Boletim para conferir: ${titulo}`,
      descricao: referencia || 'Boletim novo lido do PDF — confira e publique.',
      link: `/boletins?aba=conferir&id=${id}`,
    });
  } catch { /* aviso nunca derruba o cadastro */ }
}

// ── editar / publicar ────────────────────────────────────────────────────────

const EDITAVEIS = [
  'fabrica', 'serie', 'numero', 'data_emissao', 'referencia', 'areas', 'modelos', 'modelos_texto', 'tipo', 'exige_acao',
  'acao', 'resumo', 'validade_ate', 'chassi_corte', 'chassi_afetados', 'chassi_inclusivo', 'pecas', 'complementa_id',
] as const;

export async function atualizarBoletim(id: string, corpo: Record<string, unknown>, autor: Autor) {
  const antes = await obterBoletim(id);
  const patch: Record<string, unknown> = {};
  for (const k of EDITAVEIS) if (k in corpo) patch[k] = corpo[k] === '' ? null : corpo[k];
  if (typeof patch.numero === 'string') patch.numero = patch.numero.trim().toUpperCase() || null;
  if (typeof patch.chassi_corte === 'string') patch.chassi_corte = patch.chassi_corte.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || null;
  if (patch.referencia === null) patch.referencia = '';
  const novoStatus = corpo.status as string | undefined;
  if (novoStatus && ['rascunho', 'publicado', 'arquivado'].includes(novoStatus) && novoStatus !== antes.status) {
    patch.status = novoStatus;
    if (novoStatus === 'publicado') {
      const final = { ...antes, ...patch };
      if (!String(final.referencia || '').trim()) throw new ErroBoletim('Preencha a referência antes de publicar.');
      if (!final.data_emissao) throw new ErroBoletim('Preencha a data do boletim antes de publicar.');
      patch.publicado_por = autor.id; patch.publicado_por_nome = nomeDe(autor); patch.publicado_em = new Date().toISOString();
    }
  }
  if (!Object.keys(patch).length) return antes;
  patch.atualizado_em = new Date().toISOString();
  if ('numero' in patch || 'referencia' in patch || 'modelos_texto' in patch) {
    const { data: t } = await sb.from('boletins').select('texto').eq('id', id).single();
    const f = { ...antes, ...patch } as Linha;
    patch.texto_busca = textoBusca(f.numero, f.referencia, f.modelos_texto, (t as { texto?: string } | null)?.texto);
  }
  const { data, error } = await sb.from('boletins').update(patch).eq('id', id).select(COLS_LISTA).single();
  if (error?.code === '23505') throw new ErroBoletim(`Já existe o ${patch.numero} dessa fábrica no arquivo.`, 409);
  checar(error);
  await registrarAuditLog({
    userId: autor.id, userName: nomeDe(autor), sistema: 'boletins',
    acao: patch.status === 'publicado' ? 'boletim_publicado' : patch.status === 'arquivado' ? 'boletim_arquivado' : 'boletim_editado',
    entidade: 'boletim', entidadeId: id, entidadeLabel: `${data!.fabrica} ${data!.numero || ''}`.trim(),
    detalhes: { campos: Object.keys(patch).filter((k) => !['atualizado_em', 'texto_busca'].includes(k)) },
  });
  return data;
}

export async function anexarArquivo(id: string, nome: string, bytes: Uint8Array, mime: string, autor: Autor) {
  const b = await obterBoletim(id);
  const path = await subirArquivo(b.fabrica, nome, bytes, mime);
  const anexos = [...(b.anexos || []), { nome, path, tipo: mime }];
  const { error } = await sb.from('boletins').update({ anexos, atualizado_em: new Date().toISOString() }).eq('id', id);
  checar(error);
  await registrarAuditLog({ userId: autor.id, userName: nomeDe(autor), sistema: 'boletins', acao: 'boletim_anexo', entidade: 'boletim', entidadeId: id, entidadeLabel: nome });
  return anexos;
}

// ── tratores da campanha ─────────────────────────────────────────────────────

async function todosTratores(): Promise<TratorBase[]> {
  const out: TratorBase[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('tratores').select('Chassis, Modelo, Cliente, Cidade, Entrega').range(de, de + 999);
    if (error) throw new ErroBoletim(`Não foi possível ler o controle de revisões: ${error.message}`, 500);
    for (const r of (data || []) as Linha[]) {
      if (!r.Chassis) continue;
      out.push({ chassi: String(r.Chassis).trim(), modelo: String(r.Modelo ?? ''), cliente: String(r.Cliente || ''), cidade: String(r.Cidade || ''), entrega: dataISO(r.Entrega) });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function tratoresDaCampanha(id: string) {
  const b = await obterBoletim(id);
  const lista = tratoresDoBoletim(await todosTratores(), {
    modelos: b.modelos || [], chassi_corte: b.chassi_corte, chassi_afetados: b.chassi_afetados || 'antes', chassi_inclusivo: b.chassi_inclusivo ?? true,
  });
  const { data, error } = await sb.from('boletins_tratores').select('chassi, status, os, obs, atualizado_por_nome, atualizado_em').eq('boletim_id', id);
  checar(error);
  const marcas = new Map(((data || []) as Linha[]).map((r) => [r.chassi, r]));
  const tratores = lista.map((t) => {
    const m = marcas.get(t.chassi);
    return { ...t, status: (m?.status || 'pendente') as StatusTrator, os: m?.os || '', obs: m?.obs || '', marcado_por: m?.atualizado_por_nome || '', marcado_em: m?.atualizado_em || '' };
  });
  return {
    tratores,
    contagem: {
      total: tratores.length,
      pendentes: tratores.filter((t) => t.status === 'pendente').length,
      feitos: tratores.filter((t) => t.status === 'feito').length,
      nao_se_aplica: tratores.filter((t) => t.status === 'nao_se_aplica').length,
      conferir: tratores.filter((t) => t.situacao === 'conferir' && t.status === 'pendente').length,
    },
  };
}

export async function marcarTrator(id: string, p: { chassi: string; status: StatusTrator; os?: string; obs?: string }, autor: Autor) {
  if (!['pendente', 'feito', 'nao_se_aplica'].includes(p.status)) throw new ErroBoletim('Situação inválida');
  if (p.status === 'nao_se_aplica' && !String(p.obs || '').trim()) throw new ErroBoletim('Diga por que não se aplica.');
  const { error } = await sb.from('boletins_tratores').upsert({
    boletim_id: id, chassi: p.chassi, status: p.status, os: p.os?.trim() || null, obs: p.obs?.trim() || null,
    atualizado_por: autor.id, atualizado_por_nome: nomeDe(autor), atualizado_em: new Date().toISOString(),
  });
  checar(error);
  await registrarAuditLog({
    userId: autor.id, userName: nomeDe(autor), sistema: 'boletins', acao: 'campanha_trator',
    entidade: 'boletim', entidadeId: id, entidadeLabel: p.chassi, detalhes: { status: p.status, os: p.os || null },
  });
}

/** contagem de pendentes por boletim (lista "Campanhas") */
export async function resumoCampanhas() {
  const { data, error } = await sb.from('boletins').select(COLS_LISTA).eq('status', 'publicado').eq('exige_acao', true).order('data_emissao', { ascending: false });
  checar(error);
  const tratores = await todosTratores();
  const { data: marcas } = await sb.from('boletins_tratores').select('boletim_id, chassi, status');
  const porBoletim = new Map<string, Map<string, string>>();
  for (const m of (marcas || []) as { boletim_id: string; chassi: string; status: string }[]) {
    if (!porBoletim.has(m.boletim_id)) porBoletim.set(m.boletim_id, new Map());
    porBoletim.get(m.boletim_id)!.set(m.chassi, m.status);
  }
  return ((data || []) as Linha[]).filter((b) => temListaDeTratores(b as { tipo: string; exige_acao: boolean; modelos: string[] })).map((b) => {
    const lista = tratoresDoBoletim(tratores, { modelos: b.modelos || [], chassi_corte: b.chassi_corte, chassi_afetados: b.chassi_afetados, chassi_inclusivo: b.chassi_inclusivo });
    const st = porBoletim.get(b.id) || new Map();
    const pend = lista.filter((t) => (st.get(t.chassi) || 'pendente') === 'pendente').length;
    return { ...b, total: lista.length, pendentes: pend, feitos: lista.filter((t) => st.get(t.chassi) === 'feito').length };
  });
}
