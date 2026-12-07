import { NextRequest, NextResponse } from "next/server";
import { exigirAcessoModulo } from "@/lib/ajustes/permissao-server";
import { supabaseFetch } from "@/lib/ppv/supabase";

// Mudanças de fase de UMA requisição guardadas pelo banco (processos_status_hist, gatilho
// tg_processos_hist_requisicao) — 07/12/2026. A tabela não é lida pelo navegador (RLS sem policy):
// a janela de Histórico usa isto para mostrar as fases ANTES do histórico completo
// (requisicao_historico) existir, inclusive as que o robô/OS fizeram sem passar pela tela.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await exigirAcessoModulo(req, "requisicoes");
  } catch (e) {
    const st = (e as { http?: number })?.http || 401;
    return NextResponse.json({ error: e instanceof Error ? e.message : "não autenticado" }, { status: st });
  }
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ error: "id inválido" }, { status: 400 });
  try {
    const fases = await supabaseFetch<unknown[]>(
      `processos_status_hist?select=status_de,status_para,usuario_id,usuario_email,criado_em&processo=eq.requisicoes&caso=eq.${id}&order=criado_em.asc,id.asc`,
    );
    return NextResponse.json({ fases: fases || [] });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "erro" }, { status: 500 });
  }
}
