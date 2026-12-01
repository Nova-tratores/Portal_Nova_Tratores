// Fluxograma real de um processo do portal (aba "Processos" de /atividades): lê o histórico do
// módulo e devolve o processo minerado. Processos e fontes: lib/processos/catalogo.ts e fontes-server.ts.
// Mesmo público da aba Padrões que vê todo mundo: admin ou módulo `atividades`.
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { ehProcessoId } from '@/lib/processos/catalogo';
import { carregarProcesso } from '@/lib/processos/fontes-server';

export const dynamic = 'force-dynamic';

const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest, { params }: { params: Promise<{ processo: string }> }) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!auth.isAdmin && !auth.modulos.includes('atividades')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });

  const { processo } = await params;
  if (!ehProcessoId(processo)) return NextResponse.json({ error: 'Processo desconhecido' }, { status: 404 });

  const sp = req.nextUrl.searchParams;
  const de = ISO_DIA.test(sp.get('de') || '') ? sp.get('de')! : null;
  const ate = ISO_DIA.test(sp.get('ate') || '') ? sp.get('ate')! : null;

  try {
    const r = await carregarProcesso(processo, { de, ate }, { atividades: true });
    return NextResponse.json({ ...r, filtro: { de, ate } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
