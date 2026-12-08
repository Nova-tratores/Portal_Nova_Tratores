// Partes da guia "Conteúdo e publicar" (12/11/2026): calendário das redes, contas ligadas e os textos do site.
import type { SubAba } from './SubAbas';

export const ABAS_CONTEUDO: SubAba[] = [
  { label: 'Calendário', href: '/marketing/conteudo', icone: 'fa-solid fa-calendar-days' },
  { label: 'Pontos fortes', href: '/marketing/conteudo/pontos', icone: 'fa-solid fa-book-open' },   // 07/12/2026 (redesign, Etapa 3)
  { label: 'Banco de fotos', href: '/marketing/conteudo/fotos', icone: 'fa-solid fa-images' },   // 26/11/2026
  { label: 'Concorrentes', href: '/marketing/conteudo/concorrentes', icone: 'fa-solid fa-binoculars' },   // 27/11/2026
  { label: 'Contas das redes', href: '/marketing/conteudo/contas', icone: 'fa-solid fa-link' },
  // Textos do site foi para Acessos → Site (engrenagem), 25/11/2026
];
