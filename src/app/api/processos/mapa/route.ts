// Mapa geral dos processos (aba Processos › Mapa geral de /atividades): um cartão por processo
// e as passagens entre módulos. Lógica em lib/processos/mapa.ts (pura) e mapa-server.ts.
// Mesmo público do fluxograma: admin ou módulo `atividades`.
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { carregarMapa } from '@/lib/processos/mapa-server';

export const dynamic = 'force-dynamic';

const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!auth.isAdmin && !auth.modulos.includes('atividades')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const de = ISO_DIA.test(sp.get('de') || '') ? sp.get('de')! : null;
  const ate = ISO_DIA.test(sp.get('ate') || '') ? sp.get('ate')! : null;
  try {
    return NextResponse.json(await carregarMapa({ de, ate }, sp.get('atualizar') === '1'));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
