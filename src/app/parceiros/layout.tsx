import type { Metadata } from 'next'
import './parceiros.css'

// =============================================================================
// ÁREA DO PARCEIRO (/parceiros) — 08/12/2026, José: "é pra colocar dentro do portal".
//
// Fica FORA do grupo (portal): nada do login dos funcionários vale aqui.
// Regras (as mesmas do repo Projetos/portal-parceiros, que guarda as migrations):
//  * o parceiro NÃO é usuário do Supabase Auth; login próprio (lib/parceiros-app/auth)
//  * banco só pelo papel limitado parceiros_app (DATABASE_URL_PARCEIROS), que só enxerga
//    o schema `parceiros` — nunca usar o client service-role do portal nem nada de lib/ fora de
//    parceiros-app aqui (o teste area-parceiro.test.ts barra)
//  * toda page/action chama exigirSessao() (teste em lib/parceiros-app/__tests__)
//  * nada de preço, custo, CMC ou estoque
// =============================================================================
export const metadata: Metadata = {
  title: 'Portal de Parceiros · Nova Tratores',
  description: 'Peças, kits de revisão e materiais da Nova Tratores para parceiros.',
  robots: { index: false, follow: false },
  manifest: null,
}

export default function LayoutParceiros({ children }: { children: React.ReactNode }) {
  return <div className="par">{children}</div>
}
