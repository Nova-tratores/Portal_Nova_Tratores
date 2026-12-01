// Envio da proposta ao cliente.
// GET  -> telefone/e-mail do cliente (cadastro Omie ou manual) para pré-preencher.
// POST -> (multipart: pdf + canal) guarda o PDF num bucket PRIVADO, devolve um
//         link assinado (60 dias) e marca enviada_em/enviada_canal. Se a proposta
//         estava em "Enviar Proposta", passa para "Aguardando resposta cliente".
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKET = 'propostas-pdf';
const VALIDADE_LINK = 60 * 24 * 3600; // 60 dias
const so = (s: unknown) => String(s ?? '').replace(/\D/g, '');

async function idDe(ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: 'propostas' }]);
  if (g.resposta) return g.resposta;
  const id = await idDe(ctx);
  if (!id) return NextResponse.json({ error: 'Proposta inválida' }, { status: 400 });
  const { data: p } = await supabaseAdmin.from('Formulario').select('"Cliente", "Cpf/Cpnj"').eq('id', id).maybeSingle();
  if (!p) return NextResponse.json({ error: 'Proposta não encontrada' }, { status: 404 });
  const doc = so(p['Cpf/Cpnj']);
  const nome = String(p.Cliente || '').trim().replace(/[%_\\]/g, (c) => `\\${c}`); // ilike: nome exato, sem curinga
  let telefone = '', email = '';
  // Omie: o documento vem formatado; compara só os dígitos (lista curta pelo nome)
  if (nome) {
    const { data: omie } = await supabaseAdmin.from('Clientes_Omie').select('nome, "cpf/cnpj", telefone, email').ilike('nome', nome).limit(10);
    const o = (omie || []).find((c) => !doc || so(c['cpf/cnpj']) === doc) || (omie || [])[0];
    if (o) { telefone = String(o.telefone || ''); email = String(o.email || ''); }
    if (!telefone || !email) {
      const { data: man } = await supabaseAdmin.from('Cliente_Manual').select('nome, cppf_cnpj, num_telefone, email').ilike('nome', nome).limit(10);
      const m = (man || []).find((c) => !doc || so(c.cppf_cnpj) === doc) || (man || [])[0];
      if (m) { telefone = telefone || String(m.num_telefone || ''); email = email || String(m.email || ''); }
    }
  }
  return NextResponse.json({ telefone, email });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(req, [{ modulo: 'propostas' }]);
  if (g.resposta) return g.resposta;
  const id = await idDe(ctx);
  if (!id) return NextResponse.json({ error: 'Proposta inválida' }, { status: 400 });

  const form = await req.formData().catch(() => null);
  const pdf = form?.get('pdf');
  const canal = String(form?.get('canal') || 'pdf');
  if (!['whatsapp', 'email', 'pdf'].includes(canal)) return NextResponse.json({ error: 'Canal inválido' }, { status: 400 });

  let link: string | null = null;
  if (canal !== 'pdf') {
    if (!(pdf instanceof Blob) || pdf.size < 500) return NextResponse.json({ error: 'PDF não chegou' }, { status: 400 });
    if (pdf.size > 15 * 1024 * 1024) return NextResponse.json({ error: 'PDF grande demais (máx. 15 MB)' }, { status: 413 });
    await supabaseAdmin.storage.createBucket(BUCKET, { public: false }).catch(() => null); // já existe = ok
    const caminho = `${id}/proposta-${id}-${Date.now()}.pdf`;
    const up = await supabaseAdmin.storage.from(BUCKET).upload(caminho, pdf, { contentType: 'application/pdf', upsert: false });
    if (up.error) return NextResponse.json({ error: 'Não consegui guardar o PDF: ' + up.error.message }, { status: 500 });
    const ass = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(caminho, VALIDADE_LINK);
    if (ass.error || !ass.data?.signedUrl) return NextResponse.json({ error: 'Não consegui gerar o link: ' + (ass.error?.message || '') }, { status: 500 });
    link = ass.data.signedUrl;
  }

  const { data: atual } = await supabaseAdmin.from('Formulario').select('status').eq('id', id).maybeSingle();
  const patch: Record<string, unknown> = { enviada_em: new Date().toISOString(), enviada_canal: canal };
  if (atual?.status === 'Enviar Proposta') patch.status = 'AGUARDANDO RESPOSTA CLIENTE';
  const { error } = await supabaseAdmin.from('Formulario').update(patch).eq('id', id);
  if (error) {
    const falta = /enviada_/.test(error.message);
    return NextResponse.json({ error: falta ? 'Falta rodar sql/propostas-melhorias-2026-12.sql no Supabase.' : error.message, link }, { status: 500 });
  }
  await supabaseAdmin.from('audit_log').insert({
    user_id: g.user.id, user_nome: autorDe(g.user), sistema: 'Proposta Comercial', acao: 'enviar',
    entidade: 'proposta', entidade_id: String(id), detalhes: { canal, mudou_status: !!patch.status },
  }).then(() => null, () => null);

  return NextResponse.json({ ok: true, link, mudouStatus: !!patch.status });
}
