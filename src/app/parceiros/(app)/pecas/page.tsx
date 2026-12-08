import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { EmBreve } from '../EmBreve'
import { BuscaPecas } from './BuscaPecas'

export default async function PaginaPecas() {
  const s = await exigirSessao()
  if (!s.empresa.modulos.includes('pecas')) {
    return <EmBreve titulo="Peças" texto="Sua empresa ainda não tem esta parte liberada. Fale com a Nova Tratores." etapa="liberação" />
  }
  return (
    <section>
      <h1>Peças</h1>
      <p className="sub">Busque pelo código ou pela descrição e ponha no carrinho para exportar a lista.</p>
      <BuscaPecas />
    </section>
  )
}
