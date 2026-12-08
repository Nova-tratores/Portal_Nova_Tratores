// Portal de Parceiros › copiar as peças (sem preço) para o lado do parceiro.
// Admin pelo botão, ou o agendador (tarefa parceiros-sync-produtos) com o segredo de sistema.
import { NextResponse } from 'next/server';
import { protegerRotaOuInterna } from '@/lib/auth/chamada-interna';
import { autorDe } from '@/lib/ajustes/permissao-server';
import { ErroParceiros, sincronizarProdutosParceiros } from '@/lib/parceiros/admin-server';

export async function POST(req: Request) {
  const g = await protegerRotaOuInterna(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  try {
    const r = await sincronizarProdutosParceiros();
    console.log('[parceiros] peças copiadas', r, 'por', g.interno ? 'agendador' : autorDe(g.user));
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof ErroParceiros) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status });
    console.error('[api/parceiros/produtos/sync]', e);
    return NextResponse.json({ ok: false, erro: 'Erro inesperado.' }, { status: 500 });
  }
}
