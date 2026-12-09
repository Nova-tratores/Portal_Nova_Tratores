import Link from 'next/link'
import { redirect } from 'next/navigation'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { contarCarrinho } from '@/lib/parceiros-app/pecas'
import { sair } from './acoes'
import { NavInferior } from './NavInferior'

// Toda tela dentro de (app) passa por aqui: sem sessão válida → /entrar.
// (As server actions e route handlers chamam exigirSessao() de novo: o layout
//  não protege chamadas diretas a elas.)
export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const s = await exigirSessao()
  if (!s.aceitouTermos) redirect('/parceiros/aceitar-termos')
  const noCarrinho = s.empresa.modulos.includes('pecas') ? await contarCarrinho(s) : 0

  return (
    <div className="app">
      <header className="topo">
        <div className="topo-esq">
          <img src="/Logo_Nova_Branca.png" alt="Nova Tratores" className="topo-logo" />
          <div>
            <p className="topo-empresa">{s.empresa.nome}</p>
            <p className="topo-usuario">
              {s.nome ?? s.email} · atendido por {s.empresa.atendente === 'NOVA' ? 'Nova Tratores' : 'Castro Peças'}
            </p>
          </div>
        </div>
        <div className="topo-acoes">
          <Link href="/parceiros/carrinho" className="carrinho" aria-label={`Carrinho: ${noCarrinho} ${noCarrinho === 1 ? 'item' : 'itens'}`}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.4 11.2a1 1 0 001 .8h9.2a1 1 0 001-.8L20 8H6M9 20h.01M17 20h.01" />
            </svg>
            {noCarrinho > 0 && <span className="contador">{noCarrinho > 99 ? '99+' : noCarrinho}</span>}
          </Link>
          <form action={sair}>
            <button type="submit" className="botao-texto">
              Sair
            </button>
          </form>
        </div>
      </header>
      <main className="conteudo">{children}</main>
      <NavInferior />
    </div>
  )
}
