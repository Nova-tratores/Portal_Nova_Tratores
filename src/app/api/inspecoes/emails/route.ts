import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { protegerRota } from "@/lib/ajustes/permissao-server";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! // segurança 01/12/2026: chave de servidor
);

interface InspecaoEmailRow {
  id: string;
  assunto: string | null;
  enviado_em: string;
  horimetro: string | null;
  modelo: string | null;
  chassis_final: string;
  pdf_url: string | null;
  corpo: string | null;
  registro_manual?: boolean | null;
  enviado_por?: string | null;
}

export async function GET(req: Request) {
  // tela /revisoes: temAcesso('revisoes')
  const g = await protegerRota(req, [{ modulo: "revisoes" }]);
  if (g.resposta) return g.resposta;

  try {
    const { data, error } = await supabase
      .from("inspecao_emails")
      .select("*")
      .order("enviado_em", { ascending: false });

    if (error) {
      console.error("Erro ao buscar inspecao_emails:", error.message);
      return NextResponse.json(
        { error: "Falha ao buscar emails do banco." },
        { status: 500 }
      );
    }

    const emails = ((data as InspecaoEmailRow[] | null) || []).map((row) => ({
      subject: row.assunto,
      date: row.enviado_em,
      uid: row.id,
      horimetro: row.horimetro || "",
      modelo: row.modelo,
      chassisFinal: row.chassis_final,
      // envio declarado na mão (não saiu e-mail pelo portal) — a coluna pode
      // não existir ainda, então o assunto também marca
      registroManual: row.registro_manual === true || /^\[REGISTRO MANUAL\]/i.test(String(row.assunto || "")),
      enviadoPor: row.enviado_por || null,
      attachments: row.pdf_url
        ? [{ filename: `inspecao_${row.chassis_final}.pdf`, contentType: "application/pdf", size: 0, part: row.pdf_url }]
        : [],
      body: row.corpo || "",
    }));

    return NextResponse.json({ total: emails.length, emails });
  } catch (error) {
    console.error("Erro ao buscar emails de inspeção:", error);
    return NextResponse.json(
      { error: "Falha ao buscar emails." },
      { status: 500 }
    );
  }
}
