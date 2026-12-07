// E-mail do cliente num lugar só (José, 07/12/2026).
// O e-mail de envio do boleto (tabela EnvioBoleto, do Financeiro) é o PRINCIPAL.
// Quando ele muda no cartão do Financeiro, vai junto para o cadastro do Omie (Nova e
// Castro) e para as cópias do portal que a Pasta do Cliente lê. Quando o cadastro é
// editado na Pasta, o e-mail novo vai para o EnvioBoleto. Só roda no servidor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { contaOmie } from "@/lib/omie/contas";
import { omie } from "@/lib/omie/porta";
import { EMPRESAS_CLIENTE, mascararDocumento, soDigitos, mensagemErroOmie } from "@/lib/clientes/novo-cliente";

const EMAIL_OK = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/;

/** "a@x.com; b@y.com" → ["a@x.com", "b@y.com"] (sem repetidos, minúsculo) */
export function separarEmails(txt: string | null | undefined): string[] {
  const vistos = new Set<string>();
  return String(txt || "").split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter((e) => e && !vistos.has(e) && vistos.add(e));
}

export function emailsInvalidos(lista: string[]): string[] {
  return lista.filter((e) => !EMAIL_OK.test(e));
}

export type ResultadoOmie = { empresa: string; ok: boolean; erro?: string };

/** Troca SÓ o e-mail do cliente no Omie (nas empresas onde o CNPJ/CPF existir) e nas cópias do portal. */
export async function atualizarEmailNoOmie(supa: SupabaseClient, doc: string, emails: string[]): Promise<ResultadoOmie[]> {
  const digitos = soDigitos(doc);
  const email = emails.join(","); // formato do Omie: vírgula simples
  const resultado: ResultadoOmie[] = [];
  for (const empresa of EMPRESAS_CLIENTE) {
    const acc = contaOmie(empresa);
    const cred = { appKey: acc.key, appSecret: acc.secret, rotulo: empresa };
    let cod: number | null = null;
    try {
      const l = await omie<{ clientes_cadastro?: { codigo_cliente_omie: number }[]; faultstring?: string }>(cred, "/geral/clientes/", "ListarClientes",
        { pagina: 1, registros_por_pagina: 5, apenas_importado_api: "N", clientesFiltro: { cnpj_cpf: mascararDocumento(digitos) } },
        { lancarFault: false, timeoutMs: 25000 });
      cod = l?.clientes_cadastro?.[0]?.codigo_cliente_omie ?? null;
    } catch { cod = null; }
    if (!cod) continue; // cliente não existe nessa empresa
    try {
      const r = await omie<{ faultstring?: string }>(cred, "/geral/clientes/", "AlterarCliente",
        { codigo_cliente_omie: cod, email }, { lancarFault: false, timeoutMs: 25000, gravacao: true, tentativas: 0 });
      if (r?.faultstring) throw new Error(String(r.faultstring));
      resultado.push({ empresa, ok: true });
      const agora = new Date().toISOString();
      await supa.from("portal_nt_clientes_cadastro_omie").update({ email, updated_at: agora }).eq("cod_cli", cod).eq("empresa", empresa).then(() => {}, () => {});
      await supa.from("portal_nt_clientes_PRINCIPAL").update({ email }).eq("id_omie", cod).then(() => {}, () => {});
    } catch (e) {
      resultado.push({ empresa, ok: false, erro: mensagemErroOmie(e instanceof Error ? e.message : String(e)) });
    }
  }
  return resultado;
}

/** Grava o e-mail no EnvioBoleto (chave = CNPJ/CPF com pontuação, como a tabela já guarda). */
export async function gravarEmailBoleto(supa: SupabaseClient, doc: string, emails: string[], extra: { nome?: string | null; userId?: string | null } = {}) {
  const cnpj = mascararDocumento(soDigitos(doc));
  const { data: atual } = await supa.from("EnvioBoleto").select("metodo, whatsapp, cliente_nome").eq("cnpj_cpf", cnpj).maybeSingle();
  const row = {
    cnpj_cpf: cnpj,
    cliente_nome: extra.nome || atual?.cliente_nome || null,
    metodo: atual?.metodo || "email", // não troca a preferência (ex.: WhatsApp) de quem já escolheu
    whatsapp: atual?.whatsapp || null,
    email: emails.join(", "),
    updated_at: new Date().toISOString(),
    updated_by: extra.userId || null,
  };
  return supa.from("EnvioBoleto").upsert(row, { onConflict: "cnpj_cpf" });
}

/** E-mail do boleto gravado para o CNPJ/CPF (ou null). */
export async function lerEmailBoleto(supa: SupabaseClient, doc: string): Promise<string | null> {
  const { data } = await supa.from("EnvioBoleto").select("email").eq("cnpj_cpf", mascararDocumento(soDigitos(doc))).maybeSingle();
  return (data?.email as string) || null;
}
