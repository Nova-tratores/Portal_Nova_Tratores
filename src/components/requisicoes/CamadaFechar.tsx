'use client';
// Fechar dropdown do jeito certo (07/12/2026): Esc fecha, e o clique fora cai numa camada
// invisível — fecha o menu SEM acionar o botão/cartão que estava embaixo.
// Uso: {aberto && <CamadaFechar onFechar={() => setAberto(false)} />} logo antes do painel
// (o painel precisa de z-index maior que o da camada: z-[60] ou mais).
import { useEffect } from 'react';

export default function CamadaFechar({ onFechar }: { onFechar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onFechar]);
  return (
    <div aria-hidden className="fixed inset-0 z-[55]"
      onClick={(e) => { e.stopPropagation(); onFechar(); }}
      onContextMenu={(e) => { e.preventDefault(); onFechar(); }} />
  );
}
