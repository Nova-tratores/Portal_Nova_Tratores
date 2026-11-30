/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// SORTEIO NA PÁGINA DO VENDEDOR (30/11/2026, José: "o vendedor finaliza a coleta de leads e numa aba nova
// faz o sorteio da cafeteira, com uma animação com todos os clientes").
// Só com login do portal (devolve nome dos clientes). O ganhador é escolhido NO BANCO (consorcio_sortear);
// a página só faz o show depois. Cada giro fica gravado com hora e quem apertou.
//
// GET   /api/consorcio/<slug>/sorteio                     -> { ativo, premio, participantes, giros }
// POST  { acao: 'finalizar' | 'reabrir' | 'sortear' }      -> fecha/reabre a coleta, ou sorteia
// PATCH { sorteio_id, situacao: 'valido' | 'ausente' }     -> ganhador não estava lá: marca ausente e sorteia de novo
// =============================================================================
import { NextResponse } from 'next/server';
import { supabaseAdmin as db } from '@/lib/server/supabase-admin';
import { autenticar } from '@/lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function evento(slug: string) {
  const { data, error } = await db.from('consorcio_eventos').select('id, nome, premio, ativo').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data;
}

async function estado(evId: string) {
  const [p, g] = await Promise.all([
    db.from('consorcio_inscricoes').select('id, numero, nome, cidade').eq('evento_id', evId).order('numero').limit(5000),
    db.from('consorcio_sorteios').select('id, inscricao_id, numero, nome, situacao, sorteado_por, sorteado_em').eq('evento_id', evId).order('sorteado_em'),
  ]);
  if (p.error) throw p.error;
  if (g.error) throw g.error;
  return { participantes: p.data || [], giros: g.data || [] };
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Entre no portal para ver o sorteio.' }, { status: 401 });
  try {
    const ev = await evento((await params).slug);
    if (!ev) return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 });
    return NextResponse.json({ ativo: ev.ativo, premio: ev.premio, ...(await estado(ev.id)) });
  } catch (e: any) {
    console.error('[consorcio] sorteio GET', e);
    return NextResponse.json({ error: 'Não deu para carregar o sorteio.' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Entre no portal para sortear.' }, { status: 401 });
  try {
    const ev = await evento((await params).slug);
    if (!ev) return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 });
    const { acao } = await req.json().catch(() => ({}));

    if (acao === 'finalizar' || acao === 'reabrir') {
      const { error } = await db.from('consorcio_eventos').update({ ativo: acao === 'reabrir' }).eq('id', ev.id);
      if (error) throw error;
      return NextResponse.json({ ativo: acao === 'reabrir' });
    }

    if (acao === 'sortear') {
      if (ev.ativo) return NextResponse.json({ error: 'Finalize a coleta de leads antes de sortear.' }, { status: 409 });
      const { data: perfil } = await db.from('financeiro_usu').select('nome').eq('id', auth.userId).maybeSingle();
      const { data, error } = await db.rpc('consorcio_sortear', { p_evento: ev.id, p_por: (perfil?.nome || auth.email || 'Vendedor').trim() });
      if (error) {
        if (/sem_participantes/.test(error.message)) {
          return NextResponse.json({ error: 'Não sobrou ninguém para sortear: todos já saíram.' }, { status: 409 });
        }
        throw error;
      }
      const giro = Array.isArray(data) ? data[0] : data;
      const { data: insc } = await db.from('consorcio_inscricoes').select('cidade').eq('id', giro.inscricao_id).maybeSingle();
      return NextResponse.json({ sorteio: { ...giro, cidade: insc?.cidade ?? null } });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (e: any) {
    console.error('[consorcio] sorteio POST', e);
    return NextResponse.json({ error: 'Não deu para fazer isso agora. Tente de novo.' }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Entre no portal.' }, { status: 401 });
  try {
    const ev = await evento((await params).slug);
    if (!ev) return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 });
    const { sorteio_id, situacao } = await req.json().catch(() => ({}));
    if (!sorteio_id || !['valido', 'ausente'].includes(situacao)) return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    // só mexe em giro DESTE evento
    const { data, error } = await db.from('consorcio_sorteios').update({ situacao }).eq('id', sorteio_id).eq('evento_id', ev.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Giro não encontrado.' }, { status: 404 });
    return NextResponse.json({ sorteio: data });
  } catch (e: any) {
    console.error('[consorcio] sorteio PATCH', e);
    return NextResponse.json({ error: 'Não deu para salvar.' }, { status: 500 });
  }
}
