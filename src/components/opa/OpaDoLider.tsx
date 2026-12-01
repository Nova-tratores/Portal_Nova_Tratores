'use client'
// Opa de departamento (sql/opa-lider-tarefa.sql) — o mesmo painel aparece no /opa e
// na tarefa do líder (/tarefas). Mostra o que aconteceu, o objetivo ("o que precisa
// ser feito"), a linha do tempo e, para o líder/admin: registrar ação, ligar
// requisição, indicar quem resolve e RESOLVER (texto + foto da solução obrigatórios).
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Clock, Film, Image as ImageIcon, MessageSquare, Paperclip, Share2, Target, User, UserPlus, Users, X } from 'lucide-react'
import { rotuloSetor } from '@/lib/avisos/destino'
import { supabase } from '@/lib/supabase'
import { fetchAuth } from '@/lib/auth/client'

interface Anexo { id: string; url: string; tipo: string | null; nome_arquivo: string; momento?: string | null }
interface Andamento { id: string; autor_nome: string | null; tipo: string; texto: string | null; created_at: string }
interface OpaL {
  id: string; titulo: string; descricao: string | null; status: string; created_at: string
  criado_por_nome: string | null; setor: string | null; lider_id: string | null; lider_nome: string | null
  o_que_fazer: string | null; executor_id: string | null; executor_nome: string | null
  solucao: string | null; resolvido_at: string | null; ultimo_andamento_at: string | null
  compartilhado_com?: string[] | null; compartilhado_setores?: string[] | null   // sql/opa-compartilhar.sql
}

const VERDE = '#059669'
const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const horasDesde = (iso: string) => (Date.now() - new Date(iso).getTime()) / 3600000

export default function OpaDoLider({ opaId, usuarioId, isAdmin, mostrarProblema, onMudou }: {
  opaId: string
  usuarioId?: string
  isAdmin: boolean
  /** true na tarefa: mostra o título, o que aconteceu e as fotos do problema */
  mostrarProblema?: boolean
  onMudou?: () => void
}) {
  const [opa, setOpa] = useState<OpaL | null>(null)
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [andamentos, setAndamentos] = useState<Andamento[]>([])
  const [usuarios, setUsuarios] = useState<{ id: string; nome: string }[]>([])
  const [acao, setAcao] = useState<'' | 'acao' | 'requisicao' | 'indicacao' | 'resolver'>('')
  const [compartilhando, setCompartilhando] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const [{ data: o }, { data: a }, { data: and }] = await Promise.all([
      supabase.from('portal_opas').select('*').eq('id', opaId).maybeSingle(),
      supabase.from('portal_opas_anexos').select('*').eq('opa_id', opaId),
      supabase.from('portal_opas_andamentos').select('id, autor_nome, tipo, texto, created_at').eq('opa_id', opaId).order('created_at'),
    ])
    setOpa((o as OpaL) || null)
    setAnexos((a || []) as Anexo[])
    setAndamentos((and || []) as Andamento[])
  }, [opaId])
  useEffect(() => { Promise.resolve().then(carregar) }, [carregar])
  useEffect(() => {
    supabase.from('financeiro_usu').select('id, nome').eq('ativo', true).order('nome')
      .then(({ data }) => setUsuarios(((data || []) as { id: string; nome: string | null }[]).filter((u) => u.nome).map((u) => ({ id: u.id, nome: u.nome! }))))
  }, [])

  if (!opa) return <div style={{ padding: 16, color: 'var(--portal-text-muted, #999)', fontSize: 13 }}>Carregando o Opa…</div>

  const aberto = opa.status === 'aberto'
  const podeAgir = isAdmin || (!!usuarioId && opa.lider_id === usuarioId)
  const doProblema = anexos.filter((a) => (a.momento || 'problema') === 'problema')
  const daSolucao = anexos.filter((a) => a.momento === 'solucao')
  const semAndamento = aberto && !opa.ultimo_andamento_at && horasDesde(opa.created_at) >= 24
  const depois = () => { setAcao(''); setErro(''); carregar(); onMudou?.() }

  const caixa: React.CSSProperties = { padding: 12, borderRadius: 10, background: 'var(--portal-bg-secondary, #f7f7f7)', marginTop: 12 }
  const titulo: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--portal-text-muted, #888)', marginBottom: 6 }
  const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--portal-border, #e5e5e5)', background: 'var(--portal-bg-card, #fff)', color: 'var(--portal-text-secondary, #444)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }

  return (
    <div>
      {mostrarProblema && (
        <>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--portal-text, #1a1a1a)' }}>{opa.titulo}</div>
          <div style={{ fontSize: 12, color: 'var(--portal-text-muted, #888)', marginTop: 2 }}>
            Aberto por {opa.criado_por_nome || '—'} em {fmt(opa.created_at)}
          </div>
          {opa.descricao && (
            <div style={caixa}>
              <div style={titulo}><MessageSquare size={12} /> O que aconteceu</div>
              <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{opa.descricao}</div>
            </div>
          )}
          {doProblema.length > 0 && <Galeria anexos={doProblema} />}
        </>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12, fontSize: 12.5 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}><User size={13} /> Líder: {opa.lider_nome || 'sem líder no Organograma'}</span>
        {opa.executor_nome && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#1E40AF' }}><UserPlus size={13} /> Indicado: {opa.executor_nome}</span>}
        {(opa.compartilhado_com?.length || 0) > 0 && (
          <span title={(opa.compartilhado_setores || []).map(rotuloSetor).join(', ')} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#6D28D9' }}>
            <Users size={13} /> Compartilhado com {opa.compartilhado_com!.length}
          </span>
        )}
        {semAndamento && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800, color: '#B91C1C', background: '#FEF2F2', padding: '2px 8px', borderRadius: 6 }}><AlertTriangle size={13} /> Sem andamento há mais de 24h</span>}
      </div>

      {opa.o_que_fazer && (
        <div style={{ ...caixa, background: '#FEF2F2' }}>
          <div style={{ ...titulo, color: '#991B1B' }}><Target size={12} /> Objetivo: o que precisa ser feito</div>
          <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', color: '#7F1D1D' }}>{opa.o_que_fazer}</div>
        </div>
      )}

      {!aberto && (
        <div style={{ ...caixa, background: '#ECFDF5' }}>
          <div style={{ ...titulo, color: VERDE }}><CheckCircle2 size={12} /> Solução{opa.resolvido_at ? ` · ${fmt(opa.resolvido_at)}` : ''}</div>
          {opa.executor_nome && <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Resolvido por {opa.executor_nome}</div>}
          {opa.solucao && <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{opa.solucao}</div>}
          {daSolucao.length > 0 && <Galeria anexos={daSolucao} />}
        </div>
      )}

      {andamentos.length > 0 && (
        <div style={caixa}>
          <div style={titulo}><Clock size={12} /> Andamento</div>
          {andamentos.map((a) => (
            <div key={a.id} style={{ display: 'flex', gap: 8, fontSize: 13, padding: '5px 0', borderTop: '1px solid var(--portal-border, #eee)' }}>
              <span style={{ color: 'var(--portal-text-muted, #888)', whiteSpace: 'nowrap', fontSize: 12 }}>{fmt(a.created_at)}</span>
              <span><b>{a.autor_nome || '—'}</b>: {a.texto}</span>
            </div>
          ))}
        </div>
      )}

      {aberto && podeAgir && (
        <div style={{ marginTop: 14 }}>
          {erro && <div role="alert" style={{ padding: 8, borderRadius: 8, background: '#FEF2F2', color: '#991B1B', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{erro}</div>}
          {!acao ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" style={btn} onClick={() => setAcao('acao')}><MessageSquare size={14} /> Registrar ação</button>
              <button type="button" style={btn} onClick={() => setAcao('requisicao')}><ClipboardList size={14} /> Ligar requisição</button>
              <button type="button" style={btn} onClick={() => setAcao('indicacao')}><UserPlus size={14} /> Indicar quem resolve</button>
              <button type="button" style={btn} onClick={() => setCompartilhando(true)}><Share2 size={14} /> Compartilhar</button>
              <button type="button" style={{ ...btn, background: '#10B981', color: '#fff', border: 'none' }} onClick={() => setAcao('resolver')}><Check size={14} /> Resolver</button>
            </div>
          ) : acao === 'resolver' ? (
            <FormResolver opa={opa} usuarios={usuarios} onCancelar={() => { setAcao(''); setErro('') }} onErro={setErro} onFeito={depois} />
          ) : (
            <FormAndamento tipo={acao} opaId={opa.id} usuarios={usuarios} onCancelar={() => { setAcao(''); setErro('') }} onErro={setErro} onFeito={depois} />
          )}
        </div>
      )}
      {compartilhando && <JanelaCompartilhar opaId={opa.id} onFechar={() => setCompartilhando(false)} onFeito={() => { setCompartilhando(false); depois() }} />}
      {aberto && !podeAgir && (
        <p style={{ fontSize: 12.5, color: 'var(--portal-text-muted, #888)', marginTop: 12 }}>Quem dá andamento e resolve é o líder do setor ({opa.lider_nome || '—'}).</p>
      )}
    </div>
  )
}

/** O líder escolhe os setores e, dentro de cada um, quem vê o Opa (portal, app dos mecânicos, NT Vendas). */
function JanelaCompartilhar({ opaId, onFechar, onFeito }: { opaId: string; onFechar: () => void; onFeito: () => void }) {
  const [setores, setSetores] = useState<{ setor: string; rotulo: string; pessoas: { id: string; nome: string }[] }[] | null>(null)
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [abertos, setAbertos] = useState<Set<string>>(new Set())
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    fetchAuth(`/api/opa/compartilhar?opa_id=${encodeURIComponent(opaId)}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!r.ok) { setErro(j.error || 'Não deu para carregar os setores.'); return }
        setSetores(j.setores || [])
        setMarcados(new Set(j.marcados || []))
      })
      .catch(() => setErro('Sem conexão.'))
  }, [opaId])

  const alternarPessoa = (id: string) => setMarcados((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const alternarSetor = (ids: string[], todos: boolean) => setMarcados((m) => { const n = new Set(m); ids.forEach((id) => (todos ? n.delete(id) : n.add(id))); return n })
  const alternarAberto = (s: string) => setAbertos((a) => { const n = new Set(a); if (n.has(s)) n.delete(s); else n.add(s); return n })

  const salvar = async () => {
    if (!setores) return
    setSalvando(true)
    const comAlguem = setores.filter((g) => g.pessoas.some((p) => marcados.has(p.id))).map((g) => g.setor)
    const e = await postar('/api/opa/compartilhar', { opa_id: opaId, user_ids: [...marcados], setores: comAlguem })
    setSalvando(false)
    if (e) setErro(e); else onFeito()
  }

  return (
    <div onClick={onFechar} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 10050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Compartilhar Opa" style={{ background: 'var(--portal-bg-card, #fff)', borderRadius: 16, width: '100%', maxWidth: 480, maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid var(--portal-border, #eee)' }}>
          <Share2 size={18} color="#6D28D9" />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15.5, fontWeight: 700 }}>Compartilhar o Opa</div>
            <div style={{ fontSize: 12, color: 'var(--portal-text-muted, #888)' }}>Quem você marcar vê no portal, no app dos mecânicos ou no NT Vendas.</div>
          </div>
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ border: 'none', background: 'var(--portal-bg-secondary, #f3f3f3)', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', display: 'grid', placeItems: 'center' }}><X size={16} /></button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 18px' }}>
          {erro && <div role="alert" style={{ padding: 8, borderRadius: 8, background: '#FEF2F2', color: '#991B1B', fontSize: 13, marginBottom: 8 }}>{erro}</div>}
          {!setores && !erro && <p style={{ fontSize: 13, color: 'var(--portal-text-muted, #888)' }}>Carregando setores…</p>}
          {setores?.map((g) => {
            const ids = g.pessoas.map((p) => p.id)
            const qtd = ids.filter((id) => marcados.has(id)).length
            const todos = qtd === ids.length
            const aberto = abertos.has(g.setor)
            return (
              <div key={g.setor} style={{ borderBottom: '1px solid var(--portal-border, #eee)', padding: '8px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={todos} ref={(el) => { if (el) el.indeterminate = qtd > 0 && !todos }} onChange={() => alternarSetor(ids, todos)} style={{ width: 18, height: 18, accentColor: '#6D28D9' }} aria-label={`Setor ${g.rotulo}`} />
                  <button type="button" onClick={() => alternarAberto(g.setor)} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, color: 'var(--portal-text, #111)', textAlign: 'left', padding: 0 }}>
                    {g.rotulo}
                    <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--portal-text-muted, #888)' }}>{qtd ? `${qtd} de ${ids.length}` : `${ids.length} pessoa(s)`}</span>
                    <span style={{ marginLeft: 'auto', display: 'flex' }}>{aberto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</span>
                  </button>
                </div>
                {aberto && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '6px 0 2px 26px' }}>
                    {g.pessoas.map((p) => (
                      <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                        <input type="checkbox" checked={marcados.has(p.id)} onChange={() => alternarPessoa(p.id)} style={{ width: 16, height: 16, accentColor: '#6D28D9' }} />
                        {p.nome}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderTop: '1px solid var(--portal-border, #eee)' }}>
          <span style={{ flex: 1, fontSize: 12.5, color: 'var(--portal-text-muted, #888)' }}>{marcados.size ? `${marcados.size} pessoa(s) vão ver` : 'Ninguém marcado: o Opa fica privado'}</span>
          <button type="button" onClick={onFechar} style={cancelBtn}>Cancelar</button>
          <button type="button" disabled={salvando || !setores} onClick={salvar} style={okBtn('#6D28D9', salvando || !setores)}><Share2 size={14} /> {salvando ? 'Salvando…' : 'Compartilhar'}</button>
        </div>
      </div>
    </div>
  )
}

function Galeria({ anexos }: { anexos: Anexo[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8, marginTop: 8 }}>
      {anexos.map((a) => {
        const video = a.tipo?.startsWith('video')
        return (
          <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', position: 'relative', background: '#000' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {video ? <video src={a.url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={a.url} alt={a.nome_arquivo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
            <span style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.6)', borderRadius: 5, padding: 3, display: 'flex' }}>
              {video ? <Film size={11} color="#fff" /> : <ImageIcon size={11} color="#fff" />}
            </span>
          </a>
        )
      })}
    </div>
  )
}

const inp: React.CSSProperties = { width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--portal-border, #e5e5e5)', fontSize: 14, boxSizing: 'border-box', fontFamily: 'inherit', background: 'var(--portal-bg-card, #fff)', color: 'var(--portal-text, #1a1a1a)' }
const rot: React.CSSProperties = { display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--portal-text-secondary, #555)', margin: '8px 0 4px' }
const okBtn = (cor: string, off: boolean): React.CSSProperties => ({ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 8, border: 'none', background: cor, color: '#fff', fontSize: 13, fontWeight: 800, cursor: off ? 'default' : 'pointer', opacity: off ? 0.5 : 1, fontFamily: 'inherit' })
const cancelBtn: React.CSSProperties = { padding: '9px 14px', borderRadius: 8, border: '1px solid var(--portal-border, #e5e5e5)', background: 'transparent', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', color: 'var(--portal-text-secondary, #555)' }

async function postar(url: string, corpo: unknown): Promise<string | null> {
  try {
    const r = await fetchAuth(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    if (r.ok) return null
    const j = await r.json().catch(() => ({}))
    return j.error || 'Não deu para salvar.'
  } catch { return 'Sem conexão. Tente de novo.' }
}

function FormAndamento({ tipo, opaId, usuarios, onCancelar, onErro, onFeito }: {
  tipo: 'acao' | 'requisicao' | 'indicacao'; opaId: string; usuarios: { id: string; nome: string }[]
  onCancelar: () => void; onErro: (m: string) => void; onFeito: () => void
}) {
  const [texto, setTexto] = useState('')
  const [req, setReq] = useState('')
  const [quem, setQuem] = useState('')
  const [salvando, setSalvando] = useState(false)
  const falta = (tipo === 'acao' && !texto.trim()) || (tipo === 'requisicao' && !req.trim()) || (tipo === 'indicacao' && !quem)
  const salvar = async () => {
    setSalvando(true)
    const e = await postar('/api/opa/andamento', { opa_id: opaId, tipo, texto, requisicao_id: req, executor_id: quem })
    setSalvando(false)
    if (e) onErro(e); else onFeito()
  }
  return (
    <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--portal-border, #e5e5e5)' }}>
      {tipo === 'requisicao' && (<><label style={rot}>Número da requisição</label><input value={req} onChange={(e) => setReq(e.target.value)} style={inp} placeholder="Ex.: 1234" /></>)}
      {tipo === 'indicacao' && (
        <>
          <label style={rot}>Quem vai resolver?</label>
          <select value={quem} onChange={(e) => setQuem(e.target.value)} style={inp}>
            <option value="">Escolha a pessoa…</option>
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </>
      )}
      <label style={rot}>{tipo === 'acao' ? 'O que foi feito?' : 'Observação (opcional)'}</label>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} style={{ ...inp, resize: 'vertical' }} />
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" disabled={salvando || falta} onClick={salvar} style={okBtn('#dc2626', salvando || falta)}><Check size={14} /> {salvando ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" onClick={onCancelar} style={cancelBtn}>Cancelar</button>
      </div>
    </div>
  )
}

function FormResolver({ opa, usuarios, onCancelar, onErro, onFeito }: {
  opa: OpaL; usuarios: { id: string; nome: string }[]
  onCancelar: () => void; onErro: (m: string) => void; onFeito: () => void
}) {
  const [solucao, setSolucao] = useState('')
  const [quem, setQuem] = useState(opa.executor_id || '')
  const [fotos, setFotos] = useState<File[]>([])
  const [salvando, setSalvando] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const falta = !solucao.trim() || fotos.length === 0

  const resolver = async () => {
    setSalvando(true)
    onErro('')
    // 1) sobe as fotos da solução; se nenhuma subir, não resolve
    let subiram = 0
    for (const f of fotos) {
      const path = `opas/${opa.id}/solucao_${Date.now()}_${f.name}`
      const { error } = await supabase.storage.from('anexos').upload(path, f)
      if (error) continue
      const { data: url } = supabase.storage.from('anexos').getPublicUrl(path)
      const { error: eIns } = await supabase.from('portal_opas_anexos').insert({
        opa_id: opa.id, nome_arquivo: f.name, url: url.publicUrl, tipo: f.type || null, tamanho: f.size, momento: 'solucao',
      })
      if (!eIns) subiram++
    }
    if (!subiram) { setSalvando(false); onErro('A foto da solução não subiu. Confira a conexão e tente de novo.'); return }
    if (subiram < fotos.length) onErro(`${fotos.length - subiram} arquivo(s) não subiram; o Opa foi resolvido com os outros.`)
    // 2) resolve (o servidor confere a foto e fecha a tarefa)
    const e = await postar('/api/opa/resolver', { opa_id: opa.id, solucao, executor_id: quem || undefined })
    setSalvando(false)
    if (e) onErro(e); else onFeito()
  }

  return (
    <div style={{ padding: 12, borderRadius: 10, border: `1.5px solid ${VERDE}` }}>
      <label style={rot}>O que foi feito para resolver? *</label>
      <textarea value={solucao} onChange={(e) => setSolucao(e.target.value)} rows={3} style={{ ...inp, resize: 'vertical' }} />
      <label style={rot}>Quem resolveu?</label>
      <select value={quem} onChange={(e) => setQuem(e.target.value)} style={inp}>
        <option value="">Eu mesmo (líder)</option>
        {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
      </select>
      <label style={rot}>Foto ou vídeo da solução *</label>
      <input ref={ref} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { setFotos((a) => [...a, ...Array.from(e.target.files || [])]); e.target.value = '' }} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {fotos.map((f, i) => (
          <span key={`${f.name}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, padding: '4px 8px', borderRadius: 6, background: 'var(--portal-bg-secondary, #f3f3f3)' }}>
            {f.name.slice(0, 22)}
            <button type="button" aria-label="Remover" onClick={() => setFotos((a) => a.filter((_, j) => j !== i))} style={{ border: 'none', background: 'none', cursor: 'pointer', display: 'flex', padding: 0 }}><X size={12} /></button>
          </span>
        ))}
        <button type="button" onClick={() => ref.current?.click()} style={{ ...cancelBtn, display: 'inline-flex', alignItems: 'center', gap: 5 }}><Paperclip size={13} /> Adicionar foto</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="button" disabled={salvando || falta} onClick={resolver} style={okBtn('#10B981', salvando || falta)}><CheckCircle2 size={14} /> {salvando ? 'Resolvendo…' : 'Resolver Opa'}</button>
        <button type="button" onClick={onCancelar} style={cancelBtn}>Cancelar</button>
      </div>
    </div>
  )
}
