import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { EmBreve } from '../EmBreve'

export default async function Pagina() {
  await exigirSessao()
  return <EmBreve titulo="Carrinho" texto="Itens que você vai pedir, sem preço: o orçamento vem pelo vendedor." etapa="F1 (passo 1.3)" />
}
