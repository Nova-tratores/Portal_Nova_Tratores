import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { EmBreve } from '../EmBreve'

export default async function Pagina() {
  await exigirSessao()
  return <EmBreve titulo="Pedidos" texto="Acompanhe suas solicitações de peças." etapa="F1 (passo 1.4)" />
}
