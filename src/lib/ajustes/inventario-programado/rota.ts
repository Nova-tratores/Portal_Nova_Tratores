// Casca comum das rotas /api/ajustes/inventario/{programas,rodadas,config}.
// Contar e aprovar não dependem de módulo (vale quem foi designado na rodada);
// ver/criar inventários exige `ajustes:inventario-programado` (ou admin).
import { NextResponse } from 'next/server';
import type { Autenticado } from '@/lib/auth/server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { ErroInv } from './server';

export const CHAVE = 'ajustes:inventario-programado';

export interface Sessao { u: { id: string; nome: string }; isAdmin: boolean; gestor: boolean }

/** Uso na rota: `const g = await sessaoDe(await autenticar(req))` (a trava de rotas vê o autenticar). */
export async function sessaoDe(auth: Autenticado | null): Promise<{ s: Sessao; resposta?: undefined } | { resposta: Response; s?: undefined }> {
  if (!auth) return { resposta: NextResponse.json({ ok: false, erro: 'Não autenticado' }, { status: 401 }) };
  const { data } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', auth.userId).maybeSingle();
  const nome = (data as { nome?: string } | null)?.nome || auth.email || auth.userId;
  const gestor = auth.isAdmin || auth.modulos.includes('ajustes') || auth.modulos.includes(CHAVE);
  return { s: { u: { id: auth.userId, nome }, isAdmin: auth.isAdmin, gestor } };
}

export function semPermissao() {
  return NextResponse.json({ ok: false, erro: 'Sem permissão para os inventários programados.' }, { status: 403 });
}

export function erroResposta(e: unknown) {
  if (e instanceof ErroInv) {
    return NextResponse.json({ ok: false, erro: e.message, migracaoFaltando: e.status === 503 || undefined }, { status: e.status });
  }
  const msg = e instanceof Error ? e.message : String(e);
  console.error('[inventario-programado]', msg);
  return NextResponse.json({ ok: false, erro: msg }, { status: 500 });
}
