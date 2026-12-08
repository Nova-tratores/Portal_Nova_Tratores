'use client';
// =============================================================================
// /parceiros-equipe — "Entrar com o login do portal" (08/12/2026, José).
// Fica FORA de /parceiros de propósito: usa o login do portal (Supabase, no navegador),
// que a área do parceiro não pode tocar. Pede ao servidor uma sessão de parceiro na
// empresa interna "Nova Tratores (equipe)" e abre /parceiros/inicio.
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';

export default function EntrarEquipe() {
  const [erro, setErro] = useState('');

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const r = await fetchAuth('/api/parceiros/entrar-equipe', { method: 'POST' });
        const j = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (r.ok && j.ir) window.location.replace(j.ir);
        else setErro(r.status === 401 ? 'login' : (j.erro || 'Não deu para entrar agora.'));
      } catch {
        if (vivo) setErro('Não deu para entrar agora.');
      }
    })();
    return () => { vivo = false; };
  }, []);

  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: '#fff', color: '#13213c', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 380, width: '100%' }}>
        <p style={{ fontWeight: 800, letterSpacing: '.12em', color: '#c8102e', fontSize: 13, margin: '0 0 8px' }}>NOVA TRATORES</p>
        <h1 style={{ fontSize: 22, margin: '0 0 8px' }}>Portal de Parceiros</h1>
        {!erro && <p>Entrando com o seu login do portal…</p>}
        {erro === 'login' && (
          <>
            <p>Você não está logado no portal neste navegador.</p>
            <a href="/login" style={{ display: 'inline-block', marginTop: 8, padding: '12px 18px', borderRadius: 10, background: '#c8102e', color: '#fff', fontWeight: 700, textDecoration: 'none' }}>
              Entrar no portal
            </a>
            <p style={{ fontSize: 14, opacity: 0.75 }}>Depois volte para esta página.</p>
          </>
        )}
        {erro && erro !== 'login' && <p role="alert" style={{ color: '#c8102e', fontWeight: 600 }}>{erro}</p>}
        <p style={{ marginTop: 18 }}><a href="/parceiros/entrar" style={{ color: '#1f6f8b', fontWeight: 600 }}>Entrar com login de parceiro</a></p>
      </div>
    </main>
  );
}
