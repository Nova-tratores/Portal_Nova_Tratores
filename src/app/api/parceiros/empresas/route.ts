// Portal de Parceiros › empresas (só admin). Ver src/lib/parceiros/admin-server.ts.
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { ErroParceiros, listarEmpresas, salvarEmpresa } from '@/lib/parceiros/admin-server';

const SEGMENTOS = ['oficina', 'revenda', 'frotista', 'prefeitura', 'usina', 'outro'];
const MODULOS = ['pecas', 'kits', 'midias', 'catalogo'];

function erro(e: unknown) {
  if (e instanceof ErroParceiros) return NextResponse.json({ ok: false, erro: e.message }, { status: e.status });
  console.error('[api/parceiros/empresas]', e);
  return NextResponse.json({ ok: false, erro: 'Erro inesperado.' }, { status: 500 });
}

export async function GET(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  try {
    return NextResponse.json({ ok: true, empresas: await listarEmpresas() });
  } catch (e) { return erro(e); }
}

export async function POST(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  try {
    const b = await req.json().catch(() => ({}));
    const cnpj = String(b.cnpj ?? '').replace(/\D/g, '');
    if (!b.id && cnpj.length !== 14) return NextResponse.json({ ok: false, erro: 'CNPJ precisa ter 14 números.' }, { status: 400 });
    if (!b.id && !String(b.razao_social ?? '').trim()) return NextResponse.json({ ok: false, erro: 'Falta a razão social.' }, { status: 400 });
    if (b.empresa_atendente && !['NOVA', 'CASTRO'].includes(b.empresa_atendente)) return NextResponse.json({ ok: false, erro: 'Empresa atendente inválida.' }, { status: 400 });
    if (b.segmento && !SEGMENTOS.includes(b.segmento)) return NextResponse.json({ ok: false, erro: 'Segmento inválido.' }, { status: 400 });
    const limite = b.limite_usuarios === undefined ? undefined : Number(b.limite_usuarios);
    if (limite !== undefined && !(Number.isInteger(limite) && limite >= 1 && limite <= 100)) return NextResponse.json({ ok: false, erro: 'Limite de usuários entre 1 e 100.' }, { status: 400 });

    // só as chaves permitidas seguem (a ponte também recusa o resto)
    const p: Record<string, unknown> = {};
    if (b.id) p.id = String(b.id);
    if (cnpj) p.cnpj = cnpj;
    for (const k of ['razao_social', 'nome_fantasia', 'segmento', 'empresa_atendente', 'omie_codigo_cliente'] as const) {
      if (b[k] !== undefined) p[k] = b[k] === null ? '' : String(b[k]);
    }
    if (Array.isArray(b.modulos)) p.modulos = b.modulos.filter((m: unknown) => MODULOS.includes(String(m)));
    if (limite !== undefined) p.limite_usuarios = limite;
    if (!b.id && !p.empresa_atendente) p.empresa_atendente = 'NOVA';

    const id = await salvarEmpresa(p);
    console.log('[parceiros] empresa salva', id, 'por', autorDe(g.user));
    return NextResponse.json({ ok: true, id });
  } catch (e) { return erro(e); }
}
