// Uma rodada do inventário programado.
// GET: detalhe (participante da rodada ou quem gere os inventários).
// POST { acao }: contar · contar_dupla · desfazer_local · zerar_nao_encontradas · opcoes_locacao ·
//   aplicar_locacoes · atualizar_saldos · enviar · decidir · concluir_etapa · previa_omie ·
//   aprovar_e_aplicar · aplicar · cancelar · upload_url · anexo_salvar · anexo_remover.
// Contagem em partes (um notebook por parte): parte_criar · parte_editar · parte_finalizar · parte_remover ·
//   parte_leituras · leitura_desfazer · unificar_previa · unificar · unificar_desfazer · recontar ·
//   cruzar_opcoes · cruzar_itens (relatório NOVA × CASTRO juntando outro inventário).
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
    const digitaParte = !!d.partes?.partes?.some((p: { pessoa_id?: string | null }) => p.pessoa_id === g.s.u.id);
    const participa = [r.responsavel_id, r.aprovador1_id, r.aprovador2_id].includes(g.s.u.id) || digitaParte;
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
      case 'parte_usuarios': return NextResponse.json({ ok: true, usuarios: await inv.usuariosAtivos() });
      case 'parte_criar': return NextResponse.json({ ok: true, ...(await inv.criarParte(id, body, u)) });
      case 'parte_editar': return NextResponse.json({ ok: true, ...(await inv.editarParte(id, body, u)) });
      case 'parte_finalizar': return NextResponse.json({ ok: true, ...(await inv.finalizarParte(id, body, u)) });
      case 'parte_remover': return NextResponse.json(await inv.removerParte(id, body, u));
      case 'parte_leituras': return NextResponse.json({ ok: true, ...(await inv.leiturasDaParte(id, body, u, isAdmin)) });
      case 'leitura_desfazer': return NextResponse.json(await inv.desfazerLeitura(id, body, u));
      case 'unificar_previa': return NextResponse.json({ ok: true, ...(await inv.previaUnificar(id, u)) });
      case 'unificar': return NextResponse.json({ ok: true, ...(await inv.unificar(id, body, u)) });
      case 'unificar_desfazer': return NextResponse.json(await inv.desfazerUnificacao(id, u));
      case 'recontar': return NextResponse.json({ ok: true, ...(await inv.recontarItem(id, body, u, isAdmin)) });
      case 'cruzar_opcoes': return NextResponse.json({ ok: true, ...(await inv.rodadasParaCruzar(id, u.id, g.s.gestor)) });
      case 'cruzar_itens': return NextResponse.json({ ok: true, ...(await inv.itensParaCruzar(String(body?.outraId || ''), u.id, g.s.gestor)) });
      default: return NextResponse.json({ ok: false, erro: 'Ação desconhecida.' }, { status: 400 });
    }
  } catch (e) { return erroResposta(e); }
}
