'use client'
// POPs — Minha fila (01/12/2026, José): tudo o que é MEU num lugar só — checklists para fazer, versões para
// aprovar e POPs para ler e dar ciência. Antes eram três lugares (Minhas execuções, Para aprovar e um aviso
// na lista). Na Central de Trabalho as execuções e as revisões continuam aparecendo como tickets normais.
// Sem ícones e sem faixa colorida do lado (estilo New Portal do módulo).
export const dynamic = 'force-dynamic'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/hooks/useAuth'
import { COR_POPS, br, botao, cartao, chamar, chip, pagina, primeiroNome, vazio, type UsuarioMapa } from '@/components/pops/comum'

interface Ex {
  id: string; numero: number; titulo: string; status: string; prazo: string | null; created_at: string
  ref_externa: string | null; data_referencia: string | null; respondidos: number; total: number
}
interface Rev {
  ticket_id: string; numero_ticket: number; changelog: string; solicitante_id: string; responsavel_id: string; criado_em: string
  pop_id: string; versao_id: string; versao_numero: number; pop: { codigo: string; titulo: string } | null
}
interface Ler { versao_id: string; numero: number; pop: { id: string; codigo: string; titulo: string } | null }

const ROTULO: Record<string, [string, string]> = {
  aberto: ['A começar', '#2563eb'], em_andamento: ['Em andamento', '#d97706'], aguardando_terceiro: ['Aguardando', '#7c3aed'],
  aguardando_interno: ['Aguardando', '#0891b2'], resolvido: ['Concluída (conferir)', '#059669'], fechado: ['Fechada', '#334155'], cancelado: ['Cancelada', '#dc2626'],
}
const titulo2: React.CSSProperties = { fontSize: 17, fontWeight: 500, margin: '0 0 10px', display: 'flex', alignItems: 'baseline', gap: 8 }
const conta = (n: number) => <span style={chip(n ? COR_POPS : '#334155', n ? `${COR_POPS}14` : '#33415514')}>{n}</span>

export default function MinhaFila() {
  const { userProfile } = useAuth()
  const [encerradas, setEncerradas] = useState(false)
  const [lista, setLista] = useState<Ex[] | null>(null)
  const [revs, setRevs] = useState<{ revisoes: Rev[]; usuarios: UsuarioMapa; admin: boolean } | null>(null)
  const [todas, setTodas] = useState(false)
  const [ler, setLer] = useState<Ler[]>([])
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    try {
      const [e, r, c] = await Promise.all([
        chamar<{ execucoes: Ex[] }>(`/api/pops/execucoes${encerradas ? '?encerradas=1' : ''}`),
        chamar<{ revisoes: Rev[]; usuarios: UsuarioMapa; admin: boolean }>(`/api/pops/revisoes${todas ? '?todas=1' : ''}`),
        chamar<{ pendentes: Ler[] }>('/api/pops/ciencia').catch(() => ({ pendentes: [] as Ler[] })),
      ])
      setLista(e.execucoes); setRevs(r); setLer(c.pendentes)
    } catch (e) { setErro((e as Error).message) }
  }, [encerradas, todas])
  // carregar ao montar/trocar o filtro (padrão do portal, ver CentralNav)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (userProfile) carregar() }, [carregar, userProfile])

  const hoje = new Date().toISOString().slice(0, 10)
  const nome = (u: string) => primeiroNome(revs?.usuarios[u]?.nome)
  return (
    <div style={{ ...pagina, display: 'grid', gap: 28 }}>
      {erro && <div style={{ ...cartao, color: '#dc2626' }}>{erro}</div>}

      {/* Para fazer */}
      <section>
        <h2 style={titulo2}>Para fazer {lista && !encerradas && conta(lista.length)}
          <span style={{ flex: 1 }} />
          {[false, true].map((e) => (
            <button key={String(e)} onClick={() => setEncerradas(e)} style={{
              padding: '6px 12px', borderRadius: 10, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: '1px solid var(--portal-border,#e5e7eb)',
              background: encerradas === e ? COR_POPS : 'var(--portal-surface,#fff)', color: encerradas === e ? '#fefefe' : 'var(--portal-text,#111)',
            }}>{e ? 'Já feitos' : 'Em aberto'}</button>
          ))}
        </h2>
        {!lista ? <div style={vazio}>Carregando…</div> : !lista.length ? (
          <div style={vazio}>{encerradas ? 'Nenhum checklist feito ainda.' : 'Nada para fazer agora.'}</div>
        ) : (
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
            {lista.map((x) => {
              const [rot, cor] = ROTULO[x.status] || [x.status, '#334155']
              const atrasada = !encerradas && x.prazo && x.prazo < hoje
              const pct = x.total ? Math.round((x.respondidos / x.total) * 100) : 0
              return (
                <Link key={x.id} href={`/pops/executar/${x.id}`} style={{ ...cartao, textDecoration: 'none', color: 'inherit', display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ flex: 1, minWidth: 0, fontWeight: 500, fontSize: 15 }}>{x.titulo}</span>
                    <span style={chip(cor, `${cor}1f`)}>{rot}</span>
                    {atrasada && <span style={chip('#b91c1c', 'rgba(220,38,38,.12)')}>atrasado</span>}
                  </div>
                  <div style={{ fontSize: 13 }}>
                    #{x.numero} · {x.prazo ? `para ${br(x.prazo)}` : `aberto em ${br(x.created_at.slice(0, 10))}`}{x.ref_externa ? ` · ${x.ref_externa}` : ''}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'var(--portal-border,#e5e7eb)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: COR_POPS }} />
                    </div>
                    <span style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>{x.respondidos}/{x.total}</span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Para aprovar */}
      <section>
        <h2 style={titulo2}>Para aprovar {revs && conta(revs.revisoes.length)}
          <span style={{ flex: 1 }} />
          {revs?.admin && (
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, fontWeight: 400 }}>
              <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> Todas as áreas (admin)
            </label>
          )}
        </h2>
        {!revs ? <div style={vazio}>Carregando…</div> : !revs.revisoes.length ? (
          <div style={vazio}>Nada esperando a sua aprovação.</div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {revs.revisoes.map((r) => (
              <div key={r.ticket_id} style={{ ...cartao, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: 15 }}>
                    <span style={{ color: COR_POPS }}>{r.pop?.codigo}</span> v{r.versao_numero} · {r.pop?.titulo}
                  </div>
                  <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap', marginTop: 2 }}>{r.changelog}</div>
                  <div style={{ fontSize: 12.5, marginTop: 4 }}>
                    enviada por {nome(r.solicitante_id)} em {br(r.criado_em.slice(0, 10))}{todas && <> · com {nome(r.responsavel_id)}</>}
                  </div>
                </div>
                <Link href={`/pops/${r.pop_id}?versao=${r.versao_id}`} style={{ ...botao(COR_POPS), textDecoration: 'none' }}>Revisar</Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Para ler */}
      <section>
        <h2 style={titulo2}>Para ler e dar ciência {conta(ler.length)}</h2>
        {!ler.length ? <div style={vazio}>Nenhum POP esperando a sua leitura.</div> : (
          <div style={{ display: 'grid', gap: 10 }}>
            {ler.map((x) => x.pop && (
              <div key={x.versao_id} style={{ ...cartao, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 320px', fontSize: 15, fontWeight: 500 }}>
                  <span style={{ color: COR_POPS }}>{x.pop.codigo}</span> v{x.numero} · {x.pop.titulo}
                </span>
                <Link href={`/pops/${x.pop.id}`} style={{ ...botao(COR_POPS), textDecoration: 'none' }}>Ler</Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
