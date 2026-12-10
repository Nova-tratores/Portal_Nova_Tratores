// =============================================================================
// Anúncios das máquinas: leitura do servidor (Fase 0, 10/12/2026). SÓ LEITURA.
// - estoque real: empresa_painel área 'maquinas' (o mesmo do Pátio), sem o ambiente 'demonstracao';
// - Reservada: Pedido de Máquinas aberto com o produto; Vendida (últimos 45 dias): Pedido de Máquinas faturado;
// - posts do Marketing (site_posts.maquina) dos últimos 30 dias contam como o canal Instagram/Facebook.
// Cada fonte que falha só tira a sua parte (a tela mostra o aviso).
// =============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin';
import { termoFoto } from '@/lib/empresa/maquinas';
import { agruparMaquinas, chaveModelo, classificarTipo, diasEntre, nomeBonito, type ItemEstoque, type Maquina, type Reserva } from './regras';

const ABERTOS = ['em_montagem', 'aguardando_credito', 'aguardando_maquina', 'enviado_omie'];
const DIAS_VENDIDAS = 45;

type ProdutoPainel = {
  codigo: string; codigo_produto: number; conta_omie: string; descricao: string; familia_nome: string; marca: string;
  estoque: number; dias_em_estoque: number; imagem_url: string; valor_unitario: number;
};
type ItemPvm = { codigo: string | null; codigo_produto: number | null; descricao: string | null; familia: string | null; marca: string | null; chassi: string | null };
type Pvm = { id_pedido: string; status: string; status_desde: string | null; criado_em: string; faturado_omie_em: string | null; empresa: string | null; pedidos_maquinas_itens: ItemPvm[] | null };

const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export async function maquinasParaAnuncios(): Promise<{ maquinas: Maquina[]; atualizado: string | null; hoje: string; avisos: string[] }> {
  const hoje = hojeSP();
  const avisos: string[] = [];

  const { data: painel, error } = await sb.from('empresa_painel').select('dados, calculado_em').eq('area', 'maquinas').maybeSingle();
  if (error) throw new Error(`estoque das máquinas: ${error.message}`);
  const amb = ((painel?.dados as { ambientes?: Record<string, ProdutoPainel[]> } | null)?.ambientes) || {};
  const itens: ItemEstoque[] = Object.entries(amb).filter(([k]) => k !== 'demonstracao').flatMap(([, v]) => v || []).map((p) => ({
    codigo: String(p.codigo || p.codigo_produto), codigoProduto: Number(p.codigo_produto) || 0, conta: String(p.conta_omie || '').toLowerCase(),
    descricao: String(p.descricao || ''), familia: String(p.familia_nome || ''), marca: String(p.marca || ''),
    estoque: Number(p.estoque) || 1, dias: Number(p.dias_em_estoque) || 0, foto: p.imagem_url || null,
    valorOmie: Number(p.valor_unitario) || 0, modelo: termoFoto(p.descricao, null),
  }));

  // Pedidos de Máquinas: abertos = reserva; faturados recentes = vendidas
  const reservas: Reserva[] = [];
  const vendidas: Maquina[] = [];
  const desde = new Date(Date.now() - DIAS_VENDIDAS * 864e5).toISOString();
  const { data: pvms, error: ePvm } = await sb.from('pedidos_maquinas')
    .select('id_pedido, status, status_desde, criado_em, faturado_omie_em, empresa, pedidos_maquinas_itens(codigo, codigo_produto, descricao, familia, marca, chassi)')
    .or(`status.in.(${ABERTOS.join(',')}),faturado_omie_em.gte.${desde}`)
    .limit(500);
  if (ePvm) avisos.push(`Pedidos de Máquinas não lidos (${ePvm.message}): Reservada/Vendida não aparecem.`);
  for (const p of (pvms || []) as Pvm[]) {
    for (const it of p.pedidos_maquinas_itens || []) {
      if (ABERTOS.includes(p.status)) {
        reservas.push({ codigo: it.codigo || undefined, codigoProduto: it.codigo_produto || undefined, desde: (p.status_desde || p.criado_em).slice(0, 10), pedido: p.id_pedido });
      } else if (p.status === 'faturado' && p.faturado_omie_em) {
        const conta = /castro/i.test(p.empresa || '') ? 'castro' : 'nova';
        const descricao = String(it.descricao || it.codigo || '');
        const modelo = termoFoto(descricao, null);
        const tipo = classificarTipo({ familia: it.familia || '', descricao, codigo: String(it.codigo || ''), modelo });
        // vendida que ainda está no estoque (outra unidade do modelo) não entra: o modelo segue vivo
        const aindaTem = itens.some((i) => tipo !== 'usado' && chaveModelo(i.modelo) === chaveModelo(modelo));
        if (aindaTem) continue;
        vendidas.push({
          id: tipo === 'usado' ? `u:${conta}:${it.codigo}` : `m:${chaveModelo(modelo)}`, unidade: tipo === 'usado' ? 'unidade' : 'modelo',
          nome: nomeBonito(modelo || descricao), descricao, tipo, marca: it.marca || '', empresas: [conta.toUpperCase()], qtd: 0,
          dias: diasEntre(p.faturado_omie_em, hoje), foto: null, codigos: [String(it.codigo || '')], status: 'vendida', reservadaDias: null,
          pedido: p.id_pedido, valorOmie: 0, preco: null, ficha: null, postsMarketing: 0,
        });
      }
    }
  }

  const maquinas = [...agruparMaquinas(itens, reservas, hoje), ...vendidas.filter((v, i, l) => l.findIndex((x) => x.id === v.id) === i)];

  // posts do Marketing nos últimos 30 dias (o robô grava site_posts.maquina com o nome "bonito" do modelo)
  const nomes = [...new Set(maquinas.map((m) => m.nome.slice(0, 120)))];
  if (nomes.length) {
    const d30 = new Date(Date.now() - 30 * 864e5).toISOString();
    const { data: posts, error: ePosts } = await sb.from('site_posts').select('maquina').in('maquina', nomes).gte('criado_em', d30).limit(2000);
    if (ePosts) avisos.push(`Posts do Marketing não lidos (${ePosts.message}).`);
    const conta = new Map<string, number>();
    for (const p of (posts || []) as { maquina: string }[]) conta.set(p.maquina, (conta.get(p.maquina) || 0) + 1);
    for (const m of maquinas) m.postsMarketing = conta.get(m.nome.slice(0, 120)) || 0;
  }

  maquinas.sort((a, b) => (a.status === 'vendida' ? 1 : 0) - (b.status === 'vendida' ? 1 : 0) || b.dias - a.dias || a.nome.localeCompare(b.nome));
  return { maquinas, atualizado: (painel?.calculado_em as string) || null, hoje, avisos };
}
