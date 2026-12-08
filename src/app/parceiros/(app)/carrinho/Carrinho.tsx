'use client'

// 08/12/2026 (José): por enquanto o parceiro NÃO envia pedido pelo portal — ele consulta,
// monta o carrinho e EXPORTA a lista (copiar, planilha, WhatsApp) para mandar ao vendedor.
// A exportação é montada aqui no navegador, com o que já está na tela (sem preço: não existe).
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { confirmarListaAcao, lerListaAcao, limparAcao, quantidadeAcao, removerAcao, textoLivreAcao } from '../acoes-pecas'

type Item = { id: string; codigo: string | null; texto_livre: string | null; descricao: string | null; unidade: string | null; quantidade: number; origem: string }
type LinhaLida = { linha: number; original: string; codigo: string | null; quantidade: number; descricao: string | null; status: 'ok' | 'nao_encontrado' }

const qtdBR = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 3 })

function textoDaLista(itens: Item[], empresa: string): string {
  const linhas = itens.map((i) =>
    i.codigo ? `${qtdBR(i.quantidade)} × ${i.codigo} — ${i.descricao ?? ''}` : `${qtdBR(i.quantidade)} × (sem código) ${i.texto_livre ?? ''}`)
  return `Pedido de peças · ${empresa}\n${new Date().toLocaleDateString('pt-BR')}\n\n${linhas.join('\n')}\n\n${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`
}

function baixarPlanilha(itens: Item[], empresa: string) {
  // CSV com ";" e BOM: o Excel em português abre direto, com acentos certos
  const cel = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const linhas = [
    ['Código', 'Descrição', 'Unidade', 'Quantidade'].map(cel).join(';'),
    ...itens.map((i) => [i.codigo ?? '', i.descricao ?? i.texto_livre ?? '', i.unidade ?? '', qtdBR(i.quantidade)].map(cel).join(';')),
  ]
  const blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `pecas_${empresa.replace(/[^\w]+/g, '_').toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export function Carrinho({ itens, empresa }: { itens: Item[]; empresa: string }) {
  const router = useRouter()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [texto, setTexto] = useState({ t: '', q: '1' })
  const [lista, setLista] = useState<{ aberto: boolean; texto: string; previa: LinhaLida[] | null }>({ aberto: false, texto: '', previa: null })

  async function rodar(fn: () => Promise<{ ok: boolean; erro?: string }>) {
    setOcupado(true); setErro(''); setAviso('')
    const r = await fn()
    setOcupado(false)
    if (!r.ok) setErro(r.erro ?? 'Erro')
    else router.refresh()
    return r.ok
  }

  async function lerLista() {
    setOcupado(true); setErro('')
    const r = await lerListaAcao(lista.texto)
    setOcupado(false)
    if (r.ok) setLista((l) => ({ ...l, previa: r.dados ?? [] }))
    else setErro(r.erro)
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoDaLista(itens, empresa))
      setAviso('Lista copiada. É só colar na conversa com o vendedor.')
    } catch {
      setErro('Não deu para copiar neste aparelho. Use “Baixar planilha” ou “WhatsApp”.')
    }
  }

  const semCodigo = itens.filter((i) => !i.codigo).length

  return (
    <div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {aviso && <p className="aviso-ok-linha" role="status">{aviso}</p>}

      {itens.length === 0 ? (
        <div className="vazio">
          <p>O carrinho está vazio.</p>
          <Link className="botao botao-linha" href="/parceiros/pecas">Buscar peças</Link>
        </div>
      ) : (
        <>
          <ul className="lista-pecas">
            {itens.map((i) => (
              <li key={i.id} className={i.codigo ? 'peca' : 'peca peca-sem-codigo'}>
                <div className="peca-info">
                  {i.codigo ? <span className="codigo">{i.codigo}</span> : <span className="selo-ambar">sem código</span>}
                  <span>{i.descricao ?? i.texto_livre}</span>
                </div>
                <div className="peca-acao">
                  <input
                    className="qtd" type="number" inputMode="decimal" min={1} defaultValue={i.quantidade} aria-label="Quantidade"
                    onBlur={(e) => { if (Number(e.target.value) !== i.quantidade) void rodar(() => quantidadeAcao(i.id, e.target.value)) }}
                  />
                  <button type="button" className="botao-x" disabled={ocupado} onClick={() => rodar(() => removerAcao(i.id))} aria-label="Tirar do carrinho">×</button>
                </div>
              </li>
            ))}
          </ul>

          <div className="caixa caixa-envio">
            <h2>Exportar a lista</h2>
            <p className="sub">
              {itens.length} {itens.length === 1 ? 'item' : 'itens'}{semCodigo ? ` (${semCodigo} sem código)` : ''}. Mande para o seu vendedor da
              Nova Tratores: o orçamento chega por ele.
            </p>
            <div className="botoes-exportar">
              <button type="button" className="botao" onClick={copiar}>Copiar lista</button>
              <button type="button" className="botao botao-linha" onClick={() => { baixarPlanilha(itens, empresa); setAviso('Planilha baixada.') }}>Baixar planilha</button>
              <a className="botao botao-whats" target="_blank" rel="noopener noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(textoDaLista(itens, empresa))}`}>WhatsApp</a>
            </div>
            <button type="button" className="botao-texto" disabled={ocupado}
              onClick={() => { if (confirm('Tirar todos os itens do carrinho?')) void rodar(() => limparAcao()) }}>Limpar carrinho</button>
          </div>
        </>
      )}

      <details className="caixa">
        <summary>Não sei o código</summary>
        <p className="sub">Descreva a peça (modelo da máquina, onde fica). Ela vai na lista como “sem código”.</p>
        <div className="linha-form">
          <input className="campo" placeholder="ex.: filtro do hidráulico do 6075" value={texto.t} onChange={(e) => setTexto({ ...texto, t: e.target.value })} />
          <input className="qtd" type="number" min={1} value={texto.q} onChange={(e) => setTexto({ ...texto, q: e.target.value })} aria-label="Quantidade" />
          <button type="button" className="botao" disabled={ocupado || texto.t.trim().length < 3}
            onClick={async () => { if (await rodar(() => textoLivreAcao(texto.t, texto.q))) setTexto({ t: '', q: '1' }) }}>Pôr</button>
        </div>
      </details>

      <details className="caixa" open={lista.aberto} onToggle={(e) => setLista((l) => ({ ...l, aberto: (e.target as HTMLDetailsElement).open }))}>
        <summary>Colar uma lista</summary>
        <p className="sub">Uma peça por linha: código e quantidade. Ex.: <code>006016642V91 2</code> ou <code>2x 87059S96</code>.</p>
        <textarea className="campo" rows={6} value={lista.texto} onChange={(e) => setLista({ ...lista, texto: e.target.value, previa: null })} placeholder={'006016642V91 2\n87059S96 x4'} />
        {!lista.previa ? (
          <button type="button" className="botao" disabled={ocupado || !lista.texto.trim()} onClick={lerLista}>Conferir</button>
        ) : (
          <>
            <ul className="previa">
              {lista.previa.map((l) => (
                <li key={l.linha} className={l.status}>
                  <span>{l.status === 'ok' ? '✓' : '?'}</span>
                  <span>{l.status === 'ok' ? `${l.quantidade} × ${l.codigo} · ${l.descricao}` : `${l.original} (vai como “sem código”)`}</span>
                </li>
              ))}
            </ul>
            <button type="button" className="botao" disabled={ocupado}
              onClick={async () => { if (await rodar(() => confirmarListaAcao(lista.previa!))) setLista({ aberto: false, texto: '', previa: null }) }}>
              Pôr {lista.previa.length} no carrinho
            </button>
          </>
        )}
      </details>
    </div>
  )
}
