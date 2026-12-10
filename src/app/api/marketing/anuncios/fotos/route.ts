// POST /api/marketing/anuncios/fotos (FormData: maquinaId, posicao, foto) — foto do roteiro do usado (bucket privado).
import { NextResponse } from 'next/server';
import { salvarFoto } from '@/lib/marketing/anuncios/acoes-server';
import { guardarAnuncios, respostaDeErro } from '@/lib/marketing/anuncios/rota';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const g = await guardarAnuncios(req);
  if (g.resposta) return g.resposta;
  try {
    const fd = await req.formData();
    const foto = fd.get('foto');
    if (!(foto instanceof Blob)) return NextResponse.json({ ok: false, erro: 'Falta a foto' }, { status: 400 });
    await salvarFoto(g.auth, String(fd.get('maquinaId') || ''), Number(fd.get('posicao')), foto);
    return NextResponse.json({ ok: true });
  } catch (e) { return respostaDeErro(e, 'foto'); }
}
