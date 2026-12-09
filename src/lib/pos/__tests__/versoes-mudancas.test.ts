import { describe, it, expect } from "vitest";
import { mudancasDaVersao, textoHorario } from "../versoes-relatorio";

// caso real: OS-0965 (Danilo, 08/12/2026) — v1 com o almoço como "dois dias", v2 com um dia e a pausa
const v1 = {
  DiasExecucao: [
    { data: "2026-12-07", horaInicio: "08:00", horaFim: "11:30", kmTotal: "12" },
    { data: "2026-12-07", horaInicio: "12:30", horaFim: "14:30", kmTotal: "0" },
  ],
  TotalHora: "5h30m", TotalKm: "12", Data: "2026-12-07",
  PecasInfo: JSON.stringify([
    { codigo: "A1", descricao: "FILTRO", qtdUsada: "1", naoUsada: false },
    { codigo: "C1", descricao: "CORREIA", qtdUsada: "1", naoUsada: true },
  ]),
  FotoFrente: "f1.jpg",
};
const v2 = {
  DiasExecucao: [{ data: "2026-12-07", horaInicio: "08:00", horaFim: "14:30", kmTotal: "12", pausaInicio: "11:30", pausaFim: "12:30" }],
  TotalHora: "5h30m", TotalKm: "12", Data: "2026-12-08", // a data do envio muda sempre: não conta
  PecasInfo: JSON.stringify([
    { codigo: "A1", descricao: "FILTRO", qtdUsada: "1", naoUsada: false },
    { codigo: "T1", descricao: "TUBO AC", qtdUsada: "1", naoUsada: false },
  ]),
  FotoFrente: "f1.jpg",
};

describe("o que mudou na versão do relatório", () => {
  it("horário mostra antes e agora, com o almoço", () => {
    expect(textoHorario(v1)).toBe("07/12 08:00–11:30 · 07/12 12:30–14:30");
    expect(textoHorario(v2)).toBe("07/12 08:00–14:30 (almoço 11:30–12:30)");
    const m = mudancasDaVersao(v1, v2);
    expect(m[0]).toEqual({ campo: "Horário", antes: "07/12 08:00–11:30 · 07/12 12:30–14:30", agora: "07/12 08:00–14:30 (almoço 11:30–12:30)" });
  });

  it("peça que entrou e que saiu; total igual e data do envio não aparecem", () => {
    const m = mudancasDaVersao(v1, v2);
    expect(m.map((x) => x.campo)).toEqual(["Horário", "Peça incluída", "Peça retirada"]);
    expect(m[1].agora).toBe("TUBO AC (usou 1)");
    expect(m[2].antes).toBe("CORREIA (não usada)");
  });

  // OS-0965 de verdade (09/12/2026): todas as peças vêm do PPV e o Pós-Vendas mexeu no PPV entre a v1 e a v2
  it("peça do PPV que entrou ou saiu não é mudança do técnico; marcação dele na peça é", () => {
    const ppv = (codigo: string, naoUsada = false) => ({ codigo, descricao: codigo, qtdUsada: "1", naoUsada, origem: "ppv" });
    const a = { PecasInfo: JSON.stringify([ppv("FILTRO"), ppv("CORREIA", true), ppv("BICO")]) };
    const b = { PecasInfo: JSON.stringify([ppv("FILTRO"), ppv("TUBO AC"), ppv("BICO", true)]) };
    expect(mudancasDaVersao(a, b)).toEqual([{ campo: "Peça alterada", antes: "BICO: usou 1", agora: "não usada" }]);
  });

  it("total de horas e foto trocada", () => {
    const m = mudancasDaVersao(v1, { ...v1, TotalHora: "4h", FotoFrente: "f2.jpg" });
    expect(m).toEqual([
      { campo: "Total de horas", antes: "5h30m", agora: "4h" },
      { campo: "Fotos trocadas", antes: "", agora: "frente" },
    ]);
  });

  it("igual = lista vazia; sem base = vazia", () => {
    expect(mudancasDaVersao(v1, { ...v1 })).toEqual([]);
    expect(mudancasDaVersao(null, v1)).toEqual([]);
  });
});
