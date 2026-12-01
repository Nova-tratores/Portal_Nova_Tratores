// Telas de dentro do módulo Remessas (2ª linha da barra de Peças) — 01/12/2026.
import type { SubAbaPecas } from '@/components/ppv/PecasNav';

export function abasRemessas(ativo: 'remessas' | 'aberto'): SubAbaPecas[] {
  return [
    { chave: 'remessas', label: 'Remessas de peças', icone: 'fa-truck', ativo: ativo === 'remessas', href: '/pecas/remessas' },
    { chave: 'aberto', label: 'Em aberto na Omie', icone: 'fa-hourglass-half', ativo: ativo === 'aberto', href: '/pecas/remessas/em-aberto',
      titulo: 'Remessas abertas direto da Omie: quem criou, de qual OS, e devolver em lote (antes ficava no Ajustes)' },
  ];
}
