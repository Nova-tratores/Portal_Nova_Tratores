import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { listarCarrinho } from '@/lib/parceiros-app/pecas'
import { EmBreve } from '../EmBreve'
import { Carrinho } from './Carrinho'

export default async function PaginaCarrinho() {
  const s = await exigirSessao()
  if (!s.empresa.modulos.includes('pecas')) {
    return <EmBreve titulo="Carrinho" texto="Sua empresa ainda não tem a parte de peças liberada." etapa="liberação" />
  }
  const itens = await listarCarrinho(s)
  return (
    <section>
      <h1>Carrinho</h1>
      <p className="sub">Monte a lista e exporte para mandar ao seu vendedor. Ninguém da Nova vê o seu carrinho.</p>
      <Carrinho itens={itens} empresa={s.empresa.nome} />
    </section>
  )
}
