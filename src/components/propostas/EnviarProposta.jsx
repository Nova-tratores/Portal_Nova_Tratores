'use client'
// "Enviar ao cliente": gera o PDF, guarda num link privado (60 dias) e abre o
// WhatsApp/e-mail com a mensagem pronta. Registra quando/como foi enviada e,
// se estava em "Enviar proposta", a proposta anda para "Aguardando resposta cliente".
import { useEffect, useState } from 'react'
import { X, MessageCircle, Mail, Download } from 'lucide-react'
import { fetchAuth } from '@/lib/auth/client'
import { gerarPdfProposta, nomeArquivoPdf } from '@/lib/propostas/pdf-proposta'
import { totaisItens, formatBRL } from '@/lib/propostas/itens'

const soDigitos = (s) => String(s || '').replace(/\D/g, '')
const foneWa = (s) => { const d = soDigitos(s); if (!d) return ''; return d.startsWith('55') && d.length >= 12 ? d : `55${d}` }

export default function EnviarProposta({ proposta, itens, obsPagamento, onClose, onEnviado }) {
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    fetchAuth(`/api/propostas/${proposta.id}/enviar`).then(r => r.json())
      .then(j => { setTelefone(j.telefone || ''); setEmail(j.email || '') })
      .catch(() => null).finally(() => setCarregando(false))
  }, [proposta.id])

  const total = totaisItens(itens).liquido
  const primeiroNome = String(proposta.Cliente || '').trim().split(/\s+/)[0] || ''
  const nomeCap = primeiroNome ? primeiroNome[0].toUpperCase() + primeiroNome.slice(1).toLowerCase() : ''
  const maquinas = itens.map(i => `${i.marca} ${i.modelo}`.trim()).filter(Boolean).join(' + ')
  const mensagem = (link) => `Olá${nomeCap ? `, ${nomeCap}` : ''}! Segue a proposta nº ${proposta.id} da Nova Tratores${maquinas ? ` (${maquinas})` : ''}, no valor de R$ ${formatBRL(total)}.\n\n${link}\n\nQualquer dúvida estou à disposição.`

  const enviar = async (canal) => {
    setErro('')
    if (canal === 'whatsapp' && soDigitos(telefone).length < 10) { setErro('Coloque o telefone com DDD.'); return }
    if (canal === 'email' && !/\S+@\S+\.\S+/.test(email)) { setErro('Coloque um e-mail válido.'); return }
    // a janela do WhatsApp abre JÁ (no clique), senão o navegador bloqueia o pop-up
    const janela = canal === 'whatsapp' ? window.open('about:blank', '_blank') : null
    setOcupado(canal)
    try {
      const doc = await gerarPdfProposta({ proposta, itens, obsPagamento })
      const fd = new FormData()
      fd.append('canal', canal)
      if (canal === 'pdf') doc.save(nomeArquivoPdf(proposta))
      else fd.append('pdf', doc.output('blob'), nomeArquivoPdf(proposta))
      const r = await fetchAuth(`/api/propostas/${proposta.id}/enviar`, { method: 'POST', body: fd })
      const j = await r.json().catch(() => ({}))
      if (!r.ok && !j.link) throw new Error(j.error || `Erro ${r.status}`)
      if (canal === 'whatsapp') {
        const url = `https://wa.me/${foneWa(telefone)}?text=${encodeURIComponent(mensagem(j.link))}`
        if (janela) janela.location.href = url; else window.open(url, '_blank')
      } else if (canal === 'email') {
        window.location.href = `mailto:${email}?subject=${encodeURIComponent(`Proposta nº ${proposta.id} - Nova Tratores`)}&body=${encodeURIComponent(mensagem(j.link))}`
      }
      if (!r.ok) setErro(j.error || 'Enviado, mas não consegui registrar o envio.')
      else { onEnviado?.({ canal, mudouStatus: j.mudouStatus }); onClose() }
    } catch (e) {
      janela?.close()
      setErro(e?.message || String(e))
    } finally { setOcupado('') }
  }

  const input = 'w-full bg-white border border-zinc-200 rounded-lg px-3 py-2.5 text-[14px] outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-400'
  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-[10003] p-4" onClick={e => { if (e.target === e.currentTarget && !ocupado) onClose() }}>
      <div className="bg-white w-[460px] max-w-full rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-bold text-zinc-900">Enviar proposta #{proposta.id}</h2>
            <p className="text-[12.5px] text-zinc-500">{proposta.Cliente} · R$ {formatBRL(total)}</p>
          </div>
          <button onClick={onClose} disabled={!!ocupado} className="w-8 h-8 rounded-lg text-zinc-400 hover:bg-zinc-100 flex items-center justify-center cursor-pointer"><X size={18} /></button>
        </div>
        <div className="p-5 flex flex-col gap-3">
          <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-zinc-600">WhatsApp do cliente</span>
            <input className={input} value={telefone} onChange={e => setTelefone(e.target.value)} placeholder={carregando ? 'buscando no cadastro…' : '(14) 99999-9999'} /></label>
          <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-zinc-600">E-mail do cliente</span>
            <input className={input} value={email} onChange={e => setEmail(e.target.value)} placeholder={carregando ? 'buscando no cadastro…' : 'cliente@email.com'} /></label>
          <p className="text-[12px] text-zinc-500">O cliente recebe um link do PDF (vale 60 dias). Se a proposta estiver em “Enviar proposta”, ela passa para “Aguardando resposta cliente”.</p>
          {erro && <div className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 whitespace-pre-line">{erro}</div>}
        </div>
        <div className="px-5 py-4 border-t border-zinc-200 flex flex-wrap gap-2 justify-end">
          <button onClick={() => enviar('pdf')} disabled={!!ocupado} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-100 text-zinc-700 text-sm font-semibold hover:bg-zinc-200 disabled:opacity-50 cursor-pointer">
            <Download size={16} /> {ocupado === 'pdf' ? 'Gerando…' : 'Só baixar'}
          </button>
          <button onClick={() => enviar('email')} disabled={!!ocupado} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-800 text-white text-sm font-semibold hover:bg-zinc-900 disabled:opacity-50 cursor-pointer">
            <Mail size={16} /> {ocupado === 'email' ? 'Gerando…' : 'E-mail'}
          </button>
          <button onClick={() => enviar('whatsapp')} disabled={!!ocupado} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">
            <MessageCircle size={16} /> {ocupado === 'whatsapp' ? 'Gerando…' : 'WhatsApp'}
          </button>
        </div>
      </div>
    </div>
  )
}
