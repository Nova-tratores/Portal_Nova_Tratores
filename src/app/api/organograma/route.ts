// Organograma (aba Processos de /atividades → "Organograma").
// GET: pessoas (portal + RH), responsabilidades, uso e chefes — admin ou módulo `atividades`.
// PATCH: grava o chefe / topo / fora / cargo de uma pessoa e, com `irmaos`, a ordem entre os
// colegas (arrastar e soltar) — só admin. Recusa círculo (409).
import { NextRequest, NextResponse } from 'next/server';
import { autenticar } from '@/lib/auth/server';
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { registrarAuditLog } from '@/lib/server/audit-notify';
import { criaCiclo, type VinculoOrg } from '@/lib/organograma/arvore';
import { gravarPosicoes, gravarVinculo, lerAcessos, limparPosicoes, lerOrganograma, lerVinculos, telasParaMarcar } from '@/lib/organograma/server';
import { esquecerPapeis } from '@/lib/organograma/papeis';

export const dynamic = 'force-dynamic';

const CHAVE = /^(u|rh):[A-Za-z0-9-]{1,64}$/;
const SEM_MIGRACAO = 'Falta aplicar sql/organograma.sql no Supabase para salvar os chefes.';

export async function GET(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!auth.isAdmin && !auth.modulos.includes('atividades')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  try {
    const dados = await lerOrganograma();
    // As permissões de cada pessoa só vão para admin.
    const acessos = auth.isAdmin ? await lerAcessos() : null;
    return NextResponse.json({ ...dados, podeEditar: auth.isAdmin, telas: telasParaMarcar(), acessos });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!auth.isAdmin) return NextResponse.json({ error: 'Só administrador edita o organograma' }, { status: 403 });

  const b = await req.json().catch(() => null) as Record<string, unknown> | null;

  // Modo Livre: posição dos cartões (várias de uma vez) ou "arrumar de novo" (apaga todas).
  if (b && (Array.isArray(b.posicoes) || b.limparPosicoes === true)) {
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000 ? Math.round(v) : null);
    const itens = Array.isArray(b.posicoes) ? (b.posicoes as Array<Record<string, unknown>>).slice(0, 500).map((p) => ({
      pessoa_chave: typeof p?.pessoa_chave === 'string' ? p.pessoa_chave : '', x: num(p?.x), y: num(p?.y),
    })) : [];
    if (itens.some((i) => !CHAVE.test(i.pessoa_chave) || i.x == null || i.y == null)) return NextResponse.json({ error: 'Posição inválida' }, { status: 400 });
    try {
      if (b.limparPosicoes === true) await limparPosicoes(); else await gravarPosicoes(itens, auth.userId);
      if (b.limparPosicoes === true) {
        const { data: eu } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', auth.userId).maybeSingle();
        await registrarAuditLog({ userId: auth.userId, userName: eu?.nome || auth.email || 'admin', sistema: 'organograma', acao: 'arrumar_automatico', entidade: 'organograma', entidadeId: 'posicoes', entidadeLabel: 'Organograma', detalhes: {} }).catch(() => {});
      }
      return NextResponse.json({ ok: true });
    } catch (e) {
      if ((e as { faltando?: boolean }).faltando) return NextResponse.json({ error: 'Falta aplicar sql/organograma-posicao-livre.sql no Supabase para salvar a posição dos cartões.', migracaoFaltando: true }, { status: 503 });
      return NextResponse.json({ error: (e as Error).message }, { status: 500 });
    }
  }

  const pessoa = typeof b?.pessoa_chave === 'string' ? b.pessoa_chave : '';
  if (!CHAVE.test(pessoa)) return NextResponse.json({ error: 'Pessoa inválida' }, { status: 400 });
  if (b?.gestor_chave != null && (typeof b.gestor_chave !== 'string' || !CHAVE.test(b.gestor_chave))) {
    return NextResponse.json({ error: 'Chefe inválido' }, { status: 400 });
  }
  if (b?.cargo != null && (typeof b.cargo !== 'string' || b.cargo.length > 80)) return NextResponse.json({ error: 'Cargo até 80 letras' }, { status: 400 });
  // Arrastar e soltar: a ordem final dos colegas sob o mesmo chefe (inclui a pessoa).
  let irmaos: string[] | null = null;
  if (b?.irmaos != null) {
    if (!Array.isArray(b.irmaos) || b.irmaos.length > 300 || !b.irmaos.every((c) => typeof c === 'string' && CHAVE.test(c)) || !b.irmaos.includes(pessoa)) {
      return NextResponse.json({ error: 'Ordem inválida' }, { status: 400 });
    }
    irmaos = [...new Set(b.irmaos as string[])];
  }

  try {
    const vinculos = await lerVinculos();
    const atual = vinculos.find((v) => v.pessoa_chave === pessoa);
    const novo: VinculoOrg = {
      ordem: atual?.ordem ?? 0,
      pessoa_chave: pessoa,
      gestor_chave: atual?.gestor_chave ?? null,
      topo: atual?.topo ?? false,
      fora: atual?.fora ?? false,
      cargo: atual?.cargo ?? null,
    };
    if ('gestor_chave' in (b || {})) { novo.gestor_chave = (b!.gestor_chave as string | null) || null; if (novo.gestor_chave) novo.topo = false; }
    if (typeof b?.topo === 'boolean') { novo.topo = b.topo; if (b.topo) novo.gestor_chave = null; }
    if (typeof b?.fora === 'boolean') novo.fora = b.fora;
    if ('cargo' in (b || {})) novo.cargo = (typeof b!.cargo === 'string' && b!.cargo.trim()) ? b!.cargo.trim() : null;

    if (criaCiclo(pessoa, novo.gestor_chave, vinculos.filter((v) => v.pessoa_chave !== pessoa))) {
      return NextResponse.json({ error: 'Essa pessoa já está acima de quem você escolheu como chefe — escolha outra.' }, { status: 409 });
    }
    if (irmaos) novo.ordem = irmaos.indexOf(pessoa) + 1;
    await gravarVinculo(novo, auth.userId);
    const ordens: Record<string, number> = {};
    if (irmaos) {
      const porChave = new Map(vinculos.map((v) => [v.pessoa_chave, v]));
      for (const [i, c] of irmaos.entries()) {
        if (c === pessoa) continue;
        ordens[c] = i + 1;
        const v = porChave.get(c);
        if (v && v.ordem === i + 1) continue;
        await gravarVinculo({ pessoa_chave: c, gestor_chave: v?.gestor_chave ?? null, topo: v?.topo ?? false, fora: v?.fora ?? false, cargo: v?.cargo ?? null, ordem: i + 1 }, auth.userId);
      }
    }
    esquecerPapeis(); // cargo mudou: a Administração e as telas por cargo releem

    const { data: eu } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', auth.userId).maybeSingle();
    await registrarAuditLog({
      userId: auth.userId, userName: eu?.nome || auth.email || 'admin', sistema: 'organograma', acao: 'editar',
      entidade: 'pessoa', entidadeId: pessoa, entidadeLabel: typeof b?.nome === 'string' ? b.nome : pessoa,
      detalhes: { de: atual || null, para: novo },
    }).catch(() => {});
    return NextResponse.json({ ok: true, vinculo: novo, ordens });
  } catch (e) {
    if ((e as { faltando?: boolean }).faltando) return NextResponse.json({ error: SEM_MIGRACAO, migracaoFaltando: true }, { status: 503 });
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
