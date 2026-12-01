'use client'
// Mapa geral (aba Processos › ?vista=mapa): todos os processos de todos os setores num desenho só.
// Cartão = processo (casos, em aberto, gargalo, voltas); seta = passagem real de um módulo para outro.
// Clicar no cartão abre o fluxograma dele; clicar na seta explica como a ligação é contada.
// Mesmo visual do fluxograma (caixas claras com o título na cor, setas azuis com o número).
// ⚠️ No SVG, cor vai como valor literal: var(--x) num atributo fill/stroke vira PRETO.
// Dados de /api/processos/mapa; posições e contagens em lib/processos/mapa.ts.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw, Share2 } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import { processoInfo, type ProcessoId } from '@/lib/processos/catalogo'
import { MAPA, NOS_MAPA, NOME_NO_MAPA, SETORES_MAPA, caminhoAresta, deslocamentos, type ArestaMapa, type ResumoNo } from '@/lib/processos/mapa'

type Resp = { nos: ResumoNo[]; arestas: ArestaMapa[]; avisos: string[]; geradoEm: string; error?: string }

const PRESETS = [{ label: '30 dias', dias: 30 }, { label: '90 dias', dias: 90 }, { label: '180 dias', dias: 180 }, { label: 'Tudo', dias: 0 }]
const isoDia = (d: Date) => d.toISOString().slice(0, 10)
const n = (v: number) => v.toLocaleString('pt-BR')
const pct = (v: number) => `${Math.round(v * 100)}%`
const tempo = (h: number | null) => (h == null ? '' : h < 48 ? ` · ${Math.max(1, Math.round(h))} h` : ` · ${Math.round(h / 24)} d`)
const corta = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + '…' : s)
const setorDe = (id: ProcessoId) => SETORES_MAPA.find((s) => s.setor === NOS_MAPA.find((x) => x.id === id)?.setor)!
const AZUL = '#0369A1'
const SINGULAR: Record<string, string> = { SCs: 'SC', propostas: 'proposta', pedidos: 'pedido', garantias: 'garantia', 'requisições': 'requisição', contas: 'conta', 'cobranças': 'cobrança', tickets: 'ticket' }
const unid = (u: string, q: number) => (q === 1 ? SINGULAR[u] || u : u)
const nome = (id: ProcessoId) => NOME_NO_MAPA[id] || processoInfo(id).rotulo

// mesmos estilos do fluxograma (ProcessosAba)
const card: React.CSSProperties = { background: '#ffffff', borderRadius: '16px', border: '1px solid #f0f0f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', overflow: 'hidden' }
const inp: React.CSSProperties = { padding: '6px 12px', minHeight: 40, borderRadius: '10px', background: '#fafafa', border: '1px solid #e5e5e5', color: 'var(--portal-text)', fontSize: '13px', fontFamily: 'Inter', cursor: 'pointer', fontWeight: 600 }
const titulo: React.CSSProperties = { fontSize: '15px', fontWeight: 800, color: 'var(--portal-text)', margin: '0 0 4px' }
const sub: React.CSSProperties = { fontSize: '12px', color: '#a3a3a3', margin: 0 }
const td: React.CSSProperties = { fontSize: '13px', color: 'var(--portal-text)', padding: '9px 14px', borderBottom: '1px solid #f5f5f5', verticalAlign: 'top' }

export default function MapaProcessos({ onAbrir }: { onAbrir: (id: ProcessoId) => void }) {
  const [dias, setDias] = useState(0)
  const [dados, setDados] = useState<Resp | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [foco, setFoco] = useState<ProcessoId | null>(null)
  const [seta, setSeta] = useState<string | null>(null)

  const carregar = useCallback(async (forcar = false) => {
    setCarregando(true); setErro('')
    try {
      const p = new URLSearchParams()
      if (dias) { const ate = new Date(Date.now() - 3 * 3600000); p.set('ate', isoDia(ate)); p.set('de', isoDia(new Date(ate.getTime() - (dias - 1) * 86400000))) }
      if (forcar) p.set('atualizar', '1')
      const r = await fetch(`/api/processos/mapa?${p}`, { headers: await authHeaders() })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setDados(j)
    } catch (e) { setErro((e as Error).message) } finally { setCarregando(false) }
  }, [dias])
  useEffect(() => { carregar() }, [carregar])

  const porId = useMemo(() => new Map((dados?.nos || []).map((x) => [x.id, x])), [dados])
  const maxN = useMemo(() => Math.max(1, ...(dados?.arestas || []).map((a) => a.n)), [dados])
  const chave = (a: ArestaMapa) => `${a.de}>${a.para}`
  const pontas = useMemo(() => deslocamentos(dados?.arestas || []), [dados])
  const setaSel = dados?.arestas.find((a) => chave(a) === seta) || null
  const ligada = (a: ArestaMapa) => (!foco || a.de === foco || a.para === foco) && (!seta || chave(a) === seta)

  return (
    <div>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '16px' }}>
        <Share2 size={18} color={AZUL} />
        <strong style={{ fontSize: '14px' }}>Mapa geral dos processos</strong>
        <span style={{ fontSize: '12px', color: '#a3a3a3' }}>— todos os setores e como um passa trabalho para o outro</span>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {PRESETS.map((p) => (
            <button key={p.label} onClick={() => setDias(p.dias)} style={{ ...inp, background: dias === p.dias ? AZUL : '#fafafa', color: dias === p.dias ? '#fff' : 'var(--portal-text)' }}>{p.label}</button>
          ))}
          <button onClick={() => carregar(true)} disabled={carregando} style={{ ...inp, minWidth: 40, padding: '6px 10px' }} title="Atualizar agora" aria-label="Atualizar agora">
            <RefreshCw size={14} className={carregando ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {erro && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: '10px 16px', marginBottom: 12, fontSize: 13, color: '#b91c1c' }}>{erro}</div>}
      {(dados?.avisos || []).map((a) => <div key={a} style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: '10px 16px', marginBottom: 12, fontSize: 13, color: '#92400e' }}>{a}</div>)}
      {!dados && carregando && <div style={{ padding: 40, textAlign: 'center', color: '#a3a3a3' }}>Montando o mapa (lê todos os processos)…</div>}

      {dados && (
        <>
          <div style={{ ...card, padding: '14px 12px', marginBottom: 16 }}>
            <h3 style={{ ...titulo, padding: '0 6px' }}>Mapa geral</h3>
            <p style={{ ...sub, padding: '0 6px 10px' }}>
              Cada caixa é um processo, na coluna do setor. Seta = casos que passaram de um processo para outro (espessura = quantos).
              Passe o mouse numa caixa para acender só as ligações dela; clique na caixa para abrir o fluxograma e na seta para ver como é contada.
            </p>
            <div style={{ overflowX: 'auto' }}>
              <svg viewBox={`0 0 ${MAPA.W} ${MAPA.H}`} style={{ width: '100%', minWidth: 860, maxWidth: MAPA.W, display: 'block', margin: '0 auto' }} role="img" aria-label="Mapa dos processos de todos os setores">
                <defs>
                  <marker id="mp-seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={AZUL} /></marker>
                </defs>
                {SETORES_MAPA.map((s) => (
                  <g key={s.setor}>
                    <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={20} fill={s.cor} fillOpacity={0.035} />
                    <text x={s.x + s.w / 2} y={s.y + 30} fontSize={13} fontWeight={800} fill={s.cor} letterSpacing={2} textAnchor="middle">{s.setor.toUpperCase()}</text>
                  </g>
                ))}
                {dados.arestas.map((a) => {
                  const na = NOS_MAPA.find((x) => x.id === a.de)!, nb = NOS_MAPA.find((x) => x.id === a.para)!
                  const dp = pontas.get(chave(a)) || { dy0: 0, dy1: 0 }
                  const c = caminhoAresta(na, nb, dp.dy0, dp.dy1)
                  const on = ligada(a)
                  const ativa = seta === chave(a) || (!!foco && on)
                  const largura = 1.4 + 9 * Math.sqrt(a.n / maxN)
                  return (
                    <g key={chave(a)} style={{ cursor: 'pointer' }} onClick={() => setSeta(seta === chave(a) ? null : chave(a))}>
                      <path d={c.d} fill="none" stroke={AZUL} strokeWidth={largura} strokeOpacity={on ? (ativa ? 0.85 : 0.5) : 0.08} markerEnd="url(#mp-seta)" />
                      <path d={c.d} fill="none" stroke="transparent" strokeWidth={18} />
                      {on && (
                        <text x={c.lx} y={c.ly + 4} fontSize={13} fontWeight={800} fill={AZUL} textAnchor="middle"
                          stroke="#ffffff" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">{n(a.n)}</text>
                      )}
                      <title>{`${processoInfo(a.de).rotulo} → ${processoInfo(a.para).rotulo}\n${n(a.n)} ${a.rotulo}\n${a.como}`}</title>
                    </g>
                  )
                })}
                {NOS_MAPA.map((no) => {
                  const info = processoInfo(no.id)
                  const r = porId.get(no.id)
                  const s = setorDe(no.id)
                  const apagado = !!foco && foco !== no.id && !dados.arestas.some((a) => (a.de === foco && a.para === no.id) || (a.para === foco && a.de === no.id))
                  const ativo = foco === no.id
                  return (
                    <g key={no.id} style={{ cursor: 'pointer' }} opacity={apagado ? 0.3 : 1}
                      onMouseEnter={() => setFoco(no.id)} onMouseLeave={() => setFoco(null)} onClick={() => onAbrir(no.id)}>
                      <rect x={no.x} y={no.y} width={MAPA.NO_W} height={MAPA.NO_H} rx={12} fill="#ffffff" stroke={ativo ? s.cor : '#e5e5e5'} strokeWidth={ativo ? 2.5 : 1} />
                      <rect x={no.x} y={no.y} width={MAPA.NO_W} height={MAPA.NO_H} rx={12} fill={s.cor} fillOpacity={0.06} />
                      <text x={no.x + 16} y={no.y + 28} fontSize={15} fontWeight={800} fill={s.cor}>{nome(no.id)}</text>
                      <text x={no.x + 16} y={no.y + 52} fontSize={12.5} fill="#404040">
                        {r ? `${n(r.casos)} ${unid(info.unidade, r.casos)}` : '—'}
                        {r && r.emAberto > 0 && <tspan fill="#b45309" fontWeight={700}>{` · ${n(r.emAberto)} parados agora`}</tspan>}
                      </text>
                      <text x={no.x + 16} y={no.y + 74} fontSize={12} fill={r?.gargalo ? '#b45309' : '#737373'}>
                        {r?.gargalo ? `Gargalo: ${corta(info.visual(r.gargalo.fase).label, 20)}${tempo(r.gargalo.medianaH)}` : 'Nenhum caso parado'}
                      </text>
                      <text x={no.x + 16} y={no.y + 96} fontSize={12} fill="#737373">{r ? `voltaram ${pct(r.pctVolta)} · automático ${pct(r.pctRobo)}` : ''}</text>
                      <title>{`${info.rotulo}\nClique para abrir o fluxograma deste processo.`}</title>
                    </g>
                  )
                })}
              </svg>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 16 }}>
            {setaSel ? (
              <div style={{ ...card, padding: '14px 16px', borderTop: `4px solid ${AZUL}` }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#a3a3a3', textTransform: 'uppercase', letterSpacing: '1px' }}>Ligação</div>
                <h3 style={{ ...titulo, marginTop: 4 }}>{nome(setaSel.de)} → {nome(setaSel.para)}</h3>
                <div style={{ fontSize: 28, fontWeight: 800, color: AZUL, lineHeight: 1.2 }}>{n(setaSel.n)}</div>
                <div style={{ fontSize: 13, color: 'var(--portal-text)' }}>{setaSel.rotulo}</div>
                <p style={{ ...sub, margin: '8px 0 12px' }}>{setaSel.como} Conta todo o histórico.</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button style={inp} onClick={() => onAbrir(setaSel.de)}>Abrir {nome(setaSel.de)}</button>
                  <button style={inp} onClick={() => onAbrir(setaSel.para)}>Abrir {nome(setaSel.para)}</button>
                  <button style={inp} onClick={() => setSeta(null)}>Fechar</button>
                </div>
              </div>
            ) : (
              <div style={{ ...card, padding: '14px 16px', fontSize: '12px', color: '#737373', lineHeight: 1.6 }}>
                <strong style={{ color: 'var(--portal-text)', fontSize: 13 }}>Como ler</strong><br />
                Os números de cada caixa seguem o período escolhido: casos que andaram, quantos estão <strong>parados</strong> agora e a fase onde mais param.<br />
                As setas contam <strong>todo o histórico</strong> das ligações gravadas (a OS do PPV, a requisição da conta a pagar…), por isso podem passar do número da caixa.<br />
                A venda de máquina cruza Propostas, Compras e Pedidos de Máquinas e tem um fluxograma próprio:
                <div style={{ marginTop: 10 }}>
                  <button style={inp} onClick={() => onAbrir('venda-maquina')}>Ver a venda de máquina de ponta a ponta</button>
                </div>
              </div>
            )}

            <div style={{ ...card }}>
              <div style={{ padding: '14px 18px 6px' }}>
                <h3 style={titulo}>Ligações entre setores</h3>
                <p style={sub}>Clique numa linha para destacar a seta.</p>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    {[...dados.arestas].sort((a, b) => b.n - a.n).map((a) => (
                      <tr key={chave(a)} onClick={() => setSeta(seta === chave(a) ? null : chave(a))} style={{ cursor: 'pointer', background: seta === chave(a) ? '#f0f9ff' : undefined }}>
                        <td style={td}>
                          <span style={{ fontWeight: 700, color: setorDe(a.de).cor }}>{nome(a.de)}</span>
                          <span style={{ color: '#a3a3a3' }}> → </span>
                          <span style={{ fontWeight: 700, color: setorDe(a.para).cor }}>{nome(a.para)}</span>
                          <div style={{ fontSize: 12, color: '#737373' }}>{a.rotulo}</div>
                        </td>
                        <td style={{ ...td, textAlign: 'right', fontWeight: 800, color: AZUL, whiteSpace: 'nowrap' }}>{n(a.n)}</td>
                      </tr>
                    ))}
                    {!dados.arestas.length && <tr><td style={{ ...td, color: '#a3a3a3' }}>Nenhuma ligação encontrada.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div style={{ fontSize: 11, color: '#a3a3a3' }}>Atualizado às {new Date(dados.geradoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (guardado por 10 min; ↻ refaz agora).</div>
        </>
      )}
    </div>
  )
}
