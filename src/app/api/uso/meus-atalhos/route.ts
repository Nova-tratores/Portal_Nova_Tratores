// Atalhos do dashboard (José, 30/11/2026: "os atalhos não estão acompanhando o que o usuário mais usa").
// Devolve as telas que ESTA pessoa mais abriu nos últimos 30 dias (portal_uso_paginas, agregada por dia),
// com peso dobrado para os últimos 7 dias: o que ela usa agora sobe rápido, o que largou desce.
// Vale em qualquer computador (antes era só a contagem guardada no navegador).
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { diaLocal } from '@/lib/uso/rota';

export const dynamic = 'force-dynamic';

const DIA_MS = 86_400_000;

export async function GET(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const agora = Date.now();
  const desde = diaLocal(new Date(agora - 30 * DIA_MS));
  const recente = diaLocal(new Date(agora - 7 * DIA_MS));
  const { data, error } = await supabaseAdmin.from('portal_uso_paginas')
    .select('rota, dia, acessos').eq('user_id', auth.userId).gte('dia', desde).limit(5000);
  if (error) return NextResponse.json({ rotas: [], erro: error.message });
  const soma = new Map<string, number>();
  for (const r of (data || []) as { rota: string; dia: string; acessos: number }[]) {
    if (!r.rota || r.rota === '/dashboard') continue;
    soma.set(r.rota, (soma.get(r.rota) || 0) + (r.acessos || 0) * (r.dia >= recente ? 2 : 1));
  }
  const rotas = [...soma.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([rota, peso]) => ({ rota, peso }));
  return NextResponse.json({ rotas }, { headers: { 'Cache-Control': 'no-store' } });
}
