"use client";

// Aviso no cabeçalho do POS (José, 08/12/2026): técnico mandou uma versão nova do relatório pelo app e ela espera
// a aprovação da líder do Pós-Vendas (só ela vê). Mostra quantas são; clicar lista e abre a OS (lá fica o Aprovar/Reprovar).
// Some quando não há nenhuma. Também chega no sino do Portal (portal_notificacoes, gravado pelo app).
import { useEffect, useRef, useState } from "react";
import { fetchAuth } from "@/lib/auth/client";
import type { KanbanCard } from "@/lib/pos/types";
import { primeiro } from "./VersoesRelatorioOS";

export interface Pendente { ordem_servico: string; versao: number; tecnico_nome: string | null; enviado_em: string; cliente: string }

const ESTILO = `
  .avr { position: relative; }
  .avr-btn { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; font-size: var(--fs-sm); font-weight: 600; border: 1px solid var(--c-warning); background: var(--c-warning-bg); color: var(--c-warning-fg); }
  .avr-num { min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; display: inline-grid; place-items: center; font-size: var(--fs-xs); background: var(--c-warning); color: var(--c-surface); }
  .avr-lista { position: absolute; top: calc(100% + 6px); left: 0; z-index: 50; width: 340px; max-width: calc(100vw - 24px); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius-lg); box-shadow: 0 14px 34px -14px rgba(0,0,0,.35); padding: var(--sp-2); }
  .avr-item { display: block; width: 100%; text-align: left; padding: var(--sp-2) var(--sp-3); border-radius: var(--radius-md); border: none; background: none; cursor: pointer; font: inherit; color: var(--c-text); }
  .avr-item:hover { background: var(--c-surface-2); }
  .avr-item b { font-size: var(--fs-sm); font-weight: 600; }
  .avr-item span { display: block; font-size: var(--fs-xs); color: var(--c-text-muted); }
`;

export default function AvisoVersoesRelatorio({ ordens, onAbrirOS, exemplo }: {
  ordens: KanbanCard[]; onAbrirOS?: (o: KanbanCard) => void;
  /** só para página de prévia local: usa esta lista e não busca no banco */
  exemplo?: Pendente[];
}) {
  const [pendentes, setPendentes] = useState<Pendente[]>(exemplo ?? []);
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (exemplo) return;
    let vivo = true;
    const ler = () => fetchAuth("/api/pos/versoes-pendentes").then((r) => r.json())
      .then((d) => { if (vivo && d?.ok) setPendentes(d.pendentes || []); }).catch(() => {});
    void ler();
    const t = setInterval(ler, 60_000);
    return () => { vivo = false; clearInterval(t); };
  }, [exemplo]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false); };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  if (!pendentes.length) return null;

  const abrir = (os: string) => {
    setAberto(false);
    const card = ordens.find((o) => o.id === os);
    if (card && onAbrirOS) onAbrirOS(card);
    else window.location.assign(`/pos?id=${encodeURIComponent(os)}`);
  };

  return (
    <div className="avr" ref={ref}>
      <style>{ESTILO}</style>
      <button type="button" className="avr-btn" onClick={() => setAberto((a) => !a)} title="Técnico mandou versão nova do relatório">
        <i className="fas fa-code-branch" /> Relatórios para aprovar <span className="avr-num">{pendentes.length}</span>
      </button>
      {aberto && (
        <div className="avr-lista">
          {pendentes.map((p) => (
            <button key={`${p.ordem_servico}-${p.versao}`} type="button" className="avr-item" onClick={() => abrir(p.ordem_servico)}>
              <b>{p.ordem_servico} · v{p.versao}</b>
              <span>{p.cliente || "Cliente"} · {primeiro(p.tecnico_nome) || "técnico"} · {new Date(p.enviado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
