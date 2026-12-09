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

  return (
    <div className="linha-rolar">
      {modelos.map((m) => (
        <Link key={m.slug} href={`/parceiros/catalogo?modelo=${encodeURIComponent(m.slug)}`} className="cartao-modelo">
          {m.image_url ? <img src={m.image_url} alt={m.nome} loading="lazy" /> : <span className="cartao-pdf">{m.nome}</span>}
          <strong>{m.nome}</strong>
          <span>{m.figuras} figuras</span>
        </Link>
      ))}
    </div>
  )
}
