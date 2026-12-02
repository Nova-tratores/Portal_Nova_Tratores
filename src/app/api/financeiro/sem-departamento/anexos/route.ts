import { NextRequest, NextResponse } from 'next/server';
import { parseConta, CONTA_DEFAULT } from '@/lib/ajustes/conta';
import { omieRequest } from '@/lib/ajustes/omie';
import { protegerRota } from '@/lib/ajustes/permissao-server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Anexos que estão NO OMIE para uma conta a pagar/receber (janela "Sem departamento", 02/12/2026):
// ListarAnexo + ObterAnexo (link de download temporário do Omie). Só lê. Uma conta por vez, sob demanda
// (clique no botão), para não gastar a cota do Omie com as centenas de contas da lista.
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: 'financeiro', acao: 'correcao-contas' }, { modulo: 'ajustes', acao: 'correcao-contas' }]);
  if (g.resposta) return g.resposta;
  const sp = req.nextUrl.searchParams;
  const conta = parseConta(sp.get('conta')) ?? CONTA_DEFAULT;
  const tabela = sp.get('tipo') === 'receber' ? 'conta-receber' : 'conta-pagar';
  const id = Number(sp.get('id'));
  if (!Number.isFinite(id) || id <= 0) return NextResponse.json({ ok: false, erro: 'id inválido' }, { status: 400 });
  try {
    const r = await omieRequest('/geral/anexo/', 'ListarAnexo', { nPagina: 1, nRegPorPagina: 20, cTabela: tabela, nId: id }, conta);
    const lista = ((r?.listaAnexos || []) as Array<{ nIdAnexo: number; cNomeArquivo: string; cTipoArquivo?: string }>).slice(0, 10);
    const anexos = [];
    for (const a of lista) {
      try {
        const o = await omieRequest('/geral/anexo/', 'ObterAnexo', { cTabela: tabela, nId: id, nIdAnexo: a.nIdAnexo, cNomeArquivo: a.cNomeArquivo }, conta);
        anexos.push({ nome: a.cNomeArquivo, tipo: a.cTipoArquivo || null, url: o?.cLinkDownload || null });
      } catch {
        anexos.push({ nome: a.cNomeArquivo, tipo: a.cTipoArquivo || null, url: null });
      }
    }
    return NextResponse.json({ ok: true, anexos });
  } catch (e) {
    const err = e as { faultstring?: string; message?: string; bloqueio?: boolean };
    if (/n[aã]o.*registr|nenhum/i.test(String(err.faultstring || ''))) return NextResponse.json({ ok: true, anexos: [] });
    return NextResponse.json({ ok: false, erro: err.bloqueio ? 'O Omie bloqueou por excesso de pedidos; tente em alguns minutos.' : (err.faultstring || err.message || 'falha') }, { status: 502 });
  }
}
