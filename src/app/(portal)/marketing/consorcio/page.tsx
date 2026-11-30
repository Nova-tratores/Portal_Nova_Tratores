'use client';
// Marketing → Consórcio. Desde 30/11/2026 o consórcio mora DENTRO da campanha (aba Consórcio) e saiu
// da faixa de guias; esta página continua para os links antigos (/marketing/consorcio?evento=<id>).
// Ver components/marketing/consorcio/ConsorcioEvento.tsx.
import ConsorcioEvento from '@/components/marketing/consorcio/ConsorcioEvento';

export default function ConsorcioEventoPortal() {
  return <ConsorcioEvento />;
}
