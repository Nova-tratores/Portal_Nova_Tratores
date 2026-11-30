'use client'
// Casa de Máquinas (26/11/2026, José): substitui a tela de Agendamentos como entrada. "Algo mais elaborado onde você vai
// clicando e vai aparecendo", "cadê os logs de cada engine", "pra gente editar os horários". Três níveis: a casa
// (salas = módulos) → a sala (máquinas = agendamentos) → a ficha (dados + comandos + registro das execuções).
// 30/11/2026 (José): "estilo new portal, dinâmico e moderno, tela cheia, sem fontes cinzas" → depois "sem usar essas
// cores, tá feio" e "difícil de entender" (as bolinhas por máquina não diziam nada). Agora: branco limpo (como o
// Marketing, docs/design-marketing.md), cor SÓ no sinal (ponto vermelho/âmbar/verde), números primeiro, o que precisa
// de atenção escrito por extenso no topo, salas com uma frase ("Tudo funcionando" / "2 com problema") e o gráfico das
// execuções de hoje hora a hora. Vermelho da marca só no botão "Rodar agora".
// Mexer (rodar, pausar, horário, marcar) continua só para Dev — a rota confere; as janelas são as da TabelaAgendamentos.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Package, Wrench, Banknote, Hammer, FolderOpen, Truck, TrendingUp, Megaphone, CalendarDays, Shield, Cog, Github,
  ChevronRight, Home, Play, Pause, PlayCircle, Clock, CalendarClock, Loader2, AlertTriangle, ScrollText, type LucideIcon,
} from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import type { AgendamentoPainel, Painel, Rodada } from './tipos'
import { duracao, horaSP, quemDisparou, statusInfo, tempoRelativo } from './tipos'
import { ModalHorario, ModalMarcar, ModalPausar } from './TabelaAgendamentos'
import PainelInspetor, { ResumoInspetor } from './PainelInspetor'

/** Máquina que tem tela própria dentro da ficha (30/11/2026: Inspetor do Portal). */
const CHAVE_INSPETOR = 'inspetor-portal'

// ---------------------------------------------------------------- estado de cada máquina
type Estado = 'falha' | 'rodando' | 'pausa' | 'espera' | 'nova' | 'ok' | 'semcodigo'
// cor só como sinal: vermelho = problema, âmbar = parada/esperando, verde = ok, preto = rodando
const VERM = '#dc2626', AMB = '#d97706', VERDE = '#16a34a', PRETO = 'var(--portal-text, #111113)'
const EST: Record<Estado, { nome: string; cor: string; ordem: number }> = {
  falha:     { nome: 'Com problema',       cor: VERM,  ordem: 0 },
  semcodigo: { nome: 'Sem robô no código', cor: VERM,  ordem: 1 },
  rodando:   { nome: 'Rodando agora',      cor: PRETO, ordem: 2 },
  espera:    { nome: 'Esperando a Omie',   cor: AMB,   ordem: 3 },
  pausa:     { nome: 'Pausada',            cor: AMB,   ordem: 4 },
  nova:      { nome: 'Ainda não rodou',    cor: AMB,   ordem: 5 },
  ok:        { nome: 'Funcionando',        cor: VERDE, ordem: 6 },
}
function estadoDe(a: AgendamentoPainel): Estado {
  if (a.rodandoAgora) return 'rodando'
  if (!a.tarefaExiste) return 'semcodigo'
  if (!a.ativo || a.pausado_por) return 'pausa'
  const s = a.ultima?.status
  if (s && ['erro', 'interrompida', 'bloqueio'].includes(s)) return 'falha'
  if (s === 'aguardando_omie') return 'espera'
  if (!a.ultima) return 'nova'
  return 'ok'
}
const problema = (e: Estado) => e === 'falha' || e === 'semcodigo'

/** Grupos dos números do topo (clicar filtra). */
const GRUPOS: { id: string; nome: string; estados: Estado[]; cor: string }[] = [
  { id: 'ok', nome: 'Funcionando', estados: ['ok'], cor: VERDE },
  { id: 'problema', nome: 'Com problema', estados: ['falha', 'semcodigo'], cor: VERM },
  { id: 'parada', nome: 'Pausadas ou esperando', estados: ['pausa', 'espera', 'nova'], cor: AMB },
  { id: 'rodando', nome: 'Rodando agora', estados: ['rodando'], cor: PRETO },
]

// ---------------------------------------------------------------- salas (módulo do agendamento)
const ICONES: [RegExp, LucideIcon][] = [
  [/estoque|peç|compra|ppv/i, Package], [/ajuste|cadastro|fiscal/i, Wrench], [/financ|dre|cobran|caixa/i, Banknote],
  [/p[óo]s|garant|revis|oficina|os\b/i, Hammer], [/client|pasta/i, FolderOpen], [/frota|ve[íi]cul/i, Truck],
  [/comercial|vend|diretor|supervisor/i, TrendingUp], [/marketing|redes|post/i, Megaphone],
  [/central|reuni|pop|ticket|requisi/i, CalendarDays], [/sistema|vigia|seguran|aviso/i, Shield], [/github/i, Github],
]
const iconeDa = (nome: string) => ICONES.find(([r]) => r.test(nome))?.[1] || Cog
const salaDe = (a: AgendamentoPainel) => (a.origem === 'github' ? 'Ainda pelo GitHub' : a.modulo?.trim() || 'Outros')

/** Erro técnico → uma linha curta (o texto completo fica na ficha). */
const resumoErro = (t: string | null | undefined) => {
  const s = (t || '').replace(/\s+/g, ' ').trim()
  return s.length > 140 ? `${s.slice(0, 140)}…` : s || 'sem detalhe do erro'
}

// ---------------------------------------------------------------- número que sobe contando
function Conta({ n }: { n: number }) {
  const [v, setV] = useState(n)
  const de = useRef(n)
  useEffect(() => {
    const ini = de.current
    if (ini === n) return
    const dur = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 600
    const t0 = performance.now()
    let raf = 0
    const passo = (t: number) => {
      const p = dur ? Math.min(1, (t - t0) / dur) : 1
      setV(Math.round(ini + (n - ini) * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(passo); else de.current = n
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [n])
  return <>{v}</>
}

// ---------------------------------------------------------------- comandos (mesma rota da tabela)
async function comando(corpo: Record<string, unknown>) {
  const r = await fetch('/api/agendador', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(corpo) })
  const d = await r.json().catch(() => ({}))
  return r.ok ? { ok: true as const } : { ok: false as const, erro: d.error || `Erro ${r.status}` }
}

type Vista = { nivel: 'casa' } | { nivel: 'sala'; sala: string } | { nivel: 'maquina'; chave: string } | { nivel: 'grupo'; grupo: string }

/** `abrir`: a página manda abrir a ficha de uma máquina (ex.: clicou no nome dela no aviso de problemas). */
export default function CasaDeMaquinas({ painel, aoMudar, abrir }: { painel: Painel; aoMudar: () => void; abrir?: { chave: string; n: number } | null }) {
  const [vista, setVista] = useState<Vista>({ nivel: 'casa' })
  const ir = (v: Vista) => { setVista(v); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  // pedido novo de abrir (cada clique traz um n diferente) → muda a vista durante o render, sem efeito
  const [abriuN, setAbriuN] = useState<number | null>(null)
  if (abrir && abrir.n !== abriuN) { setAbriuN(abrir.n); setVista({ nivel: 'maquina', chave: abrir.chave }) }

  const maquinas = useMemo(() => painel.agendamentos
    .filter((a) => a.tipo !== 'uma_vez' || a.executar_em)
    .map((a) => ({ a, estado: estadoDe(a), sala: salaDe(a) }))
    .sort((x, y) => EST[x.estado].ordem - EST[y.estado].ordem || x.a.nome.localeCompare(y.a.nome, 'pt-BR')), [painel.agendamentos])
  const salas = useMemo(() => {
    const m = new Map<string, typeof maquinas>()
    for (const x of maquinas) m.set(x.sala, [...(m.get(x.sala) || []), x])
    // sala com problema primeiro; depois a maior
    const prob = (l: typeof maquinas) => l.filter((x) => problema(x.estado)).length
    return [...m.entries()].sort((a, b) => (a[0] === 'Ainda pelo GitHub' ? 1 : b[0] === 'Ainda pelo GitHub' ? -1 : prob(b[1]) - prob(a[1]) || b[1].length - a[1].length))
  }, [maquinas])
  const doGrupo = (id: string) => maquinas.filter((x) => GRUPOS.find((g) => g.id === id)!.estados.includes(x.estado))
  const atencao = maquinas.filter((x) => problema(x.estado))

  const atual = vista.nivel === 'maquina' ? maquinas.find((x) => x.a.chave === vista.chave) : null
  const caminho = vista.nivel !== 'casa' && (
    <nav className="cm-caminho" aria-label="Onde você está">
      <button onClick={() => ir({ nivel: 'casa' })}><Home size={15} /> Todas as salas</button>
      {vista.nivel === 'sala' && <><ChevronRight size={15} /><span>{vista.sala}</span></>}
      {vista.nivel === 'grupo' && <><ChevronRight size={15} /><span>{GRUPOS.find((g) => g.id === vista.grupo)?.nome}</span></>}
      {atual && <><ChevronRight size={15} /><button onClick={() => ir({ nivel: 'sala', sala: atual.sala })}>{atual.sala}</button><ChevronRight size={15} /><span>{atual.a.nome}</span></>}
    </nav>
  )

  return (
    <div className="cm">
      <style>{CSS}</style>
      {caminho}

      {vista.nivel === 'casa' && (
        <>
          <section className="cm-numeros">
            {GRUPOS.map((g, i) => {
              const n = doGrupo(g.id).length
              return (
                <button key={g.id} className="cm-numero cm-entra" style={{ '--i': i } as React.CSSProperties} disabled={!n} onClick={() => ir({ nivel: 'grupo', grupo: g.id })}>
                  <b style={g.id === 'problema' && n ? { color: VERM } : undefined}><Conta n={n} /></b>
                  <span><i className={`cm-ponto${g.id === 'rodando' && n ? ' cm-pulsa' : ''}`} style={{ background: g.cor }} />{g.nome}</span>
                </button>
              )
            })}
          </section>

          {atencao.length > 0 && (
            <section className="cm-bloco cm-entra" style={{ '--i': 4 } as React.CSSProperties}>
              <h4 className="cm-tit">Precisa de atenção <span className="cm-cont">{atencao.length}</span></h4>
              <div className="cm-lista">
                {atencao.map(({ a, estado, sala }) => (
                  <button key={a.chave} className="cm-item" onClick={() => ir({ nivel: 'maquina', chave: a.chave })}>
                    <i className="cm-ponto" style={{ background: EST[estado].cor }} />
                    <span className="cm-item-tx">
                      <span className="cm-item-nome">{a.nome}{(!a.ativo || a.pausado_por) && <span className="cm-etq">pausada</span>}</span>
                      <span className="cm-item-det">
                        {estado === 'semcodigo' ? 'Está na lista, mas não existe robô no código para ela.' : <>{sala} · falhou {tempoRelativo(a.ultima?.iniciado_em)} · {resumoErro(a.ultima?.detalhe)}</>}
                      </span>
                    </span>
                    <ChevronRight size={18} className="cm-seta" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {maquinas.some((x) => x.a.chave === CHAVE_INSPETOR) && <ResumoInspetor abrir={() => ir({ nivel: 'maquina', chave: CHAVE_INSPETOR })} />}

          <Hoje rodadas={painel.hoje} />

          <section className="cm-bloco cm-entra" style={{ '--i': 6 } as React.CSSProperties}>
            <h4 className="cm-tit">Salas <span className="cm-sub">{maquinas.length} máquinas trabalhando sozinhas, divididas em {salas.length} salas. Toque numa para ver as máquinas.</span></h4>
            <div className="cm-salas">
              {salas.map(([nome, ms], i) => {
                const Ic = iconeDa(nome)
                const prob = ms.filter((x) => problema(x.estado)).length
                const parada = ms.filter((x) => ['pausa', 'espera', 'nova'].includes(x.estado)).length
                const rodando = ms.filter((x) => x.estado === 'rodando').length
                return (
                  <button key={nome} className="cm-sala cm-entra" style={{ '--i': Math.min(i + 7, 24) } as React.CSSProperties} onClick={() => ir({ nivel: 'sala', sala: nome })}>
                    <span className="cm-ic"><Ic size={18} /></span>
                    <span className="cm-sala-tx">
                      <span className="cm-sala-nome">{nome}</span>
                      <span className="cm-sala-st">
                        {prob > 0
                          ? <><i className="cm-ponto" style={{ background: VERM }} />{prob} com problema</>
                          : rodando > 0
                            ? <><i className="cm-ponto cm-pulsa" style={{ background: PRETO }} />rodando agora</>
                            : parada > 0
                              ? <><i className="cm-ponto" style={{ background: AMB }} />{parada} parada{parada > 1 ? 's' : ''}</>
                              : <><i className="cm-ponto" style={{ background: VERDE }} />Tudo funcionando</>}
                      </span>
                    </span>
                    <span className="cm-sala-n"><b>{ms.length}</b><span>máquina{ms.length > 1 ? 's' : ''}</span></span>
                    <ChevronRight size={18} className="cm-seta" />
                  </button>
                )
              })}
            </div>
          </section>
        </>
      )}

      {(vista.nivel === 'sala' || vista.nivel === 'grupo') && (() => {
        const lista = vista.nivel === 'sala' ? maquinas.filter((x) => x.sala === vista.sala) : doGrupo(vista.grupo)
        const titulo = vista.nivel === 'sala' ? vista.sala : GRUPOS.find((g) => g.id === vista.grupo)?.nome || ''
        const Ic = vista.nivel === 'sala' ? iconeDa(vista.sala) : Cog
        return (
          <section className="cm-bloco cm-entra">
            <header className="cm-cabeca">
              <span className="cm-ic grande"><Ic size={22} /></span>
              <div><h3>{titulo}</h3><p>{lista.length} máquina{lista.length > 1 ? 's' : ''}. Toque numa para ver o registro e os comandos.</p></div>
            </header>
            <div className="cm-lista">
              {lista.map(({ a, estado, sala }, i) => (
                <button key={a.chave} className="cm-item cm-entra" style={{ '--i': Math.min(i, 16) } as React.CSSProperties} onClick={() => ir({ nivel: 'maquina', chave: a.chave })}>
                  <i className={`cm-ponto${estado === 'rodando' ? ' cm-pulsa' : ''}`} style={{ background: EST[estado].cor }} />
                  <span className="cm-item-tx">
                    <span className="cm-item-nome">{a.nome}{a.usa_omie && <span className="cm-etq">Omie</span>}</span>
                    <span className="cm-item-det">
                      {EST[estado].nome}{vista.nivel === 'grupo' ? ` · ${sala}` : ''} · {a.quando}
                      {problema(estado) && a.ultima ? ` · ${resumoErro(a.ultima.detalhe)}` : ''}
                    </span>
                  </span>
                  <span className="cm-item-dir">{a.ultima ? `última ${tempoRelativo(a.ultima.iniciado_em)}` : 'nunca rodou'}</span>
                  <ChevronRight size={18} className="cm-seta" />
                </button>
              ))}
            </div>
          </section>
        )
      })()}

      {vista.nivel === 'maquina' && atual && <Ficha key={atual.a.chave} m={atual} podeAlterar={painel.podeAlterar} aoMudar={aoMudar} vizinhas={maquinas.filter((x) => x.sala === atual.sala && x.a.chave !== atual.a.chave)} abrir={(chave) => ir({ nivel: 'maquina', chave })} />}
      {vista.nivel === 'maquina' && !atual && <p className="cm-texto">Esta máquina não existe mais. <button className="cm-link" onClick={() => ir({ nivel: 'casa' })}>Voltar</button></p>}
    </div>
  )
}

// ---------------------------------------------------------------- execuções de hoje, hora a hora
function Hoje({ rodadas }: { rodadas: Rodada[] }) {
  const horaDe = (iso: string) => Number(new Date(iso).toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false })) % 24
  const agora = horaDe(new Date().toISOString())
  const horas = Array.from({ length: 24 }, (_, h) => ({ h, total: 0, erro: 0 }))
  for (const r of rodadas) {
    const x = horas[horaDe(r.iniciado_em)]
    if (!x) continue
    x.total++
    if (['erro', 'interrompida', 'bloqueio'].includes(r.status)) x.erro++
  }
  const max = Math.max(1, ...horas.map((x) => x.total))
  const total = rodadas.length
  const erros = horas.reduce((s, x) => s + x.erro, 0)
  return (
    <section className="cm-bloco cm-entra" style={{ '--i': 5 } as React.CSSProperties}>
      <h4 className="cm-tit">Hoje <span className="cm-sub"><b><Conta n={total} /></b> execuções{erros ? <>, <b style={{ color: VERM }}>{erros}</b> com erro</> : ', nenhuma com erro'}</span></h4>
      <div className="cm-graf" role="img" aria-label={`Execuções de hoje por hora: ${total}, ${erros} com erro`}>
        {horas.map((x) => (
          <div key={x.h} className={`cm-col${x.h === agora ? ' agora' : ''}${x.h > agora ? ' futuro' : ''}`} title={`${String(x.h).padStart(2, '0')}h: ${x.total} execuções${x.erro ? `, ${x.erro} com erro` : ''}`}>
            <div className="cm-barra" style={{ height: `${(x.total / max) * 100}%`, '--d': `${x.h * 18}ms` } as React.CSSProperties}>
              {x.erro > 0 && <i style={{ height: `${(x.erro / x.total) * 100}%` }} />}
            </div>
            <span>{x.h % 3 === 0 || x.h === agora ? `${String(x.h).padStart(2, '0')}h` : ''}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- ficha da máquina
function Ficha({ m, podeAlterar, aoMudar, vizinhas, abrir }: {
  m: { a: AgendamentoPainel; estado: Estado; sala: string }; podeAlterar: boolean; aoMudar: () => void
  vizinhas: { a: AgendamentoPainel; estado: Estado }[]; abrir: (chave: string) => void
}) {
  const { a, estado } = m
  const [log, setLog] = useState<Rodada[] | null>(null)
  const [erroLog, setErroLog] = useState('')
  const [modal, setModal] = useState<'' | 'pausar' | 'horario' | 'marcar'>('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  const carregarLog = useCallback(async () => {
    try {
      const r = await fetch(`/api/agendador/historico?job=${encodeURIComponent(a.chave)}&dias=30&limite=60`, { headers: await authHeaders() })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || `Erro ${r.status}`)
      setLog(d.rodadas || []); setErroLog('')
    } catch (e) { setErroLog((e as Error).message) }
  }, [a.chave])
  useEffect(() => { carregarLog() }, [carregarLog, a.ultima?.id])

  async function executar(corpo: Record<string, unknown>, okTexto: string) {
    setOcupado(true); setAviso(null)
    const r = await comando({ chave: a.chave, ...corpo })
    setOcupado(false)
    setAviso(r.ok ? { ok: true, texto: okTexto } : { ok: false, texto: r.erro })
    if (r.ok) { setModal(''); aoMudar(); setTimeout(carregarLog, 1500) }
  }

  const pausada = !a.ativo || !!a.pausado_por
  const okRodadas = (log || []).filter((r) => r.status === 'ok').length
  const ultimoErro = problema(estado) ? a.ultima?.detalhe : null
  const Ic = iconeDa(m.sala)

  return (
    <div className="cm-ficha">
      <section className="cm-bloco cm-entra">
        <div className="cm-ficha-topo">
          <span className="cm-ic grande"><Ic size={22} /></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <span className="cm-sub">{m.sala} · {a.chave}</span>
            <h3>{a.nome}</h3>
            <p>{a.descricao || 'Sem descrição cadastrada.'}</p>
          </div>
          <span className="cm-estado"><i className={`cm-ponto${estado === 'rodando' ? ' cm-pulsa' : ''}`} style={{ background: EST[estado].cor }} />{EST[estado].nome}</span>
        </div>
        {ultimoErro && <div className="cm-erro"><AlertTriangle size={16} /><span><b>Último erro:</b> {ultimoErro}</span></div>}
        <dl className="cm-dados">
          <div><dt>Situação</dt><dd>{EST[estado].nome}{pausada && a.pausado_motivo ? ` (${a.pausado_motivo})` : ''}</dd></div>
          <div><dt>Quando roda</dt><dd>{a.quando}</dd></div>
          <div><dt>Próxima vez</dt><dd>{a.proxima ? `${horaSP(a.proxima, true)} (${tempoRelativo(a.proxima)})` : 'sem próxima'}</dd></div>
          <div><dt>Última vez</dt><dd>{a.ultima ? `${horaSP(a.ultima.iniciado_em, true)} · ${statusInfo(a.ultima.status).rotulo}` : 'nunca rodou'}</dd></div>
          <div><dt>Usa a Omie</dt><dd>{a.usa_omie ? `sim${a.grupo ? ` · fila ${a.grupo}` : ''}` : 'não'}</dd></div>
          <div><dt>Tempo máximo</dt><dd>{a.duracao_max_min} min</dd></div>
        </dl>
      </section>

      <section className="cm-bloco cm-entra" style={{ '--i': 1 } as React.CSSProperties} aria-label="Comandos">
        <h4 className="cm-tit">Comandos{!podeAlterar && <span className="cm-sub">só o perfil Dev altera</span>}</h4>
        <div className="cm-botoes">
          <button className="cm-bt principal" disabled={!podeAlterar || ocupado || !!a.rodandoAgora} onClick={() => executar({ acao: 'rodar' }, 'Mandei rodar. O registro atualiza em instantes.')}>
            {ocupado ? <Loader2 size={18} className="cm-gira" /> : <Play size={18} />}<span>Rodar agora</span></button>
          {pausada
            ? <button className="cm-bt" disabled={!podeAlterar || ocupado} onClick={() => executar({ acao: 'retomar' }, 'Máquina religada.')}><PlayCircle size={18} /><span>Retomar</span></button>
            : <button className="cm-bt" disabled={!podeAlterar || ocupado} onClick={() => setModal('pausar')}><Pause size={18} /><span>Pausar</span></button>}
          <button className="cm-bt" disabled={!podeAlterar || ocupado || a.tipo === 'uma_vez'} onClick={() => setModal('horario')}><Clock size={18} /><span>Mudar horário</span></button>
          <button className="cm-bt" disabled={!podeAlterar || ocupado} onClick={() => setModal('marcar')}><CalendarClock size={18} /><span>Rodar uma vez em…</span></button>
        </div>
        {aviso && <p className={aviso.ok ? 'cm-ok' : 'cm-perigo'}>{aviso.texto}</p>}
      </section>

      {a.chave === CHAVE_INSPETOR && <PainelInspetor key={a.ultima?.id ?? 0} />}

      <section className="cm-bloco cm-entra" style={{ '--i': 2 } as React.CSSProperties}>
        <div className="cm-log-topo">
          <h4 className="cm-tit"><ScrollText size={18} /> Registro dos últimos 30 dias</h4>
          <span className="cm-texto">{log ? `${log.length} execuções, ${okRodadas} ok` : 'carregando…'}</span>
        </div>
        {erroLog && <p className="cm-perigo">{erroLog}</p>}
        <div className="cm-log" role="table" aria-label="Execuções">
          <div className="cm-linha cab" role="row"><span>Quando</span><span>Resultado</span><span>Duração</span><span>Quem disparou</span><span>Detalhe</span></div>
          {(log || []).map((r) => {
            const s = statusInfo(r.status)
            return (
              <div key={r.id} className="cm-linha" role="row">
                <span role="cell">{horaSP(r.iniciado_em, true)}</span>
                <span role="cell" className="cm-res"><i className="cm-ponto" style={{ background: s.cor }} />{s.rotulo}</span>
                <span className="cm-l-num" role="cell">{r.status === 'rodando' ? '…' : duracao(r.duracao_ms)}</span>
                <span className="cm-l-quem" role="cell">{quemDisparou(r)}</span>
                <span className="cm-l-det" role="cell">{r.detalhe || 'sem detalhe'}</span>
              </div>
            )
          })}
          {log && !log.length && <div className="cm-linha"><span className="cm-l-det">Nenhuma execução nos últimos 30 dias.</span></div>}
        </div>
      </section>

      {vizinhas.length > 0 && (
        <section className="cm-bloco cm-entra" style={{ '--i': 3 } as React.CSSProperties}>
          <h4 className="cm-tit">Outras máquinas desta sala</h4>
          <div className="cm-vizinhas">{vizinhas.map((v) => <button key={v.a.chave} onClick={() => abrir(v.a.chave)}><i className={`cm-ponto${v.estado === 'rodando' ? ' cm-pulsa' : ''}`} style={{ background: EST[v.estado].cor }} />{v.a.nome}</button>)}</div>
        </section>
      )}

      {modal === 'pausar' && <ModalPausar ag={a} fechar={() => setModal('')} confirmar={(motivo) => executar({ acao: 'pausar', motivo }, 'Máquina pausada.')} />}
      {modal === 'horario' && <ModalHorario ag={a} fechar={() => setModal('')} confirmar={(c) => executar({ acao: 'alterar', ...c }, 'Horário alterado.')} />}
      {modal === 'marcar' && <ModalMarcar ag={a} fechar={() => setModal('')} confirmar={(iso) => executar({ acao: 'marcar', executar_em: iso }, 'Marcado para rodar uma vez.')} />}
    </div>
  )
}

// ---------------------------------------------------------------- estilo: branco limpo, cor só no sinal
const CSS = `
.cm { --card: var(--portal-surface, #fefefe); --linha: var(--portal-border, #eaeaec); --tx: var(--portal-text, #111113);
  --suave: color-mix(in srgb, var(--tx) 4%, var(--card)); --suave2: color-mix(in srgb, var(--tx) 8%, var(--card));
  display: grid; gap: 16px; color: var(--tx) }
.cm button { font: inherit; color: inherit }
.cm-texto { margin: 0; font-size: 14px; color: var(--tx) }
.cm-sub { font-size: 13px; font-weight: 400; color: var(--tx) }
.cm-sub b { font-weight: 600 }
.cm-perigo { margin: 0; color: #b91c1c; font-weight: 600 } .cm-ok { margin: 0; color: #15803d; font-weight: 600 }
.cm-link { background: none; border: 0; text-decoration: underline; cursor: pointer }

/* movimento */
.cm-entra { animation: cm-entra .45s cubic-bezier(.2,.7,.2,1) both; animation-delay: calc(var(--i, 0) * 45ms) }
@keyframes cm-entra { from { opacity: 0; transform: translateY(12px) } to { opacity: 1; transform: none } }
.cm-pulsa { animation: cm-pulsa 1.3s ease-in-out infinite }
@keyframes cm-pulsa { 0%, 100% { transform: scale(1); opacity: 1 } 50% { transform: scale(1.5); opacity: .55 } }
.cm-seta { flex: none; transition: transform .2s }

.cm-ponto { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex: none }
.cm-ic { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; flex: none; background: var(--suave); border: 1px solid var(--linha); transition: background .2s, color .2s }
.cm-ic.grande { width: 48px; height: 48px; border-radius: 12px }
.cm-etq { margin-left: 8px; font-size: 12px; font-weight: 400; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--linha); vertical-align: 1px }
.cm-cont { font-size: 13px; font-weight: 600; padding: 1px 9px; border-radius: 999px; background: var(--tx); color: var(--card) }

/* caminho */
.cm-caminho { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 14px }
.cm-caminho button { display: inline-flex; align-items: center; gap: 6px; background: var(--card); border: 1px solid var(--linha); border-radius: 999px; padding: 7px 13px; cursor: pointer; transition: border-color .2s }
.cm-caminho button:hover { border-color: var(--tx) }
.cm-caminho span { padding: 6px 2px; font-weight: 600 }

/* números do topo */
.cm-numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); gap: 12px }
.cm-numero { display: grid; gap: 6px; text-align: left; cursor: pointer; padding: 18px 20px; border-radius: 16px; background: var(--card); border: 1px solid var(--linha);
  transition: transform .25s, box-shadow .25s, border-color .25s }
.cm-numero:not(:disabled):hover { transform: translateY(-3px); box-shadow: 0 18px 32px -22px rgba(17,17,19,.5); border-color: var(--tx) }
.cm-numero:disabled { cursor: default }
.cm-numero b { font-size: 40px; font-weight: 600; line-height: 1; letter-spacing: -.03em; font-variant-numeric: tabular-nums }
.cm-numero:disabled b { opacity: .35 }
.cm-numero span { display: flex; align-items: center; gap: 8px; font-size: 14px }

/* blocos */
.cm-bloco { background: var(--card); border: 1px solid var(--linha); border-radius: 16px; padding: 18px 20px; display: grid; gap: 14px; min-width: 0 }
.cm-tit { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 0; font-size: 17px; font-weight: 600 }

/* lista (atenção, máquinas da sala) */
.cm-lista { display: grid; border: 1px solid var(--linha); border-radius: 12px; overflow: hidden }
.cm-item { display: flex; align-items: center; gap: 14px; padding: 13px 16px; text-align: left; cursor: pointer; background: var(--card); border: 0; border-bottom: 1px solid var(--linha); transition: background .15s }
.cm-item:last-child { border-bottom: 0 }
.cm-item:hover { background: var(--suave) }
.cm-item:hover .cm-seta { transform: translateX(4px) }
.cm-item-tx { display: grid; gap: 3px; flex: 1; min-width: 0 }
.cm-item-nome { font-size: 15px; font-weight: 600 }
.cm-item-det { font-size: 13px; overflow-wrap: anywhere }
.cm-item-dir { font-size: 13px; white-space: nowrap }
@media (max-width: 640px) { .cm-item-dir { display: none } }

/* gráfico de hoje */
.cm-graf { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 4px; height: 130px; align-items: end }
.cm-col { display: grid; grid-template-rows: 1fr auto; height: 100%; gap: 6px; text-align: center }
.cm-col > div { align-self: end }
.cm-barra { position: relative; min-height: 3px; border-radius: 5px 5px 2px 2px; background: var(--tx); opacity: .85; transform-origin: bottom;
  animation: cm-cresce .7s cubic-bezier(.2,.7,.2,1) both; animation-delay: var(--d, 0ms); display: flex; flex-direction: column-reverse; overflow: hidden; transition: opacity .2s }
.cm-barra i { display: block; background: ${'#dc2626'}; width: 100% }
.cm-col:hover .cm-barra { opacity: 1 }
.cm-col.futuro .cm-barra { opacity: .12 }
.cm-col.agora .cm-barra { opacity: 1; box-shadow: 0 0 0 2px var(--card), 0 0 0 3px var(--tx) }
.cm-col span { font-size: 11.5px; font-variant-numeric: tabular-nums; white-space: nowrap }
.cm-col.agora span { font-weight: 600 }
@keyframes cm-cresce { from { transform: scaleY(0) } to { transform: scaleY(1) } }

/* salas */
.cm-salas { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 10px }
.cm-sala { display: flex; align-items: center; gap: 14px; text-align: left; cursor: pointer; padding: 14px 16px; border-radius: 14px; background: var(--card); border: 1px solid var(--linha);
  transition: transform .25s, box-shadow .25s, border-color .25s }
.cm-sala:hover, .cm-sala:focus-visible { transform: translateY(-2px); box-shadow: 0 16px 28px -22px rgba(17,17,19,.5); border-color: var(--tx); outline: none }
.cm-sala:hover .cm-ic { background: var(--tx); color: var(--card); border-color: var(--tx) }
.cm-sala:hover .cm-seta { transform: translateX(4px) }
.cm-sala-tx { display: grid; gap: 4px; flex: 1; min-width: 0 }
.cm-sala-nome { font-size: 15px; font-weight: 600 }
.cm-sala-st { display: flex; align-items: center; gap: 7px; font-size: 13px }
.cm-sala-n { display: grid; justify-items: end; line-height: 1.1 }
.cm-sala-n b { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums }
.cm-sala-n span { font-size: 12px }

/* cabeça da sala / ficha */
.cm-cabeca, .cm-ficha-topo { display: flex; gap: 16px; align-items: center; flex-wrap: wrap }
.cm-ficha-topo { align-items: flex-start }
.cm-cabeca h3, .cm-ficha-topo h3 { margin: 0 0 4px; font-size: clamp(20px, 3vw, 24px); font-weight: 600; letter-spacing: -.01em; line-height: 1.2 }
.cm-cabeca p, .cm-ficha-topo p { margin: 0; font-size: 14px; max-width: 80ch }
.cm-estado { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--linha); font-size: 14px; white-space: nowrap }
.cm-ficha { display: grid; gap: 14px }
.cm-erro { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; background: var(--suave); border: 1px solid var(--linha); font-size: 14px; overflow-wrap: anywhere }
.cm-erro svg { flex: none; margin-top: 2px; color: #dc2626 } .cm-erro b { font-weight: 600 }
.cm-dados { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); gap: 10px; margin: 0 }
.cm-dados div { padding: 12px 14px; border-radius: 12px; background: var(--suave) }
.cm-dados dt { font-size: 13px }
.cm-dados dd { margin: 4px 0 0; font-weight: 600; font-size: 15px }

/* botões: vermelho da marca só no principal */
.cm-botoes { display: flex; flex-wrap: wrap; gap: 10px }
.cm-bt { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; min-height: 44px; border-radius: 10px; cursor: pointer; font-size: 14px; font-weight: 600;
  background: var(--card); border: 1px solid var(--linha); transition: transform .15s, box-shadow .2s, border-color .2s }
.cm-bt:hover:not(:disabled) { border-color: var(--tx); transform: translateY(-1px) }
.cm-bt:active:not(:disabled) { transform: translateY(1px) }
.cm-bt.principal { background: #dc2626; border-color: #dc2626; color: #fefefe !important }
.cm-bt.principal:hover:not(:disabled) { background: #b91c1c; border-color: #b91c1c; box-shadow: 0 12px 22px -14px #dc2626 }
.cm-bt:disabled { opacity: .4; cursor: not-allowed }
.cm-gira { animation: cm-gira 1s linear infinite } @keyframes cm-gira { to { transform: rotate(360deg) } }

/* registro */
.cm-log-topo { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap }
.cm-log { border: 1px solid var(--linha); border-radius: 12px; max-height: 480px; overflow: auto }
.cm-linha { display: grid; grid-template-columns: 120px 140px 72px 170px minmax(0, 1fr); gap: 12px; align-items: center; padding: 10px 14px; font-size: 13.5px; border-bottom: 1px solid var(--linha) }
.cm-linha:last-child { border-bottom: 0 }
.cm-linha:not(.cab):hover { background: var(--suave) }
.cm-linha.cab { position: sticky; top: 0; z-index: 1; background: var(--suave2); font-weight: 600; font-size: 13px }
.cm-res { display: inline-flex; align-items: center; gap: 7px }
.cm-l-num { font-variant-numeric: tabular-nums }
.cm-l-det { white-space: pre-wrap; overflow-wrap: anywhere }
@media (max-width: 760px) { .cm-linha { grid-template-columns: 1fr auto; } .cm-linha.cab { display: none } .cm-l-quem, .cm-l-num { display: none } .cm-l-det { grid-column: 1 / -1 } }

.cm-vizinhas { display: flex; flex-wrap: wrap; gap: 8px }
.cm-vizinhas button { display: inline-flex; align-items: center; gap: 8px; padding: 8px 13px; border-radius: 999px; border: 1px solid var(--linha); background: var(--card); cursor: pointer; font-size: 13.5px; transition: border-color .2s, transform .2s }
.cm-vizinhas button:hover { border-color: var(--tx); transform: translateY(-1px) }
@media (prefers-reduced-motion: reduce) { .cm *, .cm { transition: none !important; animation: none !important } }
`
