// NF-e do Pedido de Máquinas (PDF e XML) para baixar na tela do pedido.
// Usa o MESMO arquivo das notas fiscais (notas_fiscais_docs + bucket privado). A nota recém-faturada
// ainda não está lá (o espelho das notas de saída roda a cada 3 h): acha na Omie pelo pedido
// (ListarNF → compl.nIdPedido), cria a linha e guarda o PDF/XML na hora.
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { buscarNFdoPedido, getAccount } from '@/lib/ppv/omie';
import { COLS, guardarNota, lerArquivo } from '@/lib/notas/cache-docs';
import { nomeArquivo, type LinhaDoc } from '@/lib/notas/cache-regras';
import { ErroPedido, lerPedido, T, notasCanceladasDosLogs } from './server';

const contaDe = (empresa: string | null | undefined) => (/castro/i.test(String(empresa || '')) ? 'CASTRO' : 'NOVA');
const semZeros = (s: unknown) => String(s ?? '').replace(/^0+/, '');
function isoDeBR(s: unknown): string | null {
  const m = String(s ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

async function linhaDaNota(pedidoId: number | string): Promise<LinhaDoc> {
  const p = await lerPedido(pedidoId);
  if (!p.omie_codigo_pedido || !(p.faturado_omie_em || p.nf_numero)) throw new ErroPedido(409, 'O pedido ainda não foi faturado.');
  const conta = contaDe(p.empresa);
  const sel = () => supabaseAdmin.from('notas_fiscais_docs').select(COLS).eq('conta_omie', conta).eq('tipo', 'saida_produto');
  // 1) pelo vínculo do pedido; 2) pelo número da NF
  let r = await sel().eq('pedido_cod', Number(p.omie_codigo_pedido)).order('id', { ascending: false }).limit(1);
  if (r.error && !/pedido_cod/.test(r.error.message)) throw new Error(r.error.message);
  let linha = (r.data?.[0] as unknown as LinhaDoc) || null;
  if (!linha && p.nf_numero) {
    r = await sel().eq('numero', semZeros(p.nf_numero)).eq('parte_doc', String(p.cliente_documento || '').replace(/\D/g, '')).order('id', { ascending: false }).limit(1);
    linha = (r.data?.[0] as unknown as LinhaDoc) || null;
  }
  if (linha) return linha;

  // 3) ainda não indexada: acha na Omie e cria a linha
  const acc = getAccount(p.empresa || 'Nova Tratores');
  const nf = await buscarNFdoPedido(acc, Number(p.omie_codigo_pedido), p.cliente_cod_omie || undefined, (p.faturado_omie_em || new Date().toISOString()).slice(0, 10));
  if (!nf) throw new ErroPedido(404, 'A NF-e deste pedido ainda não aparece na Omie. Tente em alguns minutos.');
  const ide = (nf.ide || {}) as Record<string, unknown>;
  const compl = (nf.compl || {}) as Record<string, unknown>;
  const nIdNF = Number(compl.nIdNF) || 0;
  if (!nIdNF) throw new ErroPedido(404, 'A Omie não devolveu o código desta NF-e.');
  const novo = {
    conta_omie: conta, tipo: 'saida_produto', n_cod_nf: nIdNF,
    chave_nfe: String(compl.cChaveNFe || '') || null,
    numero: semZeros(ide.nNF) || null, serie: String(ide.serie || '') || null,
    data_emissao: isoDeBR(ide.dEmi),
    parte_nome: p.cliente || null, parte_doc: String(p.cliente_documento || '').replace(/\D/g, '') || null,
    valor: Number(((nf.total || {}) as { ICMSTot?: { vNF?: number } }).ICMSTot?.vNF) || null,
    cancelada: false, origem_tabela: 'pedidos_maquinas', origem_id: p.id_pedido,
  };
  const ins = await supabaseAdmin.from('notas_fiscais_docs').upsert(novo, { onConflict: 'conta_omie,tipo,n_cod_nf' }).select(COLS).single();
  if (ins.error) throw new Error(ins.error.message);
  return ins.data as unknown as LinhaDoc;
}

/** Uma NF-e CANCELADA deste pedido (só as que o histórico do pedido registra). */
async function linhaCancelada(pedidoId: number | string, nf: string): Promise<LinhaDoc> {
  const p = await lerPedido(pedidoId);
  const { data: logs } = await supabaseAdmin.from(T.logs).select('acao, detalhes, criado_em, usuario').eq('pedido_id', p.id).ilike('acao', 'NF-e%cancelada%');
  const alvo = semZeros(nf);
  if (!notasCanceladasDosLogs((logs || []) as { acao: string; detalhes: unknown; criado_em: string; usuario: string | null }[]).some((x) => x.nf === alvo)) {
    throw new ErroPedido(404, 'Esta NF-e não é deste pedido.');
  }
  const { data } = await supabaseAdmin.from('notas_fiscais_docs').select(COLS).eq('conta_omie', contaDe(p.empresa)).eq('tipo', 'saida_produto')
    .eq('numero', alvo).order('id', { ascending: false }).limit(1);
  const l = (data?.[0] as unknown as LinhaDoc) || null;
  if (!l) throw new ErroPedido(404, `A NF-e ${alvo} não está no arquivo de notas.`);
  return l;
}

/** PDF ou XML da NF-e do pedido (guarda na hora se ainda não tinha). `nf` = uma nota cancelada do pedido. */
export async function arquivoDaNota(pedidoId: number | string, tipo: 'pdf' | 'xml', nf?: string | null): Promise<{ buf: Buffer; nome: string }> {
  let l = nf ? await linhaCancelada(pedidoId, nf) : await linhaDaNota(pedidoId);
  let path = tipo === 'pdf' ? l.pdf_path : l.xml_path;
  if (!path) {
    const g = await guardarNota(l);
    if (g.bloqueio) throw new ErroPedido(503, 'A Omie bloqueou as consultas por alguns minutos. Tente de novo daqui a pouco.');
    if (g.omieFora) throw new ErroPedido(503, 'A Omie está fora do ar agora e esta nota ainda não estava guardada.');
    if (g.pendente) throw new ErroPedido(404, 'A Omie ainda não liberou esta NF-e (aguardando a SEFAZ). Tente em alguns minutos.');
    const d = await supabaseAdmin.from('notas_fiscais_docs').select(COLS).eq('id', l.id).single();
    l = (d.data as unknown as LinhaDoc) || l;
    path = tipo === 'pdf' ? l.pdf_path : l.xml_path;
    if (!path) throw new ErroPedido(404, g.erro || `A Omie não devolveu o ${tipo.toUpperCase()} desta nota.`);
  }
  const buf = await lerArquivo(path);
  if (!buf) throw new ErroPedido(404, 'Arquivo da nota não encontrado.');
  return { buf, nome: nomeArquivo(l, tipo) };
}
