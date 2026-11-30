'use client';
// 30/11/2026 (José: "se eu clicar aqui, já abre o modal com as imagens, carrossel"). Janela de um post do concorrente:
// todas as fotos do carrossel (ou o vídeo do reels) para passar com as setas, o texto inteiro, curtidas e comentários,
// "Abrir no Instagram" e "Fazer a nossa versão". As fotos vêm na hora (lib/marketing/rivais/rivais.ts → midiasDoPost).
import { useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import type { Midia, PostRival } from '@/lib/marketing/rivais/rivais';
import { BORDA, FUNDO, SUP2, T1, T2, T3, bt, ic } from './np';

export default function JanelaPostRival({ p, nome, onFechar, onVersao, fazendo }: {
  p: PostRival; nome: string; onFechar: () => void; onVersao?: () => void; fazendo?: boolean;
}) {
  const [midias, setMidias] = useState<Midia[] | null>(null);
  const [i, setI] = useState(0);

  useEffect(() => {
    let vivo = true;
    fetchAuth(`/api/marketing/rivais?midias=${encodeURIComponent(p.id)}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!vivo) return;
      setMidias(r.ok && j.ok && j.midias?.length ? j.midias : p.imagem ? [{ tipo: 'imagem', url: p.imagem, capa: null }] : []);
    }).catch(() => { if (vivo) setMidias(p.imagem ? [{ tipo: 'imagem', url: p.imagem, capa: null }] : []); });
    return () => { vivo = false; };
  }, [p.id, p.imagem]);

  const total = midias?.length || 0;
  const ir = (d: number) => setI((x) => (total ? (x + d + total) % total : 0));
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
      if (e.key === 'ArrowRight') setI((x) => (total ? (x + 1) % total : 0));
      if (e.key === 'ArrowLeft') setI((x) => (total ? (x - 1 + total) % total : 0));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onFechar, total]);

  const m = midias?.[i];
  const seta = (d: number): React.CSSProperties => ({ position: 'absolute', top: '50%', [d < 0 ? 'left' : 'right']: 10, transform: 'translateY(-50%)', width: 44, height: 44, borderRadius: 999,
    border: 'none', cursor: 'pointer', background: 'rgba(255,255,255,.92)', color: T1, boxShadow: '0 2px 8px rgba(17,17,19,.25)', display: 'grid', placeItems: 'center', fontSize: 15 });

  return (
    <div role="dialog" aria-modal="true" onClick={onFechar}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, overflowY: 'auto' }}>
      <div onClick={(e) => e.stopPropagation()} className="np-entra"
        style={{ width: '100%', maxWidth: 980, maxHeight: '94vh', overflow: 'auto', background: FUNDO, borderRadius: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', boxShadow: '0 8px 24px rgba(17,17,19,.25)' }}>
        {/* mídia */}
        <div style={{ position: 'relative', background: '#0b0b0c', display: 'grid', placeItems: 'center', minHeight: 360, aspectRatio: '4 / 5' }}>
          {!midias && <span style={{ color: '#fff', fontSize: 13 }}><i className="fa-solid fa-spinner fa-spin" /> Buscando as imagens…</span>}
          {midias && !m && <span style={{ color: '#fff', fontSize: 13 }}>Sem imagem para mostrar.</span>}
          {m && (m.tipo === 'video'
            ? <video key={m.url} src={m.url} poster={m.capa || undefined} controls autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            /* eslint-disable-next-line @next/next/no-img-element */
            : <img key={m.url} src={m.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />)}
          {total > 1 && <>
            <button type="button" aria-label="Anterior" onClick={() => ir(-1)} style={seta(-1)}>{ic('fa-chevron-left')}</button>
            <button type="button" aria-label="Próxima" onClick={() => ir(1)} style={seta(1)}>{ic('fa-chevron-right')}</button>
            <span style={{ position: 'absolute', top: 12, right: 12, fontSize: 13, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: 'rgba(17,17,19,.75)', color: '#fff' }}>{i + 1} / {total}</span>
            <span style={{ position: 'absolute', bottom: 12, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 6 }}>
              {midias!.map((_, k) => <button key={k} type="button" aria-label={`Imagem ${k + 1}`} onClick={() => setI(k)}
                style={{ width: k === i ? 18 : 8, height: 8, borderRadius: 999, border: 'none', padding: 0, cursor: 'pointer', background: k === i ? '#fff' : 'rgba(255,255,255,.5)', transition: 'width .15s' }} />)}
            </span>
          </>}
        </div>

        {/* texto e ações */}
        <div style={{ display: 'grid', gap: 14, alignContent: 'start', padding: 20, color: T1 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ display: 'grid', gap: 2, flex: 1 }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>{nome}</span>
              <span style={{ fontSize: 13, color: T2 }}>{new Date(p.quando).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })} · {p.tipo === 'CARROSSEL' ? 'Carrossel' : p.tipo === 'REELS' ? 'Reels' : p.tipo === 'VIDEO' ? 'Vídeo' : 'Foto'}{total > 1 ? ` · ${total} imagens` : ''}</span>
            </span>
            <button type="button" aria-label="Fechar" onClick={onFechar} style={{ ...bt(T2), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ flex: 1, display: 'grid', gap: 2, padding: '10px 12px', borderRadius: 12, background: SUP2 }}><span style={{ fontSize: 13, color: T2 }}>Curtidas</span><span style={{ fontSize: 24, fontWeight: 600 }}>{(p.curtidas ?? 0).toLocaleString('pt-BR')}</span></span>
            <span style={{ flex: 1, display: 'grid', gap: 2, padding: '10px 12px', borderRadius: 12, background: SUP2 }}><span style={{ fontSize: 13, color: T2 }}>Comentários</span><span style={{ fontSize: 24, fontWeight: 600 }}>{(p.comentarios ?? 0).toLocaleString('pt-BR')}</span></span>
          </div>
          {total > 1 && (
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
              {midias!.map((x, k) => (
                <button key={k} type="button" onClick={() => setI(k)} style={{ flex: 'none', width: 56, height: 70, borderRadius: 8, overflow: 'hidden', padding: 0, cursor: 'pointer', border: `2px solid ${k === i ? T1 : 'transparent'}`, background: SUP2 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.capa || x.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />
                </button>
              ))}
            </div>
          )}
          {p.legenda && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-wrap', maxHeight: 260, overflowY: 'auto', padding: 12, borderRadius: 12, border: `1px solid ${BORDA}` }}>{p.legenda}</p>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onVersao && <button type="button" style={{ ...bt(T1, true) }} disabled={fazendo} onClick={onVersao}>{ic(fazendo ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles')} {fazendo ? 'Criando…' : 'Fazer a nossa versão'}</button>}
            {p.link && <a href={p.link} target="_blank" rel="noreferrer" style={{ ...bt(T2), textDecoration: 'none' }}><i className="fa-brands fa-instagram" /> Abrir no Instagram</a>}
          </div>
          <span style={{ fontSize: 13, color: T3 }}>Setas do teclado passam as imagens. Esc fecha.</span>
        </div>
      </div>
    </div>
  );
}
