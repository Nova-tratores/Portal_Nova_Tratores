import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { numeroNfDoLink, numeroNfse, contaOmieDaEmpresa, chaveOS } from "@/lib/clientes/numero-nf";
import { numeroNfDoPdf } from "@/lib/clientes/numero-nf-pdf";
import { protegerRota } from "@/lib/ajustes/permissao-server";

// A pasta do cliente precisa SEMPRE ler dados frescos do banco — sem o cache de
// fetch/rota do Next (que deixava o detalhe mostrando dado velho, ex. vendedor).
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

// O cadastro do Omie traz alguns nomes com código HTML ("FELIZARDO &amp; FELIZARDO"); na tela vai o caractere
// (auditoria 06/11/2026). Só troca as entidades comuns; o banco não muda.
const semEntidades = (t: string | null | undefined) => (t ? t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">") : t);

// Supabase retorna no máximo 1000 rows por query — paginar para pegar tudo.
// A 1ª página já traz o total; as demais saem todas juntas (antes era uma depois da outra e a
// lista de clientes levava 13–18 s; auditoria 06/11/2026).
async function fetchAll<T>(table: string, select: string, filters?: (q: any) => any): Promise<T[]> {
  const PAGE = 1000;
  const pagina = (from: number, contar = false) => {
    let q = supabase.from(table).select(select, contar ? { count: "exact" } : undefined).range(from, from + PAGE - 1);
    if (filters) q = filters(q);
    return q;
  };
  const { data, count } = await pagina(0, true);
  const all: T[] = [...((data as T[]) || [])];
  const total = count ?? all.length;
  if (all.length < PAGE || total <= PAGE) return all;
  const resto = await Promise.all(
    Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) => pagina((i + 1) * PAGE).then((r) => (r.data as T[]) || [])),
  );
  for (const p of resto) all.push(...p);
  return all;
}

export async function GET(req: NextRequest) {
  const guarda = await protegerRota(req, [{ modulo: "clientes" }]);
  if (guarda.resposta) return guarda.resposta;
  const codCli = req.nextUrl.searchParams.get("codCli");
  const empresa = req.nextUrl.searchParams.get("empresa");
  const checkSync = req.nextUrl.searchParams.get("checkSync");

  try {
    // -------- Check last sync timestamp --------
    if (checkSync) {
      const { data } = await supabase
        .from("portal_nt_clientes_cadastro_omie")
        .select("updated_at")
        .order("updated_at", { ascending: false })
        .limit(1);
      return NextResponse.json({ lastSync: data?.[0]?.updated_at || null });
    }

    // -------- Detalhe de um cliente --------
    if (codCli && empresa) {
      // Info do cliente
      const { data: cliente } = await supabase
        .from("portal_nt_clientes_cadastro_omie")
        .select("*")
        .eq("cod_cli", codCli)
        .eq("empresa", empresa)
        .single();

      // Todas as OS do cliente
      const { data: ordens } = await supabase
        .from("portal_nt_clientes_os")
        .select("*")
        .eq("cod_cli", codCli)
        .eq("empresa", empresa)
        .order("data_previsao", { ascending: false });

      // Buscar PVs vinculados (via num_pedido_cli das OS). O campo pode vir
      // numérico puro (PV), "REM XXXX" (remessa) ou "CASTRO 4090"/"3681 CASTRO"
      // (peça comprada na Castro). Como a Castro tem PV com o MESMO número de
      // outra empresa, o vínculo casa por num_pedido + empresa.
      const pedidoPares = (ordens || []).map(o => {
        const ref = String(o.num_pedido_cli || '').trim();
        const remM = ref.match(/^REM\s*(\d+)$/i);
        const num = remM ? remM[1] : (ref.match(/\d+/g) || []).join("");
        if (!num) return null;
        // Guarda de qual OS veio a referência: o card do financeiro nasce da OS
        // (omie_empresa = empresa da OS), mesmo quando o PV é da Castro.
        return {
          num,
          empresa: /castro/i.test(ref) ? "Castro Pecas" : o.empresa,
          num_os: String(o.num_os || ""),
          os_empresa: String(o.empresa || ""),
        };
      }).filter(Boolean) as { num: string; empresa: string; num_os: string; os_empresa: string }[];
      const numPedidos = [...new Set(pedidoPares.map(p => p.num))];

      let pedidos: any[] = [];
      if (numPedidos.length > 0) {
        const { data: pvs } = await supabase
          .from("portal_nt_clientes_pv")
          .select("*")
          .in("num_pedido", numPedidos);
        const querer = new Set(pedidoPares.map(p => `${p.num}|${p.empresa}`));
        pedidos = (pvs || []).filter((pv: any) => querer.has(`${pv.num_pedido}|${pv.empresa}`));
      }

      // Também buscar PVs diretamente pelo cod_cli em TODAS as empresas
      const pvsDiretos = await fetchAll<any>(
        "portal_nt_clientes_pv", "*",
        (q: any) => q.eq("cod_cli", codCli).order("data_previsao", { ascending: false })
      );

      // Merge PVs (sem duplicar — usar num_pedido+empresa como chave)
      const pvMap = new Map<string, any>();
      for (const pv of [...pedidos, ...pvsDiretos]) {
        pvMap.set(`${pv.num_pedido}|${pv.empresa}`, pv);
      }
      const todosPVs = Array.from(pvMap.values());

      // -------- Enriquecer com o FINANCEIRO (boleto + NFs) e o PDF do POS/PPV --------
      const osNums = [...new Set((ordens || []).map((o: any) => String(o.num_os)).filter(Boolean))];
      const pvNums = [...new Set(todosPVs.map((p: any) => String(p.num_pedido)).filter(Boolean))];
      let cards: any[] = [];
      if (osNums.length || pvNums.length) {
        const ors: string[] = [];
        if (osNums.length) ors.push(`omie_num_os.in.(${osNums.join(",")})`);
        if (pvNums.length) ors.push(`omie_num_pedido.in.(${pvNums.join(",")})`);
        const { data: ch } = await supabase
          .from("Chamado_NF")
          .select("id, omie_num_os, omie_num_pedido, omie_empresa, anexo_boleto, anexo_nf_servico, anexo_nf_peca, num_nf_servico, num_nf_peca, status, valor_servico, setor_destino, created_at")
          .or(ors.join(","));
        // card excluído no kanban continua na tabela (status "excluido") — não mostra na pasta
        cards = (ch || []).filter((c: any) => c.status !== "excluido");
      }
      // Indexa por número + EMPRESA: a Castro tem OS/PV com o mesmo número da
      // Nova, e a busca acima traz cards de outros clientes que repetem o número.
      // Sem a empresa na chave, um card podia colar na OS/PV errada.
      const cardPorOS = new Map<string, any>();
      const cardPorPV = new Map<string, any>();
      for (const c of cards) {
        const emp = String(c.omie_empresa || "");
        if (c.omie_num_os) cardPorOS.set(`${c.omie_num_os}|${emp}`, c);
        if (c.omie_num_pedido) cardPorPV.set(`${c.omie_num_pedido}|${emp}`, c);
      }
      // PV -> OS que o referencia. O card do PV é o card daquela OS (é ele que
      // carrega as duas notas), então buscamos pelo lado da OS. Isso mantém o
      // caso "CASTRO 4133": PV na Castro, card na Nova.
      const osPorPV = new Map<string, { num_os: string; os_empresa: string }>();
      for (const p of pedidoPares) {
        if (p.num_os) osPorPV.set(`${p.num}|${p.empresa}`, { num_os: p.num_os, os_empresa: p.os_empresa });
      }

      // -------- Mapear o POS (Ordem_Servico_Tecnicos) e o PPV (pedidos) ORIGINAIS --------
      // Toda OS/PV do Omie nasceu de um POS/PPV no portal. Linkamos o documento real
      // (não a remontagem do /api/clientes/print) via Ordem_Omie / pedido_omie.
      const posPorOS = new Map<string, string>(); // num_os -> Id_Ordem
      const ppvPorPV = new Map<string, string>(); // num_pedido -> id_pedido
      if (osNums.length) {
        const { data: poss } = await supabase
          .from("Ordem_Servico_Tecnicos")
          .select("Id_Ordem, Ordem_Omie")
          .in("Ordem_Omie", osNums);
        for (const p of poss || []) {
          if (p.Ordem_Omie != null) posPorOS.set(String(p.Ordem_Omie), String(p.Id_Ordem));
        }
      }
      if (pvNums.length) {
        const { data: peds } = await supabase
          .from("pedidos")
          .select("id_pedido, pedido_omie")
          .in("pedido_omie", pvNums);
        for (const p of peds || []) {
          if (p.pedido_omie != null) ppvPorPV.set(String(p.pedido_omie), String(p.id_pedido));
        }
      }

      // Nº da NFS-e das OS faturadas: o sync quase nunca grava `num_nf`, mas o
      // cache do dashboard de vendas (os_nfse) tem. Erro aqui não derruba a pasta.
      const nfsePorOS = new Map<string, string>();
      const osSemNf = (ordens || []).filter((o: any) => !o.num_nf && o.faturada).map((o: any) => chaveOS(o.num_os)).filter(Boolean);
      if (osSemNf.length) {
        try {
          const { data: nfses } = await supabase
            .from("os_nfse")
            .select("num_os, nfse_num")
            .eq("conta_omie", contaOmieDaEmpresa(empresa))
            .eq("tem_nota", true)
            .in("num_os", [...new Set(osSemNf)]);
          for (const n of nfses || []) {
            const num = numeroNfse(n.nfse_num);
            if (num) nfsePorOS.set(chaveOS(n.num_os), num);
          }
        } catch { /* sem o cache, a tela mostra o que tiver */ }
      }

      const fin = (c: any) => c ? {
        id: c.id || null,
        boleto: c.anexo_boleto || null,
        nf_servico: c.anexo_nf_servico || null,
        nf_peca: c.anexo_nf_peca || null,
        num_nf_servico: c.num_nf_servico || null,
        num_nf_peca: c.num_nf_peca || null,
        status: c.status || null,
        valor: c.valor_servico || null,
        categoria: c.setor_destino === "pecas" ? "Peças" : "Oficina",
        criado_em: c.created_at || null,
      } : null;
      // Links SEM origin (relativos). Usar req.nextUrl.origin aqui gerava
      // "http://localhost:8080/..." em produção — no Railway o app roda atrás de um
      // proxy na porta interna 8080, então o origin da request é o interno, não o público.
      // Relativo, o próprio navegador resolve no domínio certo.
      const reconstrOS = (o: any) => o.cod_os ? `/api/clientes/print?tipo=os&cod=${o.cod_os}&empresa=${encodeURIComponent(empresa)}` : null;
      const reconstrPV = (p: any) => p.cod_pedido ? `/api/clientes/print?tipo=pv&cod=${p.cod_pedido}&empresa=${encodeURIComponent(p.empresa || empresa)}` : null;
      const ordensEnr = (ordens || []).map((o: any) => {
        const idOrdem = posPorOS.get(String(o.num_os)) || null;
        return {
          ...o,
          num_nf: o.num_nf || nfsePorOS.get(chaveOS(o.num_os)) || "",
          financeiro: fin(cardPorOS.get(`${o.num_os}|${o.empresa}`)),
          // documento REAL do POS quando existe; senão a remontagem do Omie
          pos_id: idOrdem,
          pos_pdf: idOrdem ? `/api/pos/ordens/${idOrdem}/print` : reconstrOS(o),
          pos_real: !!idOrdem,
        };
      });
      // PV que é a venda de uma MÁQUINA (Pedido de Máquinas): pelo nº do pedido Omie
      // ou pela observação ("PVM-0003 · Proposta #181") — o pedido cancelado já não está no PVM.
      const pvmPorPedido = new Map<string, string>();
      try {
        const pad = (n: string) => String(n).padStart(15, "0");
        const nums = todosPVs.map((p: any) => String(p.num_pedido || "")).filter(Boolean);
        if (nums.length) {
          const { data: pvms } = await supabase.from("pedidos_maquinas").select("id_pedido, pedido_omie")
            .in("pedido_omie", [...nums.map(pad), ...nums]);
          for (const m of pvms || []) pvmPorPedido.set(String(m.pedido_omie).replace(/^0+/, ""), m.id_pedido);
        }
      } catch { /* sem a tabela de pedidos de máquinas */ }
      const pvmDoPV = (p: any) => pvmPorPedido.get(String(p.num_pedido || "").replace(/^0+/, ""))
        || (String(p.observacoes || "").match(/\bPVM-\d{4,}\b/) || [])[0] || null;
      const pvsEnr = todosPVs.map((p: any) => {
        const idPedido = ppvPorPV.get(String(p.num_pedido)) || null;
        // 1º pela OS que referencia o PV (card nasce da OS, vale p/ PV da Castro);
        // 2º pelo próprio PV, quando o card não veio de nenhuma OS.
        const chavePV = `${p.num_pedido}|${p.empresa}`;
        const viaOS = osPorPV.get(chavePV);
        const cardPV = (viaOS && cardPorOS.get(`${viaOS.num_os}|${viaOS.os_empresa}`)) || cardPorPV.get(chavePV) || null;
        return {
          ...p,
          // número vazio no sync, mas o link do DANFE carrega o número
          numero_nf: p.numero_nf || numeroNfDoLink(p.link_nf) || "",
          financeiro: fin(cardPV),
          // documento REAL do PPV quando existe; senão a remontagem do Omie
          ppv_id: idPedido,
          pv_pdf: idPedido ? `/api/ppv/pdf?id=${idPedido}` : reconstrPV(p),
          ppv_real: !!idPedido,
          pvm: pvmDoPV(p),
        };
      });

      // Nota de peça anexada à mão (o arquivo não traz o nº e o Omie pode não ter a
      // nota): lê o nº do próprio PDF e GRAVA no PV — só na 1ª vez, poucos casos.
      const semNumero = pvsEnr.filter((p: any) => !p.numero_nf && (p.link_nf || p.financeiro?.nf_peca)).slice(0, 6);
      if (semNumero.length) {
        await Promise.all(semNumero.map(async (p: any) => {
          const n = await numeroNfDoPdf(p.link_nf || p.financeiro.nf_peca);
          if (!n) return;
          p.numero_nf = n;
          if (p.link_nf) {
            await supabase.from("portal_nt_clientes_pv").update({ numero_nf: n })
              .eq("num_pedido", p.num_pedido).eq("empresa", p.empresa).eq("numero_nf", "");
          }
        }));
      }

      return NextResponse.json({
        cliente: cliente ? { ...cliente, razao_social: semEntidades(cliente.razao_social), nome_fantasia: semEntidades(cliente.nome_fantasia) } : cliente,
        ordens: ordensEnr,
        pedidos: pvsEnr,
      });
    }

    // -------- Lista de clientes com ranking + projetos --------
    // As cinco leituras saem juntas (antes, uma depois da outra — e a de OS era lida duas vezes).
    const [osCounts, nfsesLidas, pvDocsLidos, allProjetos, clientes] = await Promise.all([
      fetchAll<{ cod_cli: number; empresa: string; valor_total: number; cancelada: boolean; faturada: boolean; data_faturamento: string | null; num_nf: string | null; num_os: string | null }>(
        "portal_nt_clientes_os", "cod_cli, empresa, valor_total, cancelada, faturada, data_faturamento, num_nf, num_os"),
      fetchAll<{ conta_omie: string; num_os: string; nfse_num: string }>(
        "os_nfse", "conta_omie, num_os, nfse_num", (q: any) => q.eq("tem_nota", true)).catch((e) => { console.warn("[clientes] os_nfse:", e); return []; }),
      fetchAll<{ cod_cli: number; empresa: string; num_pedido: string; numero_nf: string | null; link_nf: string | null; cancelado: boolean }>(
        "portal_nt_clientes_pv", "cod_cli, empresa, num_pedido, numero_nf, link_nf, cancelado").catch((e) => { console.warn("[clientes] pv:", e); return []; }),
      fetchAll<{ nome: string; empresa: string; cod_cli_ultimo: number | null; cliente_nome_ultimo: string | null }>(
        "portal_nt_projetos_PRINCIPAL", "nome, empresa, cod_cli_ultimo, cliente_nome_ultimo", (q: any) => q.not("cod_cli_ultimo", "is", null)),
      fetchAll<{
        cod_cli: number; empresa: string; razao_social: string; nome_fantasia: string;
        cnpj_cpf: string; cidade: string; estado: string; telefone: string; email: string;
        endereco: string; bairro: string;
      }>("portal_nt_clientes_cadastro_omie", "cod_cli, empresa, razao_social, nome_fantasia, cnpj_cpf, cidade, estado, telefone, email, endereco, bairro"),
    ]);

    // Agrupar por cod_cli + empresa
    const ranking = new Map<string, { cod_cli: number; empresa: string; total_os: number; total_valor: number; os_ativas: number; ultimo_faturamento: string | null }>();
    // NFs e nº de OS por cliente — para permitir busca por NF / nº da OS na lista mestre
    const buscaExtra = new Map<string, Set<string>>();
    for (const os of osCounts) {
      const key = `${os.cod_cli}|${os.empresa}`;
      if (os.num_nf || os.num_os) {
        const s = buscaExtra.get(key) || new Set<string>();
        if (os.num_nf) s.add(String(os.num_nf).trim());
        if (os.num_os) s.add(String(os.num_os).trim());
        buscaExtra.set(key, s);
      }
      const entry = ranking.get(key) || {
        cod_cli: os.cod_cli,
        empresa: os.empresa,
        total_os: 0,
        total_valor: 0,
        os_ativas: 0,
        ultimo_faturamento: null as string | null,
      };
      entry.total_os++;
      entry.total_valor += os.valor_total || 0;
      if (!os.cancelada) entry.os_ativas++;
      // Última data de faturamento (mais recente) — só OS faturadas e não canceladas
      if (os.faturada && !os.cancelada && os.data_faturamento) {
        if (!entry.ultimo_faturamento || os.data_faturamento > entry.ultimo_faturamento) {
          entry.ultimo_faturamento = os.data_faturamento;
        }
      }
      ranking.set(key, entry);
    }

    // Documentos por cliente p/ a busca por nº de OS / PV / NF levar direto ao
    // serviço: ["o", nº OS, nº NFS-e] e ["p", nº PV, nº NF-e] (NF sem zeros à
    // esquerda). O nº da nota quase nunca está em num_nf/numero_nf — vem do
    // cache de NFS-e (os_nfse) e do nome do PDF da DANFE.
    const docsPorCliente = new Map<string, string[][]>();
    try {
      const semZeros = (n: unknown) => String(n ?? "").trim().replace(/^0+(?=\d)/, "");
      const osDocs = osCounts, nfses = nfsesLidas, pvDocs = pvDocsLidos;
      const nfsePorOS = new Map(nfses.map(n => [`${n.conta_omie}|${semZeros(n.num_os)}`, semZeros(n.nfse_num)]));
      const add = (key: string, d: string[]) => { const l = docsPorCliente.get(key) || []; l.push(d); docsPorCliente.set(key, l); };
      for (const o of osDocs) {
        if (o.cancelada || !o.num_os) continue;
        const nf = semZeros(o.num_nf) || nfsePorOS.get(`${contaOmieDaEmpresa(o.empresa)}|${semZeros(o.num_os)}`) || "";
        add(`${o.cod_cli}|${o.empresa}`, ["o", String(o.num_os).trim(), nf]);
      }
      for (const p of pvDocs) {
        if (p.cancelado || !p.num_pedido) continue;
        add(`${p.cod_cli}|${p.empresa}`, ["p", String(p.num_pedido).trim(), semZeros(p.numero_nf || numeroNfDoLink(p.link_nf) || "")]);
      }
    } catch (e) { console.warn("[clientes] docs p/ busca:", e instanceof Error ? e.message : e); }

    // Projetos vinculados a clientes (portal_nt_projetos_PRINCIPAL, lidos lá em cima junto com o resto)
    // Agrupar: cod_cli+empresa -> lista de nomes de projetos
    const clienteProjetos = new Map<string, string[]>();
    for (const p of allProjetos) {
      if (!p.cod_cli_ultimo) continue;
      const key = `${p.cod_cli_ultimo}|${p.empresa}`;
      const arr = clienteProjetos.get(key) || [];
      arr.push(p.nome);
      clienteProjetos.set(key, arr);
    }

    // Juntar ranking + projetos com dados do cliente
    const resultado = clientes.map(c => {
      const key = `${c.cod_cli}|${c.empresa}`;
      const rank = ranking.get(key);
      const projetos = clienteProjetos.get(key) || [];
      return {
        ...c,
        razao_social: semEntidades(c.razao_social),
        nome_fantasia: semEntidades(c.nome_fantasia),
        total_os: rank?.total_os || 0,
        total_valor: rank?.total_valor || 0,
        os_ativas: rank?.os_ativas || 0,
        ultimo_faturamento: rank?.ultimo_faturamento || null,
        projetos,
        refs: [...(buscaExtra.get(key) || [])],
        docs: docsPorCliente.get(key) || [],
      };
    });

    // Ordena pelo faturamento mais recente (cliente faturado mais recentemente no topo).
    // Quem nunca faturou vai pro fim, desempatando por nº de OS.
    resultado.sort((a, b) => {
      if (a.ultimo_faturamento && b.ultimo_faturamento) {
        if (a.ultimo_faturamento !== b.ultimo_faturamento) return a.ultimo_faturamento > b.ultimo_faturamento ? -1 : 1;
        return b.total_os - a.total_os;
      }
      if (a.ultimo_faturamento) return -1;
      if (b.ultimo_faturamento) return 1;
      return b.total_os - a.total_os;
    });

    return NextResponse.json({ clientes: resultado });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
