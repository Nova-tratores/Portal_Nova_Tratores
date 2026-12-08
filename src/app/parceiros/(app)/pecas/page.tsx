import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { EmBreve } from '../EmBreve'

export default async function Pagina() {
  await exigirSessao()
  return <EmBreve titulo="Peças" texto="Busque pelo código ou pela descrição e monte o carrinho." etapa="F1 (passo 1.2)" />
}
