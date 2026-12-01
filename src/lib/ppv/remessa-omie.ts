// =============================================
// REMESSA → Omie: CFOP escolhido + dados do frete (reclamação de 01/12/2026:
// "não consigo escolher o CFOP, o frete não vai como 3, não tem peso/volume").
// Usado pela tela (PPVDrawer) e pelo envio (omie.ts). Fica na coluna
// pedidos.remessa_omie (jsonb) — ver sql/ppv-remessa-omie.sql.
// =============================================

export interface RemessaOmie {
  /** "" = automático (5.910/6.910; garantia 5.949/6.949) */
  cfop?: string;
  /** cTpFrete do Omie; vazio = "3" (transporte próprio por conta do remetente) */
  tipoFrete?: string;
  /** vazio/0 = soma do cadastro dos produtos no Omie */
  pesoLiq?: number | null;
  pesoBruto?: number | null;
  qtdVol?: number | null;
  /** espécie dos volumes: CAIXA, VOLUME, PALETE… */
  especie?: string;
}

/** Frete padrão da remessa (pedido do fiscal, 01/12/2026). */
export const FRETE_PADRAO_REMESSA = "3";

export const TIPOS_FRETE: Array<{ valor: string; nome: string }> = [
  { valor: "3", nome: "3 - Transporte próprio por conta do remetente" },
  { valor: "4", nome: "4 - Transporte próprio por conta do destinatário" },
  { valor: "0", nome: "0 - Por conta do remetente (CIF)" },
  { valor: "1", nome: "1 - Por conta do destinatário (FOB)" },
  { valor: "2", nome: "2 - Por conta de terceiros" },
  { valor: "9", nome: "9 - Sem frete" },
];

// Os CFOPs que já saíram nas remessas da Nova e da Castro no Omie (levantamento de 01/12/2026).
// 5.xxx = cliente em SP; 6.xxx = fora de SP.
export const CFOPS_REMESSA: Array<{ valor: string; nome: string }> = [
  { valor: "5.910", nome: "5.910 - Bonificação, doação ou brinde (cortesia) - SP" },
  { valor: "6.910", nome: "6.910 - Bonificação, doação ou brinde (cortesia) - fora de SP" },
  { valor: "5.949", nome: "5.949 - Outra saída (garantia / troca) - SP" },
  { valor: "6.949", nome: "6.949 - Outra saída (garantia / troca) - fora de SP" },
  { valor: "5.912", nome: "5.912 - Remessa para demonstração - SP" },
  { valor: "6.912", nome: "6.912 - Remessa para demonstração - fora de SP" },
  { valor: "5.913", nome: "5.913 - Retorno de demonstração - SP" },
  { valor: "6.913", nome: "6.913 - Retorno de demonstração - fora de SP" },
  { valor: "5.915", nome: "5.915 - Remessa para conserto - SP" },
  { valor: "6.915", nome: "6.915 - Remessa para conserto - fora de SP" },
  { valor: "5.916", nome: "5.916 - Retorno de conserto - SP" },
  { valor: "5.918", nome: "5.918 - Devolução de consignação - SP" },
  { valor: "5.923", nome: "5.923 - Remessa por conta e ordem de terceiros - SP" },
];

const num = (v: unknown): number | null => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Limpa o que veio do banco/tela (aceita "1,5" e ignora lixo). */
export function lerRemessaOmie(v: unknown): RemessaOmie | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const cfop = String(o.cfop ?? "").trim();
  const tipoFrete = String(o.tipoFrete ?? "").trim();
  return {
    cfop: CFOPS_REMESSA.some((c) => c.valor === cfop) ? cfop : "",
    tipoFrete: TIPOS_FRETE.some((t) => t.valor === tipoFrete) ? tipoFrete : "",
    pesoLiq: num(o.pesoLiq),
    pesoBruto: num(o.pesoBruto),
    qtdVol: num(o.qtdVol) ? Math.round(num(o.qtdVol)!) : null,
    especie: String(o.especie ?? "").trim().slice(0, 60),
  };
}
