/* eslint-disable @typescript-eslint/no-explicit-any */
// Planta do evento (30/11/2026): salão + mesas, palco, bar… (lib/marketing/planta.ts).
// GET → a planta salva (ou a vazia) · POST → grava a planta inteira (quem pode editar a campanha)
import { NextResponse } from 'next/server';
import { guardar, erroResposta } from '@/lib/marketing/rota';
import { db, migrationFaltou } from '@/lib/marketing/db';
import { nomeDoUsuario } from '@/lib/marketing/server';
import { normalizarPlanta, PLANTA_VAZIA } from '@/lib/marketing/planta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MSG_SEM_TABELA = 'A planta ainda não tem tabela no banco. Rode sql/marketing-planta-evento.sql no SQL Editor do Supabase.';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guardar(req, 'marketing');
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    // a página da planta é separada da ficha: devolve junto o nome do evento e os convidados previstos
    const { data: acao } = await db.from('mkt_acoes').select('id, nome, tipo, publico_total_evento').eq('id', id).is('deleted_at', null).maybeSingle();
    if (!acao) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 });
    const { data, error } = await db.from('mkt_plantas').select('dados, atualizado_em, atualizado_por').eq('acao_id', id).maybeSingle();
    if (error) throw error;
    return NextResponse.json({
      evento: { nome: acao.nome, tipo: acao.tipo, convidados: acao.publico_total_evento ?? null },
      planta: data ? normalizarPlanta(data.dados) : PLANTA_VAZIA,
      atualizado_em: data?.atualizado_em ?? null,
      atualizado_por: data?.atualizado_por ?? null,
    });
  } catch (e: any) {
    if (migrationFaltou(e)) return NextResponse.json({ error: MSG_SEM_TABELA, migracaoFaltando: true }, { status: 503 });
    return erroResposta(e, 'GET /acoes/[id]/planta');
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guardar(req, 'marketing', 'acoes:editar');
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body?.planta) return NextResponse.json({ error: 'Planta não enviada' }, { status: 400 });
    const { data: acao } = await db.from('mkt_acoes').select('id').eq('id', id).is('deleted_at', null).maybeSingle();
    if (!acao) return NextResponse.json({ error: 'Campanha não encontrada' }, { status: 404 });

    const planta = normalizarPlanta(body.planta);
    const agora = new Date().toISOString();
    const { error } = await db.from('mkt_plantas').upsert({
      acao_id: id, dados: planta, atualizado_em: agora, atualizado_por: await nomeDoUsuario(g.auth),
    });
    if (error) throw error;
    return NextResponse.json({ ok: true, atualizado_em: agora });
  } catch (e: any) {
    if (migrationFaltou(e)) return NextResponse.json({ error: MSG_SEM_TABELA, migracaoFaltando: true }, { status: 503 });
    return erroResposta(e, 'POST /acoes/[id]/planta');
  }
}
