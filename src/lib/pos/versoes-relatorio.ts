// VERSÕES DO RELATÓRIO DO TÉCNICO (José, 08/12/2026) — regras puras, sem banco.
// O técnico corrige o relatório já enviado mandando uma versão nova pelo app (NT_Mecanicos, mesma regra em
// src/lib/versoesRelatorio.ts de lá). A versão fica pendente até o responsável do setor Pós Vendas aprovar.
//  - v1 = o original; até 3 versões por OS.
//  - Uma pendente por vez.
//  - Só até a OS ser faturada.
//  - Aprovada vira a principal; reprovada fica no histórico.

export const LIMITE_VERSOES = 3
export const SETOR_APROVADOR = "Pós Vendas";

export type SituacaoVersao = "original" | "pendente" | "aprovada" | "reprovada";

export interface VersaoRelatorio {
  id: number;
  ordem_servico: string;
  versao: number;
  situacao: SituacaoVersao;
  pdf_url: string | null;
  o_que_mudou: string | null;
  tecnico_nome: string | null;
  enviado_em: string;
  decidido_por_nome: string | null;
  decidido_em: string | null;
  motivo_reprovacao: string | null;
  /** o que mudou de verdade em relação à versão anterior (calculado no servidor; vazio na v1) */
  mudancas?: MudancaVersao[];
}

const normFase = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const FASES_FATURADA = new Set(["Enviado Para Omie", "Cobrando Cliente", "Concluída", "Cancelada"].map(normFase));
export const osJaFaturada = (status: unknown) => FASES_FATURADA.has(normFase(String(status ?? "")));

/** a versão que vale hoje: a última aprovada; sem nenhuma aprovada, a original (v1). */
export function versaoPrincipal(versoes: Pick<VersaoRelatorio, "versao" | "situacao">[]): number {
  const aprovadas = versoes.filter((v) => v.situacao === "aprovada").map((v) => v.versao);
  return aprovadas.length ? Math.max(...aprovadas) : 1;
}

export function rotuloSituacao(v: Pick<VersaoRelatorio, "versao" | "situacao">, principal: number): string {
  if (v.versao === principal) return "Principal";
  if (v.situacao === "pendente") return "Aguardando aprovação";
  if (v.situacao === "reprovada") return "Reprovada";
  return "Substituída";
}

/** confere o pedido de decisão; devolve o erro em texto ou null */
export function validarDecisao(
  v: Pick<VersaoRelatorio, "situacao"> | null,
  acao: unknown,
  motivo: unknown,
): string | null {
  if (acao !== "aprovar" && acao !== "reprovar") return "Ação inválida.";
  if (!v) return "Versão não encontrada.";
  if (v.situacao !== "pendente") return "Esta versão já foi decidida.";
  if (acao === "reprovar" && !String(motivo ?? "").trim()) return "Escreva o motivo da reprovação (o técnico vê no app).";
  return null;
}

/* ═══ O QUE MUDOU DE VERDADE (José, 08/12/2026) ═══
   O técnico escreve "Horário" e o Pós-Vendas não sabe o quê. Aqui a versão é comparada com a anterior,
   campo a campo, e cada diferença vira uma linha: "Horário — antes: … / agora: …". */

export interface MudancaVersao { campo: string; antes: string; agora: string }

type Reg = Record<string, unknown>;
const txt = (v: unknown) => String(v ?? "").trim();
const curto = (s: string, n = 140) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const dataCurta = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? `${m[3]}/${m[2]}` : s; };

function lerJson<T>(v: unknown): T | null {
  if (typeof v === "string") { try { return JSON.parse(v) as T; } catch { return null; } }
  return (v as T) ?? null;
}

/** "07/12 08:00–14:30 (almoço 11:30–12:30)"; um trecho por linha de dia, separados por " · " */
export function textoHorario(r: Reg): string {
  const dias = lerJson<Reg[]>(r.DiasExecucao);
  if (Array.isArray(dias) && dias.length) {
    return dias.map((d) => {
      const pausa = d.semPausa === true ? " (sem almoço)" : d.pausaInicio && d.pausaFim ? ` (almoço ${txt(d.pausaInicio)}–${txt(d.pausaFim)})` : "";
      return `${dataCurta(txt(d.data))} ${txt(d.horaInicio)}–${txt(d.horaFim)}${pausa}`;
    }).join(" · ");
  }
  const partes: string[] = [];
  if (r.DataInicio) partes.push(`${dataCurta(txt(r.DataInicio))} ${txt(r.InicioHora)}–${txt(r.FinalHora)}`);
  if (r.AdicionarData2 && r.DataInicio2) partes.push(`${dataCurta(txt(r.DataInicio2))} ${txt(r.InicioHora2)}–${txt(r.FinalHora2)}`);
  if (r.AdicionarData3 && r.DataInicio3) partes.push(`${dataCurta(txt(r.DataInicio3))} ${txt(r.InicioHora3)}–${txt(r.FinaHora3)}`);
  return partes.join(" · ");
}

type Peca = { codigo?: string; descricao?: string; qtdUsada?: string; naoUsada?: boolean; devolvida?: boolean; qtdDevolvida?: string; origem?: string };
/** peça que veio do PPV: a lista é do PPV (o app puxa a lista atual ao abrir a versão), não do técnico */
const doPPV = (p: Peca) => txt(p.origem) === "ppv";
const nomePeca = (p: Peca) => txt(p.descricao) || txt(p.codigo);
const situacaoPeca = (p: Peca) =>
  p.naoUsada ? "não usada" : `usou ${txt(p.qtdUsada) || "?"}${p.devolvida ? `, devolveu ${txt(p.qtdDevolvida) || "?"}` : ""}`;

/* Peça do PPV incluída ou retirada NÃO é mudança do técnico (José, 09/12/2026, OS-0965): entre a v1 e a v2 o
   Pós-Vendas mexeu no PPV e a tela mostrava "Peça incluída/retirada" como se o Danilo tivesse mudado. Do PPV
   conta só o que o técnico marca na peça que já estava lá (usou / não usou / devolveu). Peça avulsa ("manual")
   é o técnico que põe e tira: essa continua aparecendo. */
function mudancasPecas(a: Reg, b: Reg): MudancaVersao[] {
  const lista = (r: Reg) => (lerJson<Peca[]>(r.PecasInfo) || []).filter((p) => p && (p.codigo || p.descricao));
  const chave = (p: Peca) => txt(p.codigo) || txt(p.descricao);
  const antes = new Map(lista(a).map((p) => [chave(p), p]));
  const agora = new Map(lista(b).map((p) => [chave(p), p]));
  const out: MudancaVersao[] = [];
  for (const [k, p] of agora) {
    const velha = antes.get(k);
    if (!velha) { if (!doPPV(p)) out.push({ campo: "Peça incluída", antes: "", agora: `${nomePeca(p)} (${situacaoPeca(p)})` }); }
    else if (situacaoPeca(velha) !== situacaoPeca(p)) out.push({ campo: "Peça alterada", antes: `${nomePeca(p)}: ${situacaoPeca(velha)}`, agora: situacaoPeca(p) });
  }
  for (const [k, p] of antes) if (!agora.has(k) && !doPPV(p)) out.push({ campo: "Peça retirada", antes: `${nomePeca(p)} (${situacaoPeca(p)})`, agora: "" });
  return out;
}

const CAMPOS_TEXTO: [string, string][] = [
  ["TotalHora", "Total de horas"], ["TotalKm", "Total de km"], ["Horimetro", "Horímetro"], ["Chassis", "Chassi"],
  ["TipoServico", "Tipo de serviço"], ["Motivo", "Diagnóstico"], ["ServicoRealizado", "Serviço realizado"],
  ["NomResp", "Responsável que assinou"], ["Fazenda", "Fazenda"], ["Cidade", "Cidade do serviço"], ["NumPlaca", "Veículo"],
];
const CAMPOS_FOTO: [string, string][] = [
  ["FotoHorimetro", "horímetro"], ["FotoChassis", "chassi"], ["FotoFrente", "frente"], ["FotoDireita", "direita"],
  ["FotoEsquerda", "esquerda"], ["FotoTraseira", "traseira"], ["FotoVolante", "volante"], ["FotoFalha1", "falha 1"],
  ["FotoFalha2", "falha 2"], ["FotoFalha3", "falha 3"], ["FotoFalha4", "falha 4"], ["FotoPecaNova1", "peça nova 1"],
  ["FotoPecaNova2", "peça nova 2"], ["FotoPecaInstalada1", "peça instalada 1"], ["FotoPecaInstalada2", "peça instalada 2"],
  ["AssCliente", "assinatura do cliente"], ["AssTecnico", "assinatura do técnico"],
];

/** lista do que mudou da versão `antes` para a `agora` (vazia = nada diferente nos campos do relatório) */
export function mudancasDaVersao(antes: Reg | null | undefined, agora: Reg | null | undefined): MudancaVersao[] {
  if (!antes || !agora) return [];
  const out: MudancaVersao[] = [];
  const ha = textoHorario(antes), hb = textoHorario(agora);
  if (ha !== hb) out.push({ campo: "Horário", antes: ha || "(vazio)", agora: hb || "(vazio)" });
  for (const [k, nome] of CAMPOS_TEXTO) {
    const a = txt(antes[k]), b = txt(agora[k]);
    if (a !== b) out.push({ campo: nome, antes: curto(a) || "(vazio)", agora: curto(b) || "(vazio)" });
  }
  if (!!antes.Garantia !== !!agora.Garantia) out.push({ campo: "Garantia", antes: antes.Garantia ? "sim" : "não", agora: agora.Garantia ? "sim" : "não" });
  out.push(...mudancasPecas(antes, agora));
  const fotos = CAMPOS_FOTO.filter(([k]) => txt(antes[k]) !== txt(agora[k])).map(([, n]) => n);
  const extrasA = JSON.stringify(lerJson(antes.FotosExtras) || []), extrasB = JSON.stringify(lerJson(agora.FotosExtras) || []);
  if (extrasA !== extrasB) fotos.push("fotos extras");
  if (fotos.length) out.push({ campo: "Fotos trocadas", antes: "", agora: fotos.join(", ") });
  return out;
}
