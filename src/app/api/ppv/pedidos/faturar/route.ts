// POST /api/ppv/pedidos/faturar — fatura o Pedido de Venda no Omie (emite NF-e).
// EXIGE login + módulo PPV (ao contrário da rota /omie legada). Ato fiscal:
// a UI faz confirmação dupla; aqui garantimos permissão e anti-duplicidade.
import { NextRequest, NextResponse, after } from "next/server";
import { faturarPPVNoOmie, obterComunicacaoSefaz, atualizarOSdoPedidoFaturado } from "@/lib/ppv/omie";
import { conferirPPV } from "@/lib/ppv/conferencia-omie";
import { avisarUsuarioPorEmail } from "@/lib/notif/avisar-usuario";
import { autenticar } from "@/lib/auth/server";
import { temModuloPPV } from "@/lib/ppv/server";
import { logAndNotify, registrarAuditLog } from "@/lib/server/audit-notify";
import { buscarPPVPorId, registrarLog } from "@/lib/ppv/queries";
import { pendenciasDePreco, registrarMotivoDasPendencias, ErroDesconto } from "@/lib/ppv/descontos-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// a janela pode fechar ("avisar no sino"): o faturamento segue até o fim no servidor (molde do POS)
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const auth = await autenticar(req);
  if (!auth) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!temModuloPPV(auth)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  try {
    const body = await req.json();
    const id = body?.id;
    const categoria = body?.categoria;
    const userName = body?.userName || auth.email || "Sistema";
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID do PPV obrigatório" }, { status: 400 });
    }

    // Peça abaixo da tabela/custo sem motivo não sai na nota (11/12/2026 — PPV-0555 a R$ 1,00 sem motivo).
    // A janela mostra a lista e pede UM motivo; abaixo do custo exige a permissão.
    const detalhes = await buscarPPVPorId(id);
    if (detalhes && !/remessa/i.test(detalhes.tipoPedido || "")) {
      const pend = await pendenciasDePreco(detalhes).catch((e) => { console.warn(`[faturar PPV] ${id}: conferência de preço falhou: ${e instanceof Error ? e.message : e}`); return []; });
      if (pend.length) {
        const motivo = String(body?.motivoPrecos || "").trim();
        if (!motivo) {
          return NextResponse.json({ error: `${pend.length} peça(s) saem abaixo da tabela sem motivo. Diga o motivo para faturar.`, precosPendentes: pend }, { status: 409 });
        }
        try {
          await registrarMotivoDasPendencias(detalhes, pend, motivo, { id: auth.userId, nome: userName, isAdmin: auth.isAdmin, modulos: auth.modulos });
        } catch (e) {
          if (e instanceof ErroDesconto) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
          throw e;
        }
      }
    }
    // "Conferi os preços": fica registrado quem faturou com alerta e quais peças (antes não ficava em lugar nenhum)
    const conferidos = Array.isArray(body?.conferenciaPrecos) ? body.conferenciaPrecos.slice(0, 100) : [];
    if (conferidos.length) {
      await registrarLog(id, `Faturar com ${conferidos.length} alerta(s) de preço — conferido por ${userName}`, userName);
      await registrarAuditLog({ userId: auth.userId, userName, sistema: "ppv", acao: "faturar_precos_conferidos", entidade: "pedido", entidadeId: id, entidadeLabel: `PPV ${id}`, detalhes: { itens: conferidos } });
    }

    // Confere de novo AQUI (a janela conferiu antes, mas o pedido pode ter mudado no
    // meio, ou a chamada pode vir de fora da janela). Com diferença, só fatura se a
    // pessoa viu e escolheu "faturar assim mesmo".
    if (body?.aceitouDivergencias !== true) {
      const conf = await conferirPPV(id).catch(() => null);
      if (conf && !conf.pulado && !conf.erro && conf.divergencias.length) {
        return NextResponse.json({
          error: `O pedido no Omie está diferente do portal (${conf.divergencias.length} diferença(s)). Clique em "Conferir e tentar de novo".`,
          divergencias: conf.divergencias,
        }, { status: 409 });
      }
    }

    const resultado = await faturarPPVNoOmie(id, { categoria });
    const link = `/ppv?id=${id}`;
    if (!resultado.sucesso) {
      // quem faturou fica sabendo mesmo com a janela fechada (José, 23/10/2026)
      // a recusa/incerteza fica no audit_log (aba "Envios ao Omie" de /financeiro/notas) — antes não ficava em lugar nenhum
      if (!resultado.jaFaturado) await registrarAuditLog({
        userId: auth.userId, userName, sistema: "ppv",
        acao: resultado.pendente ? "faturar_desconhecido" : "faturar_erro",
        entidade: "pedido", entidadeId: id, entidadeLabel: `PPV ${id}`,
        detalhes: { erro: String(resultado.erro || ""), numeroPedido: resultado.numeroPedido, empresa: resultado.empresa, jaFaturado: resultado.jaFaturado || false },
      });
      await avisarUsuarioPorEmail(auth.email, "ppv", resultado.pendente ? `PPV ${id}: faturamento aguardando o Omie` : `PPV ${id}: o Omie recusou o faturamento`, String(resultado.erro || ""), link);
      // "pendente" (faturamento acionado, NF ainda não autorizada) NÃO é erro duro:
      // devolve 200 pra a UI mostrar "aguardando SEFAZ" em vez de erro vermelho.
      if (resultado.pendente) {
        return NextResponse.json({ success: false, pendente: true, error: resultado.erro, numeroPedido: resultado.numeroPedido, empresa: resultado.empresa });
      }
      return NextResponse.json({ error: resultado.erro, jaFaturado: resultado.jaFaturado }, { status: 400 });
    }

    // faturado pela tela do PPV: a OS dele larga o "Falta o pedido de peças" (OS-0965, 11/12/2026)
    await atualizarOSdoPedidoFaturado(id, resultado.nfNumero ? String(resultado.nfNumero) : null);

    await logAndNotify({
      userName, sistema: "ppv", acao: "faturar",
      entidade: "pedido", entidadeId: id, entidadeLabel: `PPV ${id}`,
      detalhes: { numeroPedido: resultado.numeroPedido, categoria, empresa: resultado.empresa, etapa: resultado.etapa },
      notifTitulo: `PPV ${id} faturada (NF-e)`,
      notifDescricao: `${userName} faturou a PPV ${id} no Omie (pedido nº ${resultado.numeroPedido}).`,
      notifLink: `/ppv?id=${id}`,
    });

    // NF-e: já saiu → avisa agora; senão acompanha a SEFAZ depois de responder (até ~4 min) e avisa quando sair
    const semZeros = (v: unknown) => String(v ?? "").replace(/^0+(?=\d)/, "");
    const pedidoTxt = resultado.numeroPedido ? ` do pedido ${semZeros(resultado.numeroPedido)}` : "";
    if (resultado.nfNumero) await avisarUsuarioPorEmail(auth.email, "ppv", `NF-e ${resultado.nfNumero}${pedidoTxt} pronta`, `PPV ${id} faturada no Omie (${resultado.empresa || ""}).`, link);
    else after(async () => {
      for (let i = 0; i < 8; i++) {
        await new Promise((ok) => setTimeout(ok, 30_000));
        const c = await obterComunicacaoSefaz(id, { refresh: true }).catch(() => null);
        if (c?.rejeitada) { await avisarUsuarioPorEmail(auth.email, "ppv", `PPV ${id}: NF-e ${semZeros(c.numero)} REJEITADA pela SEFAZ`, `Motivo: ${c.motivoRejeicao || "sem motivo"}. Transmita a nota de novo no Omie${pedidoTxt}.`, link); return; }
        if (c?.faturado && c.numero && !c.aguardandoSefaz) { await avisarUsuarioPorEmail(auth.email, "ppv", `NF-e ${semZeros(c.numero)}${pedidoTxt} pronta`, `PPV ${id} faturada no Omie.`, link); return; }
      }
      await avisarUsuarioPorEmail(auth.email, "ppv", `PPV ${id}: NF-e ainda em autorização`, `O pedido${pedidoTxt} foi faturado, mas a SEFAZ ainda não devolveu a NF-e. Confira no bloco de notas.`, link);
    });

    return NextResponse.json({
      success: true,
      aguardandoSefaz: resultado.aguardandoSefaz,
      numeroPedido: resultado.numeroPedido,
      nfNumero: resultado.nfNumero,
      etapa: resultado.etapa,
      empresa: resultado.empresa,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro interno";
    console.error("[API pedidos/faturar]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
