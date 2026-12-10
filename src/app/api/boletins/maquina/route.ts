import { NextRequest, NextResponse } from 'next/server';
import { protegerRota } from '@/lib/ajustes/permissao-server';
import { boletinsParaMaquina } from '@/lib/boletins/maquina-server';
import { respostaErro, VER } from '@/lib/boletins/rota';

// GET /api/boletins/maquina?modelo=&chassi=&marca=&texto=
// Boletins PUBLICADOS que valem para uma máquina (bloco da OS do POS e da garantia).
// `texto` = projeto/descrição da OS ("MAHINDRA 6075 MDI…", "Modelo: …\nChassis: …") quando não há modelo/chassi soltos.
// Ver = mesma régua da tela /boletins (lib/boletins/acesso.ts).
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, VER);
  if (g.resposta) return g.resposta;
  try {
    const sp = req.nextUrl.searchParams;
    const corta = (k: string, n: number) => (sp.get(k) || '').slice(0, n);
    const r = await boletinsParaMaquina({ modelo: corta('modelo', 80), chassi: corta('chassi', 40), marca: corta('marca', 60), texto: corta('texto', 2000) });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return respostaErro(e);
  }
}
