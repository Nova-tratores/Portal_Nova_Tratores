import { NextRequest, NextResponse, after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { fetchInterno } from "@/lib/auth/chamada-interna";
import { contaOmie } from "@/lib/omie/contas";
import { omie, comPrioridade } from "@/lib/omie/porta";
import { resolverNfseDaOS, resolverReciboDaOS } from "@/lib/clientes/nfse-omie";
import { comMidia } from '@/lib/midia';
import { camposEnderecoExtra, upsertCadastroOmie } from "@/lib/clientes/cadastro-colunas";
import { pedirSaldoNaHora } from "@/lib/estoque/saldo-na-hora";

const supabase = comMidia(createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
));

interface Acc { name: string; key: string; secret: string }
const ACCS: Acc[] = [
  { name: "Nova Tratores", ...contaOmie("Nova Tratores") },
  { name: "Castro Pecas", ...contaOmie("Castro Pecas") },
];

function getAccByKey(appKey: string): Acc | undefined {
  return ACCS.find(a => a.key === appKey);
}

// Chamado pela Omie: passa pela porta única com no máximo 1 repetição e espera curta
// (antes esperava 60 s a cada 429, sem limite), pra não segurar a resposta do webhook.
async function omieCall(ep: string, call: string, param: Record<string, unknown>, acc: Acc): Promise<any> {
  const data: any = await omie(
    { appKey: acc.key, appSecret: acc.secret, rotulo: acc.name }, ep, call, param,
    { lancarFault: false, tentativas: 1, maxEsperaMs: 10_000 },
  );
  if (data?.faultstring) throw new Error(data.faultstring);
  return data;
}

const ETAPA_OS: Record<string, string> = {
  "10": "Em Aberto", "20": "Parcial", "30": "Executada", "50": "Faturando", "60": "Faturada",
};

function parseData(d: string): string | null {
  if (!d) return null;
  const [dia, mes, ano] = d.split("/");
  if (!dia || !mes || !ano) return null;
  return `${ano}-${mes}-${dia}`;
}

const BUCKET = "clientes-docs";

async function downloadNF(url: string, path: string): Promise<string> {
  try {
    const res = await fetch(url);
    if (!res.ok) return url;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 100) return url;
    // Só guarda PDF de verdade. A NFS-e Nacional devolve a URL de um portal (SPA
    // em HTML) — salvar isso como .pdf gerava "nota" que abria como código HTML.
    // Nesse caso devolve a própria URL (abre o portal, que renderiza a nota).
    const ct = res.headers.get("content-type") || "application/pdf";
    const ehPdf = buffer.slice(0, 5).toString("latin1").startsWith("%PDF") || ct.toLowerCase().includes("application/pdf");
    if (!ehPdf) return url;
    const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType: "application/pdf", upsert: true });
    if (error) return url;
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return pub.publicUrl;
  } catch { return url; }
}

// Data no fuso de SP em dd/MM/aaaa (filtro dEmi* do ListarNFSEs)
function dataBRSaoPaulo(diasAtras = 0): string {
  const d = new Date(Date.now() - diasAtras * 86400000);
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Busca a NFS-e de uma OS recém-faturada e grava número + PDF na Pasta.
// Caminho oficial: ListarNFSEs (filtrado por emissão ontem→hoje, fica
// leve) acha a nota pelo vínculo nCodigoOS; ObterNFSe (osdocs) traz o
// PDF. Tenta em 0s/30s/120s porque a emissão pode demorar um pouco.
async function buscarNfseDaOS(numOS: string, codOS: number, acc: Acc) {
  const esperas = [0, 30000, 120000];
  for (const espera of esperas) {
    if (espera) await new Promise(r => setTimeout(r, espera));
    try {
      const r: any = await omieCall("/servicos/nfse/", "ListarNFSEs", {
        nPagina: 1,
        nRegPorPagina: 500,
        dEmiInicial: dataBRSaoPaulo(1),
        dEmiFinal: dataBRSaoPaulo(0),
      }, acc);
      const nf = (r?.nfseEncontradas || []).find((n: any) =>
        String(n?.OrdemServico?.nCodigoOS || "") === String(codOS) &&
        String(n?.Cabecalho?.cStatusNFSe || "") !== "C");

      let numNFSe = String(nf?.Cabecalho?.nNumeroNFSe || "");
      let danfeUrl = "";
      const idNf = Number(nf?.Cabecalho?.nCodNF || 0);
      if (idNf) {
        try {
          const doc: any = await omieCall("/servicos/osdocs/", "ObterNFSe", { nIdNf: idNf }, acc);
          // só o PDF: o cUrlNFSe da NFS-e nacional é a consulta do gov.br (captcha)
          danfeUrl = String(doc?.cPdfNFSe || "");
        } catch { /* segue só com o número */ }
      }

      // Fallback: caminho antigo via StatusOS (o link dele só vale se for PDF). Com
      // `lPdfRecibo` ele também traz o RECIBO da OS faturada sem nota (inclusive interna).
      if (!numNFSe && !danfeUrl) {
        const st: any = await omieCall("/servicos/os/", "StatusOS", { nCodOS: codOS, lPdfRecibo: true }, acc);
        const lista: any[] = st?.ListaRpsNfse || [];
        const nfse = lista.find((n: any) => n?.danfe || n?.cUrlNfse) || lista[lista.length - 1];
        if (nfse) {
          numNFSe = nfse.nNfse || "";
          danfeUrl = nfse.danfe || nfse.cUrlNfse || "";
        } else if (st?.cUrlPdfRecibo) {
          const r = await resolverReciboDaOS(supabase, acc, { empresa: acc.name, num_os: numOS, cod_os: codOS },
            { numRecibo: String(st.cNumRecibo || ""), urlRecibo: String(st.cUrlPdfRecibo) });
          if (r.link_nf) {
            await supabase.from("portal_nt_clientes_os").update({ link_nf: r.link_nf }).eq("num_os", numOS).eq("empresa", acc.name);
            console.log(`[webhook] recibo ${r.num_recibo} da OS ${numOS} guardado na pasta (faturada sem NFS-e)`);
            return;
          }
        }
      }

      if (numNFSe || danfeUrl) {
        // link_nf só recebe PDF guardado no portal; sem PDF grava só o número e
        // tenta de novo (aqui e nos syncs, que pegam OS sem PDF no portal)
        const upd = await resolverNfseDaOS(supabase, acc, { empresa: acc.name, num_os: numOS, cod_os: codOS }, { numero: numNFSe, url: danfeUrl });
        const updates: Record<string, string> = {};
        if (upd.num_nf) updates.num_nf = upd.num_nf;
        if (upd.link_nf) updates.link_nf = upd.link_nf;
        if (Object.keys(updates).length) await supabase.from("portal_nt_clientes_os").update(updates).eq("num_os", numOS).eq("empresa", acc.name);
        const finalUrl = upd.link_nf;
        if (finalUrl) {
          console.log(`[webhook] NFS-e ${numNFSe} da OS ${numOS} vinculada com PDF`);
          return; // conseguiu o PDF — encerra as tentativas
        }
      }
      console.log(`[webhook] NFS-e da OS ${numOS} ainda sem PDF — nova tentativa em breve`);
    } catch (e) {
      console.warn(`[webhook] busca NFS-e OS ${numOS}:`, e instanceof Error ? e.message : e);
    }
  }
}

// Processar OS criada/alterada/faturada
async function processarOS(codOS: number, acc: Acc) {
  const os: any = await omieCall("/servicos/os/", "ConsultarOS", { nCodOS: codOS }, acc);
  const cab = os.Cabecalho;
  const info = os.InfoCadastro;
  const adicional = os.InformacoesAdicionais;
  const servicos: any[] = os.ServicosPrestados || [];

  let status = ETAPA_OS[cab.cEtapa] || cab.cEtapa;
  if (info.cCancelada === "S") status = "Cancelada";

  const numPedidoCli = cab.cNumPedCli || adicional?.cNumPedido || adicional?.cNumContrato || "";

  // Projeto
  let projetoNome = "";
  if (adicional?.nCodProj) {
    try {
      const { data: proj } = await supabase.from("portal_nt_projetos_PRINCIPAL").select("nome").eq("codigo", adicional.nCodProj).eq("empresa", acc.name).single();
      projetoNome = proj?.nome || "";
    } catch {}
  }

  // Vendedor
  let vendedorNome = "";
  if (cab.nCodVend) {
    try {
      const vend: any = await omieCall("/geral/vendedores/", "ConsultarVendedor", { codigo: cab.nCodVend }, acc);
      vendedorNome = vend?.nome || "";
    } catch {}
  }

  const row = {
    num_os: cab.cNumOS,
    cod_os: cab.nCodOS,
    empresa: acc.name,
    cod_cli: cab.nCodCli,
    etapa: cab.cEtapa,
    data_previsao: parseData(cab.dDtPrevisao),
    data_inclusao: parseData(info.dDtInc),
    data_faturamento: parseData(info.dDtFat || "") || null,
    valor_total: cab.nValorTotal,
    status,
    cancelada: info.cCancelada === "S",
    faturada: info.cFaturada === "S",
    num_pedido_cli: numPedidoCli,
    vendedor: vendedorNome,
    cod_vendedor: cab.nCodVend,
    cidade: adicional?.cCidPrestServ || "",
    contrato: adicional?.cNumContrato || "",
    projeto: projetoNome,
    descricao: servicos.find((s: any) => s.cDescServ)?.cDescServ || "",
    servicos: JSON.stringify(servicos.map((s: any) => ({
      cod: s.nCodServico, qtd: s.nQtde, valor: s.nValUnit, desc: s.cDescServ || "",
    }))),
    obs: os.Observacoes?.cObsOS || "",
    dados_adic: adicional?.cDadosAdicNF || "",
    updated_at: new Date().toISOString(),
  };

  await supabase.from("portal_nt_clientes_os").upsert(row, { onConflict: "num_os,empresa" });

  // Se faturada, buscar NFS-e em SEGUNDO PLANO com tentativas — a nota
  // costuma nascer alguns segundos depois do faturamento, e o caminho
  // antigo (StatusOS.danfe) vinha vazio e deixava a OS sem o PDF.
  if (info.cFaturada === "S") {
    void buscarNfseDaOS(String(cab.cNumOS), Number(codOS), acc);
    // OS do POS (só existe na conta Nova): registra o faturamento / NFS-e na OS do portal
    if (acc.name === "Nova Tratores") {
      void import("@/lib/pos/faturamento")
        .then(({ reconciliarPorCodOS }) => reconciliarPorCodOS(Number(codOS), String(cab.cNumOS || "")))
        .catch(() => {});
    }
  }

  // Enriquecer nome do cliente
  try {
    const { data: cli } = await supabase.from("portal_nt_clientes_cadastro_omie").select("nome_fantasia, razao_social").eq("cod_cli", cab.nCodCli).eq("empresa", acc.name).single();
    if (cli) {
      await supabase.from("portal_nt_clientes_os").update({ cliente_nome: cli.nome_fantasia || cli.razao_social }).eq("num_os", cab.cNumOS).eq("empresa", acc.name);
    }
  } catch {}

  console.log(`[webhook] OS ${cab.cNumOS} (${acc.name}): ${status}`);
  return { num_os: cab.cNumOS, status };
}

// Processar PV criado/alterado/faturado
async function processarPV(codPedido: number, acc: Acc) {
  const raw: any = await omieCall("/produtos/pedido/", "ConsultarPedido", { codigo_pedido: codPedido }, acc);
  const pv = raw.pedido_venda_produto || raw;
  const cab = pv.cabecalho;
  const info = pv.infoCadastro || {};
  const frete = pv.frete || {};

  const itens = (pv.det || []).map((d: any) => ({
    codigo: d.produto?.codigo || "",
    descricao: d.produto?.descricao || "",
    quantidade: d.produto?.quantidade || 0,
    valor_unitario: d.produto?.valor_unitario || 0,
    valor_total: d.produto?.valor_total || 0,
  }));

  let numNF = frete.numero_nota_fiscal || "";
  if (!numNF && pv.nfRelacionada?.nNF) numNF = String(pv.nfRelacionada.nNF);

  const row = {
    num_pedido: cab.numero_pedido,
    cod_pedido: cab.codigo_pedido,
    empresa: acc.name,
    cod_cli: cab.codigo_cliente,
    data_previsao: parseData(cab.data_previsao),
    data_inclusao: parseData(info.dInc),
    etapa: cab.etapa,
    valor_total: pv.total_pedido?.valor_total_pedido || 0,
    cancelado: info.cancelado === "S",
    faturado: info.faturado === "S",
    numero_nf: numNF,
    itens: JSON.stringify(itens),
    observacoes: pv.observacoes?.obs_venda || "",
    updated_at: new Date().toISOString(),
  };

  await supabase.from("portal_nt_clientes_pv").upsert(row, { onConflict: "num_pedido,empresa" });

  // Se faturado, buscar NF-e
  if (info.faturado === "S") {
    try {
      const st: any = await omieCall("/produtos/pedido/", "StatusPedido", { codigo_pedido: codPedido }, acc);
      const nfeList: any[] = st?.ListaNfe || [];
      if (nfeList.length > 0) {
        const nfe = nfeList[0];
        const numNFe = nfe.numero_nfe || "";
        const danfeUrl = nfe.danfe || "";
        if (numNFe || danfeUrl) {
          let finalUrl = danfeUrl;
          if (danfeUrl) finalUrl = await downloadNF(danfeUrl, `${acc.name.replace(/ /g, "_")}/pv_${cab.numero_pedido}/danfe_${numNFe || cab.numero_pedido}.pdf`);
          const updates: Record<string, string> = {};
          if (numNFe) updates.numero_nf = numNFe;
          if (finalUrl) updates.link_nf = finalUrl;
          await supabase.from("portal_nt_clientes_pv").update(updates).eq("num_pedido", cab.numero_pedido).eq("empresa", acc.name);
        }
      }
    } catch {}
  }

  // Enriquecer nome do cliente
  try {
    const { data: cli } = await supabase.from("portal_nt_clientes_cadastro_omie").select("nome_fantasia, razao_social").eq("cod_cli", cab.codigo_cliente).eq("empresa", acc.name).single();
    if (cli) {
      await supabase.from("portal_nt_clientes_pv").update({ cliente_nome: cli.nome_fantasia || cli.razao_social }).eq("num_pedido", cab.numero_pedido).eq("empresa", acc.name);
    }
  } catch {}

  console.log(`[webhook] PV ${cab.numero_pedido} (${acc.name}): ${info.faturado === "S" ? "Faturado" : "Atualizado"}`);
  return { num_pedido: cab.numero_pedido, faturado: info.faturado === "S" };
}

// Registro em memória dos últimos webhooks recebidos (pra diagnóstico via /status)
type WebhookLog = { recebido_em: string; topic: string; appKey: string; ping: boolean };
function registrarWebhook(info: WebhookLog) {
  const g = globalThis as unknown as { __omieWebhookLog?: WebhookLog[] };
  if (!g.__omieWebhookLog) g.__omieWebhookLog = [];
  g.__omieWebhookLog.unshift(info);
  if (g.__omieWebhookLog.length > 30) g.__omieWebhookLog.length = 30;
}

// ====================== ROUTE ======================
/**
 * Responde ao Omie NA HORA e processa depois, como ROBÔ (prioridade 'rapido'), item 6 de
 * docs/omie-otimizacao-pos-ppv.md: antes o aviso rodava dentro da requisição como "pessoa" e, durante o faturamento,
 * disparava ConsultarOS/ListarNFSEs junto com o clique (cada AlterarOS/FaturarOS do portal gera eventos) — consumo
 * redundante e espera. Como robô ele não é chamado enquanto alguém fatura (comRobosPausados) e roda logo depois.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "corpo inválido" }, { status: 400 }); }
  if (body.ping === "omie") {
    registrarWebhook({ recebido_em: new Date().toISOString(), topic: "ping", appKey: String(body.appKey || body.app_key || ""), ping: true });
    return NextResponse.json({ pong: "omie" });
  }
  const origem = req.nextUrl.origin;
  after(() => comPrioridade("rapido", () => tratarWebhook(origem, body)).catch((e) => console.error("[webhook] Erro:", e instanceof Error ? e.message : e)));
  return NextResponse.json({ ok: true, recebido: true });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function tratarWebhook(origem: string, body: any): Promise<NextResponse> {
  try {
    registrarWebhook({ recebido_em: new Date().toISOString(), topic: String(body.topic || (body.ping ? "ping" : "")), appKey: String(body.appKey || body.app_key || ""), ping: body.ping === "omie" });

    // Ping de validacao do Omie
    if (body.ping === "omie") {
      return NextResponse.json({ pong: "omie" });
    }

    const topic = body.topic || "";
    const event = body.event || {};
    const appKey = body.appKey || body.app_key || "";

    console.log(`[webhook] Recebido: topic=${topic}, appKey=${appKey}`);

    const acc = getAccByKey(appKey);
    if (!acc) {
      console.warn(`[webhook] appKey desconhecida: ${appKey}`);
      return NextResponse.json({ ok: true, msg: "appKey nao reconhecida" });
    }

    // Pedido, nota ou OS mexem no estoque: pede o saldo na hora (junta os avisos e roda 1 min
    // depois do último). O robô de 30 min segue como reserva. Ver lib/estoque/saldo-na-hora.ts.
    if (/os\.|OrdemServico|pedido\.|PedidoVenda|VendaProduto|nfe\.|NotaFiscal|nfse\./.test(topic)) {
      pedirSaldoNaHora(acc.name);
    }

    // OS
    if (topic.includes("os.") || topic.includes("OrdemServico")) {
      const codOS = event.nCodOS || event.codigo || event.idOrigem || 0;
      if (codOS) {
        const result = await processarOS(codOS, acc);
        return NextResponse.json({ ok: true, tipo: "os", ...result });
      }
    }

    // PV
    if (topic.includes("pedido.") || topic.includes("PedidoVenda") || topic.includes("VendaProduto")) {
      const codPedido = event.codigo_pedido || event.codigo || event.idOrigem || 0;
      if (codPedido) {
        const result = await processarPV(codPedido, acc);
        return NextResponse.json({ ok: true, tipo: "pv", ...result });
      }
    }

    // NF-e emitida
    if (topic.includes("nfe.") || topic.includes("NotaFiscal")) {
      const numPedido = event.numero_pedido || event.cNumPedido || "";
      const codPedido = event.codigo_pedido || 0;
      if (codPedido) {
        const result = await processarPV(codPedido, acc);
        // Webhook = criação em TEMPO REAL (só a nota que faturou). A pasta do cliente
        // (processarPV acima) também é atualizada. O scanner de 5 min segue desligado.
        await fetchInterno(`${origem}/api/financeiro/sync-os`, { method: "POST" }).catch(() => {});
        await fetchInterno(`${origem}/api/financeiro/sync-pecas?dias=1`, { method: "POST" }).catch(() => {});
        return NextResponse.json({ ok: true, tipo: "nfe", ...result });
      }
    }

    // NFS-e emitida
    if (topic.includes("nfse.") || topic.includes("NotaFiscalServico")) {
      const codOS = event.nCodOS || event.codigo || 0;
      if (codOS) {
        const result = await processarOS(codOS, acc);
        // Webhook = criação em TEMPO REAL desta OS específica. A pasta do cliente
        // (processarOS acima) também é atualizada. O scanner de 5 min segue desligado.
        await fetchInterno(`${origem}/api/financeiro/sync-os?codOS=${codOS}`, { method: "POST" }).catch(() => {});
        return NextResponse.json({ ok: true, tipo: "nfse", ...result });
      }
    }

    // Cliente alterado
    if (topic.includes("cliente.") || topic.includes("ClienteCadastro")) {
      const codCli = event.codigo_cliente_omie || event.codigo || 0;
      if (codCli) {
        try {
          const cli: any = await omieCall("/geral/clientes/", "ConsultarCliente", { codigo_cliente_omie: codCli }, acc);
          await upsertCadastroOmie(supabase, [{
            cod_cli: cli.codigo_cliente_omie,
            empresa: acc.name,
            razao_social: cli.razao_social || "",
            nome_fantasia: cli.nome_fantasia || "",
            cnpj_cpf: cli.cnpj_cpf || "",
            email: cli.email || "",
            telefone: cli.telefone1_numero ? `(${cli.telefone1_ddd || ""}) ${cli.telefone1_numero}` : "",
            cidade: cli.cidade || "",
            estado: cli.estado || "",
            endereco: cli.endereco || "",
            bairro: cli.bairro || "",
            cep: cli.cep || "",
            inscricao_estadual: cli.inscricao_estadual || "",
            ...camposEnderecoExtra(cli),
            inativo: cli.inativo || "N",
            updated_at: new Date().toISOString(),
          }]);
          console.log(`[webhook] Cliente ${codCli} atualizado`);
        } catch {}
        return NextResponse.json({ ok: true, tipo: "cliente", cod_cli: codCli });
      }
    }

    console.log(`[webhook] Topic nao tratado: ${topic}`);
    return NextResponse.json({ ok: true, msg: "topic nao tratado" });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[webhook] Erro:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
