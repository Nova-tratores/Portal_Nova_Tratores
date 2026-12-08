import { describe, it, expect } from "vitest";
import { versaoPrincipal, rotuloSituacao, validarDecisao, osJaFaturada } from "../versoes-relatorio";

describe("versões do relatório do técnico", () => {
  it("sem aprovada, a principal é a original (v1)", () => {
    expect(versaoPrincipal([])).toBe(1);
    expect(versaoPrincipal([{ versao: 1, situacao: "original" }, { versao: 2, situacao: "reprovada" }])).toBe(1);
    expect(versaoPrincipal([{ versao: 1, situacao: "original" }, { versao: 2, situacao: "pendente" }])).toBe(1);
  });

  it("a última aprovada vira a principal", () => {
    const l = [{ versao: 1, situacao: "original" as const }, { versao: 2, situacao: "aprovada" as const }, { versao: 3, situacao: "aprovada" as const }];
    expect(versaoPrincipal(l)).toBe(3);
    expect(rotuloSituacao(l[1], 3)).toBe("Substituída");
    expect(rotuloSituacao(l[2], 3)).toBe("Principal");
  });

  it("reprovada e pendente têm rótulo próprio", () => {
    expect(rotuloSituacao({ versao: 2, situacao: "reprovada" }, 1)).toBe("Reprovada");
    expect(rotuloSituacao({ versao: 3, situacao: "pendente" }, 1)).toBe("Aguardando aprovação");
  });

  it("decisão: só pendente, e reprovar exige motivo", () => {
    expect(validarDecisao({ situacao: "pendente" }, "aprovar", "")).toBeNull();
    expect(validarDecisao({ situacao: "pendente" }, "reprovar", "  ")).toMatch(/motivo/);
    expect(validarDecisao({ situacao: "pendente" }, "reprovar", "horímetro errado")).toBeNull();
    expect(validarDecisao({ situacao: "aprovada" }, "aprovar", "")).toMatch(/já foi decidida/);
    expect(validarDecisao(null, "aprovar", "")).toMatch(/não encontrada/);
    expect(validarDecisao({ situacao: "pendente" }, "apagar", "")).toMatch(/inválida/);
  });

  it("OS faturada (ou cancelada) trava versão nova", () => {
    expect(osJaFaturada("Concluída")).toBe(true);
    expect(osJaFaturada("Cobrando Cliente")).toBe(true);
    expect(osJaFaturada("Enviado Para Omie")).toBe(true);
    expect(osJaFaturada("Cancelada")).toBe(true);
    expect(osJaFaturada("Relatório Concluído")).toBe(false);
    expect(osJaFaturada("Enviar Omie")).toBe(false);
  });
});
