"use client";
// Faixa "Você tem treinamento para fazer" dentro da tela do dia a dia (ex.: /pos).
// Lição do piloto do Pós-Vendas: quem usa o POS nunca abria /treinamento, então
// o aviso vai até a pessoa. Mostra só trilhas não concluídas do(s) módulo(s)
// pedido(s); "Agora não" esconde até o dia seguinte (por pessoa, no navegador).
// Não chama nada se a pessoa não tiver treinamento — a lista vem uma vez por
// sessão (cache de 15 min no sessionStorage) para não pesar a tela.
import { useEffect, useState } from "react";
import { listar, type MinhaTrilha } from "@/lib/treinamento/client";
import { diasParaPrazo } from "@/lib/treinamento/regras";

const CHAVE_CACHE = "nt.treinamento.pendentes";
const CHAVE_ESCONDIDO = "nt.treinamento.aviso-escondido";
const VALIDADE_MS = 15 * 60 * 1000;

function hojeBR(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

async function carregar(): Promise<MinhaTrilha[]> {
  try {
    const c = JSON.parse(sessionStorage.getItem(CHAVE_CACHE) || "null");
    if (c && Date.now() - c.em < VALIDADE_MS) return c.minhas as MinhaTrilha[];
  } catch { /* cache estragado: busca de novo */ }
  const r = await listar();
  const minhas = (r.minhas || []).filter((m) => m.situacao !== "concluida");
  try { sessionStorage.setItem(CHAVE_CACHE, JSON.stringify({ em: Date.now(), minhas })); } catch { /* sem espaço */ }
  return minhas;
}

export default function AvisoTreinamento({ modulos }: { modulos?: string[] }) {
  const [trilhas, setTrilhas] = useState<MinhaTrilha[]>([]);
  const [escondido, setEscondido] = useState(true);
  const hoje = hojeBR();

  useEffect(() => {
    let vivo = true;
    try { setEscondido(localStorage.getItem(CHAVE_ESCONDIDO) === hoje); } catch { setEscondido(false); }
    carregar()
      .then((m) => { if (vivo) setTrilhas(modulos?.length ? m.filter((t) => modulos.includes(t.trilha.modulo)) : m); })
      .catch(() => { /* sem tabelas ou sem login: não mostra nada */ });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoje, (modulos || []).join(",")]);

  if (escondido || trilhas.length === 0) return null;

  const esconder = () => {
    try { localStorage.setItem(CHAVE_ESCONDIDO, hoje); } catch { /* ignora */ }
    setEscondido(true);
  };

  const atrasada = trilhas.some((t) => t.situacao === "vencida");
  const cor = atrasada ? "var(--c-danger)" : "var(--c-info)";
  const fundo = atrasada ? "var(--c-danger-bg)" : "var(--c-info-bg)";
  const letra = atrasada ? "var(--c-danger-fg)" : "var(--c-info-fg)";

  return (
    <div
      role="status"
      style={{
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--sp-3)",
        margin: "var(--sp-2) var(--sp-3)", padding: "var(--sp-3) var(--sp-4)",
        background: fundo, color: letra, borderLeft: `4px solid ${cor}`, borderRadius: 6,
        fontSize: "var(--fs-sm)",
      }}
    >
      <i className="fa-solid fa-graduation-cap" style={{ fontSize: "var(--fs-lg)", color: cor }} aria-hidden />
      <div style={{ flex: "1 1 240px", minWidth: 0 }}>
        <strong>
          {trilhas.length === 1 ? "Você tem um treinamento para fazer" : `Você tem ${trilhas.length} treinamentos para fazer`}
        </strong>
        <ul style={{ margin: "var(--sp-1) 0 0", padding: 0, listStyle: "none" }}>
          {trilhas.map((t) => {
            const dias = diasParaPrazo(t.atribuicao.prazo, hoje);
            const prazo = dias < 0 ? `atrasado há ${-dias} dia${dias === -1 ? "" : "s"}`
              : dias === 0 ? "vence hoje" : `faltam ${dias} dia${dias === 1 ? "" : "s"}`;
            return (
              <li key={t.atribuicao.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--sp-2)", marginTop: "var(--sp-1)" }}>
                <span style={{ overflowWrap: "anywhere" }}>
                  {t.trilha.titulo} · {t.progresso.lidas} de {t.progresso.total} lidos · {prazo}
                </span>
                <a
                  href={`/treinamento/${t.trilha.id}`}
                  style={{
                    display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 var(--sp-4)",
                    background: cor, color: "var(--c-primary-contrast)", borderRadius: 6,
                    fontWeight: 600, textDecoration: "none",
                  }}
                >
                  {t.progresso.lidas > 0 ? "Continuar" : "Começar"}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
      <button
        type="button"
        onClick={esconder}
        style={{
          minHeight: 40, padding: "0 var(--sp-3)", background: "transparent", color: letra,
          border: `1px solid ${cor}`, borderRadius: 6, cursor: "pointer", fontSize: "var(--fs-sm)",
        }}
      >
        Agora não
      </button>
    </div>
  );
}
