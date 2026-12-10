'use client'
// Saúde da Empresa (caixas) dentro do Portal: busca a tela com o login e mostra num quadro.
// A tela navega por #/rota, então vai como blob (endereço próprio) e não como srcDoc.
// O PDF da nota de venda precisa do login: a tela pede por postMessage ({tipo:'saude-pdf', conta, pedido})
// e esta página busca em /api/empresa/nota e mostra numa janela por cima.
import { useEffect, useState } from 'react'
import { fetchAuth } from '@/lib/auth/client'

type PdfAberto = { titulo: string; url: string | null; erro: string | null }

export default function SaudeEmpresaPage() {
  const [url, setUrl] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [pdf, setPdf] = useState<PdfAberto | null>(null)

  useEffect(() => {
    let vivo = true
    let criada: string | null = null
    fetchAuth('/api/saude-empresa/prototipo')
      .then(async (r) => {
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `Erro ${r.status}`) }
        return r.text()
      })
      .then((t) => {
        if (!vivo) return
        criada = URL.createObjectURL(new Blob([t], { type: 'text/html' }))
        setUrl(criada)
      })
      .catch((e) => { if (vivo) setErro(e.message) })
    return () => { vivo = false; if (criada) URL.revokeObjectURL(criada) }
  }, [])

  // pedido de PDF vindo da tela (iframe)
  useEffect(() => {
    let pdfUrl: string | null = null
    const ouvir = async (ev: MessageEvent) => {
      const d = ev.data as { tipo?: string; conta?: string; pedido?: string; nf?: string } | null
      if (!d || d.tipo !== 'saude-pdf' || !/^\d+$/.test(String(d.pedido || ''))) return
      const titulo = `Nota fiscal ${d.nf ? 'nº ' + d.nf : ''} · pedido ${d.pedido}`
      setPdf({ titulo, url: null, erro: null })
      try {
        const r = await fetchAuth(`/api/empresa/nota?conta=${encodeURIComponent(String(d.conta || 'NOVA'))}&pedido=${encodeURIComponent(String(d.pedido))}`)
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.erro || j.error || `Erro ${r.status}`) }
        const b = await r.blob()
        if (pdfUrl) URL.revokeObjectURL(pdfUrl)
        pdfUrl = URL.createObjectURL(b)
        setPdf({ titulo, url: pdfUrl, erro: null })
      } catch (e) {
        setPdf({ titulo, url: null, erro: (e as Error).message })
      }
    }
    window.addEventListener('message', ouvir)
    return () => { window.removeEventListener('message', ouvir); if (pdfUrl) URL.revokeObjectURL(pdfUrl) }
  }, [])

  if (erro) return <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>{erro}</div>
  if (!url) return <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif', color: '#6b6b6b' }}>Carregando a Saúde da Empresa…</div>
  return (
    <>
      <iframe
        title="Saúde da Empresa"
        src={url}
        style={{ width: '100%', height: 'calc(100vh - 64px)', border: 0, display: 'block', background: '#fff' }}
      />
      {pdf && (
        <div role="dialog" aria-modal="true" aria-label={pdf.titulo}
          style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setPdf(null)}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 10, width: 'min(1000px, calc(100% - 24px))', height: 'calc(100% - 48px)', display: 'flex', flexDirection: 'column', borderTop: '3px solid #dc2626', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderBottom: '1px solid #eee', fontFamily: 'system-ui, sans-serif' }}>
              <b style={{ flex: 1 }}>{pdf.titulo}</b>
              {pdf.url && <a href={pdf.url} download={`${pdf.titulo}.pdf`} style={{ fontSize: 14 }}>Baixar</a>}
              <button type="button" onClick={() => setPdf(null)} aria-label="Fechar" style={{ border: 0, background: 'none', fontSize: 22, cursor: 'pointer' }}>×</button>
            </div>
            {pdf.erro ? <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>Não deu para abrir o PDF: {pdf.erro}</div>
              : pdf.url ? <iframe title={pdf.titulo} src={pdf.url} style={{ flex: 1, border: 0 }} />
              : <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif', color: '#6b6b6b' }}>Buscando o PDF…</div>}
          </div>
        </div>
      )}
    </>
  )
}
