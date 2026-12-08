import { NextRequest, NextResponse, after } from "next/server";
import { supabase } from "@/lib/pos/supabase";
import { TBL_OS, TBL_LOGS_PPO, TBL_REQ_SOL, TBL_REQ_ATT, TBL_PEDIDOS } from "@/lib/pos/constants";
import { travaConcluida } from "@/lib/pos/trava-concluida";
import { getConfigPOS } from "@/lib/pos/config";
import { formatarDataBR, safeGet } from "@/lib/pos/utils";
import { sincronizarStatusPPV } from "@/lib/pos/sync-ppv";
import { logAndNotify } from "@/lib/server/audit-notify";
import { checarIrregularidade } from "@/lib/pos/checarIrregularidade";
import { normalizarAlimentacoes, agregadosAlimentacao, desligarAlimentacaoNoPdfAoEntrar } from "@/lib/pos/alimentacao-os";
import { linhasHistoricoRemocao, normalizarRemocoes } from "@/lib/pos/alimentacao-remocao";
import { parseValorMisto } from "@/lib/marketing/custos";
import { valorPecasDosPPVs } from "@/lib/pos/pecas-ppv";
import { totalExtras, type OmieEspelho } from "@/lib/pos/omie-espelho";
import { documentosAnteriores, type DocAnterior } from "@/lib/pos/omie-anteriores";
import { statusCobranca, type CobrancaStatus } from "@/lib/pos/cobranca-requisicoes-regras";
import { listarPaliativos, diasDoRelatorio } from "@/lib/pos/paliativos";
import { protegerRota, autorDe } from "@/lib/ajustes/permissao-server";

// GET: drawer da OS (POS) e o bloco da OS vinculada no drawer do PPV.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await protegerRota(_req, [{ modulo: "pos" }, { modulo: "ppv" }]);
  if (g.resposta) return g.resposta;
  const { id: idOs } = await params;
  const { data: res } = await supabase.from(TBL_OS).select("*").eq("Id_Ordem", idOs).limit(1);
  if (!res || !res.length) return NextResponse.json(null);
  // abriu a OS: acerta o total da capa (requisição/PPV mudaram por fora) depois de responder
  after(() => import("@/lib/pos/valor-total").then((m) => m.recalcularValorTotalOS(idOs)).catch(() => {}));

  const row = res[0];

  const servicoInternoVal = !!safeGet(row, "Servico_Interno");

  // Buscar requisições vinculadas (legado via Id_Req + novo via Requisicao.ordem_servico)
  // tipo/cobranca_*/valor_despeza: só nas requisições novas (tabela Requisicao) — cobrança (José, 26/10/2026)
  const requisicoes: Array<{ id: string; atualizada: boolean; valor: number; linkNota: string; material: string; solicitante: string; tipo?: string | null; cobranca_status?: CobrancaStatus | null; cobranca_motivo?: string | null; cobranca_por?: string | null; cobranca_em?: string | null; valor_despeza?: string | null }> = [];
  const idsJaAdicionados = new Set<string>();

  // 1. Legado: Id_Req (comma-separated, tabelas Supa-Solicitacao_Req / Supa-AtualizarReq)
  const idReqStr = safeGet(row, "Id_Req") as string;
  if (idReqStr) {
    const cleanIds = idReqStr.split(",").map((s: string) => s.trim()).filter(Boolean);
    const { data: sols } = await supabase.from(TBL_REQ_SOL).select("*").in("IdReq", cleanIds);
    const { data: atts } = await supabase.from(TBL_REQ_ATT).select("*").in("ReqREF", cleanIds);
    cleanIds.forEach((rid) => {
      const sol = (sols || []).find((s) => s.IdReq == rid);
      const att = (atts || []).find((a) => a.ReqREF == rid);
      requisicoes.push({
        id: rid, atualizada: !!att, valor: att ? parseFloat(att.ReqValor || 0) : 0,
        linkNota: "", material: sol ? sol.Material_Serv_Solicitado : "N/A",
        solicitante: sol ? sol.ReqEmail : "N/A",
      });
      idsJaAdicionados.add(rid);
    });
  }

  // 2. Novo: Requisicao.ordem_servico = idOs (tabela principal)
  const colsReq = "id, titulo, tipo, setor, solicitante, status, valor_despeza, valor_cobrado_cliente, recibo_fornecedor, fornecedor";
  let { data: reqsVinculadas, error: errReqs } = await supabase
    .from("Requisicao")
    .select(`${colsReq}, ordem_servico, created_at, cobranca_status, cobranca_motivo, cobranca_por, cobranca_em`)
    .eq("ordem_servico", idOs);
  // sem sql/requisicoes-cobranca.sql: lê sem as colunas da cobrança
  if (errReqs) ({ data: reqsVinculadas } = await supabase.from("Requisicao").select(colsReq).eq("ordem_servico", idOs) as unknown as { data: typeof reqsVinculadas });
  if (reqsVinculadas) {
    for (const r of reqsVinculadas) {
      const rid = String(r.id);
      if (idsJaAdicionados.has(rid)) continue;
      // valor_cobrado_cliente é TEXT misto BR/US ("127,48" / "560.00") — parseFloat cru perde centavos
      const valor = parseValorMisto(r.valor_cobrado_cliente);
      requisicoes.push({
        id: rid,
        atualizada: r.status !== "pedido" && !!r.recibo_fornecedor,
        valor,
        linkNota: r.recibo_fornecedor || "",
        material: r.titulo || "N/A",
        solicitante: r.solicitante || "N/A",
        tipo: r.tipo ?? null,
        cobranca_status: statusCobranca({ ...r, ordem_servico: idOs }),
        cobranca_motivo: r.cobranca_motivo ?? null,
        cobranca_por: r.cobranca_por ?? null,
        cobranca_em: r.cobranca_em ?? null,
        valor_despeza: r.valor_despeza ?? null,
      });
    }
  }

  // Buscar dados do técnico (fotos, assinaturas, etc).
  // Pode haver MAIS DE UM registro por OS (rascunhos) — por isso nada de maybeSingle(),
  // que estoura quando vem mais de uma linha. Pega o ENVIADO; senão o mais recente.
  const { data: tecRows } = await supabase
    .from("Ordem_Servico_Tecnicos")
    .select("IdOs, Status, Data, JustificativaAtraso, TipoServico, Motivo, ServicoRealizado, Chassis, Horimetro, Garantia, TotalHora, TotalKm, NomResp, FotoHorimetro, FotoChassis, FotoFrente, FotoDireita, FotoEsquerda, FotoTraseira, FotoVolante, FotoFalha1, FotoFalha2, FotoFalha3, FotoFalha4, FotoPecaNova1, FotoPecaNova2, FotoPecaInstalada1, FotoPecaInstalada2, AssCliente, AssTecnico, PecasInfo, JustificativaPecaExtra, CartaCorrecao, AlmocosFotos, FotoAlmoco, DiasExecucao, DataInicio, InicioHora, FinalHora, InicioKm, DataInicio2, InicioHora2, FinalHora2, InicioKm2, DataInicio3, InicioHora3, FinaHora3, InicioKm3")
    .eq("Ordem_Servico", idOs);
  const tecLista = ([...(tecRows || [])] as Record<string, unknown>[])
    .sort((a, b) => Number(b.IdOs || 0) - Number(a.IdOs || 0)); // mais recente primeiro
  const tecData = tecLista.find((t) => String(t.Status || "").toLowerCase() === "enviado")
    || tecLista[0]
    || null;

  // Fotos das notas de almoço enviadas pelo técnico (AlmocosFotos = [{data, foto}]).
  // Compat: se só houver o almoço único antigo (FotoAlmoco), casa com o 1º dia lançado.
  let almocosFotos: { data: string; foto: string }[] = [];
  if (tecData) {
    const raw = (tecData as Record<string, unknown>).AlmocosFotos;
    let arr: unknown[] = Array.isArray(raw) ? raw : [];
    if (typeof raw === "string") { try { const p = JSON.parse(raw); if (Array.isArray(p)) arr = p; } catch {} }
    almocosFotos = arr
      .map((x) => { const o = (x || {}) as Record<string, unknown>; return { data: String(o.data || "").slice(0, 10), foto: String(o.foto || "") }; })
      .filter((x) => x.data && x.foto);
    if (almocosFotos.length === 0 && (tecData as Record<string, unknown>).FotoAlmoco) {
      const ali = Array.isArray(safeGet(row, "Alimentacoes")) ? (safeGet(row, "Alimentacoes") as Record<string, unknown>[]) : [];
      const primeiro = ali.map((a) => String(a?.data || "").slice(0, 10)).filter(Boolean).sort()[0];
      if (primeiro) almocosFotos = [{ data: primeiro, foto: String((tecData as Record<string, unknown>).FotoAlmoco) }];
    }
  }

  // Nº do Pedido de Venda: usa a coluna Pedido_Venda; se vazia (envios antigos,
  // antes da coluna existir), busca o pedido_omie do(s) PPV(s) vinculado(s).
  let pedidoVenda = String(safeGet(row, "Pedido_Venda") || "");
  if (!pedidoVenda) {
    const ppvIds = String(safeGet(row, "ID_PPV") || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (ppvIds.length) {
      const { data: peds } = await supabase.from(TBL_PEDIDOS).select("id_pedido, pedido_omie").in("id_pedido", ppvIds);
      const nums = (peds || []).map((p) => String((p as Record<string, unknown>).pedido_omie || "").trim()).filter(Boolean);
      pedidoVenda = nums.join(", ");
    }
  }

  // OS e pedidos cancelados ao corrigir a nota (bloco Omie e de notas mostram "5185 → 5397")
  let omieAnteriores: DocAnterior[] = [];
  try {
    const { data: pedsAnt } = await supabase.from(TBL_PEDIDOS).select("id_pedido, faturamento_anterior").eq("Id_Os", idOs);
    omieAnteriores = documentosAnteriores(safeGet(row, "faturamento_anterior"), (pedsAnt || []) as { id_pedido: string; faturamento_anterior: unknown }[]);
  } catch { /* sem histórico */ }

  // relatórios paliativos do técnico (José, 05/11/2026) — sem a tabela vem []
  const paliativos = await listarPaliativos(supabase, idOs, { comDados: true });

  return NextResponse.json({
    omieAnteriores,
    paliativos,
    id: safeGet(row, "Id_Ordem"), nomeCliente: safeGet(row, "Os_Cliente"),
    cpfCliente: safeGet(row, "Cnpj_Cliente"), enderecoCliente: safeGet(row, "Endereco_Cliente"), cidadeCliente: safeGet(row, "Cidade_Cliente"),
    tecnicoResponsavel: safeGet(row, "Os_Tecnico"), tecnico2: safeGet(row, "Os_Tecnico2"),
    tipoServico: safeGet(row, "Tipo_Servico"), revisao: safeGet(row, "Revisao"),
    data: formatarDataBR(safeGet(row, "Data") as string),
    servicoSolicitado: safeGet(row, "Serv_Solicitado"),
    observacoes: safeGet(row, "Observacoes"),
    qtdHoras: safeGet(row, "Qtd_HR"), qtdKm: safeGet(row, "Qtd_KM"),
    valorHora: safeGet(row, "Valor_HR"), valorKm: safeGet(row, "Valor_KM"),
    status: safeGet(row, "Status"), ppv: safeGet(row, "ID_PPV"),
    projeto: safeGet(row, "Projeto"), ordemOmie: safeGet(row, "Ordem_Omie"),
    // faturada (NFS-e ou recibo): a tela tranca a fase — só pode ir para Concluída
    faturadoOmieEm: safeGet(row, "faturado_omie_em") || null,
    omieEspelho: safeGet(row, "Omie_Espelho") || null,
    pendenciaMahindra: (safeGet(row, "pendencia_mahindra") as { detalhes?: string[] } | null) || null,
    pedidoVenda,
    omieEnvioLog: safeGet(row, "Omie_Envio_Log") || "",
    motivoCancelamento: safeGet(row, "Motivo_Cancelamento"),
    substitutoTipo: safeGet(row, "Substituto_Tipo") || null,
    substitutoId: safeGet(row, "Substituto_Id") || null,
    relatorioTecnico: safeGet(row, "ID_Relatorio_Final"),
    infoRelatorio: safeGet(row, "ID_Relatorio_Final") ? { status: "OK", link: safeGet(row, "ID_Relatorio_Final") } : null,
    infoRequisicoes: requisicoes,
    descontoSalvo: safeGet(row, "Desconto"),
    descontoHora: safeGet(row, "Desconto_Hora"),
    descontoKm: safeGet(row, "Desconto_KM"),
    previsaoExecucao: safeGet(row, "Previsao_Execucao") || "",
    previsaoFaturamento: safeGet(row, "Previsao_Faturamento") || "",
    diasExecucao: (safeGet(row, "Dias_Execucao") as string) || "",
    dataFimServico: (safeGet(row, "Data_Fim_Servico") as string) || "",
    horaInicioServico: (safeGet(row, "Hora_Inicio_Servico") as string) || "",
    servicoNumero: safeGet(row, "Servico_Numero") || 0,
    servicoOficina: !!safeGet(row, "Servico_Oficina"),
    servicoInterno: servicoInternoVal,
    alimentacaoTecnico: !!safeGet(row, "Alimentacao_Tecnico"),
    alimentacaoValor: parseFloat(String(safeGet(row, "Alimentacao_Valor") || 0)),
    alimentacaoNoPdf: !!safeGet(row, "Alimentacao_No_PDF"),
    alimentacoes: Array.isArray(safeGet(row, "Alimentacoes")) ? safeGet(row, "Alimentacoes") : [],
    almocosFotos,
    horaInicioExec: safeGet(row, "Hora_Inicio_Exec") || "",
    horaChegada: safeGet(row, "Hora_Chegada") || "",
    horaFimExec: safeGet(row, "Hora_Fim_Exec") || "",
    dadosTecnico: tecData ? {
      status: tecData.Status || "",
      dataPreenchimento: tecData.Data || "",
      justificativaAtraso: tecData.JustificativaAtraso || null,
      tipoServico: tecData.TipoServico,
      diagnostico: tecData.Motivo,
      servicoRealizado: tecData.ServicoRealizado,
      chassis: tecData.Chassis,
      horimetro: tecData.Horimetro,
      garantia: tecData.Garantia,
      totalHora: tecData.TotalHora,
      totalKm: tecData.TotalKm,
      // dias com início, almoço e fim (José, 08/12/2026)
      dias: diasDoRelatorio(tecData),
      nomResponsavel: tecData.NomResp,
      justificativaPecaExtra: tecData.JustificativaPecaExtra,
      cartaCorrecao: tecData.CartaCorrecao || null,
      fotos: {
        horimetro: tecData.FotoHorimetro || null,
        chassis: tecData.FotoChassis || null,
        frente: tecData.FotoFrente || null,
        direita: tecData.FotoDireita || null,
        esquerda: tecData.FotoEsquerda || null,
        traseira: tecData.FotoTraseira || null,
        volante: tecData.FotoVolante || null,
        falha1: tecData.FotoFalha1 || null,
        falha2: tecData.FotoFalha2 || null,
        falha3: tecData.FotoFalha3 || null,
        falha4: tecData.FotoFalha4 || null,
        pecaNova1: tecData.FotoPecaNova1 || null,
        pecaNova2: tecData.FotoPecaNova2 || null,
        pecaInstalada1: tecData.FotoPecaInstalada1 || null,
        pecaInstalada2: tecData.FotoPecaInstalada2 || null,
      },
      assinaturas: {
        cliente: tecData.AssCliente || null,
        tecnico: tecData.AssTecnico || null,
      },
      pecasExtras: (() => {
        if (!tecData.PecasInfo) return [];
        try {
          const parsed = JSON.parse(String(tecData.PecasInfo));
          return parsed.filter((p: any) => p.origem === 'manual');
        } catch { return []; }
      })(),
    } : null,
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // só o drawer da OS (POS) edita
  const g = await protegerRota(req, [{ modulo: "pos" }]);
  if (g.resposta) return g.resposta;
  const { id: idOs } = await params;
  const dados = await req.json();
  dados.userName = autorDe(g.user); // autoria do login, nunca do corpo

  // Concluída só com a OS faturada no Omie, serviço interno ou motivo escrito (trava-concluida.ts).
  // OS que já está Concluída passa (editar uma concluída não trava).
  let motivoConcluidaSemFaturar: string | undefined;
  if (dados.status === "Concluída") {
    const t = await travaConcluida(idOs, typeof dados.motivoConcluir === "string" ? dados.motivoConcluir.slice(0, 500) : null);
    if (!t.ok) return NextResponse.json({ success: false, erro: t.erro, precisaMotivo: t.precisaMotivo }, { status: t.precisaMotivo ? 409 : 400 });
    motivoConcluidaSemFaturar = t.motivoLog;
  }

  // Log de mudanças
  const { data: resAtual } = await supabase.from(TBL_OS).select("*").eq("Id_Ordem", idOs);

  // OS FATURADA (NFS-e emitida pelo portal ou detectada no Omie): fase, nº do
  // Omie e o que compõe o valor não mudam mais por aqui (sql/pos-faturamento.sql).
  const travada = resAtual?.[0];
  if (travada?.faturado_omie_em) {
    const num = (v: unknown) => Math.round((parseFloat(String(v ?? 0).replace(",", ".")) || 0) * 100);
    const mudou =
      (String(dados.status ?? "") !== String(travada.Status ?? "") && dados.status !== "Concluída") ||
      String(dados.ordemOmie ?? "") !== String(travada.Ordem_Omie ?? "") ||
      String(dados.ppv ?? "") !== String(travada.ID_PPV ?? "") ||
      num(dados.qtdHoras) !== num(travada.Qtd_HR) || num(dados.qtdKm) !== num(travada.Qtd_KM) ||
      (dados.valorHora != null && num(dados.valorHora) !== num(travada.Valor_HR)) || (dados.valorKm != null && num(dados.valorKm) !== num(travada.Valor_KM)) ||
      num(dados.descontoValor) !== num(travada.Desconto) ||
      num(dados.descontoHora) !== num(travada.Desconto_Hora) || num(dados.descontoKm) !== num(travada.Desconto_KM);
    if (mudou) {
      return NextResponse.json({ success: false, erro: "Esta OS já foi faturada: só pode ir para Concluída; horas, km, descontos e peças não mudam mais. Recarregue a OS." }, { status: 409 });
    }
  }

  // A pessoa NÃO mexeu na fase (a janela manda a fase que estava quando abriu): fica a fase
  // de agora do banco. Sem isso, salvar qualquer campo com a janela aberta há um tempo
  // desfazia o que o robô de datas ou o Tratorilson tinham movido — e contava como decisão
  // da pessoa (23/10/2026: 47 viradas desfeitas assim, várias em segundos).
  if (resAtual && resAtual.length > 0 && typeof dados.statusAoAbrir === "string" && dados.statusAoAbrir === dados.status) {
    dados.status = safeGet(resAtual[0], "Status") as string;
  }

  if (resAtual && resAtual.length > 0) {
    const atual = resAtual[0];
    const stAt = safeGet(atual, "Status") as string;
    const agora = new Date();
    const dataFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(agora);
    const horaFmt = agora.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const logBase = { Id_ppo: idOs, Data_Acao: dataFmt, Hora_Acao: horaFmt, UsuEmail: dados.userName || "Sistema", Dias_Na_Fase: 0, Total_Dias_Aberto: 0 };

    if (stAt !== dados.status) {
      await supabase.from(TBL_LOGS_PPO).insert({ ...logBase, acao: dados.status === "Concluída" && motivoConcluidaSemFaturar ? `Concluída SEM faturar no Omie — motivo: ${motivoConcluidaSemFaturar}` : `Mudança para ${dados.status}`, Status_Anterior: stAt, Status_Atual: dados.status });
    }
    const campos = [
      { d: "tecnicoResponsavel", db: "Os_Tecnico", lbl: "Técnico" },
      { d: "tecnico2", db: "Os_Tecnico2", lbl: "Técnico 2" },
      { d: "nomeCliente", db: "Os_Cliente", lbl: "Cliente" },
      { d: "projeto", db: "Projeto", lbl: "Projeto" },
      { d: "servicoSolicitado", db: "Serv_Solicitado", lbl: "Descrição Serviço" },
      { d: "qtdHoras", db: "Qtd_HR", lbl: "Horas" },
      { d: "qtdKm", db: "Qtd_KM", lbl: "KM" },
    ];
    for (const c of campos) {
      const valDb = String(safeGet(atual, c.db) || "").trim();
      const valNovo = String(dados[c.d] || "").trim();
      if (valDb !== valNovo) {
        await supabase.from(TBL_LOGS_PPO).insert({ ...logBase, acao: `${c.lbl} alterado`, Status_Atual: dados.status });
      }
    }
    // Alimentação removida: quem (login), quando e o motivo escrito na tela
    if (Array.isArray(dados.alimentacoes)) {
      const linhas = linhasHistoricoRemocao(
        normalizarAlimentacoes(safeGet(atual, "Alimentacoes")),
        normalizarAlimentacoes(dados.alimentacoes),
        normalizarRemocoes(dados.remocoesAlimentacao),
      );
      for (const acao of linhas) {
        await supabase.from(TBL_LOGS_PPO).insert({ ...logBase, acao: acao.slice(0, 600), Status_Atual: dados.status });
      }
    }
  }

  // Calcular totais — peças COM o desconto percentual de cada PPV (antes
  // somava bruto e o desconto dado no PPV não mudava o Valor_Total da OS)
  const listaIds = String(dados.ppv || "").split(",").map((s: string) => s.trim()).filter(Boolean);
  const vPecas = (await valorPecasDosPPVs(listaIds)).total;

  // Somar valor das requisições vinculadas (tabela Requisicao.ordem_servico)
  let vReq = 0;
  const { data: reqsOS } = await supabase
    .from("Requisicao")
    .select("valor_cobrado_cliente")
    .eq("ordem_servico", idOs)
    .not("status", "in", '("lixeira","cancelada")');
  if (reqsOS) {
    for (const r of reqsOS) {
      // TEXT misto BR/US — "127,48" com parseFloat virava 127
      vReq += parseValorMisto(r.valor_cobrado_cliente);
    }
  }
  // Legado: Supa-AtualizarReq via Id_Req
  const idReqStrPatch = String((await supabase.from(TBL_OS).select("Id_Req").eq("Id_Ordem", idOs).limit(1)).data?.[0]?.Id_Req || "");
  if (idReqStrPatch) {
    const legacyIds = idReqStrPatch.split(",").map((s: string) => s.trim()).filter(Boolean);
    for (const rid of legacyIds) {
      const { data } = await supabase.from(TBL_REQ_ATT).select("ReqValor").eq("ReqREF", rid);
      if (data && data.length > 0) vReq += parseValorMisto(data[0].ReqValor);
    }
  }

  const configPatch = await getConfigPOS();
  // valor unitário editado na OS (dois cliques na linha hr/KM); sem ele, o da configuração
  const unitHr = parseFloat(dados.valorHora) > 0 ? parseFloat(dados.valorHora) : configPatch.valor_hora;
  const unitKm = parseFloat(dados.valorKm) > 0 ? parseFloat(dados.valorKm) : configPatch.valor_km;
  const vHoras = parseFloat(dados.qtdHoras || 0) * unitHr;
  const vKm = parseFloat(dados.qtdKm || 0) * unitKm;
  const desc = parseFloat(dados.descontoValor || 0);
  const descHora = parseFloat(dados.descontoHora || 0);
  const descKm = parseFloat(dados.descontoKm || 0);
  const vExtras = dados.omieEspelho ? totalExtras(dados.omieEspelho as OmieEspelho) : 0;
  const total = vHoras + vKm + vPecas + vReq + vExtras - desc - descHora - descKm;

  const baseUpdate: Record<string, unknown> = {
    Os_Cliente: dados.nomeCliente, Cnpj_Cliente: dados.cpfCliente, Endereco_Cliente: dados.enderecoCliente,
    Cidade_Cliente: dados.cidadeCliente || '',
    Os_Tecnico: dados.tecnicoResponsavel, Os_Tecnico2: dados.tecnico2,
    Tipo_Servico: dados.tipoServico, Revisao: dados.revisao,
    Serv_Solicitado: dados.servicoSolicitado, Serv_Realizado: null,
    Observacoes: dados.observacoes ?? null,
    Qtd_HR: parseFloat(dados.qtdHoras || 0), Qtd_KM: parseFloat(dados.qtdKm || 0),
    Valor_HR: unitHr, Valor_KM: unitKm,
    Valor_Total: total, Status: dados.status, ID_PPV: dados.ppv,
    ID_Relatorio_Final: dados.relatorioTecnico, Projeto: dados.projeto,
    Ordem_Omie: dados.ordemOmie, Motivo_Cancelamento: dados.motivoCancelamento,
    Substituto_Tipo: dados.substitutoTipo || null, Substituto_Id: dados.substitutoId || null,
    Desconto: desc,
    Desconto_Hora: descHora,
    Desconto_KM: descKm,
    Previsao_Execucao: dados.previsaoExecucao || null,
    Previsao_Faturamento: dados.previsaoFaturamento || null,
    Servico_Oficina: !!dados.servicoOficina,
    Hora_Inicio_Exec: dados.horaInicioExec || '',
    Hora_Chegada: dados.horaChegada || '',
    Hora_Fim_Exec: dados.horaFimExec || '',
    Dias_Execucao: dados.diasExecucao || '',
    Data_Fim_Servico: dados.dataFimServico || null,
    Hora_Inicio_Servico: dados.horaInicioServico || '',
    Servico_Numero: dados.servicoNumero || null,
    ...(() => {
      const temArray = Array.isArray(dados.alimentacoes);
      const lista = temArray ? normalizarAlimentacoes(dados.alimentacoes) : [];
      const agg = temArray ? agregadosAlimentacao(lista)
        : { tecnico: !!dados.alimentacaoTecnico, valor: parseFloat(dados.alimentacaoValor || 0), noPdf: !!dados.alimentacaoNoPdf };
      return {
        Alimentacao_Tecnico: agg.tecnico,
        Alimentacao_Valor: agg.valor,
        Alimentacao_No_PDF: agg.noPdf,
        ...(temArray ? { Alimentacoes: lista } : {}),
      };
    })(),
  };

  // Guarda contra salvamento STALE: um drawer aberto ANTES do envio do
  // relatório do técnico carrega relatorioTecnico vazio e status antigo —
  // salvar apagava o ID_Relatorio_Final e regredia o Status/Tipo que o app
  // tinha acabado de gravar (caso real: OS-0418, 10/08). Salvar nunca apaga
  // relatório existente por omissão.
  if (!String(dados.relatorioTecnico || "").trim()) {
    const { data: atualRow } = await supabase
      .from(TBL_OS)
      .select("ID_Relatorio_Final, Status, Tipo_Servico")
      .eq("Id_Ordem", idOs)
      .maybeSingle();
    const relExistente = String(atualRow?.ID_Relatorio_Final || "");
    if (relExistente) {
      baseUpdate.ID_Relatorio_Final = relExistente;
      // form stale também tenta voltar o status pra antes do relatório
      if (dados.status === "Aguardando ordem Técnico" && atualRow?.Status === "Relatório Concluído") {
        baseUpdate.Status = atualRow.Status;
        // e desfazer a marcação de garantia que o técnico gravou na OS mãe
        if (/garantia/i.test(String(atualRow?.Tipo_Servico || "")) && !/garantia/i.test(String(dados.tipoServico || ""))) {
          baseUpdate.Tipo_Servico = atualRow.Tipo_Servico;
        }
      }
    }
  }

  const { data: faseAntes } = await supabase.from(TBL_OS).select("Status").eq("Id_Ordem", idOs).maybeSingle();
  const { error } = await supabase.from(TBL_OS).update(baseUpdate).eq("Id_Ordem", idOs);

  if (error) {
    console.error("Erro Supabase update:", error);
    return NextResponse.json({ success: false, erro: `Erro ao salvar: ${error.message}` }, { status: 500 });
  }
  // entrou em orçamento ou de "Enviado Para Omie" em diante: alimentação sai do PDF (o usuário religa se quiser)
  await desligarAlimentacaoNoPdfAoEntrar(idOs, (faseAntes as { Status?: string } | null)?.Status, baseUpdate.Status as string).catch(() => {});

  if (dados.omieEspelho && typeof dados.omieEspelho === "object") {
    const { error: eEsp } = await supabase.from(TBL_OS).update({ Omie_Espelho: dados.omieEspelho }).eq("Id_Ordem", idOs);
    if (eEsp) console.warn(`[os-espelho] ${idOs}: não gravou Omie_Espelho (${eEsp.message}) — rode sql/pos-omie-espelho.sql`);
  }

  // PPVs vinculados: categoria pela OS + mesma previsão e parcelas (José, 14/10/2026)
  try {
    const { sincronizarPPVsComOS } = await import("@/lib/ppv/sync-os");
    await sincronizarPPVsComOS(idOs, { espelho: dados.omieEspelho || null, previsao: dados.previsaoFaturamento || null, usuario: dados.userName || "Sistema" });
  } catch (e) { console.warn(`[ppv-sync-os] ${idOs}: ${e instanceof Error ? e.message : e}`); }

  // Servico_Interno via RPC (bypassa schema cache do PostgREST)
  await supabase.rpc('set_servico_interno', { p_id_ordem: idOs, p_valor: !!dados.servicoInterno });
  // OS interna → PPVs vinculados viram Remessa automaticamente
  if (dados.servicoInterno) {
    await supabase.from("pedidos").update({ Tipo_Pedido: "Remessa" }).eq("Id_Os", idOs);
  }

  // Desvinculou um PPV pelo lado da OS (tirou da lista ID_PPV) → limpa o Id_Os
  // do pedido, senão o vínculo fica preso do lado do PPV e não dá pra trocar de ordem.
  try {
    const ppvIdsAtuais = String(dados.ppv || "").split(",").map((s: string) => s.trim()).filter(Boolean);
    let qDesv = supabase.from("pedidos").update({ Id_Os: "" }).eq("Id_Os", idOs);
    if (ppvIdsAtuais.length) qDesv = qDesv.not("id_pedido", "in", `(${ppvIdsAtuais.map((x) => `"${x}"`).join(",")})`);
    await qDesv;
  } catch (e) {
    console.error(`[os-desvincular-ppv] OS ${idOs} falhou (ignorado):`, e instanceof Error ? e.message : e);
  }

  // Trocou o cliente (ou o técnico) da OS → os PPVs vinculados acompanham,
  // pra ficar tudo alinhado: nome, CPF/CNPJ e técnico responsável.
  try {
    const nomeCli = String(dados.nomeCliente || "").trim();
    if (nomeCli) {
      const ppvIdsCli = String(dados.ppv || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      const filtroOr = `Id_Os.eq.${idOs}${ppvIdsCli.length ? `,id_pedido.in.(${ppvIdsCli.map((x) => `"${x}"`).join(",")})` : ""}`;
      const { data: pedsCli } = await supabase.from("pedidos").select("id_pedido, cliente, cliente_documento, tecnico").or(filtroOr);
      const docCli = String(dados.cpfCliente || "").trim();
      const tecOs = String(dados.tecnicoResponsavel || "").trim();
      const desatualizados = (pedsCli || []).filter((p) =>
        String(p.cliente || "").trim() !== nomeCli
        || (docCli && String(p.cliente_documento || "").trim() !== docCli)
        || (tecOs && String(p.tecnico || "").trim() !== tecOs));
      if (desatualizados.length) {
        await supabase.from("pedidos")
          .update({ cliente: nomeCli, ...(docCli ? { cliente_documento: docCli } : {}), ...(tecOs ? { tecnico: tecOs } : {}) })
          .in("id_pedido", desatualizados.map((p) => p.id_pedido));
        console.log(`[os-cliente→ppv] OS ${idOs}: cliente/técnico alinhado em ${desatualizados.length} PPV(s)`);
      }
    }
  } catch (e) {
    console.error(`[os-cliente→ppv] OS ${idOs} falhou (ignorado):`, e instanceof Error ? e.message : e);
  }

  // Alimentação -> Requisicao automática:
  //  - OS concluída: promove pra 'financeiro' (valor atualizado + nota)
  //  - OS CANCELADA: as despesas automáticas em aberto vão pra lixeira
  //  - OS em andamento: sincroniza as despesas EM ABERTO (fase Pedido) —
  //    lançou/editou/removeu alimentação, a requisição acompanha
  if (dados.status === "Concluída") {
    try {
      const { registrarAlimentacaoOS } = await import("@/lib/pos/alimentacao-os");
      const alim = await registrarAlimentacaoOS(idOs);
      if (alim.criada) {
        console.log(`[alimentacao-os] OS ${idOs} → ${alim.criadas} despesa(s) no financeiro (última #${alim.requisicaoId})`);
      } else if (alim.motivoPulado) {
        console.log(`[alimentacao-os] OS ${idOs} pulado: ${alim.motivoPulado}`);
      }
    } catch (e) {
      console.error(`[alimentacao-os] OS ${idOs} falhou (ignorado):`, e instanceof Error ? e.message : e);
    }
  } else if (Array.isArray(dados.alimentacoes) || dados.status === "Cancelada") {
    try {
      const { sincronizarAlimentacaoOS } = await import("@/lib/pos/alimentacao-os");
      const sync = await sincronizarAlimentacaoOS(idOs);
      if (!sync.pulado) {
        console.log(`[alimentacao-os] OS ${idOs} sync: +${sync.criadas} ~${sync.atualizadas} -${sync.removidas}`);
      }
    } catch (e) {
      console.error(`[alimentacao-os] OS ${idOs} sync falhou (ignorado):`, e instanceof Error ? e.message : e);
    }
  }

  // Sincroniza status do PPV vinculado
  await sincronizarStatusPPV(idOs, dados.status);

  // Notificar técnicos quando OS é cancelada
  if (dados.status === 'Cancelada') {
    try {
      const tecNomes = [dados.tecnicoResponsavel, dados.tecnico2].map((n: string) => (n || '').trim()).filter(Boolean)
      if (tecNomes.length > 0) {
        const motivo = dados.motivoCancelamento ? `: ${String(dados.motivoCancelamento).slice(0, 100)}` : ''
        const notifs = tecNomes.map((nome: string) => ({
          tecnico_nome: nome,
          tipo: 'os',
          titulo: `❌ OS ${idOs} cancelada`,
          descricao: `Cliente: ${dados.nomeCliente || 'N/I'}${motivo}`,
          link: `/os/${idOs}`,
          lida: false,
        }))
        await supabase.from('mecanico_notificacoes').insert(notifs)
        const { pushParaTecnico } = await import('@/lib/push-mecanicos')
        for (const n of notifs) {
          await pushParaTecnico(n.tecnico_nome, { titulo: n.titulo, descricao: n.descricao, link: n.link })
        }
      }
    } catch { /* best-effort */ }
  }

  // Re-checa pendência Mahindra se mudou Tipo_Servico, Revisao ou Projeto
  try {
    const pendencia = await checarIrregularidade({
      Projeto: dados.projeto,
      Serv_Solicitado: dados.servicoSolicitado,
      Tipo_Servico: dados.tipoServico,
      Revisao: dados.revisao,
      Status: dados.status,
      Data_Fim_Servico: dados.dataFimServico || null,
      Ordem_Omie: dados.ordemOmie || null,
    });
    await supabase.from(TBL_OS).update({ pendencia_mahindra: pendencia }).eq("Id_Ordem", idOs);
  } catch (e) {
    console.error('Erro ao re-checar irregularidade Mahindra:', e);
  }

  // Sincronizar agenda_tecnico com período de execução (início → faturamento)
  const tecNome = dados.tecnicoResponsavel || "";
  await supabase.from('agenda_tecnico').delete().eq('id_ordem', idOs);

  if (tecNome) {
    const entries: string[] = dados.diasExecucao
      ? (dados.diasExecucao as string).split(',').filter(Boolean)
      : dados.previsaoExecucao ? [dados.previsaoExecucao] : [];
    if (entries.length > 0) {
      await supabase.from('agenda_tecnico').insert(
        entries.map((entry: string) => {
          const [dia, horas] = entry.split(' ')
          const [hInicio, hFim] = (horas || '').split('-')
          return {
            tecnico_nome: tecNome,
            id_ordem: idOs,
            data_agendada: dia,
            turno: 'integral',
            cliente: dados.nomeCliente || null,
            endereco: dados.enderecoCliente || null,
            status: 'agendado',
            hora_inicio: hInicio || dados.horaInicioExec || '08:00',
            hora_fim: hFim || dados.horaFimExec || '',
          }
        })
      );
    }
  }

  // Atualizar endereço + recalcular rotas na agenda_visao quando endereço muda
  const enderecoNovo = dados.enderecoCliente || "";
  const cidadeNova = dados.cidadeCliente || "";
  if (enderecoNovo) {
    const { data: agendaRows } = await supabase
      .from("agenda_visao")
      .select("id, endereco, cidade, cliente")
      .eq("id_ordem", idOs);

    if (agendaRows && agendaRows.length > 0) {
      for (const row of agendaRows) {
        // Atualizar endereço e cidade + disparar recálculo
        await supabase.from("agenda_visao").update({
          endereco: enderecoNovo,
          cidade: cidadeNova,
          cliente: dados.nomeCliente || row.cliente,
          hora_inicio: dados.horaInicioExec || "",
          hora_fim: dados.horaFimExec || "",
          updated_at: new Date().toISOString(),
        }).eq("id", row.id);

        // Recalcular rota (geocode + distância) em background
        try {
          const { geocodificar, rotaDaOficina } = await import("@/lib/pos/ors");
          const coords = await geocodificar(enderecoNovo + ", Brasil");
          if (coords) {
            const rota = await rotaDaOficina(coords.lat, coords.lng);
            await supabase.from("agenda_visao").update({
              coordenadas: coords,
              tempo_ida_min: rota?.tempo_min || 0,
              distancia_ida_km: rota?.distancia_km || 0,
              tempo_volta_min: rota?.tempo_min || 0,
              distancia_volta_km: rota?.distancia_km || 0,
            }).eq("id", row.id);
          }
        } catch { /* geocode falhou, segue sem rota */ }
      }
    }
  }

  // Audit log + notificação para admins
  const userNameLog = dados.userName || "Sistema";
  await logAndNotify({
    userName: userNameLog, sistema: "pos", acao: "editar",
    entidade: "ordem_servico", entidadeId: idOs, entidadeLabel: `OS ${idOs} - ${dados.nomeCliente || ""}`,
    notifTitulo: `OS ${idOs} atualizada`,
    notifDescricao: `${userNameLog} editou a OS ${idOs}`,
    notifLink: `/pos?id=${idOs}`,
  });

  // Janela Mecânicos na hora: OS editada (interna, valores, técnico…) atualiza o dinheiro parado das telas abertas
  import("@/lib/mecanicos/ao-vivo-server")
    .then((m) => m.atualizarPosVendasAgora(`OS ${idOs} editada`, { leve: true }))
    .catch(() => {});

  return NextResponse.json({ success: true });
}
