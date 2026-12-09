import Link from 'next/link'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'

const ATALHOS = [
  { href: '/parceiros/pecas', titulo: 'Consultar peças', texto: 'Busque pelo código ou pela descrição' },
  { href: '/parceiros/catalogo', titulo: 'Catálogo Mahindra', texto: 'Todos os catálogos e o 3D' },
  { href: '/parceiros/midias', titulo: 'Mídias', texto: 'Artes para suas redes' },
  { href: '/parceiros/carrinho', titulo: 'Meu carrinho', texto: 'Monte a lista e exporte para o vendedor' },
]

export default async function Inicio() {
  const s = await exigirSessao()
  const primeiroNome = (s.nome ?? '').split(' ')[0]
  return (
    <section>
      <img src="/Logo_Nova.png" alt="Nova Tratores" className="inicio-logo" />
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
