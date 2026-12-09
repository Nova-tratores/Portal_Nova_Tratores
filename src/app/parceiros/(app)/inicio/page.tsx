import Link from 'next/link'
import { exigirSessao } from '@/lib/parceiros-app/auth/sessao'
import { listarMidias } from '@/lib/parceiros-app/midias'
import { LinhaCatalogos } from './LinhaCatalogos'

// Início do parceiro (09/12, pedido do José): 3D em cartões no topo, uma linha com os catálogos
// Mahindra e, embaixo, as mídias mais novas da Nova.
export default async function Inicio() {
  const s = await exigirSessao()
  const temCatalogo = s.empresa.modulos.includes('catalogo')
  const temMidias = s.empresa.modulos.includes('midias')
  const midias = temMidias ? (await listarMidias(s, 'nova')).slice(0, 8) : []
  const primeiroNome = (s.nome ?? '').split(' ')[0]

  return (
    <section className="inicio">
      <h1>Olá{primeiroNome ? `, ${primeiroNome}` : ''}</h1>

      {temCatalogo && (
        <div className="inicio-3d">
          <iframe src="/parceiros/3d/index.html?vitrine=1" title="Catálogo 3D Mahindra 6075" allow="fullscreen" />
          <Link href="/parceiros/catalogo?aba=3d" className="inicio-3d-cheia">Abrir em tela cheia ›</Link>
        </div>
      )}

      {temCatalogo && (
        <div className="inicio-bloco">
          <div className="inicio-titulo">
            <h2>Catálogos Mahindra</h2>
            <Link href="/parceiros/catalogo">Ver todos ›</Link>
          </div>
          <LinhaCatalogos />
        </div>
      )}

      {temMidias && (
        <div className="inicio-bloco">
          <div className="inicio-titulo">
            <h2>Mídias</h2>
            <Link href="/parceiros/midias">Ver todas ›</Link>
          </div>
          {midias.length === 0 ? (
            <p className="sub">Nenhuma mídia da Nova ainda.</p>
          ) : (
            <div className="linha-rolar">
              {midias.map((m) => {
                const url = `/parceiros/midias/arquivo/${m.id}`
                return (
                  <Link key={m.id} href="/parceiros/midias" className="cartao-midia">
                    {m.tipo === 'imagem' ? (
                      <img src={url} alt={m.titulo} loading="lazy" />
                    ) : m.tipo === 'video' ? (
                      <video src={url} preload="metadata" muted playsInline />
                    ) : (
                      <span className="cartao-pdf">PDF</span>
                    )}
                    <strong>{m.titulo}</strong>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
