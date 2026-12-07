import { NextRequest, NextResponse } from "next/server";
import { protegerRota } from "@/lib/ajustes/permissao-server";
import { supabaseFetch } from "@/lib/ppv/supabase";
import { TBL_LOGS } from "@/lib/ppv/constants";
import { dataHoraBR, eventosAlteracoes, msDoLog, ROTULOS_PPV, type LinhaAlteracao } from "@/lib/historico/alteracoes";

// Histórico do pedido: janela e detalhe do PPV.
// 07/12/2026: junta o logs_ppv (o que as rotas registram) com o histórico campo a campo do banco
// (historico_alteracoes, gatilho tg_historico_ppv) — pega o que nenhuma rota registrou, com os valores.
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: "ppv" }]);
  if (g.resposta) return g.resposta;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json([]);

  try {
    const [logsBrutos, alt] = await Promise.all([
      supabaseFetch<Record<string, unknown>[]>(`${TBL_LOGS}?id_ppv=eq.${id}&order=id.desc`),
      supabaseFetch<LinhaAlteracao[]>(
        `historico_alteracoes?select=em,operacao,campo,de,para,usuario_email,sistema&processo=eq.ppv&caso=eq.${encodeURIComponent(id)}&order=em.desc`,
      ).catch(() => [] as LinhaAlteracao[]),
    ]);

    let ultimo = Date.now();
    const logs = (logsBrutos || []).map((log) => {
      const bruto = String(log.data_hora || "");
      const t = msDoLog(bruto) ?? ultimo;
      ultimo = t;
      // alguns robôs gravam em ISO/UTC ("2026-12-07T16:15:00Z"): mostra na hora do Brasil como os outros
      return { t, item: /^\d{4}-\d{2}-\d{2}T/.test(bruto) ? { ...log, data_hora: dataHoraBR(t, false) } : log };
    });

    const eventos = eventosAlteracoes(alt || [], {
      rotulos: ROTULOS_PPV, campoFase: "status", oQue: "o pedido",
      logs: logs.map((l) => ({ t: l.t, usuario: String(l.item.usuario_email || "") })),
    });

    const tudo = [
      ...logs,
      ...eventos.map((e) => ({ t: e.t, item: { data_hora: dataHoraBR(e.t, false), acao: e.texto, usuario_email: e.usuario } as Record<string, unknown> })),
    ].map((x, i) => ({ ...x, i })).sort((a, b) => b.t - a.t || a.i - b.i);

    return NextResponse.json(tudo.map((x) => x.item));
  } catch (e) {
    console.error("Erro logs:", e);
    return NextResponse.json([]);
  }
}
