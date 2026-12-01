'use client'
// Mapa geral (aba Processos › ?vista=mapa): todos os processos de todos os setores num desenho só.
// Cartão = processo (casos, em aberto, gargalo, voltas); seta = passagem real de um módulo para outro.
// Clicar no cartão abre o fluxograma dele; clicar na seta explica como a ligação é contada.
// Dados de /api/processos/mapa; posições e contagens em lib/processos/mapa.ts.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw, Share2 } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import { processoInfo, type ProcessoId } from '@/lib/processos/catalogo'
import { MAPA, NOS_MAPA, SETORES_MAPA, caminhoAresta, type ArestaMapa, type ResumoNo } from '@/lib/processos/mapa'

type Resp = { nos: ResumoNo[]; arestas: ArestaMapa[]; avisos: string[]; geradoEm: string; error?: string }

const PRESETS = [{ label: '30 dias', dias: 30 }, { label: '90 dias', dias: 90 }, { label: '180 dias', dias: 180 }, { label: 'Tudo', dias: 0 }]
const isoDia = (d: Date) => d.toISOString().slice(0, 10)
const n = (v: number) => v.toLocaleString('pt-BR')
const pct = (v: number) => `${Math.round(v * 100)}%`
const tempo = (h: number | null) => (h == null ? '' : h < 48 ? ` · ${Math.max(1, Math.round(h))} h` : ` · ${Math.round(h / 24)} d`)
const corSetor = (id: ProcessoId) => SETORES_MAPA.find((s) => s.setor === NOS_MAPA.find((x) => x.id === id)?.setor)?.cor || '#475569'
const corta = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + '…' : s)

const cartao: React.CSSProperties = { background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 16, overflow: 'hidden' }
const botao: React.CSSProperties = { padding: 'var(--sp-2) var(--sp-3)', minHeight: 40, borderRadius: 10, border: '1px solid var(--c-border-strong)', background: 'var(--c-surface)', color: 'var(--c-text)', fontSize: 'var(--fs-sm)', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }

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
  const setaSel = dados?.arestas.find((a) => chave(a) === seta) || null
  const ligada = (a: ArestaMapa) => (!foco || a.de === foco || a.para === foco) && (!seta || chave(a) === seta)

  return (
    <div>
      <div style={{ display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap', marginBottom: 'var(--sp-4)' }}>
        <Share2 size={18} color="var(--c-info)" aria-hidden />
        <strong style={{ fontSize: 'var(--fs-md)', color: 'var(--c-text)' }}>Mapa geral dos processos</strong>
        <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)' }}>todos os setores e como um passa trabalho para o outro</span>
        <div style={{ flex: 1 }} />
        {PRESETS.map((p) => (
          <button key={p.label} onClick={() => setDias(p.dias)} style={{ ...botao, background: dias === p.dias ? 'var(--c-primary)' : 'var(--c-surface)', color: dias === p.dias ? 'var(--c-primary-contrast)' : 'var(--c-text)', borderColor: dias === p.dias ? 'var(--c-primary)' : 'var(--c-border-strong)' }}>{p.label}</button>
        ))}
        <button onClick={() => carregar(true)} disabled={carregando} style={{ ...botao, minWidth: 40 }} title="Atualizar agora" aria-label="Atualizar agora">
          <RefreshCw size={14} className={carregando ? 'animate-spin' : ''} />
        </button>
      </div>

      {erro && <div role="alert" style={{ ...cartao, padding: 'var(--sp-3) var(--sp-4)', marginBottom: 'var(--sp-3)', color: 'var(--c-danger)', fontSize: 'var(--fs-sm)' }}>{erro}</div>}
      {(dados?.avisos || []).map((a) => <div key={a} style={{ ...cartao, padding: 'var(--sp-3) var(--sp-4)', marginBottom: 'var(--sp-3)', color: 'var(--c-warning)', fontSize: 'var(--fs-sm)' }}>{a}</div>)}
      {!dados && carregando && <div style={{ padding: 'var(--sp-8)', textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 'var(--fs-sm)' }}>Montando o mapa (lê os 10 processos)…</div>}

      {dados && (
        <div style={{ display: 'flex', gap: 'var(--sp-4)', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ ...cartao, flex: '1 1 640px', minWidth: 0, padding: 'var(--sp-3)' }}>
            <div style={{ overflowX: 'auto' }}>
              <svg viewBox={`0 0 ${MAPA.W} ${MAPA.H}`} style={{ width: '100%', minWidth: 820, display: 'block' }} role="img" aria-label="Mapa dos processos de todos os setores">
                <defs>
                  <marker id="mp-seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#64748b" /></marker>
                </defs>
                {SETORES_MAPA.map((s) => (
                  <g key={s.setor}>
                    <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={18} fill={s.cor} fillOpacity={0.05} stroke={s.cor} strokeOpacity={0.25} />
                    <text x={s.x + 16} y={s.y + 24} fontSize={14} fontWeight={800} fill={s.cor} letterSpacing={1}>{s.setor.toUpperCase()}</text>
                  </g>
                ))}
                {dados.arestas.map((a) => {
                  const na = NOS_MAPA.find((x) => x.id === a.de)!, nb = NOS_MAPA.find((x) => x.id === a.para)!
                  const c = caminhoAresta(na, nb)
                  const on = ligada(a)
                  const largura = 1.5 + 8 * Math.sqrt(a.n / maxN)
                  return (
                    <g key={chave(a)} style={{ cursor: 'pointer' }} onClick={() => setSeta(seta === chave(a) ? null : chave(a))}>
                      <path d={c.d} fill="none" stroke="#64748b" strokeWidth={largura} strokeOpacity={on ? 0.75 : 0.1} markerEnd="url(#mp-seta)" />
                      <path d={c.d} fill="none" stroke="transparent" strokeWidth={18} />
                      {on && (
                        <g>
                          <rect x={c.lx - 22} y={c.ly - 13} width={44} height={20} rx={10} fill="var(--c-surface)" stroke="#64748b" strokeOpacity={0.5} />
                          <text x={c.lx} y={c.ly + 2} fontSize={12} fontWeight={800} fill="var(--c-text)" textAnchor="middle">{n(a.n)}</text>
                        </g>
                      )}
                      <title>{`${processoInfo(a.de).rotulo} → ${processoInfo(a.para).rotulo}\n${n(a.n)} ${a.rotulo}\n${a.como}`}</title>
                    </g>
                  )
                })}
                {NOS_MAPA.map((no) => {
                  const info = processoInfo(no.id)
                  const r = porId.get(no.id)
                  const cor = corSetor(no.id)
                  const apagado = foco && foco !== no.id && !dados.arestas.some((a) => (a.de === foco && a.para === no.id) || (a.para === foco && a.de === no.id))
                  const gargalo = r?.gargalo ? `Gargalo: ${corta(info.visual(r.gargalo.fase).label, 22)} (${n(r.gargalo.parados)}${tempo(r.gargalo.medianaH)})` : 'Sem casos parados'
                  return (
                    <g key={no.id} style={{ cursor: 'pointer' }} opacity={apagado ? 0.35 : 1}
                      onMouseEnter={() => setFoco(no.id)} onMouseLeave={() => setFoco(null)} onClick={() => onAbrir(no.id)}>
                      <rect x={no.x} y={no.y} width={MAPA.NO_W} height={MAPA.NO_H} rx={14} fill="var(--c-surface)" stroke={foco === no.id ? cor : 'var(--c-border)'} strokeWidth={foco === no.id ? 2.5 : 1} />
                      <rect x={no.x} y={no.y} width={6} height={MAPA.NO_H} rx={3} fill={cor} />
                      <text x={no.x + 18} y={no.y + 26} fontSize={15} fontWeight={800} fill="var(--c-text)">{corta(info.rotulo, 30)}</text>
                      <text x={no.x + 18} y={no.y + 52} fontSize={13} fill="var(--c-text)">{r ? `${n(r.casos)} ${info.unidade} · ${n(r.emAberto)} em aberto` : '—'}</text>
                      <text x={no.x + 18} y={no.y + 76} fontSize={12} fontWeight={700} fill={r?.gargalo ? '#b45309' : 'var(--c-text-muted)'}>{gargalo}</text>
                      <text x={no.x + 18} y={no.y + 100} fontSize={12} fill="var(--c-text-muted)">{r ? `voltaram ${pct(r.pctVolta)} · automático ${pct(r.pctRobo)}` : ''}</text>
                      <title>{`${info.rotulo}\nClique para abrir o fluxograma deste processo.`}</title>
                    </g>
                  )
                })}
              </svg>
            </div>
          </div>

          <div style={{ flex: '1 1 280px', maxWidth: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            {setaSel ? (
              <div style={{ ...cartao, padding: 'var(--sp-4)' }}>
                <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Ligação</div>
                <div style={{ fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--c-text)', margin: 'var(--sp-1) 0' }}>{processoInfo(setaSel.de).rotulo} → {processoInfo(setaSel.para).rotulo}</div>
                <div style={{ fontSize: 'var(--fs-kpi)', fontWeight: 800, color: 'var(--c-text)', lineHeight: 1.2 }}>{n(setaSel.n)}</div>
                <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--c-text)' }}>{setaSel.rotulo}</div>
                <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)', margin: 'var(--sp-2) 0' }}>{setaSel.como}</p>
                <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                  <button style={botao} onClick={() => onAbrir(setaSel.de)}>Abrir {processoInfo(setaSel.de).rotulo}</button>
                  <button style={botao} onClick={() => onAbrir(setaSel.para)}>Abrir {processoInfo(setaSel.para).rotulo}</button>
                  <button style={botao} onClick={() => setSeta(null)}>Fechar</button>
                </div>
              </div>
            ) : (
              <div style={{ ...cartao, padding: 'var(--sp-4)', fontSize: 'var(--fs-sm)', color: 'var(--c-text)', lineHeight: 1.5 }}>
                <strong>Como ler</strong><br />
                Cada cartão é um processo, na faixa do setor dele. Os números do cartão seguem o período escolhido: casos, quantos estão parados agora e a fase onde mais param (o gargalo).<br />
                As setas mostram quantos casos passaram de um processo para outro, contados pelas ligações gravadas (a OS do PPV, a requisição da conta a pagar…). Elas contam <strong>todo o histórico</strong>.<br />
                Passe o mouse num cartão para acender só as ligações dele. Clique na seta para saber como é contada, e no cartão para abrir o fluxograma.
                <div style={{ marginTop: 'var(--sp-3)' }}>
                  <button style={botao} onClick={() => onAbrir('venda-maquina')}>Ver a venda de máquina de ponta a ponta</button>
                </div>
              </div>
            )}

            <div style={{ ...cartao }}>
              <div style={{ padding: 'var(--sp-3) var(--sp-4)', fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--c-text)' }}>Ligações entre setores</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-sm)' }}>
                  <tbody>
                    {[...dados.arestas].sort((a, b) => b.n - a.n).map((a) => (
                      <tr key={chave(a)} onClick={() => setSeta(chave(a))} style={{ cursor: 'pointer', background: seta === chave(a) ? 'var(--c-surface-2)' : undefined }}>
                        <td style={{ padding: 'var(--sp-2) var(--sp-4)', borderTop: '1px solid var(--c-border)', color: 'var(--c-text)' }}>
                          {processoInfo(a.de).rotulo} → {processoInfo(a.para).rotulo}
                          <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)' }}>{a.rotulo}</div>
                        </td>
                        <td style={{ padding: 'var(--sp-2) var(--sp-4)', borderTop: '1px solid var(--c-border)', textAlign: 'right', fontWeight: 800, color: 'var(--c-text)', whiteSpace: 'nowrap' }}>{n(a.n)}</td>
                      </tr>
                    ))}
                    {!dados.arestas.length && <tr><td style={{ padding: 'var(--sp-4)', color: 'var(--c-text-muted)' }}>Nenhuma ligação encontrada.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)' }}>Atualizado às {new Date(dados.geradoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (guardado por 10 min; ↻ refaz agora).</div>
          </div>
        </div>
      )}
    </div>
  )
}
