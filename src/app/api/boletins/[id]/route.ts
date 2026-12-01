import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { atualizarBoletim, obterBoletim, sugerirResumo } from '@/lib/boletins/server';
import { autor, podeAcao, PUBLICAR, respostaErro, VER } from '@/lib/boletins/rota';

type Ctx = { params: Promise<{ id: string }> };

// GET   /api/boletins/[id] → o boletim (rascunho só para quem publica)
// PATCH /api/boletins/[id] → editar campos e/ou { status: 'publicado' | 'rascunho' | 'arquivado' }
export async function GET(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, VER);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const b = await obterBoletim(id);
    if (b.status !== 'publicado' && !podeAcao(g.user, 'publicar')) return NextResponse.json({ ok: false, error: 'Boletim ainda não publicado.' }, { status: 404 });
    delete b.arquivo_path;
    return NextResponse.json({ ok: true, boletim: b });
  } catch (e) {
    return respostaErro(e);
  }
}

// POST { acao: 'resumir' } → resumo e "o que fazer" sugeridos pela IA (não grava; a tela preenche o formulário)
export async function POST(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, PUBLICAR);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const corpo = await req.json().catch(() => ({}));
    if (corpo.acao !== 'resumir') return NextResponse.json({ ok: false, error: 'Ação desconhecida' }, { status: 400 });
    return NextResponse.json({ ok: true, ...(await sugerirResumo(id)) });
  } catch (e) {
    return respostaErro(e);
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, PUBLICAR);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const corpo = await req.json().catch(() => ({}));
    return NextResponse.json({ ok: true, boletim: await atualizarBoletim(id, corpo, autor(g.user)) });
  } catch (e) {
    return respostaErro(e);
  }
}
