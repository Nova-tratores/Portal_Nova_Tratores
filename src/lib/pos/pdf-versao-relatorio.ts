"use client";

// Monta NO NAVEGADOR o PDF de uma versão do relatório do técnico e grava pela API (José, 09/12/2026, OS-0965).
// Mesmo gerador e mesmos campos do app (NT_Mecanicos src/lib/gerarEAnexarRelatorio.ts → pdfDoRegistro).
import { fetchAuth } from "@/lib/auth/client";
import { gerarPdfRelatorio } from "@/lib/pos/pdf-relatorio-tecnico";
import { diasDoRegistro } from "@/lib/pos/pdf-relatorio-dias";

type Reg = Record<string, unknown>;

function blobParaDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

/** foto do bucket "requisicoes" (público) em base64 para o PDF */
async function baixarFoto(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("data:")) return url;
  if (url.startsWith("blob:")) return null;
  try {
    const resp = await fetch(url);
    if (resp.ok) return await blobParaDataUrl(await resp.blob());
  } catch { /* sem foto */ }
  return null;
}

/** fotos extras: FotosExtras (json) ou as colunas antigas FotoExtra1..5 */
function fotosExtras(r: Reg): string[] {
  let extras = r.FotosExtras as unknown;
  if (typeof extras === "string") { try { extras = JSON.parse(extras); } catch { extras = null; } }
  if (Array.isArray(extras) && extras.length) return (extras as unknown[]).filter((x) => typeof x === "string" && x) as string[];
  return ["FotoExtra1", "FotoExtra2", "FotoExtra3", "FotoExtra4", "FotoExtra5"].map((k) => String(r[k] || "")).filter(Boolean);
}

export async function gerarPdfDaVersaoNoPortal(os: string, versao: number): Promise<{ ok: true; pdfUrl: string } | { ok: false; erro: string }> {
  const base = `/api/pos/ordens/${encodeURIComponent(os)}/versoes/pdf`;
  try {
    const r = await fetchAuth(`${base}?versao=${versao}`);
    const info = await r.json().catch(() => ({})) as { ok?: boolean; erro?: string; dados?: Reg; cliente?: string; endereco?: string; idPPV?: string; cidade?: string };
    if (!r.ok || !info.ok || !info.dados) return { ok: false, erro: info.erro || `servidor ${r.status}` };
    const reg = info.dados;
    const g = (k: string) => String(reg[k] ?? "");
    const dias = diasDoRegistro(reg);
    if (dias.length === 0) dias.push({ data: "", horaInicio: "", horaFim: "", kmTotal: "" });
    let pecas: unknown[] = [];
    if (reg.PecasInfo) {
      try { pecas = typeof reg.PecasInfo === "string" ? JSON.parse(reg.PecasInfo) : (reg.PecasInfo as unknown[]); } catch { /* sem peças */ }
    }

    const blob = await gerarPdfRelatorio({
      ordemServico: os,
      cliente: info.cliente || "", endereco: info.endereco || "", cidade: info.cidade || "",
      tipoServico: g("TipoServico"), projeto: g("Projeto"), idPPV: info.idPPV || "", status: "Enviado",
      tecResp1: g("TecResp1"), temTec2: !!reg.TemTec, tecResp2: g("TecResp2"),
      chassis: g("Chassis"), marca: g("Marca"), modelo: g("Modelo"), horimetro: g("Horimetro"),
      garantia: !!reg.Garantia, numPlaca: g("NumPlaca"), tratorLocal1: g("TratorLocal1"), tratorLocal2: g("TratorLocal2"),
      diagnostico: g("Motivo"), servicoRealizado: g("ServicoRealizado"), tipoRev: g("TipoRev"),
      dias, totalHora: g("TotalHora"), totalKm: g("TotalKm"),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      pecas: pecas as any,
      fotoHorimetro: g("FotoHorimetro"), fotoChassis: g("FotoChassis"), fotoFrente: g("FotoFrente"),
      fotoDireita: g("FotoDireita"), fotoEsquerda: g("FotoEsquerda"), fotoTraseira: g("FotoTraseira"),
      fotoVolante: g("FotoVolante"), fotoFalha1: g("FotoFalha1"), fotoFalha2: g("FotoFalha2"),
      fotoFalha3: g("FotoFalha3"), fotoFalha4: g("FotoFalha4"), fotoPecaNova1: g("FotoPecaNova1"),
      fotoPecaNova2: g("FotoPecaNova2"), fotoPecaInstalada1: g("FotoPecaInstalada1"), fotoPecaInstalada2: g("FotoPecaInstalada2"),
      fotosExtras: fotosExtras(reg),
      assCliente: g("AssCliente"), assTecnico: g("AssTecnico"), nomResp: g("NomResp"),
      fazenda: g("Fazenda"), cidadeServico: g("Cidade"), data: g("Data"),
      apenasBlob: true,
      downloadFoto: baixarFoto,
    });
    if (!blob) return { ok: false, erro: "o PDF não foi montado" };

    const form = new FormData();
    form.append("versao", String(versao));
    form.append("pdf", new File([blob as Blob], `Relatorio_${os}_v${versao}.pdf`, { type: "application/pdf" }));
    const env = await fetchAuth(base, { method: "POST", body: form });
    const res = await env.json().catch(() => ({})) as { ok?: boolean; erro?: string; pdfUrl?: string };
    if (!env.ok || !res.ok || !res.pdfUrl) return { ok: false, erro: res.erro || `servidor ${env.status}` };
    return { ok: true, pdfUrl: res.pdfUrl };
  } catch (e) {
    return { ok: false, erro: (e as Error)?.message || "sem conexão" };
  }
}
