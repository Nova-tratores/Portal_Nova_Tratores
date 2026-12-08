'use client'
// Ponto › Trocas de almoço: quem pode tirar até 20 min a menos de almoço e sair mais cedo.
// Lista as trocas (vigentes, futuras, encerradas) com Revogar/Cancelar, o formulário de nova troca
// e a tabela de termos de aceite (sem termo assinado não há troca; o RH anexa o termo aqui).
import { useState } from 'react'
import { FileText, Paperclip } from 'lucide-react'
import type { TelaTrocas, Troca } from '@/lib/ponto/tipos'
import { dataBR, NOMES_DIA_SEMANA } from '@/lib/ponto/formato'
import { authHeaders } from '@/lib/auth/client'
import { acaoPonto, usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import { Botao, campo, Carregando, Erro, Vazio } from '@/components/ponto/comum'

type Pessoa = TelaTrocas['pessoas'][number]
type Grupo = 'vigente' | 'futura' | 'encerrada'

const ORIGEM: Record<string, string> = { pedido: 'pedido do líder', retroativa: 'aprovada depois (retroativa)', rh: 'lançada pelo RH' }

function grupoDa(t: Troca, hoje: string): Grupo {
  if (t.status === 'cancelada') return 'encerrada'
  if (t.status === 'revogada' && (!t.revogada_a_partir || t.revogada_a_partir <= hoje)) return 'encerrada'
  if (t.ate && t.ate < hoje) return 'encerrada'
  if (t.de > hoje) return 'futura'
  return 'vigente'
}

function situacao(t: Troca, hoje: string): string {
  if (t.status === 'cancelada') return 'Cancelada'
  if (t.status === 'revogada') return `Revogada a partir de ${dataBR(t.revogada_a_partir)}`
  if (t.ate && t.ate < hoje) return 'Expirada'
  return 'Aprovada'
}

function descricaoTipo(t: Troca): string {
  if (t.tipo === 'pontual') return `Pontual · só em ${dataBR(t.de)}`
  if (t.tipo === 'recorrente') {
    const dias = (t.isodows ?? []).slice().sort().map((d) => NOMES_DIA_SEMANA[d]).join(', ')
    return `Recorrente · toda ${dias || '—'} · de ${dataBR(t.de)} ${t.ate ? `até ${dataBR(t.ate)}` : 'sem data para acabar'}`
  }
  return `Período · de ${dataBR(t.de)} até ${dataBR(t.ate)}`
}

/** Abre o termo assinado num link de 5 minutos. */
async function abrirTermo(funcionarioId: string) {
  const r = await fetch(`/api/ponto/termo?funcionario_id=${encodeURIComponent(funcionarioId)}`, { headers: await authHeaders(), cache: 'no-store' })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.url) throw new Error(j.error || 'Não abriu o termo.')
  window.open(j.url, '_blank', 'noopener')
}

export default function PaginaTrocas() {
  const { ctx, versao } = usePonto()
  const { dados, erro, carregando } = usePontoTela<TelaTrocas>('trocas', { v: String(versao) })
  const hoje = dados?.hoje ?? ''
  const rh = !!ctx?.acesso.rh
  const podeConceder = rh || (ctx?.acesso.lider.length ?? 0) > 0 || !!ctx?.acesso.diretoria

  const grupos: { g: Grupo; nome: string }[] = [
    { g: 'vigente', nome: 'Vigentes' }, { g: 'futura', nome: 'Futuras' }, { g: 'encerrada', nome: 'Encerradas' },
  ]

  return (
    <div className="max-w-[1100px] space-y-6">
      <div className="rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-[13.5px] text-violet-950 space-y-1">
        <p><b>Troca de almoço:</b> o funcionário tira até <b>20 min a menos de almoço</b> e sai <b>20 min mais cedo</b> no fim do dia.</p>
        <p>Precisa do <b>termo de aceite assinado</b> (o RH anexa abaixo) e o almoço <b>não pode ficar abaixo de 1h</b>.</p>
      </div>

      {erro && <Erro>{erro}</Erro>}
      {!dados && carregando && <Carregando />}

      {dados && podeConceder && <NovaTroca pessoas={dados.pessoas} rh={rh} hoje={hoje} />}

      {dados && dados.trocas.length === 0 && <Vazio>Nenhuma troca cadastrada.</Vazio>}

      {dados && grupos.map(({ g, nome }) => {
        const lista = dados.trocas.filter((t) => grupoDa(t, hoje) === g)
        if (lista.length === 0) return null
        return (
          <section key={g} className="space-y-3">
            <h2 className="text-[16px]" style={{ fontWeight: 650 }}>{nome} <span className="text-zinc-500 text-[13.5px]" style={{ fontWeight: 500 }}>· {lista.length}</span></h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {lista.map((t) => <CartaoTroca key={t.id} t={t} hoje={hoje} grupo={g} />)}
            </div>
          </section>
        )
      })}

      {dados && <Termos pessoas={dados.pessoas} rh={rh} hoje={hoje} />}
    </div>
  )
}

function CartaoTroca({ t, hoje, grupo }: { t: Troca; hoje: string; grupo: Grupo }) {
  const { ctx, depoisDeAcao } = usePonto()
  const pode = !!ctx && (ctx.acesso.rh || (!!t.setor && ctx.acesso.lider.includes(t.setor)))
  const [modo, setModo] = useState<'' | 'revogar' | 'cancelar'>('')
  const [aPartir, setAPartir] = useState(hoje)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const aprovada = t.status === 'aprovada'
  const podeRevogar = pode && aprovada && grupo !== 'encerrada'
  const podeCancelar = pode && aprovada && t.de > hoje

  async function confirmar() {
    setEnviando(true); setErro('')
    try {
      if (modo === 'revogar') await acaoPonto({ acao: 'troca_revogar', id: t.id, a_partir: aPartir, motivo })
      else await acaoPonto({ acao: 'troca_cancelar', id: t.id, motivo })
      setModo(''); setMotivo('')
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  return (
    <article className={`rounded-2xl border bg-white p-4 space-y-1.5 min-w-0 ${grupo === 'encerrada' ? 'border-zinc-200 opacity-80' : 'border-zinc-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15.5px] truncate" style={{ fontWeight: 650 }}>{t.pessoa.nome}</p>
          <p className="text-[12.5px] text-zinc-500">{t.setor || 'Sem setor'}</p>
        </div>
        <span className="shrink-0 rounded-full bg-violet-100 text-violet-900 px-2.5 py-0.5 text-[13px] tabular-nums" style={{ fontWeight: 650 }}>{t.minutos} min</span>
      </div>
      <p className="text-[13.5px] text-zinc-800">{descricaoTipo(t)}</p>
      <p className="text-[13px] text-zinc-700"><b>{situacao(t, hoje)}</b> · {ORIGEM[t.origem] ?? t.origem}</p>
      <p className="text-[13px] text-zinc-700">Motivo: {t.motivo}</p>
      <p className="text-[12.5px] text-zinc-500">Concedida por {t.concedida_por || '—'} em {dataBR(t.concedida_em.slice(0, 10))}</p>

      {modo ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2 mt-2">
          {modo === 'revogar' && (
            <label className="block text-[13px] text-zinc-700" style={{ fontWeight: 600 }}>Deixa de valer a partir de (hoje ou depois)
              <input type="date" min={hoje} value={aPartir} onChange={(e) => setAPartir(e.target.value)} className={campo + ' block mt-1'} />
            </label>
          )}
          <label className="block text-[13px] text-zinc-700" style={{ fontWeight: 600 }}>Motivo
            <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: mudou o horário do curso" className={campo + ' block w-full mt-1'} style={{ fontWeight: 400 }} />
          </label>
          {modo === 'revogar' && <p className="text-[12px] text-zinc-500">O que já passou continua aprovado.</p>}
          {erro && <Erro>{erro}</Erro>}
          <div className="flex flex-wrap gap-2">
            <Botao tipo="perigo" onClick={confirmar} carregando={enviando} disabled={motivo.trim().length < 3 || (modo === 'revogar' && !aPartir)}>
              {modo === 'revogar' ? 'Confirmar revogação' : 'Confirmar cancelamento'}
            </Botao>
            <Botao onClick={() => { setModo(''); setErro('') }}>Voltar</Botao>
          </div>
        </div>
      ) : (podeRevogar || podeCancelar) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {podeRevogar && <Botao onClick={() => { setModo('revogar'); setAPartir(hoje); setMotivo('') }}>Revogar</Botao>}
          {podeCancelar && <Botao tipo="perigo" onClick={() => { setModo('cancelar'); setMotivo('') }}>Cancelar</Botao>}
        </div>
      )}
    </article>
  )
}

function NovaTroca({ pessoas, rh, hoje }: { pessoas: Pessoa[]; rh: boolean; hoje: string }) {
  const { depoisDeAcao } = usePonto()
  const [pessoaId, setPessoaId] = useState('')
  const [tipo, setTipo] = useState<'pontual' | 'recorrente' | 'periodo'>('pontual')
  const [de, setDe] = useState(hoje)
  const [ate, setAte] = useState('')
  const [dias, setDias] = useState<number[]>([])
  const [minutos, setMinutos] = useState(20)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const pessoa = pessoas.find((p) => p.id === pessoaId) ?? null
  const semTermo = !!pessoa && !pessoa.termo

  async function conceder() {
    setEnviando(true); setErro(''); setOk('')
    try {
      await acaoPonto({
        acao: 'troca_conceder', funcionario_id: pessoaId, tipo, de, ate: tipo === 'pontual' ? de : ate || null,
        isodows: tipo === 'recorrente' ? dias : null, minutos, motivo,
      })
      setOk(`Troca concedida para ${pessoa?.nome ?? 'a pessoa'}.`)
      setMotivo(''); setAte(''); setDias([])
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  const faltaCampo = !pessoaId || !de || motivo.trim().length < 3 || minutos < 1 || minutos > 20
    || (tipo === 'recorrente' && dias.length === 0) || (tipo === 'periodo' && !ate)

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3">
      <h2 className="text-[16px]" style={{ fontWeight: 650 }}>Nova troca</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] text-zinc-600">Pessoa
          <select value={pessoaId} onChange={(e) => { setPessoaId(e.target.value); setErro(''); setOk('') }} className={campo + ' block w-full mt-1'}>
            <option value="">Escolha…</option>
            {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.setor ? ` — ${p.setor}` : ''}{p.termo ? '' : ' (sem termo)'}</option>)}
          </select>
        </label>
        <label className="block text-[13px] text-zinc-600">Minutos (1 a 20)
          <input type="number" min={1} max={20} value={minutos} onChange={(e) => setMinutos(Math.round(Number(e.target.value)))} className={campo + ' block w-32 mt-1 tabular-nums'} />
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de troca">
        {([['pontual', 'Um dia só'], ['recorrente', 'Toda semana'], ['periodo', 'Um período']] as const).map(([v, r]) => (
          <button key={v} type="button" role="radio" aria-checked={tipo === v} onClick={() => setTipo(v)}
            className={`min-h-[40px] px-3.5 rounded-xl border text-[13.5px] ${tipo === v ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-300'}`}>{r}</button>
        ))}
      </div>

      {tipo === 'recorrente' && (
        <div className="flex flex-wrap gap-1.5" aria-label="Dias da semana">
          {[1, 2, 3, 4, 5].map((d) => {
            const on = dias.includes(d)
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => setDias(on ? dias.filter((x) => x !== d) : [...dias, d])}
                className={`min-h-[40px] px-3 rounded-xl border text-[13.5px] ${on ? 'bg-violet-700 text-white border-violet-700' : 'bg-white border-zinc-300'}`}>
                {NOMES_DIA_SEMANA[d]}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <label className="block text-[13px] text-zinc-600">{tipo === 'pontual' ? 'Data' : tipo === 'recorrente' ? 'A partir de' : 'De'}
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className={campo + ' block mt-1'} />
        </label>
        {tipo !== 'pontual' && (
          <label className="block text-[13px] text-zinc-600">{tipo === 'recorrente' ? 'Até (opcional)' : 'Até'}
            <input type="date" value={ate} min={de} onChange={(e) => setAte(e.target.value)} className={campo + ' block mt-1'} />
          </label>
        )}
      </div>

      <label className="block text-[13px] text-zinc-600">Motivo
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: buscar o filho na escola" className={campo + ' block w-full mt-1'} />
      </label>

      {erro && <Erro>{erro}</Erro>}
      {ok && <p className="text-[13.5px] text-emerald-800">{ok}</p>}

      {semTermo ? (
        <div className="space-y-3">
          <Botao disabled>Termo pendente — RH</Botao>
          {rh ? <AnexarTermo funcionarioId={pessoa!.id} nome={pessoa!.nome} hoje={hoje} />
            : <p className="text-[12.5px] text-zinc-500">{pessoa!.nome} ainda não tem termo de aceite assinado. Peça ao RH para anexar.</p>}
        </div>
      ) : (
        <Botao tipo="principal" onClick={conceder} carregando={enviando} disabled={faltaCampo}>Conceder troca</Botao>
      )}
    </section>
  )
}

function AnexarTermo({ funcionarioId, nome, hoje, aoFechar }: { funcionarioId: string; nome: string; hoje: string; aoFechar?: () => void }) {
  const { depoisDeAcao } = usePonto()
  const [assinado, setAssinado] = useState(hoje)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function enviar() {
    if (!arquivo) return
    setEnviando(true); setErro('')
    try {
      const f = new FormData()
      f.set('funcionario_id', funcionarioId)
      f.set('assinado_em', assinado)
      f.set('versao', 'v1')
      f.set('arquivo', arquivo)
      const r = await fetch('/api/ponto/termo', { method: 'POST', headers: await authHeaders(), body: f })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Não anexou o termo.')
      setArquivo(null)
      depoisDeAcao()
      aoFechar?.()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
      <p className="text-[13px]" style={{ fontWeight: 600 }}>Anexar termo de {nome}</p>
      <div className="flex flex-wrap gap-3 items-end">
        <label className="block text-[13px] text-zinc-600">Assinado em
          <input type="date" max={hoje} value={assinado} onChange={(e) => setAssinado(e.target.value)} className={campo + ' block mt-1'} />
        </label>
        <label className="block text-[13px] text-zinc-600">Arquivo (PDF ou foto)
          <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
            className="block mt-1 text-[13px] max-w-full" />
        </label>
      </div>
      {erro && <Erro>{erro}</Erro>}
      <div className="flex flex-wrap gap-2">
        <Botao tipo="principal" onClick={enviar} carregando={enviando} disabled={!arquivo || !assinado}><Paperclip size={14} /> Anexar termo</Botao>
        {aoFechar && <Botao onClick={aoFechar}>Voltar</Botao>}
      </div>
    </div>
  )
}

function Termos({ pessoas, rh, hoje }: { pessoas: Pessoa[]; rh: boolean; hoje: string }) {
  const [anexando, setAnexando] = useState('')
  const [abrindo, setAbrindo] = useState('')
  const [erro, setErro] = useState<{ id: string; msg: string } | null>(null)
  const com = pessoas.filter((p) => p.termo).length

  async function abrir(id: string) {
    setAbrindo(id); setErro(null)
    try { await abrirTermo(id) } catch (x) { setErro({ id, msg: (x as Error).message }) } finally { setAbrindo('') }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-[16px] flex items-center gap-2" style={{ fontWeight: 650 }}><FileText size={17} /> Termos de aceite</h2>
      <p className="text-[12.5px] text-zinc-500">{com} de {pessoas.length} pessoas com termo assinado.</p>
      <div className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
        {pessoas.map((p) => (
          <div key={p.id} className="px-4 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] truncate" style={{ fontWeight: 600 }}>{p.nome}</p>
                <p className="text-[12.5px] text-zinc-500">{p.setor || 'Sem setor'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {p.termo
                  ? <span className="text-[13px] text-emerald-800">Assinado em {dataBR(p.termo.assinado_em)} ({p.termo.versao})</span>
                  : <span className="text-[13px] text-amber-800" style={{ fontWeight: 600 }}>Sem termo</span>}
                {rh && p.termo && <Botao onClick={() => abrir(p.id)} carregando={abrindo === p.id}>Abrir termo</Botao>}
                {rh && anexando !== p.id && <Botao onClick={() => setAnexando(p.id)}>{p.termo ? 'Anexar novo' : 'Anexar termo'}</Botao>}
              </div>
            </div>
            {erro?.id === p.id && <Erro>{erro.msg}</Erro>}
            {rh && anexando === p.id && <AnexarTermo funcionarioId={p.id} nome={p.nome} hoje={hoje} aoFechar={() => setAnexando('')} />}
          </div>
        ))}
        {pessoas.length === 0 && <p className="px-4 py-6 text-[13.5px] text-zinc-500">Ninguém para mostrar.</p>}
      </div>
    </section>
  )
}
