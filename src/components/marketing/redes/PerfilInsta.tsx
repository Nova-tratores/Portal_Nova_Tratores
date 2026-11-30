'use client';
// 30/11/2026 (José: "se eu clicar em uma marca consigo ver um modal com o perfil do insta e clicar na foto para ver
// com um modal" + "nos botões do placar eu preciso conseguir comparar os dois perfis, onde abre lado a lado").
// JanelaPerfis: 1 perfil, ou 2 lado a lado (no celular, um embaixo do outro). Cada perfil é desenhado como no
// Instagram: foto, números, grade de 3 colunas dos últimos posts; tocar numa foto abre a JanelaPostRival.
// Na comparação, o número melhor de cada linha ganha destaque verde.
import { useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import type { Metricas, PostRival, Rival } from '@/lib/marketing/rivais/rivais';
import JanelaPostRival from './JanelaPostRival';
import { BOM, BORDA, FUNDO, MARCA, SUP2, T1, T2, T3, bt, ic } from './np';

type Perfil = { rival: Rival; metricas: Metricas; posts: PostRival[] };
const curto = (x: number | null | undefined) => (x == null ? '–' : x >= 1e6 ? `${(x / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : x >= 1e4 ? `${Math.round(x / 1e3)} mil` : x.toLocaleString('pt-BR'));
const TIPO: Record<string, string> = { CARROSSEL: 'fa-clone', REELS: 'fa-film', VIDEO: 'fa-film' };

/** Linhas que dá para comparar entre dois perfis (maior = melhor). */
const LINHAS: { rot: string; v: (m: Metricas) => number | null; txt: (m: Metricas) => string }[] = [
  { rot: 'Seguidores', v: (m) => m.seguidores, txt: (m) => curto(m.seguidores) },
  { rot: 'Posts (30 dias)', v: (m) => m.posts30, txt: (m) => `${m.posts30} · ${m.porSemana.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}/sem` },
  { rot: 'Constância', v: (m) => m.constancia, txt: (m) => `${m.constancia}%` },
  { rot: 'Engajamento', v: (m) => m.engajamento, txt: (m) => (m.engajamento == null ? '–' : `${m.engajamento.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`) },
  { rot: 'Curtidas por post', v: (m) => m.mediaCurtidas, txt: (m) => (m.mediaCurtidas == null ? '–' : Math.round(m.mediaCurtidas).toLocaleString('pt-BR')) },
];

function Painel({ username, outro, onFoto }: { username: string; outro?: Perfil | null; onFoto: (p: PostRival, nome: string) => void }) {
  const [p, setP] = useState<Perfil | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    fetchAuth(`/api/marketing/rivais?perfil=${encodeURIComponent(username)}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!vivo) return;
      if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui abrir o perfil.'); return; }
      setP({ rival: j.rival, metricas: j.metricas, posts: j.posts || [] });
      perfisCarregados.set(username, { rival: j.rival, metricas: j.metricas, posts: j.posts || [] });
      window.dispatchEvent(new Event('perfil-carregado'));
    });
    return () => { vivo = false; };
  }, [username]);

  if (erro) return <div style={{ padding: 24, fontSize: 13, color: 'var(--nt-marca-texto, #A11A1F)' }}>{erro}</div>;
  if (!p) return (
    <div style={{ display: 'grid', gap: 12, padding: 20 }}>
      <span style={{ height: 80, borderRadius: 16, background: SUP2 }} />
      <span style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3 }}>{Array.from({ length: 9 }, (_, i) => <span key={i} style={{ aspectRatio: '1', background: SUP2 }} />)}</span>
    </div>
  );
  const m = p.metricas, nome = p.rival.nome || `@${p.rival.username}`, nos = p.rival.tipo === 'nos';
  return (
    <div style={{ display: 'grid', gap: 16, alignContent: 'start', padding: 20, minWidth: 0 }}>
      {/* cabeçalho como no Instagram */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <span style={{ width: 76, height: 76, flex: 'none', borderRadius: 999, overflow: 'hidden', background: SUP2, display: 'grid', placeItems: 'center', color: T3,
          boxShadow: `0 0 0 2px ${FUNDO}, 0 0 0 4px ${nos ? MARCA : 'var(--nt-borda-forte, #D4D4D8)'}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.rival.foto ? <img src={p.rival.foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : ic('fa-user')}
        </span>
        <span style={{ display: 'grid', gap: 6, minWidth: 0, flex: 1 }}>
          <span style={{ display: 'grid', gap: 1 }}>
            <span style={{ fontSize: 17, fontWeight: 600, overflowWrap: 'anywhere' }}>{nome}</span>
            <a href={`https://www.instagram.com/${p.rival.username}/`} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: T2 }}>@{p.rival.username} · {nos ? 'Nova Tratores' : p.rival.tipo === 'marca' ? 'Fábrica' : 'Revenda'}</a>
          </span>
          <span style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: T2 }}>
            <span><b style={{ fontSize: 15, color: T1 }}>{curto(p.rival.posts_total)}</b> posts</span>
            <span><b style={{ fontSize: 15, color: T1 }}>{curto(m.seguidores)}</b> seguidores</span>
          </span>
        </span>
      </div>

      {/* números (na comparação, o melhor de cada linha fica verde) */}
      <div style={{ display: 'grid', gap: 1, borderRadius: 12, overflow: 'hidden', background: BORDA }}>
        {LINHAS.map((l) => {
          const a = l.v(m), b = outro ? l.v(outro.metricas) : null;
          const ganha = outro && a != null && (b == null || a > b);
          return (
            <span key={l.rot} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 12px', background: ganha ? 'var(--nt-bom-suave, #E7F4EC)' : SUP2 }}>
              <span style={{ fontSize: 13, color: T2 }}>{l.rot}</span>
              <span style={{ fontSize: 15, fontWeight: 600, color: ganha ? BOM : T1, textAlign: 'right' }}>{ganha && ic('fa-arrow-up')} {l.txt(m)}</span>
            </span>
          );
        })}
        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 12px', background: SUP2 }}>
          <span style={{ fontSize: 13, color: T2 }}>O que posta</span>
          <span style={{ fontSize: 13, color: T1, textAlign: 'right' }}>{m.mix.reels}% reels · {m.mix.carrossel}% carrossel · {m.mix.foto}% foto</span>
        </span>
        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 12px', background: SUP2 }}>
          <span style={{ fontSize: 13, color: T2 }}>Melhor momento</span>
          <span style={{ fontSize: 13, color: T1 }}>{m.melhorDia || '–'}{m.melhorHora ? ` · ${m.melhorHora}` : ''}</span>
        </span>
      </div>

      {/* grade dos posts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3, borderRadius: 8, overflow: 'hidden' }}>
        {p.posts.map((x) => (
          <button key={x.id} type="button" onClick={() => onFoto(x, nome)} title={`${(x.curtidas ?? 0).toLocaleString('pt-BR')} curtidas`} className="perfil-foto"
            style={{ position: 'relative', aspectRatio: '1', padding: 0, border: 'none', cursor: 'zoom-in', background: SUP2, overflow: 'hidden' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {x.imagem && <img src={x.imagem} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />}
            {TIPO[x.tipo || ''] && <span style={{ position: 'absolute', top: 6, right: 6, color: '#fff', fontSize: 13, textShadow: '0 1px 3px rgba(0,0,0,.6)' }}>{ic(TIPO[x.tipo || ''])}</span>}
            <span className="perfil-foto-info" style={{ position: 'absolute', inset: 0, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center', background: 'rgba(17,17,19,.45)', color: '#fff', fontSize: 13, fontWeight: 600 }}>
              ♥ {curto(x.curtidas)} · 💬 {curto(x.comentarios)}
            </span>
          </button>
        ))}
      </div>
      {!p.posts.length && <span style={{ fontSize: 13, color: T3 }}>Nenhum post guardado nos últimos 6 meses.</span>}
    </div>
  );
}

// perfis já carregados (a comparação usa os números do outro lado para pintar quem ganha)
const perfisCarregados = new Map<string, Perfil>();

export default function JanelaPerfis({ usernames, onFechar, onVersao, fazendo }: {
  usernames: string[]; onFechar: () => void; onVersao?: (postId: string) => void; fazendo?: string;
}) {
  const [foto, setFoto] = useState<{ p: PostRival; nome: string } | null>(null);
  const [, setVersao] = useState(0);
  useEffect(() => {
    const at = () => setVersao((n) => n + 1);
    window.addEventListener('perfil-carregado', at);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !foto) onFechar(); };
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('perfil-carregado', at); window.removeEventListener('keydown', esc); };
  }, [onFechar, foto]);
  const dois = usernames.length > 1;

  // a janela da foto fica FORA do fundo desta (senão o clique para fechar a foto fecharia o perfil também)
  return (
    <>
    <div role="dialog" aria-modal="true" onClick={onFechar}
      style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(17,17,19,.55)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '4vh 12px', overflowY: 'auto' }}>
      <style>{`.perfil-foto-info{opacity:0;transition:opacity .15s}.perfil-foto:hover .perfil-foto-info{opacity:1}@media (hover:none){.perfil-foto-info{display:none!important}}`}</style>
      <div onClick={(e) => e.stopPropagation()} className="np-entra"
        style={{ position: 'relative', width: '100%', maxWidth: dois ? 1200 : 620, background: FUNDO, borderRadius: 16, boxShadow: '0 8px 24px rgba(17,17,19,.25)', color: T1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 20px', borderBottom: `1px solid ${BORDA}` }}>
          <span style={{ fontSize: 17, fontWeight: 600, flex: 1 }}>{dois ? 'Comparando dois perfis' : 'Perfil no Instagram'}</span>
          {dois && <span style={{ fontSize: 13, color: T2 }}>{ic('fa-arrow-up')} verde = quem ganha naquele número</span>}
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ ...bt(T2), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: dois ? 'repeat(auto-fit, minmax(min(380px, 100%), 1fr))' : '1fr' }}>
          {usernames.map((u, i) => (
            <div key={u} style={{ borderLeft: dois && i ? `1px solid ${BORDA}` : 'none', minWidth: 0 }}>
              <Painel username={u} outro={dois ? perfisCarregados.get(usernames[1 - i]) || null : null} onFoto={(p, nome) => setFoto({ p, nome })} />
            </div>
          ))}
        </div>
      </div>
    </div>
    {foto && <JanelaPostRival p={foto.p} nome={foto.nome} onFechar={() => setFoto(null)} fazendo={fazendo === foto.p.id}
      onVersao={onVersao ? () => onVersao(foto.p.id) : undefined} />}
    </>
  );
}
