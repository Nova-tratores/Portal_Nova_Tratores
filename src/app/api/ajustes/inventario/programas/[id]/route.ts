// PATCH: editar o inventário (vale para as próximas rodadas) ou { acao: pausar|retomar|abrir_agora }.
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { sessaoDe, semPermissao, erroResposta } from '@/lib/ajustes/inventario-programado/rota';
import { editarPrograma } from '@/lib/ajustes/inventario-programado/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  if (!g.s.gestor) return semPermissao();
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    return NextResponse.json({ ok: true, ...(await editarPrograma(id, body, g.s.u)) });
  } catch (e) { return erroResposta(e); }
}
