import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { anexarArquivo, baixarArquivo, obterBoletim } from '@/lib/boletins/server';
import { autor, podeAcao, PUBLICAR, respostaErro, VER } from '@/lib/boletins/rota';

type Ctx = { params: Promise<{ id: string }> };

// GET  /api/boletins/[id]/arquivo[?anexo=N] → o PDF (bucket privado; o visualizador manda o login)
// POST (FormData arquivo) → junta um anexo ao boletim (planilha, formulário, outra versão)
export async function GET(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, VER);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const b = await obterBoletim(id);
    if (b.status !== 'publicado' && !podeAcao(g.user, 'publicar')) return NextResponse.json({ ok: false, error: 'Boletim ainda não publicado.' }, { status: 404 });
    const a = req.nextUrl.searchParams.get('anexo');
    const arq = await baixarArquivo(id, a == null ? null : Number(a));
    return new NextResponse(arq.bytes, {
      headers: {
        'Content-Type': arq.tipo,
        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(arq.nome)}`,
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch (e) {
    return respostaErro(e);
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const g = await protegerRota(req, PUBLICAR);
  if (g.resposta) return g.resposta;
  try {
    const { id } = await params;
    const arq = (await req.formData()).get('arquivo');
    if (!(arq instanceof File) || !arq.size) return NextResponse.json({ ok: false, error: 'Escolha o arquivo.' }, { status: 400 });
    const anexos = await anexarArquivo(id, arq.name, new Uint8Array(await arq.arrayBuffer()), arq.type || 'application/octet-stream', autor(g.user));
    return NextResponse.json({ ok: true, anexos });
  } catch (e) {
    return respostaErro(e);
  }
}
