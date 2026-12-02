import { NextRequest, NextResponse } from 'next/server';
import { parseConta, CONTA_DEFAULT } from '@/lib/ajustes/conta';
import { obterDepartamentos } from '@/lib/ajustes/contas';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { gruposSemDepartamento } from '@/lib/financeiro/sem-departamento';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Caixa › Sem departamento: contas sem departamento agrupadas por fornecedor/cliente, com a sugestão
// de cada grupo e a lista de departamentos da empresa. Só lê. Mesma permissão da Correção de contas
// (quem grava é /api/ajustes/contas/corrigir-massa).
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: 'financeiro', acao: 'correcao-contas' }, { modulo: 'ajustes', acao: 'correcao-contas' }]);
  if (g.resposta) return g.resposta;
  const sp = req.nextUrl.searchParams;
  const tipo = sp.get('tipo') === 'receber' ? 'receber' : 'pagar';
  const conta = parseConta(sp.get('conta')) ?? CONTA_DEFAULT;
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('desde') || '') ? sp.get('desde') : null;
  try {
    const [dados, departamentos] = await Promise.all([gruposSemDepartamento(tipo, conta, desde), obterDepartamentos(conta)]);
    return NextResponse.json({ ok: true, tipo, conta, desde, ...dados, departamentos });
  } catch (e) {
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}
