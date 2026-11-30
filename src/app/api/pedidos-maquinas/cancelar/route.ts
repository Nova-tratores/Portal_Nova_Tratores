// POST {id, motivo} -> cancela no portal (e na Omie, se já enviado)
// POST {id, motivo, nfe:true} -> cancela a NF-e (24 h) e destrava o pedido para refaturar (ação faturar)
import { guardar, autor, respostaErro } from '@/lib/pedidos-maquinas/server';
import { cancelarPedidoMaquina, cancelarNfePedidoMaquina } from '@/lib/pedidos-maquinas/omie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const g = await guardar(req, b?.nfe ? 'faturar' : 'cancelar');
  if (g.resposta) return g.resposta;
  try {
    if (b.nfe) return Response.json(await cancelarNfePedidoMaquina(b.id, String(b.motivo || ''), autor(g.user)));
    return Response.json(await cancelarPedidoMaquina(b.id, String(b.motivo || ''), autor(g.user)));
  } catch (e) {
    return respostaErro(e, 'cancelar');
  }
}
