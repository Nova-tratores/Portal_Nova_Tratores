// Portal de Parceiros › preencher o cadastro pelo CNPJ (cadastro de clientes do Omie no portal). Só admin.
import { NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { buscarClientePorCnpj } from '@/lib/parceiros/admin-server';

export async function GET(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  const cnpj = new URL(req.url).searchParams.get('cnpj') ?? '';
  return NextResponse.json({ ok: true, clientes: await buscarClientePorCnpj(cnpj) });
}
