// Portal de Parceiros › convidar (ou reenviar convite). Só admin.
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { ErroParceiros, convidar } from '@/lib/parceiros/admin-server';

export async function POST(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  try {
    const b = await req.json().catch(() => ({}));
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ ok: false, erro: 'E-mail inválido.' }, { status: 400 });
    if (!/^[0-9a-f-]{36}$/i.test(String(b.empresaId ?? ''))) return NextResponse.json({ ok: false, erro: 'Empresa inválida.' }, { status: 400 });
    const papel = b.papel === 'parceiro_comprador' ? 'parceiro_comprador' : 'parceiro_admin';
    const r = await convidar({ empresaId: b.empresaId, email, nome: String(b.nome ?? '').slice(0, 120), papel });
    console.log('[parceiros] convite', email, 'empresa', b.empresaId, 'por', autorDe(g.user), 'email ok:', r.emailEnviado);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof ErroParceiros) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status });
    console.error('[api/parceiros/convites]', e);
    return NextResponse.json({ ok: false, erro: 'Erro inesperado.' }, { status: 500 });
  }
}
