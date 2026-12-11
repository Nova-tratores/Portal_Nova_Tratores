// =============================================
// FUNÇÕES SERVER-SIDE COMPARTILHADAS
// Centraliza buscarPPVPorId, atualizarValorTotal,
// registrarLog, vincularPPVnaOS — sem duplicação.
// =============================================

import { supabaseFetch, getValorInsensivel, formatarDataBR } from "./supabase";
import { TBL_PEDIDOS, TBL_ITENS, TBL_LOGS, TBL_OS, TBL_CLIENTES, TBL_PRODUTOS } from "./constants";
import type { PPVDetalhes } from "./types";
import { lerRemessaOmie } from "./remessa-omie";
import { filtroBuscaProdutos } from "@/lib/ppv/busca-produtos";

// =============================================
// BUSCAR DETALHES COMPLETOS DE UM PPV
// =============================================
export async function buscarPPVPorId(id: string): Promise<PPVDetalhes | null> {
  const resHead = await supabaseFetch<Record<string, unknown>[]>(
    `${TBL_PEDIDOS}?id_pedido=eq.${id}`
  );
  if (!resHead || !resHead.length) return null;

  const d = resHead[0];
  const resItens = await supabaseFetch<Record<string, unknown>[]>(
    `${TBL_ITENS}?Id_PPV=eq.${id}`
  );

  const detalhes: PPVDetalhes = {
    id: String(getValorInsensivel(d, "id_pedido") || ""),
    cliente: String(getValorInsensivel(d, "cliente") || ""),
    clienteDocumento: String(getValorInsensivel(d, "cliente_documento") || ""),
    tecnico: String(getValorInsensivel(d, "tecnico") || ""),
    status: String(getValorInsensivel(d, "status") || ""),
    data: String(getValorInsensivel(d, "data") || getValorInsensivel(d, "created_at") || ""),
    valor: parseFloat(String(getValorInsensivel(d, "valor_total") || 0)),
    desconto: parseFloat(String(getValorInsensivel(d, "desconto_percentual") || 0)),
    observacao: String(getValorInsensivel(d, "observacao") || ""),
    motivoCancelamento: String(getValorInsensivel(d, "motivo_cancelamento") || ""),
    substitutoTipo: String(getValorInsensivel(d, "substituto_tipo") || "") || null,
    substitutoId: String(getValorInsensivel(d, "substituto_id") || "") || null,
    motivoSaida: String(getValorInsensivel(d, "Motivo_Saida_Pedido") || ""),
    pedidoOmie: String(getValorInsensivel(d, "pedido_omie") || ""),
    faturadoOmieEm: String(getValorInsensivel(d, "faturado_omie_em") || ""),
    faturamentoAnterior: (() => { const v = getValorInsensivel(d, "faturamento_anterior"); return Array.isArray(v) ? v : []; })(),
    statusDesde: String(getValorInsensivel(d, "status_desde") || ""),
    nfNumero: String(getValorInsensivel(d, "nf_numero") || ""),
    omieEmpresa: String(getValorInsensivel(d, "omie_empresa") || ""),
    usuEmail: String(getValorInsensivel(d, "email_usuario") || ""),
    osId: String(getValorInsensivel(d, "Id_Os") || ""),
    tipoPedido: String(getValorInsensivel(d, "Tipo_Pedido") || "Pedido"),
    projeto: String(getValorInsensivel(d, "Projeto") || ""),
    categoriaPedido: String(getValorInsensivel(d, "categoria_pedido") || ""),
    contaCorrente: String(getValorInsensivel(d, "conta_corrente") || ""),
    cenarioFiscal: String(getValorInsensivel(d, "cenario_fiscal") || ""),
    previsaoFaturamento: String(getValorInsensivel(d, "previsao_faturamento") || ""),
    numParcelas: String(getValorInsensivel(d, "num_parcelas") || ""),
    numContrato: String(getValorInsensivel(d, "num_contrato") || ""),
    contato: String(getValorInsensivel(d, "contato") || ""),
    dadosNF: String(getValorInsensivel(d, "dados_nf") || ""),
    consumoFinal: !!getValorInsensivel(d, "consumo_final"),
    departamentos: Array.isArray(getValorInsensivel(d, "departamentos")) ? (getValorInsensivel(d, "departamentos") as { codigo: string; perc: number }[]) : [],
    remessaOmie: lerRemessaOmie(getValorInsensivel(d, "remessa_omie")),
    produtos: [],
    devolucoes: [],
    kits: [],
  };

  if (resItens) {
    const itensMap: Record<string, { codigo: string; descricao: string; quantidade: number; preco: number }> = {};
    const empresaFixaMap: Record<string, string> = {};
    const semCadastroMap: Record<string, string> = {};
    // Kits importados: por rótulo§batchId, o saldo (saída - devolução) de cada código.
    const kitMap: Record<string, { tag: string; rotulo: string; itens: Record<string, { codigo: string; descricao: string; quantidade: number; preco: number }> }> = {};
    resItens.forEach((r) => {
      const tipo = String(getValorInsensivel(r, "TipoMovimento") || "").toLowerCase();
      const codigo = String(getValorInsensivel(r, "CodProduto") || "");
      const qtdVal = Math.abs(parseFloat(String(getValorInsensivel(r, "Qtde") || 0)));
      const precoVal = parseFloat(String(getValorInsensivel(r, "Preco") || 0));
      const desc = String(getValorInsensivel(r, "Descricao") || "");
      const kitTag = String(getValorInsensivel(r, "Kit") || "").trim();
      // empresa escolhida à mão / tentativa sem cadastro (botão "mudar de empresa")
      const empFixa = String(getValorInsensivel(r, "Empresa") || "").trim();
      const semCad = String(getValorInsensivel(r, "Sem_Cadastro_Em") || "").trim();
      if (codigo && empFixa) empresaFixaMap[codigo] = empFixa;
      if (codigo && semCad) semCadastroMap[codigo] = semCad;

      if (tipo.includes("saida") || tipo.includes("saída")) {
        if (itensMap[codigo]) itensMap[codigo].quantidade += qtdVal;
        else itensMap[codigo] = { codigo, descricao: desc, quantidade: qtdVal, preco: precoVal };
      } else if (tipo.includes("devolu")) {
        detalhes.devolucoes.push({ codigo, descricao: desc, quantidade: qtdVal, preco: precoVal });
      }
      // saldo por kit (saída soma, devolução subtrai) — só quando o item tem tag de kit
      if (kitTag) {
        if (!kitMap[kitTag]) kitMap[kitTag] = { tag: kitTag, rotulo: kitTag.split("§")[0], itens: {} };
        const g = kitMap[kitTag].itens;
        const sinal = tipo.includes("devolu") ? -1 : 1;
        if (!g[codigo]) g[codigo] = { codigo, descricao: desc, quantidade: 0, preco: precoVal };
        g[codigo].quantidade += sinal * qtdVal;
      }
    });
    // Só kits com algum item ainda ativo (saldo > 0)
    detalhes.kits = Object.values(kitMap).map((k) => {
      const itens = Object.values(k.itens).filter((i) => i.quantidade > 0);
      const total = itens.reduce((a, i) => a + i.quantidade * i.preco, 0);
      return { tag: k.tag, rotulo: k.rotulo, itens, total };
    }).filter((k) => k.itens.length > 0);

    // Buscar empresa dos produtos (um produto pode existir em múltiplas empresas)
    const codigos = Object.keys(itensMap);
    const empresaMap: Record<string, string[]> = {};
    if (codigos.length > 0) {
      try {
        const filter = codigos.map((c) => `Codigo_Produto.eq.${encodeURIComponent(c)}`).join(",");
        const resProd = await supabaseFetch<Record<string, unknown>[]>(
          `${TBL_PRODUTOS}?or=(${filter})&select=Codigo_Produto,Empresa`
        );
        if (resProd) {
          resProd.forEach((p) => {
            const cod = String(p.Codigo_Produto || "").trim();
            const emp = String(p.Empresa || "").trim();
            if (cod && emp) {
              if (!empresaMap[cod]) empresaMap[cod] = [];
              if (!empresaMap[cod].includes(emp)) empresaMap[cod].push(emp);
            }
          });
        }
      } catch { /* empresa é informativo, não crítico */ }
    }

    // Se um produto existe em múltiplas empresas, atribui a empresa da maioria.
    // Conta as escolhidas à mão + as exclusivas (só existem numa empresa).
    const contEmpresa: Record<string, number> = {};
    codigos.forEach((cod) => {
      const emps = empresaMap[cod];
      const e = empresaFixaMap[cod] || (emps && emps.length === 1 ? emps[0] : "");
      if (e) contEmpresa[e] = (contEmpresa[e] || 0) + 1;
    });
    const empresaMajoritaria = Object.entries(contEmpresa).sort((a, b) => b[1] - a[1])[0]?.[0] || "Nova Tratores";

    // Peças marcadas "não gerar cobrança" (preço já está 0 nas movimentações; aqui vem o motivo e o preço de antes).
    // Lido direto (sem importar lib/ppv/sem-cobranca, que importa este arquivo).
    const semCob: Record<string, { motivo: string; precoOriginal: number; por?: string; em?: string }> = {};
    try {
      const marcas = await supabaseFetch<Record<string, unknown>[]>(`ppv_itens_sem_cobranca?id_ppv=eq.${encodeURIComponent(id)}&select=*`);
      for (const m of marcas || []) semCob[String(m.cod_produto)] = { motivo: String(m.motivo || ""), precoOriginal: Number(m.preco_original) || 0, por: String(m.por || ""), em: String(m.em || "") };
    } catch { /* tabela ainda não criada */ }

    detalhes.produtos = Object.values(itensMap).map((p) => {
      const emps = empresaMap[p.codigo];
      let empresa: string | undefined;
      const fixa = empresaFixaMap[p.codigo];
      // marca "não tem na X" só enquanto a peça continuar sem cadastro lá
      const semCadastroEm = semCadastroMap[p.codigo] && !(emps || []).includes(semCadastroMap[p.codigo]) ? semCadastroMap[p.codigo] : null;
      if (fixa) {
        empresa = fixa; // escolhida à mão (botão "mudar de empresa")
      } else if (emps && emps.length === 1) {
        empresa = emps[0]; // só existe em uma empresa
      } else if (emps && emps.length > 1) {
        empresa = empresaMajoritaria; // existe em ambas, usa a majoritária
      }
      return { ...p, empresa, empresaFixa: !!fixa, semCadastroEm, semCobranca: semCob[p.codigo] || null };
    });
  }

  return detalhes;
}

// =============================================
// ATUALIZAR VALOR TOTAL DO PEDIDO
// =============================================
export async function atualizarValorTotal(idPedido: string): Promise<void> {
  const detalhes = await buscarPPVPorId(idPedido);
  if (!detalhes) return;

  let totalReal = 0;
  detalhes.produtos.forEach((p) => {
    const qtdDev = detalhes.devolucoes
      .filter((x) => x.codigo === p.codigo)
      .reduce((acc, cur) => acc + cur.quantidade, 0);
    totalReal += (p.quantidade - qtdDev) * p.preco;
  });

  await supabaseFetch(
    `${TBL_PEDIDOS}?id_pedido=eq.${idPedido}`,
    "PATCH",
    { valor_total: totalReal }
  );
  // desconto com motivo (ppv_descontos): as peças mudaram → o % equivalente do pedido muda junto
  await import("./descontos-server").then((m) => m.sincronizarPercentual(idPedido, detalhes)).catch((e) => console.warn(`[PPV] ${idPedido}: % do desconto não recalculado: ${e instanceof Error ? e.message : e}`));
  // a OS ligada soma as peças deste PPV: recalcula o total dela também (capa do card do POS)
  await import("@/lib/pos/valor-total").then((m) => m.recalcularOSDoPPV(idPedido)).catch(() => {});
}

// =============================================
// REGISTRAR LOG DE AÇÃO
// =============================================
export async function registrarLog(
  idPPV: string,
  acao: string,
  email: string = "sistema@ppv.local"
): Promise<void> {
  const dataH = formatarDataBR(new Date().toISOString(), true);
  try {
    await supabaseFetch(TBL_LOGS, "POST", [
      { id_ppv: idPPV, data_hora: dataH, acao, usuario_email: email },
    ]);
  } catch (e) {
    console.error("Erro ao registrar log:", e);
  }
}

// =============================================
// VINCULAR PPV A UMA ORDEM DE SERVIÇO
// =============================================
export async function vincularPPVnaOS(idOrdem: string, idPPV: string): Promise<void> {
  if (!idPPV) return;
  try {
    // Remover vínculo de OS anteriores
    const osAnteriores = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_OS}?ID_PPV=ilike.*${idPPV}*&select=Id_Ordem,ID_PPV`
    );
    if (osAnteriores && osAnteriores.length > 0) {
      for (const os of osAnteriores) {
        if (idOrdem && String(os.Id_Ordem) === String(idOrdem)) continue;
        const novaLista = String(os.ID_PPV || "")
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s !== idPPV && s !== "")
          .join(", ");
        await supabaseFetch(
          `${TBL_OS}?Id_Ordem=eq.${os.Id_Ordem}`,
          "PATCH",
          { ID_PPV: novaLista || null }
        );
      }
    }
    // Adicionar vínculo na OS nova
    if (idOrdem && idOrdem !== "Nenhuma" && idOrdem !== "") {
      const res = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_OS}?Id_Ordem=eq.${idOrdem}&select=ID_PPV`
      );
      if (res && res.length > 0) {
        const v = String(res[0].ID_PPV || "");
        const listaIds = v.split(",").map((x) => x.trim()).filter((x) => x !== "");
        if (!listaIds.includes(idPPV)) {
          listaIds.push(idPPV);
          await supabaseFetch(
            `${TBL_OS}?Id_Ordem=eq.${idOrdem}`,
            "PATCH",
            { ID_PPV: listaIds.join(", ") }
          );
        }
      }
    }
  } catch (e) {
    console.error("Erro vínculo OS:", e);
  }
}

// =============================================
// GERAR PRÓXIMO ID SEQUENCIAL (PPV-0001, REM-0001)
// =============================================
export async function gerarProximoId(prefixo: string): Promise<string> {
  let ultimoNum = 0;
  try {
    // O PREFIXO entra no filtro do banco, não só no filter() abaixo: como
    // texto, "REM-..." ordena ACIMA de "PPV-...", então os 50 últimos podem
    // ser só remessas assim que elas passarem de 50 — e aí a numeração de PPV
    // recomeçaria do 0001, colidindo com pedido existente. (Hoje são 12
    // remessas; o filtro tira o prazo de validade da conta.)
    const res = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_PEDIDOS}?select=id_pedido&id_pedido=like.${encodeURIComponent(`${prefixo}-*`)}&order=id_pedido.desc&limit=50`
    );
    const idsValidos = res
      .map((r) => String(getValorInsensivel(r, "id_pedido") || ""))
      .filter((id) => id.startsWith(prefixo));
    if (idsValidos.length > 0) {
      const partes = idsValidos[0].split("-");
      if (partes.length === 2) ultimoNum = parseInt(partes[1], 10);
    }
  } catch (e) {
    console.error("Erro gerar ID:", e);
  }
  return `${prefixo}-${String(ultimoNum + 1).padStart(4, "0")}`;
}

// =============================================
// BUSCAR DADOS DO CLIENTE PELO NOME
// =============================================
export async function buscarDadosCliente(nomeCliente: string): Promise<{ documento: string; endereco: string; cidade: string; telefone: string; email: string }> {
  const resultado = { documento: "", endereco: "", cidade: "", telefone: "", email: "" };
  if (!nomeCliente) return resultado;

  // cada palavra do nome em nome_fantasia OU razao_social (lib/ppv/busca-produtos: sem "%" cru na URL)
  const filtroNome = filtroBuscaProdutos(nomeCliente, ["nome_fantasia", "razao_social"]);

  try {
    // Primeiro tenta match exato por nome_fantasia
    let res = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_CLIENTES}?nome_fantasia=eq.${encodeURIComponent(nomeCliente.trim())}&select=*&limit=1`
    );
    // Se não encontrou, tenta por razao_social
    if (!res || res.length === 0) {
      res = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_CLIENTES}?razao_social=eq.${encodeURIComponent(nomeCliente.trim())}&select=*&limit=1`
      );
    }
    // Se ainda não encontrou, tenta busca parcial
    if (!res || res.length === 0) {
      res = await supabaseFetch<Record<string, unknown>[]>(
        `${TBL_CLIENTES}?${filtroNome}&select=*&limit=1`
      );
    }
    if (res && res.length > 0) {
      const row = res[0];
      resultado.documento = String(row.cnpj_cpf || "").trim();
      const partes = [
        String(row.endereco || "").trim(),
        String(row.numero || "").trim(),
        String(row.bairro || "").trim(),
      ].filter(Boolean);
      resultado.endereco = partes.join(", ");
      resultado.cidade = [String(row.cidade || "").trim(), String(row.estado || "").trim()].filter(Boolean).join(" - ");
      resultado.telefone = String(row.telefone || "").trim();
      resultado.email = String(row.email || "").trim();
    }
  } catch (e) {
    console.error("Erro buscar dados cliente:", e);
  }

  return resultado;
}

// Busca os dados do cliente pelo DOCUMENTO (CNPJ/CPF) — sem ambiguidade.
// A busca por nome não serve quando há homônimos (mesmo nome, CNPJs diferentes):
// o `limit=1` devolvia sempre o primeiro cadastro, que podia ser o inativo.
export async function buscarDadosClientePorDocumento(documento: string): Promise<{ nome: string; documento: string; endereco: string; cidade: string; telefone: string; email: string }> {
  const vazio = { nome: "", documento: "", endereco: "", cidade: "", telefone: "", email: "" };
  const doc = (documento || "").trim();
  if (!doc) return vazio;
  try {
    let res = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_CLIENTES}?cnpj_cpf=eq.${encodeURIComponent(doc)}&select=*&limit=1`
    );
    // Fallback: compara só os dígitos (o cadastro pode estar sem máscara)
    if (!res || res.length === 0) {
      const digitos = doc.replace(/\D/g, "");
      if (digitos) {
        res = await supabaseFetch<Record<string, unknown>[]>(
          `${TBL_CLIENTES}?cnpj_cpf=eq.${encodeURIComponent(digitos)}&select=*&limit=1`
        );
      }
    }
    if (!res || res.length === 0) return vazio;
    const row = res[0];
    const partes = [
      String(row.endereco || "").trim(),
      String(row.numero || "").trim(),
      String(row.bairro || "").trim(),
    ].filter(Boolean);
    return {
      nome: String(row.nome_fantasia || row.razao_social || "").trim(),
      documento: String(row.cnpj_cpf || "").trim(),
      endereco: partes.join(", "),
      cidade: [String(row.cidade || "").trim(), String(row.estado || "").trim()].filter(Boolean).join(" - "),
      telefone: String(row.telefone || "").trim(),
      email: String(row.email || "").trim(),
    };
  } catch (e) {
    console.error("Erro buscar cliente por documento:", e);
    return vazio;
  }
}

// =============================================
// SINCRONIZAR STATUS DOS PPVs COM AS OS VINCULADAS
// =============================================

// Mapeamento: status da OS → status do PPV (1:1, PPV acompanha POS)
function mapearStatusOS(statusOS: string): string | null {
  const s = (statusOS || "").trim();
  const fasesValidas = [
    "Orçamento", "Orçamento enviado para o cliente e aguardando",
    "Execução", "Execução (Realizando Diagnóstico)", "Execução aguardando peças (em transporte)",
    "Executada aguardando comercial", "Aguardando outros", "Aguardando ordem Técnico",
    "Relatório Concluído", "Cancelada",
    // "Concluída" fica de fora de propósito: OS concluída não conclui o PPV (só o faturamento conclui)
  ];
  // paliativo: o PPV continua em execução (mesmo mapa do POS_TO_PPV_STATUS, José 05/11/2026)
  if (s.toLowerCase() === "preenchido paliativo") return "Execução";
  return fasesValidas.find(f => f.toLowerCase() === s.toLowerCase()) || null;
}

export async function sincronizarStatusComOS(): Promise<void> {
  try {
    // Busca PPVs com OS vinculada, NÃO em estado terminal e sem override manual.
    // "Enviado Omie" também é terminal p/ o sync: uma vez enviado ao Omie, o PPV
    // não deve mais voltar a acompanhar o status da OS.
    const pedidos = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_PEDIDOS}?Id_Os=neq.&status=not.in.(Concluída,Cancelada,Fechado,Cancelado,"Enviado Omie")&status_manual_override=not.is.true&select=id_pedido,Id_Os,status`
    );

    if (!pedidos || pedidos.length === 0) return;

    // Coleta os IDs de OS únicos
    const osIds = [...new Set(
      pedidos
        .map((p) => String(getValorInsensivel(p, "Id_Os") || "").trim())
        .filter((id) => id && id !== "" && id !== "Nenhuma")
    )];

    if (osIds.length === 0) return;

    // Busca status de todas as OS vinculadas em uma chamada
    const osData = await supabaseFetch<Record<string, unknown>[]>(
      `${TBL_OS}?Id_Ordem=in.(${osIds.join(",")})&select=Id_Ordem,Status`
    );

    if (!osData || osData.length === 0) return;

    // Monta mapa: idOS → statusOS
    const osStatusMap = new Map<string, string>();
    for (const os of osData) {
      const idOrdem = String(os.Id_Ordem || "").trim();
      const status = String(os.Status || "").trim();
      if (idOrdem && status) osStatusMap.set(idOrdem, status);
    }

    // Para cada PPV, verifica se precisa atualizar
    for (const pedido of pedidos) {
      const idPedido = String(getValorInsensivel(pedido, "id_pedido") || "");
      const idOs = String(getValorInsensivel(pedido, "Id_Os") || "").trim();
      const statusAtual = String(getValorInsensivel(pedido, "status") || "");

      if (!idOs || !osStatusMap.has(idOs)) continue;

      const statusOS = osStatusMap.get(idOs)!;
      const novoStatus = mapearStatusOS(statusOS);

      if (novoStatus && novoStatus !== statusAtual) {
        await supabaseFetch(
          `${TBL_PEDIDOS}?id_pedido=eq.${idPedido}`,
          "PATCH",
          { status: novoStatus }
        );
        await registrarLog(idPedido, `Status auto-sync: ${statusAtual} → ${novoStatus} (OS ${idOs}: "${statusOS}")`);
        // OS cancelada cancela o PPV por AQUI (não passa pelo PATCH da rota) —
        // sem isto as unidades rastreadas ficariam presas pra sempre num
        // pedido cancelado (reserva não volta ao estoque, scan em outro
        // pedido dá 409). Best-effort, mesmo hook do cancelamento manual.
        if (novoStatus === "Cancelada") {
          try {
            const { soltarUnidadesDoPPV } = await import("@/lib/pecas/ppv-vinculo");
            await soltarUnidadesDoPPV(idPedido, { id: null, nome: `sistema (OS ${idOs} cancelada)` }, "PPV cancelado pela OS");
          } catch { /* aparece na conferência de divergências */ }
        }
      }
    }
  } catch (e) {
    console.error("[Sync OS→PPV] Erro:", e);
  }
}

// =============================================
// MONTAR DADOS PARA IMPRESSÃO / PDF
// =============================================
export function montarDadosParaImpressao(detalhes: PPVDetalhes) {
  const fmt = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  let totalDev = 0;
  let totalBruto = 0;
  let totalNaoCobrado = 0;

  const itensMap: Record<string, { codigo: string; descricao: string; saida: number; dev: number; preco: number; semCob: { motivo: string; precoOriginal: number } | null }> = {};
  detalhes.produtos.forEach((p) => {
    itensMap[p.codigo] = { codigo: p.codigo, descricao: p.descricao, saida: p.quantidade, dev: 0, preco: p.preco, semCob: p.semCobranca || null };
  });
  detalhes.devolucoes.forEach((d) => {
    if (itensMap[d.codigo]) itensMap[d.codigo].dev += d.quantidade;
  });

  const itens = Object.values(itensMap).map((item) => {
    const ficou = item.saida - item.dev;
    const total = ficou * item.preco;
    if (item.semCob) totalNaoCobrado += ficou * item.semCob.precoOriginal;
    totalDev += item.dev * item.preco;
    totalBruto += total;
    return {
      codigo: item.codigo,
      descricao: item.descricao,
      saida: item.saida,
      devStr: item.dev > 0 ? `(-${item.dev})` : "",
      ficou,
      unit: fmt(item.semCob ? item.semCob.precoOriginal : item.preco),
      total: fmt(item.semCob ? ficou * item.semCob.precoOriginal : total),
      // "não gerar cobrança": o PDF mostra o valor riscado + "não cobrado" (fora da soma)
      naoCobrado: !!item.semCob,
      motivoNaoCobrado: item.semCob?.motivo || "",
    };
  });

  const desconto = detalhes.desconto || 0;
  const valorDesconto = totalBruto * (desconto / 100);
  const totalFinal = totalBruto - valorDesconto;

  return {
    id: detalhes.id,
    tipo: detalhes.tipoPedido,
    data: formatarDataBR(detalhes.data),
    cliente: detalhes.cliente,
    documentoCliente: "",
    enderecoCliente: "",
    cidadeCliente: "",
    tecnico: detalhes.tecnico,
    motivo: detalhes.motivoSaida,
    os: detalhes.osId || "-",
    pedidoOmie: detalhes.pedidoOmie || "-",
    obs: detalhes.observacao || "",
    itens,
    totalDev: fmt(totalDev),
    totalNaoCobrado: fmt(totalNaoCobrado),
    totalBruto: fmt(totalBruto),
    desconto,
    valorDesconto: fmt(valorDesconto),
    totalFinal: fmt(totalFinal),
  };
}

/** Saldo de um código no PPV (saídas − devoluções). Devolução nunca pode passar disso
 *  (PPV-0511, 13/10/2026: o Tratorilson devolveu 2 de um item que já estava zerado → −2). */
export async function saldoItemPPV(idPedido: string, codigo: string): Promise<number> {
  const movs = await supabaseFetch<{ TipoMovimento?: string; Qtde?: unknown }[]>(
    `${TBL_ITENS}?Id_PPV=eq.${encodeURIComponent(idPedido)}&CodProduto=eq.${encodeURIComponent(codigo)}&select=TipoMovimento,Qtde`
  );
  let saldo = 0;
  for (const m of movs || []) {
    const q = parseFloat(String(m.Qtde ?? 0).replace(",", ".")) || 0;
    saldo += m.TipoMovimento === "Devolução" ? -q : q;
  }
  return Math.round(saldo * 1000) / 1000;
}
