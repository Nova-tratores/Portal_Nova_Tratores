import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { EmBreve } from '../EmBreve'

export default async function Pagina() {
  await exigirSessao()
  return <EmBreve titulo="Kits de revisão" texto="Kits por modelo Mahindra e horímetro, com aviso de kit incorreto." etapa="F1 (passo 1.7)" />
}
