'use client'

import { useEffect, useRef, useState } from 'react'
import { adicionarAcao, buscarAcao } from '../acoes-pecas'

type Peca = { codigo: string; descricao: string; unidade: string | null }

export function BuscaPecas() {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<Peca[] | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)
  const [qtd, setQtd] = useState<Record<string, string>>({})
  const ultima = useRef(0)

  useEffect(() => {
    const termo = q.trim()
    if (termo.length < 2) return
    const n = ++ultima.current
    const t = setTimeout(async () => {
      setCarregando(true)
      const r = await buscarAcao(termo)
      if (n !== ultima.current) return // chegou resposta velha
      setCarregando(false)
      if (r.ok) setRes(r.dados ?? [])
      else setAviso({ ok: false, texto: r.erro })
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  async function adicionar(p: Peca) {
    const quantidade = qtd[p.codigo] || '1'
    const r = await adicionarAcao(p.codigo, quantidade)
    setAviso(r.ok ? { ok: true, texto: `${quantidade} × ${p.codigo} no carrinho` } : { ok: false, texto: r.erro })
    if (r.ok) setQtd((x) => ({ ...x, [p.codigo]: '' }))
  }

  const termoCurto = q.trim().length < 2
  return (
    <div>
      <div className="busca-fixa">
        <input
          className="campo-busca" type="search" inputMode="search" autoFocus autoComplete="off"
          placeholder="Código ou descrição (ex.: filtro hidr)" value={q}
          onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length < 2) setRes(null) }}
          aria-label="Buscar peça"
        />
      </div>
      {aviso && <p role="status" className={aviso.ok ? 'aviso-ok-linha' : 'erro'}>{aviso.texto}</p>}
      {carregando && !termoCurto && <p className="sub">Procurando…</p>}
      {res && !termoCurto && res.length === 0 && !carregando && (
        <div className="vazio">
          <p>Nada encontrado para “{q.trim()}”.</p>
          <p className="sub">Não achou? No carrinho dá para incluir a peça descrevendo ela (“Não sei o código”).</p>
        </div>
      )}
      <ul className="lista-pecas">
        {res?.map((p) => (
          <li key={p.codigo} className="peca">
            <div className="peca-info">
              <button type="button" className="codigo" title="Copiar código" onClick={() => navigator.clipboard?.writeText(p.codigo)}>{p.codigo}</button>
              <span>{p.descricao}</span>
              {p.unidade && <span className="un">{p.unidade}</span>}
            </div>
            <div className="peca-acao">
              <input
                className="qtd" type="number" inputMode="decimal" min={1} placeholder="1" aria-label={`Quantidade de ${p.codigo}`}
                value={qtd[p.codigo] ?? ''} onChange={(e) => setQtd((x) => ({ ...x, [p.codigo]: e.target.value }))}
              />
              <button type="button" className="botao-mais" onClick={() => adicionar(p)} aria-label={`Pôr ${p.codigo} no carrinho`}>+</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
