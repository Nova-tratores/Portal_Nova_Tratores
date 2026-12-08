// Portal de Parceiros › "Entrar com o login do portal" (08/12/2026, José).
// O funcionário logado no portal (Bearer) ganha uma sessão na área do parceiro, dentro da
// empresa interna "Nova Tratores (equipe)". O cookie só vale em /parceiros.
import { NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { CAMINHO_COOKIE, COOKIE_SESSAO, SESSAO_DIAS } from '@/lib/parceiros-app/auth/cookie';
import { hashToken, novoToken } from '@/lib/parceiros-app/auth/token';

export async function POST(req: Request) {
  const quem = await autenticar(req); // login válido + conta ativa
  if (!quem || !quem.email) return NextResponse.json({ ok: false, erro: 'Entre no portal primeiro.' }, { status: 401 });

  let nome: string | null = null;
  try {
    const { data } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', quem.userId).maybeSingle();
    nome = (data as { nome?: string } | null)?.nome ?? null;
  } catch { /* segue sem nome */ }

  const token = novoToken();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const { error } = await supabaseAdmin.rpc('par_admin_sessao_equipe', {
    p_email: quem.email, p_nome: nome ?? '', p_token_hash: hashToken(token), p_ip: ip, p_user_agent: req.headers.get('user-agent') ?? '',
  });
  if (error) {
    if (error.message?.includes('email_em_outra_empresa')) {
      return NextResponse.json({ ok: false, erro: 'Seu e-mail já está cadastrado como parceiro de uma empresa. Use a senha de parceiro.' }, { status: 409 });
    }
    console.error('[parceiros] entrar-equipe', error);
    const faltaMigration = /Could not find the function|PGRST202/i.test(error.message || '') || error.code === 'PGRST202';
    return NextResponse.json({ ok: false, erro: faltaMigration ? 'Falta ativar no banco (migration 0004).' : 'Não deu para entrar agora.' }, { status: faltaMigration ? 503 : 500 });
  }

  const res = NextResponse.json({ ok: true, ir: '/parceiros/inicio' });
  res.cookies.set(COOKIE_SESSAO, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: CAMINHO_COOKIE, maxAge: SESSAO_DIAS * 24 * 3600,
  });
  return res;
}
