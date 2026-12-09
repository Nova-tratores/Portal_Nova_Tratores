/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// LEADS DO EVENTO para o painel da ficha do vendedor (26/11/2026, José: "um modal onde vemos o total de leads,
// separado por vendedor, e a gente vê tudo").
// 03/12/2026 (José: "pode deixar aberto"): ABERTA, sem login, como a ficha — para os vendedores sem login verem
// os leads. Ele foi avisado de que a rota devolve nome, telefone e endereço dos clientes para quem tiver o link.
// GET /api/consorcio/<slug>/leads
// =============================================================================
import { NextResponse } from 'next/server';
import { supabaseAdmin as db } from '@/lib/server/supabase-admin';
import { propostasDoEvento } from '@/lib/consorcio/propostas-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CAMPOS = 'id, numero, nome, telefone, cidade, endereco, interesse, credito, parcela, prazo_meses, embutido_pct, lance_proprio, '
  + 'prazo_contemplacao, proposta_obs, tem_trator, usado_para_lance, usado_descricao, temperatura, vinda_de, vendedor, origem, '
  + 'proximo_passo, proximo_passo_data, fechamento_data, observacao, criado_em';

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const { data: ev, error: e1 } = await db.from('consorcio_eventos').select('id, nome').eq('slug', slug).maybeSingle();
    if (e1) throw e1;
    if (!ev) return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 });
    const { data, error } = await db.from('consorcio_inscricoes').select(CAMPOS).eq('evento_id', ev.id).order('criado_em', { ascending: false }).limit(5000);
    if (error) throw error;
    // 09/12/2026: propostas enviadas a cada cliente (histórico + link de 2 h para o PDF)
    const propostas = await propostasDoEvento(ev.id);
    const leads = (data || []).map((l: any) => ({ ...l, propostas: propostas[l.id] || [] }));
    return NextResponse.json({ evento: ev.nome, leads });
  } catch (e: any) {
    console.error('[consorcio] leads', e);
    return NextResponse.json({ error: 'Não deu para carregar os leads.' }, { status: 500 });
  }
}
