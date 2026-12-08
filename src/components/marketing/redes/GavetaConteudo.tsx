'use client';
// =============================================================================
// Gaveta do Conteúdo (07/12/2026, prompt-redesign-conteudo.md, Etapa 2; modelo do Later).
// 3 abas: Ideias · Estoque · Datas. Todo item de Ideias e Estoque se ARRASTA para um dia da semana (no celular:
// botão "Agendar" com a data). O estoque só é lido quando a aba abre. Nada de regra nova: guardar ideia = o mesmo
// POST de post sem dia; agendar = PATCH do dia; estoque = o mesmo "Criar post" com a máquina; "Estoque completo" abre o
// componente antigo inteiro (trocar foto, lavoura, conferir fotos, culturas da região).
// =============================================================================
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { oQueFalta, type Midia, type RedeId, type StatusPost } from '@/lib/marketing/redes/redes';
import type { DataAgro } from '@/lib/marketing/redes/datasAgro';
import type { Maq } from './MaquinasEstoque';
import { MARCA, T1, T2, bt, ic } from './np';

export type AbaGaveta = 'ideias' | 'estoque' | 'datas';
export const ARRASTE = 'application/x-nova-gaveta';   // tipo do arrastar (a semana lê e decide o que fazer)
type Ideia = { id: string; titulo: string; redes: RedeId[]; midia: Midia; quando: string | null; status: StatusPost; aprovacoes?: unknown; origem_ref?: string | null; arte?: { revisao?: { aprovado?: boolean } } | null }

const CREME = '#FBF7F1', BORDA = '#EADFD2', AMARELO = '#CA8A04', LARANJA = '#EA580C', VERDE = '#16A34A';
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const faltam = (d: string) => Math.round((new Date(`${d}T12:00:00Z`).getTime() - new Date(`${hoje()}T12:00:00Z`).getTime()) / 864e5);

export default function GavetaConteudo<I extends Ideia>(p: {
  aba: AbaGaveta; onAba: (a: AbaGaveta) => void; aberta: boolean; onAberta: (v: boolean) => void; largo: boolean; podeEditar: boolean
  ideias: I[]; datas: DataAgro[]; temPostNoDia: (d: string) => boolean
  abrirIdeia: (x: I) => void; guardarIdeia: (titulo: string) => Promise<void>; agendar: (id: string, dia: string) => void
  criarEstoque: (chave: string, dia?: string) => void; abrirPost: (id: string) => void
  criarData: (x: DataAgro) => void; detalheData: (x: DataAgro) => void; estoqueCompleto: ReactNode
}) {
  const [nova, setNova] = useState(''); const [guardando, setGuardando] = useState(false);
  const [maqs, setMaqs] = useState<Maq[] | null>(null); const [erroMaq, setErroMaq] = useState('');
  const [soSemPost, setSoSemPost] = useState(false); const [completo, setCompleto] = useState(false);
  const [agendando, setAgendando] = useState<string | null>(null);
  const lerEstoque = useCallback(async () => {
    const r = await fetchAuth('/api/marketing/maquinas'); const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setErroMaq(j.erro || 'Não consegui ler o estoque.'); setMaqs([]); return; }
    setErroMaq(''); setMaqs(j.maquinas);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (p.aba === 'estoque' && p.aberta && maqs === null) lerEstoque(); }, [p.aba, p.aberta, maqs, lerEstoque]);

  const n = { ideias: p.ideias.length, estoque: maqs ? maqs.length : 0, datas: p.datas.length };
  const arrastar = (tipo: 'ideia' | 'estoque', id: string) => (e: React.DragEvent) => { e.dataTransfer.setData(ARRASTE, JSON.stringify({ tipo, id })); e.dataTransfer.effectAllowed = 'copyMove'; };
  const agendarBox = (id: string, fazer: (dia: string) => void) => agendando === id && (
    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <input type="date" min={hoje()} aria-label="Dia" onChange={(e) => { if (e.target.value) { fazer(e.target.value); setAgendando(null); } }} style={{ font: 'inherit', minHeight: 40, padding: '4px 8px', borderRadius: 8, border: `1px solid ${BORDA}` }} />
      <button type="button" onClick={() => setAgendando(null)} style={{ ...bt(T1), minHeight: 40 }}>Cancelar</button>
    </span>
  );

  if (!p.aberta) return (
    <button type="button" onClick={() => p.onAberta(true)} style={{ ...bt(T1), alignSelf: 'start', minHeight: 44, writingMode: p.largo ? 'vertical-rl' : undefined }}>{ic('fa-box-open')}Gaveta: ideias, estoque, datas</button>
  );

  return (
    <aside style={{ display: 'grid', gap: 10, alignContent: 'start', background: '#fff', border: `1px solid ${BORDA}`, borderRadius: 18, padding: 12, minWidth: 0,
      ...(p.largo ? { position: 'sticky', top: 12, maxHeight: 'calc(100vh - 24px)', overflowY: 'auto' } : {}) }}>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        {(['ideias', 'estoque', 'datas'] as AbaGaveta[]).map((a) => (
          <button key={a} type="button" onClick={() => p.onAba(a)} style={{ font: 'inherit', flex: 1, minHeight: 44, borderRadius: 10, cursor: 'pointer', fontSize: 13.5, fontWeight: 700,
            border: `1px solid ${p.aba === a ? MARCA : BORDA}`, background: p.aba === a ? MARCA : '#fff', color: p.aba === a ? '#fff' : T1 }}>
            {a === 'ideias' ? 'Ideias' : a === 'estoque' ? 'Estoque' : 'Datas'} {a !== 'estoque' || maqs ? n[a] : ''}
          </button>
        ))}
        {p.largo && <button type="button" aria-label="Recolher a gaveta" title="Recolher a gaveta" onClick={() => p.onAberta(false)} style={{ ...bt(T1), minHeight: 44, padding: '0 10px' }}>{ic('fa-angles-right')}</button>}
      </div>
      {p.largo && p.aba !== 'datas' && <span style={{ fontSize: 12, color: T2 }}>{ic('fa-hand-pointer')} Arraste um item para um dia da semana.</span>}

      {p.aba === 'ideias' && <>
        {p.podeEditar && (
          <form onSubmit={async (e) => { e.preventDefault(); if (!nova.trim()) return; setGuardando(true); try { await p.guardarIdeia(nova.trim()); setNova(''); } finally { setGuardando(false); } }}
            style={{ display: 'flex', gap: 6 }}>
            <input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Guardar uma ideia (Enter)" aria-label="Guardar uma ideia" disabled={guardando}
              style={{ font: 'inherit', fontSize: 14, flex: 1, minWidth: 0, minHeight: 44, padding: '6px 12px', borderRadius: 10, border: `1px solid ${BORDA}` }} />
            <button type="submit" disabled={guardando || !nova.trim()} aria-label="Guardar" style={{ ...bt(MARCA, true), minHeight: 44 }}>{ic(guardando ? 'fa-spinner fa-spin' : 'fa-plus')}</button>
          </form>
        )}
        {!p.ideias.length && <span style={{ fontSize: 13, color: T2, padding: 6 }}>Nenhuma ideia guardada. Escreva uma acima e aperte Enter.</span>}
        {p.ideias.map((x) => {
          const f = oQueFalta(x), feito = Math.max(0, 6 - f.length), arte = x.midia?.feed || x.midia?.vertical;
          return (
            <div key={x.id} draggable={p.podeEditar} onDragStart={arrastar('ideia', x.id)} style={{ display: 'grid', gap: 6, padding: 8, borderRadius: 12, border: `1px solid ${BORDA}`, background: '#fff', cursor: p.podeEditar ? 'grab' : 'default' }}>
              <button type="button" onClick={() => p.abrirIdeia(x)} style={{ display: 'flex', gap: 8, alignItems: 'center', font: 'inherit', textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: T1 }}>
                <span style={{ width: 34, height: 34, flex: 'none', borderRadius: 8, overflow: 'hidden', display: 'grid', placeItems: 'center', background: CREME, color: AMARELO }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {arte ? <img src={arte} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : ic('fa-lightbulb')}
                </span>
                <span style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.3 }}>{x.titulo}</span>
              </button>
              <span title={f.length ? `Falta: ${f.join(', ')}` : 'Tudo pronto'} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: T2 }}>
                <span style={{ flex: 1, height: 6, borderRadius: 99, background: CREME, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${(feito / 6) * 100}%`, background: f.length ? LARANJA : VERDE }} /></span>
                {feito} de 6
              </span>
              {p.podeEditar && !p.largo && (agendarBox(x.id, (dia) => p.agendar(x.id, dia)) || <button type="button" onClick={() => setAgendando(x.id)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-calendar-plus')}Agendar</button>)}
            </div>
          );
        })}
      </>}

      {p.aba === 'estoque' && <>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setSoSemPost(!soSemPost)} style={{ ...bt(soSemPost ? MARCA : T1, soSemPost), minHeight: 40 }}>{ic('fa-filter')}Só sem post</button>
          <button type="button" onClick={() => setCompleto(true)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-warehouse')}Estoque completo</button>
        </div>
        <span style={{ fontSize: 12, color: T2 }}>Trocar foto, lavoura, conferir as fotos e culturas da região ficam no Estoque completo.</span>
        {erroMaq && <span style={{ fontSize: 13, color: MARCA }}>{erroMaq}</span>}
        {maqs === null && <span style={{ fontSize: 13, color: T2 }}>{ic('fa-spinner fa-spin')} Lendo o estoque…</span>}
        {(maqs || []).filter((m) => m.situacao !== 'descartado' && (!soSemPost || !m.post)).sort((a, b) => b.dias - a.dias).map((m) => {
          const sit = m.erro ? { t: 'não conseguiu fazer', c: MARCA } : m.fotoOk === false || !m.foto ? { t: 'falta foto boa', c: LARANJA }
            : m.post ? { t: m.post.quando ? `tem story ${m.post.quando.slice(8, 10)}/${m.post.quando.slice(5, 7)}` : 'tem story', c: VERDE } : { t: 'sem post', c: AMARELO };
          return (
            <div key={m.chave} draggable={p.podeEditar && !m.post} onDragStart={arrastar('estoque', m.chave)} style={{ display: 'grid', gap: 6, padding: 8, borderRadius: 12, border: `1px solid ${BORDA}`, cursor: p.podeEditar && !m.post ? 'grab' : 'default' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ width: 44, height: 44, flex: 'none', borderRadius: 8, overflow: 'hidden', background: CREME, display: 'grid', placeItems: 'center', color: T2 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.foto ? <img src={m.foto} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : ic('fa-image')}
                </span>
                <span style={{ display: 'grid', gap: 2, minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.25 }}>{m.nome}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: sit.c }}>{sit.t}</span>
                </span>
                <span style={{ display: 'grid', justifyItems: 'center', flex: 'none', color: m.dias > 180 ? MARCA : T1 }}>
                  <b style={{ fontSize: 18, lineHeight: 1 }}>{m.dias}</b><span style={{ fontSize: 10.5, fontWeight: 600 }}>dias</span>
                </span>
              </div>
              {p.podeEditar && (
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {m.post ? <button type="button" onClick={() => p.abrirPost(m.post!.id)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-eye')}Ver story</button>
                    : <button type="button" onClick={() => p.criarEstoque(m.chave)} style={{ ...bt(MARCA, true), minHeight: 40 }}>{ic('fa-wand-magic-sparkles')}Criar story</button>}
                  {!m.post && !p.largo && (agendarBox(m.chave, (dia) => p.criarEstoque(m.chave, dia)) || <button type="button" onClick={() => setAgendando(m.chave)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-calendar-plus')}Agendar</button>)}
                </span>
              )}
            </div>
          );
        })}
      </>}

      {p.aba === 'datas' && <>
        {!p.datas.length && <span style={{ fontSize: 13, color: T2 }}>Nenhuma data importante nos próximos 60 dias.</span>}
        {p.datas.map((x) => {
          const fd = faltam(x.d), tem = p.temPostNoDia(x.d);
          return (
            <div key={x.d + x.nome} style={{ display: 'grid', gap: 6, padding: 8, borderRadius: 12, border: `1px solid ${tem ? BORDA : fd < 14 ? MARCA : BORDA}` }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ display: 'grid', justifyItems: 'center', width: 46, flex: 'none', borderRadius: 10, overflow: 'hidden', border: `1px solid ${BORDA}` }}>
                  <span style={{ width: '100%', textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#fff', background: tem ? VERDE : MARCA, padding: '2px 0' }}>{new Date(`${x.d}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', month: 'short' }).replace('.', '').toUpperCase()}</span>
                  <b style={{ fontSize: 18, padding: '3px 0' }}>{x.d.slice(8, 10)}</b>
                </span>
                <span style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{x.nome}{x.evento ? ' · evento' : ''}</span>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: tem ? VERDE : fd < 14 ? MARCA : AMARELO }}>{tem ? 'tem post' : fd > 1 ? `faltam ${fd} dias` : fd === 1 ? 'é amanhã' : fd === 0 ? 'é hoje' : 'acontecendo'}</span>
                </span>
              </div>
              <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {p.podeEditar && !tem && <button type="button" onClick={() => p.criarData(x)} style={{ ...bt(MARCA, true), minHeight: 40 }}>{ic('fa-plus')}Criar post</button>}
                {p.podeEditar && <button type="button" onClick={() => p.criarData(x)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-camera')}Mandar foto</button>}
                <button type="button" onClick={() => p.detalheData(x)} style={{ ...bt(T1), minHeight: 40 }}>{ic('fa-circle-info')}Detalhes</button>
              </span>
            </div>
          );
        })}
      </>}

      {completo && (
        <div role="dialog" aria-modal="true" onClick={() => { setCompleto(false); lerEstoque(); }} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(22,18,14,.4)', display: 'grid', placeItems: 'center', padding: 12 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(1200px, 100%)', maxHeight: '92vh', overflowY: 'auto', background: '#fff', borderRadius: 18, padding: 18, display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}><b style={{ fontSize: 18, flex: 1 }}>Estoque completo</b>
              <button type="button" onClick={() => { setCompleto(false); lerEstoque(); }} style={{ ...bt(T1), minHeight: 44 }}>{ic('fa-xmark')}Fechar</button></div>
            {p.estoqueCompleto}
          </div>
        </div>
      )}
    </aside>
  );
}
