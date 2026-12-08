'use client'
// Configurações › Ocorrências (José, 08/12/2026: "deixa a pessoa justificar … no perfil dela no portal").
// A pessoa vê as ocorrências dela e manda a defesa (texto + foto/vídeo). Quem decide é a Administração.
import { useCallback, useEffect, useState } from 'react'
import { Loader2, MessageSquare, Paperclip, X } from 'lucide-react'
import { fetchAuth } from '@/lib/auth/client'
import { uploadAnexosOcorrencia, validarAnexo, ACCEPT_ANEXOS } from '@/lib/ocorrencias/anexos'

type Defesa = { id: number; status: string; texto: string; avaliadoPor: string | null; dataAvaliacao: string | null; criadaEm: string | null }
type Oc = {
  id: number; data: string; rotulo: string; cor: string; categoriaLabel: string; pontos: number; vale: boolean
  descricao: string; criadoPor: string | null; requisicaoId: number | null; idOrdem: string | null; defesas: Defesa[]
}
const dataBR = (d: string) => d.split('-').reverse().join('/')

export default function MinhasOcorrencias() {
  const [lista, setLista] = useState<Oc[] | null>(null)
  const [erro, setErro] = useState('')
  const [abrindo, setAbrindo] = useState<number | null>(null)
  const [texto, setTexto] = useState('')
  const [arquivos, setArquivos] = useState<File[]>([])
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')

  const carregar = useCallback(() => {
    fetchAuth('/api/ocorrencias/minhas').then(async (r) => {
      const j = await r.json()
      if (!r.ok) { setErro(j.error || 'Não carregou.'); return }
      setLista(j.ocorrencias || [])
    }).catch(() => setErro('Não carregou.'))
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const enviar = async (id: number) => {
    setErroEnvio('')
    if (!texto.trim()) return setErroEnvio('Escreva a sua defesa.')
    setEnviando(true)
    try {
      const { anexos, erros } = arquivos.length ? await uploadAnexosOcorrencia(arquivos, 'ocorrencias/justificativas') : { anexos: [], erros: [] }
      if (erros.length && !anexos.length && arquivos.length) { setErroEnvio(erros.join(' · ')); return }
      const r = await fetchAuth('/api/ocorrencias/minhas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ocorrenciaId: id, texto: texto.trim(), anexos }) })
      const j = await r.json()
      if (!r.ok) { setErroEnvio(j.error || 'Não enviou.'); return }
      setAbrindo(null); setTexto(''); setArquivos([]); carregar()
    } finally { setEnviando(false) }
  }

  if (erro) return <p className="text-[13px] text-red-700">{erro}</p>
  if (!lista) return <p className="text-[13px]" style={{ color: 'var(--portal-text-secondary)' }}><Loader2 size={14} className="inline animate-spin mr-1" />Carregando…</p>
  if (!lista.length) return (
    <div className="rounded-2xl px-4 py-6 text-center text-[14px]" style={{ border: '1px solid var(--portal-border)', color: 'var(--portal-text-secondary)' }}>
      Você não tem nenhuma ocorrência. Continue assim: cada mês limpo sobe um degrau na sua liga.
    </div>
  )

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px]" style={{ color: 'var(--portal-text-secondary)' }}>
        Cada ocorrência desconta pontos da sua liga. Se não concorda, mande a sua defesa: a Administração decide, e se aceitar ela deixa de descontar.
      </p>
      {lista.map((o) => {
        const pend = o.defesas.find((d) => d.status === 'pendente')
        const ultima = o.defesas[o.defesas.length - 1]
        const podeDefender = !pend && !o.defesas.some((d) => d.status === 'aprovada')
        return (
          <div key={o.id} className="rounded-2xl p-4" style={{ border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)', opacity: o.vale ? 1 : 0.75 }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[12px] rounded-md px-1.5 py-0.5" style={{ color: o.cor, background: `${o.cor}14` }}>{o.categoriaLabel} · {o.rotulo}</span>
                <p className="text-[14px] mt-1.5 text-pretty" style={{ color: 'var(--portal-text)' }}>{o.descricao}</p>
                <p className="text-[12px] mt-1" style={{ color: 'var(--portal-text-secondary)' }}>
                  {dataBR(o.data)}{o.criadoPor ? ` · por ${o.criadoPor}` : ''}{o.requisicaoId ? ` · Requisição #${o.requisicaoId}` : o.idOrdem ? ` · ${o.idOrdem}` : ''}
                </p>
              </div>
              <span className="text-[15px] tabular-nums shrink-0" style={{ fontWeight: 600, color: o.vale ? '#be123c' : '#047857', textDecoration: o.vale ? 'none' : 'line-through' }}>−{o.pontos}</span>
            </div>

            {ultima && (
              <div className="mt-3 rounded-xl px-3 py-2 text-[13px]" style={{
                background: ultima.status === 'aprovada' ? '#ecfdf5' : ultima.status === 'recusada' ? '#fef2f2' : '#fffbeb',
                color: ultima.status === 'aprovada' ? '#065f46' : ultima.status === 'recusada' ? '#991b1b' : '#92400e',
              }}>
                <b style={{ fontWeight: 600 }}>{ultima.status === 'aprovada' ? 'Defesa aceita: não desconta mais.' : ultima.status === 'recusada' ? 'Defesa recusada.' : 'Sua defesa está esperando a decisão.'}</b>
                <span className="block mt-0.5 opacity-90">“{ultima.texto}”</span>
                {ultima.avaliadoPor && <span className="block mt-0.5 opacity-75">Decidido por {ultima.avaliadoPor}</span>}
              </div>
            )}

            {podeDefender && abrindo !== o.id && (
              <button type="button" onClick={() => { setAbrindo(o.id); setTexto(''); setArquivos([]); setErroEnvio('') }}
                className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl text-[13px] text-white bg-zinc-900 hover:bg-zinc-700" style={{ fontWeight: 600 }}>
                <MessageSquare size={14} /> {ultima?.status === 'recusada' ? 'Mandar outra defesa' : 'Me defender'}
              </button>
            )}

            {abrindo === o.id && (
              <div className="mt-3 flex flex-col gap-2">
                <textarea autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={2000} placeholder="Explique o que aconteceu do seu lado"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none resize-none" style={{ border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)', color: 'var(--portal-text)' }} />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 min-h-[36px] px-3 rounded-xl text-[13px] cursor-pointer" style={{ border: '1px solid var(--portal-border)', color: 'var(--portal-text-secondary)' }}>
                    <Paperclip size={14} /> Foto ou vídeo
                    <input type="file" multiple accept={ACCEPT_ANEXOS} className="hidden" onChange={(e) => {
                      const fs = Array.from(e.target.files || [])
                      const ruim = fs.map(validarAnexo).find(Boolean)
                      if (ruim) setErroEnvio(ruim)
                      setArquivos((a) => [...a, ...fs.filter((f) => !validarAnexo(f))].slice(0, 5)); e.target.value = ''
                    }} />
                  </label>
                  {arquivos.map((f, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-[12px] bg-zinc-100 text-zinc-800 rounded-lg px-2 py-1">
                      {f.name.slice(0, 22)}<button type="button" aria-label="Tirar" onClick={() => setArquivos((a) => a.filter((_, j) => j !== i))}><X size={12} /></button>
                    </span>
                  ))}
                </div>
                {erroEnvio && <p className="text-[13px] text-red-700">{erroEnvio}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setAbrindo(null)} disabled={enviando} className="min-h-[40px] px-4 rounded-xl text-[13px]" style={{ color: 'var(--portal-text-secondary)' }}>Cancelar</button>
                  <button type="button" onClick={() => enviar(o.id)} disabled={enviando}
                    className="min-h-[40px] px-4 rounded-xl text-[13px] text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 inline-flex items-center gap-2" style={{ fontWeight: 600 }}>
                    {enviando && <Loader2 size={14} className="animate-spin" />} Enviar defesa
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
