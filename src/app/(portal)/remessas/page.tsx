'use client';
// Remessas de PEÇAS (garantia, OS, conserto), na barra do setor Peças (PPV) — 01/12/2026.
// Remessa de MÁQUINA (demonstração, retorno ao fornecedor) mora em Proposta Comercial › Demonstrações;
// links antigos de demonstração (?aba=demos|nova) seguem para lá.
import { Suspense, useEffect } from 'react';
import PecasNav from '@/components/ppv/PecasNav';
import TelaRemessas from '@/components/propostas/remessas/TelaRemessas';

export default function RemessasPage() {
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const velha = sp.get('aba');
    if (velha === 'demos' || velha === 'nova') {
      const u = new URLSearchParams({ aba: 'demos' });
      if (velha === 'nova') u.set('rm', 'nova');
      const ficha = sp.get('ficha');
      if (ficha) u.set('ficha', ficha);
      window.location.replace(`/propostas?${u}`);
      return;
    }
  }, []);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--portal-bg-secondary, #f1f5f9)' }}>
      <PecasNav />
      <Suspense fallback={<div style={{ padding: 24 }}>Carregando…</div>}>
        <TelaRemessas escopo="pecas" />
      </Suspense>
    </div>
  );
}
