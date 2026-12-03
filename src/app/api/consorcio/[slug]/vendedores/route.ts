// Vendedores para a ficha do vendedor escolher (03/12/2026, José: "deixa aberto para todos os vendedores, até
// o sem login, e deixa todos os vendedores da Administração pra pessoa selecionar qual ele quer").
// ROTA ABERTA: devolve só o NOME dos vendedores ativos (tabela vendedores, a mesma da Administração) — sem
// telefone nem e-mail. Com login, diz também qual deles é o usuário (para já vir marcado).
// GET /api/consorcio/<slug>/vendedores  ->  { vendedores: string[], meu: string | null }
import { NextResponse } from 'next/server';
import { supabaseAdmin as db } from '@/lib/server/supabase-admin';
import { autenticar } from '@/lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { data, error } = await db.from('vendedores').select('nome, auth_uid').eq('ativo', true).order('nome');
  if (error) {
    console.error('[consorcio] vendedores', error);
    return NextResponse.json({ error: 'Não deu para carregar os vendedores.' }, { status: 500 });
  }
  const lista = (data || []).filter((v) => v.nome && !/teste/i.test(v.nome));
  const auth = req.headers.get('authorization') ? await autenticar(req) : null;
  const meu = auth ? lista.find((v) => v.auth_uid === auth.userId)?.nome ?? null : null;
  return NextResponse.json({ vendedores: lista.map((v) => v.nome.trim()), meu });
}
