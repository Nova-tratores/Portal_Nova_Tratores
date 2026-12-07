import { NextRequest, NextResponse } from "next/server";
import { protegerRota } from "@/lib/ajustes/permissao-server";
import { supabase } from "@/lib/pos/supabase";
import { TBL_LOGS_PPO } from "@/lib/pos/constants";
import { dataHoraBR, eventosAlteracoes, msDoLog, ROTULOS_POS, type LinhaAlteracao } from "@/lib/historico/alteracoes";

// linha do tempo do drawer da OS (POS)
// 07/12/2026: junta o logs_ppo (o que as rotas registram) com o histórico campo a campo do banco
// (historico_alteracoes, gatilho tg_historico_pos) — pega o que nenhuma rota registrou, com os valores.
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: "pos" }]);
  if (g.resposta) return g.resposta;
  const osId = req.nextUrl.searchParams.get("osId");
  if (!osId) return NextResponse.json([]);

  try {
    const [{ data, error }, alt] = await Promise.all([
      supabase.from(TBL_LOGS_PPO).select("*").eq("Id_ppo", osId).order("id", { ascending: false }),
      supabase.from("historico_alteracoes").select("em, operacao, campo, de, para, usuario_email, sistema")
        .eq("processo", "pos").eq("caso", osId).order("em", { ascending: false }),
    ]);

    if (error) {
      console.error("Erro ao buscar logs:", error);
      return NextResponse.json([]);
    }

    // tempo de cada log (sem data legível herda o do log mais novo, para não sair do lugar)
    let ultimo = Date.now();
    const logs = (data || []).map((log) => {
      const t = msDoLog(`${log.Data_Acao} ${log.Hora_Acao}`) ?? ultimo;
      ultimo = t;
      return {
        t,
        item: {
          data: log.Data_Acao + " " + log.Hora_Acao,
          acao: log.acao,
          usuario: log.UsuEmail,
          extra: log.Dias_Na_Fase > 0 ? `Ficou ${log.Dias_Na_Fase} dias nesta fase.` : "",
        },
      };
    });

    const eventos = alt.error ? [] : eventosAlteracoes((alt.data || []) as LinhaAlteracao[], {
      rotulos: ROTULOS_POS, campoFase: "Status", oQue: "a OS",
      logs: logs.map((l) => ({ t: l.t, usuario: String(l.item.usuario || "") })),
    });

    const tudo = [
      ...logs,
      ...eventos.map((e) => ({ t: e.t, item: { data: dataHoraBR(e.t), acao: e.texto, usuario: e.usuario, extra: "" } })),
    ].map((x, i) => ({ ...x, i })).sort((a, b) => b.t - a.t || a.i - b.i);

    return NextResponse.json(tudo.map((x) => x.item));
  } catch (err) {
    console.error("Erro inesperado ao buscar logs:", err);
    return NextResponse.json([]);
  }
}
