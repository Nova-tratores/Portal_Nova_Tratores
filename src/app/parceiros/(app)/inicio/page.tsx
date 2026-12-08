import Link from 'next/link'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'

const ATALHOS = [
  { href: '/parceiros/pecas', titulo: 'Consultar peças', texto: 'Busque pelo código ou pela descrição' },
  { href: '/parceiros/kits', titulo: 'Kits de revisão', texto: 'Por modelo e horímetro' },
  { href: '/parceiros/midias', titulo: 'Mídias', texto: 'Artes para suas redes' },
  { href: '/parceiros/carrinho', titulo: 'Meu carrinho', texto: 'Monte a lista e exporte para o vendedor' },
]

export default async function Inicio() {
  const s = await exigirSessao()
  const primeiroNome = (s.nome ?? '').split(' ')[0]
  return (
    <section>
      <h1>Olá{primeiroNome ? `, ${primeiroNome}` : ''}</h1>
      <p className="sub">O que você precisa hoje?</p>
      <div className="atalhos">
        {ATALHOS.map((a) => (
          <Link key={a.href} href={a.href} className="atalho">
            <strong>{a.titulo}</strong>
            <span>{a.texto}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
