// Endereço público do portal, usado em links que saem do portal (Omie,
// WhatsApp, e-mail). Um lugar só.
//
// O domínio que responde é https://portal.novatratores.com. A variável
// NEXT_PUBLIC_SITE_URL no Railway já teve ".com.br" (que não existe no DNS) e, em
// 11/2026, "website.appnovat.workers.dev" (saiu na observação do pedido na Omie).
// Por isso só vale o domínio do portal ou um endereço local de desenvolvimento.
const PADRAO = 'https://portal.novatratores.com';

export function portalBase(): string {
  const env = String(process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/$/, '');
  if (!env) return PADRAO;
  // localhost/IP local continuam valendo (dev)
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(env)) return env;
  // qualquer outro valor (typo .com.br, domínio de outro app) → o domínio do portal
  return PADRAO;
}

export const PORTAL_BASE = portalBase();
