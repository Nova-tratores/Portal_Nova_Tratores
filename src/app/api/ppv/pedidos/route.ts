import { NextRequest, NextResponse } from "next/server";
import { supabaseFetch, getValorInsensivel, formatarDataBR } from "@/lib/ppv/supabase";
import { TBL_PEDIDOS, TBL_ITENS, TBL_LOGS, TBL_OS } from "@/lib/ppv/constants";

// PPV com OS: categoria vem do tipo da OS (revisão → Revenda de Peças Revisão)
async function categoriaDaOS(osId: string): Promise<string | null> {
  const id = String(osId || "").trim();
  if (!id || /^nenhuma$/i.test(id)) return null;
  try {
    const os = await supabaseFetch<Record<string, unknown>[]>(`${TBL_OS}?Id_Ordem=eq.${encodeURIComponent(id)}&select=Tipo_Servico&limit=1`);
    if (!os?.length) return null;
    const { categoriaPPVPelaOS } = await import("@/lib/ppv/parcelas-condicao");
    return categoriaPPVPelaOS(String(os[0].Tipo_Servico || ""));
  } catch { return null; }
}

// Sempre que houver OS vinculada com projeto, o PPV copia o projeto da OS.
async function projetoDaOS(osId: string): Promise<string> {
  if (!osId) return "";
  try {
    const os = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_OS}?Id_Ordem=eq.${encodeURIComponent(osId)}&select=Projeto&limit=1`
    );
    return os && os.length ? String(getValorInsensivel(os[0], "Projeto") || "") : "";
  } catch { return ""; }
}
import { buscarPPVPorId, atualizarValorTotal, registrarLog, vincularPPVnaOS, gerarProximoId, sincronizarStatusComOS } from "@/lib/ppv/queries";
import { criarPedidoSchema, editarPedidoSchema } from "@/lib/ppv/schemas";
import { logAndNotify } from "@/lib/server/audit-notify";
import { soltarUnidadesDoPPV } from "@/lib/pecas/ppv-vinculo";
import { protegerRota, autorDe } from "@/lib/ajustes/permissao-server";
import { protegerRotaOuInterna } from "@/lib/auth/chamada-interna";
import { motivoClienteInativo } from "@/lib/clientes/inativo";
import { cancelarPeloSalvar } from "@/lib/ppv/cancelamento";

// GET - Listar kanban OU buscar por ID
// Quem lê: o PPV, o POS (PPV vinculado na OS, editar PPVs da OS) e Orçamentos
// (catálogo embutido no orçamento lista os PPVs abertos para "Adicionar produtos em…").
export async function GET(req: NextRequest) {
  const g = await protegerRota(req, [{ modulo: "ppv" }, { modulo: "pos" }, { modulo: "orcamentos" }]);
  if (g.resposta) return g.resposta;
  const id = req.nextUrl.searchParams.get("id");

  if (id) {
    const detalhes = await buscarPPVPorId(id);
    if (!detalhes) return NextResponse.json(null, { status: 404 });
    return NextResponse.json(detalhes);
  }

  // Sincroniza status com OS em background (não bloqueia resposta)
  sincronizarStatusComOS().catch(() => {});

  // `status_desde` vem da migration sql/ppv-status-hist.sql; se ela ainda não foi aplicada,
  // o PostgREST devolve 400 — cai pro select sem a coluna em vez de derrubar o kanban.
  const SEL_BASE = "id_pedido,cliente,tecnico,Tipo_Pedido,status,valor_total,desconto_percentual,data,observacao,email_usuario,pedido_omie,Id_Os,nf_numero,Projeto,previsao_faturamento,faturado_omie_em";
  const buscarPedidos = () =>
    supabaseFetch<Record<string, unknown>[]>(`${TBL_PEDIDOS}?select=${SEL_BASE},status_desde&order=data.desc`)
      .catch(() => supabaseFetch<Record<string, unknown>[]>(`${TBL_PEDIDOS}?select=${SEL_BASE}&order=data.desc`));
  const [dados, logsData] = await Promise.all([
    buscarPedidos(),
    supabaseFetch<Record<string, unknown>[]>(
      `${TBL_LOGS}?select=id_ppv,acao,usuario_email,data_hora&order=id.desc`
    ),
  ]);
  // fase ATUAL da OS de cada PPV: o PPV aparece na coluna da OS (lib/fases/fases.ts, José 29/10/2026).
  // Só as OS que interessam (abertas + as citadas pelos PPVs): a tabela inteira passa de 1000 linhas.
  const SEL_OS = "Id_Ordem,Status,ID_PPV";
  const idsOS = [...new Set((dados || []).map((r) => String(getValorInsensivel(r, "Id_Os") || "")).filter(Boolean))];
  const lotes: string[][] = [];
  for (let i = 0; i < idsOS.length; i += 80) lotes.push(idsOS.slice(i, i + 80));
  const ordens = (await Promise.all([
    supabaseFetch<Record<string, unknown>[]>(`${TBL_OS}?select=${SEL_OS}&Status=not.in.(Concluída,Cancelada)`).catch(() => []),
    ...lotes.map((l) => supabaseFetch<Record<string, unknown>[]>(`${TBL_OS}?select=${SEL_OS}&Id_Ordem=in.(${l.map((x) => `"${x}"`).join(",")})`).catch(() => [])),
  ])).flat();
  const faseDaOS = new Map<string, string>();
  const osDoPPV = new Map<string, string>(); // vínculo pelo lado da OS (lista ID_PPV)
  for (const o of ordens || []) {
    const idOs = String(o.Id_Ordem || "");
    faseDaOS.set(idOs, String(o.Status || ""));
    for (const p of String(o.ID_PPV || "").split(",").map((x) => x.trim()).filter(Boolean)) if (!osDoPPV.has(p)) osDoPPV.set(p, idOs);
  }

  // Mapa: id_ppv → último log (primeiro encontrado pois ordenado desc)
  const mapaUltimoLog: Record<string, { acao: string; usuario: string; data: string }> = {};
  (logsData || []).forEach((l) => {
    const idPpv = String(l.id_ppv || "");
    if (idPpv && !mapaUltimoLog[idPpv]) {
      mapaUltimoLog[idPpv] = {
        acao: String(l.acao || ""),
        usuario: String(l.usuario_email || ""),
        data: String(l.data_hora || ""),
      };
    }
  });

  const lista = (dados || []).map((r) => {
    const id = String(getValorInsensivel(r, "id_pedido") || "");
    const ultimoLog = mapaUltimoLog[id];
    return {
      id,
      cliente: getValorInsensivel(r, "cliente"),
      tecnico: getValorInsensivel(r, "tecnico"),
      tipo: getValorInsensivel(r, "Tipo_Pedido"),
      status: getValorInsensivel(r, "status"),
      valor: getValorInsensivel(r, "valor_total"),
      desconto: parseFloat(String(getValorInsensivel(r, "desconto_percentual") || 0)),
      data: getValorInsensivel(r, "data"),
      observacao: getValorInsensivel(r, "observacao"),
      criadoPor: getValorInsensivel(r, "email_usuario") || "",
      pedidoOmie: String(getValorInsensivel(r, "pedido_omie") || ""),
      osId: String(getValorInsensivel(r, "Id_Os") || "") || osDoPPV.get(id) || "",
      faseOS: faseDaOS.get(String(getValorInsensivel(r, "Id_Os") || "") || osDoPPV.get(id) || "") || "",
      faturadoEm: String(getValorInsensivel(r, "faturado_omie_em") || ""),
      nfNumero: String(getValorInsensivel(r, "nf_numero") || ""),
      projeto: String(getValorInsensivel(r, "Projeto") || ""),
      previsaoFaturamento: String(getValorInsensivel(r, "previsao_faturamento") || "").slice(0, 10),
      statusDesde: String(getValorInsensivel(r, "status_desde") || ""),
      ultimaAcao: ultimoLog?.acao || "",
      ultimoUsuario: ultimoLog?.usuario || "",
      ultimaData: ultimoLog?.data || "",
    };
  });

  return NextResponse.json(lista);
}

// POST - Criar novo pedido
// Quem cria: tela do PPV (novo lançamento e "Duplicador", que só exige o módulo),
// Orçamentos ("Gerar PPV" = orcamentos:gerar) e o catálogo pelo servidor
// (catalogo/criar-doc, chamada interna).
export async function POST(req: NextRequest) {
  const g = await protegerRotaOuInterna(req, [{ modulo: "ppv" }, { modulo: "orcamentos", acao: "gerar" }]);
  if (g.resposta) return g.resposta;
  try {
    const raw = await req.json();
    const parsed = criarPedidoSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join(", ") }, { status: 400 });
    }
    const dadosPPV = parsed.data;
    // Autoria vem do login; só a chamada interna (catálogo) traz o nome no corpo.
    if (!g.interno) dadosPPV.userName = autorDe(g.user);

    // Cliente inativo no Omie NÃO cria PPV (checa no espelho local)
    const motivoInativo = await motivoClienteInativo(dadosPPV.cliente);
    if (motivoInativo) {
      return NextResponse.json({ error: motivoInativo }, { status: 400 });
    }

    const tipo = dadosPPV.tipoPedido;
    const dataFormatada = formatarDataBR(new Date().toISOString(), true);
    const prefixo = tipo === "Remessa" ? "REM" : "PPV";
    const finalId = dadosPPV.idExistente || (await gerarProximoId(prefixo));

    // Projeto: o que o usuário informou manda; se vazio e tiver OS, copia da OS — a menos
    // que o usuário tenha desmarcado "usar o projeto da OS" (usarProjetoOS === false).
    const projetoInformado = (dadosPPV.projeto || "").trim();
    const projetoFinal = projetoInformado || (dadosPPV.usarProjetoOS === false ? "" : (await projetoDaOS(dadosPPV.osId))) || "";

    const novoDoc: Record<string, unknown> = {
      id_pedido: finalId,
      Tipo_Pedido: tipo,
      cliente: dadosPPV.cliente,
      tecnico: dadosPPV.tecnico,
      status: "Aguardando",
      valor_total: dadosPPV.valorTotal,
      observacao: dadosPPV.observacao,
      Motivo_Saida_Pedido: dadosPPV.motivoSaida,
      email_usuario: dadosPPV.userName || "Sistema",
      Id_Os: dadosPPV.osId,
      Projeto: projetoFinal,
    };
    if (!dadosPPV.idExistente) novoDoc.data = dataFormatada;

    const metodo = dadosPPV.idExistente ? "PATCH" : "POST";
    const endpoint = dadosPPV.idExistente
      ? `${TBL_PEDIDOS}?id_pedido=eq.${finalId}`
      : TBL_PEDIDOS;

    if (dadosPPV.idExistente) delete novoDoc.status;
    await supabaseFetch(endpoint, metodo, dadosPPV.idExistente ? novoDoc : [novoDoc]);
    await vincularPPVnaOS(dadosPPV.osId, finalId);
    await registrarLog(finalId, dadosPPV.idExistente ? "Editou cabeçalho" : "Criou lançamento", dadosPPV.userName || "Sistema");
    if (String(dadosPPV.osId || "").trim()) {
      const { sincronizarPPVsComOS } = await import("@/lib/ppv/sync-os");
      await sincronizarPPVsComOS(dadosPPV.osId, { soPPV: finalId, usuario: dadosPPV.userName || "Sistema" }).catch(() => {});
    }

    if (dadosPPV.produtosSelecionados.length > 0) {
      const movimentacoes = dadosPPV.produtosSelecionados.map((p) => ({
        Id: Math.floor(Math.random() * 9000000000) + 1000000000,
        Id_PPV: finalId,
        Data_Hora: dataFormatada,
        Tecnico: dadosPPV.tecnico,
        TipoMovimento: "Saída",
        CodProduto: p.codigo,
        Descricao: p.descricao,
        Qtde: String(p.quantidade),
        Preco: p.preco,
      }));
      await supabaseFetch(TBL_ITENS, "POST", movimentacoes);
      await atualizarValorTotal(finalId);
    }

    const userNameLog = dadosPPV.userName || "Sistema";
    const acaoPPV = dadosPPV.idExistente ? "editar" : "criar";
    await logAndNotify({
      userName: userNameLog, sistema: "ppv", acao: acaoPPV,
      entidade: "pedido", entidadeId: finalId, entidadeLabel: `PPV ${finalId} - ${dadosPPV.cliente}`,
      notifTitulo: dadosPPV.idExistente ? `PPV ${finalId} editada` : `Nova PPV criada: ${finalId}`,
      notifDescricao: `${userNameLog} ${dadosPPV.idExistente ? "editou" : "criou"} PPV ${finalId} para ${dadosPPV.cliente}`,
      notifLink: `/ppv?id=${finalId}`,
    });

    const detalhesCompletos = await buscarPPVPorId(finalId);
    return NextResponse.json({ id: finalId, detalhes: detalhesCompletos });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// PATCH - Editar pedido existente
export async function PATCH(req: NextRequest) {
  try {
    // Sem isto, um curl anônimo cancelava PPV e soltava as unidades rastreadas
    // (o hook de cancelamento mexe na máquina de estados do rastreio, cujo
    // contrato é escrita só autenticada). Módulo puro, granular ou admin.
    const g = await protegerRota(req, [{ modulo: "ppv" }]);
    if (g.resposta) return g.resposta;
    const raw = await req.json();
    const parsed = editarPedidoSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join(", ") }, { status: 400 });
    }
    const dados = parsed.data;
    dados.userName = autorDe(g.user); // autoria do login, não do corpo

    // Blindagem: pedido JÁ FATURADO (faturado_omie_em setado) não pode voltar de
    // fase — força "Concluída" se tentarem gravar outra coisa (menos Cancelada).
    let statusAntes: string | null = null;
    let tipoTravado = false; // já foi pro Omie: Pedido ⇄ Remessa não muda mais (lá é outro documento)
    try {
      const atual = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_PEDIDOS}?id_pedido=eq.${encodeURIComponent(dados.id)}&select=faturado_omie_em,status,pedido_omie,Tipo_Pedido&limit=1`,
      );
      statusAntes = atual?.[0] ? String(atual[0].status ?? '') : null;
      if (atual?.[0]?.pedido_omie && dados.tipoPedido && dados.tipoPedido !== String(atual[0].Tipo_Pedido || "Pedido")) { tipoTravado = true; dados.tipoPedido = String(atual[0].Tipo_Pedido || "Pedido"); }
      // cancelar pelo "salvar" deixava o pedido vivo no Omie: só pelo botão Cancelar pedido
      const naoCancela = cancelarPeloSalvar({ statusAntes, statusNovo: dados.status, pedidoOmie: atual?.[0]?.pedido_omie as string | null });
      if (naoCancela) return NextResponse.json({ error: naoCancela }, { status: 409 });
      if (atual?.[0]?.faturado_omie_em && !["Concluída", "Cancelada"].includes(dados.status)) {
        dados.status = "Concluída";
      }
    } catch { /* se falhar a checagem, segue com o status enviado */ }

    // Desconto agora só pela janela "Desconto" (com motivo, /api/ppv/descontos — 11/12/2026); o salvar do
    // pedido não mexe mais nele. Sem a migration (sql/ppv-descontos.sql) segue o jeito antigo.
    if (dados.desconto !== undefined) {
      const { lerRegistroDesconto } = await import("@/lib/ppv/descontos-server");
      const { tabela } = await lerRegistroDesconto(dados.id).catch(() => ({ tabela: false }));
      if (tabela) delete (dados as { desconto?: number }).desconto;
    }

    const payload: Record<string, unknown> = { status: dados.status };
    // Só quem MUDOU A FASE trava o acompanhamento da OS. Antes, qualquer salvamento
    // (fechar a janela já salva o pedido) marcava "mudado na mão" e o PPV parava de
    // seguir a OS para sempre (19 de 53 ligados a OS em 23/10/2026).
    if (statusAntes !== null && statusAntes !== dados.status) payload.status_manual_override = true;
    // Só inclui campos que foram realmente enviados (evita sobrescrever com "")
    if (dados.observacao !== undefined) payload.observacao = dados.observacao;
    if (dados.tecnico) payload.tecnico = dados.tecnico;
    if (dados.cliente) payload.cliente = dados.cliente;
    // Documento é quem IDENTIFICA o cliente (o nome tem homônimos com CNPJs diferentes).
    // "" = limpar (volta pro comportamento antigo, por nome).
    if (dados.clienteDocumento !== undefined) payload.cliente_documento = dados.clienteDocumento || null;
    if (dados.motivoCancelamento) payload.motivo_cancelamento = dados.motivoCancelamento;
    if (dados.pedidoOmie) payload.pedido_omie = dados.pedidoOmie;
    if (dados.osId !== undefined) payload.Id_Os = dados.osId;
    // Projeto: o que veio do form manda; se vazio e tiver OS, copia da OS.
    if (dados.projeto !== undefined) {
      const projetoInformado = (dados.projeto || "").trim();
      payload.Projeto = projetoInformado || (dados.usarProjetoOS === false ? "" : (await projetoDaOS(dados.osId))) || "";
    }
    if (dados.tipoPedido && !tipoTravado) payload.Tipo_Pedido = dados.tipoPedido;
    if (dados.motivoSaida) payload.Motivo_Saida_Pedido = dados.motivoSaida;
    payload.substituto_tipo = dados.substitutoTipo || null;
    payload.substituto_id = dados.substitutoId || null;
    if (dados.desconto !== undefined) payload.desconto_percentual = dados.desconto;
    // Campos do espelho Omie (Informações Adicionais + distribuição por departamento)
    if (dados.categoriaPedido !== undefined) payload.categoria_pedido = dados.categoriaPedido || null;
    if (dados.contaCorrente !== undefined) payload.conta_corrente = dados.contaCorrente || null;
    if (dados.cenarioFiscal !== undefined) payload.cenario_fiscal = dados.cenarioFiscal || null;
    if (dados.previsaoFaturamento !== undefined) payload.previsao_faturamento = dados.previsaoFaturamento || null;
    if (dados.numParcelas !== undefined) payload.num_parcelas = dados.numParcelas || null;
    if (dados.numContrato !== undefined) payload.num_contrato = dados.numContrato || null;
    if (dados.contato !== undefined) payload.contato = dados.contato || null;
    if (dados.dadosNF !== undefined) payload.dados_nf = dados.dadosNF || null;
    if (dados.consumoFinal !== undefined) payload.consumo_final = dados.consumoFinal;
    if (dados.departamentos !== undefined) payload.departamentos = dados.departamentos;

    // Buscar estado atual para comparar mudanças
    const estadoAtual = await buscarPPVPorId(dados.id);
    const osDoPPV = String(dados.osId !== undefined ? dados.osId : (estadoAtual?.osId || "")).trim();
    const catOS = await categoriaDaOS(osDoPPV);
    if (catOS) { dados.categoriaPedido = catOS; payload.categoria_pedido = catOS; }
    // vínculo novo com OS: previsão e parcelas passam a ser as da OS
    const vinculouAgora = dados.osId !== undefined && !!catOS && osDoPPV !== String(estadoAtual?.osId || "").trim();
    const userName = dados.userName || "Sistema";

    await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${dados.id}`, "PATCH", payload);
    // Remessa: CFOP + frete num PATCH À PARTE — se a coluna remessa_omie ainda não existir
    // no banco (sql/ppv-remessa-omie.sql não rodado), o resto do pedido salva igual.
    if (dados.remessaOmie !== undefined) {
      const { lerRemessaOmie } = await import("@/lib/ppv/remessa-omie");
      await supabaseFetch(`${TBL_PEDIDOS}?id_pedido=eq.${dados.id}`, "PATCH", { remessa_omie: lerRemessaOmie(dados.remessaOmie) })
        .catch((e) => console.warn(`[PPV ${dados.id}] remessa_omie não salvou (rodou o sql/ppv-remessa-omie.sql?):`, e instanceof Error ? e.message : e));
    }
    // desconto do PPV muda o total da OS ligada (capa do card do POS)
    if (dados.desconto !== undefined) { const { recalcularOSDoPPV } = await import("@/lib/pos/valor-total"); await recalcularOSDoPPV(dados.id); }
    // osId "" / "Nenhuma" = DESVINCULAR: o vincularPPVnaOS com ordem vazia
    // remove o PPV da lista ID_PPV de todas as OS (antes o `if (dados.osId)`
    // pulava a limpeza e o vínculo ficava preso na OS).
    if (dados.osId !== undefined) await vincularPPVnaOS(dados.osId || "", dados.id);
    if (vinculouAgora) {
      const { sincronizarPPVsComOS } = await import("@/lib/ppv/sync-os");
      await sincronizarPPVsComOS(osDoPPV, { soPPV: dados.id, usuario: dados.userName || "Sistema" }).catch(() => {});
    }

    // PPV → POS: trocou o cliente (nome/CPF-CNPJ) ou o técnico no PPV,
    // a OS vinculada acompanha — mesmo alinhamento que já existe no sentido
    // POS → PPV (o salvar da OS devolve os mesmos valores, sem briga).
    try {
      const osAlvo = String(dados.osId !== undefined ? dados.osId : (estadoAtual?.osId || "")).trim();
      if (osAlvo && (dados.cliente || dados.clienteDocumento !== undefined || dados.tecnico)) {
        const osRows = await supabaseFetch<Record<string, unknown>[]>(
          `Ordem_Servico?Id_Ordem=eq.${encodeURIComponent(osAlvo)}&select=Os_Cliente,Cnpj_Cliente,Os_Tecnico&limit=1`,
        );
        const osAtual = osRows?.[0];
        if (osAtual) {
          const patchOs: Record<string, unknown> = {};
          if (dados.cliente && String(osAtual.Os_Cliente || "").trim() !== dados.cliente.trim()) patchOs.Os_Cliente = dados.cliente.trim();
          const docNovo = String(dados.clienteDocumento || "").trim();
          if (docNovo && String(osAtual.Cnpj_Cliente || "").trim() !== docNovo) patchOs.Cnpj_Cliente = docNovo;
          if (dados.tecnico && String(osAtual.Os_Tecnico || "").trim() !== dados.tecnico.trim()) patchOs.Os_Tecnico = dados.tecnico.trim();
          if (Object.keys(patchOs).length) {
            await supabaseFetch(`Ordem_Servico?Id_Ordem=eq.${encodeURIComponent(osAlvo)}`, "PATCH", patchOs);
            const agora = new Date();
            await supabaseFetch("logs_ppo", "POST", {
              Id_ppo: osAlvo,
              Data_Acao: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(agora),
              Hora_Acao: agora.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" }),
              UsuEmail: userName,
              acao: `Sincronizado do ${dados.id}: ${Object.keys(patchOs).map((k) => (k === "Os_Cliente" ? "cliente" : k === "Cnpj_Cliente" ? "CPF/CNPJ" : "técnico")).join(", ")} alinhado(s)`,
              Status_Anterior: dados.status, Status_Atual: dados.status,
              Dias_Na_Fase: 0, Total_Dias_Aberto: 0,
            });
          }
        }
      }
    } catch (e) {
      console.error(`[ppv-cliente→os] ${dados.id} falhou (ignorado):`, e instanceof Error ? e.message : e);
    }

    // Entrou em "Orçamento Aprovado" (reserva confirmada) → confere se alguma
    // peça ficou com o estoque real no limite e avisa no sininho do portal.
    if (dados.status === "Orçamento Aprovado" && estadoAtual && estadoAtual.status !== "Orçamento Aprovado") {
      import("@/lib/ppv/estoque-reserva")
        .then(({ avisarEstoqueNoLimite }) => avisarEstoqueNoLimite(dados.id))
        .catch(() => { /* best-effort */ });
    }

    // PPV cancelado: solta as unidades rastreadas — reservas voltam ao
    // estoque; liberadas viram devolução pendente (conferência física)
    const virouCancelado = ["Cancelada", "Cancelado"].includes(String(dados.status || ""))
      && estadoAtual && !["Cancelada", "Cancelado"].includes(String(estadoAtual.status || ""));
    if (virouCancelado) {
      try { await soltarUnidadesDoPPV(dados.id, { id: null, nome: `${userName} (cancelamento do PPV)` }, "PPV cancelado"); } catch { /* best-effort */ }
    }

    // Registrar logs detalhados de cada mudança
    if (!estadoAtual) {
      await registrarLog(dados.id, `Dados atualizados`, userName);
    } else {
      let temMudanca = false;
      if (estadoAtual.status !== dados.status) {
        await registrarLog(dados.id, `Status: ${estadoAtual.status} → ${dados.status}`, userName);
        temMudanca = true;
      }
      if (dados.tecnico && estadoAtual.tecnico !== dados.tecnico) {
        await registrarLog(dados.id, `Técnico alterado: ${estadoAtual.tecnico || "—"} → ${dados.tecnico}`, userName);
        temMudanca = true;
      }
      if (dados.cliente && estadoAtual.cliente !== dados.cliente) {
        await registrarLog(dados.id, `Cliente alterado: ${estadoAtual.cliente || "—"} → ${dados.cliente}`, userName);
        temMudanca = true;
      }
      // Homônimos: o nome pode ser IGUAL e o cliente ser outro (CNPJ diferente).
      // Por isso a troca de documento também vira log.
      if (dados.clienteDocumento && (estadoAtual.clienteDocumento || "") !== dados.clienteDocumento) {
        await registrarLog(dados.id, `Cliente (CNPJ/CPF) alterado: ${estadoAtual.clienteDocumento || "—"} → ${dados.clienteDocumento}`, userName);
        temMudanca = true;
      }
      if (dados.tipoPedido && estadoAtual.tipoPedido !== dados.tipoPedido) {
        await registrarLog(dados.id, `Tipo alterado: ${estadoAtual.tipoPedido || "—"} → ${dados.tipoPedido}`, userName);
        temMudanca = true;
      }
      if (dados.motivoSaida && estadoAtual.motivoSaida !== dados.motivoSaida) {
        await registrarLog(dados.id, `Motivo de saída alterado: ${estadoAtual.motivoSaida || "—"} → ${dados.motivoSaida}`, userName);
        temMudanca = true;
      }
      if (dados.observacao !== undefined && estadoAtual.observacao !== dados.observacao) {
        await registrarLog(dados.id, `Observação alterada`, userName);
        temMudanca = true;
      }
      if (dados.substitutoId && !estadoAtual.substitutoId) {
        await registrarLog(dados.id, `Substituto definido: ${dados.substitutoTipo} ${dados.substitutoId}`, userName);
        temMudanca = true;
      }
      if (dados.desconto !== undefined && (estadoAtual.desconto || 0) !== dados.desconto) {
        await registrarLog(dados.id, `Desconto alterado: ${estadoAtual.desconto || 0}% → ${dados.desconto}%`, userName);
        temMudanca = true;
      }
      // ── Campos do espelho Omie (com nome legível resolvido das tabelas) ──
      const nomeDe = async (tabela: string, campoCod: string, codigo: string, campoNome: string): Promise<string> => {
        if (!codigo) return "—";
        try {
          const r = await supabaseFetch<Record<string, unknown>[]>(`${tabela}?${campoCod}=eq.${encodeURIComponent(codigo)}&select=${campoNome}&limit=1`);
          return String((r?.[0] as Record<string, unknown>)?.[campoNome] ?? codigo);
        } catch { return codigo; }
      };
      if (dados.categoriaPedido !== undefined && (estadoAtual.categoriaPedido || "") !== dados.categoriaPedido) {
        await registrarLog(dados.id, `Categoria: ${await nomeDe("categoria", "codigo", estadoAtual.categoriaPedido || "", "descricao")} → ${await nomeDe("categoria", "codigo", dados.categoriaPedido, "descricao")}`, userName); temMudanca = true;
      }
      if (dados.contaCorrente !== undefined && (estadoAtual.contaCorrente || "") !== dados.contaCorrente) {
        await registrarLog(dados.id, `Conta corrente: ${await nomeDe("conta_corrente", "codigo", estadoAtual.contaCorrente || "", "descricao")} → ${await nomeDe("conta_corrente", "codigo", dados.contaCorrente, "descricao")}`, userName); temMudanca = true;
      }
      if (dados.cenarioFiscal !== undefined && (estadoAtual.cenarioFiscal || "") !== dados.cenarioFiscal) {
        await registrarLog(dados.id, `Cenário fiscal: ${await nomeDe("cenario_fiscal", "codigo", estadoAtual.cenarioFiscal || "", "nome")} → ${await nomeDe("cenario_fiscal", "codigo", dados.cenarioFiscal, "nome")}`, userName); temMudanca = true;
      }
      if (dados.previsaoFaturamento !== undefined && String(estadoAtual.previsaoFaturamento || "").slice(0, 10) !== (dados.previsaoFaturamento || "").slice(0, 10)) {
        await registrarLog(dados.id, `Previsão de faturamento: ${String(estadoAtual.previsaoFaturamento || "—").slice(0, 10)} → ${dados.previsaoFaturamento || "—"}`, userName); temMudanca = true;
      }
      if (dados.numParcelas !== undefined && (estadoAtual.numParcelas || "") !== dados.numParcelas) {
        await registrarLog(dados.id, `Número de parcelas: ${estadoAtual.numParcelas || "—"} → ${dados.numParcelas}`, userName); temMudanca = true;
      }
      if (dados.contato !== undefined && (estadoAtual.contato || "") !== dados.contato) {
        await registrarLog(dados.id, `Contato: ${estadoAtual.contato || "—"} → ${dados.contato || "—"}`, userName); temMudanca = true;
      }
      if (dados.numContrato !== undefined && (estadoAtual.numContrato || "") !== dados.numContrato) {
        await registrarLog(dados.id, `Nº do contrato: ${estadoAtual.numContrato || "—"} → ${dados.numContrato || "—"}`, userName); temMudanca = true;
      }
      if (dados.dadosNF !== undefined && (estadoAtual.dadosNF || "") !== dados.dadosNF) {
        await registrarLog(dados.id, `Dados adicionais da NF alterados`, userName); temMudanca = true;
      }
      if (dados.consumoFinal !== undefined && !!estadoAtual.consumoFinal !== !!dados.consumoFinal) {
        await registrarLog(dados.id, `Nota p/ Consumo Final: ${dados.consumoFinal ? "Sim" : "Não"}`, userName); temMudanca = true;
      }
      if (dados.departamentos !== undefined) {
        const chave = (arr: { codigo: string; perc: number }[] | undefined) => JSON.stringify((arr || []).map((x) => [String(x.codigo), Number(x.perc)]).sort());
        if (chave(estadoAtual.departamentos) !== chave(dados.departamentos)) {
          const nomes = await Promise.all((dados.departamentos || []).map(async (x) => `${await nomeDe("departamento", "codigo", x.codigo, "descricao")} (${x.perc}%)`));
          await registrarLog(dados.id, `Departamentos: ${nomes.join(", ") || "nenhum"}`, userName); temMudanca = true;
        }
      }
      if (!temMudanca) {
        await registrarLog(dados.id, `Dados atualizados`, userName);
      }
    }

    await logAndNotify({
      userName, sistema: "ppv", acao: "editar",
      entidade: "pedido", entidadeId: dados.id, entidadeLabel: `PPV ${dados.id}`,
      notifTitulo: `PPV ${dados.id} atualizada`,
      notifDescricao: `${userName} editou PPV ${dados.id}`,
      notifLink: `/ppv?id=${dados.id}`,
    });

    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
