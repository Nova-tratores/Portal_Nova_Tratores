"use client";

// VERSÕES DO RELATÓRIO DO TÉCNICO na janela da OS (José, 08/12/2026). Aparece em "Informações Adicionais" e na
// aba do relatório quando o técnico mandou alguma correção pelo app. A versão nova fica pendente: o responsável
// do setor Pós Vendas (hoje a Larissa) abre o PDF novo e aprova (vira a principal) ou reprova (fica no histórico).
import { useCallback, useEffect, useState } from "react";
import { fetchAuth } from "@/lib/auth/client";
import { versaoPrincipal, rotuloSituacao, type VersaoRelatorio } from "@/lib/pos/versoes-relatorio";

const ESTILO = `
  .vr-cab { display: flex; align-items: center; gap: var(--sp-3); margin-bottom: var(--sp-3); }
  .vr-ico { width: 40px; height: 40px; border-radius: var(--radius-md); flex-shrink: 0; display: grid; place-items: center; font-size: var(--fs-md); color: var(--c-info); background: var(--c-info-bg); }
  .vr-cab div > b { display: block; font-size: var(--fs-md); font-weight: 600; color: var(--c-text); }
  .vr-cab div > span { display: block; font-size: var(--fs-xs); color: var(--c-text-muted); }
  .vr-pend { border: 1px solid var(--c-warning); background: var(--c-warning-bg); color: var(--c-warning-fg); border-radius: var(--radius-md); padding: var(--sp-3) var(--sp-4); margin-bottom: var(--sp-3); font-size: var(--fs-sm); line-height: 1.5; }
  .vr-pend b { font-weight: 600; }
  .vr-acoes { display: flex; gap: var(--sp-2); flex-wrap: wrap; margin-top: var(--sp-3); }
  .vr-btn { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 var(--sp-4); border-radius: var(--radius-md); font-size: var(--fs-sm); font-weight: 600; cursor: pointer; text-decoration: none; border: 1px solid var(--c-border-strong); background: var(--c-surface); color: var(--c-text); }
  .vr-btn:disabled { opacity: .6; cursor: wait; }
  .vr-btn.aprovar { background: var(--c-primary); border-color: var(--c-primary); color: var(--c-primary-contrast); }
  .vr-btn.aprovar:hover:not(:disabled) { background: var(--c-primary-hover); }
  .vr-motivo { width: 100%; margin-top: var(--sp-2); min-height: 70px; padding: var(--sp-2) var(--sp-3); border-radius: var(--radius-md); border: 1px solid var(--c-border-strong); background: var(--c-surface); color: var(--c-text); font: inherit; font-size: var(--fs-sm); resize: vertical; }
  .vr-lista { display: flex; flex-direction: column; gap: var(--sp-2); }
  .vr-item { display: flex; align-items: flex-start; gap: var(--sp-3); flex-wrap: wrap; padding: var(--sp-2) var(--sp-3); border: 1px solid var(--c-border); border-radius: var(--radius-md); background: var(--c-surface); }
  .vr-v { font-size: var(--fs-sm); font-weight: 700; color: var(--c-text); min-width: 28px; }
  .vr-selo { display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 999px; font-size: var(--fs-xs); font-weight: 600; }
  .vr-selo.principal { background: var(--c-success-bg); color: var(--c-success-fg); }
  .vr-selo.pendente { background: var(--c-warning-bg); color: var(--c-warning-fg); }
  .vr-selo.reprovada { background: var(--c-danger-bg); color: var(--c-danger-fg); }
  .vr-selo.substituida { background: var(--c-surface-2); color: var(--c-text-muted); }
  .vr-meio { flex: 1; min-width: 200px; font-size: var(--fs-xs); color: var(--c-text-muted); line-height: 1.5; }
  .vr-pdf { font-size: var(--fs-sm); font-weight: 600; color: var(--c-danger); text-decoration: none; white-space: nowrap; }
  .vr-pdf:hover { text-decoration: underline; }
  /* o que mudou: preto, negrito e maior (José, 08/12/2026) — é o que a líder precisa ler antes de aprovar */
  .vr-mudou { margin-top: var(--sp-2); color: var(--c-text); font-size: var(--fs-md); font-weight: 700; line-height: 1.45; }
  .vr-mudou ul { margin: 4px 0 0; padding-left: 20px; }
  .vr-mudou li { margin: 4px 0; }
  .vr-mudou .de { font-weight: 600; }
  .vr-mudou .tec { margin-top: 6px; font-size: var(--fs-sm); font-weight: 600; }
  .vr-meio .vr-mudou { font-size: var(--fs-sm); }
`;

/** lista do que mudou de verdade (comparando com a versão anterior) + o que o técnico escreveu */
function OQueMudou({ v }: { v: VersaoRelatorio }) {
  const lista = v.mudancas || [];
  if (!lista.length && !v.o_que_mudou) return null;
  return (
    <div className="vr-mudou">
      O que mudou:
      {lista.length > 0 ? (
        <ul>
          {lista.map((m, i) => (
            <li key={i}>
              {m.campo}
              {m.antes && m.agora ? <>: <span className="de">antes {m.antes}</span> → agora {m.agora}</>
                : m.agora ? <>: {m.agora}</> : <>: {m.antes}</>}
            </li>
          ))}
        </ul>
      ) : <div>nenhuma diferença nos campos do relatório</div>}
      {v.o_que_mudou && <div className="tec">O técnico escreveu: “{v.o_que_mudou}”</div>}
    </div>
  );
}

const dataHora = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
};
/** primeiro nome com só a inicial maiúscula ("MATHEUS MELLO" → "Matheus") */
export const primeiro = (n: string | null) => {
  const p = String(n || "").trim().split(/\s+/)[0] || "";
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "";
};

export default function VersoesRelatorioOS({ osId, cartao, onDecidiu, exemplo }: {
  osId: string;
  cartao: string;
  /** chamado depois de aprovar (o relatório e o PDF da OS mudaram: recarregar a janela) */
  onDecidiu?: () => void;
  /** só para página de prévia local: usa estes dados e não busca nem grava no banco */
  exemplo?: { versoes: VersaoRelatorio[]; podeAprovar: boolean };
}) {
  const [versoes, setVersoes] = useState<VersaoRelatorio[]>(exemplo?.versoes ?? []);
  const [podeAprovar, setPodeAprovar] = useState(exemplo?.podeAprovar ?? false);
  const [reprovando, setReprovando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  /** o envio do PDF pelo app falhou (OS-0965): o Portal monta o PDF da versão e grava (José, 09/12/2026) */
  const gerarPdf = async (versao: number) => {
    if (exemplo) return;
    setGerandoPdf(true);
    try {
      const { gerarPdfDaVersaoNoPortal } = await import("@/lib/pos/pdf-versao-relatorio"); // jsPDF só quando usar
      const r = await gerarPdfDaVersaoNoPortal(osId, versao);
      if (!r.ok) { alert(`Não deu para gerar o PDF da v${versao}: ${r.erro}`); return; }
      await carregar();
      window.open(r.pdfUrl, "_blank", "noopener,noreferrer");
    } finally { setGerandoPdf(false); }
  };

  const carregar = useCallback(async () => {
    if (exemplo) return;
    try {
      const r = await fetchAuth(`/api/pos/ordens/${encodeURIComponent(osId)}/versoes`);
      const d = await r.json();
      if (d.ok) { setVersoes(d.versoes || []); setPodeAprovar(!!d.podeAprovar); }
    } catch { /* sem versões: o cartão não aparece */ }
  }, [osId, exemplo]);
  useEffect(() => { void carregar(); }, [carregar]);

  const decidir = async (acao: "aprovar" | "reprovar", versao: number) => {
    if (acao === "aprovar" && !confirm(`Aprovar a v${versao}? Ela vira o relatório principal da OS (dados e PDF).`)) return;
    if (exemplo) { // prévia: só muda na tela
      const agora = new Date().toISOString();
      setVersoes((l) => l.map((v) => v.versao === versao ? { ...v, situacao: acao === "aprovar" ? "aprovada" : "reprovada", decidido_por_nome: "Larissa Garcia", decidido_em: agora, motivo_reprovacao: acao === "reprovar" ? motivo : null } : v));
      setReprovando(false); setMotivo("");
      return;
    }
    setEnviando(true);
    try {
      const r = await fetchAuth(`/api/pos/ordens/${encodeURIComponent(osId)}/versoes`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versao, acao, motivo }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) { alert(d.erro || "Não deu para registrar a decisão."); return; }
      setReprovando(false); setMotivo("");
      await carregar();
      if (acao === "aprovar") onDecidiu?.();
    } finally { setEnviando(false); }
  };

  if (!versoes.length) return null;
  const principal = versaoPrincipal(versoes);
  const pendente = versoes.find((v) => v.situacao === "pendente");

  return (
    <div className={cartao}>
      <style>{ESTILO}</style>
      <div className="vr-cab">
        <span className="vr-ico"><i className="fas fa-code-branch" /></span>
        <div>
          <b>Versões do relatório</b>
          <span>O técnico corrigiu o relatório pelo app · principal: v{principal}</span>
        </div>
      </div>

      {pendente && (
        <div className="vr-pend">
          <b>{primeiro(pendente.tecnico_nome) || "O técnico"} mandou a v{pendente.versao}</b> em {dataHora(pendente.enviado_em)}.
          <OQueMudou v={pendente} />
          {!podeAprovar && <div style={{ marginTop: 6 }}>Aguardando a aprovação do responsável do Pós-Vendas.</div>}
          <div className="vr-acoes">
            {pendente.pdf_url
              ? <a className="vr-btn" href={pendente.pdf_url} target="_blank" rel="noopener noreferrer"><i className="fas fa-file-pdf" /> Abrir PDF novo</a>
              : <button type="button" className="vr-btn" disabled={gerandoPdf} onClick={() => gerarPdf(pendente.versao)}
                  title="O PDF desta versão não chegou do app. Monta o PDF com o que o técnico mandou.">
                  <i className={gerandoPdf ? "fas fa-spinner fa-spin" : "fas fa-file-pdf"} /> {gerandoPdf ? "Gerando PDF… (até 30s, por causa das fotos)" : "Gerar PDF"}
                </button>}
            {podeAprovar && !reprovando && <>
              <button type="button" className="vr-btn aprovar" disabled={enviando} onClick={() => decidir("aprovar", pendente.versao)}><i className="fas fa-check" /> Aprovar</button>
              <button type="button" className="vr-btn" disabled={enviando} onClick={() => setReprovando(true)}><i className="fas fa-xmark" /> Reprovar</button>
            </>}
          </div>
          {podeAprovar && reprovando && (
            <div>
              <textarea className="vr-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={1000} autoFocus
                placeholder="Por que está reprovando? O técnico vê este motivo no app." />
              <div className="vr-acoes">
                <button type="button" className="vr-btn" disabled={enviando} onClick={() => { setReprovando(false); setMotivo(""); }}>Cancelar</button>
                <button type="button" className="vr-btn aprovar" disabled={enviando || !motivo.trim()} onClick={() => decidir("reprovar", pendente.versao)}>Confirmar reprovação</button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="vr-lista">
        {[...versoes].reverse().map((v) => {
          const rot = rotuloSituacao(v, principal);
          const classe = rot === "Principal" ? "principal" : v.situacao === "pendente" ? "pendente" : v.situacao === "reprovada" ? "reprovada" : "substituida";
          return (
            <div key={v.versao} className="vr-item">
              <span className="vr-v">v{v.versao}</span>
              <span className={`vr-selo ${classe}`}>{rot}</span>
              <div className="vr-meio">
                {v.versao === 1 ? "Relatório original" : `Enviada por ${primeiro(v.tecnico_nome) || "técnico"} em ${dataHora(v.enviado_em)}`}
                {v.versao > 1 && v.situacao !== "pendente" && <OQueMudou v={v} />}
                {v.decidido_em && <div>{v.situacao === "reprovada" ? "Reprovada" : "Aprovada"} por {primeiro(v.decidido_por_nome)} em {dataHora(v.decidido_em)}{v.motivo_reprovacao ? ` · motivo: ${v.motivo_reprovacao}` : ""}</div>}
              </div>
              {v.pdf_url && <a className="vr-pdf" href={v.pdf_url} target="_blank" rel="noopener noreferrer"><i className="fas fa-file-pdf" /> PDF</a>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
