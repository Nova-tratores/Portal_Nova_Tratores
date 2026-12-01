import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { criarDeArquivo, fabricasDoCatalogo, listarBoletins, resumoCampanhas } from '@/lib/boletins/server';
import { autor, podeAcao, PUBLICAR, respostaErro, VER } from '@/lib/boletins/rota';

// GET /api/boletins?q=          → boletins (rascunhos só para quem publica) + fábricas do catálogo
// GET /api/boletins?campanhas=1 → campanhas de campo publicadas com a contagem de tratores
// POST (FormData arquivo, fabrica) → lê o PDF e cria o RASCUNHO (quem publica confere depois)
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, VER);
  if (g.resposta) return g.resposta;
  try {
    const sp = req.nextUrl.searchParams;
    const podePublicar = podeAcao(g.user, 'publicar');
    const podeCampanhas = podeAcao(g.user, 'campanhas');
    if (sp.get('campanhas')) return NextResponse.json({ ok: true, campanhas: await resumoCampanhas(), podePublicar, podeCampanhas });
    const [boletins, fabricas] = await Promise.all([
      listarBoletins({ incluirRascunhos: podePublicar, busca: sp.get('q') || '' }),
      fabricasDoCatalogo(),
    ]);
    return NextResponse.json({ ok: true, boletins, fabricas, podePublicar, podeCampanhas });
  } catch (e) {
    return respostaErro(e);
  }
}

export async function POST(req: NextRequest) {
  const g = await protegerRota(req, PUBLICAR);
  if (g.resposta) return g.resposta;
  try {
    const fd = await req.formData();
    const arq = fd.get('arquivo');
    const fabrica = String(fd.get('fabrica') || '').trim();
    if (!(arq instanceof File) || !arq.size) return NextResponse.json({ ok: false, error: 'Escolha o arquivo do boletim.' }, { status: 400 });
    if (!fabrica) return NextResponse.json({ ok: false, error: 'Escolha a fábrica.' }, { status: 400 });
    if (arq.size > 25 * 1024 * 1024) return NextResponse.json({ ok: false, error: 'Arquivo maior que 25 MB.' }, { status: 400 });
    const boletim = await criarDeArquivo({
      fabrica, nome: arq.name, bytes: new Uint8Array(await arq.arrayBuffer()), mime: arq.type || 'application/pdf', autor: autor(g.user),
    });
    return NextResponse.json({ ok: true, boletim });
  } catch (e) {
    return respostaErro(e);
  }
}
