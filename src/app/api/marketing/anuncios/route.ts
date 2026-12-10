// /api/marketing/anuncios — Anúncios das máquinas (Fase 1).
// GET: painel (máquinas do estoque, anúncios, canais, meta, configuração, usuários, poderes).
// POST { acao, ... }: registrar · anuncio (renovar/pausar/reativar/remover/expirado/corrigir_preco) · editar ·
//   preco · ficha · canal_novo · canais · config · titulos (carga por links).
import { NextResponse } from 'next/server';
import { carregarPainel } from '@/lib/marketing/anuncios/server';
import {
  agirNoAnuncio, definirPreco, editarAnuncio, incluirCanal, registrarAnuncios, salvarCanais, salvarConfig, salvarFicha, titulosDosLinks,
  type AcaoAnuncio,
} from '@/lib/marketing/anuncios/acoes-server';
import { guardarAnuncios, respostaDeErro } from '@/lib/marketing/anuncios/rota';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await guardarAnuncios(req);
  if (g.resposta) return g.resposta;
  try {
    return NextResponse.json({ ok: true, ...(await carregarPainel(g.auth, g.poderes)) });
  } catch (e) { return respostaDeErro(e, 'painel'); }
}

export async function POST(req: Request) {
  const g = await guardarAnuncios(req);
  if (g.resposta) return g.resposta;
  const { auth, poderes } = g;
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, erro: 'Corpo inválido' }, { status: 400 }); }
  try {
    switch (body.acao) {
      case 'registrar': return NextResponse.json({ ok: true, ...(await registrarAnuncios(auth, body.anuncios as never)) });
      case 'anuncio': await agirNoAnuncio(auth, poderes, String(body.id), body.oque as AcaoAnuncio); break;
      case 'editar': await editarAnuncio(auth, poderes, String(body.id), body.campos as never); break;
      case 'preco': await definirPreco(auth, poderes, String(body.maquinaId), body.valor == null || body.valor === '' ? null : Number(body.valor)); break;
      case 'ficha': await salvarFicha(auth, String(body.maquinaId), body.ficha as never); break;
      case 'canal_novo': return NextResponse.json({ ok: true, canal: await incluirCanal(auth, body.canal as never) });
      case 'canais': await salvarCanais(auth, poderes, body.canais as never); break;
      case 'config': await salvarConfig(auth, poderes, body.config as never); break;
      case 'titulos': return NextResponse.json({ ok: true, titulos: await titulosDosLinks((body.links as string[]) || []) });
      default: return NextResponse.json({ ok: false, erro: 'Ação desconhecida' }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) { return respostaDeErro(e, String(body.acao)); }
}
