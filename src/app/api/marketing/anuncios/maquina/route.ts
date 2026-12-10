// GET /api/marketing/anuncios/maquina?id= — detalhe da máquina: histórico de preço, ficha, fotos (URL assinada), eventos.
import { NextResponse } from 'next/server';
import { detalheMaquina } from '@/lib/marketing/anuncios/acoes-server';
import { guardarAnuncios, respostaDeErro } from '@/lib/marketing/anuncios/rota';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await guardarAnuncios(req);
  if (g.resposta) return g.resposta;
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!id) return NextResponse.json({ ok: false, erro: 'Falta o id' }, { status: 400 });
  try { return NextResponse.json({ ok: true, ...(await detalheMaquina(id)) }); } catch (e) { return respostaDeErro(e, 'maquina'); }
}
