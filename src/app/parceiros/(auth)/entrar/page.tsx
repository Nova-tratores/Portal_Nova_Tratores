import { redirect } from 'next/navigation'
import { lerSessao } from '@/lib/parceiros-app/auth/sessao'
import { FormEntrar } from './FormEntrar'

export default async function PaginaEntrar() {
  // já logado? vai direto para o início
  if (await lerSessao()) redirect('/parceiros/inicio')

  return (
    <main className="entrar">
      <div className="cartao">
        <p className="marca">NOVA TRATORES</p>
        <h1>Portal de Parceiros</h1>
        <p className="sub">Peças, kits de revisão e materiais da Nova Tratores.</p>
        <FormEntrar />
      </div>
    </main>
  )
}
