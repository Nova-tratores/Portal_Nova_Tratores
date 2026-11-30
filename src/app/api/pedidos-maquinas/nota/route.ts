// GET ?id=<pedido>&tipo=pdf|xml -> NF-e do Pedido de Máquinas (do arquivo de notas; guarda na hora se faltar).
import { NextResponse } from 'next/server';
import { guardar, respostaErro } from '@/lib/pedidos-maquinas/server';
import { arquivoDaNota } from '@/lib/pedidos-maquinas/nota-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(req: Request) {
  const g = await guardar(req);
  if (g.resposta) return g.resposta;
  try {
    const u = new URL(req.url);
    const tipo = u.searchParams.get('tipo') === 'xml' ? 'xml' : 'pdf';
    const { buf, nome } = await arquivoDaNota(u.searchParams.get('id') || '', tipo, u.searchParams.get('nf'));
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': tipo === 'pdf' ? 'application/pdf' : 'application/xml; charset=utf-8',
        'Content-Disposition': `${tipo === 'pdf' && u.searchParams.get('download') !== '1' ? 'inline' : 'attachment'}; filename="${nome}"`,
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch (e) {
    return respostaErro(e, 'nota');
  }
}
