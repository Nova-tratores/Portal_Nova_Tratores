'use client';
// Mídias DA NOVA para o Portal de Parceiros (08/12/2026): o Marketing sobe aqui e todos os parceiros
// veem em /parceiros/midias. Arquivos no balde privado parceiros-midias (prévia por link de 1 h).
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { BOM, MARCA, SUP2, T1, T2, Quadradinho, bt, campoNP, cartaoNP, ic } from '@/components/marketing/redes/np';

type Midia = { id: string; titulo: string; tipo: 'imagem' | 'video' | 'pdf'; bytes: number; created_at: string; enviado_por_interno: string | null; previa: string | null };

export default function MidiasNova() {
  const [midias, setMidias] = useState<Midia[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [titulo, setTitulo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const arq = useRef<HTMLInputElement>(null);

  const carregar = useCallback(async () => {
    const r = await fetchAuth('/api/parceiros/midias');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setMidias(j.midias);
    else setMsg({ ok: false, t: j.erro || `Erro ${r.status}` });
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void carregar(); }, [carregar]);

  async function enviar() {
    const f = arq.current?.files?.[0];
    if (!f) return setMsg({ ok: false, t: 'Escolha um arquivo.' });
    setEnviando(true); setMsg(null);
    const fd = new FormData();
    fd.append('arquivo', f); fd.append('titulo', titulo);
    const r = await fetchAuth('/api/parceiros/midias', { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    setEnviando(false);
    if (r.ok && j.ok) { setMsg({ ok: true, t: 'Mídia publicada para todos os parceiros.' }); setTitulo(''); if (arq.current) arq.current.value = ''; void carregar(); }
    else setMsg({ ok: false, t: j.erro || 'Não deu para enviar.' });
  }

  return (
    <div style={{ ...cartaoNP, marginTop: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Quadradinho icone="fa-photo-film" cor={MARCA} />
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Mídias da Nova para os parceiros</h2>
          <p style={{ margin: 0, color: T2 }}>Tudo que subir aqui aparece em “Mídias › Da Nova Tratores” para todas as empresas parceiras. Nunca suba nada com preço.</p>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <input style={{ ...campoNP, flex: '1 1 220px' }} placeholder="Nome da mídia (opcional)" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        <input ref={arq} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,application/pdf" />
        <button style={bt(MARCA, true)} disabled={enviando} onClick={enviar}>{ic('fa-upload')} {enviando ? 'Enviando…' : 'Publicar'}</button>
      </div>
      {msg && <p role="status" style={{ color: msg.ok ? BOM : MARCA, fontWeight: 600 }}>{msg.t}</p>}
      {midias === null ? <p style={{ color: T2 }}>Carregando…</p> : midias.length === 0 ? <p style={{ color: T2 }}>Nenhuma mídia publicada ainda.</p> : (
        <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
          {midias.map((m) => (
            <div key={m.id} style={{ background: SUP2, borderRadius: 12, padding: 8, display: 'grid', gap: 6 }}>
              {m.tipo === 'imagem' && m.previa ? <img src={m.previa} alt={m.titulo} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />
                : m.tipo === 'video' && m.previa ? <video src={m.previa} preload="metadata" controls style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />
                : <div style={{ aspectRatio: '1', display: 'grid', placeItems: 'center', background: '#fff', borderRadius: 8, fontWeight: 700, color: T2 }}>PDF</div>}
              <span style={{ fontSize: 13.5, color: T1, fontWeight: 600, overflowWrap: 'anywhere' }}>{m.titulo}</span>
              <span style={{ fontSize: 12, color: T2 }}>{(m.bytes / 1048576).toFixed(1)} MB · {m.enviado_por_interno ?? ''}</span>
              <button style={{ ...bt(MARCA), padding: '4px 8px' }} onClick={async () => {
                if (!confirm(`Tirar "${m.titulo}" do portal dos parceiros?`)) return;
                const r = await fetchAuth(`/api/parceiros/midias?id=${m.id}`, { method: 'DELETE' });
                if (r.ok) void carregar(); else setMsg({ ok: false, t: 'Erro ao tirar.' });
              }}>Tirar</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
