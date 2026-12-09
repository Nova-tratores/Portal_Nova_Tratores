'use client'

// Catálogo Mahindra para o parceiro: o MESMO catálogo do portal (componente CatalogoNovo, que já é
// público e sem preço) filtrado só na Mahindra, sem o editor de bolinhas; e a aba 3D (6075/6075L).
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import CatalogoNovo from '@/components/ppv/CatalogoNovo'
import { adicionarAcao } from '../(app)/acoes-pecas'

export function CatalogoParceiro({ empresa, noCarrinho, podeCarrinho, modeloInicial, abaInicial = 'pecas' }: { empresa: string; noCarrinho: number; podeCarrinho: boolean; modeloInicial?: string; abaInicial?: 'pecas' | '3d' }) {
  const router = useRouter()
  const [aba, setAba] = useState<'pecas' | '3d'>(abaInicial)
  const [aviso, setAviso] = useState('')
  const [qtdCarrinho, setQtdCarrinho] = useState(noCarrinho)
  // o catálogo chama onSelecionarPeca uma vez por unidade: junta os cliques e manda de uma vez
  const fila = useRef<Map<string, number>>(new Map())
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function selecionar(p: { code: string; name: string }) {
    if (!podeCarrinho) return
    fila.current.set(p.code, (fila.current.get(p.code) ?? 0) + 1)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const lote = [...fila.current.entries()]
      fila.current.clear()
      for (const [codigo, qtd] of lote) {
        const r = await adicionarAcao(codigo, qtd)
        if (r.ok) {
          setQtdCarrinho((n) => n + 1)
          setAviso(`${qtd} × ${codigo} no carrinho`)
        } else {
          setAviso(r.erro === 'Código não encontrado.' ? `${codigo} não está na lista de peças da Nova. Anote e fale com o vendedor.` : r.erro)
        }
      }
      router.refresh()
      setTimeout(() => setAviso(''), 3500)
    }, 250)
  }

  return (
    <div className="cat-par">
      <header className="cat-topo">
        <Link href="/parceiros/inicio" className="cat-voltar" aria-label="Voltar ao início">‹</Link>
        <img src="/Logo_Nova.png" alt="Nova Tratores" className="cat-logo" />
        <div className="cat-titulo">
          <strong>Catálogo Mahindra</strong>
          <span>{empresa}</span>
        </div>
        <nav className="cat-abas" aria-label="Tipo de catálogo">
          <button type="button" className={aba === 'pecas' ? 'ativa' : ''} onClick={() => setAba('pecas')}>Peças</button>
          <button type="button" className={aba === '3d' ? 'ativa' : ''} onClick={() => setAba('3d')}>3D</button>
        </nav>
        {podeCarrinho && (
          <Link href="/parceiros/carrinho" className="cat-carrinho">
            Carrinho{qtdCarrinho > 0 ? ` (${qtdCarrinho})` : ''}
          </Link>
        )}
      </header>
      {aviso && <div className="cat-aviso" role="status">{aviso}</div>}

      <main className="cat-corpo">
        {aba === 'pecas' ? (
          <div className="cat-pecas">
            <CatalogoNovo
              soMarca="mahindra"
              semEdicao
              rotuloAdicionar="Pôr no carrinho"
              modeloInicialSlug={modeloInicial}
              userName={empresa}
              onSelecionarPeca={podeCarrinho ? selecionar : () => {}}
            />
          </div>
        ) : (
          <div className="cat-3d">
            <iframe src="/parceiros/3d/index.html?vitrine=1" title="Catálogo 3D Mahindra 6075" allow="fullscreen" />
            <a className="cat-tela-cheia" href="/parceiros/3d/index.html?vitrine=1" target="_blank" rel="noopener">Abrir o 3D em outra aba</a>
          </div>
        )}
      </main>
    </div>
  )
}
