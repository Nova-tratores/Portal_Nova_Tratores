'use client'
// Abrir ocorrência para QUALQUER usuário do portal, a partir do cartão da requisição (José, 08/12/2026).
// Tipos = categoria "Requisição" do catálogo (pontos fixos). Grava pelo servidor (/api/ocorrencias/funcionario),
// que avisa a pessoa e manda para o RH. Anexos opcionais (fotos/vídeos), mesmo envio das ocorrências dos técnicos.
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertOctagon, Check, Loader2, Paperclip, Search, X } from 'lucide-react'
import { fetchAuth } from '@/lib/auth/client'
import { uploadAnexosOcorrencia, validarAnexo, ACCEPT_ANEXOS } from '@/lib/ocorrencias/anexos'

type Pessoa = { id: string; nome: string; avatar: string | null; setor: string | null }
type Tipo = { slug: string; label: string; pontos: number; ajuda?: string }
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function OcorrenciaFuncionarioModal({ requisicaoId, sugeridos = [], onFechar }: {
  requisicaoId: number
  /** nomes ligados à requisição (solicitante, quem criou) — aparecem primeiro */
  sugeridos?: string[]
  onFechar: () => void
}) {
  const [pessoas, setPessoas] = useState<Pessoa[] | null>(null)
  const [tipos, setTipos] = useState<Tipo[]>([])
  const [erroCarga, setErroCarga] = useState('')
  const [busca, setBusca] = useState('')
  const [pessoa, setPessoa] = useState<Pessoa | null>(null)
  const [tipo, setTipo] = useState('')
  const [obs, setObs] = useState('')
  const [arquivos, setArquivos] = useState<File[]>([])
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState<{ pessoa: string; pontos: number; rh: string } | null>(null)

  useEffect(() => {
    let vivo = true
    fetchAuth('/api/ocorrencias/funcionario').then((r) => r.json()).then((j) => {
      if (!vivo) return
      if (j.error) { setErroCarga(j.error); return }
      setPessoas(j.pessoas || []); setTipos(j.tipos || [])
    }).catch(() => vivo && setErroCarga('Não consegui carregar a lista de pessoas.'))
    return () => { vivo = false }
  }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !salvando) { e.stopPropagation(); onFechar() } }
    document.addEventListener('keydown', esc, true); return () => document.removeEventListener('keydown', esc, true)
  }, [onFechar, salvando])

  const lista = useMemo(() => {
    const q = semAcento(busca.trim())
    const sug = new Set(sugeridos.map((s) => semAcento(s.trim())).filter(Boolean))
    return (pessoas || [])
      .filter((p) => !q || semAcento(p.nome).includes(q) || semAcento(p.setor || '').includes(q))
      .sort((a, b) => Number(sug.has(semAcento(b.nome))) - Number(sug.has(semAcento(a.nome))) || a.nome.localeCompare(b.nome))
  }, [pessoas, busca, sugeridos])
  const tipoSel = tipos.find((t) => t.slug === tipo)

  const enviar = async () => {
    setErro('')
    if (!pessoa) return setErro('Escolha a pessoa.')
    if (!tipoSel) return setErro('Escolha o tipo da ocorrência.')
    if (!obs.trim()) return setErro('Escreva o que aconteceu.')
    setSalvando(true)
    try {
      const { anexos, erros } = arquivos.length ? await uploadAnexosOcorrencia(arquivos, 'ocorrencias/requisicoes') : { anexos: [], erros: [] }
      if (erros.length && !anexos.length && arquivos.length) { setErro(erros.join(' · ')); return }
      const r = await fetchAuth('/api/ocorrencias/funcionario', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuarioId: pessoa.id, subcategoria: tipoSel.slug, observacao: obs.trim(), requisicaoId, anexos }),
      })
      const j = await r.json()
      if (!r.ok) { setErro(j.error || 'Não gravou.'); return }
      const rh = j.rh?.status === 'enviada' ? 'Foi para a ficha no RH.' : j.rh?.status === 'sem_ficha' ? 'A pessoa não tem ficha ligada no RH: ficou só no portal.' : 'Não chegou ao RH agora; ficou no portal.'
      setFeito({ pessoa: j.pessoa, pontos: j.pontos, rh })
    } finally { setSalvando(false) }
  }

  if (typeof document === 'undefined') return null
  return createPortal(
    <div className="fixed inset-0 z-[100095] bg-black/40 backdrop-blur-[2px] grid place-items-center p-3 overscroll-contain"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !salvando) onFechar() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="ocf-titulo" className="w-full max-w-lg bg-white rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto text-zinc-950">
        <div className="flex items-start gap-3 px-5 py-4 border-b border-zinc-200">
          <span className="w-10 h-10 rounded-xl shrink-0 grid place-items-center text-rose-600 bg-rose-50 border border-rose-100"><AlertOctagon size={18} /></span>
          <div className="flex-1 min-w-0">
            <p id="ocf-titulo" className="text-[16px]" style={{ fontWeight: 600 }}>Abrir ocorrência</p>
            <p className="text-[13px] text-zinc-600 mt-0.5">Requisição #{requisicaoId}. Desconta pontos na liga da pessoa e vai para o RH.</p>
          </div>
          <button type="button" onClick={onFechar} disabled={salvando} aria-label="Fechar" className="w-8 h-8 -mr-1 rounded-lg grid place-items-center text-zinc-700 hover:bg-zinc-100"><X size={18} /></button>
        </div>

        {feito ? (
          <div className="p-5 flex flex-col gap-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-[14px] text-emerald-900">
              <p style={{ fontWeight: 600 }}><Check size={16} className="inline -mt-0.5 mr-1" />Ocorrência registrada para {feito.pessoa} (−{feito.pontos} pts).</p>
              <p className="mt-1 text-emerald-800">{feito.rh} A pessoa recebeu o aviso.</p>
            </div>
            <button type="button" onClick={onFechar} className="self-end min-h-[44px] px-5 rounded-xl bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-700">Fechar</button>
          </div>
        ) : (
          <div className="p-5 flex flex-col gap-4">
            {erroCarga && <p className="text-[13px] text-red-700">{erroCarga}</p>}

            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-zinc-700" style={{ fontWeight: 500 }}>Para quem</span>
              {pessoa ? (
                <div className="flex items-center gap-3 rounded-xl border border-zinc-200 px-3 py-2.5">
                  <Foto p={pessoa} />
                  <div className="flex-1 min-w-0"><p className="text-[14px]" style={{ fontWeight: 500 }}>{pessoa.nome}</p>{pessoa.setor && <p className="text-[12px] text-zinc-500">{pessoa.setor}</p>}</div>
                  <button type="button" onClick={() => setPessoa(null)} className="text-[13px] text-zinc-600 hover:text-zinc-950 underline">Trocar</button>
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200">
                  <label className="flex items-center gap-2 px-3 border-b border-zinc-100">
                    <Search size={15} className="text-zinc-400" />
                    <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome ou setor"
                      className="flex-1 py-2.5 text-[14px] outline-none bg-transparent" />
                  </label>
                  <div className="max-h-56 overflow-y-auto py-1">
                    {pessoas === null && !erroCarga && <p className="px-3 py-2 text-[13px] text-zinc-500"><Loader2 size={14} className="inline animate-spin mr-1" />Carregando…</p>}
                    {pessoas && !lista.length && <p className="px-3 py-2 text-[13px] text-zinc-500">Ninguém com esse nome.</p>}
                    {lista.map((p) => (
                      <button key={p.id} type="button" onClick={() => setPessoa(p)} className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-zinc-50">
                        <Foto p={p} />
                        <span className="flex-1 min-w-0 text-[14px] truncate">{p.nome}</span>
                        {p.setor && <span className="text-[12px] text-zinc-500 shrink-0">{p.setor}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-zinc-700" style={{ fontWeight: 500 }}>O que foi</span>
              <div className="grid grid-cols-1 gap-1.5">
                {tipos.map((t) => (
                  <button key={t.slug} type="button" onClick={() => setTipo(t.slug)}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-left ${tipo === t.slug ? 'border-rose-400 bg-rose-50' : 'border-zinc-200 hover:bg-zinc-50'}`}>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px]" style={{ fontWeight: 500 }}>{t.label}</span>
                      {t.ajuda && <span className="block text-[12px] text-zinc-500">{t.ajuda}</span>}
                    </span>
                    <span className="text-[13px] tabular-nums text-rose-700 shrink-0" style={{ fontWeight: 600 }}>−{t.pontos}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] text-zinc-700" style={{ fontWeight: 500 }}>O que aconteceu</span>
              <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={3} maxLength={2000} placeholder="Conte o que aconteceu, com data e detalhes"
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-500/10 resize-none" />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl border border-zinc-200 text-[13px] text-zinc-700 hover:bg-zinc-50 cursor-pointer">
                <Paperclip size={15} /> Foto ou vídeo (opcional)
                <input type="file" multiple accept={ACCEPT_ANEXOS} className="hidden" onChange={(e) => {
                  const fs = Array.from(e.target.files || [])
                  const ruim = fs.map(validarAnexo).find(Boolean)
                  if (ruim) setErro(ruim)
                  setArquivos((a) => [...a, ...fs.filter((f) => !validarAnexo(f))].slice(0, 5)); e.target.value = ''
                }} />
              </label>
              {arquivos.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1 text-[12px] bg-zinc-100 rounded-lg px-2 py-1">
                  {f.name.slice(0, 24)}<button type="button" aria-label="Tirar" onClick={() => setArquivos((a) => a.filter((_, j) => j !== i))}><X size={12} /></button>
                </span>
              ))}
            </div>

            {erro && <p className="text-[13px] text-red-700">{erro}</p>}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={onFechar} disabled={salvando} className="min-h-[44px] px-4 rounded-xl text-sm text-zinc-700 hover:bg-zinc-100">Cancelar</button>
              <button type="button" onClick={enviar} disabled={salvando}
                className="min-h-[44px] px-5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 inline-flex items-center gap-2">
                {salvando ? <Loader2 size={16} className="animate-spin" /> : <AlertOctagon size={16} />} Registrar ocorrência{tipoSel ? ` (−${tipoSel.pontos})` : ''}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

function Foto({ p }: { p: Pessoa }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (p.avatar) return <img src={p.avatar} alt="" className="w-8 h-8 rounded-full object-cover shrink-0 border border-zinc-200" />
  return <span className="w-8 h-8 rounded-full shrink-0 grid place-items-center text-[11px] font-semibold bg-zinc-100 text-zinc-700">{iniciais(p.nome)}</span>
}
