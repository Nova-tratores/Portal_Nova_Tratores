// Casca das rotas /api/marketing/anuncios/*: login + poderes (aba do Marketing OU satélite "Anúncios") + erro → resposta.
import { NextResponse } from 'next/server';
import { autenticar, type Autenticado } from '@/lib/auth/server';
import { migrationFaltou } from '@/lib/marketing/erros';
import { ErroAnuncio } from './acoes-server';
import { poderesDe, type Poderes } from './server';

export const MSG_MIGRATION_ANUNCIOS = 'As tabelas dos Anúncios ainda não existem no banco. Rode sql/marketing-anuncios.sql no SQL Editor do Supabase.';

export async function guardarAnuncios(req: Request): Promise<{ auth: Autenticado; poderes: Poderes; resposta?: never } | { resposta: NextResponse; auth?: never; poderes?: never }> {
  const auth = await autenticar(req);
  if (!auth) return { resposta: NextResponse.json({ ok: false, erro: 'Não autenticado' }, { status: 401 }) };
  const poderes = poderesDe(auth);
  if (!poderes) return { resposta: NextResponse.json({ ok: false, erro: 'Sem permissão para os Anúncios' }, { status: 403 }) };
  return { auth, poderes };
}

export function respostaDeErro(e: unknown, contexto: string): NextResponse {
  if (e instanceof ErroAnuncio) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status });
  if (migrationFaltou(e)) return NextResponse.json({ ok: false, erro: MSG_MIGRATION_ANUNCIOS, migracaoFaltando: true }, { status: 503 });
  console.error(`[anuncios] ${contexto}:`, e);
  return NextResponse.json({ ok: false, erro: (e as Error)?.message || 'Erro inesperado' }, { status: 500 });
}
