// Portal de Parceiros › ativar/desativar usuário (desativar derruba o login na hora). Só admin.
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { ErroParceiros, mudarAtivoUsuario } from '@/lib/parceiros/admin-server';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false, erro: 'Usuário inválido.' }, { status: 400 });
  try {
    const b = await req.json().catch(() => ({}));
    if (typeof b.ativo !== 'boolean') return NextResponse.json({ ok: false, erro: 'Informe ativo true/false.' }, { status: 400 });
    await mudarAtivoUsuario(id, b.ativo);
    console.log('[parceiros] usuario', id, 'ativo=', b.ativo, 'por', autorDe(g.user));
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ErroParceiros) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status });
    console.error('[api/parceiros/usuarios]', e);
    return NextResponse.json({ ok: false, erro: 'Erro inesperado.' }, { status: 500 });
  }
}
