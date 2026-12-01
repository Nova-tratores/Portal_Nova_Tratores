'use client';
// Remessas de PEÇAS (garantia, OS, conserto), na barra do setor Peças (PPV) — 01/12/2026.
// Remessa de MÁQUINA (demonstração, retorno ao fornecedor) mora em Proposta Comercial › Demonstrações;
// links antigos de demonstração (?aba=demos|nova) seguem para lá.
import { Suspense, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import PecasNav from '@/components/ppv/PecasNav';
import { abasRemessas } from './abas';
import TelaRemessas from '@/components/propostas/remessas/TelaRemessas';

export default function RemessasPage() {
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);
  const podeAberto = pode('ajustes', 'remessas');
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
      {/* a 2ª linha só aparece para quem vê as duas telas (PecasNav esconde com 1 aba) */}
      <PecasNav sub={podeAberto ? abasRemessas('remessas') : undefined} />
      <Suspense fallback={<div style={{ padding: 24 }}>Carregando…</div>}>
        <TelaRemessas escopo="pecas" />
      </Suspense>
    </div>
  );
}
