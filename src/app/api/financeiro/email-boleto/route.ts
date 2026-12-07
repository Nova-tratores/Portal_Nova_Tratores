// Salvar o e-mail/WhatsApp de envio do boleto pelo cartão do Kanban Financeiro (José, 07/12/2026).
// Grava no EnvioBoleto (o PRINCIPAL) e leva o e-mail para o cadastro do Omie + Pasta do Cliente,
// para os dois ficarem iguais (lib/clientes/email-unico.ts).
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { protegerRota } from "@/lib/ajustes/permissao-server";
import { mascararDocumento, soDigitos, LIMITES } from "@/lib/clientes/novo-cliente";
import { separarEmails, emailsInvalidos, atualizarEmailNoOmie, type ResultadoOmie } from "@/lib/clientes/email-unico";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "", process.env.SUPABASE_SERVICE_ROLE_KEY || "", { auth: { persistSession: false, autoRefreshToken: false } });

export async function POST(req: NextRequest) {
  const acesso = await protegerRota(req, [{ modulo: "financeiro" }, { modulo: "clientes" }, { modulo: "pos" }, { modulo: "ppv" }]);
  if (acesso.resposta) return acesso.resposta;
  const userId = acesso.user?.id || null;

  const body = await req.json().catch(() => ({})) as { cnpj?: string; metodo?: string; email?: string; whatsapp?: string; nome?: string };
  const digitos = soDigitos(body.cnpj || "");
  if (digitos.length !== 11 && digitos.length !== 14) return NextResponse.json({ error: "CNPJ/CPF do cliente inválido." }, { status: 400 });
  const metodo = body.metodo === "whatsapp" ? "whatsapp" : "email";
  const emails = separarEmails(body.email);
  const whatsapp = String(body.whatsapp || "").trim() || null;

  const ruins = emailsInvalidos(emails);
  if (ruins.length) return NextResponse.json({ error: `E-mail inválido: ${ruins.join(", ")}` }, { status: 400 });
  if (emails.join(",").length > LIMITES.email) return NextResponse.json({ error: `E-mails passam de ${LIMITES.email} letras no total.` }, { status: 400 });
  if (metodo === "email" && !emails.length) return NextResponse.json({ error: "Informe ao menos um e-mail." }, { status: 400 });
  if (metodo === "whatsapp" && !whatsapp) return NextResponse.json({ error: "Informe o número de WhatsApp." }, { status: 400 });

  const cnpj = mascararDocumento(digitos);
  const { data: antes } = await supa.from("EnvioBoleto").select("email").eq("cnpj_cpf", cnpj).maybeSingle();
  const row = {
    cnpj_cpf: cnpj, cliente_nome: body.nome || null, metodo,
    email: emails.length ? emails.join(", ") : null, whatsapp,
    updated_at: new Date().toISOString(), updated_by: userId,
  };
  const { error } = await supa.from("EnvioBoleto").upsert(row, { onConflict: "cnpj_cpf" });
  if (error) return NextResponse.json({ error: `Não consegui salvar: ${error.message}` }, { status: 500 });

  // Leva para o cadastro (Omie + Pasta) só quando o e-mail mudou de verdade e não ficou vazio
  let omie: ResultadoOmie[] = [];
  const mudou = separarEmails(antes?.email as string).join(",") !== emails.join(",");
  if (emails.length && mudou) omie = await atualizarEmailNoOmie(supa, digitos, emails);

  return NextResponse.json({ ok: true, row, omie });
}
