import Link from 'next/link'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { listarMidias } from '@/lib/parceiros-app/midias'
import { EmBreve } from '../EmBreve'
import { EnviarMidia, GradeMidias } from './GradeMidias'

export default async function PaginaMidias({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const s = await exigirSessao()
  if (!s.empresa.modulos.includes('midias')) {
    return <EmBreve titulo="Mídias" texto="Sua empresa ainda não tem esta parte liberada. Fale com a Nova Tratores." etapa="liberação" />
  }
  const aba = (await searchParams).aba === 'minhas' ? 'minhas' : 'nova'
  const midias = await listarMidias(s, aba)
  return (
    <section>
      <h1>Mídias</h1>
      <p className="sub">Artes e vídeos para divulgar. Baixe e use nas suas redes.</p>
      <nav className="abas-midia">
        <Link href="/parceiros/midias" className={aba === 'nova' ? 'ativa' : ''}>Da Nova Tratores</Link>
        <Link href="/parceiros/midias?aba=minhas" className={aba === 'minhas' ? 'ativa' : ''}>Da {s.empresa.nome}</Link>
      </nav>
      {aba === 'minhas' && <EnviarMidia />}
      <GradeMidias midias={midias} />
    </section>
  )
}
