// GET rodadas: ?minhas=1 = onde sou a pessoa da vez (qualquer logado); sem ele = todas (gestor).
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { sessaoDe, semPermissao, erroResposta } from '@/lib/ajustes/inventario-programado/rota';
import { listarRodadas } from '@/lib/ajustes/inventario-programado/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  const sp = req.nextUrl.searchParams;
  const minhas = sp.get('minhas') === '1';
  if (!minhas && !g.s.gestor) return semPermissao();
  try {
    return NextResponse.json({ ok: true, ...(await listarRodadas({ userId: g.s.u.id, minhas, etapa: sp.get('etapa') })) });
  } catch (e) { return erroResposta(e); }
}
