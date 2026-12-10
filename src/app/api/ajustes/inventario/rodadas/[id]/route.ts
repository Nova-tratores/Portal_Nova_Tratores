// Uma rodada do inventário programado.
// GET: detalhe (participante da rodada ou quem gere os inventários).
// POST { acao }: contar · contar_dupla · desfazer_local · zerar_nao_encontradas · opcoes_locacao ·
//   aplicar_locacoes · atualizar_saldos · enviar · decidir · concluir_etapa · previa_omie ·
//   aprovar_e_aplicar · aplicar · cancelar · upload_url · anexo_salvar · anexo_remover.
// Quem pode cada ação é decidido em lib/ajustes/inventario-programado/regras.ts (podeAcao).
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { sessaoDe, semPermissao, erroResposta } from '@/lib/ajustes/inventario-programado/rota';
import * as inv from '@/lib/ajustes/inventario-programado/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  try {
    const { id } = await ctx.params;
    const d = await inv.carregarRodada(id, g.s.u.id, g.s.isAdmin);
    const r = d.rodada;
    const participa = [r.responsavel_id, r.aprovador1_id, r.aprovador2_id].includes(g.s.u.id);
    if (!participa && !g.s.gestor) return semPermissao();
    return NextResponse.json({ ok: true, ...d, eu: g.s.u.id });
  } catch (e) { return erroResposta(e); }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  const { u, isAdmin } = g.s;
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    switch (String(body?.acao || '')) {
      case 'contar': return NextResponse.json({ ok: true, ...(await inv.contarItem(id, body, u, isAdmin)) });
      case 'contar_dupla': return NextResponse.json({ ok: true, ...(await inv.contarDupla(id, body, u, isAdmin)) });
      case 'desfazer_local': return NextResponse.json({ ok: true, ...(await inv.desfazerLocal(id, body, u, isAdmin)) });
      case 'zerar_nao_encontradas': return NextResponse.json({ ok: true, ...(await inv.zerarNaoEncontradas(id, body, u, isAdmin)) });
      case 'opcoes_locacao': return NextResponse.json({ ok: true, ...(await inv.opcoesLocacaoRodada(id)) });
      case 'aplicar_locacoes': return NextResponse.json({ ok: true, ...(await inv.aplicarLocacoes(id, u, isAdmin)) });
      case 'atualizar_saldos': return NextResponse.json({ ok: true, ...(await inv.atualizarSaldos(id, u, isAdmin)) });
      case 'enviar': return NextResponse.json(await inv.enviar(id, u, isAdmin));
      case 'decidir': return NextResponse.json(await inv.decidir(id, body, u, isAdmin));
      case 'concluir_etapa': {
        const r = await inv.concluirEtapa(id, u, isAdmin);
        if (r.aplicar) return NextResponse.json({ ok: true, ...r, resultado: await inv.aplicar(id, u, isAdmin) });
        return NextResponse.json({ ok: true, ...r });
      }
      case 'previa_omie': return NextResponse.json({ ok: true, ...(await inv.previaOmie(id, u, isAdmin)) });
      case 'aplicar': return NextResponse.json({ ok: true, resultado: await inv.aplicar(id, u, isAdmin) });
      case 'cancelar': return NextResponse.json(await inv.cancelar(id, body, u, isAdmin));
      case 'upload_url': return NextResponse.json({ ok: true, ...(await inv.urlDeUpload(id, body, u, isAdmin)) });
      case 'anexo_salvar': return NextResponse.json({ ok: true, ...(await inv.salvarAnexo(id, body, u, isAdmin)) });
      case 'anexo_remover': return NextResponse.json(await inv.removerAnexo(id, body, u, isAdmin));
      default: return NextResponse.json({ ok: false, erro: 'Ação desconhecida.' }, { status: 400 });
    }
  } catch (e) { return erroResposta(e); }
}
