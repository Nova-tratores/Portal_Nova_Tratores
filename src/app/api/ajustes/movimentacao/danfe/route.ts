import { NextRequest, NextResponse } from 'next/server';
import { parseConta, CONTA_DEFAULT } from '@/lib/ajustes/conta';
import { omieRequest, obterUrlDanfe } from '@/lib/ajustes/omie';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { supabase } from '@/lib/ajustes/supabase';

const BUCKET = 'notas-fiscais';

export const dynamic = 'force-dynamic';

// URL do DANFE (PDF) de um movimento. Query: conta, nCodNF (idDoc do movimento),
// numero (nº da NF, fallback via ConsultarNF), tipo=S|E (saída/entrada, p/ o
// fallback), serie (default 1).
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: 'estoque', acao: 'movimentacao-produto' }]);
  if (g.resposta) return g.resposta;
  const sp = req.nextUrl.searchParams;
  const conta = parseConta(sp.get('conta')) ?? CONTA_DEFAULT;
  const nCodNF = Number(sp.get('nCodNF')) || null;
  const numero = (sp.get('numero') || '').trim();
  const tipo = sp.get('tipo') === 'E' ? 'E' : 'S';
  const serie = sp.get('serie') || '1';
  try {
    // 0) PDF já guardado no nosso arquivo (notas_fiscais_docs + bucket privado
    //    notas-fiscais): link assinado do nosso Supabase, sem depender da Omie.
    if (nCodNF || numero) {
      try {
        let q = supabase.from('notas_fiscais_docs').select('pdf_path')
          .eq('conta_omie', String(conta).toUpperCase()).not('pdf_path', 'is', null);
        q = nCodNF ? q.eq('n_cod_nf', nCodNF)
          : q.eq('numero', numero.replace(/^0+/, '')).eq('tipo', tipo === 'E' ? 'entrada' : 'saida_produto');
        const { data } = await q.limit(1);
        const path = (data?.[0] as { pdf_path?: string } | undefined)?.pdf_path;
        if (path) {
          const { data: s } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
          if (s?.signedUrl) return NextResponse.json({ url: s.signedUrl, fonte: 'arquivo' });
        }
      } catch { /* cai para a Omie */ }
    }
    // 1) tentativa direta: o idDoc do movimento costuma ser o nCodNF
    if (nCodNF) {
      try {
        const r = await obterUrlDanfe(conta, nCodNF);
        return NextResponse.json({ url: r.url });
      } catch { /* cai pro fallback por número */ }
    }
    // 2) fallback: resolve o nCodNF pelo número da NF (padrão lib/estoque/notas-entrada)
    if (numero) {
      const consulta = await omieRequest('/produtos/nfconsultar/', 'ConsultarNF', {
        nNF: numero, serie, tpNF: tipo === 'E' ? '0' : '1', tpAmb: '1',
      }, conta) as { nCodNF?: number; nfCadastro?: { nCodNF?: number } };
      const cod = consulta?.nCodNF || consulta?.nfCadastro?.nCodNF;
      if (cod) {
        const r = await obterUrlDanfe(conta, cod);
        return NextResponse.json({ url: r.url });
      }
    }
    return NextResponse.json({ erro: 'DANFE não disponível para este documento' }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ erro: (e as { faultstring?: string }).faultstring || (e as Error).message }, { status: 500 });
  }
}
