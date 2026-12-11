"use client";
// Desconto do PPV com motivo, repartido entre as peças (PPV e drawer da OS), e a janela do
// motivo quando o preço de uma peça fica abaixo da tabela/custo. Plano: docs/ppv-preco-motivo-plano.md
// Servidor: /api/ppv/descontos e PATCH /api/ppv/movimentacoes. Regras: lib/ppv/desconto-regras.ts.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchAuth } from "@/lib/auth/client";
import { MOTIVOS_DESCONTO, type Cortesia, type RegistroDesconto } from "@/lib/ppv/desconto-regras";
import type { PPVDetalhes } from "@/lib/ppv/types";

const brl = (v: number) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** "1.234,56" (BR), "1234,56" ou "1234.56" */
const num = (s: string) => {
  const t = String(s || "").trim();
  const v = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(v) ? v : 0;
};

interface ItemPrevia { codigo: string; descricao?: string; quantidade: number; preco: number; desconto: number; liquidoUn: number; precoCadastro: number | null; custo: number | null }
interface PecaAbaixo { codigo: string; abaixoTabela: boolean; abaixoCusto: boolean; liquidoUn: number; precoCadastro: number | null; custo: number | null }
interface Previa { itens: ItemPrevia[]; total: number; desconto: number; cortesia: number; valor: number; percentual: number; abaixo: PecaAbaixo[]; erro?: string; podeAbaixoCusto: boolean }

const CSS = `
.dsc-fundo { position: fixed; inset: 0; z-index: 100000; /* acima dos drawers do PPV/OS, como o "não cobrar" */ background: rgba(15,23,42,.5); display: flex; align-items: flex-start; justify-content: center; padding: 6vh var(--sp-4) var(--sp-4); overflow-y: auto; }
.dsc-caixa { width: 100%; max-width: 760px; background: var(--c-surface); color: var(--c-text); border-radius: var(--radius-lg, 14px); box-shadow: var(--shadow-2); display: flex; flex-direction: column; font-size: var(--fs-sm); }
.dsc-topo { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--c-border); }
.dsc-topo h3 { margin: 0; flex: 1; font-size: var(--fs-lg); }
.dsc-x { min-width: var(--alvo-toque, 40px); min-height: var(--alvo-toque, 40px); border: none; border-radius: var(--radius-md, 10px); background: var(--c-surface-2); color: var(--c-text); font-size: var(--fs-lg); cursor: pointer; }
.dsc-corpo { padding: var(--sp-4); display: flex; flex-direction: column; gap: var(--sp-4); }
.dsc-ajuda { margin: 0; color: var(--c-text-muted); line-height: 1.45; }
.dsc-tabela-caixa { border: 1px solid var(--c-border); border-radius: var(--radius-md, 10px); overflow-x: auto; }
.dsc-tabela { width: 100%; border-collapse: collapse; min-width: 560px; }
.dsc-tabela th { background: var(--c-surface-2); text-align: left; font-weight: 600; font-size: var(--fs-xs); color: var(--c-text-muted); padding: var(--sp-2); white-space: nowrap; }
.dsc-tabela td { border-top: 1px solid var(--c-border); padding: var(--sp-2); vertical-align: middle; }
.dsc-tabela .dir { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dsc-cod { font-family: var(--font-mono, monospace); font-size: var(--fs-xs); color: var(--c-text-muted); }
.dsc-qtd { width: 64px; min-height: 32px; text-align: right; border: 1px solid var(--c-border-strong); border-radius: var(--radius-sm, 6px); background: var(--c-surface); color: var(--c-text); font-size: var(--fs-sm); padding: 0 var(--sp-1); }
.dsc-check { display: inline-flex; align-items: center; gap: var(--sp-1); cursor: pointer; min-height: var(--alvo-toque, 40px); }
.dsc-check input { width: 18px; height: 18px; }
.dsc-selo { display: inline-block; margin-top: 2px; padding: 0 var(--sp-1); border-radius: var(--radius-sm, 6px); font-size: var(--fs-xs); font-weight: 600; }
.dsc-selo.tab { background: var(--c-warning-bg); color: var(--c-warning-fg); }
.dsc-selo.custo { background: var(--c-danger-bg); color: var(--c-danger-fg); }
.dsc-linha { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-3); }
.dsc-campo label { display: block; font-size: var(--fs-xs); font-weight: 600; color: var(--c-text-muted); margin-bottom: var(--sp-1); }
.dsc-input { width: 100%; min-height: var(--alvo-toque, 40px); border: 1px solid var(--c-border-strong); border-radius: var(--radius-md, 10px); background: var(--c-surface); color: var(--c-text); font-size: var(--fs-sm); padding: 0 var(--sp-3); box-sizing: border-box; }
textarea.dsc-input { padding: var(--sp-2) var(--sp-3); min-height: 64px; resize: vertical; font-family: inherit; }
.dsc-chips { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.dsc-chip { min-height: 36px; padding: 0 var(--sp-3); border-radius: 999px; border: 1px solid var(--c-border-strong); background: var(--c-surface); color: var(--c-text); font-size: var(--fs-sm); cursor: pointer; font-family: inherit; }
.dsc-chip.on { background: var(--c-info-bg); color: var(--c-info-fg); border-color: var(--c-info); font-weight: 600; }
.dsc-totais { display: flex; flex-wrap: wrap; gap: var(--sp-4); justify-content: flex-end; padding: var(--sp-3); background: var(--c-surface-2); border-radius: var(--radius-md, 10px); font-variant-numeric: tabular-nums; }
.dsc-totais b { font-size: var(--fs-md); }
.dsc-aviso { padding: var(--sp-3); border-radius: var(--radius-md, 10px); line-height: 1.45; }
.dsc-aviso.erro { background: var(--c-danger-bg); color: var(--c-danger-fg); }
.dsc-aviso.atencao { background: var(--c-warning-bg); color: var(--c-warning-fg); }
.dsc-aviso.info { background: var(--c-info-bg); color: var(--c-info-fg); }
.dsc-rodape { display: flex; gap: var(--sp-2); justify-content: flex-end; flex-wrap: wrap; padding: var(--sp-3) var(--sp-4); border-top: 1px solid var(--c-border); }
.dsc-btn { min-height: var(--alvo-toque, 40px); padding: 0 var(--sp-4); border-radius: var(--radius-md, 10px); border: 1px solid var(--c-border-strong); background: var(--c-surface); color: var(--c-text); font-size: var(--fs-sm); font-weight: 600; cursor: pointer; font-family: inherit; }
.dsc-btn.prim { background: var(--c-primary); border-color: var(--c-primary); color: var(--c-primary-contrast); }
.dsc-btn.perigo { color: var(--c-danger); }
.dsc-btn:disabled { opacity: .55; cursor: not-allowed; }
@media (max-width: 640px) {
  .dsc-fundo { padding: 0; }
  .dsc-caixa { max-width: none; min-height: 100dvh; border-radius: 0; }
  .dsc-linha { grid-template-columns: 1fr; }
  .dsc-rodape { position: sticky; bottom: 0; background: var(--c-surface); }
  .dsc-rodape .dsc-btn { flex: 1; }
}
`;

/** Escolha do motivo: chips prontos + "Outro" com texto. */
export function CampoMotivo({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const pronto = (MOTIVOS_DESCONTO as readonly string[]).includes(valor);
  const [outro, setOutro] = useState(!pronto && !!valor);
  return (
    <div className="dsc-campo">
      <label>Motivo (obrigatório)</label>
      <div className="dsc-chips">
        {MOTIVOS_DESCONTO.map((m) => (
          <button key={m} type="button" className={`dsc-chip${valor === m && !outro ? " on" : ""}`} onClick={() => { setOutro(false); onChange(m); }}>{m}</button>
        ))}
        <button type="button" className={`dsc-chip${outro ? " on" : ""}`} onClick={() => { setOutro(true); if (pronto) onChange(""); }}>Outro…</button>
      </div>
      {outro && <textarea className="dsc-input" style={{ marginTop: "var(--sp-2)" }} value={valor} onChange={(e) => onChange(e.target.value)} placeholder="Explique o motivo" autoFocus />}
    </div>
  );
}

export function ModalDescontoPPV({ ppvId, podeEditar, onFechar, onSalvo }: {
  ppvId: string;
  podeEditar: boolean;
  onFechar: () => void;
  onSalvo: (d: PPVDetalhes | null, msg: string) => void;
}) {
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState("");
  const [registro, setRegistro] = useState<RegistroDesconto | null>(null);
  const [legado, setLegado] = useState(false);
  const [migracaoFaltando, setMigracaoFaltando] = useState(false);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [cortesias, setCortesias] = useState<Record<string, number>>({});
  const [valor, setValor] = useState("");
  const [perc, setPerc] = useState("");
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const pedido = useRef(0);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const r = await fetchAuth(`/api/ppv/descontos?id=${encodeURIComponent(ppvId)}`);
        const j = await r.json().catch(() => ({}));
        if (cancel) return;
        if (!r.ok) { setErroCarga(j.error || "Não consegui ler o desconto."); return; }
        const reg = j.registro as RegistroDesconto | null;
        setRegistro(reg); setLegado(!!j.legado); setMigracaoFaltando(!!j.migracaoFaltando); setPrevia(j.previa);
        if (reg) {
          setCortesias(Object.fromEntries(reg.cortesias.map((c) => [c.codigo, c.quantidade])));
          setValor(reg.valor ? String(reg.valor).replace(".", ",") : "");
          setPerc(reg.percentual ? String(reg.percentual).replace(".", ",") : "");
          setMotivo(reg.motivo || "");
        } else if (j.legado) {
          setPerc(String(j.previa?.percentual && j.previa?.total ? Math.round((j.previa.percentual / j.previa.total) * 10000) / 100 : "").replace(".", ","));
        }
      } catch { if (!cancel) setErroCarga("Não consegui ler o desconto."); }
      finally { if (!cancel) setCarregando(false); }
    })();
    return () => { cancel = true; };
  }, [ppvId]);

  const lista: Cortesia[] = Object.entries(cortesias).filter(([, q]) => q > 0).map(([codigo, quantidade]) => ({ codigo, quantidade }));
  const corpo = { id: ppvId, cortesias: lista, valor: num(valor), percentual: num(perc) };
  const chave = JSON.stringify(corpo);

  // prévia ao vivo (a conta é a do servidor, a mesma que vai para a Omie)
  useEffect(() => {
    if (carregando || erroCarga) return;
    const n = ++pedido.current;
    const t = setTimeout(async () => {
      try {
        const r = await fetchAuth("/api/ppv/descontos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "previa", ...JSON.parse(chave) }) });
        const j = await r.json().catch(() => ({}));
        if (n === pedido.current && r.ok) setPrevia(j.previa);
      } catch { /* mantém a última prévia */ }
    }, 350);
    return () => clearTimeout(t);
  }, [chave, carregando, erroCarga]);

  const itens = previa?.itens || [];
  const abaixoPorCod = new Map((previa?.abaixo || []).map((a) => [a.codigo, a]));
  const abaixoCusto = (previa?.abaixo || []).filter((a) => a.abaixoCusto);
  const bloqueiaCusto = abaixoCusto.length > 0 && !previa?.podeAbaixoCusto;
  const temDesconto = (previa?.desconto || 0) > 0;
  const podeSalvar = podeEditar && !salvando && !migracaoFaltando && !previa?.erro && !bloqueiaCusto && (!temDesconto || motivo.trim().length >= 3);

  async function enviar(acao: "salvar" | "remover") {
    setSalvando(true); setErro("");
    try {
      const r = await fetchAuth("/api/ppv/descontos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(acao === "salvar" ? { acao, ...corpo, motivo } : { acao, id: ppvId }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErro(j.error || "Não consegui salvar."); return; }
      onSalvo(j.detalhes || null, acao === "remover" || !temDesconto ? "Desconto removido." : "Desconto salvo e repartido entre as peças.");
    } catch { setErro("Não consegui salvar."); }
    finally { setSalvando(false); }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="dsc-fundo" onClick={(e) => { e.stopPropagation(); onFechar(); }}>
      <style>{CSS}</style>
      <div className="dsc-caixa" role="dialog" aria-modal="true" aria-label="Desconto do pedido" onClick={(e) => e.stopPropagation()}>
        <div className="dsc-topo">
          <i className="fas fa-tags" style={{ color: "var(--c-info)" }} />
          <h3>Desconto do pedido {ppvId}</h3>
          <button type="button" className="dsc-x" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="dsc-corpo">
          {carregando ? <div className="dsc-ajuda"><i className="fas fa-spinner fa-spin" /> Carregando…</div>
          : erroCarga ? <div className="dsc-aviso erro">{erroCarga}</div>
          : <>
            <p className="dsc-ajuda">
              Marque as peças dadas de cortesia e/ou informe um valor ou %. O desconto é <b>repartido entre todas as peças</b>,
              pelo valor de cada uma: a nota sai com o preço de tabela e o desconto de cada peça, e nenhuma fica a zero (a Omie não aceita).
            </p>
            {migracaoFaltando && <div className="dsc-aviso atencao">Falta aplicar a migration <code>sql/ppv-descontos.sql</code> no banco — dá para ver, não para salvar.</div>}
            {legado && !registro && <div className="dsc-aviso info">Este pedido tem um desconto antigo, sem motivo. Diga o motivo e salve (ou remova).</div>}

            <div className="dsc-tabela-caixa">
              <table className="dsc-tabela">
                <thead><tr><th>Cortesia</th><th>Peça</th><th className="dir">Qtd</th><th className="dir">Tabela un.</th><th className="dir">Desconto</th><th className="dir">Sai por un.</th></tr></thead>
                <tbody>
                  {itens.map((it) => {
                    const marcada = (cortesias[it.codigo] || 0) > 0;
                    const ab = abaixoPorCod.get(it.codigo);
                    return (
                      <tr key={it.codigo}>
                        <td>
                          <label className="dsc-check">
                            <input type="checkbox" disabled={!podeEditar || it.preco <= 0} checked={marcada}
                              onChange={(e) => setCortesias((c) => ({ ...c, [it.codigo]: e.target.checked ? it.quantidade : 0 }))} />
                            {marcada && it.quantidade > 1 && (
                              <input className="dsc-qtd" type="number" min={1} max={it.quantidade} step={1} value={cortesias[it.codigo]} aria-label="Quantas de cortesia"
                                onChange={(e) => { const q = Math.min(it.quantidade, Math.max(0, Number(e.target.value) || 0)); setCortesias((c) => ({ ...c, [it.codigo]: q })); }} />
                            )}
                          </label>
                        </td>
                        <td>
                          <div>{it.descricao || it.codigo}</div>
                          <div className="dsc-cod">{it.codigo}</div>
                          {ab?.abaixoCusto ? <span className="dsc-selo custo">abaixo do custo{it.custo ? ` (${brl(it.custo)})` : ""}</span>
                            : ab?.abaixoTabela ? <span className="dsc-selo tab">abaixo da tabela{it.precoCadastro ? ` (${brl(it.precoCadastro)})` : ""}</span> : null}
                          {it.preco <= 0 && <span className="dsc-selo tab">não cobrada</span>}
                        </td>
                        <td className="dir">{String(it.quantidade).replace(".", ",")}</td>
                        <td className="dir">{brl(it.preco)}</td>
                        <td className="dir">{it.desconto > 0 ? `− ${brl(it.desconto)}` : "—"}</td>
                        <td className="dir"><b>{brl(it.liquidoUn)}</b></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="dsc-linha">
              <div className="dsc-campo">
                <label htmlFor="dsc-valor">Desconto em R$ (além das cortesias)</label>
                <input id="dsc-valor" className="dsc-input" inputMode="decimal" disabled={!podeEditar} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
              </div>
              <div className="dsc-campo">
                <label htmlFor="dsc-perc">Desconto em % sobre o pedido</label>
                <input id="dsc-perc" className="dsc-input" inputMode="decimal" disabled={!podeEditar} value={perc} onChange={(e) => setPerc(e.target.value)} placeholder="0" />
              </div>
            </div>

            {temDesconto && podeEditar && <CampoMotivo valor={motivo} onChange={setMotivo} />}

            {previa?.erro && <div className="dsc-aviso erro">{previa.erro}</div>}
            {abaixoCusto.length > 0 && (
              <div className={`dsc-aviso ${bloqueiaCusto ? "erro" : "atencao"}`}>
                {abaixoCusto.length} peça(s) ficam abaixo do custo.{" "}
                {bloqueiaCusto ? "Só quem tem a permissão \"Vender peça abaixo do custo\" pode salvar (chefe do setor, Larissa, Zezo ou Dougras)." : "Você tem a permissão; fica registrado com o motivo."}
              </div>
            )}

            <div className="dsc-totais">
              <span>Peças <b>{brl(previa?.total || 0)}</b></span>
              <span>Desconto <b>− {brl(previa?.desconto || 0)}</b></span>
              <span>Total <b>{brl((previa?.total || 0) - (previa?.desconto || 0))}</b></span>
            </div>
            {registro?.por && <div className="dsc-ajuda">Último desconto por {registro.por}{registro.em ? ` em ${new Date(registro.em).toLocaleString("pt-BR")}` : ""} — {registro.motivo}</div>}
            {erro && <div className="dsc-aviso erro">{erro}</div>}
          </>}
        </div>
        <div className="dsc-rodape">
          {(registro || legado) && podeEditar && <button type="button" className="dsc-btn perigo" disabled={salvando || migracaoFaltando} onClick={() => enviar("remover")}>Remover desconto</button>}
          <button type="button" className="dsc-btn" onClick={onFechar}>Cancelar</button>
          {podeEditar && <button type="button" className="dsc-btn prim" disabled={!podeSalvar || carregando} onClick={() => enviar("salvar")}>{salvando ? "Salvando…" : "Salvar desconto"}</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Resposta do servidor quando a troca de preço pede motivo/permissão. */
export interface PedidoDeMotivo { codigo: string; descricao?: string; preco: number; precoCadastro: number | null; custo: number | null; abaixoCusto: boolean; mensagem: string; semPermissao: boolean }

/**
 * Troca o preço de uma peça (PATCH /api/ppv/movimentacoes). Se o servidor pedir motivo
 * (abaixo da tabela) devolve `{ motivo }` para a tela abrir a janela e tentar de novo.
 */
export async function trocarPrecoPeca(a: { id: string; codigo: string; preco: number; userName?: string; motivo?: string; descricao?: string }):
  Promise<{ ok: true; detalhes: PPVDetalhes } | { ok: false; pedir: PedidoDeMotivo }> {
  const r = await fetchAuth("/api/ppv/movimentacoes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, codigo: a.codigo, preco: a.preco, userName: a.userName || "", motivo: a.motivo || "" }) });
  const j = await r.json().catch(() => ({}));
  if (r.ok) return { ok: true, detalhes: j as PPVDetalhes };
  if ((r.status === 400 && j.precisaMotivo) || (r.status === 403 && j.abaixoCusto)) {
    return { ok: false, pedir: { codigo: a.codigo, descricao: a.descricao, preco: a.preco, precoCadastro: j.precoCadastro ?? null, custo: j.custo ?? null, abaixoCusto: !!j.abaixoCusto, mensagem: String(j.error || ""), semPermissao: r.status === 403 } };
  }
  throw new Error(j.error || "Erro ao alterar o preço");
}

/** Janela do motivo quando o preço novo fica abaixo da tabela/custo. */
export function ModalMotivoPreco({ pedido, salvando, onConfirmar, onCancelar }: {
  pedido: PedidoDeMotivo | null;
  salvando?: boolean;
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  if (!pedido || typeof document === "undefined") return null;
  return createPortal(
    <div className="dsc-fundo" onClick={(e) => { e.stopPropagation(); onCancelar(); }}>
      <style>{CSS}</style>
      <div className="dsc-caixa" style={{ maxWidth: 520 }} role="dialog" aria-modal="true" aria-label="Motivo do preço" onClick={(e) => e.stopPropagation()}>
        <div className="dsc-topo">
          <i className="fas fa-triangle-exclamation" style={{ color: "var(--c-warning)" }} />
          <h3>Preço abaixo da {pedido.abaixoCusto ? "tabela e do custo" : "tabela"}</h3>
          <button type="button" className="dsc-x" onClick={onCancelar} aria-label="Fechar">×</button>
        </div>
        <div className="dsc-corpo">
          <div>
            <div><b>{pedido.descricao || pedido.codigo}</b> <span className="dsc-cod">{pedido.codigo}</span></div>
            <div className="dsc-ajuda">
              Novo preço <b>{brl(pedido.preco)}</b>
              {pedido.precoCadastro ? <> · tabela {brl(pedido.precoCadastro)}</> : null}
              {pedido.custo ? <> · custo {brl(pedido.custo)}</> : null}
            </div>
          </div>
          {pedido.semPermissao ? (
            <div className="dsc-aviso erro">{pedido.mensagem}</div>
          ) : (
            <>
              <div className="dsc-aviso info">Se é cortesia ou desconto, prefira o botão <b>Desconto</b> do pedido: a nota mostra o preço real e o desconto.</div>
              <CampoMotivo valor={motivo} onChange={setMotivo} />
            </>
          )}
        </div>
        <div className="dsc-rodape">
          <button type="button" className="dsc-btn" onClick={onCancelar}>{pedido.semPermissao ? "Fechar" : "Cancelar"}</button>
          {!pedido.semPermissao && <button type="button" className="dsc-btn prim" disabled={salvando || motivo.trim().length < 3} onClick={() => onConfirmar(motivo.trim())}>{salvando ? "Salvando…" : "Salvar com o motivo"}</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
