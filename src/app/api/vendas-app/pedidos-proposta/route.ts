// App de vendas -> pedido de proposta (Proposta Comercial › Pedidos dos vendedores).
// Chamado do navegador do app (CORS corsVendas) com o token do login. Só vendedor ATIVO.
//   GET              -> { pedidos } do vendedor, com a situação e o link do PDF quando aberta
//   GET ?catalogo=1  -> { estoque, catalogo } para escolher a máquina
//   POST { cliente_nome, item_modelo, origem, ... } -> cria o pedido
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { corsVendas } from '@/lib/vendas-app/cors';
import { validarPedido, criarPedido, pedidosDoVendedor, catalogoParaPedido, faltaTabela, MSG_SQL } from '@/lib/propostas/pedidos-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const METODOS = 'GET, POST, OPTIONS';
const responder = (req: NextRequest, body: unknown, status = 200) => NextResponse.json(body, { status, headers: corsVendas(req, METODOS) });

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsVendas(req, METODOS) });
}

async function vendedorAtivo(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return null;
  const { data } = await supabaseAdmin.from('vendedores').select('id, nome, ativo').eq('auth_uid', auth.userId).maybeSingle();
  return data && data.ativo !== false ? data : null;
}

export async function GET(req: NextRequest) {
  const vend = await vendedorAtivo(req);
  if (!vend) return responder(req, { error: 'Entre como vendedor.' }, 401);
  try {
    if (req.nextUrl.searchParams.get('catalogo')) return responder(req, await catalogoParaPedido());
    return responder(req, { pedidos: await pedidosDoVendedor(Number(vend.id)) });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    return responder(req, { error: faltaTabela(err) ? MSG_SQL : err.message || 'Erro' }, faltaTabela(err) ? 503 : 500);
  }
}

export async function POST(req: NextRequest) {
  const vend = await vendedorAtivo(req);
  if (!vend) return responder(req, { error: 'Entre como vendedor.' }, 401);
  const { pedido, erro } = validarPedido(await req.json().catch(() => ({})));
  if (!pedido) return responder(req, { error: erro }, 400);
  try {
    const id = await criarPedido(Number(vend.id), pedido);
    await supabaseAdmin.from('audit_log').insert({
      user_nome: vend.nome, sistema: 'Proposta Comercial', acao: 'pedido_vendedor', entidade: 'proposta_pedido',
      entidade_id: String(id), entidade_label: pedido.cliente_nome, detalhes: { modelo: pedido.item_modelo, origem: pedido.origem },
    }).then(() => null, () => null);
    return responder(req, { ok: true, id });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    return responder(req, { error: faltaTabela(err) ? MSG_SQL : err.message || 'Erro' }, faltaTabela(err) ? 503 : 500);
  }
}
