// POST: a proposta ganhou (ou trocou) a data de próximo contato -> recado no
// sino do app de vendas + push no celular do vendedor da proposta.
// A data/tipo/recado já foram gravados no "Formulario" pela tela; aqui só avisa.
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { avisarProximoContato } from '@/lib/vendas-app/avisos-propostas-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: 'propostas' }]);
  if (g.resposta) return g.resposta;
  const id = Number((await ctx.params).id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'Proposta inválida' }, { status: 400 });
  const r = await avisarProximoContato(id, autorDe(g.user));
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
