// Excluir um aviso (tela /avisos). Antes a tela apagava direto pelo navegador, mas
// portal_avisos não tem política de DELETE: o banco recusava calado e o aviso
// continuava lá. Agora passa pela service role com a permissão conferida aqui.
//   • avisos:excluir → qualquer aviso
//   • avisos:criar   → só o PRÓPRIO aviso agendado que ainda não saiu ("Cancelar")
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/pos/supabase';
import { protegerRota } from '@/lib/ajustes/permissao-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!id) return NextResponse.json({ ok: false, erro: 'id obrigatório' }, { status: 400 });

  let g = await protegerRota(req, [{ modulo: 'avisos', acao: 'excluir' }]);
  const podeExcluirTudo = !g.resposta;
  if (!podeExcluirTudo) {
    g = await protegerRota(req, [{ modulo: 'avisos', acao: 'criar' }]);
    if (g.resposta) return g.resposta;
  }

  const { data: aviso, error: errLer } = await supabase
    .from('portal_avisos').select('id, criado_por, publicado').eq('id', id).maybeSingle();
  if (errLer) return NextResponse.json({ ok: false, erro: errLer.message }, { status: 500 });
  if (!aviso) return NextResponse.json({ ok: false, erro: 'Aviso não encontrado' }, { status: 404 });

  if (!podeExcluirTudo && !(aviso.publicado === false && aviso.criado_por === g.user!.id)) {
    return NextResponse.json({ ok: false, erro: 'Sem permissão para excluir este aviso' }, { status: 403 });
  }

  const { error } = await supabase.from('portal_avisos').delete().eq('id', id);
  if (error) return NextResponse.json({ ok: false, erro: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
