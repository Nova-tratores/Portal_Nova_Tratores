'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { tirarMidiaAcao } from './acoes-midias'

type Midia = { id: string; titulo: string; tipo: 'imagem' | 'video' | 'pdf'; minha: boolean }

export function EnviarMidia() {
  const router = useRouter()
  const [titulo, setTitulo] = useState('')
  const [estado, setEstado] = useState<{ ok?: boolean; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)

  async function enviar() {
    const f = arquivo.current?.files?.[0]
    if (!f) return setEstado({ texto: 'Escolha um arquivo.' })
    if (f.size > 25 * 1024 * 1024) return setEstado({ texto: 'Arquivo maior que 25 MB.' })
    setEnviando(true); setEstado({ texto: 'Enviando…', ok: true })
    const fd = new FormData()
    fd.append('arquivo', f)
    fd.append('titulo', titulo)
    const r = await fetch('/parceiros/midias/enviar', { method: 'POST', body: fd })
    const j = await r.json().catch(() => ({}))
    setEnviando(false)
    if (r.ok && j.ok) {
      setEstado({ ok: true, texto: 'Mídia enviada.' })
      setTitulo('')
      if (arquivo.current) arquivo.current.value = ''
      router.refresh()
    } else setEstado({ texto: j.erro || 'Não deu para enviar.' })
  }

  return (
    <details className="caixa">
      <summary>Adicionar mídia da sua empresa</summary>
      <p className="sub">Foto (JPG, PNG, WEBP), vídeo (MP4, MOV) ou PDF, até 25 MB. Só a sua empresa vê.</p>
      <div className="linha-form">
        <input className="campo" placeholder="Nome (opcional)" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,application/pdf" />
        <button type="button" className="botao" disabled={enviando} onClick={enviar}>{enviando ? 'Enviando…' : 'Enviar'}</button>
      </div>
      {estado && <p className={estado.ok ? 'aviso-ok-linha' : 'erro'} role="status">{estado.texto}</p>}
    </details>
  )
}

export function GradeMidias({ midias }: { midias: Midia[] }) {
  const router = useRouter()
  const [erro, setErro] = useState('')
  if (midias.length === 0) return <div className="vazio"><p>Nenhuma mídia aqui ainda.</p></div>
  return (
    <>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="midias-grade">
        {midias.map((m) => {
          const url = `/parceiros/midias/arquivo/${m.id}`
          return (
            <div key={m.id} className="midia">
              {m.tipo === 'imagem' ? (
                <a href={url} target="_blank" rel="noopener"><img className="midia-capa" src={url} alt={m.titulo} loading="lazy" /></a>
              ) : m.tipo === 'video' ? (
                <video className="midia-capa" src={url} preload="metadata" controls playsInline />
              ) : (
                <a href={url} target="_blank" rel="noopener" className="midia-capa">PDF</a>
              )}
              <span className="midia-titulo">{m.titulo}</span>
              <div className="midia-acoes">
                <a href={`${url}?baixar=1`}>Baixar</a>
                {m.minha && (
                  <button type="button" onClick={async () => {
                    if (!confirm(`Tirar "${m.titulo}"?`)) return
                    const r = await tirarMidiaAcao(m.id)
                    if (r.ok) router.refresh(); else setErro(r.erro ?? 'Erro')
                  }}>Tirar</button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
