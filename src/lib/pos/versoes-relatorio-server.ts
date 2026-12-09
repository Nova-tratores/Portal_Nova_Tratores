// VERSÕES DO RELATÓRIO DO TÉCNICO — banco (José, 08/12/2026). Regras puras em versoes-relatorio.ts.
// Aprovar = a versão vira a principal: os dados vão para Ordem_Servico_Tecnicos (a linha enviada da OS) e o PDF
// para Ordem_Servico.ID_Relatorio_Final. A fase da OS não muda. Quem decide: responsável do setor Pós Vendas.
import { supabase } from "@/lib/pos/supabase";
import { TBL_OS, TBL_LOGS_PPO } from "@/lib/pos/constants";
import { SETOR_APROVADOR, validarDecisao, mudancasDaVersao, type VersaoRelatorio } from "@/lib/pos/versoes-relatorio";

const TV = "os_relatorio_versoes";
const CAMPOS = "id, ordem_servico, versao, situacao, pdf_url, o_que_mudou, tecnico_nome, enviado_em, decidido_por_nome, decidido_em, motivo_reprovacao";

/** id do usuário que aprova (responsável do setor Pós Vendas na tabela setores) */
export async function aprovadorDasVersoes(): Promise<string | null> {
  const { data } = await supabase.from("setores").select("responsavel_id").eq("chave", SETOR_APROVADOR).maybeSingle();
  return (data as { responsavel_id?: string | null } | null)?.responsavel_id || null;
}

export async function listarVersoes(os: string): Promise<VersaoRelatorio[]> {
  const { data, error } = await supabase.from(TV).select(`${CAMPOS}, dados`).eq("ordem_servico", os).order("versao");
  if (error) {
    if (/os_relatorio_versoes/.test(error.message)) return []; // migration ainda não rodou
    throw new Error(error.message);
  }
  const linhas = (data || []) as (VersaoRelatorio & { dados: Record<string, unknown> | null })[];
  // cada versão é comparada com a que valia antes dela (a última original/aprovada de número menor):
  // uma v3 depois de uma v2 reprovada mostra o que mudou em relação à v1. Os dados brutos não vão para a tela.
  return linhas.map(({ dados, ...v }) => {
    const base = linhas.filter((x) => x.versao < v.versao && (x.situacao === "original" || x.situacao === "aprovada")).pop();
    return { ...v, mudancas: base ? mudancasDaVersao(base.dados, dados) : [] };
  });
}

/** versões esperando aprovação (para o aviso no cabeçalho do POS), com o cliente da OS */
export async function listarPendentes(): Promise<(VersaoRelatorio & { cliente: string })[]> {
  const { data, error } = await supabase.from(TV).select(CAMPOS).eq("situacao", "pendente").order("enviado_em");
  if (error) return [];
  const lista = (data || []) as VersaoRelatorio[];
  if (!lista.length) return [];
  const { data: oss } = await supabase.from(TBL_OS).select("Id_Ordem, Os_Cliente").in("Id_Ordem", lista.map((v) => v.ordem_servico));
  const cli = new Map(((oss || []) as { Id_Ordem: string; Os_Cliente: string | null }[]).map((o) => [o.Id_Ordem, o.Os_Cliente || ""]));
  return lista.map((v) => ({ ...v, cliente: cli.get(v.ordem_servico) || "" }));
}

/* ═══ PDF DA VERSÃO FEITO PELO PORTAL (José, 09/12/2026, OS-0965) ═══
   A v2 da 965 subiu sem PDF (o envio pelo app falhou) e o Pós-Vendas não tinha como ver a versão antes de
   aprovar. O navegador do Portal monta o PDF (mesmo gerador do app) com estes dados e manda para cá gravar.
   Só versão pendente: a aprovada já virou o PDF principal da OS. */
async function versaoPendente(os: string, versao: number) {
  const { data } = await supabase.from(TV).select("id, situacao, dados").eq("ordem_servico", os).eq("versao", versao).maybeSingle();
  const v = data as { id: number; situacao: string; dados: Record<string, unknown> | null } | null;
  if (!v) return { erro: "Versão não encontrada." };
  if (v.situacao !== "pendente") return { erro: "Só dá para gerar o PDF de versão que ainda está aguardando aprovação." };
  return { v };
}

export async function dadosParaPdfDaVersao(os: string, versao: number) {
  const r = await versaoPendente(os, versao);
  if (!r.v) return { ok: false as const, erro: r.erro || "Versão não encontrada." };
  const { data: o } = await supabase.from(TBL_OS).select("Os_Cliente, Endereco_Cliente, Cnpj_Cliente, ID_PPV").eq("Id_Ordem", os).maybeSingle();
  const osInfo = (o || {}) as { Os_Cliente?: string; Endereco_Cliente?: string; Cnpj_Cliente?: string; ID_PPV?: string };
  let cidade = "";
  if (osInfo.Cnpj_Cliente) {
    const { data: c } = await supabase.from("portal_nt_clientes_cadastro_omie").select("cidade").eq("cnpj_cpf", osInfo.Cnpj_Cliente).limit(1);
    cidade = String((c?.[0] as { cidade?: string } | undefined)?.cidade || "");
  }
  return {
    ok: true as const,
    dados: r.v.dados || {},
    cliente: osInfo.Os_Cliente || "", endereco: osInfo.Endereco_Cliente || "", idPPV: osInfo.ID_PPV || "", cidade,
  };
}

export async function gravarPdfDaVersao(os: string, versao: number, pdf: ArrayBuffer): Promise<{ ok: true; pdfUrl: string } | { ok: false; erro: string }> {
  const r = await versaoPendente(os, versao);
  if (!r.v) return { ok: false, erro: r.erro || "Versão não encontrada." };
  const caminho = `relatorios-os/${os}/Relatorio_${os}_v${versao}_${Date.now()}.pdf`;
  const up = await supabase.storage.from("requisicoes").upload(caminho, pdf, { contentType: "application/pdf" });
  if (up.error) return { ok: false, erro: "Envio do arquivo: " + up.error.message };
  const pdfUrl = supabase.storage.from("requisicoes").getPublicUrl(caminho).data.publicUrl;
  const { data, error } = await supabase.from(TV).update({ pdf_url: pdfUrl }).eq("id", r.v.id).eq("situacao", "pendente").select("id");
  if (error || !data?.length) return { ok: false, erro: error?.message || "A versão foi decidida enquanto o PDF era feito." };
  return { ok: true, pdfUrl };
}

function agoraSP() {
  const d = new Date();
  const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return { data, hora };
}

export async function decidirVersao(args: {
  os: string; versao: number; acao: unknown; motivo: unknown; userId: string; userNome: string;
}): Promise<{ ok: true } | { ok: false; erro: string; status: number }> {
  const aprovador = await aprovadorDasVersoes();
  if (!aprovador || aprovador !== args.userId) {
    return { ok: false, status: 403, erro: "Só o responsável do setor Pós Vendas aprova ou reprova versões do relatório." };
  }
  const { data: linha } = await supabase.from(TV).select("id, situacao, dados, pdf_url, tecnico_nome")
    .eq("ordem_servico", args.os).eq("versao", args.versao).maybeSingle();
  const v = linha as { id: number; situacao: VersaoRelatorio["situacao"]; dados: Record<string, unknown>; pdf_url: string | null; tecnico_nome: string | null } | null;
  const erro = validarDecisao(v, args.acao, args.motivo);
  if (erro || !v) return { ok: false, status: 409, erro: erro || "Versão não encontrada." };

  const decisao = { decidido_por: args.userId, decidido_por_nome: args.userNome, decidido_em: new Date().toISOString() };

  if (args.acao === "aprovar") {
    // 1º copia para o relatório da OS (se falhar, a versão continua pendente e dá para tentar de novo)
    const dados = { ...v.dados, Ordem_Servico: args.os, Status: "enviado", pdf_criado: true };
    const { data: alvo } = await supabase.from("Ordem_Servico_Tecnicos").select("IdOs").eq("Ordem_Servico", args.os).eq("Status", "enviado")
      .order("IdOs", { ascending: false }).limit(1);
    const idOs = (alvo?.[0] as { IdOs?: number } | undefined)?.IdOs;
    if (!idOs) return { ok: false, status: 409, erro: "O relatório original desta OS não foi encontrado." };
    const r = await supabase.from("Ordem_Servico_Tecnicos").update(dados).eq("IdOs", idOs).select("IdOs");
    if (r.error || !r.data?.length) return { ok: false, status: 500, erro: "Não consegui gravar a versão no relatório da OS: " + (r.error?.message || "nenhuma linha") };
    const updOS: Record<string, unknown> = {};
    if (v.pdf_url) updOS.ID_Relatorio_Final = v.pdf_url;
    if (String(v.dados.TipoServico || "").includes("Garantia")) updOS.Tipo_Servico = v.dados.TipoServico;
    if (Object.keys(updOS).length) await supabase.from(TBL_OS).update(updOS).eq("Id_Ordem", args.os);
    await supabase.from(TV).update({ situacao: "aprovada", ...decisao }).eq("id", v.id);
  } else {
    await supabase.from(TV).update({ situacao: "reprovada", motivo_reprovacao: String(args.motivo).trim().slice(0, 1000), ...decisao }).eq("id", v.id);
  }

  // histórico da OS (o técnico vê a decisão na lista de versões do app)
  const { data, hora } = agoraSP();
  const texto = args.acao === "aprovar"
    ? `Relatório v${args.versao} aprovado (virou o principal)`
    : `Relatório v${args.versao} reprovado — motivo: ${String(args.motivo).trim()}`;
  await supabase.from(TBL_LOGS_PPO).insert({ Id_ppo: args.os, Data_Acao: data, Hora_Acao: hora, UsuEmail: args.userNome, Dias_Na_Fase: 0, Total_Dias_Aberto: 0, acao: texto });
  // a notificação "para aprovar" já foi resolvida: marca como lida
  await supabase.from("portal_notificacoes").update({ lida: true })
    .eq("tipo", "os_tecnico").eq("titulo", `Relatório v${args.versao} da ${args.os} para aprovar`);
  return { ok: true };
}
