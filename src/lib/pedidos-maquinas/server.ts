// Pedido de Máquinas — acesso ao banco (service role). Só servidor.
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { protegerRota, type UsuarioRota } from '@/lib/ajustes/permissao-server';
import {
  arrumarParcelas, totalItens, categoriaDosItens, CATEGORIA_TRATOR, CATEGORIA_IMPLEMENTO,
  type ItemPedidoMaquina, type ParcelaPedidoMaquina,
} from './regras';

export const MODULO = 'pedidos-maquinas';

export const T = {
  pedidos: 'pedidos_maquinas',
  itens: 'pedidos_maquinas_itens',
  parcelas: 'pedidos_maquinas_parcelas',
  logs: 'pedidos_maquinas_logs',
  hist: 'pedidos_maquinas_status_hist',
} as const;

export class ErroPedido extends Error {
  constructor(public status: number, msg: string, public extra?: Record<string, unknown>) { super(msg); }
}

export function faltaTabela(e: { code?: string; message?: string } | null | undefined): boolean {
  return !!e && (e.code === '42P01' || e.code === 'PGRST205' || /relation .* does not exist|Could not find the table/i.test(e.message || ''));
}

export const MSG_MIGRACAO = 'Falta aplicar sql/pedidos-maquinas.sql no Supabase.';

export function respostaErro(e: unknown, onde: string): Response {
  if (e instanceof ErroPedido) {
    return Response.json({ error: e.message, ...(e.extra || {}) }, { status: e.status });
  }
  const err = e as { code?: string; message?: string };
  if (faltaTabela(err)) return Response.json({ error: MSG_MIGRACAO, migracaoFaltando: true }, { status: 503 });
  console.error(`[pedidos-maquinas] ${onde}:`, err?.message || e);
  return Response.json({ error: err?.message || 'Erro interno' }, { status: 500 });
}

/** Recusa da Omie (ErroPedido 422) ou erro inesperado ao enviar/faturar: fica no audit_log
 *  para a aba "Envios ao Omie" de /financeiro/notas. Erros de regra do portal (400/409) não entram. */
export async function registrarFalhaOmie(acao: 'enviar_erro' | 'faturar_erro', id: unknown, u: UsuarioRota, e: unknown): Promise<void> {
  if (e instanceof ErroPedido && e.status !== 422) return;
  if (!(e instanceof ErroPedido) && faltaTabela(e as { code?: string })) return;
  const { registrarAuditLog } = await import('@/lib/server/audit-notify');
  await registrarAuditLog({
    userId: u.id, userName: autor(u), sistema: MODULO, acao,
    entidade: 'pedido_maquina', entidadeId: String(id ?? ''), entidadeLabel: `Pedido de máquina ${id ?? ''}`,
    detalhes: { erro: e instanceof Error ? e.message : String(e) },
  });
}

/** Guarda: `acao` = ação do módulo (criar/editar/enviar_omie/faturar/...); sem ação = ver. */
export async function guardar(req: Request, acao?: string) {
  return protegerRota(req, [{ modulo: MODULO, ...(acao ? { acao } : {}) }]);
}

export function autor(u: UsuarioRota): string {
  return u.nome || u.email || u.id;
}

function ok<T>(r: { data: T; error: { code?: string; message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data;
}

export interface PedidoMaquina {
  id: number;
  id_pedido: string;
  status: string;
  status_desde: string | null;
  empresa: string;
  cliente: string | null;
  cliente_documento: string | null;
  cliente_cod_omie: number | null;
  vendedor_id: number | null;
  proposta_id: number | null;
  valor_total: number;
  previsao_faturamento: string | null;
  observacao: string | null;
  categoria_pedido: string | null;
  conta_corrente: string | null;
  cenario_fiscal: string | null;
  num_contrato: string | null;
  contato: string | null;
  dados_nf: string | null;
  consumo_final: boolean;
  departamentos: Array<{ codigo: string; perc: number }>;
  projeto: string | null;
  pedido_omie: string | null;
  omie_codigo_pedido: number | null;
  enviado_omie_em: string | null;
  nf_numero: string | null;
  faturado_omie_em: string | null;
  faturado_por: string | null;
  faturando_desde: string | null;
  motivo_cancelamento: string | null;
  criado_por: string | null;
  criado_em: string;
  atualizado_em: string;
}

export const CAMPOS_EDITAVEIS = [
  'cliente', 'cliente_documento', 'vendedor_id', 'previsao_faturamento', 'observacao', 'empresa',
  'categoria_pedido', 'conta_corrente', 'cenario_fiscal', 'num_contrato', 'contato', 'dados_nf',
  'consumo_final', 'departamentos', 'projeto',
] as const;

export async function lerPedido(id: number | string) {
  const col = typeof id === 'string' && /^PVM-/i.test(id) ? 'id_pedido' : 'id';
  const p = ok(await supabaseAdmin.from(T.pedidos).select('*').eq(col, col === 'id' ? Number(id) : String(id).toUpperCase()).maybeSingle()) as PedidoMaquina | null;
  if (!p) throw new ErroPedido(404, 'Pedido não encontrado.');
  return p;
}

/** Cadastro do cliente (espelho da Omie) pelo CPF/CNPJ — prefere a empresa do pedido. */
export interface CadastroCliente {
  razao_social: string | null; nome_fantasia: string | null; cnpj_cpf: string | null; inscricao_estadual: string | null;
  endereco: string | null; bairro: string | null; cidade: string | null; estado: string | null; cep: string | null;
  telefone: string | null; email: string | null; cod_cli: number | null; empresa: string | null;
}
function formatarDoc(d: string): string {
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  return d;
}
async function cadastroDoCliente(doc: string | null | undefined, empresa: string | null | undefined): Promise<CadastroCliente | null> {
  const d = String(doc || '').replace(/\D/g, '');
  if (d.length !== 11 && d.length !== 14) return null;
  const { data, error } = await supabaseAdmin.from('portal_nt_clientes_cadastro_omie')
    .select('cod_cli, empresa, razao_social, nome_fantasia, cnpj_cpf, inscricao_estadual, endereco, bairro, cidade, estado, cep, telefone, email')
    .in('cnpj_cpf', [formatarDoc(d), d]).limit(5);
  if (error || !data?.length) return null;
  const rows = data as CadastroCliente[];
  const castro = /castro/i.test(String(empresa || ''));
  return rows.find((r) => /castro/i.test(String(r.empresa || '')) === castro) || rows[0];
}

/** NF-e canceladas deste pedido (registro "NF-e … cancelada" do histórico, com nf/pedido/motivo). */
export interface NotaCancelada { nf: string; pedido_omie: string | null; motivo: string | null; em: string; por: string | null }
export function notasCanceladasDosLogs(logs: { acao: string; detalhes: unknown; criado_em: string; usuario: string | null }[]): NotaCancelada[] {
  const out: NotaCancelada[] = [];
  for (const l of logs) {
    if (!/^NF-e.*cancelada/i.test(l.acao || '')) continue;
    const d = (l.detalhes || {}) as { nf?: string | null; pedido_omie?: string | null; motivo?: string | null };
    const nf = String(d.nf || (l.acao.match(/NF-e\s+(\d+)/) || [])[1] || '').replace(/^0+/, '');
    if (!nf || out.some((x) => x.nf === nf)) continue;
    out.push({ nf, pedido_omie: d.pedido_omie ? String(d.pedido_omie).replace(/^0+/, '') : null, motivo: d.motivo || null, em: l.criado_em, por: l.usuario });
  }
  // Registro sem o nº da NF (a pessoa clicou depois da conferência automática) traz o motivo de verdade:
  // casa pelo pedido da Omie e troca o motivo automático pelo dela.
  for (const l of logs) {
    if (!/^NF-e.*cancelada/i.test(l.acao || '')) continue;
    const d = (l.detalhes || {}) as { nf?: string | null; pedido_omie?: string | null; motivo?: string | null };
    const ped = d.pedido_omie ? String(d.pedido_omie).replace(/^0+/, '') : '';
    if (d.nf || !ped || !d.motivo) continue;
    const alvo = out.find((x) => x.pedido_omie === ped);
    if (alvo && (!alvo.motivo || /direto na Omie/i.test(alvo.motivo))) { alvo.motivo = d.motivo; alvo.por = l.usuario; }
  }
  return out;
}

export async function lerCompleto(id: number | string) {
  const pedido = await lerPedido(id);
  const [itens, parcelas, logs, vendedor] = await Promise.all([
    supabaseAdmin.from(T.itens).select('*').eq('pedido_id', pedido.id).order('id'),
    supabaseAdmin.from(T.parcelas).select('*').eq('pedido_id', pedido.id).order('n'),
    supabaseAdmin.from(T.logs).select('*').eq('pedido_id', pedido.id).order('criado_em', { ascending: false }).limit(100),
    pedido.vendedor_id ? supabaseAdmin.from('vendedores').select('id, nome').eq('id', pedido.vendedor_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  let proposta: Record<string, unknown> | null = null;
  if (pedido.proposta_id) {
    const r = await supabaseAdmin.from('v_formulario')
      .select('id, "Cliente", "Modelo", "Marca", "Valor_Total", status, vendedor_nome, deleted_at')
      .eq('id', pedido.proposta_id).maybeSingle();
    proposta = (r.data as Record<string, unknown>) || { id: pedido.proposta_id, removida: true };
  }
  // Solicitações de Compras que apontam este pedido (a compra da máquina).
  const scsR = await supabaseAdmin.from('tickets')
    .select('id, numero, sc_etapa, payload')
    .eq('tipo', 'compras').eq('payload->>pedido_maquina_id', String(pedido.id))
    .order('created_at', { ascending: false });
  const solicitacoes = ((scsR.data || []) as { id: string; numero: number; sc_etapa: string; payload: Record<string, unknown> | null }[])
    .map((t) => ({ id: t.id, numero: t.numero, sc_etapa: t.sc_etapa, pc: (t.payload?.pedido_omie_numero as string) || null }));
  return {
    solicitacoes,
    notasCanceladas: notasCanceladasDosLogs((ok(logs) || []) as { acao: string; detalhes: unknown; criado_em: string; usuario: string | null }[]),
    clienteCadastro: await cadastroDoCliente(pedido.cliente_documento, pedido.empresa),
    pedido,
    itens: (ok(itens) || []) as (ItemPedidoMaquina & { id: number })[],
    parcelas: ((ok(parcelas) || []) as ParcelaPedidoMaquina[]).map((p) => ({ ...p, valor: Number(p.valor), percentual: Number(p.percentual) })),
    logs: ok(logs) || [],
    vendedor: (vendedor.data as { id: number; nome: string } | null) || null,
    proposta,
  };
}

export async function log(pedidoId: number, acao: string, usuario: string, detalhes?: Record<string, unknown>) {
  await supabaseAdmin.from(T.logs).insert({ pedido_id: pedidoId, acao, usuario, detalhes: detalhes ?? null });
}

/** Recalcula o valor_total pelos itens (e os percentuais das parcelas). */
export async function recalcularTotal(pedidoId: number): Promise<number> {
  const itens = (ok(await supabaseAdmin.from(T.itens).select('qtde, preco, desconto').eq('pedido_id', pedidoId)) || []) as ItemPedidoMaquina[];
  const total = totalItens(itens.map((i) => ({ ...i, qtde: Number(i.qtde), preco: Number(i.preco), desconto: Number(i.desconto) })));
  ok(await supabaseAdmin.from(T.pedidos).update({ valor_total: total }).eq('id', pedidoId));
  return total;
}

/** Categoria automática pela família dos itens — só enquanto ela é uma das automáticas
 *  (vazia, Venda de Tratores ou Venda de Implementos); escolha diferente na tela fica. */
export async function ajustarCategoria(pedidoId: number) {
  const p = ok(await supabaseAdmin.from(T.pedidos).select('categoria_pedido').eq('id', pedidoId).single()) as { categoria_pedido: string | null };
  if (p.categoria_pedido && ![CATEGORIA_TRATOR, CATEGORIA_IMPLEMENTO].includes(p.categoria_pedido)) return;
  const itens = (ok(await supabaseAdmin.from(T.itens).select('familia').eq('pedido_id', pedidoId)) || []) as { familia: string | null }[];
  const cat = categoriaDosItens(itens);
  if (cat !== p.categoria_pedido) ok(await supabaseAdmin.from(T.pedidos).update({ categoria_pedido: cat }).eq('id', pedidoId));
}

/** Projeto da Omie que já tem o chassi no nome (máquina é cadastrada como projeto "MARCA MODELO CHASSI"). */
export async function projetoDoChassi(chassi: string, empresa: string): Promise<string | null> {
  const c = chassi.replace(/[^A-Za-z0-9]/g, '');
  if (c.length < 5) return null;
  const emp = /castro/i.test(empresa) ? 'Castro Pecas' : 'Nova Tratores';
  const { data } = await supabaseAdmin.from('portal_nt_projetos_PRINCIPAL').select('nome')
    .eq('empresa', emp).neq('inativo', 'S').ilike('nome', `%${c.slice(-8)}%`).limit(1);
  return (data?.[0] as { nome?: string } | undefined)?.nome || null;
}

/** Troca as parcelas inteiras (renumera e refaz percentuais sobre o total). */
export async function gravarParcelas(pedidoId: number, parcelas: ParcelaPedidoMaquina[], total: number) {
  const arrumadas = arrumarParcelas(parcelas, total);
  ok(await supabaseAdmin.from(T.parcelas).delete().eq('pedido_id', pedidoId));
  if (arrumadas.length) {
    ok(await supabaseAdmin.from(T.parcelas).insert(arrumadas.map((p) => ({
      pedido_id: pedidoId, n: p.n, vencimento: p.vencimento, valor: p.valor, percentual: p.percentual,
      meio: p.meio, entrada: p.entrada, origem_proposta_parcela: p.origem_proposta_parcela,
    }))));
  }
  return arrumadas;
}

export function exigirEditavel(p: PedidoMaquina) {
  if (p.status === 'faturado') throw new ErroPedido(409, 'Pedido faturado não pode ser alterado.');
  if (p.status === 'cancelado') throw new ErroPedido(409, 'Pedido cancelado não pode ser alterado.');
  if (p.faturado_omie_em) throw new ErroPedido(409, 'Pedido faturado não pode ser alterado.');
  // Já na Omie: dá para mudar no portal e depois "Atualizar na Omie" (AlterarPedidoVenda).
}

export function normalizarParcelasCorpo(lista: unknown): ParcelaPedidoMaquina[] {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 240).map((x: Record<string, unknown>, i) => ({
    n: i + 1,
    vencimento: typeof x?.vencimento === 'string' ? x.vencimento.slice(0, 10) : '',
    valor: Math.round((Number(x?.valor) || 0) * 100) / 100,
    percentual: Number(x?.percentual) || 0,
    meio: (['boleto', 'cheque', 'financiamento', 'pix', 'outro'].includes(String(x?.meio)) ? x.meio : 'boleto') as ParcelaPedidoMaquina['meio'],
    entrada: x?.entrada === true,
    origem_proposta_parcela: x?.origem_proposta_parcela == null || x?.origem_proposta_parcela === '' ? null : Number(x.origem_proposta_parcela),
  })).filter((p) => p.valor > 0);
}
