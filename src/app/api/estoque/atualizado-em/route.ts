// Selo "estoque atualizado há X min" (02/12/2026): quando a cópia do Omie (`produtos`) foi atualizada.
//   saldoEm    → última rodada OK de um robô que grava saldo (agendador de 30 min, GitHub de reserva, sync completo)
//   cadastroEm → última rodada OK de um robô que traz produto novo (incremental de 10 min, sync completo)
// Lê só cron_runs (um robô por consulta, usando o índice job + iniciado_em).
import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';

export const dynamic = 'force-dynamic';

const ROBOS_SALDO = ['estoque-saldos-rapido', 'estoque-sync-estoque', 'estoque-sync-produtos'];
const ROBOS_CADASTRO = ['ppv-precos-sync', 'estoque-sync-produtos'];

async function ultimaOk(job: string): Promise<string | null> {
  const { data } = await supabaseAdmin.from('cron_runs').select('finalizado_em')
    .eq('job', job).eq('status', 'ok').not('finalizado_em', 'is', null)
    .order('iniciado_em', { ascending: false }).limit(1);
  return (data?.[0]?.finalizado_em as string | undefined) ?? null;
}

async function maisRecente(jobs: string[]): Promise<string | null> {
  const datas = (await Promise.all(jobs.map(ultimaOk))).filter((d): d is string => !!d);
  return datas.sort().at(-1) ?? null;
}

export async function GET(req: NextRequest) {
  // qualquer tela do Visual Estoque (Pátio, Showroom, Painel…)
  const g = await protegerRota(req, [{ modulo: 'consulta-estoque' }]);
  if (g.resposta) return g.resposta;
  try {
    const [saldoEm, cadastroEm] = await Promise.all([maisRecente(ROBOS_SALDO), maisRecente(ROBOS_CADASTRO)]);
    return NextResponse.json({ saldoEm, cadastroEm }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ erro: (e as Error).message }, { status: 500 });
  }
}
