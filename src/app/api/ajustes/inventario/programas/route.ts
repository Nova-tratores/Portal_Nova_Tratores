// Inventários programados — GET lista (+ usuários, famílias, prévia do escopo) · POST cria.
// Ver/criar = ajustes:inventario-programado (ou admin). Rodadas e aprovação: /rodadas.
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { sessaoDe, semPermissao, erroResposta } from '@/lib/ajustes/inventario-programado/rota';
import {
  listarProgramas, criarPrograma, usuariosAtivos, familiasComContagem, previaEscopo, lerConfig, sugerirChefe,
} from '@/lib/ajustes/inventario-programado/server';
import { buscarProdutos } from '@/lib/ajustes/ajuste-estoque';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  if (!g.s.gestor) return semPermissao();
  const sp = req.nextUrl.searchParams;
  try {
    if (sp.get('familias') === '1') return NextResponse.json({ ok: true, familias: await familiasComContagem() });
    if (sp.get('buscar') != null) {
      const conta = sp.get('conta') === 'CASTRO' ? 'CASTRO' : sp.get('conta') === 'NOVA' ? 'NOVA' : null;
      return NextResponse.json({ ok: true, produtos: await buscarProdutos(sp.get('buscar') || '', conta) });
    }
    if (sp.get('chefe')) return NextResponse.json({ ok: true, chefe: await sugerirChefe(sp.get('chefe')!) });
    if (sp.get('previa')) {
      let escopo: unknown = {};
      try { escopo = JSON.parse(sp.get('previa')!); } catch { /* vazio */ }
      return NextResponse.json({ ok: true, previa: await previaEscopo(escopo) });
    }
    const [programas, usuarios, config] = await Promise.all([listarProgramas(), usuariosAtivos(), lerConfig()]);
    return NextResponse.json({ ok: true, programas, usuarios, config, eu: g.s.u.id, admin: g.s.isAdmin });
  } catch (e) { return erroResposta(e); }
}

export async function POST(req: NextRequest) {
  const g = await sessaoDe(await autenticar(req));
  if (g.resposta) return g.resposta;
  if (!g.s.gestor) return semPermissao();
  try {
    const body = await req.json().catch(() => ({}));
    return NextResponse.json({ ok: true, ...(await criarPrograma(body, g.s.u)) });
  } catch (e) { return erroResposta(e); }
}
