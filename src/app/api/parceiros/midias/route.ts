// Portal de Parceiros › mídias DA NOVA (Marketing sobe; todos os parceiros veem). Só admin.
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { protegerRota, autorDe } from '@/lib/ajustes/permissao-server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { tipoPorConteudo } from '@/lib/parceiros-app/tipo-arquivo';

const BALDE = 'parceiros-midias';
const MAX = 25 * 1024 * 1024;

export async function GET(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  const { data, error } = await supabaseAdmin.rpc('par_admin_midias_nova');
  if (error) return NextResponse.json({ ok: false, erro: /PGRST202|Could not find/i.test(error.message) ? 'Falta ativar no banco (migration 0005).' : 'Erro ao listar.' }, { status: 500 });
  const lista = (data ?? []) as Array<{ id: string; caminho: string }>;
  // prévia para o Marketing: link assinado de 1 hora (o balde é privado)
  const comPrevia = await Promise.all(lista.map(async (m) => {
    const { data: u } = await supabaseAdmin.storage.from(BALDE).createSignedUrl(m.caminho, 3600);
    return { ...m, previa: u?.signedUrl ?? null };
  }));
  return NextResponse.json({ ok: true, midias: comPrevia });
}

export async function POST(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  try {
    const form = await req.formData();
    const arquivo = form.get('arquivo');
    if (!(arquivo instanceof File)) return NextResponse.json({ ok: false, erro: 'Escolha um arquivo.' }, { status: 400 });
    if (arquivo.size > MAX) return NextResponse.json({ ok: false, erro: 'Arquivo maior que 25 MB.' }, { status: 400 });
    const dados = new Uint8Array(await arquivo.arrayBuffer());
    const t = tipoPorConteudo(dados);
    if (!t) return NextResponse.json({ ok: false, erro: 'Tipo não aceito: foto (JPG, PNG, WEBP), vídeo (MP4, MOV) ou PDF.' }, { status: 400 });
    const caminho = `nova/${randomUUID()}.${t.ext}`;
    const up = await supabaseAdmin.storage.from(BALDE).upload(caminho, dados, { contentType: t.mime, upsert: false });
    if (up.error) throw up.error;
    const titulo = String(form.get('titulo') ?? '').trim() || arquivo.name.replace(/\.[^.]+$/, '');
    const { error } = await supabaseAdmin.rpc('par_admin_midia_criar', {
      p_titulo: titulo.slice(0, 120), p_tipo: t.tipo, p_mime: t.mime, p_bytes: dados.byteLength, p_caminho: caminho, p_autor: autorDe(g.user),
    });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[api/parceiros/midias]', e);
    return NextResponse.json({ ok: false, erro: 'Não deu para enviar agora.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const g = await protegerRota(req, [{ admin: true }]);
  if (g.resposta) return g.resposta;
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false, erro: 'Mídia inválida.' }, { status: 400 });
  const { error } = await supabaseAdmin.rpc('par_admin_midia_remover', { p_id: id });
  if (error) return NextResponse.json({ ok: false, erro: 'Erro ao tirar.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
