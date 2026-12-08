"use client";

// Dias do relatório do técnico com início, almoço e fim (José, 08/12/2026). Fica no cartão do relatório da OS.
// As horas trabalhadas já descontam o almoço (lib/pos/horas-tecnico.ts → minutosTrabalhadosDia).
import { minutosTrabalhadosDia } from "@/lib/pos/horas-tecnico";
import type { DiaPaliativo } from "@/lib/pos/paliativos";

const th: React.CSSProperties = { padding: "4px 6px", fontWeight: 600 };
const td: React.CSSProperties = { padding: "5px 6px" };

export default function DiasServicoTabela({ dias }: { dias: DiaPaliativo[] | undefined | null }) {
  if (!Array.isArray(dias) || !dias.some((d) => d.horaInicio || d.horaFim)) return null;
  return (
    <div className="rt-bloco">
      <span>Dias de serviço</span>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--fs-sm)", fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr style={{ textAlign: "left", color: "var(--c-text-muted)", fontSize: "var(--fs-xs)" }}>
            <th style={{ ...th, paddingLeft: 0 }}>Data</th>
            <th style={th}>Início</th>
            <th style={th}>Almoço</th>
            <th style={th}>Fim</th>
            <th style={th}>Trabalhado</th>
            <th style={{ ...th, paddingRight: 0 }}>KM</th>
          </tr>
        </thead>
        <tbody>
          {dias.map((d, i) => {
            const min = minutosTrabalhadosDia(d);
            const almoco = d.semPausa ? "não parou" : d.pausaInicio && d.pausaFim ? `${d.pausaInicio}–${d.pausaFim}` : "—";
            const trab = min == null ? "—" : `${Math.floor(min / 60)}h${min % 60 ? `${String(min % 60).padStart(2, "0")}m` : ""}`;
            return (
              <tr key={i} style={{ borderTop: "1px solid var(--c-border)" }}>
                <td style={{ ...td, paddingLeft: 0 }}>{String(d.data || "").slice(0, 10).split("-").reverse().join("/") || "—"}</td>
                <td style={td}>{d.horaInicio || "—"}</td>
                <td style={td}>{almoco}</td>
                <td style={td}>{d.horaFim || "—"}</td>
                <td style={{ ...td, fontWeight: 600 }}>{trab}</td>
                <td style={{ ...td, paddingRight: 0 }}>{d.kmTotal || "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
