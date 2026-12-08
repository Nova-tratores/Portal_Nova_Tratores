'use client';
// =============================================================================
// Conteúdo, tela nova (07/12/2026, prompt-redesign-conteudo.md, Etapa 1). José: "Faça isso".
// Cabeçalho único + placar clicável + semana em 7 colunas com cartões compactos + vagas do ritmo + faixas das datas
// + arrastar com Desfazer + painel do post (prévia por rede, checklist e UM botão principal com texto).
// Regra de ouro: só apresentação. Toda ação chama as funções que a página já tinha (marcarPostar, regerar,
// apagarDaLinha, trocarPost, gerarNaVaga, novoPost, mover, abrirPost). A tela antiga fica em ?legacy=1.
// =============================================================================
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { REDE, chaveStories, oQueFalta, storiesDe, type Midia, type RedeId, type StatusPost } from '@/lib/marketing/redes/redes';
import { aprovacaoDesligada, faltamDoPost } from '@/lib/marketing/redes/aprovacao';
import type { DataAgro } from '@/lib/marketing/redes/datasAgro';
import { LogoRede } from './LogoRede';
import { ARRASTE } from './GavetaConteudo';
import { MARCA, T1, T2, bt, ic } from './np';

export type PostSemana = {
  id: string; titulo: string; legenda: string | null; redes: RedeId[]; formato: string; midia: Midia; quando: string | null; status: StatusPost
  resultado: Partial<Record<string, { ok: boolean; link?: string | null; erro?: string | null }>>; aprovacoes?: unknown; origem_ref?: string | null
  arte?: { revisao?: { aprovado?: boolean } } | null; criado_por?: string | null
};
type Vaga = { hora: string; stories: boolean };
type Vista = 'semana' | 'lista' | 'mes' | 'status';

const FUSO = 'America/Sao_Paulo';
const diaDe = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO });
const horaDe = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
const somaDias = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const nomeDia = (d: string, op: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...op });
const ehVideo = (u: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(u);

// cores de status (prompt: Ideia amarelo, Rascunho laranja, Pronto azul, Publicado verde, Falhou vermelho), sem cinza
const ST = {
  ideia: { nome: 'Ideia', cor: '#CA8A04' }, rascunho: { nome: 'Rascunho', cor: '#EA580C' }, pronto: { nome: 'Pronto', cor: '#2563EB' },
  publicado: { nome: 'Publicado', cor: '#16A34A' }, falhou: { nome: 'Falhou', cor: '#DC2626' },
} as const;
type K = keyof typeof ST;
export const situacao = (p: Pick<PostSemana, 'status' | 'quando'>): K =>
  p.status === 'erro' ? 'falhou' : p.status === 'publicado' || p.status === 'parcial' ? 'publicado'
    : p.status === 'pronto' || p.status === 'agendado' ? 'pronto' : p.quando ? 'rascunho' : 'ideia';
const ehStory = (p: PostSemana) => p.formato === 'story' || (!p.redes.length && storiesDe(p.midia).length > 0);
const arteDe = (p: PostSemana) => [p.midia?.feed, p.midia?.vertical, p.midia?.video].find(Boolean) as string | undefined;
// ritmo da semana (o mesmo do quadro antigo): seg carrossel, qua oferta, sex dica
const RITMO: Record<number, string> = { 1: 'Carrossel', 3: 'Oferta Mahindra', 5: 'Dica' };
const CREME = '#FBF7F1', BORDA = '#EADFD2';

export default function SemanaConteudo<T extends PostSemana>(p: {
  posts: T[]; semana: string; onSemana: (seg: string) => void; datas: DataAgro[]; podeEditar: boolean; largo: boolean
  metaFeed: string[]; metaStories: string[]; gerandoVaga: string[]; regerando: Record<string, string>
  abrir: (x: T) => void; aprovar: (x: T) => void; regerar: (lista: T[]) => void; naoPostar: (x: T) => void; trocar: (x: T, dia: string) => void
  gerarVaga: (dia: string, v: Vaga) => void; doZero: (dia: string, v?: Vaga | null) => void; comIA: (dia?: string) => void; criarData: (x: DataAgro) => void
  mover: (id: string, dia: string) => Promise<void>; abrirMes: () => void; storyPronto: (dia: string) => ReactNode; irDatas: () => void
  soltarGaveta?: (item: { tipo: 'ideia' | 'estoque'; id: string }, dia: string) => void   // Etapa 2: item da gaveta solto num dia
  ideias: T[]                                  // Etapa 3: coluna Ideia do quadro de Status
  apagar: (x: T) => Promise<void>              // Etapa 4: "Não postar" com Desfazer (apaga depois de 6 s, sem perguntar)
}) {
  const H = hoje();
  // Etapa 4: "Não postar" some na hora e só apaga de verdade depois de 6 s (o toast tem Desfazer); seleção em lote
  const [oculto, setOculto] = useState<string[]>([]);
  const [lote, setLote] = useState(false); const [marcados, setMarcados] = useState<string[]>([]);
  const [tour, setTour] = useState(-1);
  useEffect(() => { try { if (!localStorage.getItem('nt-conteudo-tour-v1')) setTour(0); } catch { /* sem armazenamento: sem tour */ } }, []);   // eslint-disable-line react-hooks/set-state-in-effect
  const fimTour = () => { setTour(-1); try { localStorage.setItem('nt-conteudo-tour-v1', '1'); } catch { /* ok */ } };
  // estado da visão e filtros na URL (?view=semana&rede=instagram&tipo=story&st=pronto&q=...) para dar para compartilhar
  const [vista, setVista] = useState<Vista>('semana');
  const [rede, setRede] = useState(''); const [tipo, setTipo] = useState(''); const [st, setSt] = useState(''); const [q, setQ] = useState('');
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    /* eslint-disable react-hooks/set-state-in-effect */
    const v = u.get('view');
    setVista(v === 'lista' || v === 'mes' || v === 'status' ? v : !v && !p.largo ? 'lista' : 'semana');
    setRede(u.get('rede') || ''); setTipo(u.get('tipo') || ''); setSt(u.get('st') || ''); setQ(u.get('q') || '');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [p.largo]);
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    for (const [k, v] of [['view', vista === 'semana' && p.largo ? '' : vista], ['rede', rede], ['tipo', tipo], ['st', st], ['q', q]] as const) if (v) u.set(k, v); else u.delete(k);
    const s = u.toString(); const destino = `${window.location.pathname}${s ? `?${s}` : ''}`;
    if (destino !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, '', destino);
  }, [vista, rede, tipo, st, q, p.largo]);

  const [sel, setSel] = useState<T | null>(null);
  const [aba, setAba] = useState('');   // rede aberta na prévia do painel
  const [menu, setMenu] = useState<'' | 'criar' | 'mais' | 'post' | 'ritmo'>('');
  const [toast, setToast] = useState<{ txt: string; desfazer?: () => void } | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { if (sel) { const novo = p.posts.find((x) => x.id === sel.id); if (novo !== sel) setSel(novo || null); } }, [p.posts, sel]);   // eslint-disable-line react-hooks/set-state-in-effect
  const [arrasta, setArrasta] = useState<string | null>(null); const [alvo, setAlvo] = useState<string | null>(null);

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => somaDias(p.semana, i)), [p.semana]);
  const vivos = useMemo(() => p.posts.filter((x) => !oculto.includes(x.id)), [p.posts, oculto]);
  const daSemana = useMemo(() => vivos.filter((x) => x.quando && diaDe(x.quando) >= p.semana && diaDe(x.quando) <= somaDias(p.semana, 6)
    && !(x.status === 'ideia' && diaDe(x.quando) < H)), [vivos, p.semana, H]);
  const passa = (x: T) => (!rede || x.redes.includes(rede as RedeId) || (rede.endsWith('_stories') && storiesDe(x.midia).some((s) => chaveStories(s) === rede)))
    && (!tipo || (tipo === 'story' ? ehStory(x) : tipo === 'video' ? !!x.midia?.video : tipo === 'carrossel' ? x.formato === 'carrossel' : !ehStory(x)))
    && (!st || (st === 'aprovar' ? situacao(x) === 'rascunho' : situacao(x) === st))
    && (!q || `${x.titulo} ${x.legenda || ''}`.toLowerCase().includes(q.toLowerCase()));
  const visiveis = daSemana.filter(passa);
  const conta = (k: K) => daSemana.filter((x) => situacao(x) === k).length;

  // placar
  const paraAprovar = daSemana.filter((x) => situacao(x) === 'rascunho' && x.quando! >= new Date().toISOString()).length;
  const agendados = conta('pronto');
  const datasSemPost = p.datas.filter((d) => !p.posts.some((x) => x.quando && diaDe(x.quando) === d.d));
  const urgente = datasSemPost.some((d) => (new Date(`${d.d}T12:00:00Z`).getTime() - new Date(`${H}T12:00:00Z`).getTime()) / 864e5 < 14);
  const nFeed = daSemana.filter((x) => !ehStory(x)).length, nStory = daSemana.filter(ehStory).length;
  const metaF = 7 * p.metaFeed.length, metaS = 7 * p.metaStories.length;

  const doDia = (d: string) => visiveis.filter((x) => diaDe(x.quando!) === d).sort((a, b) => a.quando!.localeCompare(b.quando!));
  const vagasDo = (d: string): Vaga[] => {
    if (d < H || st || q) return [];
    const todos = daSemana.filter((x) => diaDe(x.quando!) === d);
    const f = todos.filter((x) => !ehStory(x)).length, s = todos.filter(ehStory).length;
    return [...p.metaFeed.slice(f).map((h) => ({ hora: h, stories: false })), ...p.metaStories.slice(s).map((h) => ({ hora: h, stories: true }))]
      .filter((v) => !tipo || (tipo === 'story') === v.stories);
  };
  const datasDo = (d: string) => p.datas.filter((x) => x.d === d || (x.ate && x.d <= d && x.ate >= d));
  const conflito = (x: T) => daSemana.some((y) => y.id !== x.id && y.quando === x.quando && y.redes.some((r) => x.redes.includes(r)));

  // Etapa 4: Desfazer em vez de "tem certeza?". Some na hora; apaga de verdade se ninguém desfizer em 6 s.
  function naoPostarComDesfazer(lista: T[]) {
    if (!lista.length) return;
    const ids = lista.map((x) => x.id);
    setOculto((o) => [...o, ...ids]); setSel(null);
    const timer = setTimeout(() => { for (const x of lista) p.apagar(x).finally(() => setOculto((o) => o.filter((i) => i !== x.id))); }, 6000);
    setToast({ txt: lista.length === 1 ? `"${lista[0].titulo.slice(0, 40)}" saiu do calendário` : `${lista.length} posts saíram do calendário`,
      desfazer: () => { clearTimeout(timer); setOculto((o) => o.filter((i) => !ids.includes(i))); setToast(null); } });
  }
  // quadro de Status: arrastar entre colunas muda a situação (só o que a tela antiga já fazia)
  function mudarSituacao(x: T, para: K) {
    const de = situacao(x);
    if (de === para) return;
    if (de === 'rascunho' && para === 'pronto') {
      if (!aprovacaoDesligada() && x.aprovacoes !== undefined && faltamDoPost(x) > 0) { setToast({ txt: `Falta${faltamDoPost(x) > 1 ? 'm' : ''} ${faltamDoPost(x)} aprovação para ficar Pronto. Abra o post para aprovar.` }); return; }
      p.aprovar(x); setToast({ txt: 'Pronto: vai sair no horário' }); return;
    }
    if (de === 'pronto' && para === 'rascunho') { p.aprovar(x); setToast({ txt: 'Voltou para rascunho' }); return; }
    if (de === 'ideia' && para === 'rascunho') { p.abrir(x); return; }   // precisa escolher o dia
    setToast({ txt: 'Essa mudança não dá para fazer arrastando. Abra o post.' });
  }
  const marcadosL = () => vivos.filter((x) => marcados.includes(x.id));
  const loteAprovar = () => { const l = marcadosL().filter((x) => situacao(x) === 'rascunho'); for (const x of l) p.aprovar(x); setToast({ txt: `${l.length} aprovado(s)` }); setMarcados([]); };
  const loteMover = async (d: string) => { const l = marcadosL().filter((x) => x.quando && x.status !== 'publicado'); for (const x of l) await p.mover(x.id, d); setToast({ txt: `${l.length} movido(s) para ${nomeDia(d, { day: '2-digit', month: '2-digit' })}` }); setMarcados([]); };
  // atalhos: N novo post, ←/→ semana, T hoje, / busca
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvoT = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(alvoT?.tagName) || alvoT?.isContentEditable || sel || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') { if (p.podeEditar) { e.preventDefault(); p.comIA(); } }
      else if (e.key === 'ArrowLeft') p.onSemana(somaDias(p.semana, vista === 'mes' ? -28 : -7));
      else if (e.key === 'ArrowRight') p.onSemana(somaDias(p.semana, vista === 'mes' ? 35 : 7));
      else if (e.key === 't' || e.key === 'T') p.onSemana(somaDias(H, -((new Date(`${H}T12:00:00Z`).getUTCDay() + 6) % 7)));
      else if (e.key === '/') { e.preventDefault(); document.getElementById('busca-conteudo')?.focus(); }
    };
    window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla);
  }, [p, sel, vista, H]);

  async function soltar(d: string) {
    const id = arrasta; setArrasta(null); setAlvo(null);
    const x = p.posts.find((y) => y.id === id);
    if (!x?.quando || diaDe(x.quando) === d || d < H) return;
    const antes = diaDe(x.quando);
    await p.mover(x.id, d);
    setToast({ txt: `Movido para ${nomeDia(d, { weekday: 'long' })} ${horaDe(x.quando)}`, desfazer: () => { p.mover(x.id, antes); setToast(null); } });
  }

  // ---------- peças ----------
  const pilula = (on: boolean, cor = MARCA): React.CSSProperties => ({ font: 'inherit', fontSize: 13.5, fontWeight: 600, minHeight: 40, padding: '6px 14px', borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${on ? cor : BORDA}`, background: on ? cor : '#fff', color: on ? '#fff' : T1, display: 'inline-flex', alignItems: 'center', gap: 6 });
  const seletor = (val: string, set: (v: string) => void, ops: [string, string][], rot: string) => (
    <select aria-label={rot} value={val} onChange={(e) => set(e.target.value)} style={{ font: 'inherit', fontSize: 13.5, minHeight: 40, padding: '6px 10px', borderRadius: 10, border: `1px solid ${BORDA}`, background: '#fff', color: T1 }}>
      {ops.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
    </select>
  );
  const cartao = (x: T) => {
    const s = ST[situacao(x)], a = arteDe(x), solto = x.status !== 'publicado' && x.status !== 'parcial' && (!x.quando || diaDe(x.quando) >= H) && p.podeEditar && !lote;
    const gerando = !!p.regerando[x.id], marcado = marcados.includes(x.id);
    return (
      <button key={x.id} type="button" draggable={solto} onDragStart={() => setArrasta(x.id)} onDragEnd={() => { setArrasta(null); setAlvo(null); }}
        onClick={() => (lote ? setMarcados((m) => (marcado ? m.filter((i) => i !== x.id) : [...m, x.id])) : setSel(x))} aria-pressed={lote ? marcado : undefined}
        title={`${x.titulo} · ${s.nome}`}
        style={{ display: 'flex', gap: 8, width: '100%', textAlign: 'left', font: 'inherit', padding: 6, borderRadius: 12, border: `${marcado ? 2 : 1}px solid ${marcado ? MARCA : situacao(x) === 'falhou' ? ST.falhou.cor : BORDA}`,
          background: situacao(x) === 'falhou' ? '#FEF2F2' : '#fff', cursor: solto ? 'grab' : 'pointer', color: T1, opacity: arrasta === x.id ? 0.4 : 1, minHeight: 44 }}>
        {lote && <span style={{ width: 20, height: 20, flex: 'none', borderRadius: 6, border: `2px solid ${MARCA}`, background: marcado ? MARCA : '#fff', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 11 }}>{marcado && ic('fa-check')}</span>}
        <span style={{ width: 38, height: 48, flex: 'none', borderRadius: 7, overflow: 'hidden', background: CREME, display: 'grid', placeItems: 'center', color: s.cor }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {a && !ehVideo(a) ? <img src={a} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : ic(a ? 'fa-film' : ehStory(x) ? 'fa-mobile-screen' : 'fa-image')}
        </span>
        <span style={{ display: 'grid', gap: 3, minWidth: 0, flex: 1, alignContent: 'start' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700 }}>
            <span title={s.nome} style={{ width: 9, height: 9, borderRadius: 99, background: s.cor, flex: 'none' }} />
            {x.quando ? (vista === 'status' ? `${diaDe(x.quando).slice(8, 10)}/${diaDe(x.quando).slice(5, 7)} ${horaDe(x.quando)}` : horaDe(x.quando)) : 'sem dia'}{ehStory(x) && <span style={{ color: '#C13584', fontWeight: 600 }}>· story</span>}
            {x.criado_por && <span title={`Criado por ${x.criado_por}`} style={{ marginLeft: 'auto', fontSize: 10, fontWeight: 700, color: T2 }}>{x.criado_por.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>}
            {conflito(x) && <span title="Outro post da mesma rede na mesma hora" style={{ color: ST.rascunho.cor }}>{ic('fa-triangle-exclamation')}</span>}
            {gerando && <span style={{ color: ST.pronto.cor }}>{ic('fa-spinner fa-spin')}</span>}
          </span>
          <span style={{ fontSize: 12.5, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{x.titulo}</span>
          <span style={{ display: 'inline-flex', gap: 2 }}>{x.redes.map((r) => <LogoRede key={r} id={r} tam={12} />)}{storiesDe(x.midia).map((r) => <LogoRede key={`s${r}`} id={r} tam={12} />)}</span>
        </span>
      </button>
    );
  };
  const vagaC = (d: string, v: Vaga) => {
    const nome = v.stories ? 'Story do estoque' : RITMO[new Date(`${d}T12:00:00Z`).getUTCDay()] || 'Feed Mahindra';
    const vai = p.gerandoVaga.includes(`${d} ${v.hora} ${v.stories}`);
    return (
      <div key={`v${d}${v.hora}${v.stories}`} style={{ display: 'grid', gap: 6, padding: 8, borderRadius: 12, border: `1.5px dashed ${BORDA}`, background: CREME }}>
        <span style={{ fontSize: 12, color: T2 }}><b style={{ color: T1 }}>{v.hora}</b> · {nome}</span>
        {p.podeEditar && (
          <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" disabled={vai} onClick={() => p.gerarVaga(d, v)} style={{ ...bt(MARCA, true), minHeight: 32, fontSize: 12, padding: '2px 10px' }}>{ic(vai ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles')}{vai ? 'Gerando…' : 'Com IA'}</button>
            <button type="button" disabled={vai} onClick={() => p.doZero(d, v)} style={{ ...bt(T1), minHeight: 32, fontSize: 12, padding: '2px 10px' }}>{ic('fa-plus')}Do zero</button>
          </span>
        )}
      </div>
    );
  };
  const faixa = (x: DataAgro, d: string) => {
    const tem = p.posts.some((y) => y.quando && diaDe(y.quando) === d);
    const cor = tem ? ST.publicado.cor : MARCA;
    return (
      <button key={`f${x.nome}`} type="button" onClick={() => p.criarData(x)} title={x.ideia}
        style={{ font: 'inherit', textAlign: 'left', fontSize: 12, fontWeight: 600, padding: '6px 8px', borderRadius: 10, cursor: 'pointer', border: 'none', color: tem ? cor : '#fff', background: tem ? `color-mix(in srgb, ${cor} 12%, #fff)` : cor }}>
        {ic(x.evento ? 'fa-flag' : 'fa-wheat-awn')} {x.nome}{!tem && <span style={{ display: 'block', fontWeight: 500, opacity: 0.9 }}>+ criar post</span>}
      </button>
    );
  };
  const coluna = (d: string) => {
    const ps = doDia(d), vs = vagasDo(d), ds = datasDo(d), eHoje = d === H, foi = d < H;
    return (
      <div key={d} onDragOver={(e) => { if (!foi && (arrasta || e.dataTransfer.types.includes(ARRASTE))) { e.preventDefault(); setAlvo(d); } }} onDragLeave={() => setAlvo((a) => (a === d ? null : a))}
        onDrop={(e) => { e.preventDefault(); if (arrasta) { soltar(d); return; } setAlvo(null); const g = e.dataTransfer.getData(ARRASTE); if (g && !foi && p.soltarGaveta) try { p.soltarGaveta(JSON.parse(g), d); } catch { /* arrasto de fora */ } }}
        style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, padding: 6, borderRadius: 14, minHeight: 220,
          background: alvo === d ? 'color-mix(in srgb, #16A34A 10%, #fff)' : eHoje ? 'color-mix(in srgb, #D7262C 5%, #fff)' : foi ? CREME : '#fff',
          border: `${eHoje ? 2 : 1}px solid ${alvo === d ? '#16A34A' : eHoje ? MARCA : BORDA}` }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '2px 4px', color: eHoje ? MARCA : T1 }}>
          <b style={{ fontSize: 12, letterSpacing: 0.6 }}>{nomeDia(d, { weekday: 'short' }).replace('.', '').toUpperCase()}</b>
          <b style={{ fontSize: 20 }}>{d.slice(8, 10)}</b>{eHoje && <span style={{ fontSize: 11, fontWeight: 700 }}>HOJE</span>}
        </span>
        {ds.map((x) => faixa(x, d))}
        {[...ps.map((x) => ({ h: horaDe(x.quando!), el: cartao(x) })), ...vs.map((v) => ({ h: v.hora, el: vagaC(d, v) }))]
          .sort((a, b) => a.h.localeCompare(b.h)).map((o) => o.el)}
        {!ps.length && !vs.length && !foi && <span style={{ fontSize: 12, color: T2, padding: 4 }}>Nada neste dia. Arraste uma ideia da gaveta ou use + Criar.</span>}
      </div>
    );
  };

  // ---------- painel do post ----------
  const painel = (x: T) => {
    const k = situacao(x), s = ST[k];
    const destinos = [...x.redes.map((r) => ({ k: r as string, nome: REDE[r]?.nome || r, rede: r })), ...storiesDe(x.midia).map((r) => ({ k: chaveStories(r) as string, nome: `Stories do ${REDE[r].nome}`, rede: r }))];
    const d = destinos.find((y) => y.k === aba) || destinos[0];
    const arte = !d ? arteDe(x) : d.k.endsWith('_stories') ? x.midia?.vertical || arteDe(x) : REDE[d.rede as RedeId]?.soVideo ? x.midia?.video : x.midia?.feed || arteDe(x);
    const falta = oQueFalta(x);
    const aprovLigada = !aprovacaoDesligada() && x.aprovacoes !== undefined;
    const nAprov = aprovLigada ? faltamDoPost(x) : 0;
    const link = Object.values(x.resultado || {}).find((r) => r?.link)?.link;
    const principal = k === 'ideia' ? { t: 'Escolher dia', i: 'fa-calendar-plus', f: () => p.abrir(x) }
      : k === 'rascunho' ? { t: 'Aprovar', i: 'fa-check', f: () => { p.aprovar(x); setToast({ txt: 'Aprovado: vai sair no horário' }); } }
      : k === 'pronto' ? { t: `Agendado · sai às ${horaDe(x.quando!)}`, i: 'fa-clock', f: () => p.abrir(x) }
      : k === 'falhou' ? { t: 'Falhou: tentar de novo', i: 'fa-rotate', f: () => p.abrir(x) }
      : { t: 'Ver resultado', i: 'fa-chart-line', f: () => (link ? window.open(link, '_blank') : p.abrir(x)) };
    const passou = !!x.quando && diaDe(x.quando) < H;
    const item = (t: string, i: string, f: () => void, cor = T1) => <button type="button" onClick={() => { setMenu(''); f(); }} style={{ ...bt(cor), justifyContent: 'flex-start', width: '100%', minHeight: 44 }}>{ic(i)}{t}</button>;
    return (
      <div role="dialog" aria-modal="true" onClick={() => setSel(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(22,18,14,.4)', display: 'flex', justifyContent: 'flex-end' }}>
        <div onClick={(e) => e.stopPropagation()} className="np-entra" style={{ width: p.largo ? 'min(460px, 100%)' : '100%', height: '100%', overflowY: 'auto', background: '#fff', color: T1, padding: 20, display: 'grid', gap: 16, alignContent: 'start' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gap: 4, flex: 1 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: s.cor }}><span style={{ width: 9, height: 9, borderRadius: 99, background: s.cor }} />{s.nome.toUpperCase()}
                {x.quando && <span style={{ color: T2, fontWeight: 500 }}>· {nomeDia(diaDe(x.quando), { weekday: 'long', day: '2-digit', month: '2-digit' })} {horaDe(x.quando)}</span>}</span>
              <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>{x.titulo}</span>
            </div>
            <button type="button" aria-label="Fechar" onClick={() => setSel(null)} style={{ ...bt(T1), minHeight: 44 }}>{ic('fa-xmark')}</button>
          </div>
          {destinos.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {destinos.map((y) => <button key={y.k} type="button" onClick={() => setAba(y.k)} style={pilula((d?.k || '') === y.k, T1)}><LogoRede id={y.rede as RedeId} tam={14} />{y.nome}</button>)}
            </div>
          )}
          {/* prévia "no celular" */}
          <div style={{ display: 'grid', justifyItems: 'center' }}>
            <div style={{ width: 260, borderRadius: 28, border: '8px solid #1d1714', overflow: 'hidden', background: '#fff' }}>
              <div style={{ aspectRatio: d?.k.endsWith('_stories') || (d && REDE[d.rede as RedeId]?.soVideo) ? '9 / 16' : '4 / 5', background: CREME, display: 'grid', placeItems: 'center' }}>
                {arte ? (ehVideo(arte)
                  // eslint-disable-next-line jsx-a11y/media-has-caption
                  ? <video src={arte} muted playsInline controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={arte} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />) : <span style={{ color: T2, fontSize: 13 }}>{ic('fa-image')} Sem arte ainda</span>}
              </div>
              {!d?.k.endsWith('_stories') && x.legenda && <p style={{ margin: 0, padding: 10, fontSize: 12, lineHeight: 1.4, maxHeight: 96, overflow: 'hidden' }}>{x.legenda}</p>}
            </div>
          </div>
          {/* o botão principal (um só, com texto) */}
          {p.podeEditar && !passou && <button type="button" onClick={principal.f} style={{ ...bt(k === 'pronto' ? ST.pronto.cor : MARCA, true), justifyContent: 'center', minHeight: 52, fontSize: 16 }}>{ic(principal.i)}{principal.t}</button>}
          {k === 'pronto' && p.podeEditar && <button type="button" onClick={() => p.aprovar(x)} style={{ ...bt(T1), justifyContent: 'center', minHeight: 44 }}>{ic('fa-rotate-left')}Voltar para rascunho</button>}
          {aprovLigada && nAprov > 0 && <span style={{ fontSize: 13.5, color: ST.rascunho.cor }}>{ic('fa-user-clock')} Precisa de {nAprov} aprovaç{nAprov > 1 ? 'ões' : 'ão'} para sair (abra o post para aprovar).</span>}
          {/* status por rede */}
          {destinos.length > 0 && (
            <div style={{ display: 'grid', gap: 6 }}>
              <b style={{ fontSize: 13 }}>Onde sai</b>
              {destinos.map((y) => { const r = x.resultado?.[y.k]; return (
                <span key={y.k} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5 }}><LogoRede id={y.rede as RedeId} tam={16} />{y.nome}
                  <span style={{ marginLeft: 'auto', fontWeight: 600, color: r?.ok ? ST.publicado.cor : r?.erro ? ST.falhou.cor : s.cor }}>{r?.ok ? 'Saiu' : r?.erro ? 'Falhou' : s.nome}</span></span>
              ); })}
            </div>
          )}
          {/* checklist de prontidão */}
          <div style={{ display: 'grid', gap: 6 }}>
            <b style={{ fontSize: 13 }}>Prontidão</b>
            {falta.length ? falta.map((f) => <span key={f} style={{ fontSize: 13.5, display: 'flex', gap: 8, color: ST.rascunho.cor }}>{ic('fa-circle-exclamation')}Falta: {f}</span>)
              : <span style={{ fontSize: 13.5, color: ST.publicado.cor }}>{ic('fa-circle-check')} Tudo pronto</span>}
          </div>
          {/* ações secundárias, sempre com texto */}
          {p.podeEditar && (
            <div style={{ display: 'grid', gap: 6 }}>
              {item('Editar o post completo', 'fa-pen', () => p.abrir(x))}
              {!passou && k !== 'publicado' && <>
                {item(p.regerando[x.id] ? 'Regerando… (2 a 4 min)' : 'Regerar (texto e imagem novos)', 'fa-rotate', () => { if (!p.regerando[x.id]) p.regerar([x]); })}
                {x.quando && item('Trocar por outro assunto', 'fa-shuffle', () => { setSel(null); p.trocar(x, diaDe(x.quando!)); })}
                {item('Não postar (tira do calendário)', 'fa-xmark', () => naoPostarComDesfazer([x]), MARCA)}
              </>}
            </div>
          )}
        </div>
      </div>
    );
  };

  const filtroSt = (k: K) => <button key={k} type="button" onClick={() => setSt(st === k ? '' : k)} style={{ ...pilula(st === k, ST[k].cor), fontSize: 13 }}>
    <span style={{ width: 8, height: 8, borderRadius: 99, background: st === k ? '#fff' : ST[k].cor }} />{ST[k].nome} {conta(k)}</button>;
  const placar = (n: string | number, rot: string, cor: string, on: boolean, f: () => void, extra?: ReactNode) => (
    <button type="button" onClick={f} style={{ font: 'inherit', textAlign: 'left', display: 'grid', gap: 2, padding: '12px 16px', borderRadius: 16, cursor: 'pointer', minWidth: 0,
      border: `${on ? 2 : 1}px solid ${on ? cor : BORDA}`, background: on ? `color-mix(in srgb, ${cor} 8%, #fff)` : '#fff', color: T1 }}>
      <span style={{ fontSize: 30, fontWeight: 800, lineHeight: 1, color: cor }}>{n}</span><span style={{ fontSize: 13, fontWeight: 600 }}>{rot}</span>{extra}
    </button>
  );
  const barra = (v: number, m: number) => <span style={{ display: 'block', height: 6, borderRadius: 99, background: CREME, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${Math.min(100, (v / Math.max(m, 1)) * 100)}%`, background: ST.publicado.cor }} /></span>;
  const rascunhosSemana = daSemana.filter((x) => situacao(x) === 'rascunho' && x.quando! > new Date().toISOString());

  return (
    <section style={{ display: 'grid', gap: 14, background: '#fff', border: `1px solid ${BORDA}`, borderRadius: 18, padding: 16 }}>
      {/* cabeçalho único */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b style={{ fontSize: 22, marginRight: 6 }}>Conteúdo</b>
        <button type="button" aria-label="Semana anterior" onClick={() => p.onSemana(somaDias(p.semana, -7))} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-chevron-left')}</button>
        <span style={{ fontSize: 15, fontWeight: 600, minWidth: 130, textAlign: 'center' }}>{nomeDia(p.semana, { day: '2-digit', month: 'short' })} a {nomeDia(somaDias(p.semana, 6), { day: '2-digit', month: 'short' })}</span>
        <button type="button" aria-label="Próxima semana" onClick={() => p.onSemana(somaDias(p.semana, 7))} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-chevron-right')}</button>
        <button type="button" onClick={() => p.onSemana(somaDias(H, -((new Date(`${H}T12:00:00Z`).getUTCDay() + 6) % 7)))} style={pilula(false)}>Hoje</button>
        <span style={{ display: 'inline-flex', gap: 4, marginLeft: 'auto' }}>
          <button type="button" onClick={() => setVista('semana')} style={pilula(vista === 'semana', T1)}>{ic('fa-calendar-week')}Semana</button>
          <button type="button" onClick={() => setVista('mes')} style={pilula(vista === 'mes', T1)}>{ic('fa-calendar')}Mês</button>
          <button type="button" onClick={() => setVista('lista')} style={pilula(vista === 'lista', T1)}>{ic('fa-list')}Lista</button>
          <button type="button" onClick={() => setVista('status')} style={pilula(vista === 'status', T1)}>{ic('fa-table-columns')}Status</button>
        </span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input id="busca-conteudo" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar post ( / )" aria-label="Buscar post" style={{ font: 'inherit', fontSize: 14, minHeight: 40, padding: '6px 12px', borderRadius: 10, border: `1px solid ${BORDA}`, flex: '1 1 160px', maxWidth: 260 }} />
        {seletor(rede, setRede, [['', 'Todas as redes'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['instagram_stories', 'Stories do Instagram']], 'Rede')}
        {seletor(tipo, setTipo, [['', 'Todos os tipos'], ['feed', 'Feed'], ['story', 'Stories'], ['carrossel', 'Carrossel'], ['video', 'Vídeo']], 'Tipo')}
        <span style={{ display: 'inline-flex', gap: 6, marginLeft: 'auto', position: 'relative' }}>
          {p.podeEditar && <button type="button" onClick={() => setMenu(menu === 'criar' ? '' : 'criar')} style={{ ...bt(MARCA, true), minHeight: 44, fontSize: 15 }}>{ic('fa-plus')}Criar{ic('fa-chevron-down')}</button>}
          <button type="button" onClick={() => setMenu(menu === 'mais' ? '' : 'mais')} style={{ ...bt(T1), minHeight: 44 }}>{ic('fa-ellipsis')}Mais ações</button>
          {(menu === 'criar' || menu === 'mais') && (
            <div style={{ position: 'absolute', right: 0, top: 50, zIndex: 50, width: 290, display: 'grid', gap: 6, padding: 10, borderRadius: 14, background: '#fff', border: `1px solid ${BORDA}`, boxShadow: '0 12px 30px rgba(40,25,10,.15)' }}>
              {menu === 'criar' ? <>
                <button type="button" onClick={() => { setMenu(''); p.comIA(); }} style={{ ...bt(MARCA, true), justifyContent: 'flex-start', minHeight: 44 }}>{ic('fa-wand-magic-sparkles')}Com IA (máquina, data, tema)</button>
                <button type="button" onClick={() => { setMenu(''); p.doZero(''); }} style={{ ...bt(T1), justifyContent: 'flex-start', minHeight: 44 }}>{ic('fa-pen')}Do zero (formulário completo)</button>
                <span onClick={() => setMenu('')}>{p.storyPronto(H)}</span>
              </> : <>
                <button type="button" disabled={!rascunhosSemana.length} onClick={() => { setMenu(''); if (confirm(`Regerar ${rascunhosSemana.length} rascunho(s) desta semana? Cada um leva 2 a 4 min e usa IA.`)) p.regerar(rascunhosSemana); }} style={{ ...bt(T1), justifyContent: 'flex-start', minHeight: 44 }}>{ic('fa-rotate')}Regerar os rascunhos da semana ({rascunhosSemana.length})</button>
                <button type="button" onClick={() => setMenu('ritmo')} style={{ ...bt(T1), justifyContent: 'flex-start', minHeight: 44 }}>{ic('fa-calendar-week')}Ver o ritmo da semana</button>
                <a href="?legacy=1" style={{ ...bt(T1), justifyContent: 'flex-start', minHeight: 44, textDecoration: 'none' }}>{ic('fa-clock-rotate-left')}Tela antiga</a>
              </>}
            </div>
          )}
        </span>
      </div>

      {/* placar */}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))' }}>
        {placar(paraAprovar, 'Para aprovar', ST.rascunho.cor, st === 'aprovar', () => setSt(st === 'aprovar' ? '' : 'aprovar'))}
        {placar(agendados, 'Agendados', ST.pronto.cor, st === 'pronto', () => setSt(st === 'pronto' ? '' : 'pronto'))}
        {conta('falhou') > 0 && placar(conta('falhou'), 'Falharam: tentar de novo', ST.falhou.cor, st === 'falhou', () => setSt(st === 'falhou' ? '' : 'falhou'))}
        {placar(datasSemPost.length, 'Datas sem post (60 dias)', urgente ? MARCA : ST.ideia.cor, false, p.irDatas)}
        {placar(`${nFeed}/${metaF}`, `Feed · Stories ${nStory}/${metaS}`, ST.publicado.cor, false, () => setSt(''), <span style={{ display: 'grid', gap: 4, marginTop: 4 }}>{barra(nFeed, metaF)}{barra(nStory, metaS)}</span>)}
      </div>

      {/* filtros reais por status + seleção em lote */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {(['ideia', 'rascunho', 'pronto', 'publicado', 'falhou'] as K[]).map(filtroSt)}
        {p.podeEditar && <button type="button" onClick={() => { setLote(!lote); setMarcados([]); }} style={{ ...pilula(lote, T1), marginLeft: 'auto' }}>{ic('fa-square-check')}{lote ? 'Sair da seleção' : 'Selecionar vários'}</button>}
      </div>
      {lote && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: 10, borderRadius: 14, background: CREME, border: `1px solid ${BORDA}` }}>
          <b style={{ fontSize: 14 }}>{marcados.length} selecionado(s)</b>
          <button type="button" disabled={!marcados.length} onClick={loteAprovar} style={{ ...bt(ST.pronto.cor, true), minHeight: 44 }}>{ic('fa-check')}Aprovar</button>
          <label style={{ ...bt(T1), minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 6 }}>{ic('fa-calendar-day')}Mover para
            <input type="date" min={H} disabled={!marcados.length} onChange={(e) => { if (e.target.value) loteMover(e.target.value); e.target.value = ''; }} style={{ font: 'inherit', border: 'none', background: 'transparent' }} /></label>
          <button type="button" disabled={!marcados.length} onClick={() => { naoPostarComDesfazer(marcadosL().filter((x) => x.status !== 'publicado')); setMarcados([]); }} style={{ ...bt(MARCA), minHeight: 44 }}>{ic('fa-xmark')}Não postar</button>
          <span style={{ fontSize: 12.5, color: T2 }}>Toque nos posts para marcar.</span>
        </div>
      )}

      {/* calendário */}
      {vista === 'semana' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(120px, 1fr))', gap: 6, overflowX: 'auto' }}>{dias.map((d) => coluna(d))}</div>
      ) : vista === 'mes' ? (() => {
        // Etapa 3: mês = grade com miniaturas; tocar no dia abre a lista da semana daquele dia
        const mes = somaDias(p.semana, 3).slice(0, 7);
        const ini = somaDias(`${mes}-01`, -((new Date(`${mes}-01T12:00:00Z`).getUTCDay() + 6) % 7));
        const cels = Array.from({ length: 42 }, (_, i) => somaDias(ini, i));
        const doMes = (d: string) => vivos.filter((x) => x.quando && diaDe(x.quando) === d && passa(x) && !(x.status === 'ideia' && d < H));
        const irMes = (n: number) => { const x = new Date(`${mes}-15T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n); const m1 = x.toISOString().slice(0, 7); p.onSemana(somaDias(`${m1}-01`, -((new Date(`${m1}-01T12:00:00Z`).getUTCDay() + 6) % 7) + 7)); };
        return (
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" aria-label="Mês anterior" onClick={() => irMes(-1)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-chevron-left')}</button>
              <b style={{ fontSize: 16, textTransform: 'capitalize', minWidth: 150, textAlign: 'center' }}>{nomeDia(`${mes}-15`, { month: 'long', year: 'numeric' })}</b>
              <button type="button" aria-label="Próximo mês" onClick={() => irMes(1)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-chevron-right')}</button>
              <a href="?ver=ano&legacy=1" style={{ ...bt(T1), minHeight: 40, textDecoration: 'none', marginLeft: 'auto' }}>{ic('fa-calendar-days')}Ano todo</a>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
              {['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].map((n) => <b key={n} style={{ fontSize: 11, textAlign: 'center', color: T2 }}>{n}</b>)}
              {cels.map((d) => {
                const ps = doMes(d), ds = datasDo(d), fora = d.slice(0, 7) !== mes;
                return (
                  <button key={d} type="button" onClick={() => { p.onSemana(somaDias(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7))); setVista(p.largo ? 'semana' : 'lista'); }}
                    style={{ font: 'inherit', textAlign: 'left', display: 'grid', gap: 3, alignContent: 'start', minHeight: 84, padding: 5, borderRadius: 10, cursor: 'pointer', color: T1,
                      border: `${d === H ? 2 : 1}px solid ${d === H ? MARCA : BORDA}`, background: fora ? CREME : '#fff', opacity: fora ? 0.6 : 1 }}>
                    <b style={{ fontSize: 13, color: d === H ? MARCA : T1 }}>{Number(d.slice(8, 10))}</b>
                    {ds.slice(0, 1).map((x) => <span key={x.nome} style={{ fontSize: 10, fontWeight: 700, color: '#fff', background: ps.length ? ST.publicado.cor : MARCA, borderRadius: 5, padding: '1px 4px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{x.nome}</span>)}
                    <span style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                      {ps.slice(0, 3).map((x) => { const a = arteDe(x); return (
                        <span key={x.id} title={x.titulo} style={{ width: 22, height: 28, borderRadius: 4, overflow: 'hidden', background: CREME, border: `2px solid ${ST[situacao(x)].cor}` }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {a && !ehVideo(a) && <img src={a} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                        </span>); })}
                      {ps.length > 3 && <span style={{ fontSize: 11, fontWeight: 700 }}>+{ps.length - 3}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })() : vista === 'status' ? (() => {
        // Etapa 3: quadro por situação; arrastar entre colunas muda a situação (só o que a tela já fazia)
        const base = [...p.ideias.filter((x) => !oculto.includes(x.id)), ...daSemana].filter(passa);
        const cols: K[] = ['ideia', 'rascunho', 'pronto', 'publicado', ...(base.some((x) => situacao(x) === 'falhou') ? ['falhou' as K] : [])];
        return (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols.length}, minmax(200px, 1fr))`, gap: 8, overflowX: 'auto' }}>
            {cols.map((c) => {
              const itens = base.filter((x) => situacao(x) === c).sort((a, b) => (a.quando || '9').localeCompare(b.quando || '9'));
              return (
                <div key={c} onDragOver={(e) => { if (arrasta) { e.preventDefault(); setAlvo(c); } }} onDragLeave={() => setAlvo((a) => (a === c ? null : a))}
                  onDrop={(e) => { e.preventDefault(); const x = [...vivos, ...p.ideias].find((y) => y.id === arrasta); setArrasta(null); setAlvo(null); if (x) mudarSituacao(x, c); }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: 14, minHeight: 260, background: alvo === c ? `color-mix(in srgb, ${ST[c].cor} 10%, #fff)` : CREME, border: `1px solid ${alvo === c ? ST[c].cor : BORDA}` }}>
                  <b style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: ST[c].cor }}><span style={{ width: 10, height: 10, borderRadius: 99, background: ST[c].cor }} />{ST[c].nome} <span style={{ color: T1 }}>{itens.length}</span></b>
                  {itens.map((x) => cartao(x))}
                  {!itens.length && <span style={{ fontSize: 12, color: T2 }}>{c === 'pronto' ? 'Arraste um rascunho aqui para aprovar.' : 'Nada aqui.'}</span>}
                </div>
              );
            })}
          </div>
        );
      })() : (
        <div style={{ display: 'grid', gap: 10 }}>
          {dias.filter((d) => d >= H || doDia(d).length).map((d) => (
            <div key={d} style={{ display: 'grid', gap: 6 }}>
              <b style={{ fontSize: 14, color: d === H ? MARCA : T1, textTransform: 'capitalize' }}>{d === H ? 'Hoje · ' : ''}{nomeDia(d, { weekday: 'long', day: '2-digit', month: '2-digit' })}</b>
              {datasDo(d).map((x) => faixa(x, d))}
              {[...doDia(d).map((x) => ({ h: horaDe(x.quando!), el: cartao(x) })), ...vagasDo(d).map((v) => ({ h: v.hora, el: vagaC(d, v) }))].sort((a, b) => a.h.localeCompare(b.h)).map((o) => o.el)}
            </div>
          ))}
        </div>
      )}

      {sel && painel(sel)}
      {/* Etapa 4: tour de 3 passos no primeiro acesso (guardado no navegador de quem viu) */}
      {tour >= 0 && (() => {
        const passos = [
          ['fa-gauge-high', 'Placar', 'Os números do topo mostram o que precisa de você: posts para aprovar, agendados, datas sem post e a meta da semana. Toque num deles para filtrar.'],
          ['fa-calendar-week', 'Calendário', 'Cada coluna é um dia. Toque num post para ver como fica no celular e aprovar. Arraste para mudar o dia. As caixas tracejadas são as vagas do ritmo: Com IA ou Do zero.'],
          ['fa-box-open', 'Gaveta', 'À direita ficam as ideias, as máquinas do estoque e as datas. Arraste um item para um dia, ou use + Criar. Atalhos: N novo post, ← → semana, T hoje, / buscar.'],
        ];
        const [icone, titulo, texto] = passos[tour];
        return (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(22,18,14,.45)', display: 'grid', placeItems: 'center', padding: 16 }}>
            <div style={{ width: 'min(440px, 100%)', background: '#fff', borderRadius: 20, padding: 22, display: 'grid', gap: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: MARCA }}>PASSO {tour + 1} DE 3</span>
              <b style={{ fontSize: 20 }}><span style={{ color: MARCA, marginRight: 8 }}>{ic(icone)}</span>{titulo}</b>
              <span style={{ fontSize: 15, lineHeight: 1.55 }}>{texto}</span>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" onClick={fimTour} style={{ ...bt(T1), minHeight: 44 }}>Não mostrar de novo</button>
                <button type="button" onClick={() => (tour < 2 ? setTour(tour + 1) : fimTour())} style={{ ...bt(MARCA, true), minHeight: 44 }}>{tour < 2 ? 'Próximo' : 'Entendi'}</button>
              </div>
            </div>
          </div>
        );
      })()}
      {menu === 'ritmo' && (
        <div role="dialog" aria-modal="true" onClick={() => setMenu('')} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(22,18,14,.4)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(520px, 100%)', background: '#fff', borderRadius: 18, padding: 20, display: 'grid', gap: 12 }}>
            <b style={{ fontSize: 18 }}>Ritmo da semana</b>
            {[['Segunda', 'Carrossel de dicas da oficina'], ['Quarta', 'Oferta Mahindra (com a ficha técnica)'], ['Sexta', 'Dica'], ['Todo dia 09:00', 'Feed'], ['Todo dia 10:00 e 17:00', 'Story do estoque'], ['Datas e eventos', 'Foto real da equipe, só a etiqueta']].map(([a, b]) => (
              <span key={a} style={{ display: 'flex', gap: 10, fontSize: 14 }}><b style={{ minWidth: 150 }}>{a}</b>{b}</span>
            ))}
            <span style={{ fontSize: 12.5, color: T2 }}>Por enquanto o ritmo é fixo no robô; mudar por aqui fica para depois.</span>
            <button type="button" onClick={() => setMenu('')} style={{ ...bt(T1), justifySelf: 'end', minHeight: 44 }}>Fechar</button>
          </div>
        </div>
      )}
      {toast && (
        <div role="status" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 1100, display: 'flex', gap: 14, alignItems: 'center', padding: '12px 18px', borderRadius: 14, background: '#1d1714', color: '#fff', fontSize: 14, boxShadow: '0 10px 30px rgba(0,0,0,.25)' }}>
          {toast.txt}{toast.desfazer && <button type="button" onClick={toast.desfazer} style={{ font: 'inherit', fontWeight: 700, color: '#FFB4B4', background: 'none', border: 'none', cursor: 'pointer', minHeight: 36 }}>Desfazer</button>}
        </div>
      )}
    </section>
  );
}
