"use client";

// Bloco "Boletins da fábrica para esta máquina" — usado na OS do POS e na garantia.
// Lê GET /api/boletins/maquina (só boletins PUBLICADOS que valem para o modelo/chassi).
// Sem boletim (ou sem acesso aos boletins) o bloco não aparece.
// Abre sozinho só quando há campanha pendente para o trator; senão fica recolhido com a contagem.
import { useEffect, useState } from "react";
import { fetchAuth } from "@/lib/auth/client";
import { nomeTipo, dataBR, STATUS_TRATOR } from "@/lib/boletins/regras";
import type { BoletimDaMaquina } from "@/lib/boletins/maquina";

interface Props {
  modelo?: string | null;
  chassi?: string | null;
  marca?: string | null;
  /** texto livre da OS (projeto "MARCA MODELO CHASSI" + descrição) quando não há modelo/chassi soltos */
  texto?: string | null;
}

interface Resp { ok: boolean; boletins?: BoletimDaMaquina[]; maquina?: { modelo: string; chassi: string } }

const CSS = `
.bdm { border: 1px solid var(--c-border); border-left: 4px solid var(--c-warning); border-radius: var(--radius-md);
  background: var(--c-surface); margin-bottom: var(--sp-3); font-size: var(--fs-sm); color: var(--c-text); max-width: 100%; overflow: hidden;
  flex-shrink: 0; /* na OS o pai é coluna flex de altura fixa: sem isto o bloco encolhia a 2 px */ }
.bdm-topo { width: 100%; display: flex; align-items: center; gap: var(--sp-2); min-height: var(--alvo-toque); padding: var(--sp-2) var(--sp-3);
  background: none; border: 0; cursor: pointer; text-align: left; color: inherit; font: inherit; flex-wrap: wrap; }
.bdm-topo:focus-visible { outline: 2px solid var(--c-focus); outline-offset: -2px; }
.bdm-titulo { flex: 1; min-width: 12rem; font-weight: var(--fw-bold); }
.bdm-titulo small { display: block; font-weight: var(--fw-regular); color: var(--c-text-muted); font-size: var(--fs-xs); }
.bdm-chip { display: inline-flex; align-items: center; height: 1.5rem; padding: 0 var(--sp-2); border-radius: var(--radius-sm);
  font-size: var(--fs-xs); font-weight: var(--fw-bold); white-space: nowrap; }
.bdm-chip.aviso { background: var(--c-warning-bg); color: var(--c-warning-fg); }
.bdm-chip.perigo { background: var(--c-danger-bg); color: var(--c-danger-fg); }
.bdm-chip.ok { background: var(--c-success-bg); color: var(--c-success-fg); }
.bdm-chip.info { background: var(--c-info-bg); color: var(--c-info-fg); }
.bdm-chip.neutro { background: var(--c-surface-2); color: var(--c-text-muted); }
.bdm-seta { color: var(--c-text-muted); font-size: var(--fs-xs); }
.bdm-lista { list-style: none; margin: 0; padding: 0 var(--sp-3) var(--sp-3); display: flex; flex-direction: column; gap: var(--sp-2); }
.bdm-item { border: 1px solid var(--c-border); border-radius: var(--radius-sm); padding: var(--sp-2) var(--sp-3); background: var(--c-surface-2);
  display: flex; flex-direction: column; gap: var(--sp-1); min-width: 0; }
.bdm-linha { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-1) var(--sp-2); }
.bdm-num { font-family: var(--font-mono); font-weight: var(--fw-bold); }
.bdm-data { color: var(--c-text-muted); font-size: var(--fs-xs); }
.bdm-assunto { font-weight: var(--fw-bold); line-height: var(--lh-tight); overflow-wrap: anywhere; }
.bdm-resumo { color: var(--c-text-muted); line-height: var(--lh-normal); overflow-wrap: anywhere;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.bdm-fazer { line-height: var(--lh-normal); overflow-wrap: anywhere; white-space: pre-line; }
.bdm-fazer b { color: var(--c-warning-fg); }
.bdm-abrir { align-self: flex-start; display: inline-flex; align-items: center; min-height: var(--alvo-toque); padding: 0 var(--sp-3);
  border: 1px solid var(--c-border-strong); border-radius: var(--radius-md); background: var(--c-surface); color: var(--c-info);
  font-weight: var(--fw-bold); font-size: var(--fs-sm); text-decoration: none; }
.bdm-abrir:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
`;

const nomeEstado = (s: string | null) => STATUS_TRATOR.find((x) => x.id === s)?.nome || s || "";
const classeEstado = (s: string | null) => (s === "feito" ? "ok" : s === "nao_se_aplica" ? "neutro" : "perigo");

export default function BoletinsDaMaquina({ modelo, chassi, marca, texto }: Props) {
  const chave = JSON.stringify([modelo || "", chassi || "", marca || "", texto || ""]);
  // a lista guarda de qual máquina veio: trocou a máquina, some até a nova resposta
  const [res, setRes] = useState<{ chave: string; lista: BoletimDaMaquina[] }>({ chave: "", lista: [] });
  const [aberto, setAberto] = useState<boolean | null>(null);

  useEffect(() => {
    const [m, c, ma, t] = JSON.parse(chave) as string[];
    if (!m.trim() && !c.trim() && !t.trim()) return;
    let vivo = true;
    // espera a pessoa parar de digitar na descrição da OS
    const timer = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ modelo: m, chassi: c, marca: ma, texto: t.slice(0, 2000) });
        const r = await fetchAuth(`/api/boletins/maquina?${q}`);
        const j = (await r.json().catch(() => ({ ok: false }))) as Resp;
        if (vivo) setRes({ chave, lista: r.ok && j.ok ? j.boletins || [] : [] });
      } catch {
        if (vivo) setRes({ chave, lista: [] });
      }
    }, 600);
    return () => { vivo = false; clearTimeout(timer); };
  }, [chave]);

  const lista = res.chave === chave ? res.lista : [];
  if (!lista.length) return null;

  const pendentes = lista.filter((b) => b.campanha && b.estado === "pendente").length;
  const aFazer = lista.filter((b) => b.exige_acao && !b.campanha).length;
  // abre sozinho só com campanha pendente para ESTE trator; o resto fica fechado com a
  // contagem (aberto ocupava 750–1.250 px e empurrava a OS inteira para baixo)
  const abrir = aberto ?? pendentes > 0;

  return (
    <section className="bdm" aria-label="Boletins da fábrica para esta máquina">
      <style>{CSS}</style>
      <button type="button" className="bdm-topo" onClick={() => setAberto(!abrir)} aria-expanded={abrir}>
        <i className="fas fa-file-circle-exclamation" aria-hidden style={{ color: "var(--c-warning)" }} />
        <span className="bdm-titulo">
          Boletins da fábrica para esta máquina
          <small>{lista.length === 1 ? "1 boletim publicado vale para este modelo/chassi" : `${lista.length} boletins publicados valem para este modelo/chassi`}</small>
        </span>
        {pendentes > 0 && <span className="bdm-chip perigo">{pendentes === 1 ? "1 campanha pendente" : `${pendentes} campanhas pendentes`}</span>}
        {aFazer > 0 && <span className="bdm-chip aviso">{aFazer === 1 ? "1 pede ação" : `${aFazer} pedem ação`}</span>}
        <span className="bdm-seta" aria-hidden>{abrir ? "▲" : "▼"}</span>
      </button>
      {abrir && (
        <ul className="bdm-lista">
          {lista.map((b) => (
            <li key={b.id} className="bdm-item">
              <div className="bdm-linha">
                <span className="bdm-num">{b.numero || b.fabrica}</span>
                <span className="bdm-chip info">{nomeTipo(b.tipo)}</span>
                {b.campanha && <span className={`bdm-chip ${classeEstado(b.estado)}`}>Campanha: {nomeEstado(b.estado)}{b.os_campanha ? ` · OS ${b.os_campanha}` : ""}</span>}
                {b.situacao === "conferir" && <span className="bdm-chip aviso" title={b.motivo}>Conferir o chassi{b.motivo ? ` (${b.motivo})` : ""}</span>}
                {b.data_emissao && <span className="bdm-data">{dataBR(b.data_emissao)}</span>}
              </div>
              {b.referencia && <div className="bdm-assunto">{b.referencia}</div>}
              {b.resumo && <div className="bdm-resumo">{b.resumo}</div>}
              {b.acao && <div className="bdm-fazer"><b>O que fazer:</b> {b.acao}</div>}
              <a className="bdm-abrir" href={`/boletins?id=${encodeURIComponent(b.id)}`} target="_blank" rel="noreferrer">
                Abrir boletim <i className="fas fa-arrow-up-right-from-square" aria-hidden style={{ marginLeft: "var(--sp-2)" }} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
