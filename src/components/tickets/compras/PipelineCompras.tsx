'use client'
// Pipeline (kanban) das Solicitações de Compras — colunas por etapa do trilho,
// com contador de dias parado para identificar gargalos (ADR-005/006: a visão
// temporal da SC é o pipeline por etapa, não Gantt).
// Mora na aba "Solicitação de Compras" de /propostas (30/11/2026); /tickets/compras leva para lá.

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Clock, RefreshCw, Settings, ShoppingCart, User as UserIcon, AlertTriangle } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { authHeaders } from '@/lib/auth/client'
import { diasParado, type Ticket, type UsuarioMin } from '@/lib/tickets/constantes'
import { SC_ETAPA_INFO, SC_CONFIANCA_INFO, SC_ETAPAS_ATIVAS, type PayloadSC, type ScEtapa } from '@/lib/tickets/compras'
import FormSC from '@/components/tickets/FormSC'
import TicketModal from '@/components/tickets/TicketModal'

const COLUNAS: ScEtapa[] = [...SC_ETAPAS_ATIVAS, 'vendedor'] // ativas + "devolvidas ao vendedor"

function moeda(v: number | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function PipelineCompras({ embutida = false }: { embutida?: boolean }) {
  const router = useRouter()
  const { userProfile } = useAuth()
  const { isAdmin } = usePermissoes(userProfile?.id)

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [usuarios, setUsuarios] = useState<Record<string, UsuarioMin>>({})
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [modalNovo, setModalNovo] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null) // SC aberta na janela (sem sair da tela)
  // ?fab=<id> — vem do pedido fábrica (Propostas → Pedidos Fabrica).
  const [pedidoFabricaId, setPedidoFabricaId] = useState<number | undefined>()
  useEffect(() => {
    const fab = Number(new URLSearchParams(window.location.search).get('fab'))
    if (!Number.isInteger(fab) || fab <= 0) return
    queueMicrotask(() => { setPedidoFabricaId(fab); setModalNovo(true) })
  }, [])
  const fecharNovo = () => {
    setModalNovo(false)
    if (pedidoFabricaId) {
      setPedidoFabricaId(undefined)
      const u = new URLSearchParams(window.location.search)
      u.delete('fab')
      window.history.replaceState(null, '', `${window.location.pathname}${u.toString() ? `?${u}` : ''}`)
    }
  }

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const res = await fetch('/api/tickets?visao=compras', { headers: await authHeaders() })
      const json = await res.json()
      if (!res.ok) { setErro(json.error || 'Falha ao carregar'); setTickets([]); return }
      setTickets(json.tickets || [])
      setUsuarios(json.usuarios || {})
    } catch {
      setErro('Falha de conexão')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { if (userProfile) carregar() }, [carregar, userProfile])

  const porEtapa = useMemo(() => {
    const mapa: Record<string, Ticket[]> = {}
    for (const c of COLUNAS) mapa[c] = []
    for (const t of tickets) {
      const e = t.sc_etapa || ''
      if (mapa[e]) mapa[e].push(t)
    }
    return mapa
  }, [tickets])

  const concluidas = useMemo(() => tickets.filter((t) => t.sc_etapa === 'concluida' || t.sc_etapa === 'cancelada'), [tickets])

  const nome = (id: string) => usuarios[id]?.nome || '—'

  return (
    <div style={{ padding: embutida ? 0 : 'clamp(12px, 2.5vw, 20px)' }}>
      <style>{CSS_SC}</style>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: embutida ? 'flex-end' : 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        {!embutida && (
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 800, color: 'var(--portal-text,#111)', margin: 0 }}>
            <ShoppingCart size={19} color="#dc2626" /> Solicitações de Compras
          </h1>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isAdmin && (
            <button onClick={() => router.push('/tickets/compras/config')} title="Configurar responsáveis das etapas"
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', minHeight: 40, borderRadius: 8, border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', color: 'var(--portal-text-secondary,#555)', fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }}>
              <Settings size={15} /> Configurar
            </button>
          )}
          <button onClick={() => carregar()} title="Atualizar"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 9, minWidth: 40, minHeight: 40, borderRadius: 8, border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', cursor: 'pointer', color: 'var(--portal-text-muted,#888)' }}>
            <RefreshCw size={15} />
          </button>
          <button onClick={() => setModalNovo(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', minHeight: 40, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
            <Plus size={16} /> Nova SC
          </button>
        </div>
      </div>

      {erro && (
        <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(220,38,38,.08)', color: '#dc2626', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
          {erro}
        </div>
      )}

      {carregando ? (
        <div style={{ padding: 60, textAlign: 'center', color: 'var(--portal-text-muted,#888)', fontSize: 14 }}>Carregando pipeline...</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${COLUNAS.length}, minmax(220px, 1fr))`, gap: 12, overflowX: 'auto' }}>
            {COLUNAS.map((etapa) => {
              const info = SC_ETAPA_INFO[etapa]
              const lista = porEtapa[etapa] || []
              return (
                <div key={etapa} className="sc-col" style={{ ['--cor' as string]: info.cor, animationDelay: `${COLUNAS.indexOf(etapa) * 70}ms` }}>
                  <div className="sc-col-cab">
                    <span className="sc-col-nome"><span className="sc-bolinha" /> {info.label}</span>
                    <span className="sc-col-n">{lista.length}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {lista.length === 0 && (
                      <div className="sc-vazio">Nenhuma solicitação aqui</div>
                    )}
                    {lista.map((t) => {
                      const p = (t.payload || {}) as PayloadSC
                      const dias = diasParado(t.ultima_atividade_em)
                      return (
                        <button key={t.id} onClick={() => setAberto(t.id)} className="sc-cartao">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 5 }}>
                            <span className="sc-num">{t.numero}</span>
                            <span title="Dias sem movimento" style={{
                              display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 700,
                              color: dias >= 5 ? '#dc2626' : dias >= 2 ? '#d97706' : 'var(--portal-text-muted,#999)',
                            }}>
                              <Clock size={11} /> {dias === 0 ? 'hoje' : `${dias}d`}
                            </span>
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--portal-text,#111)', marginBottom: 4, lineHeight: 1.3 }}>
                            {p.produto || t.titulo}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: 'var(--portal-text-muted,#888)' }}>
                            {p.destino === 'estoque' && <span>Para estoque</span>}
                            {p.cliente_destino && (
                              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.cliente_destino}</span>
                                {p.confianca && SC_CONFIANCA_INFO[p.confianca] && (
                                  <span title={SC_CONFIANCA_INFO[p.confianca].dica} style={{ flexShrink: 0, padding: '0 7px', borderRadius: 999, fontSize: 10.5, fontWeight: 800, color: SC_CONFIANCA_INFO[p.confianca].cor, background: SC_CONFIANCA_INFO[p.confianca].fundo }}>
                                    {SC_CONFIANCA_INFO[p.confianca].label}
                                  </span>
                                )}
                              </span>
                            )}
                            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span>{moeda(p.valor_total)}</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><UserIcon size={11} /> {nome(t.responsavel_id)}</span>
                            </span>
                            {p.bloqueio && (
                              <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#d97706', fontWeight: 700 }}>
                                <AlertTriangle size={11} /> sinalizada
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          {concluidas.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--portal-text,#111)', marginBottom: 8 }}>
                Encerradas recentemente
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {concluidas.slice(0, 20).map((t) => {
                  const p = (t.payload || {}) as PayloadSC
                  const info = SC_ETAPA_INFO[(t.sc_etapa || 'concluida') as ScEtapa]
                  return (
                    <button key={t.id} onClick={() => setAberto(t.id)} className="sc-encerrada">
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: info.cor }} />
                      <span className="sc-num">{t.numero}</span>
                      <span style={{ color: 'var(--portal-text-muted,#888)' }}>{p.produto || t.titulo}</span>
                      <span style={{ color: info.cor, fontWeight: 700 }}>{info.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}

      {modalNovo && (
        <FormSC pedidoFabricaId={pedidoFabricaId} onFechar={fecharNovo} onCriado={(id) => { fecharNovo(); carregar(); setAberto(id) }} />
      )}

      {aberto && <TicketModal id={aberto} onFechar={() => setAberto(null)} onMudou={carregar} />}
    </div>
  )
}

// Visual (01/12/2026): colunas em cartão com a cor da etapa, cartões que sobem no hover, nº em selo.
const CSS_SC = `
@keyframes scEntrar { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.sc-col { background: var(--portal-surface, #fff); border: 1px solid var(--portal-border, #e5e7eb); border-top: 4px solid var(--cor); border-radius: 12px; padding: 12px; min-width: 220px; animation: scEntrar .4s cubic-bezier(.2,.8,.2,1) both; }
.sc-col-cab { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.sc-col-nome { display: inline-flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 700; color: var(--portal-text, #111); }
.sc-bolinha { width: 9px; height: 9px; border-radius: 50%; background: var(--cor); }
.sc-col-n { min-width: 24px; text-align: center; padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 800; color: var(--cor); background: color-mix(in srgb, var(--cor) 12%, transparent); }
.sc-vazio { padding: 22px 8px; text-align: center; font-size: 12.5px; color: var(--portal-text-secondary, #555); border: 1px dashed var(--portal-border, #e5e7eb); border-radius: 10px; }
.sc-cartao { display: block; width: 100%; text-align: left; padding: 11px; border-radius: 10px; cursor: pointer; border: 1px solid var(--portal-border, #e5e7eb); background: var(--portal-surface, #fff); transition: transform .15s, box-shadow .15s, border-color .15s; }
.sc-cartao:hover { transform: translateY(-2px); box-shadow: 0 10px 20px -14px rgb(0 0 0 / .35); border-color: color-mix(in srgb, var(--cor) 45%, var(--portal-border, #e5e7eb)); }
.sc-num { display: inline-flex; padding: 0 7px; border-radius: 6px; background: #fef2f2; color: #b91c1c; font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; }
.sc-encerrada { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; cursor: pointer; border: 1px solid var(--portal-border, #e5e7eb); background: var(--portal-surface, #fff); font-size: 12.5px; transition: border-color .15s, background .15s; }
.sc-encerrada:hover { border-color: #fca5a5; background: #fef2f2; }
@media (prefers-reduced-motion: reduce) { .sc-col { animation: none; } .sc-cartao:hover { transform: none; } }
`;
