// PDF da nota de um título (Baixar contas): acha a nota no arquivo de notas
// (notas_fiscais_docs) pela chave da NF-e que a Omie grava no título
// (contas_pagar/receber.raw->>chave_nfe) e entrega o PDF guardado. Sem PDF guardado,
// busca na Omie e guarda (mesmo caminho da tela de Notas).
// Permissão = a da tela Baixar contas: quem baixa o título pode ver a nota dele.
import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { COLS, guardarNota, lerArquivo, migracaoFaltando } from '@/lib/notas/cache-docs';
import { nomeArquivo, type LinhaDoc } from '@/lib/notas/cache-regras';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  // + Correção de contas (02/12/2026): a janela "Sem departamento" abre a nota de cada conta
  const g = await protegerRota(req, [{ modulo: 'financeiro', acao: 'baixa-contas' }, { modulo: 'ajustes', acao: 'baixa-contas' }, { modulo: 'financeiro', acao: 'correcao-contas' }, { modulo: 'ajustes', acao: 'correcao-contas' }]);
  if (g.resposta) return g.resposta;
  const sp = req.nextUrl.searchParams;
  const chave = String(sp.get('chave') || '').replace(/\D/g, '');
  const conta = String(sp.get('conta') || '').toUpperCase();
  if (chave.length !== 44) return NextResponse.json({ erro: 'chave da NF-e inválida' }, { status: 400 });

  try {
    let q = supabaseAdmin.from('notas_fiscais_docs').select(COLS).eq('chave_nfe', chave).order('id', { ascending: false }).limit(1);
    if (conta === 'NOVA' || conta === 'CASTRO') q = q.eq('conta_omie', conta);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    let l = ((data || [])[0] as unknown as LinhaDoc) || null;
    if (!l) return NextResponse.json({ erro: 'Esta nota ainda não está no arquivo de notas do portal (a entrada pode não ter sido concluída na Omie).' }, { status: 404 });

    if (!l.pdf_path) {
      const r = await guardarNota(l);
      if (r.bloqueio) return NextResponse.json({ erro: 'Omie bloqueou temporariamente as consultas. Tente em alguns minutos.' }, { status: 503 });
      if (r.omieFora) return NextResponse.json({ erro: 'Omie indisponível e esta nota ainda não estava guardada.' }, { status: 503 });
      const { data: d2 } = await supabaseAdmin.from('notas_fiscais_docs').select(COLS).eq('id', l.id).maybeSingle();
      l = (d2 as unknown as LinhaDoc) || l;
      if (!l.pdf_path) return NextResponse.json({ erro: r.erro || 'A Omie não devolveu o PDF desta nota.' }, { status: 404 });
    }
    const buf = await lerArquivo(l.pdf_path as string);
    if (!buf) return NextResponse.json({ erro: 'arquivo não encontrado no storage' }, { status: 404 });
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${nomeArquivo(l, 'pdf')}"`,
        'Cache-Control': 'private, max-age=300',
      },
    });
  } catch (e) {
    const msg = (e as Error).message || '';
    if (migracaoFaltando(msg)) return NextResponse.json({ erro: 'Arquivo de notas ainda não instalado no banco.' }, { status: 503 });
    return NextResponse.json({ erro: msg }, { status: 500 });
  }
}
