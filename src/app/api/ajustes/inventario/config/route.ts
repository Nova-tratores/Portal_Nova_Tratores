// Config dos inventários programados: quem é o responsável pelo sistema (aprovador final, vem
// sugerido em todo inventário novo) e o prazo padrão. Ler = quem gere; salvar = admin.
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { sessaoDe, semPermissao, erroResposta } from '@/lib/ajustes/inventario-programado/rota';
import { lerConfig, salvarConfig } from '@/lib/ajustes/inventario-programado/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  if (!g.s.gestor) return semPermissao();
  try { return NextResponse.json({ ok: true, config: await lerConfig() }); } catch (e) { return erroResposta(e); }
}

export async function PUT(req: NextRequest) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  if (!g.s.isAdmin) return semPermissao();
  try {
    const body = await req.json().catch(() => ({}));
    return NextResponse.json({ ok: true, config: await salvarConfig(body, g.s.u) });
  } catch (e) { return erroResposta(e); }
}
