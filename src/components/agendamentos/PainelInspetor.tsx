'use client'
// Inspetor do Portal (José, 30/11/2026): "pode fazer essa tela dentro da própria engine na Casa de Máquinas".
// Aparece na ficha da máquina 'inspetor-portal' (CasaDeMaquinas → Ficha) e, resumido, no topo da Casa.
// Mesmo visual da Casa (branco limpo, cor só no sinal, número primeiro). Dados: /api/inspetor.
// Ler a tela: os 4 números (bugs, fluxos, visual, ideias) → a jornada da empresa (quantos achados em cada etapa)
// → a lista. Tocar num achado abre o porquê e a sugestão; "Vou fazer", "Feito" e "Descartar" organizam a fila.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bug, Workflow, Palette, Lightbulb, ChevronDown, ChevronRight, Loader2, Check, X, RotateCcw, Hammer, Search, type LucideIcon } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import { tempoRelativo, duracao } from './tipos'

interface Achado {
  id: number; etapa: string; tipo: 'bug' | 'fluxo' | 'design' | 'ideia'; gravidade: 'alta' | 'media' | 'baixa'; esforco: string | null
  titulo: string; onde: string | null; o_que_acontece: string | null; por_que_importa: string | null; sugestao: string | null; evidencia: string | null
  status: 'aberto' | 'aceito' | 'feito' | 'descartado'; status_motivo: string | null; status_por: string | null; status_em: string | null
  vezes_visto: number; primeira_vez: string; ultima_vez: string
}
interface Rodada { id: number; etapa: string; iniciado_em: string; duracao_ms: number | null; arquivos: number | null; novos: number | null; repetidos: number | null; resumo: string | null; custo_usd: number | null; erro: string | null }
interface Etapa { id: string; nome: string; descricao: string; total: number; lidos: number }
/** Quanto do portal ele já leu (pedaços de código). Tudo lido = em dia: para de chamar a IA até o código mudar. */
const progresso = (etapas: Etapa[]) => {
  const total = etapas.reduce((s, e) => s + e.total, 0), lidos = etapas.reduce((s, e) => s + Math.min(e.lidos, e.total), 0)
  return { total, lidos, emDia: total > 0 && lidos >= total }
}
interface Dados { achados: Achado[]; rodadas: Rodada[]; etapas: Etapa[]; error?: string; migracaoFaltando?: boolean }

const VERM = '#dc2626', AMB = '#d97706', VERDE = '#16a34a'
const TIPO: Record<Achado['tipo'], { nome: string; plural: string; Ic: LucideIcon }> = {
  bug: { nome: 'Bug', plural: 'Bugs', Ic: Bug },
  fluxo: { nome: 'Fluxo', plural: 'Fluxos mal feitos', Ic: Workflow },
  design: { nome: 'Visual', plural: 'Visual fora do padrão', Ic: Palette },
  ideia: { nome: 'Ideia', plural: 'Ideias', Ic: Lightbulb },
}
const GRAV: Record<Achado['gravidade'], { nome: string; cor: string }> = {
  alta: { nome: 'grave', cor: VERM }, media: { nome: 'atrapalha', cor: AMB }, baixa: { nome: 'acabamento', cor: 'transparent' },
}
const SITUACOES: { id: Achado['status']; nome: string }[] = [
  { id: 'aberto', nome: 'Novos' }, { id: 'aceito', nome: 'Vou fazer' }, { id: 'feito', nome: 'Feitos' }, { id: 'descartado', nome: 'Descartados' },
]
const ESFORCO: Record<string, string> = { pequeno: 'trabalho pequeno', medio: 'trabalho médio', grande: 'trabalho grande' }
const ordemGrav = (g: string) => (g === 'alta' ? 0 : g === 'media' ? 1 : 2)

function useInspetor() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(async () => {
    try {
      const r = await fetch('/api/inspetor', { headers: await authHeaders() })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || `Erro ${r.status}`)
      setDados(d); setErro('')
    } catch (e) { setErro((e as Error).message) }
  }, [])
  useEffect(() => { carregar() }, [carregar])
  return { dados, erro, carregar }
}

/** Faixa curta no topo da Casa de Máquinas: quantos achados novos, quantos graves. */
export function ResumoInspetor({ abrir }: { abrir: () => void }) {
  const { dados } = useInspetor()
  if (!dados || dados.error) return null
  const novos = dados.achados.filter((a) => a.status === 'aberto')
  const graves = novos.filter((a) => a.gravidade === 'alta').length
  const ultima = dados.rodadas[0]
  return (
    <button className="ip-faixa cm-entra" style={{ '--i': 4 } as React.CSSProperties} onClick={abrir}>
      <span className="cm-ic"><Search size={18} /></span>
      <span className="ip-faixa-tx">
        <b>Inspetor do Portal</b>
        <span>{novos.length ? <>{novos.length} melhoria{novos.length > 1 ? 's' : ''} para olhar{graves ? <>, <b style={{ color: VERM }}>{graves} grave{graves > 1 ? 's' : ''}</b></> : ''}</> : 'Nada novo para olhar'}
          {!ultima ? ' · ainda não rodou' : progresso(dados.etapas).emDia ? ' · em dia: parado até você publicar mudança' : ` · leu ${progresso(dados.etapas).lidos} de ${progresso(dados.etapas).total} partes do portal`}</span>
      </span>
      <ChevronRight size={18} className="cm-seta" />
      <style>{CSS}</style>
    </button>
  )
}

export default function PainelInspetor() {
  const { dados, erro, carregar } = useInspetor()
  const [tipo, setTipo] = useState<Achado['tipo'] | null>(null)
  const [etapa, setEtapa] = useState<string | null>(null)
  const [situacao, setSituacao] = useState<Achado['status']>('aberto')
  const [aberto, setAberto] = useState<number | null>(null)

  const achados = useMemo(() => dados?.achados || [], [dados])
  const etapas = useMemo(() => dados?.etapas || [], [dados])
  const nomeEtapa = (id: string) => etapas.find((e) => e.id === id)?.nome || id
  const ultimaVisita = (id: string) => dados?.rodadas.find((r) => r.etapa === id && !r.erro)?.iniciado_em

  const daSituacao = achados.filter((a) => a.status === situacao)
  const lista = daSituacao
    .filter((a) => (!tipo || a.tipo === tipo) && (!etapa || a.etapa === etapa))
    .sort((a, b) => ordemGrav(a.gravidade) - ordemGrav(b.gravidade) || b.vezes_visto - a.vezes_visto || b.ultima_vez.localeCompare(a.ultima_vez))

  if (erro) return <section className="cm-bloco"><p className="cm-perigo">{erro}</p></section>
  if (!dados) return <section className="cm-bloco"><p className="cm-texto"><Loader2 size={16} className="cm-gira" /> Carregando o que o Inspetor achou…</p></section>
  if (dados.error) return <section className="cm-bloco"><p className="cm-perigo">{dados.error}</p></section>

  return (
    <section className="cm-bloco cm-entra ip" style={{ '--i': 1 } as React.CSSProperties} aria-label="O que o Inspetor achou">
      <style>{CSS}</style>
      <div>
        <h4 className="cm-tit">O que o Inspetor achou</h4>
        <p className="cm-texto ip-como">4 vezes por dia ele estuda uma etapa da empresa: lê o código das telas, mede o que está parado em cada fase, vê onde o pessoal vai e volta entre telas e lê os OPAs e tickets. Toque num número ou numa etapa para filtrar; toque num achado para ver o porquê e a sugestão.</p>
      </div>

      {/* números: abertos por tipo */}
      <div className="ip-numeros">
        {(Object.keys(TIPO) as Achado['tipo'][]).map((t) => {
          const n = daSituacao.filter((a) => a.tipo === t && (!etapa || a.etapa === etapa)).length
          const graves = daSituacao.filter((a) => a.tipo === t && a.gravidade === 'alta' && (!etapa || a.etapa === etapa)).length
          const { Ic, plural } = TIPO[t]
          return (
            <button key={t} className={`ip-numero${tipo === t ? ' on' : ''}`} aria-pressed={tipo === t} onClick={() => setTipo(tipo === t ? null : t)}>
              <span className="ip-numero-ic"><Ic size={16} /></span>
              <b>{n}</b>
              <span>{plural}{graves ? <em style={{ color: VERM }}> · {graves} grave{graves > 1 ? 's' : ''}</em> : null}</span>
            </button>
          )
        })}
      </div>

      {/* jornada da empresa */}
      <div>
        <h5 className="ip-sub">A jornada da empresa <span>{etapa ? <button className="cm-link" onClick={() => setEtapa(null)}>ver todas</button> : 'toque numa etapa'}</span></h5>
        {(() => {
          const p = progresso(etapas)
          if (!p.total) return null
          return (
            <div className="ip-prog" title="Cada etapa é dividida em partes de código que cabem numa leitura">
              <div className="ip-prog-barra"><i style={{ width: `${Math.round((p.lidos / p.total) * 100)}%`, background: p.emDia ? VERDE : 'var(--tx)' }} /></div>
              <span>{p.emDia
                ? <><b>Em dia.</b> Já leu o portal inteiro e não mudou nada: ele fica parado (sem gastar) e volta sozinho quando você publicar uma mudança.</>
                : <>Já leu <b>{p.lidos} de {p.total}</b> partes do portal. Quando terminar e nada mudar, ele para sozinho e só volta quando você publicar uma mudança.</>}</span>
            </div>
          )
        })()}
        <div className="ip-jornada" role="list">
          {etapas.map((e, i) => {
            const n = daSituacao.filter((a) => a.etapa === e.id && (!tipo || a.tipo === tipo)).length
            const grave = daSituacao.some((a) => a.etapa === e.id && a.gravidade === 'alta')
            const quando = ultimaVisita(e.id)
            return (
              <div key={e.id} className="ip-passo" role="listitem">
                <button className={`ip-etapa${etapa === e.id ? ' on' : ''}`} aria-pressed={etapa === e.id} title={e.descricao} onClick={() => setEtapa(etapa === e.id ? null : e.id)}>
                  <span className="ip-etapa-n">{i + 1}</span>
                  <span className="ip-etapa-tx"><b>{e.nome}</b><span>{e.total && e.lidos >= e.total ? `em dia${quando ? ` · ${tempoRelativo(quando)}` : ''}` : `${Math.min(e.lidos, e.total)} de ${e.total} partes lidas`}</span></span>
                  <span className="ip-etapa-c">{grave && <i className="cm-ponto" style={{ background: VERM }} />}{n}</span>
                </button>
                {i < etapas.length - 1 && <ChevronRight size={16} className="ip-seta" aria-hidden />}
              </div>
            )
          })}
        </div>
      </div>

      {/* situação */}
      <div className="ip-seg" role="tablist" aria-label="Situação">
        {SITUACOES.map((s) => (
          <button key={s.id} role="tab" aria-selected={situacao === s.id} className={situacao === s.id ? 'on' : ''} onClick={() => { setSituacao(s.id); setAberto(null) }}>
            {s.nome} <span>{achados.filter((a) => a.status === s.id).length}</span>
          </button>
        ))}
      </div>

      {/* lista */}
      {lista.length === 0 ? (
        <p className="cm-texto ip-vazio">
          {achados.length === 0
            ? dados.rodadas.length ? 'O Inspetor já rodou e não achou nada nesta etapa ainda. A próxima rodada lê outra etapa.' : 'O Inspetor ainda não rodou. Ele roda sozinho às 06h, 11h, 16h e 21h (seg a sáb); o Dev pode usar "Rodar agora" acima.'
            : 'Nada aqui com este filtro.'}
        </p>
      ) : (
        <div className="cm-lista">
          {lista.map((a) => <ItemAchado key={a.id} a={a} etapa={nomeEtapa(a.etapa)} aberto={aberto === a.id} alternar={() => setAberto(aberto === a.id ? null : a.id)} aoMudar={carregar} />)}
        </div>
      )}

      {/* rodadas */}
      {dados.rodadas.length > 0 && (
        <details className="ip-rodadas">
          <summary>Últimas leituras ({dados.rodadas.length})</summary>
          <div className="cm-lista">
            {dados.rodadas.map((r) => (
              <div key={r.id} className="ip-rodada">
                <i className="cm-ponto" style={{ background: r.erro ? VERM : r.duracao_ms == null ? AMB : VERDE }} />
                <span className="ip-rodada-tx">
                  <b>{nomeEtapa(r.etapa)}</b> · {tempoRelativo(r.iniciado_em)}
                  {r.erro ? <span className="cm-perigo"> · {r.erro}</span>
                    : r.duracao_ms == null ? ' · lendo agora…'
                    : <> · {r.novos ?? 0} novo{(r.novos ?? 0) === 1 ? '' : 's'}, {r.repetidos ?? 0} repetido{(r.repetidos ?? 0) === 1 ? '' : 's'} · {r.arquivos ?? 0} arquivos · {duracao(r.duracao_ms)}{r.custo_usd != null ? ` · US$ ${Number(r.custo_usd).toFixed(2)}` : ''}</>}
                  {r.resumo && <span className="ip-rodada-res">{r.resumo}</span>}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  )
}

function ItemAchado({ a, etapa, aberto, alternar, aoMudar }: { a: Achado; etapa: string; aberto: boolean; alternar: () => void; aoMudar: () => void }) {
  const [ocupado, setOcupado] = useState(false)
  const [descartando, setDescartando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const g = GRAV[a.gravidade]
  const { Ic } = TIPO[a.tipo]

  async function mudar(acao: 'aceitar' | 'feito' | 'descartar' | 'reabrir') {
    setOcupado(true); setErro('')
    try {
      const r = await fetch('/api/inspetor', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ id: a.id, acao, motivo }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || `Erro ${r.status}`)
      setDescartando(false); aoMudar()
    } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <div className={`ip-item${aberto ? ' aberto' : ''}`}>
      <button className="cm-item" onClick={alternar} aria-expanded={aberto}>
        <i className="cm-ponto" style={{ background: g.cor, boxShadow: a.gravidade === 'baixa' ? 'inset 0 0 0 1.5px var(--tx)' : undefined }} title={g.nome} />
        <span className="cm-item-tx">
          <span className="cm-item-nome">{a.titulo}</span>
          <span className="cm-item-det"><Ic size={13} className="ip-ic-in" /> {TIPO[a.tipo].nome} · {etapa} · {g.nome}{a.vezes_visto > 1 ? ` · visto ${a.vezes_visto}×` : ''} · {tempoRelativo(a.ultima_vez)}</span>
        </span>
        <ChevronDown size={18} className="cm-seta ip-gira" />
      </button>
      {aberto && (
        <div className="ip-corpo">
          {a.onde && <p className="ip-onde"><b>Onde:</b> {a.onde}</p>}
          <dl className="ip-partes">
            {a.o_que_acontece && <div><dt>O que acontece</dt><dd>{a.o_que_acontece}</dd></div>}
            {a.por_que_importa && <div><dt>Por que importa</dt><dd>{a.por_que_importa}</dd></div>}
            {a.sugestao && <div className="ip-sug"><dt>O que fazer{a.esforco ? ` (${ESFORCO[a.esforco] || a.esforco})` : ''}</dt><dd>{a.sugestao}</dd></div>}
            {a.evidencia && <div><dt>De onde ele tirou isso</dt><dd>{a.evidencia}</dd></div>}
          </dl>
          {a.status !== 'aberto' && <p className="cm-texto">{a.status === 'descartado' ? 'Descartado' : a.status === 'feito' ? 'Feito' : 'Na fila de fazer'}{a.status_por ? ` por ${a.status_por}` : ''}{a.status_em ? ` ${tempoRelativo(a.status_em)}` : ''}{a.status_motivo ? `: ${a.status_motivo}` : ''}</p>}
          {descartando ? (
            <div className="ip-descartar">
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por que não vale? (o Inspetor aprende e não sugere de novo)" maxLength={500} autoFocus />
              <div className="cm-botoes">
                <button className="cm-bt" disabled={ocupado} onClick={() => mudar('descartar')}>{ocupado ? <Loader2 size={16} className="cm-gira" /> : <X size={16} />}<span>Descartar</span></button>
                <button className="cm-bt" disabled={ocupado} onClick={() => setDescartando(false)}><span>Voltar</span></button>
              </div>
            </div>
          ) : (
            <div className="cm-botoes">
              {a.status === 'aberto' && <button className="cm-bt" disabled={ocupado} onClick={() => mudar('aceitar')}><Hammer size={16} /><span>Vou fazer</span></button>}
              {(a.status === 'aberto' || a.status === 'aceito') && <button className="cm-bt" disabled={ocupado} onClick={() => mudar('feito')}><Check size={16} /><span>Já está feito</span></button>}
              {(a.status === 'aberto' || a.status === 'aceito') && <button className="cm-bt" disabled={ocupado} onClick={() => setDescartando(true)}><X size={16} /><span>Descartar</span></button>}
              {a.status !== 'aberto' && <button className="cm-bt" disabled={ocupado} onClick={() => mudar('reabrir')}><RotateCcw size={16} /><span>Voltar para novos</span></button>}
            </div>
          )}
          {erro && <p className="cm-perigo">{erro}</p>}
        </div>
      )}
    </div>
  )
}

const CSS = `
.ip { gap: 18px }
.ip-como { max-width: 90ch; margin-top: 4px }
.ip-sub { margin: 0 0 10px; font-size: 15px; font-weight: 600; display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap }
.ip-sub > span { font-size: 13px; font-weight: 400 }

.ip-numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 10px }
.ip-numero { display: grid; grid-template-columns: auto 1fr; grid-template-areas: "ic n" "tx tx"; align-items: center; gap: 6px 10px; text-align: left; cursor: pointer;
  padding: 14px 16px; border-radius: 14px; background: var(--card); border: 1px solid var(--linha); transition: border-color .2s, transform .2s, box-shadow .2s; min-height: 44px }
.ip-numero:hover { border-color: var(--tx); transform: translateY(-2px); box-shadow: 0 14px 26px -22px rgba(17,17,19,.5) }
.ip-numero.on { border-color: var(--tx); box-shadow: inset 0 0 0 1px var(--tx) }
.ip-numero-ic { grid-area: ic; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: var(--suave); border: 1px solid var(--linha) }
.ip-numero.on .ip-numero-ic { background: var(--tx); color: var(--card); border-color: var(--tx) }
.ip-numero b { grid-area: n; font-size: 30px; font-weight: 600; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; justify-self: end }
.ip-numero > span:last-child { grid-area: tx; font-size: 13.5px }
.ip-numero em { font-style: normal; font-weight: 600 }

.ip-prog { display: grid; gap: 6px; margin: 0 0 12px; font-size: 13.5px }
.ip-prog b { font-weight: 600 }
.ip-prog-barra { height: 8px; border-radius: 999px; background: var(--suave2, var(--suave)); border: 1px solid var(--linha); overflow: hidden }
.ip-prog-barra i { display: block; height: 100%; border-radius: 999px; transition: width .6s cubic-bezier(.2,.7,.2,1) }
.ip-jornada { display: flex; align-items: stretch; gap: 4px; overflow-x: auto; padding-bottom: 6px; scroll-snap-type: x proximity }
.ip-passo { display: flex; align-items: center; gap: 4px; flex: none; scroll-snap-align: start }
.ip-seta { flex: none; opacity: .5 }
.ip-etapa { display: flex; align-items: center; gap: 10px; padding: 10px 12px; min-height: 44px; border-radius: 12px; border: 1px solid var(--linha); background: var(--card); cursor: pointer; text-align: left;
  transition: border-color .2s, background .2s; max-width: 230px }
.ip-etapa:hover { border-color: var(--tx) }
.ip-etapa.on { background: var(--tx); color: var(--card); border-color: var(--tx) }
.ip-etapa-n { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 600; border: 1px solid currentColor; flex: none }
.ip-etapa-tx { display: grid; gap: 2px; min-width: 0 }
.ip-etapa-tx b { font-size: 13.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.ip-etapa-tx span { font-size: 12px; white-space: nowrap }
.ip-etapa-c { display: inline-flex; align-items: center; gap: 6px; font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; margin-left: auto; padding-left: 4px }

.ip-seg { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 12px; background: var(--suave); border: 1px solid var(--linha); justify-self: start; max-width: 100% }
.ip-seg button { padding: 8px 14px; min-height: 40px; border-radius: 9px; border: 0; background: none; cursor: pointer; font-size: 14px }
.ip-seg button span { font-variant-numeric: tabular-nums; margin-left: 4px; font-weight: 600 }
.ip-seg button.on { background: var(--card); box-shadow: 0 1px 3px rgba(17,17,19,.15); font-weight: 600 }

.ip-vazio { padding: 18px; border: 1px dashed var(--linha); border-radius: 12px; text-align: center }
.ip-item { border-bottom: 1px solid var(--linha) } .ip-item:last-child { border-bottom: 0 }
.ip-item .cm-item { width: 100%; border-bottom: 0 }
.ip-item.aberto .cm-item { background: var(--suave) }
.ip-gira { transition: transform .2s } .ip-item.aberto .ip-gira { transform: rotate(180deg) }
.ip-item .cm-item:hover .ip-gira { transform: none } .ip-item.aberto .cm-item:hover .ip-gira { transform: rotate(180deg) }
.ip-ic-in { vertical-align: -2px }
.ip-corpo { padding: 4px 16px 16px 39px; display: grid; gap: 12px; background: var(--suave) }
.ip-onde { margin: 0; font-size: 13.5px; overflow-wrap: anywhere } .ip-onde b { font-weight: 600 }
.ip-partes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 10px; margin: 0 }
.ip-partes div { padding: 12px 14px; border-radius: 12px; background: var(--card); border: 1px solid var(--linha) }
.ip-partes .ip-sug { border-color: var(--tx) }
.ip-partes dt { font-size: 13px; font-weight: 600; margin-bottom: 4px }
.ip-partes dd { margin: 0; font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; white-space: pre-wrap }
.ip-descartar { display: grid; gap: 10px }
.ip-descartar input { width: 100%; box-sizing: border-box; padding: 10px 12px; min-height: 44px; border-radius: 10px; border: 1px solid var(--linha); background: var(--card); color: var(--tx); font: inherit; font-size: 14px }
.ip-descartar input:focus { outline: 2px solid var(--tx); outline-offset: 1px }

.ip-rodadas summary { cursor: pointer; font-size: 14px; font-weight: 600; padding: 6px 0; min-height: 32px }
.ip-rodadas .cm-lista { margin-top: 8px }
.ip-rodada { display: flex; gap: 12px; align-items: flex-start; padding: 11px 16px; border-bottom: 1px solid var(--linha); font-size: 13.5px; background: var(--card) }
.ip-rodada:last-child { border-bottom: 0 }
.ip-rodada .cm-ponto { margin-top: 5px }
.ip-rodada-tx { display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere }
.ip-rodada-tx b { font-weight: 600 }
.ip-rodada-res { font-size: 13px }

/* faixa no topo da Casa */
.ip-faixa { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; cursor: pointer; padding: 14px 18px; border-radius: 16px; background: var(--card); border: 1px solid var(--linha);
  transition: transform .25s, box-shadow .25s, border-color .25s }
.ip-faixa:hover { transform: translateY(-2px); box-shadow: 0 16px 28px -22px rgba(17,17,19,.5); border-color: var(--tx) }
.ip-faixa:hover .cm-ic { background: var(--tx); color: var(--card); border-color: var(--tx) }
.ip-faixa-tx { display: grid; gap: 3px; flex: 1; min-width: 0; font-size: 14px }
.ip-faixa-tx > b { font-size: 15px; font-weight: 600 }
.ip-faixa-tx b b { font-weight: 600 }

@media (max-width: 640px) {
  .ip-corpo { padding: 4px 12px 14px }
  .ip-seg { display: grid; grid-template-columns: 1fr 1fr; width: 100% }
}
`
