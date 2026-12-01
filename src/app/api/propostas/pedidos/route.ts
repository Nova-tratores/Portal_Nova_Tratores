// Portal › Proposta Comercial › Pedidos dos vendedores.
//   GET                                   -> { pedidos } (todos, mais novos primeiro)
//   PATCH { id, acao: 'cancelar', motivo } -> não atende (avisa o vendedor)
//   POST  multipart { pdf, proposta_id, pedido_id? }
//         com pedido_id -> liga o pedido à proposta, guarda o PDF e avisa o vendedor
//         sem pedido_id -> troca o PDF dos pedidos já ligados a essa proposta (proposta editada)
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { listarPedidos, abrirPedido, guardarPdf, cancelarPedido, faltaTabela, MSG_SQL } from '@/lib/propostas/pedidos-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const erro = (e: unknown) => {
  const err = e as { code?: string; message?: string };
  return NextResponse.json({ error: faltaTabela(err) ? MSG_SQL : err.message || 'Erro' }, { status: faltaTabela(err) ? 503 : 500 });
};

export async function GET(req: Request) {
  const g = await protegerRota(req, [{ modulo: 'propostas' }]);
  if (g.resposta) return g.resposta;
  const prop = Number(new URL(req.url).searchParams.get('proposta'));
  try {
    const pedidos = await listarPedidos();
    // ?proposta=ID -> só diz se essa proposta veio de pedido de vendedor (a edição atualiza o PDF dele)
    if (prop) return NextResponse.json({ ligado: pedidos.some((p) => p.proposta_id === prop && p.status === 'aberta') });
    return NextResponse.json({ pedidos });
  } catch (e) { return erro(e); }
}

export async function PATCH(req: Request) {
  const g = await protegerRota(req, [{ modulo: 'propostas', acao: 'editar' }]);
  if (g.resposta) return g.resposta;
  const b = await req.json().catch(() => ({}));
  if (b.acao !== 'cancelar' || !Number(b.id)) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });
  try { await cancelarPedido(Number(b.id), String(b.motivo || '').slice(0, 500), autorDe(g.user)); return NextResponse.json({ ok: true }); }
  catch (e) { return erro(e); }
}

export async function POST(req: Request) {
  const g = await protegerRota(req, [{ modulo: 'propostas' }]);
  if (g.resposta) return g.resposta;
  const form = await req.formData().catch(() => null);
  const propostaId = Number(form?.get('proposta_id'));
  const pedidoId = Number(form?.get('pedido_id')) || null;
  const pdf = form?.get('pdf');
  if (!propostaId) return NextResponse.json({ error: 'Proposta inválida' }, { status: 400 });
  const blob = pdf instanceof Blob && pdf.size > 500 ? pdf : null;
  if (blob && blob.size > 15 * 1024 * 1024) return NextResponse.json({ error: 'PDF grande demais' }, { status: 413 });
  try {
    if (pedidoId) { await abrirPedido(pedidoId, propostaId, blob, autorDe(g.user)); return NextResponse.json({ ok: true }); }
    if (!blob) return NextResponse.json({ ok: true, ligados: 0 });
    return NextResponse.json({ ok: true, ...(await guardarPdf(propostaId, blob)) });
  } catch (e) { return erro(e); }
}
