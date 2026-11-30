'use client';
// =============================================================================
// Planta do evento (30/11/2026) — aba "Planta" da ficha da campanha.
// José: "igual o mapa do Opa, porém para a confraternização: definir os locais das
//        mesas, cadeiras, palco e adicionar formatos diferentes que representam outras coisas".
//
// O salão visto de cima, em METROS (lib/marketing/planta.ts). Quem pode editar a campanha:
//   • põe itens pelo catálogo (mesas, palco, bar, buffet, formas livres…);
//   • arrasta para mover; puxa a bolinha do canto para mudar o tamanho;
//   • escolhe o nº de lugares da mesa (as cadeiras se arrumam sozinhas) e o nome de quem senta;
//   • Ctrl+Z desfaz, Delete apaga. Grava sozinho 0,8 s depois da última mudança.
// Quem só vê: a planta, o contador e a busca "onde fulano senta?".
// =============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiEnviar, apiGet } from '@/components/marketing/ui';
import { ATENCAO, BOM, BORDA, BORDA_FORTE, FUNDO, INFO, MARCA, SUP2, T1, T2, T3, bt, campoNP } from '@/components/marketing/redes/np';
import {
  CATALOGO, CORES_FORMA, PROPORCAO_OPA, arred, baseDoOpa, comLugares, contar, corDoItem, ehMesa, idNovo, listaConvidados, modeloDe, novoItem,
  posicoesCadeiras, temLugares, type BasePlanta, type ItemPlanta, type ModeloItem, type Planta, type TipoBase,
} from '@/lib/marketing/planta';
import { pontosDaForma, type Forma } from '@/lib/opa/mapa';
import { mapaNomesLocais } from '@/lib/opa-pecas/regras';
import { authHeaders } from '@/lib/auth/client';

type Status = 'salvo' | 'pendente' | 'salvando' | 'erro';
interface Arrasto { id: string; modo: 'mover' | 'tamanho'; dx: number; dy: number; antes: Planta; moveu: boolean }

const MARGEM = 1;              // metros de folga em volta do salão
const MAX_HISTORICO = 40;

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * Imprimir / PDF (30/11/2026): abre uma janela com a planta (pág. 1) e a lista de mesas e
 * convidados (pág. 2) e chama o imprimir do navegador; lá escolhe "Salvar como PDF".
 * A planta vai como o próprio desenho (SVG), então sai nítida em qualquer tamanho.
 */
function imprimirPlanta(svg: SVGSVGElement, planta: Planta, nomeEvento: string) {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.querySelectorAll('[data-sem-impressao]').forEach((el) => el.remove());   // seleção e bolinha de tamanho
  copia.removeAttribute('style');
  copia.setAttribute('style', 'width:100%;height:100%;font-family:Arial,Helvetica,sans-serif');
  const deitada = planta.salao.largura >= planta.salao.comprimento;
  const conta = contar(planta);
  const comLugar = planta.itens.filter(temLugares).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
  const mesas = comLugar.map((it) => {
    const nomes = (it.convidados ?? []).map((c, i) => `<li>${it.tipo === 'cadeira' ? '' : `<span class="n">${i + 1}.</span> `}${c.trim() ? esc(c) : '<span class="vazio">livre</span>'}</li>`).join('');
    const ocup = (it.convidados ?? []).filter((c) => c.trim()).length;
    return `<div class="mesa"><b>${esc(it.nome)}</b> <span class="vazio">${ocup}/${it.lugares}</span><ul>${nomes}</ul></div>`;
  }).join('');
  const todos = listaConvidados(planta).map((c) => `<tr><td>${esc(c.nome)}</td><td>${esc(c.onde)}</td></tr>`).join('');
  const hoje = new Date().toLocaleDateString('pt-BR');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Planta - ${esc(nomeEvento)}</title>
<style>
@page{size:A4 ${deitada ? 'landscape' : 'portrait'};margin:10mm}
*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;font-size:12px}
.pag{height:calc(100vh - 2px);display:flex;flex-direction:column;page-break-after:always;break-after:page}
.pag:last-child{page-break-after:auto;break-after:auto;height:auto}
h1{font-size:18px;margin:0}.sub{color:#555;margin:2px 0 8px}
.desenho{flex:1;min-height:0}
h2{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#555;border-bottom:1px solid #ddd;padding-bottom:3px;margin:14px 0 8px}
.mesas{columns:${deitada ? 4 : 3};column-gap:18px}.mesa{break-inside:avoid;margin-bottom:10px}
ul{margin:3px 0 0;padding-left:0;list-style:none}li{margin:1px 0}.n{color:#888;display:inline-block;min-width:18px}
.vazio{color:#999}table{border-collapse:collapse;width:100%}td{padding:2px 10px 2px 0;border-bottom:1px solid #eee}
.lista{columns:2;column-gap:24px}
</style></head><body>
<div class="pag">
  <h1>${esc(nomeEvento)}</h1>
  <p class="sub">Planta do salão (${String(planta.salao.largura).replace('.', ',')} × ${String(planta.salao.comprimento).replace('.', ',')} m) · ${conta.mesas} mesas · ${conta.lugares} lugares · ${conta.ocupados} com nome · cada quadradinho = 1 m</p>
  <div class="desenho">${new XMLSerializer().serializeToString(copia)}</div>
</div>
${comLugar.length ? `<div class="pag">
  <h1>${esc(nomeEvento)}</h1>
  <h2>Mesas</h2><div class="mesas">${mesas}</div>
  ${todos ? `<h2>Onde cada um senta</h2><div class="lista"><table>${todos}</table></div>` : ''}
  <p class="vazio" style="margin-top:16px">Nova Tratores · impresso em ${hoje} pelo portal.</p>
</div>` : ''}
<script>window.onload=function(){window.print()}</` + `script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) { alert('O navegador bloqueou a janela de impressão. Libere pop-ups para o portal e tente de novo.'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

export default function PlantaEvento({ acaoId, podeEditar, titulo }: {
  acaoId: string; podeEditar: boolean; titulo?: (nomeEvento: string) => React.ReactNode;
}) {
  const [planta, setPlanta] = useState<Planta | null>(null);
  const [evento, setEvento] = useState<{ nome: string; convidados: number | null }>({ nome: 'Evento', convidados: null });
  const [erro, setErro] = useState<string | null>(null);
  const [semTabela, setSemTabela] = useState(false);
  const [status, setStatus] = useState<Status>('salvo');
  const [sel, setSel] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [voltar, setVoltar] = useState<Planta[]>([]);
  const [avancar, setAvancar] = useState<Planta[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const arrasto = useRef<Arrasto | null>(null);
  // cópia da planta atual fora do React: as mudanças leem daqui (sem efeito colateral dentro do setState)
  const plantaRef = useRef<Planta | null>(null);
  const aplicar = useCallback((p: Planta) => { plantaRef.current = p; setPlanta(p); }, []);

  // ── carregar ──
  useEffect(() => {
    let vivo = true;
    apiGet<{ planta: Planta; evento?: { nome: string; convidados: number | null } }>(`/api/marketing/acoes/${acaoId}/planta`)
      .then((r) => { if (!vivo) return; if (r.evento) setEvento(r.evento); aplicar(r.planta); })
      .catch((e) => { if (!vivo) return; if (e?.corpo?.migracaoFaltando) setSemTabela(true); setErro(e?.message || 'Não consegui abrir a planta.'); });
    return () => { vivo = false; };
  }, [acaoId, aplicar]);

  // ── gravar sozinho (0,8 s depois da última mudança) ──
  const versao = useRef(0);
  const gravar = useCallback((p: Planta) => {
    const minha = ++versao.current;
    setStatus('pendente');
    window.setTimeout(async () => {
      if (minha !== versao.current) return;               // veio outra mudança depois: essa grava
      setStatus('salvando');
      try {
        await apiEnviar(`/api/marketing/acoes/${acaoId}/planta`, 'POST', { planta: p });
        if (minha === versao.current) setStatus('salvo');
      } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        setStatus('erro'); setErro(e?.message || 'Não consegui salvar a planta.');
      }
    }, 800);
  }, [acaoId]);

  /** Toda mudança passa aqui: guarda o "antes" para o Ctrl+Z e manda gravar. */
  const mudar = useCallback((fn: (p: Planta) => Planta, guardarAntes: Planta | null | 'atual' = 'atual') => {
    const p = plantaRef.current;
    if (!p) return;
    const nova = fn(p);
    const antes = guardarAntes === 'atual' ? p : guardarAntes;
    if (antes) { setVoltar((v) => [...v.slice(-MAX_HISTORICO + 1), antes]); setAvancar([]); }
    aplicar(nova);
    gravar(nova);
  }, [gravar, aplicar]);

  const mudarItem = useCallback((id: string, fn: (it: ItemPlanta) => ItemPlanta) => {
    mudar((p) => ({ ...p, itens: p.itens.map((it) => (it.id === id ? fn(it) : it)) }));
  }, [mudar]);

  const desfazer = useCallback(() => {
    if (!voltar.length || !planta) return;
    const anterior = voltar[voltar.length - 1];
    setVoltar((v) => v.slice(0, -1)); setAvancar((a) => [...a, planta]);
    aplicar(anterior); gravar(anterior);
  }, [voltar, planta, gravar, aplicar]);
  const refazer = useCallback(() => {
    if (!avancar.length || !planta) return;
    const prox = avancar[avancar.length - 1];
    setAvancar((a) => a.slice(0, -1)); setVoltar((v) => [...v, planta]);
    aplicar(prox); gravar(prox);
  }, [avancar, planta, gravar, aplicar]);

  const apagar = useCallback((id: string) => {
    mudar((p) => ({ ...p, itens: p.itens.filter((it) => it.id !== id) }));
    setSel(null);
  }, [mudar]);

  // ── teclado: Delete apaga, Ctrl+Z / Ctrl+Y, setas movem 10 cm ──
  useEffect(() => {
    if (!podeEditar) return;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); return; }
      if (ctrl && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); refazer(); return; }
      if (!sel) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); apagar(sel); return; }
      if (e.key === 'Escape') { setSel(null); return; }
      const passo = e.shiftKey ? 1 : 0.1;
      const d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
      if (d) { e.preventDefault(); mudarItem(sel, (it) => ({ ...it, x: arred(it.x + d[0]), y: arred(it.y + d[1]) })); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [podeEditar, sel, desfazer, refazer, apagar, mudarItem]);

  // ── arrastar (mouse e dedo) ──
  const pontoNoSvg = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const r = pt.matrixTransform(m.inverse());
    return { x: r.x, y: r.y };
  };

  const comecar = (e: React.PointerEvent, it: ItemPlanta, modo: Arrasto['modo']) => {
    e.stopPropagation();
    setSel(it.id);
    if (!podeEditar || !planta) return;
    const p = pontoNoSvg(e);
    arrasto.current = { id: it.id, modo, dx: p.x - it.x, dy: p.y - it.y, antes: planta, moveu: false };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const p = pontoNoSvg(e);
    a.moveu = true;
    const pl = plantaRef.current;
    if (!pl) return;
    aplicar({
        ...pl,
        itens: pl.itens.map((it) => {
          if (it.id !== a.id) return it;
          if (a.modo === 'mover') return { ...it, x: arred(p.x - a.dx), y: arred(p.y - a.dy) };
          // tamanho: a distância do centro até o dedo, "desgirada", vira metade da largura/altura
          const rad = (-it.rot * Math.PI) / 180;
          const lx = (p.x - it.x) * Math.cos(rad) - (p.y - it.y) * Math.sin(rad);
          const ly = (p.x - it.x) * Math.sin(rad) + (p.y - it.y) * Math.cos(rad);
          let w = Math.max(0.3, arred(Math.abs(lx) * 2)), h = Math.max(0.3, arred(Math.abs(ly) * 2));
          if (it.tipo === 'mesa_redonda' || it.tipo === 'cadeira') { w = h = Math.max(w, h); }
          return { ...it, w, h };
        }),
    });
  };

  const soltar = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a?.moveu) return;
    // a planta já foi mexida no arrasto; aqui só registra o "antes" e grava
    mudar((p) => p, a.antes);
  };

  // ── pôr item novo (no meio do salão, um pouco deslocado para não cair em cima do anterior) ──
  const adicionar = (m: ModeloItem) => {
    if (!planta) return;
    const { largura, comprimento } = planta.salao;
    const desloc = (planta.itens.length % 6) * 0.6;
    const it = novoItem(m.tipo, Math.min(largura - 1, largura / 2 + desloc), Math.min(comprimento - 1, comprimento / 2 + desloc), planta.itens);
    mudar((p) => ({ ...p, itens: [...p.itens, it] }));
    setSel(it.id);
  };

  const duplicar = (it: ItemPlanta) => {
    if (!planta) return;
    const base = it.nome.replace(/\s*\d+$/, '');
    const nomeNovo = ehMesa(it) || it.tipo === 'cadeira'
      ? (() => { for (let n = 1; ; n++) if (!planta.itens.some((i) => i.nome === `${base} ${n}`)) return `${base} ${n}`; })()
      : it.nome;
    const copia: ItemPlanta = { ...it, id: idNovo(), nome: nomeNovo, x: arred(it.x + it.w + 0.8), convidados: it.convidados?.map(() => '') };
    mudar((p) => ({ ...p, itens: [...p.itens, copia] }));
    setSel(copia.id);
  };

  // ── contas e busca ──
  const conta = useMemo(() => (planta ? contar(planta) : { lugares: 0, ocupados: 0, mesas: 0 }), [planta]);
  const convidados = useMemo(() => (planta ? listaConvidados(planta) : []), [planta]);
  const termo = busca.trim().toLowerCase();
  const achados = termo ? convidados.filter((c) => c.nome.toLowerCase().includes(termo)) : convidados;
  const realce = new Set(termo ? achados.map((c) => c.itemId) : []);

  if (semTabela) {
    return (
      <div style={{ padding: 16, borderRadius: 14, border: `1px solid ${ATENCAO}`, background: SUP2, color: T1, fontSize: 15 }}>
        <b>Falta preparar o banco.</b> Rode o arquivo <code>sql/marketing-planta-evento.sql</code> no SQL Editor do Supabase e recarregue a página.
      </div>
    );
  }
  if (!planta) {
    return erro
      ? <div style={{ color: MARCA, fontSize: 15 }}>{erro}</div>
      : <div style={{ height: 360, borderRadius: 16, background: SUP2 }} aria-busy="true" />;
  }

  const { largura, comprimento } = planta.salao;
  const item = planta.itens.find((i) => i.id === sel) ?? null;
  const previstos = Number(evento.convidados) || 0;
  const nomeEvento = evento.nome;
  const faltam = previstos - conta.lugares;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {titulo?.(nomeEvento)}
      {/* contador */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'stretch' }}>
        <Numero valor={conta.lugares} rotulo="lugares" />
        <Numero valor={conta.ocupados} rotulo="com nome" />
        <Numero valor={conta.mesas} rotulo="mesas" />
        {previstos > 0 && <Numero valor={previstos} rotulo="convidados previstos" />}
        {previstos > 0 && (
          <div style={{ alignSelf: 'center', fontSize: 14, fontWeight: 500, color: faltam > 0 ? MARCA : BOM }}>
            {faltam > 0 ? `Faltam ${faltam} lugar(es) para os convidados` : faltam === 0 ? 'Lugares certinhos para os convidados' : `Sobram ${-faltam} lugar(es)`}
          </div>
        )}
        <div style={{ marginLeft: 'auto', alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13, color: status === 'erro' ? MARCA : T3 }}>
            {status === 'salvando' ? 'Salvando…' : status === 'pendente' ? 'Alterado…' : status === 'erro' ? 'Não salvou' : podeEditar ? 'Salvo' : 'Só leitura'}
          </span>
          <button onClick={() => svgRef.current && imprimirPlanta(svgRef.current, planta, nomeEvento)} title="Abre a impressão; escolha “Salvar como PDF” para gerar o arquivo"
            style={{ ...bt(T1), minHeight: 38 }}>
            <i className="fa-solid fa-print" />Imprimir / PDF
          </button>
        </div>
      </div>

      {/* catálogo */}
      {podeEditar && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' }}>
          {(['Mesas', 'Espaços', 'Formas'] as const).map((g) => (
            <div key={g} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12, color: T3, textTransform: 'uppercase', letterSpacing: 0.4 }}>{g}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {CATALOGO.filter((m) => m.grupo === g).map((m) => (
                  <button key={m.tipo} onClick={() => adicionar(m)} title={`Pôr ${m.nome.toLowerCase()} na planta`}
                    style={{ ...bt(T2), minHeight: 38, padding: '6px 11px', fontSize: 14 }}>
                    <i className={`fa-solid ${m.icone}`} style={{ color: m.cor }} />{m.nome}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', alignSelf: 'flex-end' }}>
            <button onClick={desfazer} disabled={!voltar.length} title="Desfazer (Ctrl+Z)" style={{ ...bt(T2), minHeight: 38, opacity: voltar.length ? 1 : 0.4 }}><i className="fa-solid fa-rotate-left" /></button>
            <button onClick={refazer} disabled={!avancar.length} title="Refazer (Ctrl+Y)" style={{ ...bt(T2), minHeight: 38, opacity: avancar.length ? 1 : 0.4 }}><i className="fa-solid fa-rotate-right" /></button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' }}>
        {/* planta */}
        <div style={{ flex: '3 1 560px', minWidth: 0, borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, padding: 8 }}>
          <svg
            ref={svgRef}
            viewBox={`${-MARGEM} ${-MARGEM} ${largura + 2 * MARGEM} ${comprimento + 2 * MARGEM}`}
            style={{ width: '100%', height: 'auto', maxHeight: '75vh', display: 'block', touchAction: 'manipulation', userSelect: 'none' }}
            onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
            onPointerDown={() => setSel(null)}
          >
            <defs>
              <pattern id={`grade-${acaoId}`} width="1" height="1" patternUnits="userSpaceOnUse">
                <path d="M 1 0 L 0 0 0 1" fill="none" stroke={BORDA} strokeWidth="0.02" />
              </pattern>
            </defs>
            {/* salão */}
            <rect x={0} y={0} width={largura} height={comprimento} fill={`url(#grade-${acaoId})`} stroke={T3} strokeWidth={0.08} rx={0.1} />
            <text x={largura} y={-0.3} textAnchor="end" fontSize={0.45} fill={T3}>{fmtM(largura)} × {fmtM(comprimento)}</text>
            {planta.base && <DesenhoBase base={planta.base} largura={largura} comprimento={comprimento} />}

            {planta.itens.map((it) => (
              <Desenho key={it.id} it={it} selecionado={it.id === sel} realce={realce.has(it.id)} podeEditar={podeEditar}
                onMover={(e) => comecar(e, it, 'mover')} onTamanho={(e) => comecar(e, it, 'tamanho')} />
            ))}
          </svg>
          {podeEditar && (
            <div style={{ fontSize: 12.5, color: T3, padding: '6px 4px 0' }}>
              Arraste para mover · bolinha do canto muda o tamanho · setas movem 10 cm · Delete apaga · Ctrl+Z desfaz · cada quadradinho = 1 m
            </div>
          )}
        </div>

        {/* painel do lado */}
        <div style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12, borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, padding: 14 }}>
          {item ? (
            <PainelItem key={item.id} it={item} podeEditar={podeEditar}
              onMudar={(fn) => mudarItem(item.id, fn)} onApagar={() => apagar(item.id)} onDuplicar={() => duplicar(item)} onFechar={() => setSel(null)} />
          ) : (
            <>
              {podeEditar && (
                <PainelSalao planta={planta}
                  onSalao={(largura, comprimento) => mudar((p) => ({ ...p, salao: { largura, comprimento } }))}
                  onBase={(base, larg) => mudar((p) => ({ ...p, base, salao: base ? { largura: larg, comprimento: arred(larg * PROPORCAO_OPA) } : p.salao }))} />
              )}
              <section style={{ display: 'grid', gap: 8 }}>
                <h3 style={tituloPainel}>Onde cada um senta</h3>
                <input style={campoNP} placeholder="Buscar convidado…" value={busca} onChange={(e) => setBusca(e.target.value)} />
                {convidados.length === 0 ? (
                  <div style={{ fontSize: 14, color: T3 }}>{podeEditar ? 'Clique numa mesa (ou numa cadeira) para escrever o nome de quem senta ali.' : 'Ninguém com lugar marcado ainda.'}</div>
                ) : (
                  <div style={{ display: 'grid', gap: 2, maxHeight: 360, overflowY: 'auto' }}>
                    {achados.map((c, i) => (
                      <button key={`${c.itemId}-${c.lugar}-${i}`} onClick={() => setSel(c.itemId)}
                        style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 8px', border: 'none', borderRadius: 8, background: 'transparent', cursor: 'pointer', font: 'inherit', fontSize: 14, color: T1, textAlign: 'left' }}>
                        <span style={{ overflowWrap: 'anywhere' }}>{c.nome}</span>
                        <span style={{ color: T3, whiteSpace: 'nowrap' }}>{c.onde}</span>
                      </button>
                    ))}
                    {termo && !achados.length && <div style={{ fontSize: 14, color: T3 }}>Ninguém com esse nome.</div>}
                  </div>
                )}
              </section>
            </>
          )}
          {erro && status === 'erro' && <div style={{ fontSize: 13, color: MARCA }}>{erro}</div>}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

const fmtM = (n: number) => `${String(Math.round(n * 100) / 100).replace('.', ',')} m`;
const tituloPainel: React.CSSProperties = { margin: 0, fontSize: 15, fontWeight: 600, color: T1 };

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <div style={{ padding: '8px 14px', borderRadius: 12, background: SUP2, display: 'flex', alignItems: 'baseline', gap: 6 }}>
      <span style={{ fontSize: 22, fontWeight: 600, color: T1, fontVariantNumeric: 'tabular-nums' }}>{valor}</span>
      <span style={{ fontSize: 13, color: T2 }}>{rotulo}</span>
    </div>
  );
}

/** Um item desenhado na planta (com as cadeiras, se for mesa). */
function Desenho({ it, selecionado, realce, podeEditar, onMover, onTamanho }: {
  it: ItemPlanta; selecionado: boolean; realce: boolean; podeEditar: boolean;
  onMover: (e: React.PointerEvent) => void; onTamanho: (e: React.PointerEvent) => void;
}) {
  const m = modeloDe(it.tipo);
  const cor = corDoItem(it);
  const redondo = m.forma === 'circulo';
  const mesa = ehMesa(it);
  const cadeiras = mesa ? posicoesCadeiras(it) : [];
  const ocupados = (it.convidados ?? []).filter((c) => c.trim()).length;
  const traco = realce ? MARCA : selecionado ? INFO : cor;
  const largTraco = realce || selecionado ? 0.08 : 0.05;
  const fonte = Math.max(0.28, Math.min(0.5, Math.min(it.w, it.h) * 0.32));
  const dica = [it.nome, ...(it.convidados ?? []).map((c, i) => (c.trim() ? `${i + 1}. ${c}` : '')).filter(Boolean)].join('\n');

  return (
    // touchAction none só nos itens: no celular o dedo arrasta a mesa, e fora dela rola a página
    <g style={{ cursor: podeEditar ? 'move' : 'pointer', touchAction: podeEditar ? 'none' : 'auto' }} onPointerDown={onMover}>
      <title>{dica}</title>
      <g transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}>
        {cadeiras.map((c, i) => {
          const tem = !!it.convidados?.[i]?.trim();
          return (
            <rect key={i} x={-0.22} y={-0.2} width={0.44} height={0.4} rx={0.08}
              transform={`translate(${c.x} ${c.y}) rotate(${c.ang})`}
              fill={tem ? cor : FUNDO} stroke={cor} strokeWidth={0.04} />
          );
        })}
        {it.tipo === 'cadeira' ? (
          <rect x={-it.w / 2} y={-it.h / 2} width={it.w} height={it.h} rx={0.08}
            fill={ocupados ? cor : FUNDO} stroke={traco} strokeWidth={largTraco} />
        ) : redondo ? (
          <ellipse cx={0} cy={0} rx={it.w / 2} ry={it.h / 2}
            fill={mesa ? '#FEF3C7' : cor} fillOpacity={mesa ? 1 : 0.18} stroke={traco} strokeWidth={largTraco} />
        ) : (
          <rect x={-it.w / 2} y={-it.h / 2} width={it.w} height={it.h} rx={mesa ? 0.08 : 0.15}
            fill={mesa ? '#FEF3C7' : cor} fillOpacity={mesa ? 1 : 0.18} stroke={traco} strokeWidth={largTraco}
            strokeDasharray={it.tipo === 'entrada' ? '0.25 0.15' : undefined} />
        )}
        {selecionado && (
          <rect data-sem-impressao="" x={-it.w / 2 - 0.15} y={-it.h / 2 - 0.15} width={it.w + 0.3} height={it.h + 0.3} rx={0.15}
            fill="none" stroke={INFO} strokeWidth={0.04} strokeDasharray="0.2 0.12" pointerEvents="none" />
        )}
        {selecionado && podeEditar && (
          <circle data-sem-impressao="" cx={it.w / 2 + 0.15} cy={it.h / 2 + 0.15} r={0.28} fill={FUNDO} stroke={INFO} strokeWidth={0.07}
            style={{ cursor: 'nwse-resize' }} onPointerDown={onTamanho} />
        )}
      </g>
      {/* o nome fica sempre em pé, mesmo com o item girado */}
      {it.tipo !== 'cadeira' && (
        <text x={it.x} y={it.y} textAnchor="middle" dominantBaseline="central" fontSize={fonte} fill={T1} pointerEvents="none" style={{ fontWeight: 600 }}>
          <tspan x={it.x} dy={mesa ? -fonte * 0.45 : 0}>{it.nome}</tspan>
          {mesa && <tspan x={it.x} dy={fonte * 1.05} fontSize={fonte * 0.8} fill={T2} style={{ fontWeight: 400 }}>{ocupados}/{it.lugares}</tspan>}
        </text>
      )}
    </g>
  );
}

/** Painel do item escolhido: nome, tamanho, giro, cor, lugares e convidados. */
function PainelItem({ it, podeEditar, onMudar, onApagar, onDuplicar, onFechar }: {
  it: ItemPlanta; podeEditar: boolean;
  onMudar: (fn: (it: ItemPlanta) => ItemPlanta) => void; onApagar: () => void; onDuplicar: () => void; onFechar: () => void;
}) {
  const m = modeloDe(it.tipo);
  const mesa = ehMesa(it);
  const formaLivre = m.grupo === 'Formas';
  const redondoFixo = it.tipo === 'mesa_redonda' || it.tipo === 'cadeira';
  const so = !podeEditar;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className={`fa-solid ${m.icone}`} style={{ color: corDoItem(it) }} />
        <span style={{ fontSize: 13, color: T3 }}>{m.nome}</span>
        <button onClick={onFechar} title="Fechar" style={{ marginLeft: 'auto', border: 'none', background: 'transparent', cursor: 'pointer', color: T2, fontSize: 18, minWidth: 36, minHeight: 36 }}>
          <i className="fa-solid fa-xmark" />
        </button>
      </div>

      <label style={{ display: 'grid', gap: 4 }}>
        <span style={rotuloCampo}>Nome</span>
        <input style={campoNP} value={it.nome} readOnly={so} onChange={(e) => onMudar((x) => ({ ...x, nome: e.target.value.slice(0, 80) }))} />
      </label>

      {podeEditar && (
        <>
          <div style={{ display: 'flex', gap: 8 }}>
            {redondoFixo ? (
              <CampoNumero rotulo="Diâmetro (m)" valor={it.w} min={0.3} max={20} passo={0.1} onChange={(v) => onMudar((x) => ({ ...x, w: v, h: v }))} />
            ) : (
              <>
                <CampoNumero rotulo="Largura (m)" valor={it.w} min={0.3} max={200} passo={0.1} onChange={(v) => onMudar((x) => ({ ...x, w: v }))} />
                <CampoNumero rotulo="Altura (m)" valor={it.h} min={0.3} max={200} passo={0.1} onChange={(v) => onMudar((x) => ({ ...x, h: v }))} />
              </>
            )}
          </div>

          {!redondoFixo && (
            <div style={{ display: 'grid', gap: 4 }}>
              <span style={rotuloCampo}>Girar ({Math.round(it.rot)}°)</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => onMudar((x) => ({ ...x, rot: (x.rot - 15 + 360) % 360 }))}>−15°</button>
                <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => onMudar((x) => ({ ...x, rot: (x.rot + 15) % 360 }))}>+15°</button>
                <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => onMudar((x) => ({ ...x, rot: (x.rot + 90) % 360 }))}>90°</button>
              </div>
            </div>
          )}

          {formaLivre && (
            <div style={{ display: 'grid', gap: 4 }}>
              <span style={rotuloCampo}>Cor</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {CORES_FORMA.map((c) => (
                  <button key={c} onClick={() => onMudar((x) => ({ ...x, cor: c }))} title={c}
                    style={{ width: 30, height: 30, borderRadius: 999, background: c, cursor: 'pointer', border: corDoItem(it) === c ? `3px solid ${T1}` : `1px solid ${BORDA_FORTE}` }} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {mesa && podeEditar && (
        <div style={{ display: 'grid', gap: 4 }}>
          <span style={rotuloCampo}>Lugares</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => onMudar((x) => comLugares(x, (x.lugares ?? 1) - 1))}>−</button>
            <span style={{ fontSize: 18, fontWeight: 600, minWidth: 28, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{it.lugares}</span>
            <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => onMudar((x) => comLugares(x, (x.lugares ?? 0) + 1))}>+</button>
          </div>
        </div>
      )}

      {temLugares(it) && (
        <div style={{ display: 'grid', gap: 6 }}>
          <span style={rotuloCampo}>{it.tipo === 'cadeira' ? 'Quem senta' : 'Quem senta em cada lugar'}</span>
          <div style={{ display: 'grid', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
            {(it.convidados ?? []).map((c, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {it.tipo !== 'cadeira' && <span style={{ fontSize: 13, color: T3, minWidth: 20, textAlign: 'right' }}>{i + 1}</span>}
                <input style={{ ...campoNP, minHeight: 38, padding: '6px 10px' }} value={c} readOnly={so} placeholder={so ? '' : 'Nome'}
                  onChange={(e) => onMudar((x) => {
                    const lista = [...(x.convidados ?? [])]; lista[i] = e.target.value.slice(0, 80); return { ...x, convidados: lista };
                  })} />
              </div>
            ))}
          </div>
        </div>
      )}

      {podeEditar && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button style={{ ...bt(T2), minHeight: 38 }} onClick={onDuplicar}><i className="fa-solid fa-clone" />Duplicar</button>
          <button style={{ ...bt(MARCA), minHeight: 38 }} onClick={onApagar}><i className="fa-solid fa-trash" />Apagar</button>
        </div>
      )}
    </div>
  );
}

const rotuloCampo: React.CSSProperties = { fontSize: 13, color: T2 };

// ── Base: a planta da loja copiada do Opa ────────────────────────────────────

/** Cinzas neutros (como o Opa "sem nada"): só a estrutura, sem cor de departamento. */
const VISUAL_BASE: Record<TipoBase, { fill: string; op: number; stroke: string; tracejado?: boolean }> = {
  area:     { fill: '#64748B', op: 0.06, stroke: '#94A3B8' },
  lugar:    { fill: '#94A3B8', op: 0.12, stroke: '#94A3B8' },
  parede:   { fill: '#475569', op: 1,    stroke: '#475569' },
  porta:    { fill: '#D97706', op: 0.85, stroke: '#B45309' },
  janela:   { fill: '#0EA5E9', op: 0.6,  stroke: '#0284C7' },
  corredor: { fill: '#94A3B8', op: 0.08, stroke: '#94A3B8', tracejado: true },
  escada:   { fill: '#94A3B8', op: 0.3,  stroke: '#64748B' },
};

/** A planta da loja no fundo: não dá para clicar nem arrastar (as mesas ficam por cima). */
function DesenhoBase({ base, largura, comprimento }: { base: BasePlanta; largura: number; comprimento: number }) {
  return (
    <g pointerEvents="none">
      {base.pecas.map((p, i) => {
        const x = (p.x / 100) * largura, y = (p.y / 100) * comprimento;
        const w = (p.w / 100) * largura, h = (p.h / 100) * comprimento;
        const v = VISUAL_BASE[p.tipo];
        const fill = p.tipo === 'area' && p.cor ? p.cor : v.fill;
        const traco = { fill, fillOpacity: v.op, stroke: v.stroke, strokeWidth: 1, vectorEffect: 'non-scaling-stroke' as const, strokeDasharray: v.tracejado ? '5 4' : undefined };
        const fonte = Math.max(0.3, Math.min(0.55, h * 0.25, w * 0.18));
        return (
          <g key={i}>
            <svg x={x} y={y} width={w} height={h} viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
              {p.forma === 'circulo' ? <ellipse cx={50} cy={50} rx={50} ry={50} {...traco} /> : <polygon points={pontosDaForma(p.forma as Forma, p.pontos)} {...traco} />}
            </svg>
            {p.nome && p.tipo === 'area' && (
              <text x={x + 0.3} y={y + 0.3 + fonte} fontSize={fonte} fill="#64748B" style={{ fontWeight: 700, letterSpacing: 0.02 }}>{p.nome.toUpperCase()}</text>
            )}
            {p.nome && p.tipo === 'lugar' && (
              <text x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central" fontSize={fonte} fill="#64748B">{p.nome}</text>
            )}
          </g>
        );
      })}
    </g>
  );
}

interface DadosOpa {
  andares: { id: string; nome: string; ordem: number; ativo: boolean; blocos: Parameters<typeof baseDoOpa>[0]['blocos'] }[];
  posicoes: { local_id: string; andar_id: string; x: number; y: number; w: number; h: number; forma?: string; pontos?: { x: number; y: number }[] | null }[];
  locais: { id: string; nome: string; setor?: string | null }[];
}

/** Tamanho do salão + "começar com a planta da loja (Opa)". */
function PainelSalao({ planta, onSalao, onBase }: {
  planta: Planta; onSalao: (largura: number, comprimento: number) => void; onBase: (base: BasePlanta | null, largura: number) => void;
}) {
  const { largura, comprimento } = planta.salao;
  const [opa, setOpa] = useState<DadosOpa | null>(null);
  const [andarId, setAndarId] = useState('');
  const [larguraLoja, setLarguraLoja] = useState(40);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const vazia = !planta.base && planta.itens.length === 0;

  const abrirOpa = async () => {
    setCarregando(true); setErro(null);
    try {
      const r = await fetch('/api/opa/mapa', { headers: await authHeaders() });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Não consegui abrir o mapa do Opa.');
      const andares = (j.andares as DadosOpa['andares']).filter((a) => a.ativo !== false);
      if (!andares.length) throw new Error('O mapa do Opa ainda não tem andar desenhado.');
      setOpa({ andares, posicoes: j.posicoes ?? [], locais: j.locais ?? [] });
      setAndarId(andares[0].id);
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não consegui abrir o mapa do Opa.'); }
    finally { setCarregando(false); }
  };

  const aplicar = () => {
    if (!opa) return;
    const andar = opa.andares.find((a) => a.id === andarId);
    if (!andar) return;
    const nomes = mapaNomesLocais(opa.locais.map((l) => ({ id: l.id, nome: l.nome, setor: l.setor ?? null })) as Parameters<typeof mapaNomesLocais>[0]);
    const lugares = opa.posicoes.filter((p) => p.andar_id === andar.id).map((p) => ({ ...p, nome: nomes[p.local_id] || 'Lugar' }));
    onBase(baseDoOpa(andar, lugares), larguraLoja);
    setOpa(null);
  };

  return (
    <section style={{ display: 'grid', gap: 10 }}>
      <h3 style={tituloPainel}>Salão</h3>

      {planta.base ? (
        <>
          <div style={{ fontSize: 14, color: T2 }}>Base: planta da loja · <b style={{ color: T1 }}>{planta.base.origem}</b> (cópia do Opa)</div>
          <CampoNumero rotulo="Largura real da loja (m)" valor={largura} min={5} max={300}
            onChange={(v) => onSalao(v, arred(v * PROPORCAO_OPA))} />
          <div style={{ fontSize: 12.5, color: T3 }}>O comprimento acompanha ({fmtM(comprimento)}). Meça ou estime a largura para as mesas ficarem no tamanho certo.</div>
        </>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <CampoNumero rotulo="Largura (m)" valor={largura} min={3} max={300} onChange={(v) => onSalao(v, comprimento)} />
          <CampoNumero rotulo="Comprimento (m)" valor={comprimento} min={3} max={300} onChange={(v) => onSalao(largura, v)} />
        </div>
      )}

      {opa ? (
        <div style={{ display: 'grid', gap: 8, padding: 10, borderRadius: 12, background: SUP2 }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span style={rotuloCampo}>Andar do Opa</span>
            <select style={{ ...campoNP, minHeight: 38 }} value={andarId} onChange={(e) => setAndarId(e.target.value)}>
              {opa.andares.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          <CampoNumero rotulo="Largura real da loja (m)" valor={larguraLoja} min={5} max={300} onChange={setLarguraLoja} />
          {planta.base && <div style={{ fontSize: 12.5, color: T3 }}>Troca a base atual. Mesas e nomes continuam.</div>}
          <div style={{ display: 'flex', gap: 6 }}>
            <button style={{ ...bt(MARCA, true), minHeight: 38 }} onClick={aplicar}>Usar esta planta</button>
            <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => setOpa(null)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button style={{ ...(vazia ? bt(MARCA, true) : bt(T2)), minHeight: 38 }} onClick={abrirOpa} disabled={carregando}>
            <i className="fa-solid fa-map" />{carregando ? 'Abrindo…' : planta.base ? 'Trocar o andar' : 'Usar a planta da loja (Opa)'}
          </button>
          {planta.base && <button style={{ ...bt(T2), minHeight: 38 }} onClick={() => onBase(null, largura)}>Tirar a base</button>}
        </div>
      )}
      {vazia && !opa && <div style={{ fontSize: 12.5, color: T3 }}>Traz as áreas, paredes, portas e salas do mapa do Opa, sem os Opas. Depois é só pôr as mesas por cima.</div>}
      {erro && <div style={{ fontSize: 13, color: MARCA }}>{erro}</div>}
    </section>
  );
}

/** Campo de número que só grava quando o valor é válido (deixa a pessoa apagar e digitar de novo). */
function CampoNumero({ rotulo, valor, min, max, passo = 1, onChange }: {
  rotulo: string; valor: number; min: number; max: number; passo?: number; onChange: (v: number) => void;
}) {
  const [texto, setTexto] = useState(String(valor).replace('.', ','));
  const [anterior, setAnterior] = useState(valor);
  if (valor !== anterior) { setAnterior(valor); setTexto(String(valor).replace('.', ',')); }   // mudou por fora (arrasto)
  return (
    <label style={{ display: 'grid', gap: 4, flex: 1, minWidth: 0 }}>
      <span style={rotuloCampo}>{rotulo}</span>
      <input style={{ ...campoNP, minHeight: 38, padding: '6px 10px' }} inputMode="decimal" value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          const n = Number(e.target.value.replace(',', '.'));
          if (Number.isFinite(n) && n >= min && n <= max) { const v = Math.round(n / passo) * passo; setAnterior(v); onChange(Math.round(v * 100) / 100); }
        }} />
    </label>
  );
}
