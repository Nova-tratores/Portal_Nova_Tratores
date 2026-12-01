'use client';
// Remessas mora dentro da Proposta Comercial desde 01/12/2026.
// Este endereço antigo só redireciona (links do sino, menus e favoritos seguem valendo):
//   /remessas?aba=demos&ficha=X -> /propostas?aba=demos&ficha=X
//   /remessas?aba=nova          -> /propostas?aba=demos&rm=nova
//   /remessas?aba=historico     -> /propostas?aba=remessas&rm=historico
//   /remessas[?ficha=X]         -> /propostas?aba=remessas[&ficha=X]
import { useEffect } from 'react';

export default function RemessasPage() {
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const velha = sp.get('aba');
    const u = new URLSearchParams();
    if (velha === 'demos' || velha === 'nova') {
      u.set('aba', 'demos');
      if (velha === 'nova') u.set('rm', 'nova');
    } else {
      u.set('aba', 'remessas');
      if (velha === 'historico') u.set('rm', 'historico');
    }
    const ficha = sp.get('ficha');
    if (ficha) u.set('ficha', ficha);
    window.location.replace(`/propostas?${u}`);
  }, []);
  return <div style={{ padding: 24 }}>Abrindo Remessas em Proposta Comercial…</div>;
}
