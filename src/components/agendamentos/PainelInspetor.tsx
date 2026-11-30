'use client'
// Inspetor do Portal (José, 30/11/2026): "pode fazer essa tela dentro da própria engine na Casa de Máquinas".
// Aparece na ficha da máquina 'inspetor-portal' (CasaDeMaquinas → Ficha) e, resumido, no topo da Casa.
// Mesmo visual da Casa (branco limpo, cor só no sinal, número primeiro). Dados: /api/inspetor.
// Ler a tela: os 4 números (bugs, fluxos, visual, ideias) → a jornada da empresa (quantos achados em cada etapa)
// → a lista. Tocar num achado abre o porquê e a sugestão; "Vou fazer", "Feito" e "Descartar" organizam a fila.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bug, Workflow, Palette, Lightbulb, ChevronRight, Loader2, Check, X, RotateCcw, Search, Printer, ClipboardPlus, type LucideIcon } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import { tempoRelativo, duracao } from './tipos'
import FormTicket from '@/components/tickets/FormTicket'
import TicketModal from '@/components/tickets/TicketModal'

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
  { id: 'aberto', nome: 'Novos' }, { id: 'aceito', nome: 'Viraram tarefa' }, { id: 'feito', nome: 'Feitos' }, { id: 'descartado', nome: 'Descartados' },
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
  const [modal, setModal] = useState<number | null>(null)
  const [criandoTarefa, setCriandoTarefa] = useState<Achado | null>(null)
  const [aviso, setAviso] = useState('')

  // Gerar tarefa: o FormTicket da Central devolve o id → o achado vira 'aceito' e sai dos novos
  // (José, 30/11/2026: "um botão para gerar tarefa, aí some daí, pois pode assumir que será resolvida").
  async function tarefaCriada(ticketId: string) {
    const a = criandoTarefa
    setCriandoTarefa(null)
    if (!a) return
    try {
      const r = await fetch('/api/inspetor', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ id: a.id, acao: 'tarefa', ticket_id: ticketId }) })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Erro ${r.status}`)
      setAviso(`Tarefa criada na Central de Trabalho: "${a.titulo}". Ela está em "Viraram tarefa".`)
    } catch (e) { setAviso(`A tarefa foi criada, mas não consegui marcar o achado: ${(e as Error).message}`) }
    window.dispatchEvent(new Event('central-trabalho-mudou'))
    carregar()
  }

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

      {achados.length > 0 && <Graficos achados={achados} etapas={etapas} etapa={etapa} tipo={tipo} escolher={(id) => setEtapa(etapa === id ? null : id)} />}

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
          <button key={s.id} role="tab" aria-selected={situacao === s.id} className={situacao === s.id ? 'on' : ''} onClick={() => setSituacao(s.id)}>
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
          {lista.map((a) => <ItemAchado key={a.id} a={a} etapa={nomeEtapa(a.etapa)} abrir={() => { setAviso(''); setModal(a.id) }} />)}
        </div>
      )}
      {aviso && <p className="cm-ok">{aviso}</p>}

      {(() => {
        const a = modal != null ? achados.find((x) => x.id === modal) : null
        return a ? <ModalAchado a={a} etapa={nomeEtapa(a.etapa)} fechar={() => setModal(null)} aoMudar={carregar}
          gerarTarefa={() => { setModal(null); setCriandoTarefa(a) }} /> : null
      })()}
      {criandoTarefa && (
        <FormTicket
          tituloInicial={criandoTarefa.titulo}
          descricaoInicial={textoTarefa(criandoTarefa, nomeEtapa(criandoTarefa.etapa))}
          onFechar={() => setCriandoTarefa(null)}
          onCriado={tarefaCriada} />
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

// ---------------------------------------------------------------- gráficos (José, 30/11/2026: "coloca algum gráfico para facilitar")
// 1) Onde estão os problemas: uma barra por etapa, dividida por gravidade (só os novos), maior primeiro. Toque filtra.
// 2) Andamento: uma barra só com novos → viraram tarefa → feitos → descartados (a fila está andando?).
// Cor = sinal (vermelho grave, âmbar atrapalha, neutro acabamento); legenda escrita sempre, número ao lado.
const NEUTRO = 'color-mix(in srgb, var(--tx) 28%, var(--card))'
const SEG_GRAV: { id: Achado['gravidade']; nome: string; cor: string }[] = [
  { id: 'alta', nome: 'Grave', cor: VERM }, { id: 'media', nome: 'Atrapalha', cor: AMB }, { id: 'baixa', nome: 'Acabamento', cor: NEUTRO },
]
const SEG_SIT: { id: Achado['status']; nome: string; cor: string }[] = [
  { id: 'aberto', nome: 'Novos', cor: AMB }, { id: 'aceito', nome: 'Viraram tarefa', cor: 'var(--tx)' },
  { id: 'feito', nome: 'Feitos', cor: VERDE }, { id: 'descartado', nome: 'Descartados', cor: NEUTRO },
]

function Graficos({ achados, etapas, etapa, tipo, escolher }: { achados: Achado[]; etapas: Etapa[]; etapa: string | null; tipo: Achado['tipo'] | null; escolher: (id: string) => void }) {
  const [dica, setDica] = useState<{ x: number; y: number; texto: string } | null>(null)
  const novos = achados.filter((a) => a.status === 'aberto' && (!tipo || a.tipo === tipo))
  const linhas = etapas
    .map((e) => ({ e, por: SEG_GRAV.map((g) => ({ ...g, n: novos.filter((a) => a.etapa === e.id && a.gravidade === g.id).length })) }))
    .map((l) => ({ ...l, total: l.por.reduce((s, x) => s + x.n, 0) }))
    .filter((l) => l.total > 0)
    .sort((a, b) => b.total - a.total || b.por[0].n - a.por[0].n)
  const max = Math.max(1, ...linhas.map((l) => l.total))
  const sit = SEG_SIT.map((s) => ({ ...s, n: achados.filter((a) => a.status === s.id && (!tipo || a.tipo === tipo)).length }))
  const totalSit = sit.reduce((s, x) => s + x.n, 0)
  const resolvidos = sit.filter((s) => s.id !== 'aberto').reduce((s, x) => s + x.n, 0)
  const mostrar = (ev: React.MouseEvent, texto: string) => {
    const caixa = (ev.currentTarget.closest('.ip-graficos') as HTMLElement).getBoundingClientRect()
    setDica({ x: ev.clientX - caixa.left, y: ev.clientY - caixa.top, texto })
  }

  return (
    <div className="ip-graficos" onMouseLeave={() => setDica(null)}>
      <div className="ip-g-bloco">
        <h5 className="ip-sub">Onde estão os problemas <span>novos, por etapa{tipo ? ` · só ${TIPO[tipo].plural.toLowerCase()}` : ''}</span></h5>
        <div className="ip-legenda">{SEG_GRAV.map((g) => <span key={g.id}><i style={{ background: g.cor }} />{g.nome}</span>)}</div>
        {linhas.length === 0 ? <p className="cm-texto">Nenhum achado novo{tipo ? ' deste tipo' : ''}.</p> : (
          <div className="ip-barras" role="list">
            {linhas.map(({ e, por, total }) => (
              <button key={e.id} role="listitem" className={`ip-barra-linha${etapa === e.id ? ' on' : ''}${etapa && etapa !== e.id ? ' apaga' : ''}`} onClick={() => escolher(e.id)}
                aria-label={`${e.nome}: ${total} novos (${por.map((p) => `${p.n} ${p.nome.toLowerCase()}`).join(', ')})`}>
                <span className="ip-barra-nome">{e.nome}</span>
                <span className="ip-barra-trilho">
                  {por.filter((p) => p.n).map((p) => (
                    <i key={p.id} style={{ width: `${(p.n / max) * 100}%`, background: p.cor }}
                      onMouseMove={(ev) => mostrar(ev, `${e.nome}: ${p.n} ${p.nome.toLowerCase()}`)} />
                  ))}
                </span>
                <b className="ip-barra-n">{total}</b>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ip-g-bloco">
        <h5 className="ip-sub">Andamento <span>{totalSit ? `${Math.round((resolvidos / totalSit) * 100)}% já tem destino` : ''}</span></h5>
        <div className="ip-legenda">{sit.map((s) => <span key={s.id}><i style={{ background: s.cor }} />{s.nome} <b>{s.n}</b></span>)}</div>
        <div className="ip-andamento" role="img" aria-label={sit.map((s) => `${s.nome}: ${s.n}`).join(', ')}>
          {sit.filter((s) => s.n).map((s) => (
            <i key={s.id} style={{ flexGrow: s.n, background: s.cor }} onMouseMove={(ev) => mostrar(ev, `${s.nome}: ${s.n}`)} />
          ))}
        </div>
        <p className="cm-texto ip-g-nota"><b>Tem destino</b> = virou tarefa, foi feito ou foi descartado. A meta é a barra ficar sem âmbar.</p>
      </div>

      {dica && <span className="ip-dica" style={{ left: dica.x, top: dica.y }}>{dica.texto}</span>}
    </div>
  )
}

function ItemAchado({ a, etapa, abrir }: { a: Achado; etapa: string; abrir: () => void }) {
  const g = GRAV[a.gravidade]
  const { Ic } = TIPO[a.tipo]
  return (
    <div className="ip-item">
      <button className="cm-item" onClick={abrir}>
        <i className="cm-ponto" style={{ background: g.cor, boxShadow: a.gravidade === 'baixa' ? 'inset 0 0 0 1.5px var(--tx)' : undefined }} title={g.nome} />
        <span className="cm-item-tx">
          <span className="cm-item-nome">{a.titulo}</span>
          <span className="cm-item-det ip-det"><Ic size={13} /><span>{TIPO[a.tipo].nome} · {etapa} · {g.nome}{a.vezes_visto > 1 ? ` · visto ${a.vezes_visto}×` : ''} · {tempoRelativo(a.ultima_vez)}</span></span>
        </span>
        <ChevronRight size={18} className="cm-seta" />
      </button>
    </div>
  )
}

const esc = (s: string | null | undefined) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

/** Texto do achado para a tarefa da Central (descrição do ticket). */
function textoTarefa(a: Achado, etapa: string) {
  return [
    `Achado do Inspetor do Portal (#${a.id}) · ${TIPO[a.tipo].nome} · ${etapa} · ${GRAV[a.gravidade].nome}`,
    a.onde && `Onde: ${a.onde}`,
    a.o_que_acontece && `O que acontece: ${a.o_que_acontece}`,
    a.por_que_importa && `Por que importa: ${a.por_que_importa}`,
    a.sugestao && `O que fazer${a.esforco ? ` (${ESFORCO[a.esforco] || a.esforco})` : ''}: ${a.sugestao}`,
    a.evidencia && `De onde ele tirou isso: ${a.evidencia}`,
  ].filter(Boolean).join('\n\n')
}

/** Abre uma janela só com o achado e chama a impressão (o navegador oferece "Salvar como PDF"). */
function imprimir(a: Achado, etapa: string) {
  const w = window.open('', '_blank', 'width=900,height=1000')
  if (!w) { alert('O navegador bloqueou a janela de impressão. Libere pop-ups para o portal.'); return }
  const bloco = (t: string, v: string | null) => (v ? `<section><h3>${t}</h3><p>${esc(v)}</p></section>` : '')
  const esf = a.esforco ? ` (${ESFORCO[a.esforco] || a.esforco})` : ''
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Inspetor #${a.id} - ${esc(a.titulo)}</title>
<style>
  @page { margin: 16mm }
  body { font-family: Inter, system-ui, -apple-system, Segoe UI, sans-serif; color: #111113; margin: 0; font-size: 13.5px; line-height: 1.55 }
  header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111113; padding-bottom: 10px; margin-bottom: 18px }
  header img { height: 38px } header span { font-size: 12px; text-align: right }
  .etq { display: inline-block; padding: 2px 10px; border: 1px solid #111113; border-radius: 999px; font-size: 12px; margin-right: 6px }
  .grave { border-color: #dc2626; color: #dc2626; font-weight: 600 }
  h1 { font-size: 22px; margin: 10px 0 6px; line-height: 1.25 } .onde { margin: 0 0 16px; font-size: 13px }
  section { border: 1px solid #e4e4e7; border-radius: 10px; padding: 10px 14px; margin-bottom: 10px; break-inside: avoid }
  section.sug { border-color: #111113 }
  h3 { margin: 0 0 4px; font-size: 13px } p { margin: 0; white-space: pre-wrap }
  footer { margin-top: 20px; font-size: 11.5px }
</style></head><body>
<header><img src="${location.origin}/Logo_Nova.png" alt="Nova Tratores"><span>Inspetor do Portal<br>${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span></header>
<span class="etq${a.gravidade === 'alta' ? ' grave' : ''}">${GRAV[a.gravidade].nome}</span><span class="etq">${TIPO[a.tipo].nome}</span><span class="etq">${esc(etapa)}</span>
<h1>${esc(a.titulo)}</h1>
${a.onde ? `<p class="onde"><b>Onde:</b> ${esc(a.onde)}</p>` : ''}
${bloco('O que acontece', a.o_que_acontece)}${bloco('Por que importa', a.por_que_importa)}
${a.sugestao ? `<section class="sug"><h3>O que fazer${esf}</h3><p>${esc(a.sugestao)}</p></section>` : ''}
${bloco('De onde ele tirou isso', a.evidencia)}
<footer>Achado #${a.id} · visto ${a.vezes_visto}× · primeira vez ${new Date(a.primeira_vez).toLocaleDateString('pt-BR')}</footer>
</body></html>`)
  w.document.close()
  // espera o logo carregar antes de abrir a impressão
  const img = w.document.querySelector('img')
  const ir = () => { w.focus(); w.print() }
  if (img && !img.complete) { img.onload = ir; img.onerror = ir } else setTimeout(ir, 200)
}

function ModalAchado({ a, etapa, fechar, aoMudar, gerarTarefa }: { a: Achado; etapa: string; fechar: () => void; aoMudar: () => void; gerarTarefa: () => void }) {
  const [ocupado, setOcupado] = useState(false)
  const [descartando, setDescartando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [verTicket, setVerTicket] = useState(false)
  const g = GRAV[a.gravidade]
  const { Ic } = TIPO[a.tipo]
  const ticketId = (a.status_motivo || '').match(/ticket ([0-9a-f-]{8,})/i)?.[1] || null

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !verTicket) fechar() }
    window.addEventListener('keydown', tecla)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes }
  }, [fechar, verTicket])

  async function mudar(acao: 'feito' | 'descartar' | 'reabrir') {
    setOcupado(true); setErro('')
    try {
      const r = await fetch('/api/inspetor', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ id: a.id, acao, motivo }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || `Erro ${r.status}`)
      aoMudar(); fechar()
    } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  // portal no body: o painel tem animação (transform), que prenderia um modal fixo dentro do cartão
  return createPortal(
    <div className="ip-fundo" onClick={(e) => { if (e.target === e.currentTarget) fechar() }}>
      <div className="ip-modal" role="dialog" aria-modal="true" aria-labelledby={`ip-m-${a.id}`}>
        <header className="ip-m-topo">
          <span className="cm-ic"><Ic size={18} /></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <span className="ip-m-etqs">
              <span className="ip-m-etq" style={a.gravidade === 'alta' ? { color: VERM, borderColor: VERM } : undefined}><i className="cm-ponto" style={{ background: g.cor, boxShadow: a.gravidade === 'baixa' ? 'inset 0 0 0 1.5px var(--tx)' : undefined }} />{g.nome}</span>
              <span className="ip-m-etq">{TIPO[a.tipo].nome}</span>
              <span className="ip-m-etq">{etapa}</span>
            </span>
            <h3 id={`ip-m-${a.id}`}>{a.titulo}</h3>
            <span className="ip-m-meta">Achado #{a.id} · visto {a.vezes_visto}× · {tempoRelativo(a.ultima_vez)}</span>
          </div>
          <button className="ip-m-x" onClick={fechar} aria-label="Fechar"><X size={20} /></button>
        </header>

        <div className="ip-m-corpo">
          {a.onde && <p className="ip-onde"><b>Onde:</b> {a.onde}</p>}
          <dl className="ip-partes">
            {a.o_que_acontece && <div><dt>O que acontece</dt><dd>{a.o_que_acontece}</dd></div>}
            {a.por_que_importa && <div><dt>Por que importa</dt><dd>{a.por_que_importa}</dd></div>}
            {a.sugestao && <div className="ip-sug"><dt>O que fazer{a.esforco ? ` (${ESFORCO[a.esforco] || a.esforco})` : ''}</dt><dd>{a.sugestao}</dd></div>}
            {a.evidencia && <div><dt>De onde ele tirou isso</dt><dd>{a.evidencia}</dd></div>}
          </dl>
          {a.status !== 'aberto' && (
            <p className="cm-texto">{a.status === 'descartado' ? 'Descartado' : a.status === 'feito' ? 'Feito' : 'Virou tarefa'}{a.status_por ? ` por ${a.status_por}` : ''}{a.status_em ? ` ${tempoRelativo(a.status_em)}` : ''}{a.status_motivo && !ticketId ? `: ${a.status_motivo}` : ''}</p>
          )}
          {descartando && (
            <div className="ip-descartar">
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por que não vale? (o Inspetor aprende e não sugere de novo)" maxLength={500} autoFocus />
            </div>
          )}
          {erro && <p className="cm-perigo">{erro}</p>}
        </div>

        <footer className="ip-m-rodape">
          {descartando ? (
            <>
              <button className="cm-bt" disabled={ocupado} onClick={() => mudar('descartar')}>{ocupado ? <Loader2 size={16} className="cm-gira" /> : <X size={16} />}<span>Confirmar descarte</span></button>
              <button className="cm-bt" disabled={ocupado} onClick={() => setDescartando(false)}><span>Voltar</span></button>
            </>
          ) : (
            <>
              {a.status === 'aberto' && <button className="cm-bt principal" disabled={ocupado} onClick={gerarTarefa}><ClipboardPlus size={16} /><span>Gerar tarefa</span></button>}
              {ticketId && <button className="cm-bt" onClick={() => setVerTicket(true)}><ClipboardPlus size={16} /><span>Abrir a tarefa</span></button>}
              <button className="cm-bt" onClick={() => imprimir(a, etapa)}><Printer size={16} /><span>Imprimir / PDF</span></button>
              {(a.status === 'aberto' || a.status === 'aceito') && <button className="cm-bt" disabled={ocupado} onClick={() => mudar('feito')}><Check size={16} /><span>Já está feito</span></button>}
              {a.status === 'aberto' && <button className="cm-bt" disabled={ocupado} onClick={() => setDescartando(true)}><X size={16} /><span>Descartar</span></button>}
              {a.status !== 'aberto' && <button className="cm-bt" disabled={ocupado} onClick={() => mudar('reabrir')}><RotateCcw size={16} /><span>Voltar para novos</span></button>}
            </>
          )}
        </footer>
      </div>
      {verTicket && ticketId && <TicketModal id={ticketId} onFechar={() => setVerTicket(false)} onMudou={() => {}} />}
      <style>{CSS}</style>
    </div>,
    document.body,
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

/* gráficos */
.ip-graficos { position: relative; display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 14px }
.ip-g-bloco { border: 1px solid var(--linha); border-radius: 14px; padding: 14px 16px; display: grid; gap: 10px; align-content: start; min-width: 0 }
.ip-g-bloco .ip-sub { margin: 0 }
.ip-legenda { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px }
.ip-legenda span { display: inline-flex; align-items: center; gap: 6px }
.ip-legenda i { width: 10px; height: 10px; border-radius: 3px; flex: none }
.ip-legenda b { font-weight: 600; font-variant-numeric: tabular-nums }
.ip-barras { display: grid; gap: 4px }
.ip-barra-linha { display: grid; grid-template-columns: minmax(90px, 190px) 1fr 32px; align-items: center; gap: 10px; padding: 6px 8px; min-height: 40px; border: 0; border-radius: 10px;
  background: none; cursor: pointer; text-align: left; transition: background .15s, opacity .2s }
.ip-barra-linha:hover, .ip-barra-linha.on { background: var(--suave) }
.ip-barra-linha.apaga { opacity: .4 }
.ip-barra-nome { font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.ip-barra-trilho { display: flex; gap: 2px; height: 14px; align-items: stretch }
.ip-barra-trilho i { display: block; height: 100%; min-width: 6px; transform-origin: left; animation: ip-cresce .6s cubic-bezier(.2,.7,.2,1) both }
.ip-barra-trilho i:first-child { border-radius: 4px 0 0 4px } .ip-barra-trilho i:last-child { border-radius: 0 4px 4px 0 } .ip-barra-trilho i:only-child { border-radius: 4px }
.ip-barra-n { font-size: 15px; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums }
.ip-andamento { display: flex; gap: 2px; height: 22px; border-radius: 6px; overflow: hidden; background: var(--suave) }
.ip-andamento i { display: block; min-width: 6px; transform-origin: left; animation: ip-cresce .7s cubic-bezier(.2,.7,.2,1) both }
.ip-g-nota { font-size: 12.5px }
@keyframes ip-cresce { from { transform: scaleX(0) } }
.ip-dica { position: absolute; z-index: 5; transform: translate(-50%, calc(-100% - 12px)); pointer-events: none; white-space: nowrap; padding: 6px 10px; border-radius: 8px;
  background: var(--tx); color: var(--card); font-size: 12.5px; font-weight: 600; box-shadow: 0 8px 20px -10px rgba(17,17,19,.6) }
@media (max-width: 860px) { .ip-graficos { grid-template-columns: 1fr } }
@media (max-width: 480px) { .ip-barra-linha { grid-template-columns: minmax(80px, 34%) 1fr 26px; gap: 8px } }

/* linha da lista: ícone na mesma linha do texto (o reset global deixava o svg em bloco) */
.ip-det { display: flex; align-items: center; gap: 6px; flex-wrap: wrap }
.ip-det svg { display: inline-block; flex: none }
.ip-jornada { scrollbar-width: thin; scrollbar-color: var(--linha) transparent }
.ip-jornada::-webkit-scrollbar { height: 6px } .ip-jornada::-webkit-scrollbar-thumb { background: var(--linha); border-radius: 999px }

/* modal do achado (abaixo do FormTicket da Central, que é z-index 1000) */
.ip-fundo { position: fixed; inset: 0; z-index: 950; background: rgba(17,17,19,.45); display: flex; align-items: flex-start; justify-content: center; padding: 40px 16px; overflow-y: auto;
  animation: ip-aparece .18s ease-out both }
.ip-modal { --card: var(--portal-surface, #fefefe); --linha: var(--portal-border, #eaeaec); --tx: var(--portal-text, #111113); --suave: color-mix(in srgb, var(--tx) 4%, var(--card));
  width: min(780px, 100%); background: var(--card); color: var(--tx); border-radius: 18px; border: 1px solid var(--linha); box-shadow: 0 30px 70px -30px rgba(17,17,19,.55);
  display: grid; animation: ip-sobe .25s cubic-bezier(.2,.7,.2,1) both }
@keyframes ip-aparece { from { opacity: 0 } } @keyframes ip-sobe { from { opacity: 0; transform: translateY(14px) } }
.ip-m-topo { display: flex; gap: 14px; align-items: flex-start; padding: 20px 20px 14px; border-bottom: 1px solid var(--linha) }
.ip-m-topo h3 { margin: 8px 0 4px; font-size: clamp(18px, 2.6vw, 22px); font-weight: 600; line-height: 1.25; letter-spacing: -.01em }
.ip-m-etqs { display: flex; flex-wrap: wrap; gap: 6px }
.ip-m-etq { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border-radius: 999px; border: 1px solid var(--linha); font-size: 12.5px }
.ip-m-meta { font-size: 13px }
.ip-m-x { flex: none; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--linha); background: var(--card); color: var(--tx); cursor: pointer; display: grid; place-items: center }
.ip-m-x:hover { border-color: var(--tx) }
.ip-m-corpo { padding: 16px 20px; display: grid; gap: 12px }
.ip-m-corpo .ip-partes div { background: var(--suave) }
.ip-m-corpo .ip-partes .ip-sug { background: var(--card) }
.ip-m-rodape { display: flex; flex-wrap: wrap; gap: 10px; padding: 14px 20px 18px; border-top: 1px solid var(--linha) }
.ip-m-rodape .cm-bt { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; min-height: 44px; border-radius: 10px; cursor: pointer; font: inherit; font-size: 14px; font-weight: 600;
  background: var(--card); color: var(--tx); border: 1px solid var(--linha) }
.ip-m-rodape .cm-bt:hover:not(:disabled) { border-color: var(--tx) }
.ip-m-rodape .cm-bt.principal { background: #dc2626; border-color: #dc2626; color: #fefefe }
.ip-m-rodape .cm-bt.principal:hover:not(:disabled) { background: #b91c1c; border-color: #b91c1c }
.ip-m-rodape .cm-bt:disabled { opacity: .45; cursor: not-allowed }

@media (max-width: 640px) {
  .ip-fundo { padding: 0 }
  .ip-modal { min-height: 100%; border-radius: 0; border: 0; grid-template-rows: auto 1fr auto }
  .ip-m-topo, .ip-m-corpo, .ip-m-rodape { padding-left: 16px; padding-right: 16px }
  .ip-m-rodape { position: sticky; bottom: 0; background: var(--card) }
  .ip-m-rodape .cm-bt { flex: 1 1 calc(50% - 5px); justify-content: center }
  .ip-m-rodape .cm-bt.principal { flex-basis: 100% }
  .ip-corpo { padding: 4px 12px 14px }
  .ip-seg { display: grid; grid-template-columns: 1fr 1fr; width: 100% }
}
`
