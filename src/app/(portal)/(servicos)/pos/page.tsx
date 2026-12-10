"use client";

import { confirmarConclusaoOS } from "@/lib/pops/roteiros-client";
import { pedirMotivoConcluir } from "@/lib/pos/trava-concluida-client";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePermissoes } from "@/hooks/usePermissoes";
import SemPermissao from "@/components/SemPermissao";
import Header from "@/components/pos/Header";
import PhaseAccordion from "@/components/pos/PhaseAccordion";
import { registrarRecenteOS } from "@/components/pos/BuscaPOS";
import dynamic from "next/dynamic";
import { useIsMobile } from "@/hooks/useIsMobile";
import LoadingIndicator from "@/components/pos/LoadingIndicator";
import AvisoTreinamento from "@/components/treinamento/AvisoTreinamento";
import { useRefreshOnFocus } from "@/hooks/useRefreshOnFocus";
import { authHeaders, fetchAuth } from "@/lib/auth/client";
import { supabase } from "@/lib/supabase";
import { normName } from "@/lib/tecnico-utils";
import type { PerfilTecnico } from "@/components/pos/Header";
import type { KanbanCard, ClienteOption } from "@/lib/pos/types";
import { anexarNfse, type MapaNfse } from "@/lib/pos/nota";

// 03/11/2026 (memória): janela da OS, Relação, Dashboard (gráficos), Lembretes e a tela do celular só são
// baixados quando aparecem; a janela da OS é pré-carregada quando o mouse chega no quadro.
const carregarOSDrawer = () => import("@/components/pos/OSDrawer");
const OSDrawer = dynamic(carregarOSDrawer, { ssr: false });
const PosMobile = dynamic(() => import("@/components/pos/PosMobile"), { ssr: false });
const LembretesDrawer = dynamic(() => import("@/components/pos/LembretesDrawer"), { ssr: false });
const RelacaoOS = dynamic(() => import("@/components/pos/RelacaoOS"), { ssr: false });
const DashboardOS = dynamic(() => import("@/components/pos/DashboardOS"), { ssr: false });

const ehFechada = (o: KanbanCard) => o.status === "Concluída" || o.status === "Cancelada";

/** Troca na lista só a parte que chegou (abertas ou fechadas). A OS que não mudou continua o MESMO objeto
 *  (o card não redesenha); se nada mudou, devolve a lista anterior. */
function mesclarOrdens(prev: KanbanCard[], data: KanbanCard[], escopo: "abertas" | "fechadas"): KanbanCard[] {
  const chegaram = new Set(data.map((o) => o.id));
  const antes = new Map(prev.map((o) => [o.id, o]));
  const parte = data.map((o) => { const a = antes.get(o.id); return a && JSON.stringify(a) === JSON.stringify(o) ? a : o; });
  // da outra parte fica o que é dela (pela fase de agora), sem repetir o que acabou de chegar
  const resto = prev.filter((o) => !chegaram.has(o.id) && (escopo === "abertas" ? ehFechada(o) : !ehFechada(o)));
  const nova = escopo === "abertas" ? [...parte, ...resto] : [...resto, ...parte];
  return nova.length === prev.length && nova.every((o, i) => o === prev[i]) ? prev : nova;
}

function PosPageInner() {
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);
  const podeCriar = pode('pos', 'criar');
  const podeEditar = pode('pos', 'editar');
  const podeMoverFase = pode('pos', 'mover_fase');
  const podeOmie = pode('pos', 'enviar_omie');
  const podeConcluir = pode('pos', 'concluir');
  const podeCancelar = pode('pos', 'cancelar');
  const [orders, setOrders] = useState<KanbanCard[]>([]);
  const [clientes, setClientes] = useState<ClienteOption[]>([]);
  const [tecnicos, setTecnicos] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  // Filtro por técnico no header: fila de perfis do PORTAL (com foto)
  const [tecnicoFiltro, setTecnicoFiltro] = useState("");
  const [tecnicosPerfil, setTecnicosPerfil] = useState<PerfilTecnico[]>([]);
  // Cards (quadro por fase) | Relação (tabela c/ filtros por coluna, PDF, CSV) | Dashboard. Lembra a escolha.
  const [viewMode, setViewMode] = useState<"cards" | "relacao" | "dashboard">("cards");
  useEffect(() => {
    try { const v = localStorage.getItem("pos-view-mode"); if (v === "cards" || v === "relacao" || v === "dashboard") setViewMode(v); } catch { /* sem storage */ }
  }, []);
  // NFS-e de serviço por OS (cache do dashboard de vendas) — só a Relação e o Dashboard usam; busca uma vez.
  const [mapaNfse, setMapaNfse] = useState<MapaNfse | null>(null);
  const nfsePedida = useRef(false);
  useEffect(() => {
    if (viewMode === "cards" || nfsePedida.current) return;
    nfsePedida.current = true;
    (async () => {
      try {
        const res = await fetch("/api/pos/ordens/nfse", { headers: await authHeaders() });
        const j = await res.json();
        if (res.ok && j.mapa) setMapaNfse(j.mapa);
        else nfsePedida.current = false;
      } catch { nfsePedida.current = false; }
    })();
  }, [viewMode]);
  const ordersNfse = useMemo(() => anexarNfse(orders, mapaNfse), [orders, mapaNfse]);
  const trocarViewMode = (v: "cards" | "relacao" | "dashboard") => { setViewMode(v); try { localStorage.setItem("pos-view-mode", v); } catch { /* sem storage */ } };
  // Seletor de visão em formato de pílula única (segmentado)
  const alternarVisao = (
    <div role="tablist" aria-label="Visão" style={{ display: "inline-flex", padding: 3, gap: 2, borderRadius: 10, background: "var(--portal-bg-secondary, #f1f5f9)", border: "1px solid var(--portal-border, #e5e7eb)", flexShrink: 0 }}>
      {([["cards", "fa-table-cells-large", "Cards", "Quadro por fase"], ["relacao", "fa-table-list", "Relação", "Tabela com filtros por coluna, ordenação, PDF e CSV"], ["dashboard", "fa-chart-simple", "Dashboard", "Valor e quantidade por data, técnico, tipo, fase e cliente"]] as const).map(([v, icone, rotulo, dica]) => (
        <button key={v} type="button" role="tab" aria-selected={viewMode === v} onClick={() => trocarViewMode(v)} title={dica}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: "1.875rem", padding: "0 12px", borderRadius: 7, border: "none", background: viewMode === v ? "#0369A1" : "transparent", color: viewMode === v ? "#fefefe" : "var(--portal-text-secondary, #475569)", fontSize: 'var(--fs-xs)', fontWeight: 700, cursor: "pointer", fontFamily: "inherit", boxShadow: viewMode === v ? "0 2px 6px rgba(3,105,161,.3)" : "none", transition: "background .15s, color .15s" }}>
          <i className={`fas ${icone}`} /> {rotulo}
        </button>
      ))}
    </div>
  );

  // Casa cada técnico com o usuário do portal (financeiro_usu) pelo nome →
  // pega a FOTO (avatar_url). Técnico sem conta no portal entra com inicial.
  useEffect(() => {
    if (tecnicos.length === 0) return;
    let ativo = true;
    (async () => {
      try {
        // Conta do portal pelo E-MAIL do técnico (depois pelo nome): foto + "inativado"
        // (conta desativada = vai para o fim da lista, separado — José, 13/10/2026)
        const [{ data: usuarios }, emails] = await Promise.all([
          supabase.from("financeiro_usu").select("nome, email, avatar_url, ativo"),
          fetchAuth("/api/pos/tecnicos?perfil=1").then((r) => (r.ok ? r.json() : [])).catch(() => []) as Promise<{ nome: string; email: string }[]>,
        ]);
        if (!ativo) return;
        const lista = usuarios || [];
        const porEmail = new Map(lista.map((u) => [String(u.email || "").trim().toLowerCase(), u]));
        const porNome = new Map(lista.map((u) => [normName(u.nome || ""), u]));
        const emailDe = new Map(emails.map((e) => [normName(e.nome), e.email]));
        setTecnicosPerfil(tecnicos.map((t) => {
          const chave = normName(t);
          let u = porEmail.get(emailDe.get(chave) || "") || porNome.get(chave);
          if (!u) {
            // fallback: usuário cujo nome contém o do técnico (ou vice-versa)
            for (const [n, x] of porNome) { if (n && (n.includes(chave) || chave.includes(n))) { u = x; break; } }
          }
          return { nome: t, avatar: u?.avatar_url || "", inativo: u ? u.ativo === false : false };
        }));
      } catch { setTecnicosPerfil(tecnicos.map((t) => ({ nome: t, avatar: "" }))); }
    })();
    return () => { ativo = false; };
  }, [tecnicos]);
  // OS em aberto por técnico (contagem no filtro de técnicos)
  const abertasPorTecnico = useMemo(() => {
    const c: Record<string, number> = {};
    for (const o of orders) if (o.status !== "Concluída" && o.status !== "Cancelada" && o.tecnico) c[normName(o.tecnico)] = (c[normName(o.tecnico)] || 0) + 1;
    return c;
  }, [orders]);
  const [loading, setLoading] = useState(true);
  const [valorHora, setValorHora] = useState(193);
  const [valorKm, setValorKm] = useState(2.8);

  // Drawer states
  const isMobile = useIsMobile();
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedOsId, setSelectedOsId] = useState<string | null>(null);
  const [lembretesVisible, setLembretesVisible] = useState(false);
  // os Lembretes só existem depois da 1ª abertura (03/11/2026)
  const [lembretesJaAbriu, setLembretesJaAbriu] = useState(false);
  const precarregado = useRef(false);
  const precarregarOS = useCallback(() => { if (!precarregado.current) { precarregado.current = true; void carregarOSDrawer(); } }, []);

  // 03/11/2026 (o quadro pesava): só a 1ª carga mostra o "carregando"; as atualizações (60 s, voltar à aba,
  // depois de salvar) são silenciosas e reaproveitam o objeto da OS que não mudou — assim o card não redesenha.
  // Se nada mudou, a lista nem é trocada.
  // Mais 03/11/2026 (memória e processador): a lista vem em duas partes. As ABERTAS (~80 KB) sempre; as
  // Concluídas/Canceladas (~90% do tamanho) só quando alguém busca, abre essas fases, vai na Relação/Dashboard
  // ou está no celular. Cada parte manda o ETag da última vez: sem mudança o servidor responde 304, vazio.
  const primeiraCarga = useRef(true);
  const etags = useRef<Record<string, string>>({});
  const querFechadas = useRef(false);
  const [fechadas, setFechadas] = useState<"nao" | "carregando" | "ok">("nao");
  // `compartilhado`: só a atualização AUTOMÁTICA (1 min e volta para a aba) aceita a lista que o
  // servidor montou para todos nos últimos 30 s; o resto (abrir, depois de salvar) lê o banco.
  const baixar = useCallback(async (escopo: "abertas" | "fechadas", signal?: AbortSignal, compartilhado = false) => {
    const res = await fetchAuth(`/api/pos/ordens?escopo=${escopo}${compartilhado ? "&compartilhado=1" : ""}`, { signal, headers: etags.current[escopo] ? { "If-None-Match": etags.current[escopo] } : undefined });
    if (res.status === 304) return;
    if (!res.ok) throw new Error("Erro HTTP");
    const data: KanbanCard[] = await res.json();
    const et = res.headers.get("ETag");
    if (et) etags.current[escopo] = et;
    setOrders((prev) => mesclarOrdens(prev, data, escopo));
  }, []);
  const fetchOrders = useCallback(async (signal?: AbortSignal, compartilhado = false) => {
    const mostrar = primeiraCarga.current;
    if (mostrar) setLoading(true);
    try {
      await Promise.all([baixar("abertas", signal, compartilhado), querFechadas.current ? baixar("fechadas", signal, compartilhado) : null]);
      primeiraCarga.current = false;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("Erro ao carregar ordens:", err);
    }
    if (mostrar) setLoading(false);
  }, [baixar]);
  const pedirFechadas = useCallback(() => {
    if (querFechadas.current) return;
    querFechadas.current = true;
    setFechadas("carregando");
    baixar("fechadas").then(() => setFechadas("ok")).catch((err) => {
      console.error("Erro ao carregar concluídas:", err);
      querFechadas.current = false;
      setFechadas("nao");
    });
  }, [baixar]);
  // busca, Relação, Dashboard e celular precisam das concluídas/canceladas
  useEffect(() => {
    if (!(searchTerm.trim() || viewMode !== "cards" || isMobile)) return;
    const t = setTimeout(pedirFechadas, 0);
    return () => clearTimeout(t);
  }, [searchTerm, viewMode, isMobile, pedirFechadas]);

  const fetchClientes = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetchAuth("/api/pos/clientes", { signal });
      if (!res.ok) return;
      const data = await res.json();
      setClientes(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("Erro ao carregar clientes:", err);
    }
  }, []);

  const fetchTecnicos = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetchAuth("/api/pos/tecnicos", { signal });
      if (!res.ok) return;
      const data = await res.json();
      setTecnicos(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("Erro ao carregar técnicos:", err);
    }
  }, []);

  const fetchConfig = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetchAuth("/api/pos/configuracoes", { signal });
      if (!res.ok) return;
      const data = await res.json();
      setValorHora(data.valor_hora);
      setValorKm(data.valor_km);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }, []);

  // Fetch inicial — ordens primeiro (prioridade), resto em background
  useEffect(() => {
    const ac = new AbortController();
    fetchOrders(ac.signal);
    fetchClientes(ac.signal);
    fetchTecnicos(ac.signal);
    fetchConfig(ac.signal);
    return () => ac.abort();
  }, [fetchOrders, fetchClientes, fetchTecnicos, fetchConfig]);

  // Auto-sync every 60 seconds
  useEffect(() => {
    // aba escondida não atualiza (a volta para a aba já busca de novo)
    const interval = setInterval(() => { if (!document.hidden) fetchOrders(undefined, true); }, 60000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Clientes AO VIVO: cliente criado por qualquer pessoa (atalho do POS, pasta
  // Clientes ou sync do Omie) entra na lista sem recarregar. Precisa da tabela na
  // publicação do Realtime (sql/realtime-clientes-projetos.sql); sem ela só não
  // chega o evento — quem cria pelo atalho já recebe o cliente na hora.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const recarregar = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => fetchClientes(), 1500); // agrupa rajadas do sync
    };
    const canal = supabase
      .channel("pos-clientes-" + Date.now())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "portal_nt_clientes_PRINCIPAL" }, recarregar)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "portal_nt_clientes_PRINCIPAL" }, recarregar)
      .subscribe();
    return () => { if (timer) clearTimeout(timer); supabase.removeChannel(canal); };
  }, [fetchClientes]);

  // Atalho "Novo cliente" da OS: entra na lista na hora (sem esperar o realtime)
  const handleClienteCriado = useCallback((c: ClienteOption) => {
    setClientes((prev) => {
      const resto = prev.filter((x) => x.chave !== c.chave);
      return [...resto, c].sort((a, b) => a.display.localeCompare(b.display));
    });
  }, []);

  // Refresh ao voltar para a aba
  const atualizarAoVoltar = useCallback(() => fetchOrders(undefined, true), [fetchOrders]);
  useRefreshOnFocus(atualizarAoVoltar);

  // Abre a OS que veio na URL (/pos?id=OS-XXXX) uma vez, ao montar.
  const urlHandledRef = useRef(false);
  useEffect(() => {
    if (urlHandledRef.current || typeof window === "undefined") return;
    urlHandledRef.current = true;
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) {
      setDrawerMode("edit");
      setSelectedOsId(id);
      setDrawerVisible(true);
    }
  }, []);

  const handleNewOS = () => {
    if (!podeCriar) return;
    setDrawerMode("create");
    setSelectedOsId(null);
    setDrawerVisible(true);
  };

  // Handlers ESTÁVEIS (03/11/2026): os cards são memo e recebem estas funções; recriadas a cada render, qualquer
  // estado da página (busca, OS aberta, enviando…) redesenhava o quadro inteiro. O que elas leem vem deste ref.
  const atual = useRef({ orders, searchTerm, podeOmie, podeMoverFase, nome: userProfile?.nome });
  useEffect(() => { atual.current = { orders, searchTerm, podeOmie, podeMoverFase, nome: userProfile?.nome }; });

  const handleCardClick = useCallback((order: KanbanCard) => {
    // aberta com a busca preenchida → entra no histórico da busca (José, 21/10/2026)
    if (atual.current.searchTerm.trim()) registrarRecenteOS(order.id);
    setDrawerMode("edit");
    setSelectedOsId(order.id);
    setDrawerVisible(true);
    // URL reflete o card aberto (/pos?id=OS-XXXX), pra copiar/compartilhar o link.
    if (typeof window !== "undefined") window.history.replaceState(null, "", `/pos?id=${encodeURIComponent(order.id)}`);
  }, []);

  // ── Envio ao Omie (manual, pelos botões da fase "Enviar Omie") ──
  // Cria ordem/pedido REAL no Omie, por isso não é automático.
  const [enviandoOmie, setEnviandoOmie] = useState<string | null>(null); // id da OS, ou "__todas__"

  const handleEnviarOmie = useCallback(async (orderId: string) => {
    if (!atual.current.podeOmie) { alert("Você não tem permissão para enviar ao Omie."); return; }
    const o = atual.current.orders.find((x) => x.id === orderId);
    if (!confirm(`Enviar a ${orderId} ao Omie?\n\nCliente: ${o?.cliente || "—"}\n${o?.temPPV ? "O PPV vinculado também vai (pedido de venda).\n" : ""}\nIsso cria ordem REAL no Omie. Ação irreversível.`)) return;
    setEnviandoOmie(orderId);
    try {
      const res = await fetch(`/api/pos/ordens/${orderId}/enviar-omie`, { method: "POST", headers: { ...(await authHeaders()) } });
      const r = await res.json();
      if (r.ok) {
        alert(`✅ ${orderId} enviada!\nOrdem Omie nº ${r.cNumOS || "—"}${r.pedidoVenda ? `\nPedido de Venda nº ${r.pedidoVenda}` : ""}${r.ppvErro ? `\n\n⚠️ Erro no PPV: ${r.ppvErro}` : ""}`);
      } else {
        alert(`❌ Não enviou a ${orderId}:\n\n${r.erro || r.error || "erro desconhecido"}`);
      }
    } catch { alert("Erro de conexão ao enviar ao Omie."); }
    setEnviandoOmie(null);
    fetchOrders();
  }, [fetchOrders]);

  const handleEnviarOmieTodas = useCallback(async () => {
    if (!atual.current.podeOmie) { alert("Você não tem permissão para enviar ao Omie."); return; }
    const fila = atual.current.orders.filter((o) => o.status === "Enviar Omie");
    if (fila.length === 0) { alert('Não há nenhuma OS na fase "Enviar Omie".'); return; }
    if (!confirm(`Enviar ao Omie as ${fila.length} OS da fase "Enviar Omie"?\n\nIsso cria ordens REAIS no Omie (OS + PPV vinculado). Ação irreversível.`)) return;
    setEnviandoOmie("__todas__");
    try {
      const res = await fetch("/api/pos/ordens/enviar-omie-lote", { method: "POST", headers: { ...(await authHeaders()) } });
      const r = await res.json();
      if (res.ok) {
        const ruins = (r.resultados || []).filter((x: { ok: boolean; ppvErro?: string }) => !x.ok || x.ppvErro);
        alert(`Envio ao Omie: ${r.ok}/${r.total} enviadas${r.erros ? ` · ${r.erros} com erro` : ""}` +
          (ruins.length ? `\n\n${ruins.map((x: { os: string; erro?: string; ppvErro?: string }) => `${x.os}: ${x.erro || `PPV: ${x.ppvErro}`}`).join("\n")}` : ""));
      } else alert(`Erro: ${r.error || "falha"}`);
    } catch { alert("Erro de conexão ao enviar ao Omie."); }
    setEnviandoOmie(null);
    fetchOrders();
  }, [fetchOrders]);

  const handlePhaseChange = useCallback(async (orderId: string, newPhase: string) => {
    if (!atual.current.podeMoverFase) { alert("Você não tem permissão para mover de fase."); return; }
    // Checklist de roteiro sem fazer: avisa antes de concluir (não bloqueia).
    if (newPhase === "Concluída" && !(await confirmarConclusaoOS(orderId))) return;
    // Atualiza localmente para feedback imediato
    setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status: newPhase } : o));
    try {
      const mudar = (motivoConcluir?: string) => fetchAuth(`/api/pos/ordens/${orderId}/fase`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newPhase, userName: atual.current.nome, motivoConcluir }),
      });
      let res = await mudar();
      let data = await res.json();
      // Concluída sem faturar no Omie: pede o motivo e tenta de novo (até a pessoa desistir)
      while (data.precisaMotivo) {
        const motivo = pedirMotivoConcluir(data.erro);
        if (!motivo) { fetchOrders(); return; }
        res = await mudar(motivo);
        data = await res.json();
      }
      if (!res.ok || data.erro) {
        alert(data.erro || "Erro ao mudar fase");
      }
      fetchOrders();
    } catch (err) {
      console.error("Erro ao mudar fase:", err);
      fetchOrders();
    }
  }, [fetchOrders]);

  // Checkbox de reserva no card: move pra "Orçamento Aprovado" e grava a Data Início escolhida
  const handleAgendar = useCallback(async (orderId: string, dataISO: string) => {
    if (!atual.current.podeMoverFase) { alert("Você não tem permissão para mover de fase."); return; }
    setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status: "Orçamento Aprovado", previsaoExecucao: dataISO } : o));
    try {
      const res = await fetchAuth(`/api/pos/ordens/${orderId}/fase`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Orçamento Aprovado", userName: atual.current.nome, previsaoExecucao: dataISO }),
      });
      const data = await res.json();
      if (!res.ok || data.erro) alert(data.erro || "Erro ao agendar");
      fetchOrders();
    } catch (err) {
      console.error("Erro ao agendar:", err);
      fetchOrders();
    }
  }, [fetchOrders]);

  // Botão Faturar da capa: abre a OS já com a janela de faturar
  const [abrirFaturar, setAbrirFaturar] = useState(false);
  const handleFaturarCard = useCallback((order: KanbanCard) => { setAbrirFaturar(true); handleCardClick(order); }, [handleCardClick]);

  const handleDrawerClose = () => {
    setAbrirFaturar(false);
    setDrawerVisible(false);
    setSelectedOsId(null);
    // Volta a URL pra /pos ao fechar o card.
    if (typeof window !== "undefined") window.history.replaceState(null, "", "/pos");
  };

  const handleSaved = () => {
    fetchOrders();
  };

  const handleSync = async () => {
    try {
      const res = await fetch("/api/pos/sync", {
        method: "POST",
        headers: await authHeaders(),
      });
      const data = await res.json();
      if (data.sucesso) {
        const c = data.resultados?.clientes;
        const p = data.resultados?.projetos;
        alert(
          `Sync concluído!\n\nClientes: ${c?.total || 0} (${c?.novos || 0} novos, ${c?.atualizados || 0} atualizados)\nProjetos: ${p?.total || 0} (${p?.novos || 0} novos)`
        );
        fetchClientes();
      } else {
        alert(`Erro no sync:\n${(data.erros || []).join("\n")}`);
      }
    } catch (err) {
      console.error("Erro ao sincronizar:", err);
      alert("Erro ao sincronizar com Omie.");
    }
  };

  const handleGenerateReport = async (filtros: { tecnico: string; tipo: string }) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filtros.tecnico !== "todos") params.set("tecnico", filtros.tecnico);
      if (filtros.tipo !== "todas") params.set("tipo", filtros.tipo);
      const qs = params.toString();
      const res = await fetchAuth(`/api/pos/relatorio${qs ? `?${qs}` : ""}`);
      const html = await res.text();
      const w = window.open("", "_blank");
      if (w) {
        w.document.write(html);
        w.document.close();
      }
    } catch (err) {
      console.error("Erro ao gerar relatório:", err);
      alert("Erro ao gerar relatório.");
    }
    setLoading(false);
  };

  return (
    <div className="pos-container" style={{ height: "calc(100vh - 64px)", overflow: "auto" }}>
      <LoadingIndicator visible={loading || (fechadas === "carregando" && viewMode !== "cards")} />
      {/* treinamento pendente do POS: quem usa a tela no dia a dia não abria /treinamento */}
      <AvisoTreinamento modulos={["pos"]} />
      {isMobile ? (
        // ===== CELULAR: tela própria (o desktop abaixo não é usado no mobile) =====
        <PosMobile
          orders={orders}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onCardClick={handleCardClick}
          onNewOS={handleNewOS}
          podeCriar={podeCriar}
          loading={loading}
        />
      ) : (
        <>
          <Header
            searchTerm={searchTerm}
            onSearch={setSearchTerm}
            onNewOS={handleNewOS}
            onGenerateReport={handleGenerateReport}
            onLembretes={() => { setLembretesJaAbriu(true); setLembretesVisible(true); }}
            tecnicos={tecnicos}
            valorHora={valorHora}
            valorKm={valorKm}
            onConfigSaved={(h, k) => { setValorHora(h); setValorKm(k); }}
            podeCriar={podeCriar}
            tecnicosPerfil={tecnicosPerfil}
            abertasPorTecnico={abertasPorTecnico}
            tecnicoFiltro={tecnicoFiltro}
            onTecnicoFiltro={setTecnicoFiltro}
            ordens={orders}
            onAbrirOS={handleCardClick}
            onBuscaFoco={pedirFechadas}
          />
          {/* Alternar Cards ⇄ Relação ⇄ Dashboard — no modo Cards vai na MESMA
              linha das abas (Faturamento/Garantias/Internas), à direita */}
          {viewMode !== "cards" && (
            <div style={{ display: "flex", justifyContent: "flex-end", padding: "12px 16px 0" }}>{alternarVisao}</div>
          )}
          {viewMode === "relacao" ? (
            <RelacaoOS orders={ordersNfse} searchTerm={searchTerm} tecnicoFiltro={tecnicoFiltro} onCardClick={handleCardClick} onPhaseChange={podeMoverFase ? handlePhaseChange : undefined} />
          ) : viewMode === "dashboard" ? (
            <DashboardOS orders={ordersNfse} searchTerm={searchTerm} tecnicoFiltro={tecnicoFiltro} onAbrirOS={handleCardClick} />
          ) : (
          // mouse no quadro: a janela da OS começa a vir por trás, para o clique abrir sem esperar
          <div style={{ display: "contents" }} onPointerOver={precarregarOS}>
          <PhaseAccordion
            orders={orders}
            searchTerm={searchTerm}
            tecnicoFiltro={tecnicoFiltro}
            onCardClick={handleCardClick}
            onPhaseChange={podeMoverFase ? handlePhaseChange : undefined}
            onAgendar={podeMoverFase ? handleAgendar : undefined}
            onEnviarOmie={podeOmie ? handleEnviarOmie : undefined}
            onEnviarOmieTodas={podeOmie ? handleEnviarOmieTodas : undefined}
            enviandoOmie={enviandoOmie}
            onFaturar={handleFaturarCard}
            acoesAbas={alternarVisao}
            fechadas={fechadas}
            onPedirFechadas={pedirFechadas}
          />
          </div>
          )}
        </>
      )}

      {drawerVisible && (
        <OSDrawer
          visible={drawerVisible}
          mode={drawerMode}
          osId={selectedOsId}
          clientes={clientes}
          onClienteCriado={handleClienteCriado}
          tecnicos={tecnicos}
          userName={userProfile?.nome || ""}
          onClose={handleDrawerClose}
          onSaved={handleSaved}
          valorHora={valorHora}
          valorKm={valorKm}
          podeEditar={podeEditar}
          podeOmie={podeOmie}
          podeConcluir={podeConcluir}
          podeCancelar={podeCancelar}
          abrirFaturar={abrirFaturar}
        />
      )}

      {lembretesJaAbriu && <LembretesDrawer
        visible={lembretesVisible}
        clientes={clientes}
        userName={userProfile?.nome || ""}
        onClose={() => setLembretesVisible(false)}
        // lembrete com OS abre a OS aqui mesmo (José, 26/10/2026)
        onAbrirOS={(id) => {
          setDrawerMode("edit");
          setSelectedOsId(id);
          setDrawerVisible(true);
          window.history.replaceState(null, "", `/pos?id=${encodeURIComponent(id)}`);
        }}
      />}
    </div>
  );
}

export default function PosPage() {
  const { userProfile } = useAuth();
  const { temAcesso, loading: loadingPerm } = usePermissoes(userProfile?.id);
  if (!loadingPerm && userProfile && !temAcesso('pos')) return <SemPermissao />;
  return <PosPageInner />;
}
