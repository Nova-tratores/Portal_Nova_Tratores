'use client'
// POPs — Demandas de redação (10/12/2026). Uma fila por pessoa (dono da área): 1 dia útil por POP,
// o próximo só começa quando o atual vai para revisão. Regras em lib/pops/demandas.ts.
// Celular: uma coluna, botões de 40 px, nada de tabela.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { PRIORIDADE_INFO, SITUACAO_INFO, resumir, textoPrazo, type Prioridade, type SituacaoDemanda } from '@/lib/pops/demandas'
import { COR_POPS, Modal, botao, botaoClaro, campo, cartao, chamar, chip, pagina, primeiroNome, rotulo, vazio, type Area, type PapelArea, type UsuarioMapa } from './comum'

interface Demanda {
  id: string; area_id: string; titulo: string; escritor_id: string; prioridade: Prioridade; ordem: number
  situacao: SituacaoDemanda; pop_id: string | null; modelo_codigo: string | null; origem: string | null
  quem_executa: string | null; tarefas: string | null; iniciada_em: string | null; prazo: string | null
  entregue_em: string | null; publicada_em: string | null; devolucoes: number; ticket_id: string | null
}
interface Resp {
  demandas: Demanda[]; areas: Area[]; papeis: PapelArea[]; usuarios: UsuarioMapa; codigos: Record<string, string>
  modelos: { codigo: string; titulo: string }[]
  eu: { id: string; admin: boolean; veTudo: boolean }
  migracaoFaltando?: boolean; mensagem?: string
}

const fs = (t: 'xs' | 'sm' | 'md' | 'lg' | 'xl') => `var(--fs-${t})`
const quando = (iso: string | null) => iso
  ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  : ''

function Barra({ feito, total }: { feito: number; total: number }) {
  const pct = total ? Math.round((feito / total) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 8, borderRadius: 99, background: 'var(--c-surface-2)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: COR_POPS, transition: 'width .4s' }} />
      </div>
      <span style={{ fontSize: fs('sm'), whiteSpace: 'nowrap' }}>{feito} de {total}</span>
    </div>
  )
}

function Situacao({ s }: { s: SituacaoDemanda }) {
  const i = SITUACAO_INFO[s]
  return <span style={chip(i.cor, `${i.cor}1f`)}>{i.label}</span>
}

export default function DemandasTela() {
  const [r, setR] = useState<Resp | null>(null)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState<string>('todas')   // todas | minhas | <area_id>
  const [nova, setNova] = useState(false)
  const [mexendo, setMexendo] = useState<Demanda | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    try { setR(await chamar<Resp>('/api/pops/demandas')); setErro('') } catch (e) { setErro((e as Error).message) }
  }, [])
  useEffect(() => { carregar() }, [carregar])
  useEffect(() => {
    const t = setInterval(carregar, 60_000)
    window.addEventListener('focus', carregar)
    return () => { clearInterval(t); window.removeEventListener('focus', carregar) }
  }, [carregar])

  const acao = async (json: Record<string, unknown>) => {
    setOcupado(true)
    try { await chamar('/api/pops/demandas', { method: 'POST', json }); await carregar(); return true }
    catch (e) { alert((e as Error).message); return false }
    finally { setOcupado(false) }
  }

  const visiveis = useMemo(() => {
    if (!r) return []
    const ativas = r.demandas.filter((d) => d.situacao !== 'cancelada')
    if (filtro === 'minhas') return ativas.filter((d) => d.escritor_id === r.eu.id)
    if (filtro !== 'todas') return ativas.filter((d) => d.area_id === filtro)
    return ativas
  }, [r, filtro])

  const porPessoa = useMemo(() => {
    const m = new Map<string, Demanda[]>()
    for (const d of visiveis) m.set(d.escritor_id, [...(m.get(d.escritor_id) || []), d])
    return [...m.entries()].sort((a, b) => (a[0] === r?.eu.id ? -1 : b[0] === r?.eu.id ? 1 : 0))
  }, [visiveis, r])

  if (erro) return <div style={pagina}><div style={{ ...cartao, color: 'var(--c-danger-fg)' }}>{erro}</div></div>
  if (!r) return <div style={pagina}><div style={vazio}>Carregando…</div></div>
  if (r.migracaoFaltando) return <div style={pagina}><div style={{ ...cartao, color: 'var(--c-warning-fg)' }}>{r.mensagem}</div></div>

  const geral = resumir(visiveis)
  const areaDe = (id: string) => r.areas.find((a) => a.id === id)
  const nome = (id: string) => r.usuarios[id]?.nome || '—'
  const areasComDemanda = r.areas.filter((a) => r.demandas.some((d) => d.area_id === a.id && d.situacao !== 'cancelada'))

  return (
    <div style={{ ...pagina, display: 'grid', gap: 18 }}>
      <details style={{ ...cartao, fontSize: fs('sm') }}>
        <summary style={{ cursor: 'pointer', fontWeight: 500 }}>Como ler esta tela</summary>
        <div style={{ display: 'grid', gap: 6, marginTop: 10, lineHeight: 1.5 }}>
          <div>Cada dono de área tem uma <b>fila de POPs para escrever</b>. Ele tem <b>1 dia útil</b> para cada um.</div>
          <div>O próximo POP só começa quando o atual é <b>enviado para revisão</b>. O ticket na Central de Trabalho fecha sozinho e o próximo aparece.</div>
          <div>Se o aprovador devolver, o POP volta para quem escreve com mais 1 dia útil.</div>
          <div>A fila anda sozinha a cada 15 minutos e toda vez que alguém envia ou aprova um POP.</div>
        </div>
      </details>

      <div style={{ ...cartao, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: fs('lg'), fontWeight: 500 }}>POPs publicados</span>
          <span style={{ flex: 1 }} />
          {r.eu.admin && <button style={{ ...botao(COR_POPS), minHeight: 40 }} onClick={() => setNova(true)}>Nova demanda</button>}
        </div>
        <Barra feito={geral.publicadas} total={geral.total} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span style={chip(SITUACAO_INFO.escrevendo.cor, `${SITUACAO_INFO.escrevendo.cor}1f`)}>{geral.escrevendo} escrevendo</span>
          <span style={chip(SITUACAO_INFO.em_revisao.cor, `${SITUACAO_INFO.em_revisao.cor}1f`)}>{geral.emRevisao} com o aprovador</span>
          <span style={chip(SITUACAO_INFO.na_fila.cor, `${SITUACAO_INFO.na_fila.cor}1f`)}>{geral.naFila} na fila</span>
          {geral.atrasadas > 0 && <span style={chip('#dc2626', '#dc26261f')}>{geral.atrasadas} atrasado(s)</span>}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        {[['todas', 'Todas'], ['minhas', 'Minhas'], ...areasComDemanda.map((a) => [a.id, a.nome])].map(([id, label]) => (
          <button key={id} onClick={() => setFiltro(id)} style={{
            minHeight: 40, padding: '6px 14px', borderRadius: 10, fontSize: fs('sm'), cursor: 'pointer', whiteSpace: 'nowrap',
            border: '1px solid var(--c-border)', background: filtro === id ? COR_POPS : 'var(--c-surface)', color: filtro === id ? '#fefefe' : 'var(--c-text)',
          }}>{label}</button>
        ))}
      </div>

      {!porPessoa.length ? <div style={vazio}>Nenhuma demanda aqui.</div> : (
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 360px), 1fr))', alignItems: 'start' }}>
          {porPessoa.map(([uid, lista]) => {
            const res = resumir(lista)
            const atual = lista.filter((d) => d.situacao === 'escrevendo').sort((a, b) => a.ordem - b.ordem)
            const revisao = lista.filter((d) => d.situacao === 'em_revisao')
            const fila = lista.filter((d) => d.situacao === 'na_fila').sort((a, b) => a.ordem - b.ordem)
            const feitas = lista.filter((d) => d.situacao === 'publicada')
            return (
              <section key={uid} style={{ ...cartao, display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: fs('lg'), fontWeight: 500 }}>{nome(uid)}{uid === r.eu.id ? ' (você)' : ''}</span>
                </div>
                <Barra feito={res.publicadas} total={res.total} />

                {atual.map((d) => {
                  const p = textoPrazo(d.prazo)
                  return (
                    <div key={d.id} style={{ border: `2px solid ${p.atrasada ? '#dc2626' : COR_POPS}`, borderRadius: 14, padding: 12, display: 'grid', gap: 8 }}>
                      <div style={{ fontSize: fs('xs'), fontWeight: 500, color: p.atrasada ? 'var(--c-danger-fg)' : 'var(--c-text)' }}>
                        {d.devolucoes ? 'VOLTOU DA REVISÃO · ' : 'ESCREVENDO AGORA · '}{p.texto}
                      </div>
                      <div style={{ fontSize: fs('md'), fontWeight: 500 }}>{d.pop_id && r.codigos[d.pop_id] ? `${r.codigos[d.pop_id]} · ` : ''}{d.titulo}</div>
                      <div style={{ fontSize: fs('sm') }}>Até {quando(d.prazo)} · {areaDe(d.area_id)?.nome}</div>
                      {d.tarefas && <div style={{ fontSize: fs('xs') }}>Cobre: {d.tarefas}</div>}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {d.pop_id && <Link href={`/pops/${d.pop_id}/editar`} style={{ ...botao(COR_POPS), minHeight: 40, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Abrir para escrever</Link>}
                        {d.ticket_id && <Link href={`/tickets/${d.ticket_id}`} style={{ ...botaoClaro(), minHeight: 40, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Ticket</Link>}
                        {r.eu.admin && <button style={{ ...botaoClaro(), minHeight: 40 }} onClick={() => setMexendo(d)}>Mexer</button>}
                      </div>
                    </div>
                  )
                })}

                {revisao.length > 0 && (
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: fs('xs'), fontWeight: 500 }}>COM O APROVADOR</div>
                    {revisao.map((d) => (
                      <Linha key={d.id} d={d} codigo={d.pop_id ? r.codigos[d.pop_id] : ''} admin={false} />
                    ))}
                  </div>
                )}

                {fila.length > 0 && (
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: fs('xs'), fontWeight: 500 }}>NA FILA ({fila.length}) — um por dia, nesta ordem</div>
                    {fila.map((d, i) => (
                      <Linha key={d.id} d={d} codigo={d.pop_id ? r.codigos[d.pop_id] : ''} admin={r.eu.admin} posicao={i + 1}
                        onSubir={i > 0 ? () => acao({ acao: 'mover', id: d.id, direcao: -1 }) : undefined}
                        onDescer={i < fila.length - 1 ? () => acao({ acao: 'mover', id: d.id, direcao: 1 }) : undefined}
                        onMexer={() => setMexendo(d)} ocupado={ocupado} />
                    ))}
                  </div>
                )}

                {feitas.length > 0 && (
                  <details>
                    <summary style={{ cursor: 'pointer', fontSize: fs('sm') }}>Publicados ({feitas.length})</summary>
                    <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                      {feitas.map((d) => <Linha key={d.id} d={d} codigo={d.pop_id ? r.codigos[d.pop_id] : ''} admin={false} />)}
                    </div>
                  </details>
                )}
              </section>
            )
          })}
        </div>
      )}

      {nova && <ModalNova r={r} onFechar={() => setNova(false)} onCriar={async (j) => { if (await acao({ acao: 'criar', ...j })) setNova(false) }} ocupado={ocupado} />}
      {mexendo && <ModalMexer r={r} d={mexendo} onFechar={() => setMexendo(null)}
        onTrocar={async (u) => { if (await acao({ acao: 'escritor', id: mexendo.id, escritor_id: u })) setMexendo(null) }}
        onCancelar={async (m) => { if (await acao({ acao: 'cancelar', id: mexendo.id, motivo: m })) setMexendo(null) }} ocupado={ocupado} />}
    </div>
  )
}

function Linha({ d, codigo, admin, posicao, onSubir, onDescer, onMexer, ocupado }: {
  d: Demanda; codigo: string; admin: boolean; posicao?: number
  onSubir?: () => void; onDescer?: () => void; onMexer?: () => void; ocupado?: boolean
}) {
  const seta: React.CSSProperties = { ...botaoClaro(), minWidth: 40, minHeight: 40, padding: 0 }
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '8px 10px', borderRadius: 10, background: 'var(--c-surface-2)' }}>
      {posicao !== undefined && <span style={{ fontSize: fs('sm'), fontWeight: 500, minWidth: 18 }}>{posicao}</span>}
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        <div style={{ fontSize: fs('sm'), fontWeight: 500, overflowWrap: 'anywhere' }}>
          {codigo ? (d.pop_id ? <Link href={`/pops/${d.pop_id}`} style={{ color: 'inherit' }}>{codigo}</Link> : codigo) : ''}{codigo ? ' · ' : ''}{d.titulo}
        </div>
        <div style={{ fontSize: fs('xs') }}>Prioridade {PRIORIDADE_INFO[d.prioridade].label}{d.modelo_codigo && !d.pop_id ? ` · parte do ${d.modelo_codigo}` : ''}</div>
      </div>
      {d.situacao !== 'na_fila' && <Situacao s={d.situacao} />}
      {admin && (
        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
          <button style={seta} disabled={!onSubir || ocupado} onClick={onSubir} aria-label="Subir na fila">▲</button>
          <button style={seta} disabled={!onDescer || ocupado} onClick={onDescer} aria-label="Descer na fila">▼</button>
          <button style={{ ...botaoClaro(), minHeight: 40 }} onClick={onMexer}>Mexer</button>
        </div>
      )}
    </div>
  )
}

function ModalNova({ r, onFechar, onCriar, ocupado }: { r: Resp; onFechar: () => void; onCriar: (j: Record<string, unknown>) => void; ocupado: boolean }) {
  const areas = r.areas.filter((a) => a.ativo)
  const [area, setArea] = useState(areas[0]?.id || '')
  const donos = r.papeis.filter((p) => p.area_id === area && p.papel === 'dono').map((p) => p.user_id)
  const [escritor, setEscritor] = useState('')
  const [titulo, setTitulo] = useState('')
  const [prioridade, setPrioridade] = useState<Prioridade>('B')
  const [modelo, setModelo] = useState('')
  const [popCodigo, setPopCodigo] = useState('')
  const escolhido = escritor && donos.includes(escritor) ? escritor : donos[0] || ''
  return (
    <Modal titulo="Nova demanda de POP" onFechar={onFechar}>
      <div style={{ display: 'grid', gap: 12 }}>
        <label><span style={rotulo}>Área</span>
          <select value={area} onChange={(e) => { setArea(e.target.value); setEscritor('') }} style={campo}>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select></label>
        <label><span style={rotulo}>Quem escreve (dono da área)</span>
          {donos.length ? (
            <select value={escolhido} onChange={(e) => setEscritor(e.target.value)} style={campo}>
              {donos.map((u) => <option key={u} value={u}>{r.usuarios[u]?.nome || u}</option>)}
            </select>
          ) : <div style={{ fontSize: fs('sm'), color: 'var(--c-warning-fg)' }}>Esta área não tem dono. Cadastre em Painel › Áreas e papéis.</div>}
        </label>
        <label><span style={rotulo}>Título do POP</span><input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} style={campo} /></label>
        <label><span style={rotulo}>Prioridade</span>
          <select value={prioridade} onChange={(e) => setPrioridade(e.target.value as Prioridade)} style={campo}>
            {(Object.keys(PRIORIDADE_INFO) as Prioridade[]).map((p) => <option key={p} value={p}>{PRIORIDADE_INFO[p].label}</option>)}
          </select></label>
        <label><span style={rotulo}>Partir de um modelo (opcional)</span>
          <select value={modelo} onChange={(e) => setModelo(e.target.value)} style={campo}>
            <option value="">Em branco</option>
            {r.modelos.map((m) => <option key={m.codigo} value={m.codigo}>{m.codigo} · {m.titulo}</option>)}
          </select></label>
        <label><span style={rotulo}>Ou um rascunho que já existe (código, opcional)</span>
          <input value={popCodigo} onChange={(e) => setPopCodigo(e.target.value)} placeholder="ex.: OFI-005" style={campo} /></label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button style={{ ...botaoClaro(), minHeight: 40 }} onClick={onFechar}>Voltar</button>
          <button style={{ ...botao(COR_POPS), minHeight: 40 }} disabled={ocupado || !titulo.trim() || !escolhido}
            onClick={() => onCriar({ area_id: area, escritor_id: escolhido, titulo, prioridade, modelo_codigo: modelo || null, pop_codigo: popCodigo || null })}>
            Pôr na fila
          </button>
        </div>
      </div>
    </Modal>
  )
}

function ModalMexer({ r, d, onFechar, onTrocar, onCancelar, ocupado }: {
  r: Resp; d: Demanda; onFechar: () => void; onTrocar: (u: string) => void; onCancelar: (m: string) => void; ocupado: boolean
}) {
  const donos = r.papeis.filter((p) => p.area_id === d.area_id && p.papel === 'dono').map((p) => p.user_id).filter((u) => u !== d.escritor_id)
  const [para, setPara] = useState(donos[0] || '')
  const [motivo, setMotivo] = useState('')
  return (
    <Modal titulo={d.titulo} onFechar={onFechar}>
      <div style={{ display: 'grid', gap: 16 }}>
        <div style={{ fontSize: fs('sm') }}>Hoje com {primeiroNome(r.usuarios[d.escritor_id]?.nome)}.</div>
        <div style={{ display: 'grid', gap: 8 }}>
          <span style={rotulo}>Passar para outro dono da área</span>
          {donos.length ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select value={para} onChange={(e) => setPara(e.target.value)} style={{ ...campo, flex: 1, minWidth: 180 }}>
                {donos.map((u) => <option key={u} value={u}>{r.usuarios[u]?.nome || u}</option>)}
              </select>
              <button style={{ ...botao(COR_POPS), minHeight: 40 }} disabled={ocupado || !para} onClick={() => onTrocar(para)}>Passar</button>
            </div>
          ) : <div style={{ fontSize: fs('sm') }}>A área não tem outro dono.</div>}
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          <span style={rotulo}>Cancelar esta demanda</span>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo" style={campo} />
          <div><button style={{ ...botao('#dc2626'), minHeight: 40 }} disabled={ocupado || motivo.trim().length < 3} onClick={() => onCancelar(motivo)}>Cancelar demanda</button></div>
        </div>
      </div>
    </Modal>
  )
}
