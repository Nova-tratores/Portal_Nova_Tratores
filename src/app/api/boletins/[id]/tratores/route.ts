import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { marcarTrator, tratoresDaCampanha } from '@/lib/boletins/server';
import { autor, CAMPANHAS, respostaErro, VER } from '@/lib/boletins/rota';

type Ctx = { params: Promise<{ id: string }> };

// GET   /api/boletins/[id]/tratores → tratores do controle de revisões que entram no boletim (modelo + corte de chassi)
// PATCH { chassi, status: pendente|feito|nao_se_aplica, os?, obs? } → marca um trator
// Só lista: o cliente NÃO é avisado (decisão de 01/12/2026).
export async function GET(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, VER);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    return NextResponse.json({ ok: true, ...(await tratoresDaCampanha(id)) });
  } catch (e) {
    return respostaErro(e);
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, CAMPANHAS);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const b = await req.json().catch(() => ({}));
    if (!b.chassi) return NextResponse.json({ ok: false, error: 'Informe o chassi.' }, { status: 400 });
    await marcarTrator(id, { chassi: String(b.chassi), status: b.status, os: b.os, obs: b.obs }, autor(g.user));
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respostaErro(e);
  }
}
