// Pedido de proposta feito pelo vendedor no app (tabela proposta_pedidos —
// sql/propostas-melhorias-2026-12.sql). Só o portal (service role) mexe aqui.
//   app   -> criarPedido / pedidosDoVendedor / catalogoParaPedido
//   portal-> listarPedidos / abrirPedido (liga à proposta + PDF + aviso) / guardarPdf / cancelarPedido
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import { enviarPushVendedor } from '@/lib/vendas-app/push-server';
import { buscarProdutosEnriquecidos } from '@/lib/visual-estoque/data';

const TAB = 'proposta_pedidos';
const BUCKET = 'propostas-pdf';
const LINK_DIAS = 30;
const STATUS_ABERTO = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO'];
const FAMILIAS_FORA = ['Peças', 'PEÇAS', 'Pecas'];

export const faltaTabela = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /proposta_pedidos/.test(e.message || ''));
export const MSG_SQL = 'Falta rodar sql/propostas-melhorias-2026-12.sql no Supabase.';

export interface PedidoNovo {
  cliente_nome: string; cliente_cidade?: string; cliente_telefone?: string;
  origem: 'estoque' | 'catalogo' | 'livre'; item_tipo?: string; item_marca?: string; item_modelo: string; item_ref?: string;
  qtd?: number; obs?: string;
}

const txt = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);

export function validarPedido(b: Partial<PedidoNovo>): { pedido?: PedidoNovo; erro?: string } {
  const cliente_nome = txt(b.cliente_nome, 160);
  const item_modelo = txt(b.item_modelo, 200);
  if (!cliente_nome) return { erro: 'Coloque o nome do cliente.' };
  if (!item_modelo) return { erro: 'Escolha ou escreva a máquina.' };
  const origem = (['estoque', 'catalogo', 'livre'] as const).includes(b.origem as never) ? b.origem! : 'livre';
  const qtd = Math.min(99, Math.max(1, Math.round(Number(b.qtd) || 1)));
  return {
    pedido: {
      cliente_nome, item_modelo, origem, qtd,
      cliente_cidade: txt(b.cliente_cidade, 120) || undefined,
      cliente_telefone: txt(b.cliente_telefone, 40) || undefined,
      item_tipo: txt(b.item_tipo, 60) || undefined,
      item_marca: txt(b.item_marca, 120) || undefined,
      item_ref: txt(b.item_ref, 80) || undefined,
      obs: txt(b.obs, 1000) || undefined,
    },
  };
}

export async function criarPedido(vendedorId: number, p: PedidoNovo) {
  const { data, error } = await sb.from(TAB).insert({ ...p, vendedor_id: vendedorId }).select('id').single();
  if (error) throw error;
  return data.id as number;
}

async function linkPdf(path: string | null) {
  if (!path) return null;
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, LINK_DIAS * 86400);
  return data?.signedUrl || null;
}

/** Situação para o vendedor: pedido -> proposta aberta -> vendida/perdida (pela proposta). */
function situacao(status: string, propStatus: string | null) {
  if (status === 'cancelado') return 'cancelado';
  if (status === 'pedido') return 'pedido';
  if (propStatus === 'Concluida-Vendido') return 'vendida';
  if (propStatus === 'Concluida- Não vendido.') return 'perdida';
  if (propStatus && !STATUS_ABERTO.includes(propStatus)) return 'concluida';
  return 'aberta';
}

async function comPropostas<T extends { proposta_id: number | null }>(linhas: T[]) {
  const ids = linhas.map((l) => l.proposta_id).filter((x): x is number => !!x);
  const mapa = new Map<number, { status: string; Valor_Total: string | null; deleted_at: string | null }>();
  if (ids.length) {
    const { data } = await sb.from('Formulario').select('id, status, "Valor_Total", deleted_at').in('id', ids);
    for (const f of data || []) mapa.set(Number(f.id), f);
  }
  return linhas.map((l) => {
    const f = l.proposta_id ? mapa.get(l.proposta_id) : undefined;
    return { ...l, proposta_status: f && !f.deleted_at ? f.status : null, proposta_valor: f?.Valor_Total ?? null };
  });
}

export async function pedidosDoVendedor(vendedorId: number) {
  const { data, error } = await sb.from(TAB).select('*').eq('vendedor_id', vendedorId).order('criado_em', { ascending: false }).limit(60);
  if (error) throw error;
  const linhas = await comPropostas(data || []);
  return Promise.all(linhas.map(async (l) => ({
    id: l.id, criado_em: l.criado_em, cliente_nome: l.cliente_nome, cliente_cidade: l.cliente_cidade,
    item_marca: l.item_marca, item_modelo: l.item_modelo, qtd: l.qtd, obs: l.obs, origem: l.origem,
    proposta_id: l.proposta_id, proposta_valor: l.proposta_valor, aberta_em: l.aberta_em, cancelado_motivo: l.cancelado_motivo,
    situacao: situacao(l.status, l.proposta_status),
    pdf: l.status === 'aberta' ? await linkPdf(l.pdf_path) : null,
  })));
}

export async function listarPedidos() {
  const { data, error } = await sb.from(TAB).select('*').order('criado_em', { ascending: false }).limit(300);
  if (error) throw error;
  const vids = [...new Set((data || []).map((p) => p.vendedor_id).filter(Boolean))];
  const nomes = new Map<number, string>();
  if (vids.length) {
    const { data: v } = await sb.from('vendedores').select('id, nome').in('id', vids);
    for (const x of v || []) nomes.set(Number(x.id), String(x.nome || ''));
  }
  const linhas = await comPropostas(data || []);
  return linhas.map((l) => ({ ...l, vendedor_nome: l.vendedor_id ? nomes.get(l.vendedor_id) || '' : '', situacao: situacao(l.status, l.proposta_status) }));
}

/** O que o vendedor pode escolher: máquinas em estoque (Omie) + modelos cadastrados nas propostas. */
export async function catalogoParaPedido() {
  const [produtos, tratores, implementos, autos] = await Promise.all([
    buscarProdutosEnriquecidos().catch(() => []),
    sb.from('cad_trator').select('id, marca, modelo').then((r) => r.data || []),
    sb.from('Equipamentos').select('id, marca, modelo').then((r) => r.data || []),
    sb.from('cad_autopropelido').select('id, marca, modelo').then((r) => r.data || []),
  ]);
  // estoque: agrupa por descrição (várias unidades iguais viram 1 linha com a quantidade)
  const grupos = new Map<string, { ref: string; descricao: string; marca: string; familia: string; qtd: number; imagem: string }>();
  for (const p of produtos) {
    if (!(p.estoque > 0) || p.inativo || p.arquivado || FAMILIAS_FORA.includes(p.familia_nome)) continue;
    const k = `${p.marca}|${p.descricao}`;
    const g = grupos.get(k);
    if (g) g.qtd += p.estoque;
    else grupos.set(k, { ref: String(p.codigo_produto), descricao: p.descricao, marca: p.marca, familia: p.familia_nome, qtd: p.estoque, imagem: p.imagem_url });
  }
  const cat = (tipo: string, l: { id: number; marca: string | null; modelo: string | null }[]) =>
    l.filter((x) => x.modelo).map((x) => ({ tipo, ref: String(x.id), marca: x.marca || '', modelo: x.modelo || '' }));
  return {
    estoque: [...grupos.values()].sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR')),
    catalogo: [...cat('trator', tratores), ...cat('implemento', implementos), ...cat('autopropelido', autos)]
      .sort((a, b) => `${a.marca} ${a.modelo}`.localeCompare(`${b.marca} ${b.modelo}`, 'pt-BR')),
  };
}

async function subirPdf(propostaId: number, pdf: Blob) {
  await sb.storage.createBucket(BUCKET, { public: false }).catch(() => null);
  const caminho = `${propostaId}/vendedor-${propostaId}-${Date.now()}.pdf`;
  const up = await sb.storage.from(BUCKET).upload(caminho, pdf, { contentType: 'application/pdf' });
  if (up.error) throw new Error('Não consegui guardar o PDF: ' + up.error.message);
  return caminho;
}

async function avisar(vendedorId: number | null, titulo: string, corpo: string, quem: string) {
  if (!vendedorId) return;
  await sb.from('mensagens_vendedor').insert({ vendedor_id: vendedorId, titulo, corpo, created_by: quem, link: '/pedidos-proposta' })
    .then((r) => (r.error && /link/.test(r.error.message) ? sb.from('mensagens_vendedor').insert({ vendedor_id: vendedorId, titulo, corpo, created_by: quem }) : r));
  await enviarPushVendedor(vendedorId, { titulo, corpo, link: '/pedidos-proposta', tag: `pedido-prop:${titulo}` }).catch(() => null);
}

/** Liga o pedido à proposta recém-criada, guarda o PDF e avisa o vendedor. */
export async function abrirPedido(pedidoId: number, propostaId: number, pdf: Blob | null, quem: string) {
  const { data: p, error } = await sb.from(TAB).select('*').eq('id', pedidoId).maybeSingle();
  if (error) throw error;
  if (!p) throw new Error('Pedido não encontrado');
  const pdf_path = pdf ? await subirPdf(propostaId, pdf) : p.pdf_path;
  const agora = new Date().toISOString();
  const up = await sb.from(TAB).update({ status: 'aberta', proposta_id: propostaId, pdf_path, aberta_por: quem, aberta_em: agora, atualizado_em: agora }).eq('id', pedidoId);
  if (up.error) throw up.error;
  await avisar(p.vendedor_id, `Proposta aberta: nº ${propostaId}`, `${p.cliente_nome} · ${[p.item_marca, p.item_modelo].filter(Boolean).join(' ')}\nO PDF já está em Pedidos de proposta.`, quem);
}

/** Proposta ligada a pedido foi salva de novo: troca o PDF que o vendedor vê. */
export async function guardarPdf(propostaId: number, pdf: Blob) {
  const { data } = await sb.from(TAB).select('id, pdf_path').eq('proposta_id', propostaId).eq('status', 'aberta');
  if (!data?.length) return { ligados: 0 };
  const pdf_path = await subirPdf(propostaId, pdf);
  await sb.from(TAB).update({ pdf_path, atualizado_em: new Date().toISOString() }).in('id', data.map((d) => d.id));
  const velhos = data.map((d) => d.pdf_path).filter((x): x is string => !!x && x !== pdf_path);
  if (velhos.length) await sb.storage.from(BUCKET).remove(velhos).catch(() => null);
  return { ligados: data.length };
}

export async function cancelarPedido(pedidoId: number, motivo: string, quem: string) {
  const { data: p } = await sb.from(TAB).select('*').eq('id', pedidoId).maybeSingle();
  if (!p) throw new Error('Pedido não encontrado');
  const { error } = await sb.from(TAB).update({ status: 'cancelado', cancelado_motivo: motivo || null, atualizado_em: new Date().toISOString() }).eq('id', pedidoId);
  if (error) throw error;
  await avisar(p.vendedor_id, 'Pedido de proposta não atendido', `${p.cliente_nome} · ${p.item_modelo}${motivo ? `\nMotivo: ${motivo}` : ''}`, quem);
}
