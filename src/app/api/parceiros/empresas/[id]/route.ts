// Portal de Parceiros › uma empresa: usuários (GET) e status (POST). Só admin.
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { ErroParceiros, listarUsuarios, mudarStatusEmpresa } from '@/lib/parceiros/admin-server';

const UUID = /^[0-9a-f-]{36}$/i;

function erro(e: unknown) {
  if (e instanceof ErroParceiros) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status });
  console.error('[api/parceiros/empresas/id]', e);
  return NextResponse.json({ ok: false, erro: 'Erro inesperado.' }, { status: 500 });
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ ok: false, erro: 'Empresa inválida.' }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, usuarios: await listarUsuarios(id) });
  } catch (e) { return erro(e); }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ ok: false, erro: 'Empresa inválida.' }, { status: 400 });
  try {
    const b = await req.json().catch(() => ({}));
    if (!['ativa', 'suspensa', 'encerrada'].includes(b.status)) return NextResponse.json({ ok: false, erro: 'Status inválido.' }, { status: 400 });
    await mudarStatusEmpresa(id, b.status);
    console.log('[parceiros] empresa', id, '->', b.status, 'por', autorDe(g.user));
    return NextResponse.json({ ok: true });
  } catch (e) { return erro(e); }
}
