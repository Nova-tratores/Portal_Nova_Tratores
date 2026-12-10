// Lado banco do "Onde está esta nota?" (regras em ./no-recebimento.ts).
// Lê o espelho recebimentos_nfe (conta_omie MINÚSCULA) nas DUAS empresas e confere,
// pela chave, se a nota já está guardada em notas_fiscais_docs. Erro aqui nunca derruba
// a tela que chamou (devolve vazio).
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { avisosDoRecebimento, mesmoNumero, termoDeNota, type LinhaRecebimento, type NotaNoRecebimento } from './no-recebimento';

const COLS = 'id_receb,conta_omie,chave_nfe,numero_nfe,serie_nfe,fornecedor,fornecedor_razao,emissao_nfe,status,total_nfe';

/** Linhas do espelho com esse nº (sem zeros) ou essa chave, nas duas empresas. */
export async function linhasDoRecebimento(q: string): Promise<LinhaRecebimento[]> {
  const t = termoDeNota(q);
  if (!t) return [];
  const ler = async (cols: string) => {
    let qb = supabaseAdmin.from('recebimentos_nfe').select(cols).limit(30);
    qb = t.tipo === 'chave' ? qb.eq('chave_nfe', t.valor) : qb.like('numero_nfe', `%${t.valor}`);
    return qb;
  };
  let r = await ler(COLS + ',recebido_em');
  if (r.error && /recebido_em/.test(r.error.message || '')) r = await ler(COLS);
  if (r.error) return [];
  const linhas = (r.data || []) as unknown as LinhaRecebimento[];
  return t.tipo === 'chave' ? linhas : linhas.filter((l) => mesmoNumero(l.numero_nfe, t.valor));
}

/** Para a tela de Notas: a nota procurada está em Recebimentos? (pendente, cancelada, recebida…) */
export async function procurarNoRecebimento(q: string): Promise<NotaNoRecebimento[]> {
  try {
    const linhas = await linhasDoRecebimento(q);
    if (!linhas.length) return [];
    const chaves = [...new Set(linhas.map((l) => String(l.chave_nfe || '')).filter(Boolean))];
    const emNotas = new Map<string, string>();
    if (chaves.length) {
      const { data } = await supabaseAdmin.from('notas_fiscais_docs').select('chave_nfe,conta_omie').in('chave_nfe', chaves);
      for (const d of (data || []) as Array<{ chave_nfe: string; conta_omie: string }>) emNotas.set(d.chave_nfe, String(d.conta_omie || '').toUpperCase());
    }
    return avisosDoRecebimento(linhas, emNotas);
  } catch {
    return [];
  }
}

/** Quantas notas chegaram e ainda não deram entrada (para a frase do topo de Notas). */
export async function contarPendentesRecebimento(conta: string): Promise<number | null> {
  try {
    let qb = supabaseAdmin.from('recebimentos_nfe').select('id_receb', { count: 'exact', head: true }).eq('status', 'Faturada');
    if (conta) qb = qb.eq('conta_omie', conta.toLowerCase());
    const { count, error } = await qb;
    return error ? null : count ?? 0;
  } catch {
    return null;
  }
}

/** Quantas notas "Em recebimento" já estão na lista de Notas (0 = migration ainda não aplicada). */
export async function contarEmRecebimentoNaLista(conta: string): Promise<number> {
  try {
    let qb = supabaseAdmin.from('notas_fiscais_docs').select('id', { count: 'exact', head: true }).eq('categoria', 'em_recebimento');
    if (conta) qb = qb.eq('conta_omie', conta.toUpperCase());
    const { count, error } = await qb;
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}
