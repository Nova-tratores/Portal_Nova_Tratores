'use client'
// Administrativo → Ocorrências (José, 08/12/2026: "espelhar em administração, todas as ocorrências separadas por mês
// e ano"). Todas as ocorrências (técnicos e demais funcionários) e a liga de cada um. Admin ou módulo
// 'ocorrencias-empresa' (o servidor confere de novo). Dados: /api/ocorrencias/empresa.
// Defesa (08/12/2026): a pessoa manda pelo perfil (Configurações › Ocorrências); aqui aceita/recusa ou registra por ela.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertOctagon, Check, ExternalLink, Loader2, MessageSquare, Search, X } from 'lucide-react'
import { fetchAuth } from '@/lib/auth/client'
import { patente, PONTOS_POR_DEGRAU } from '@/lib/mecanicos/carreira'
import { IconeLiga } from '@/components/mecanicos/CartaLiga'

type RH = { status: 'enviada'; id: string; funcionario: string } | { status: 'sem_ficha' } | { status: 'erro'; erro: string } | { status: 'sem_rh' } | null
type Ocorrencia = {
  id: number; data: string; pessoaId: string | null; pessoa: string; categoria: string; categoriaLabel: string
  rotulo: string; cor: string; pontos: number; vale: boolean; descricao: string; criadoPor: string | null
  requisicaoId: number | null; idOrdem: string | null; rh: RH
  defesas: { id: number; status: string; texto: string; avaliadoPor: string | null; criadaEm: string | null; anexos: { url: string; nome: string }[] }[]
}
type Pessoa = {
  id: string; nome: string; avatar: string | null; setor: string | null; tecnicoNome: string | null
  liga: { nivel: number; seFecharAssim: number; saldo: number; saldoAgora: number; faltaProximo: number; regra: 'os' | 'mes_limpo' } | null
}
type Dados = { mesAtual: string; inicioLiga: string; pessoas: Pessoa[]; ocorrencias: Ocorrencia[] }

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const dataBR = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function OcorrenciasEmpresa() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [ano, setAno] = useState('')
  const [pessoaId, setPessoaId] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [soPendentes, setSoPendentes] = useState(false)

  const carregar = useCallback((primeira = false) => {
    fetchAuth('/api/ocorrencias/empresa').then(async (r) => {
      const j = await r.json()
      if (!r.ok) { setErro(j.error || 'Não carregou.'); return }
      setDados(j); if (primeira) setAno(j.mesAtual.slice(0, 4))
    }).catch(() => setErro('Não carregou.'))
  }, [])
  useEffect(() => { carregar(true) }, [carregar])
  const acao = async (corpo: Record<string, unknown>) => {
    const r = await fetchAuth('/api/ocorrencias/empresa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return j.error || 'Não deu certo.'
    carregar(); return ''
  }
  const pendentes = (dados?.ocorrencias || []).filter((o) => o.defesas.some((d) => d.status === 'pendente'))

  const anos = useMemo(() => [...new Set((dados?.ocorrencias || []).map((o) => o.data.slice(0, 4)).concat(dados ? [dados.mesAtual.slice(0, 4)] : []))].sort().reverse(), [dados])
  const doAno = useMemo(() => (dados?.ocorrencias || []).filter((o) => soPendentes
    ? o.defesas.some((d) => d.status === 'pendente')
    : o.data.startsWith(ano) && (!pessoaId || o.pessoaId === pessoaId)), [dados, ano, pessoaId, soPendentes])
  const porMes = useMemo(() => {
    const m = new Map<string, Ocorrencia[]>()
    for (const o of doAno) { const k = o.data.slice(0, 7); m.set(k, [...(m.get(k) || []), o]) }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [doAno])
  const qtdPorPessoa = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of (dados?.ocorrencias || [])) if (o.pessoaId && o.data.startsWith(ano) && o.vale) m.set(o.pessoaId, (m.get(o.pessoaId) || 0) + 1)
    return m
  }, [dados, ano])
  const pessoas = useMemo(() => (dados?.pessoas || [])
    .filter((p) => !busca.trim() || semAcento(p.nome + ' ' + (p.setor || '')).includes(semAcento(busca.trim())))
    .sort((a, b) => (b.liga?.seFecharAssim ?? -1) - (a.liga?.seFecharAssim ?? -1) || a.nome.localeCompare(b.nome)), [dados, busca])
  const escolhida = dados?.pessoas.find((p) => p.id === pessoaId) || null

  if (erro) return <div className="p-8 text-red-700">{erro}</div>
  if (!dados) return <div className="p-8 text-zinc-500">Carregando ocorrências…</div>

  return (
    <div className="px-4 md:px-10 py-6 md:py-8 min-h-full" style={{ background: 'var(--portal-bg)', color: 'var(--portal-text)' }}>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[22px] flex items-center gap-2.5" style={{ fontWeight: 600 }}><AlertOctagon size={22} className="text-rose-600" /> Ocorrências</h1>
          <p className="text-[13.5px] text-zinc-500 mt-1">Todos os funcionários, por mês. Técnico sobe na liga pelas OS limpas; os demais, +{PONTOS_POR_DEGRAU} por mês sem ocorrência (desde {MESES[Number(dados.inicioLiga.slice(5)) - 1].toLowerCase()}/{dados.inicioLiga.slice(0, 4)}).</p>
        </div>
        <div className="flex gap-1.5" role="tablist" aria-label="Ano">
          {anos.map((a) => (
            <button key={a} type="button" role="tab" aria-selected={a === ano} onClick={() => setAno(a)}
              className={`min-h-[40px] px-4 rounded-xl text-[14px] border ${a === ano ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-200 hover:border-zinc-400'}`}>{a}</button>
          ))}
        </div>
      </div>

      {/* Liga de cada funcionário */}
      <section className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-[15px]" style={{ fontWeight: 600 }}>Liga de cada funcionário</h2>
          <label className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 w-full sm:w-64">
            <Search size={15} className="text-zinc-400" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pessoa ou setor" className="flex-1 py-2 text-[14px] outline-none bg-transparent" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
          {pessoas.map((p) => {
            const pat = p.liga ? patente(p.liga.seFecharAssim) : null
            const ativo = p.id === pessoaId
            return (
              <button key={p.id} type="button" onClick={() => setPessoaId(ativo ? null : p.id)} aria-pressed={ativo}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left bg-white ${ativo ? 'border-rose-400 ring-4 ring-rose-500/10' : 'border-zinc-200 hover:border-zinc-400'}`}>
                {p.liga ? <IconeLiga nivel={p.liga.seFecharAssim} tamanho={30} /> : <span className="w-[38px] h-[38px] rounded-full bg-zinc-100 shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] truncate" style={{ fontWeight: 500 }}>{p.nome}</span>
                  <span className="block text-[12px] text-zinc-500 truncate">
                    {pat ? `${pat.nome} · ${p.liga!.saldoAgora} pts` : 'sem liga ainda'}{p.setor ? ` · ${p.setor}` : ''}
                  </span>
                </span>
                {(qtdPorPessoa.get(p.id) || 0) > 0 && <span className="text-[12px] tabular-nums text-rose-700 bg-rose-50 rounded-lg px-2 py-0.5 shrink-0" title={`ocorrências em ${ano}`}>{qtdPorPessoa.get(p.id)}</span>}
              </button>
            )
          })}
        </div>
      </section>

      {/* Ocorrências por mês */}
      <section>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className="text-[15px]" style={{ fontWeight: 600 }}>{soPendentes ? 'Defesas esperando decisão' : `Ocorrências de ${ano}${escolhida ? ` · ${escolhida.nome}` : ''}`}</h2>
          {(pendentes.length > 0 || soPendentes) && (
            <button type="button" onClick={() => setSoPendentes((v) => !v)} aria-pressed={soPendentes}
              className={`ml-auto inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl text-[13px] border ${soPendentes ? 'bg-amber-600 text-white border-amber-600' : 'bg-amber-50 text-amber-900 border-amber-200 hover:border-amber-400'}`} style={{ fontWeight: 600 }}>
              <MessageSquare size={14} /> {soPendentes ? 'Ver todas' : `${pendentes.length} ${pendentes.length === 1 ? 'defesa esperando' : 'defesas esperando'}`}
            </button>
          )}
          {escolhida && <button type="button" onClick={() => setPessoaId(null)} className="text-[13px] text-zinc-600 underline hover:text-zinc-950">ver todos</button>}
        </div>
        {!porMes.length && <p className="text-[14px] text-zinc-500 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-6 text-center">Nenhuma ocorrência{escolhida ? ` de ${escolhida.nome}` : ''} em {ano}.</p>}
        <div className="flex flex-col gap-4">
          {porMes.map(([mes, lista]) => {
            const pts = lista.filter((o) => o.vale).reduce((s, o) => s + o.pontos, 0)
            return (
              <details key={mes} open={mes === dados.mesAtual || !!escolhida || porMes[0][0] === mes} className="rounded-2xl border border-zinc-200 bg-white">
                <summary className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer select-none">
                  <span className="text-[15px]" style={{ fontWeight: 600 }}>{MESES[Number(mes.slice(5)) - 1]}{soPendentes ? ` de ${mes.slice(0, 4)}` : ''}</span>
                  <span className="text-[13px] text-zinc-600 tabular-nums">{lista.length} {lista.length === 1 ? 'ocorrência' : 'ocorrências'} · −{pts} pts</span>
                </summary>
                <div className="border-t border-zinc-100 divide-y divide-zinc-100">
                  {lista.map((o) => (
                    <div key={o.id} className={`px-4 py-3 flex flex-col md:flex-row md:items-start gap-2 md:gap-4 ${o.vale ? '' : 'opacity-60'}`}>
                      <span className="text-[13px] tabular-nums text-zinc-500 w-12 shrink-0">{dataBR(o.data)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[14px]" style={{ fontWeight: 600 }}>{o.pessoa}</span>
                          <span className="text-[12px] rounded-md px-1.5 py-0.5" style={{ color: o.cor, background: `${o.cor}14` }}>{o.categoriaLabel} · {o.rotulo}</span>
                          {!o.vale && <span className="text-[12px] text-emerald-700">defesa aceita, não desconta</span>}
                        </div>
                        <p className="text-[13.5px] text-zinc-700 mt-0.5 text-pretty">{o.descricao}</p>
                        <p className="text-[12px] text-zinc-500 mt-1 flex flex-wrap gap-x-3">
                          {o.criadoPor && <span>por {o.criadoPor}</span>}
                          {o.requisicaoId
                            ? <a href={`/requisicoes?req=${o.requisicaoId}`} className="inline-flex items-center gap-1 underline hover:text-zinc-900">Requisição #{o.requisicaoId} <ExternalLink size={11} /></a>
                            : o.idOrdem && <span>{o.idOrdem}</span>}
                          {o.rh && <SeloRH rh={o.rh} />}
                        </p>
                        <BlocoDefesa o={o} acao={acao} />
                      </div>
                      <span className="text-[14px] tabular-nums text-rose-700 shrink-0" style={{ fontWeight: 600 }}>−{o.pontos}</span>
                    </div>
                  ))}
                </div>
              </details>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function BlocoDefesa({ o, acao }: { o: Ocorrencia; acao: (c: Record<string, unknown>) => Promise<string> }) {
  const [escrevendo, setEscrevendo] = useState(false)
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const rodar = async (c: Record<string, unknown>) => { setOcupado(true); setErro(''); const e = await acao(c); setOcupado(false); if (e) setErro(e); else { setEscrevendo(false); setTexto('') } }
  const pend = o.defesas.find((d) => d.status === 'pendente')
  const ultima = o.defesas[o.defesas.length - 1]
  const podeRegistrar = !pend && !o.defesas.some((d) => d.status === 'aprovada')
  return (
    <div className="mt-2 flex flex-col gap-2">
      {ultima && (
        <div className={`rounded-xl px-3 py-2 text-[13px] ${ultima.status === 'aprovada' ? 'bg-emerald-50 text-emerald-900' : ultima.status === 'recusada' ? 'bg-red-50 text-red-900' : 'bg-amber-50 text-amber-950 border border-amber-200'}`}>
          <b style={{ fontWeight: 600 }}>{ultima.status === 'aprovada' ? 'Defesa aceita' : ultima.status === 'recusada' ? 'Defesa recusada' : 'Defesa esperando decisão'}</b>
          <span className="block mt-0.5 text-pretty">“{ultima.texto}”</span>
          {ultima.anexos?.length > 0 && <span className="flex flex-wrap gap-2 mt-1">{ultima.anexos.map((a, i) => <a key={i} href={a.url} target="_blank" rel="noreferrer" className="underline">{a.nome || `anexo ${i + 1}`}</a>)}</span>}
          {ultima.avaliadoPor && <span className="block mt-0.5 opacity-75">Decidido por {ultima.avaliadoPor}</span>}
          {pend && (
            <span className="flex flex-wrap gap-2 mt-2">
              <button type="button" disabled={ocupado} onClick={() => rodar({ acao: 'julgar', defesaId: pend.id, aceita: true })}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-[13px] hover:bg-emerald-700 disabled:opacity-60" style={{ fontWeight: 600 }}>
                {ocupado ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Aceitar (não desconta)
              </button>
              <button type="button" disabled={ocupado} onClick={() => rodar({ acao: 'julgar', defesaId: pend.id, aceita: false })}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-zinc-300 text-zinc-800 text-[13px] hover:border-zinc-500 disabled:opacity-60" style={{ fontWeight: 600 }}>
                <X size={14} /> Recusar
              </button>
            </span>
          )}
        </div>
      )}
      {podeRegistrar && !escrevendo && (
        <button type="button" onClick={() => setEscrevendo(true)} className="self-start text-[12px] text-zinc-600 underline hover:text-zinc-950">Registrar defesa pela pessoa</button>
      )}
      {escrevendo && (
        <div className="flex flex-col gap-2">
          <textarea autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={2000} placeholder="O que a pessoa explicou"
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-zinc-400 resize-none" />
          <span className="flex gap-2 justify-end">
            <button type="button" onClick={() => setEscrevendo(false)} className="min-h-[36px] px-3 rounded-lg text-[13px] text-zinc-600 hover:bg-zinc-100">Cancelar</button>
            <button type="button" disabled={ocupado || !texto.trim()} onClick={() => rodar({ acao: 'defender', ocorrenciaId: o.id, texto })}
              className="min-h-[36px] px-3 rounded-lg bg-zinc-900 text-white text-[13px] hover:bg-zinc-700 disabled:opacity-60" style={{ fontWeight: 600 }}>Registrar</button>
          </span>
        </div>
      )}
      {erro && <p className="text-[12px] text-red-700">{erro}</p>}
    </div>
  )
}

function SeloRH({ rh }: { rh: NonNullable<RH> }) {
  if (rh.status === 'enviada') return <span className="text-emerald-700">no RH</span>
  if (rh.status === 'sem_ficha') return <span className="text-amber-700" title="A pessoa não tem ficha ligada no sistema do RH">sem ficha no RH</span>
  if (rh.status === 'erro') return <span className="text-red-700" title={rh.erro}>não foi ao RH</span>
  return null
}
