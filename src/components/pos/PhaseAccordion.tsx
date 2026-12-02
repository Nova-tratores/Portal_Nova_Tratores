"use client";
import { casaBusca } from '@/lib/texto';

import { useState, useMemo, memo, useCallback, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import RotuloFase from "@/components/fases/RotuloFase";
import { useFasesDo } from "@/hooks/useFasesQuadro";
import { diasEntre } from "@/lib/pos/utils";
import { OPCOES_PAGAMENTO, normalizarPagamento, perguntaPagamento } from "@/lib/pos/cobranca";
import type { KanbanCard } from "@/lib/pos/types";
import { STATUS_COR, STATUS_LABEL } from "@/lib/garantias/constants";
import { faseAntesDaExecucao } from "@/lib/pos/constants";
import { authHeaders, fetchAuth } from "@/lib/auth/client";
import { normName } from "@/lib/tecnico-utils";
import type { GarantiaStatus } from "@/lib/garantias/types";
import { corConcluida, rotuloMotivo } from "@/lib/pos/resservico";
import { CapaTitulo, CapaFaseValor, CapaLinha, CapaData, CapaTexto, CapaReservar, CapaRodape, CapaBotao } from "@/components/comum/CapaCard";

interface PhaseViewProps {
  orders: KanbanCard[];
  searchTerm: string;
  onCardClick: (order: KanbanCard) => void;
  onPhaseChange?: (orderId: string, newPhase: string) => void;
  /** Checkbox de reserva: agenda o serviço (move pra Orçamento Aprovado + Data Início). */
  onAgendar?: (orderId: string, dataISO: string) => void;
  // Envio ao Omie (manual): botão por card e "Enviar todas" no cabeçalho da fase.
  onEnviarOmie?: (orderId: string) => void;
  onEnviarOmieTodas?: () => void;
  enviandoOmie?: string | null; // id da OS em envio, ou "__todas__"
  /** Botão Faturar da capa: abre a OS já na janela de faturar. */
  onFaturar?: (order: KanbanCard) => void;
  /** Filtro por técnico — controlado pelo header (fila de perfis com foto). */
  tecnicoFiltro?: string;
  /** Vai à direita da faixa das abas (o seletor Cards/Relação/Dashboard da página). */
  acoesAbas?: ReactNode;
  /** Concluída/Cancelada chegam só quando pedidas (03/11/2026): "nao" = ainda não vieram (a fase aparece
   *  recolhida e abrir chama onPedirFechadas), "carregando", "ok". */
  fechadas?: "nao" | "carregando" | "ok";
  onPedirFechadas?: () => void;
}

const FASE_ENVIAR_OMIE = "Enviar Omie";
const FASES_FECHADAS = new Set(["Concluída", "Cancelada"]);

// ── Abas do quadro (guias estilo Chrome): o TIPO da ordem. Não há fase nova —
// cada aba mostra as mesmas fases, só com as ordens daquele tipo; o que muda
// é a COR do card. Garantia = OS com garantia registrada (o escudo do card);
// interna = "Ordem interna". Garantia vale mais que interna.
// "pendente" = arrastada para baixo da faixa vermelha na Lousa (José, 20/10/2026): aparece
// nesta aba E na aba do tipo dela (a cor do card continua a do tipo).
type TipoOS = "cliente" | "garantia" | "interna" | "pendente";
const TIPOS_OS: { id: TipoOS; rotulo: string; curto: string; dica: string; cor: string; icone: string }[] = [
  { id: "cliente", rotulo: "Faturamento Cliente", curto: "Cliente", dica: "Serviços cobrados do cliente", cor: "#2563EB", icone: "fa-file-invoice-dollar" },
  { id: "garantia", rotulo: "Garantias", curto: "Garantias", dica: "OS com garantia registrada (fábrica)", cor: "#DB2777", icone: "fa-shield-halved" },
  { id: "interna", rotulo: "Internas", curto: "Internas", dica: "Ordens internas da loja", cor: "#64748B", icone: "fa-tools" },
  { id: "pendente", rotulo: "Pendentes", curto: "Pendentes", dica: "Pendentes na Lousa (embaixo da faixa vermelha) — a data de execução continua na OS", cor: "#DC2626", icone: "fa-thumbtack" },
];
const COR_TIPO: Record<TipoOS, string> = { cliente: "#2563EB", garantia: "#DB2777", interna: "#64748B", pendente: "#DC2626" };
// Garantia REJEITADA ou CANCELADA não faz a OS ser de garantia: o serviço é cobrado do
// cliente (ex.: OS-0625/GAR-0032, 26/11/2026). O escudo do card continua mostrando o status.
function contaComoGarantia(st?: GarantiaStatus | null): boolean {
  return !!st && st !== "rejeitada" && st !== "cancelada";
}
function tipoDaOS(o: KanbanCard, temGarantia: boolean): TipoOS {
  if (temGarantia) return "garantia";
  if (o.servicoInterno) return "interna";
  return "cliente";
}

// Fases SEM cor própria (pedido 21/08): tudo preto no claro — o #111827 é
// remapado pra claro no modo escuro pelas regras do globals.
const PRETO_FASE = "#111827";
export const PHASE_COLORS: Record<string, string> = {
  "Orçamento": PRETO_FASE,
  "Orçamento enviado para o cliente e aguardando": PRETO_FASE,
  "Orçamento Aprovado": PRETO_FASE,
  "Aguardando ordem Técnico": PRETO_FASE,
  "Execução": PRETO_FASE,
  "Execução (Realizando Diagnóstico)": PRETO_FASE,
  "Execução aguardando peças (em transporte)": PRETO_FASE,
  "Relatório Atualizado": PRETO_FASE,
  "Aguardando outros": PRETO_FASE,
  "Executada": PRETO_FASE,
  "Preenchido Paliativo": PRETO_FASE,
  "Relatório Concluído": PRETO_FASE,
  "Relatório Concluído - Garantia": PRETO_FASE,
  "Enviar Omie": PRETO_FASE,
  "Enviado Para Omie": PRETO_FASE,
  "Cobrando Cliente": PRETO_FASE,
  "Preenchido Garantia": PRETO_FASE,
  "Executada aguardando comercial": PRETO_FASE,
  "Concluída": PRETO_FASE,
  "Cancelada": PRETO_FASE,
};

// Seção virtual do quadro: as ordens na fase "Relatório Concluído" que têm
// garantia são separadas neste grupo próprio (não é um status real do banco).
const FASE_CONCLUIDO = "Relatório Concluído";
const FASE_CONCLUIDO_GAR = "Relatório Concluído - Garantia";

export const PHASE_SHORT: Record<string, string> = {
  "Orçamento": "Orçamento",
  "Orçamento enviado para o cliente e aguardando": "Orç. Enviado",
  "Orçamento Aprovado": "Orç. Aprovado",
  "Aguardando ordem Técnico": "Aguard. Técnico",
  "Execução": "Execução",
  "Execução (Realizando Diagnóstico)": "Diagnóstico",
  "Execução aguardando peças (em transporte)": "Aguard. Peças",
  "Relatório Atualizado": "Rel. Atualizado",
  "Aguardando outros": "Aguard. Outros",
  "Executada": "Executada",
  "Preenchido Paliativo": "Paliativo",
  "Relatório Concluído": "Rel. Concluído",
  "Enviar Omie": "Enviar Omie",
  "Enviado Para Omie": "Enviado Omie",
  "Cobrando Cliente": "Cobrando Cliente",
  "Preenchido Garantia": "Preench. Garantia",
  "Executada aguardando comercial": "Aguard. Comercial",
  "Concluída": "Concluída",
  "Cancelada": "Cancelada",
};

// Ícones "acesos" da capa do card em PRETO (pedido 21/08; o #111827 vira
// claro no modo escuro pelas regras do globals)
const S_ICON_COLOR = { color: "#111827" } as const;

function formatDateBR(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

const FASE_APROVADO = "Orçamento Aprovado";
const FASES_RESERVA = new Set(["Orçamento", "Orçamento enviado para o cliente e aguardando", FASE_APROVADO]);
// Da fase Enviar Omie em diante: Enviar → Cobrar → Faturar
const FASES_OMIE = new Set(["Enviar Omie", "Enviado Para Omie", "Cobrando Cliente", "Preenchido Garantia"]);
const FASE_COBRANDO = "Cobrando Cliente";

// ── Painel de COBRANÇA do card (fase "Cobrando Cliente"): mostra pra quem vai
// (contatos do NovaZap vinculados ao CNPJ — escolhe se tiver mais de um), o
// valor OS+PV somado do Omie e a mensagem-modelo; o botão dispara o Tratorilson.
function PainelCobranca({ osId, onPhaseChange, onStatus }: { osId: string; onPhaseChange?: (orderId: string, newPhase: string) => void; onStatus?: (s: { enviada: boolean; respondeu: boolean }) => void }) {
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [dados, setDados] = useState<any>(null);
  const [erro, setErro] = useState("");
  const [contatoSel, setContatoSel] = useState<number>(0);
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);

  // Depois de enviada, a capa fica em "Aguardando cliente responder" (o status
  // sai do log da OS — sobrevive a recarregar a página) + botão pra Concluída.
  const [statusEnvio, setStatusEnvio] = useState<{ enviada: boolean; quando?: string; para?: string | null; respostas?: { texto: string; quando: string }[]; contato?: { nome: string | null; cargo: string | null; telefone: string | null } | null; contatosTotal?: number } | null>(null);
  const [confirmaConcluir, setConfirmaConcluir] = useState(false);
  const [atualizandoStatus, setAtualizandoStatus] = useState(false);
  const carregarStatus = useCallback(async () => {
    setAtualizandoStatus(true);
    try {
      const r = await fetch(`/api/pos/ordens/${osId}/cobrar?status=1`, { headers: await authHeaders(), cache: "no-store" });
      const j = await r.json();
      if (r.ok) { setStatusEnvio(j); onStatus?.({ enviada: !!j.enviada, respondeu: !!j.respostas?.length }); }
    } catch { /* capa segue sem status */ }
    setAtualizandoStatus(false);
  }, [osId, onStatus]);
  useEffect(() => { carregarStatus(); }, [carregarStatus]);
  const concluir = () => {
    if (!confirmaConcluir) {
      setConfirmaConcluir(true);
      setTimeout(() => setConfirmaConcluir(false), 4000);
      return;
    }
    onPhaseChange?.(osId, "Concluída");
  };

  const abrir = async () => {
    setAberto(true);
    if (dados || carregando) return;
    setCarregando(true); setErro("");
    try {
      const r = await fetch(`/api/pos/ordens/${osId}/cobrar`, { headers: await authHeaders(), cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setDados(j);
      setContatoSel(j.contatos?.[0]?.id || 0);
    } catch (e) { setErro(e instanceof Error ? e.message : "falha ao carregar"); }
    setCarregando(false);
  };

  const enviar = async () => {
    if (!contatoSel || enviando) return;
    setEnviando(true); setErro("");
    try {
      const r = await fetch(`/api/pos/ordens/${osId}/cobrar`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ contatoId: contatoSel, preferencia: (normalizarPagamento(prefFat) ?? prefFat).trim() }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setEnviada(true);
      const ag = new Date(Date.now() - 3 * 3600 * 1000);
      setStatusEnvio({ enviada: true, quando: `${ag.toISOString().slice(8, 10)}/${ag.toISOString().slice(5, 7)} ${ag.toISOString().slice(11, 16)}`, para: dados?.contatos?.find((c: any) => c.id === contatoSel)?.nome || null });
    } catch (e) { setErro(e instanceof Error ? e.message : "falha ao enviar"); }
    setEnviando(false);
  };

  const contato = dados?.contatos?.find((c: any) => c.id === contatoSel);
  const din = (n: number) => n?.toLocaleString("pt-BR", { minimumFractionDigits: 2 });

  // Preferência de faturamento (vem do chatwoot; preencher aqui SALVA lá).
  // Com ela preenchida, depois dos PDFs o Tratorilson pergunta
  // "Posso fechar para {preferência}?".
  const [prefFat, setPrefFat] = useState("");
  const [prefSalva, setPrefSalva] = useState(false);
  useEffect(() => {
    setPrefFat(String(contato?.preferenciaFaturamento || ""));
    setPrefSalva(false);
  }, [contatoSel, dados]); // eslint-disable-line react-hooks/exhaustive-deps
  const escolherPagamento = (op: string) => { setPrefFat(op); salvarPreferencia(op); };
  const salvarPreferencia = async (valor?: string) => {
    const v = (valor ?? prefFat).trim();
    if (!contatoSel || v === String(contato?.preferenciaFaturamento || "")) return;
    try {
      const r = await fetch(`/api/pos/ordens/${osId}/cobrar`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ acao: "preferencia", contatoId: contatoSel, preferencia: v }),
      });
      if (r.ok) {
        setPrefSalva(true);
        setDados((prev: any) => prev && ({ ...prev, contatos: prev.contatos.map((c: any) => c.id === contatoSel ? { ...c, preferenciaFaturamento: v } : c) }));
        setTimeout(() => setPrefSalva(false), 2000);
      }
    } catch { /* silencioso */ }
  };

  // Busca LIVRE de contatos no NovaZap (como no chatwoot) + vincular ao CNPJ
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [buscaTexto, setBuscaTexto] = useState("");
  const [buscaResultados, setBuscaResultados] = useState<any[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [vinculando, setVinculando] = useState<number | null>(null);
  const debounceBusca = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buscarContatos = async (texto?: string) => {
    const q = (texto ?? buscaTexto).trim();
    if (q.length < 2) return;
    setBuscando(true);
    try {
      const r = await fetch(`/api/pos/ordens/${osId}/cobrar?buscar=${encodeURIComponent(q)}`, { headers: await authHeaders(), cache: "no-store" });
      const j = await r.json();
      setBuscaResultados(Array.isArray(j.busca) ? j.busca : []);
      if (j.aviso) setErro(j.aviso);
    } catch { setErro("falha na busca de contatos"); }
    setBuscando(false);
  };
  // busca AO DIGITAR (350ms depois de parar de teclar)
  const aoDigitarBusca = (v: string) => {
    setBuscaTexto(v);
    if (debounceBusca.current) clearTimeout(debounceBusca.current);
    if (v.trim().length < 2) { setBuscaResultados(null); return; }
    debounceBusca.current = setTimeout(() => buscarContatos(v), 350);
  };
  const usarEVincular = async (c: any) => {
    if (vinculando) return;
    setVinculando(c.id); setErro("");
    try {
      const r = await fetch(`/api/pos/ordens/${osId}/cobrar`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ acao: "vincular", contatoId: c.id }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      // entra na lista, vira o destino e a mensagem ganha o nome dele
      setDados((prev: any) => prev && ({
        ...prev,
        contatos: prev.contatos.some((x: any) => x.id === c.id) ? prev.contatos : [{ id: c.id, nome: c.nome, cargo: c.cargo, telefone: c.telefone }, ...prev.contatos],
        avisoContatos: null,
      }));
      setContatoSel(c.id);
      setBuscaAberta(false); setBuscaResultados(null); setBuscaTexto("");
    } catch (e) { setErro(e instanceof Error ? e.message : "falha ao vincular"); }
    setVinculando(null);
  };

  return (
    <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8 }}>
      {!aberto ? (
        statusEnvio?.enviada ? (() => {
          // Cobrança JÁ enviada: a capa vira o acompanhamento — aguardando (âmbar)
          // ou, se o cliente já mandou mensagem, o que ele respondeu (verde, em
          // balões estilo WhatsApp) + botão pra concluir.
          const resp = statusEnvio.respostas?.length ? statusEnvio.respostas : null;
          const corTexto = resp ? "#166534" : "#92400E";
          return (
            <div style={{ border: `1.5px solid ${resp ? "#4ADE80" : "#FBBF24"}`, background: resp ? "rgba(74,222,128,0.12)" : "rgba(251,191,36,0.12)", borderRadius: 11, padding: "9px 11px", boxShadow: "0 1px 3px rgba(0,0,0,0.07)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ flex: 1, fontWeight: 800, color: corTexto, fontSize: 'var(--fs-xs)' }}>
                  <i className={resp ? "fas fa-comment-dots" : "fas fa-hourglass-half"} style={{ marginRight: 5 }} />
                  {resp ? "Cliente respondeu!" : "Aguardando cliente responder"}
                </span>
                <button onClick={carregarStatus} title="Conferir agora se o cliente respondeu"
                  style={{ border: "none", background: "transparent", color: corTexto, cursor: "pointer", fontSize: 'var(--fs-xs)', padding: 2 }}>
                  <i className={atualizandoStatus ? "fas fa-spinner fa-spin" : "fas fa-sync-alt"} />
                </button>
              </div>
              <div style={{ fontSize: 'var(--fs-xs)', color: corTexto, opacity: 0.75, marginTop: 2 }}>
                Enviada{statusEnvio.quando ? ` ${statusEnvio.quando}` : ""}{statusEnvio.para ? ` pra ${statusEnvio.para}` : ""}
              </div>
              {resp && (
                <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 7 }}>
                  {resp.map((m, i) => (
                    <div key={i} style={{ background: "var(--surface, #fefefe)", border: "1px solid rgba(22,101,52,0.25)", borderRadius: "10px 10px 10px 3px", padding: "6px 9px", boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }}>
                      <div style={{ fontSize: 'var(--fs-xs)', color: "var(--texto, #1F2937)", whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 84, overflowY: "auto" }}>{m.texto}</div>
                      <div style={{ fontSize: 'var(--fs-xs)', color: "#94A3B8", textAlign: "right", marginTop: 2 }}>{m.quando}</div>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={concluir}
                style={{ width: "100%", marginTop: 8, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, padding: "8px 10px", borderRadius: 9, border: "none", background: confirmaConcluir ? "#B45309" : "linear-gradient(135deg, #16A34A, #15803D)", color: "#fff", fontSize: 'var(--fs-xs)', fontWeight: 800, cursor: "pointer", boxShadow: "0 2px 6px rgba(21,128,61,0.35)" }}>
                <i className={confirmaConcluir ? "fas fa-exclamation-circle" : "fas fa-flag-checkered"} />
                {confirmaConcluir ? "Clica de novo pra confirmar" : "Tudo certo — mover pra Concluída"}
              </button>
              <button onClick={abrir}
                style={{ width: "100%", marginTop: 4, border: "none", background: "transparent", color: corTexto, opacity: 0.8, fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}>
                cobrar de novo
              </button>
            </div>
          );
        })() : (
        <>
          <button onClick={abrir}
            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "7px 10px", borderRadius: 7, border: "none", background: "#A16207", color: "#fff", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer" }}>
            <i className="fas fa-comment-dollar" /> Cobrar cliente (Tratorilson)
          </button>
          {/* Contato vinculado ao CNPJ — já dá pra saber QUEM é antes de cobrar */}
          {statusEnvio && (
            <div style={{ fontSize: 'var(--fs-xs)', color: "#64748B", marginTop: 4, textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {statusEnvio.contato ? (
                <>
                  <i className="fab fa-whatsapp" style={{ color: "#15803D", marginRight: 4 }} />
                  <b style={{ color: "#334155" }}>{statusEnvio.contato.nome || "Contato"}</b>
                  {statusEnvio.contato.cargo ? ` · ${statusEnvio.contato.cargo}` : ""}
                  {statusEnvio.contato.telefone ? ` · ${statusEnvio.contato.telefone}` : ""}
                  {(statusEnvio.contatosTotal || 0) > 1 ? ` (+${(statusEnvio.contatosTotal || 0) - 1})` : ""}
                </>
              ) : (
                "Nenhum contato do NovaZap vinculado."
              )}
            </div>
          )}
        </>
        )
      ) : (
        <div style={{ border: "1px solid var(--border, #E2E8F0)", background: "var(--surface, #fff)", borderRadius: 10, padding: "9px 11px", fontSize: 'var(--fs-xs)' }}>
          {carregando && <div style={{ color: "#64748B", fontWeight: 600 }}><i className="fas fa-spinner fa-spin" /> Buscando contatos e valores no Omie…</div>}
          {erro && <div style={{ color: "#B91C1C", fontWeight: 600, marginBottom: 6 }}>{erro}</div>}
          {dados && (
            <>
              {/* Serviço JÁ COBRADO: avisa aqui dentro também (não só na capa),
                  pra quem está escolhendo/vinculando contato saber que já foi */}
              {statusEnvio?.enviada && !enviada && (
                <div style={{ border: `1px solid ${statusEnvio.respostas?.length ? "#4ADE80" : "#FBBF24"}`, background: statusEnvio.respostas?.length ? "rgba(74,222,128,0.12)" : "rgba(251,191,36,0.12)", borderRadius: 8, padding: "6px 9px", marginBottom: 7 }}>
                  <div style={{ fontWeight: 800, fontSize: 'var(--fs-xs)', color: statusEnvio.respostas?.length ? "#166534" : "#92400E" }}>
                    <i className={statusEnvio.respostas?.length ? "fas fa-comment-dots" : "fas fa-exclamation-triangle"} style={{ marginRight: 5 }} />
                    Este serviço JÁ FOI COBRADO{statusEnvio.quando ? ` ${statusEnvio.quando}` : ""}{statusEnvio.para ? ` pra ${statusEnvio.para}` : ""}
                  </div>
                  {statusEnvio.respostas?.length ? (
                    <div style={{ fontSize: 'var(--fs-xs)', color: "#166534", marginTop: 2, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                      Ele respondeu: “{statusEnvio.respostas[statusEnvio.respostas.length - 1].texto.slice(0, 160)}”
                    </div>
                  ) : (
                    <div style={{ fontSize: 'var(--fs-xs)', color: "#A16207", marginTop: 2 }}>
                      Ainda sem resposta — enviar de novo manda OUTRA mensagem pro contato escolhido.
                    </div>
                  )}
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600, color: "#475569" }}>
                <span>OS R$ {din(dados.valores?.os)} + PV R$ {din(dados.valores?.pv)}</span>
                <b style={{ color: "#15803D" }}>= R$ {din(dados.valores?.total)}</b>
              </div>
              {dados.avisoContatos && <div style={{ color: "#B45309", marginTop: 5 }}>{dados.avisoContatos}</div>}
              {dados.pedidos?.length > 0 && (
                <div style={{ color: "#64748B", marginTop: 3, fontSize: 'var(--fs-xs)' }}>
                  {dados.pedidos.map((p: any) => `PV ${String(p.numero || "").replace(/^0+/, "")} (${/castro/i.test(p.empresa) ? "Castro" : "Nova"})`).join(" · ")}
                </div>
              )}
              {(dados.avisoPedidos || []).map((t: string, i: number) => (
                <div key={i} style={{ color: "#B91C1C", marginTop: 4, fontWeight: 600 }}>{t}</div>
              ))}
              {dados.contatos?.length > 0 && (
                <div style={{ marginTop: 7 }}>
                  <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#94A3B8" }}>Vai pra quem (NovaZap):</div>
                  {dados.contatos.length > 1 ? (
                    <select value={contatoSel} onChange={(e) => setContatoSel(Number(e.target.value))}
                      style={{ width: "100%", marginTop: 3, fontSize: 'var(--fs-xs)', padding: "4px 6px", border: "1px solid var(--border, #E2E8F0)", borderRadius: 6 }}>
                      {dados.contatos.map((c: any) => (
                        <option key={c.id} value={c.id}>{c.nome || "Contato"}{c.cargo ? ` · ${c.cargo}` : ""}{c.telefone ? ` · ${c.telefone}` : ""}</option>
                      ))}
                    </select>
                  ) : (
                    <div style={{ fontWeight: 700, color: "#334155", marginTop: 2 }}>
                      {contato?.nome || "Contato"}{contato?.cargo ? ` · ${contato.cargo}` : ""}{contato?.telefone ? ` · ${contato.telefone}` : ""}
                    </div>
                  )}
                </div>
              )}
              <button onClick={() => setBuscaAberta(true)}
                style={{ marginTop: 6, border: "none", background: "transparent", color: "var(--pos-c-azul, #0369A1)", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer", padding: 0, textDecoration: "underline" }}>
                <i className="fas fa-search" style={{ marginRight: 4 }} />Buscar outro contato no NovaZap
              </button>
              {/* Preferência de faturamento: vem do chatwoot; preencher SALVA lá.
                  Preenchida, o Tratorilson pergunta "Posso fechar para X?" após os PDFs. */}
              {contatoSel > 0 && (
                <div style={{ marginTop: 7 }}>
                  <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: "#94A3B8" }}>
                    Forma de pagamento {prefSalva && <span style={{ color: "#15803D" }}>✔ salva no NovaZap</span>}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                    {OPCOES_PAGAMENTO.map((op) => {
                      const ativa = (normalizarPagamento(prefFat) ?? prefFat.trim()) === op;
                      return (
                        <button key={op} type="button" onClick={() => escolherPagamento(ativa ? "" : op)}
                          title={ativa ? "Clique pra não perguntar" : `Pergunta "${perguntaPagamento(op)}"`}
                          style={{ border: `1.5px solid ${ativa ? "#15803D" : "var(--border, #CBD5E1)"}`, background: ativa ? "#15803D" : "var(--surface, #fefefe)", color: ativa ? "#fefefe" : "#334155", borderRadius: 999, padding: "4px 10px", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer" }}>
                          {op}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: 'var(--fs-xs)', color: "#64748B", marginTop: 3 }}>
                    {dados.assinatura && !dados.assinatura.assinada && (
                      <>Depois dos PDFs ele manda o <b>link de assinatura</b> ({dados.assinatura.revisaoHoras ? `cheque de revisão ${dados.assinatura.revisaoHoras}h — explica que vai pra fábrica` : "OS — só pede a assinatura"}).{" "}</>
                    )}
                    {dados.assinatura?.assinada && <>Cliente <b>já assinou</b> — o link não vai de novo.{" "}</>}
                    {prefFat.trim() ? <>Por último pergunta: “{perguntaPagamento(prefFat)}”</> : <>Sem forma escolhida = não pergunta.</>}
                  </div>
                </div>
              )}
              {dados.mensagem && (
                <div style={{ marginTop: 7, background: "var(--surface-2, #F8FAFC)", border: "1px solid var(--border, #E2E8F0)", borderRadius: 8, padding: "7px 9px", whiteSpace: "pre-wrap", color: "#475569", maxHeight: 110, overflowY: "auto" }}>
                  {dados.mensagem}
                </div>
              )}
              {enviada ? (
                <>
                  <div style={{ marginTop: 7, color: "#15803D", fontWeight: 800, textAlign: "center" }}><i className="fas fa-check-circle" /> Cobrança enviada (mensagem + PDFs)!</div>
                  <button onClick={concluir}
                    style={{ width: "100%", marginTop: 6, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "7px 10px", borderRadius: 7, border: "none", background: confirmaConcluir ? "#B45309" : "#15803D", color: "#fff", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer" }}>
                    <i className={confirmaConcluir ? "fas fa-exclamation-circle" : "fas fa-check-circle"} />
                    {confirmaConcluir ? "Clica de novo pra confirmar" : "Cliente respondeu — mover pra Concluída"}
                  </button>
                </>
              ) : (
                <button onClick={enviar} disabled={enviando || !contatoSel}
                  style={{ width: "100%", marginTop: 7, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "7px 10px", borderRadius: 7, border: "none", background: enviando ? "#94A3B8" : "#15803D", color: "#fff", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: enviando ? "wait" : "pointer", opacity: contatoSel ? 1 : 0.5 }}>
                  <i className={enviando ? "fas fa-spinner fa-spin" : "fas fa-paper-plane"} />
                  {enviando ? "Enviando mensagem e PDFs…" : statusEnvio?.enviada ? "Enviar cobrança DE NOVO" : "Enviar cobrança agora"}
                </button>
              )}
            </>
          )}
          <button onClick={() => setAberto(false)} style={{ marginTop: 6, width: "100%", border: "none", background: "transparent", color: "#94A3B8", fontSize: 'var(--fs-xs)', cursor: "pointer" }}>fechar</button>
        </div>
      )}

      {/* MODAL central: buscar contato no NovaZap e vincular ao CNPJ.
          PORTAL no body: dentro do card (que tem transform no hover) o
          position:fixed quebrava e a tela piscava. */}
      {buscaAberta && typeof document !== "undefined" && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 100003, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={() => { setBuscaAberta(false); setBuscaResultados(null); }}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: "var(--surface, #fff)", border: "1px solid var(--border, #E2E8F0)", borderRadius: 16, width: 480, maxWidth: "94vw", maxHeight: "80vh", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.45)" }}>
            <div style={{ padding: "13px 18px", borderBottom: "1px solid var(--border, #E2E8F0)", display: "flex", alignItems: "center", gap: 10 }}>
              <i className="fas fa-search" style={{ color: "#0369A1" }} />
              <b style={{ fontSize: 'var(--fs-sm)', color: "var(--texto, #0f172a)", flex: 1 }}>Buscar contato no NovaZap</b>
              <button onClick={() => { setBuscaAberta(false); setBuscaResultados(null); }}
                style={{ border: "none", background: "transparent", color: "#94A3B8", cursor: "pointer", fontSize: 'var(--fs-lg)' }}>×</button>
            </div>
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }}>
              <div style={{ display: "flex", gap: 8 }}>
                <input value={buscaTexto} onChange={(e) => aoDigitarBusca(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") buscarContatos(); }}
                  placeholder="Nome, telefone ou CLIENTE (traz os contatos vinculados)…" autoFocus
                  style={{ flex: 1, minWidth: 0, fontSize: 'var(--fs-sm)', padding: "9px 12px", border: "1px solid var(--border, #CBD5E1)", borderRadius: 9 }} />
                {buscando && <i className="fas fa-spinner fa-spin" style={{ alignSelf: "center", color: "#0369A1" }} />}
              </div>
              <div style={{ fontSize: 'var(--fs-xs)', color: "#94A3B8" }}>
                Vai aparecendo conforme você digita. Pesquisar pelo NOME DO CLIENTE também traz os contatos já vinculados a ele. Escolher um contato SALVA o vínculo com o CNPJ — na próxima cobrança ele aparece direto.
              </div>
              {buscaResultados && (
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {buscaResultados.length === 0 && <div style={{ color: "#94A3B8", fontSize: 'var(--fs-sm)', textAlign: "center", padding: 10 }}>Nenhum contato encontrado.</div>}
                  {buscaResultados.map((c: any) => (
                    <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid var(--border, #E2E8F0)", borderRadius: 10, padding: "9px 12px" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "var(--texto, #1e293b)", fontSize: 'var(--fs-sm)', overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {c.nome || "Sem nome"}
                        </div>
                        <div style={{ fontSize: 'var(--fs-xs)', color: "#64748B" }}>
                          {[c.telefone, c.cargo].filter(Boolean).join(" · ") || "sem telefone"}
                        </div>
                        {c.clienteAtual && <div style={{ fontSize: 'var(--fs-xs)', color: "#94A3B8" }}>vinculado a: {c.clienteAtual}</div>}
                      </div>
                      <button onClick={() => usarEVincular(c)} disabled={vinculando === c.id}
                        title="Usa este contato na cobrança e salva o vínculo com o CNPJ"
                        style={{ border: "none", background: "#15803D", color: "#fff", borderRadius: 8, padding: "7px 13px", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                        {vinculando === c.id ? <i className="fas fa-spinner fa-spin" /> : "Usar e vincular"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// onClick recebe a OS (função estável para todos os cards): com uma flecha nova por card o memo não segurava e
// qualquer mudança na página redesenhava o quadro inteiro (03/11/2026)
const MiniCard = memo(function MiniCard({ order: o, color, onClick, onPhaseChange, onAgendar, garantiaStatus, onDescEnter, onDescLeave, onEnviarOmie, enviandoOmie, onFaturar }: { order: KanbanCard; color: string; onClick: (o: KanbanCard) => void; onPhaseChange?: (orderId: string, newPhase: string) => void; onAgendar?: (orderId: string, dataISO: string) => void; garantiaStatus?: GarantiaStatus; onDescEnter?: (rect: DOMRect, texto: string) => void; onDescLeave?: () => void; onEnviarOmie?: (orderId: string) => void; enviandoOmie?: string | null; onFaturar?: (order: KanbanCard) => void }) {
  const fq = useFasesDo("pos");
  const diasFase = diasEntre(o.dataFase);
  const temReqInfo = o.reqInfo && o.reqInfo.length > 0;
  const numero = String(o.id || "").replace(/^#?OS-?/i, "");
  // No card só o que vem depois de "Solicitação do cliente:" (o blob todo
  // de Modelo/Chassis/Horímetro continua no tooltip do hover)
  const solicitacao = (() => {
    const m = String(o.servSolicitado || "").match(/Solicita[çc][ãa]o do cliente:\s*([^\n]*)/i);
    const so = (m?.[1] || "").trim();
    return so || String(o.servSolicitado || "").trim();
  })();

  const cobrando = o.status === FASE_COBRANDO;
  const garantia = contaComoGarantia(garantiaStatus); // cor/aba do card (rejeitada = OS normal)
  const noOmie = !!o.ordemOmie;
  const tooltip = (titulo: string, cor: string, corpo: ReactNode) => (
    <div className="mc-tooltip">
      <div className="mc-tooltip-arrow" />
      <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: cor, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>{titulo}</div>
      {corpo}
    </div>
  );

  return (
    <div className={`mini-card${corConcluida(o) ? ` mc-${corConcluida(o)}` : ""}`} style={{ ["--cor-tipo" as string]: COR_TIPO[tipoDaOS(o, garantia)], position: "relative", overflow: "visible", borderTop: `3px solid ${COR_TIPO[tipoDaOS(o, garantia)]}`, display: "flex", flexDirection: "column", gap: 8, borderRadius: 12, padding: "10px 12px" }} onClick={() => onClick(o)}
      onMouseEnter={(e) => onDescEnter?.(e.currentTarget.getBoundingClientRect(), o.servSolicitado || "")}
      onMouseLeave={() => onDescLeave?.()}>
      <CapaTitulo numero={numero} cliente={o.cliente} />
      {/* resserviço: o técnico teve de voltar para refazer (José, 22/10/2026) */}
      {o.resservico && (
        <div className="mc-resserv" title={`${rotuloMotivo(o.resservico.motivo)}: ${o.resservico.erro}`}>
          <i className="fas fa-rotate-left" />
          <span><b>Resserviço</b> · {o.resservico.os}<small>{o.resservico.erro}</small></span>
        </div>
      )}
      {(o.servicoInterno || o.projetoCronograma) && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {o.servicoInterno && (
            <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 800, letterSpacing: 0.5, color: "#7C3AED", background: "#F3E8FF", border: "1px solid #DDD6FE", borderRadius: 3, padding: "1px 6px", textTransform: "uppercase" }}>
              <i className="fas fa-tools" style={{ marginRight: 3 }} />Interna
            </span>
          )}
          {o.projetoCronograma && (
            <Link href={`/cronograma/${o.projetoCronograma.id}`} onClick={(e) => e.stopPropagation()}
              title={`Projeto ${o.projetoCronograma.nome}`}
              style={{ fontSize: 'var(--fs-xs)', fontWeight: 800, letterSpacing: 0.5, color: "#0D9488", background: "#CCFBF1", border: "1px solid #99F6E4", borderRadius: 3, padding: "1px 6px", textTransform: "uppercase", textDecoration: "none" }}>
              <i className="fas fa-diagram-project" style={{ marginRight: 3 }} />Cronograma
            </Link>
          )}
        </div>
      )}
      <CapaFaseValor fase={o.status} rotulo={fq.nome(o.status, PHASE_SHORT[o.status])} fases={fq.chaves} rotuloDe={(p) => fq.nome(p, PHASE_SHORT[p])}
        onChange={onPhaseChange ? (f) => onPhaseChange(o.id, f) : undefined} valor={`R$ ${o.valor}`} />
      {/* as bolinhas do caminho (Orçamento → Omie) saíram — José, 21/10/2026: "pode remover" */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <CapaLinha icone="fas fa-user-cog" rotulo="Técnico">{o.tecnico || "?"}</CapaLinha>
        {o.previsaoExecucao && <CapaLinha icone="fas fa-wrench" rotulo="Execução"><CapaData>{formatDateBR(o.previsaoExecucao)}</CapaData></CapaLinha>}
        {o.previsaoFaturamento && <CapaLinha icone="fas fa-file-invoice-dollar" rotulo="Faturamento"><CapaData>{formatDateBR(o.previsaoFaturamento)}</CapaData></CapaLinha>}
        {solicitacao && <CapaTexto>{solicitacao}</CapaTexto>}
      </div>
      {/* Reserva/agendamento: marcar → pergunta o dia → Orçamento Aprovado + Data Início */}
      {onAgendar && FASES_RESERVA.has(o.status) && (
        <CapaReservar reservado={o.status === FASE_APROVADO} onReservar={(d) => onAgendar(o.id, d)}
          onDesmarcar={() => onPhaseChange?.(o.id, "Orçamento enviado para o cliente e aguardando")} />
      )}
      {/* Cobrança via Tratorilson — só nos cards da fase "Cobrando Cliente" */}
      {cobrando && <PainelCobranca osId={o.id} onPhaseChange={onPhaseChange} />}
      {/* Ordem (José, 13/10/2026): 1º só ENVIAR ao Omie → COBRAR → FATURAR (faturar pode pular o cobrar) */}
      {FASES_OMIE.has(o.status) && (
        !noOmie ? (
          // Enviar ao Omie no card: DISCRETO (só contorno) — o grande em degradê saiu (José, 13/10/2026)
          onEnviarOmie ? (
            <button type="button" onClick={(e) => { e.stopPropagation(); onEnviarOmie(o.id); }} disabled={!!enviandoOmie}
              title={`Enviar a ${o.id} ao Omie${o.temPPV ? " (com o PPV vinculado)" : ""}`}
              style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 7,
                border: "1px solid color-mix(in srgb, #0BB7CD 55%, var(--border, #e2e8f0))", background: "transparent", color: "#0891A8",
                fontSize: 'var(--fs-xs)', fontWeight: 700, fontFamily: "inherit", cursor: enviandoOmie ? "default" : "pointer",
                opacity: enviandoOmie && enviandoOmie !== o.id ? 0.5 : 1 }}>
              <i className={enviandoOmie === o.id ? "fas fa-spinner fa-spin" : "fas fa-paper-plane"} style={{ fontSize: 'var(--fs-xs)' }} />
              {enviandoOmie === o.id ? "Enviando…" : "Enviar ao Omie"}
            </button>
          ) : null
        ) : (
          <div style={{ display: "flex", gap: 6 }}>
            {!cobrando && !o.servicoInterno && !garantia && onPhaseChange && (
              <CapaBotao tipo="cobrar" onClick={() => onPhaseChange(o.id, FASE_COBRANDO)} title="Vai para Cobrando Cliente (manda a cobrança pelo WhatsApp)">
                <i className="fab fa-whatsapp" /> Cobrar
              </CapaBotao>
            )}
            {onFaturar && (
              <CapaBotao tipo="faturar" onClick={() => onFaturar(o)} title={cobrando ? "Faturar no Omie" : "Faturar direto (pode pular a cobrança)"}>
                <i className="fas fa-file-invoice-dollar" /> Faturar
              </CapaBotao>
            )}
          </div>
        )
      )}
      {o.diasAtraso > 0 && !faseAntesDaExecucao(o.status) && (
        <div className="mini-card-atraso" style={{ margin: 0 }}>
          <i className="fas fa-exclamation-circle" /> {o.diasAtraso}d atrasado — cobrar {o.tecnico}
        </div>
      )}
      <CapaRodape esquerda={`${diasFase}d ${cobrando ? "cobrando" : "na fase"}`} icones={[
        { icone: "fas fa-box", rotulo: "PPV", on: o.temPPV, titulo: o.ppvId ? `PPV ${o.ppvId}` : "PPV vinculado" },
        { icone: "fas fa-shopping-cart", rotulo: "Req.", on: o.temReq, titulo: "Requisição vinculada",
          extra: temReqInfo ? tooltip(`Requisições (${o.reqInfo!.length})`, "#fbbf24", o.reqInfo!.map((r) => (
            <div key={r.id} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <span style={{ fontWeight: 700, color: "#fbbf24" }}>#{r.id}</span>
              <span style={{ fontWeight: 700, color: "#34d399" }}>R$ {r.valor.toFixed(2).replace(".", ",")}</span>
            </div>
          ))) : undefined },
        { icone: "fas fa-file-alt", rotulo: "Relat.", on: o.temRel, titulo: "Relatório técnico",
          extra: o.temRel ? tooltip("Relatório Técnico", "#60a5fa", <div style={{ color: "#e2e8f0", fontSize: 'var(--fs-xs)' }}>{o.relTecnico ? <>Preenchido por <span style={{ fontWeight: 700, color: "#60a5fa" }}>{o.relTecnico}</span></> : "Relatório anexado"}</div>) : undefined },
        { icone: "fas fa-shield-halved", rotulo: "Garantia", on: !!garantiaStatus, titulo: garantiaStatus ? `Garantia: ${STATUS_LABEL[garantiaStatus]}` : "Garantia",
          extra: garantiaStatus ? tooltip("Garantia", "#38bdf8", <div style={{ color: "#e2e8f0", fontSize: 'var(--fs-xs)' }}>{STATUS_LABEL[garantiaStatus]}</div>) : undefined },
      ]} />
    </div>
  );
});

// Fases abertas por padrão; só "Concluída" e "Cancelada" começam fechadas.
const COLLAPSED_DEFAULT = new Set(["Concluída", "Cancelada"]);
// Fases que aparecem no quadro mas SEM mostrar a contagem no cabeçalho.
const SEM_CONTAGEM = new Set(["Concluída", "Cancelada"]);

export default function PhaseView({ orders, searchTerm, onCardClick, onPhaseChange, onAgendar, onEnviarOmie, onEnviarOmieTodas, enviandoOmie, onFaturar, tecnicoFiltro = "", acoesAbas, fechadas = "ok", onPedirFechadas }: PhaseViewProps) {
  const [activePhase, setActivePhase] = useState<string>("");
  // fases do quadro vêm do controlador de fases (09/11/2026); sem nada salvo = PHASES
  const fq = useFasesDo("pos");
  const fasesPOS = fq.chaves;
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set(COLLAPSED_DEFAULT));
  const [garantiaMap, setGarantiaMap] = useState<Record<string, GarantiaStatus>>({});
  // Tooltip com a Descrição do Serviço completa ao passar o mouse no card. Vive no próprio <DescTooltip>
  // (03/11/2026): guardado aqui, cada card que o mouse cruzava redesenhava o quadro inteiro.
  const mostrarTip = useRef<((t: DescTip | null) => void) | null>(null);
  const registrarTip = useCallback((f: ((t: DescTip | null) => void) | null) => { mostrarTip.current = f; }, []);

  // Aba do tipo (Faturamento Cliente / Garantias / Internas) — lembrada no navegador
  const [abaTipo, setAbaTipo] = useState<TipoOS>(() => {
    if (typeof window === "undefined") return "cliente";
    try { const v = localStorage.getItem("pos-aba-tipo"); return v === "garantia" || v === "interna" || v === "pendente" ? v : "cliente"; } catch { return "cliente"; }
  });
  const escolherAba = useCallback((t: TipoOS) => {
    setAbaTipo(t);
    try { localStorage.setItem("pos-aba-tipo", t); } catch { /* sem storage */ }
  }, []);

  // Carrega quais OS têm garantia (para o ícone de escudo no card)
  useEffect(() => {
    fetchAuth("/api/garantias")
      .then((r) => r.json())
      .then((d) => {
        const m: Record<string, GarantiaStatus> = {};
        for (const g of d.garantias || []) {
          // várias garantias na mesma OS: vale a que ainda conta (uma rejeitada não esconde uma ativa)
          if (g.id_ordem && (!m[g.id_ordem] || (!contaComoGarantia(m[g.id_ordem]) && contaComoGarantia(g.status)))) m[g.id_ordem] = g.status;
        }
        setGarantiaMap(m);
      })
      .catch(() => {});
  }, []);

  // Mostra o tooltip da descrição ao lado do card (posição fixa, fora do fluxo)
  const onDescEnter = useCallback((rect: DOMRect, texto: string) => {
    if (!texto || !texto.trim()) { mostrarTip.current?.(null); return; }
    const TW = 320;
    const left = rect.right + 12 + TW <= window.innerWidth ? rect.right + 12 : Math.max(12, rect.left - TW - 12);
    const top = Math.max(12, Math.min(rect.top, window.innerHeight - 260));
    mostrarTip.current?.({ texto, top, left });
  }, []);
  const onDescLeave = useCallback(() => mostrarTip.current?.(null), []);

  const toggleCollapse = useCallback((phase: string) => {
    if (FASES_FECHADAS.has(phase) && fechadas === "nao") onPedirFechadas?.();
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(phase)) next.delete(phase);
      else next.add(phase);
      return next;
    });
  }, [fechadas, onPedirFechadas]);

  // ── Fases OCULTAS por usuário (olhinho no cabeçalho; escolha no navegador).
  // Fase oculta some do quadro, MAS volta a aparecer quando a busca encontra
  // uma ordem dentro dela (com o olhinho cortado, pra lembrar que está oculta).
  const [ocultas, setOcultas] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try { return new Set<string>(JSON.parse(localStorage.getItem("pos-fases-ocultas") || "[]")); }
    catch { return new Set(); }
  });
  // "Cobrando Cliente" no TOPO do quadro (antes de Orçamento) — opção por
  // usuário, com o pino no cabeçalho da fase. Começa LIGADA (fase importante).
  const [cobrandoTopo, setCobrandoTopo] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try { return localStorage.getItem("pos-cobranca-topo") !== "0"; } catch { return true; }
  });
  const toggleCobrandoTopo = useCallback(() => {
    setCobrandoTopo((prev) => {
      const next = !prev;
      try { localStorage.setItem("pos-cobranca-topo", next ? "1" : "0"); } catch { /* sem storage */ }
      return next;
    });
  }, []);

  const toggleOculta = useCallback((phase: string) => {
    setOcultas((prev) => {
      const next = new Set(prev);
      if (next.has(phase)) next.delete(phase);
      else next.add(phase);
      try { localStorage.setItem("pos-fases-ocultas", JSON.stringify([...next])); } catch { /* sem storage */ }
      return next;
    });
  }, []);

  // Busca sem maiúscula/acento: 'os-0777' acha 'OS-0777', 'jose' acha 'José'.
  const buscados = useMemo(() => {
    return orders.filter(
      (o) =>
        // ordemOmie = nº que a OS virou no Omie
        casaBusca(searchTerm, o.cliente, o.id, o.ordemOmie, o.servSolicitado) &&
        (!activePhase || o.status === activePhase) &&
        (!tecnicoFiltro || normName(o.tecnico || "") === normName(tecnicoFiltro))
    );
  }, [orders, searchTerm, activePhase, tecnicoFiltro]);
  // Contagem por aba: só ordens em aberto (concluída/cancelada não pesam no número)
  const contaPorTipo = useMemo(() => {
    const c: Record<TipoOS, number> = { cliente: 0, garantia: 0, interna: 0, pendente: 0 };
    for (const o of buscados) if (!SEM_CONTAGEM.has(o.status)) { c[tipoDaOS(o, contaComoGarantia(garantiaMap[o.id]))]++; if (o.lousaPendente) c.pendente++; }
    return c;
  }, [buscados, garantiaMap]);
  const filtered = useMemo(
    () => buscados.filter((o) => (abaTipo === "pendente" ? !!o.lousaPendente : tipoDaOS(o, contaComoGarantia(garantiaMap[o.id])) === abaTipo)),
    [buscados, garantiaMap, abaTipo]
  );


  // Group by phase for "Todas" view
  const grouped = useMemo(() => {
    if (activePhase) return null;
    const map: Record<string, KanbanCard[]> = {};
    const phasesSet = new Set(fasesPOS);
    for (const phase of fasesPOS) {
      const items = filtered.filter((o) => o.status === phase);
      if (phase === FASE_CONCLUIDO) {
        // separa as concluídas: sem garantia ficam na fase; com garantia vão pro grupo próprio
        const semGar = items.filter((o) => !contaComoGarantia(garantiaMap[o.id]));
        const comGar = items.filter((o) => contaComoGarantia(garantiaMap[o.id]));
        if (semGar.length > 0) map[FASE_CONCLUIDO] = semGar;
        if (comGar.length > 0) map[FASE_CONCLUIDO_GAR] = comGar;
      } else if (items.length > 0) {
        // Fase vazia NÃO aparece (pedido 21/08 — antes Enviar/Enviado Omie e
        // Preenchido Garantia ficavam sempre visíveis, mesmo com 0).
        map[phase] = items;
      } else if (FASES_FECHADAS.has(phase) && fechadas !== "ok") {
        // Concluída/Cancelada ainda não vieram: a fase aparece (recolhida) e abrir traz as OS
        map[phase] = [];
      }
    }
    // Ordens com status desconhecido — não deixa sumir
    const orphans = filtered.filter((o) => !phasesSet.has(o.status));
    if (orphans.length > 0) map["Outros"] = orphans;
    return map;
  }, [filtered, activePhase, garantiaMap, fechadas, fasesPOS]);

  // Stable click handlers per card (avoid inline arrow in .map)
  const handleCardClick = useCallback((o: KanbanCard) => onCardClick(o), [onCardClick]);

  return (
    <>
      {/* Filtro por técnico agora vive no HEADER (fila de perfis com foto) */}

      {/* Abas do tipo da ordem — um botão-cartão por tipo, cor = cor dos cards.
          No celular os três ficam lado a lado (sem rolagem lateral). */}
      <div className="pos-abas-faixa">
      <div role="tablist" aria-label="Tipo da ordem" className="pos-abas-tipo">
        {TIPOS_OS.map((t) => {
          const ativo = abaTipo === t.id;
          const n = contaPorTipo[t.id];
          return (
            <button key={t.id} type="button" role="tab" aria-selected={ativo} onClick={() => escolherAba(t.id)} title={t.dica}
              className={`pos-aba-tipo${ativo ? " ativa" : ""}`} style={{ ["--cor-aba" as string]: t.cor }}>
              <i className={`fas ${t.icone} pos-aba-icone`} />
              <span className="pos-aba-rotulo"><span className="pos-aba-longo">{t.rotulo}</span><span className="pos-aba-curto">{t.curto}</span></span>
              <span className="pos-aba-conta" title={n > 0 ? `${n} em aberto` : "nada em aberto"}>{n}</span>
            </button>
          );
        })}
      </div>
      {acoesAbas && <div className="pos-abas-acoes">{acoesAbas}</div>}
      </div>
      <style>{`
        /* fase fora da tela: o navegador pula o cálculo e a pintura dos cards dela (03/11/2026). A folga de padding
           (com margem negativa igual) deixa a sombra do hover dos cards da borda sem cortar. */
        .phase-group.pg-cv, body.pos-vn .phase-group.pg-cv { content-visibility: auto; contain-intrinsic-size: auto 640px; padding: 0 12px 24px; margin: 0 -12px 2px; }
        /* Abas em linha com sublinhado (José, 13/10/2026: as de cartão estavam feias) */
        /* Concluída: verde = concluída normal, vermelha = teve resserviço (José, 22/10/2026) */
        .mini-card.mc-ok { border-color: #86efac !important; background: color-mix(in srgb, #16a34a 5%, var(--surface, #fefefe)) !important; }
        .mini-card.mc-resservico { border-color: #fca5a5 !important; background: color-mix(in srgb, #dc2626 6%, var(--surface, #fefefe)) !important; box-shadow: 0 0 0 1px #fca5a5 inset !important; }
        body.pos-vn .mini-card.mc-ok { --cor-tipo: #16a34a; }
        body.pos-vn .mini-card.mc-resservico { --cor-tipo: #dc2626; }
        .mc-resserv { display: flex; align-items: flex-start; gap: 9px; padding: 7px 10px; border-radius: 10px; background: #fee2e2; color: #991b1b; font-size: var(--fs-xs); line-height: 1.35; }
        .mc-resserv > i { margin-top: 2px; }
        .mc-resserv span { display: grid; min-width: 0; }
        .mc-resserv small { font-size: var(--fs-xs); color: #b91c1c; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .pos-abas-faixa { display: flex; align-items: flex-end; gap: 12px; padding: 12px 16px 0; flex-wrap: wrap; border-bottom: 1px solid var(--border); margin: 0 16px; padding-left: 0; padding-right: 0; }
        .pos-abas-tipo { display: flex; align-items: flex-end; gap: 4px; min-width: 0; }
        .pos-abas-acoes { margin-left: auto; padding-bottom: 8px; }
        /* cada aba mostra a SUA cor mesmo sem estar escolhida (José, 21/10/2026: "indicando a cor de cada aba"):
           ícone e contador na cor, sublinhado fino na cor; a escolhida ganha fundo clarinho e sublinhado cheio */
        .pos-aba-tipo { position: relative; display: inline-flex; align-items: center; gap: 9px; height: 44px; padding: 0 16px; border: none; background: transparent;
          color: var(--portal-text-secondary, #475569); cursor: pointer; white-space: nowrap; flex-shrink: 0; font-family: inherit; border-radius: 11px 11px 0 0;
          transition: color .15s, background .15s; }
        .pos-aba-tipo::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: -1px; height: 2px; border-radius: 3px 3px 0 0;
          background: color-mix(in srgb, var(--cor-aba) 35%, transparent); transition: background .15s, height .15s; }
        .pos-aba-tipo:hover { color: var(--portal-text, #0f172a); background: color-mix(in srgb, var(--cor-aba) 6%, transparent); }
        .pos-aba-tipo:hover::after { background: color-mix(in srgb, var(--cor-aba) 65%, transparent); }
        .pos-aba-tipo:focus-visible { outline: 2px solid var(--cor-aba); outline-offset: -2px; }
        .pos-aba-icone { width: 26px; height: 26px; border-radius: 8px; display: inline-grid; place-items: center; font-size: var(--fs-xs); color: var(--cor-aba);
          background: color-mix(in srgb, var(--cor-aba) 11%, transparent); }
        .pos-aba-rotulo { font-size: var(--fs-sm); font-weight: 500; }
        .pos-aba-curto { display: none; }
        .pos-aba-conta { min-width: 24px; height: 21px; padding: 0 8px; border-radius: 11px; display: inline-flex; align-items: center; justify-content: center;
          font-size: var(--fs-xs); font-weight: 500; background: color-mix(in srgb, var(--cor-aba) 12%, transparent); color: color-mix(in srgb, var(--cor-aba) 80%, #0f172a); font-variant-numeric: tabular-nums; }
        .pos-aba-tipo.ativa { color: color-mix(in srgb, var(--cor-aba) 85%, #0f172a); background: color-mix(in srgb, var(--cor-aba) 9%, transparent); }
        .pos-aba-tipo.ativa::after { height: 3px; background: var(--cor-aba); }
        .pos-aba-tipo.ativa .pos-aba-icone { background: var(--cor-aba); color: #fefefe; }
        .pos-aba-tipo.ativa .pos-aba-conta { background: var(--cor-aba); color: #fefefe; }
        @media (max-width: 640px) {
          .pos-abas-faixa { margin: 0 12px; }
          .pos-abas-acoes { width: 100%; margin-left: 0; order: -1; padding: 8px 0 0; }
          .pos-abas-tipo { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; width: 100%; }
          .pos-aba-tipo { justify-content: center; padding: 0 4px; gap: 6px; }
          .pos-aba-longo { display: none; }
          .pos-aba-curto { display: inline; }
          .pos-aba-rotulo { font-size: var(--fs-sm); }
          .pos-aba-icone { display: none; }
        }
      `}</style>

      {/* Cards */}
      <main className="cards-wrapper">
        {activePhase ? (
          /* Single phase grid */
          <div className="cards-grid">
            {filtered.map((o) => (
              <MiniCard
                key={o.id}
                order={o}
                color={PHASE_COLORS[o.status] || "#64748B"}
                onClick={handleCardClick}
                onPhaseChange={onPhaseChange}
                onAgendar={onAgendar}
                onFaturar={onFaturar}
                garantiaStatus={garantiaMap[o.id]}
                onDescEnter={onDescEnter}
                onDescLeave={onDescLeave}
                onEnviarOmie={onEnviarOmie}
                enviandoOmie={enviandoOmie}
              />
            ))}
            {filtered.length === 0 && (
              <div className="cards-empty">Nenhuma ordem nesta fase</div>
            )}
          </div>
        ) : (
          /* Grouped view */
          grouped && (() => {
            let entradas = Object.entries(grouped).filter(([phase]) => (searchTerm.trim() ? true : !ocultas.has(phase)));
            // Cobrando Cliente na frente de tudo (opção do pino no cabeçalho)
            if (cobrandoTopo) {
              const i = entradas.findIndex(([p]) => p === FASE_COBRANDO);
              if (i > 0) entradas = [entradas[i], ...entradas.slice(0, i), ...entradas.slice(i + 1)];
            }
            return entradas;
          })().map(([phase, items]) => (
            <div key={phase} className={`phase-group${phase === FASE_COBRANDO ? "" : " pg-cv"}`}
              style={phase === FASE_COBRANDO ? {
                border: "2px solid #0EA5E9", borderRadius: 14,
                background: "rgba(56, 189, 248, 0.12)",
                padding: "12px 16px 6px", marginBottom: 18,
                boxShadow: "0 4px 16px rgba(14, 165, 233, 0.18)",
              } : undefined}>
              <div className="phase-group-header" onClick={() => toggleCollapse(phase)} style={{ cursor: "pointer" }}>
                <span className="phase-group-chevron" style={{ display: "inline-block", transition: "transform 0.2s", transform: collapsed.has(phase) ? "rotate(-90deg)" : "rotate(0deg)", marginRight: 6 }}>
                  <i className="fas fa-chevron-down" />
                </span>
                {/* Olhinho: oculta/mostra a fase SÓ pra este usuário */}
                <button
                  onClick={(e) => { e.stopPropagation(); toggleOculta(phase); }}
                  title={ocultas.has(phase) ? "Fase oculta (apareceu pela busca) — clique pra voltar a mostrar" : "Ocultar esta fase pra você (a busca ainda encontra as ordens dela)"}
                  style={{ border: "none", background: "transparent", cursor: "pointer", padding: "2px 4px", marginRight: 4, color: ocultas.has(phase) ? "#D97706" : "#94a3b8", fontSize: 'var(--fs-sm)' }}>
                  <i className={ocultas.has(phase) ? "fas fa-eye-slash" : "fas fa-eye"} />
                </button>
                <span className="phase-group-dot" style={{ background: PHASE_COLORS[phase] || PRETO_FASE }} />
                <RotuloFase fase={phase} className="phase-group-name" />
                {!SEM_CONTAGEM.has(phase) && <span className="phase-group-count">{items.length}</span>}
                {/* Selo: esta fase é DIFERENTE — dinheiro na mesa */}
                {phase === FASE_COBRANDO && (
                  <span style={{ marginLeft: 8, fontSize: 'var(--fs-xs)', fontWeight: 800, letterSpacing: 0.8, color: "var(--pos-c-ambar, #92400E)", background: "var(--pos-c-chip-ambar-bg, #FDE68A)", borderRadius: 999, padding: "2px 10px", textTransform: "uppercase" }}>
                    <i className="fas fa-comment-dollar" style={{ marginRight: 4 }} />Cobrança
                  </span>
                )}
                {/* Pino: manter Cobrando Cliente no topo do quadro */}
                {phase === FASE_COBRANDO && (
                  <button
                    onClick={(e) => { e.stopPropagation(); toggleCobrandoTopo(); }}
                    title={cobrandoTopo ? "Fase fixada no topo (antes de Orçamento) — clique pra voltar à ordem normal" : "Fixar esta fase no topo do quadro (antes de Orçamento)"}
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: "2px 5px", marginLeft: 6, color: cobrandoTopo ? "#A16207" : "#94a3b8", fontSize: 'var(--fs-sm)' }}>
                    <i className="fas fa-thumbtack" style={{ transform: cobrandoTopo ? "none" : "rotate(45deg)" }} />
                  </button>
                )}
                {/* "Enviar todas" — só no cabeçalho da fase "Enviar Omie" e se houver fila */}
                {onEnviarOmieTodas && phase === FASE_ENVIAR_OMIE && items.length > 0 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onEnviarOmieTodas(); }}
                    disabled={!!enviandoOmie}
                    title={`Enviar ao Omie as ${items.length} OS desta fase (uma a uma, com pausa entre elas)`}
                    style={{
                      marginLeft: 10, display: "inline-flex", alignItems: "center", gap: 6,
                      padding: "5px 12px", borderRadius: 7, border: "none",
                      background: enviandoOmie === "__todas__" ? "#94A3B8" : "var(--pos-c-omie, #0EA5E9)", color: "#fff",
                      fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: enviandoOmie ? "default" : "pointer",
                    }}>
                    <i className={enviandoOmie === "__todas__" ? "fas fa-spinner fa-spin" : "fas fa-paper-plane"} />
                    {enviandoOmie === "__todas__" ? "Enviando..." : `Enviar todas (${items.length})`}
                  </button>
                )}
                <div className="phase-group-line" />
              </div>
              {!collapsed.has(phase) && (
                <div className="cards-grid">
                  {items.length === 0 && FASES_FECHADAS.has(phase) && fechadas !== "ok" && (
                    <div className="cards-empty"><i className="fas fa-circle-notch fa-spin" /> carregando as ordens desta fase…</div>
                  )}
                  {items.map((o) => (
                    <MiniCard
                      key={o.id}
                      order={o}
                      color={PHASE_COLORS[phase] || "#64748B"}
                      onClick={handleCardClick}
                      onPhaseChange={onPhaseChange}
                      onAgendar={onAgendar}
                      onFaturar={onFaturar}
                      garantiaStatus={garantiaMap[o.id]}
                      onDescEnter={onDescEnter}
                      onDescLeave={onDescLeave}
                onEnviarOmie={onEnviarOmie}
                enviandoOmie={enviandoOmie}
                    />
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {/* Fases ocultas: aqui é o lugar de VOLTAR a mostrar */}
        {!activePhase && ocultas.size > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "18px 0 8px", padding: "10px 14px", border: "1px dashed var(--border, #cbd5e1)", borderRadius: 10 }}>
            <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 0.5 }}>
              <i className="fas fa-eye-slash" style={{ marginRight: 6 }} />Fases ocultas
            </span>
            {[...ocultas].map((f) => (
              <button key={f} onClick={() => toggleOculta(f)} title="Voltar a mostrar esta fase"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid var(--border, #cbd5e1)", background: "transparent", color: "#64748b", borderRadius: 20, padding: "4px 12px", fontSize: 'var(--fs-xs)', fontWeight: 600, cursor: "pointer" }}>
                <i className="fas fa-eye" style={{ fontSize: 'var(--fs-xs)' }} />{fq.nome(f, PHASE_SHORT[f])}
              </button>
            ))}
          </div>
        )}
      </main>

      {/* Tooltip: Descrição do Serviço completa ao passar o mouse no card */}
      <DescTooltip registrar={registrarTip} />
    </>
  );
}

type DescTip = { texto: string; top: number; left: number };

/** Balão da descrição com estado próprio: aparecer/sumir redesenha só ele, não o quadro. */
function DescTooltip({ registrar }: { registrar: (f: ((t: DescTip | null) => void) | null) => void }) {
  const [descTip, setDescTip] = useState<DescTip | null>(null);
  useEffect(() => { registrar(setDescTip); return () => registrar(null); }, [registrar]);
  if (!descTip) return null;
  return (
    <div style={{
      position: "fixed", top: descTip.top, left: descTip.left, width: 320, maxHeight: "50vh", overflowY: "auto",
      zIndex: 100000, pointerEvents: "none", background: "#0f172a", color: "#e2e8f0",
      border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, boxShadow: "0 16px 40px rgba(0,0,0,0.35)", padding: "12px 14px",
    }}>
      <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#fbbf24", marginBottom: 6 }}>Descrição do Serviço</div>
      <div style={{ fontSize: 'var(--fs-xs)', lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{descTip.texto}</div>
    </div>
  );
}
