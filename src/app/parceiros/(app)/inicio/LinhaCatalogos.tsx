'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

// Linha de catálogos Mahindra no Início. Usa a mesma lista pública que o catálogo usa
// (/api/catalogo?acao=modelos: nome, foto e quantidade de figuras, sem preço).
type Modelo = { slug: string; nome: string; marca: string; image_url: string | null; figuras: number }

export function LinhaCatalogos() {
  const [modelos, setModelos] = useState<Modelo[] | null>(null)

  useEffect(() => {
    fetch('/api/catalogo?acao=modelos')
      .then((r) => r.json())
      .then((d) => setModelos((Array.isArray(d) ? d : []).filter((m: Modelo) => /mahindra/i.test(m.marca || ''))))
      .catch(() => setModelos([]))
  }, [])

  if (modelos === null) return <p className="sub">Carregando catálogos…</p>
  if (modelos.length === 0) return <p className="sub">Nenhum catálogo encontrado.</p>

  // Esteira (pedido do José 09/12): a lista vai DUAS vezes seguidas e anda até a metade; quando a
  // 1ª cópia sai, a 2ª está no lugar dela, então o laço não dá "pulo". Para ao passar o mouse/dedo.
  const cartao = (m: Modelo, copia: boolean) => (
    <Link key={(copia ? 'b-' : 'a-') + m.slug} href={`/parceiros/catalogo?modelo=${encodeURIComponent(m.slug)}`} className="cartao-modelo"
      aria-hidden={copia || undefined} tabIndex={copia ? -1 : undefined}>
      {m.image_url ? <img src={m.image_url} alt={copia ? '' : m.nome} loading="lazy" /> : <span className="cartao-pdf">{m.nome}</span>}
      <strong>{m.nome}</strong>
      <span>{m.figuras} figuras</span>
    </Link>
  )

  return (
    <div className="esteira">
      <div className="esteira-trilho" style={{ animationDuration: `${modelos.length * 6}s` }}>
        {modelos.map((m) => cartao(m, false))}
        {modelos.map((m) => cartao(m, true))}
      </div>
    </div>
  )
}
