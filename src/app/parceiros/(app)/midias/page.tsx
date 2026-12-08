import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { EmBreve } from '../EmBreve'

export default async function Pagina() {
  await exigirSessao()
  return <EmBreve titulo="Mídias" texto="Artes e vídeos da Nova Tratores prontos para compartilhar." etapa="F2" />
}
