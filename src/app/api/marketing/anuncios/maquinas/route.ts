// GET /api/marketing/anuncios/maquinas: as máquinas do estoque real para o módulo de anúncios (Fase 0, só leitura).
import { NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { maquinasParaAnuncios } from '@/lib/marketing/anuncios/server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await protegerRota(req, [{ modulo: 'marketing' }]);
  if (g.resposta) return g.resposta;
  try {
    return NextResponse.json({ ok: true, ...(await maquinasParaAnuncios()) });
  } catch (e) {
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}
