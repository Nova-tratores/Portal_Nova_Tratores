'use client'
// Administração → Currículos (José, 30/11/2026): caixa de entrada dos candidatos. O próprio candidato
// preenche na página pública /vagas; aqui a gente vê, chama no WhatsApp, abre o currículo, muda a
// situação e filtra (vaga, experiência, CNH, cidade). Só Admin (a rota confere de novo no servidor).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { authHeaders } from '@/lib/auth/client'
import { Search, FileText, Trash2, MessageCircle, Link2, ExternalLink, Check, Mail } from 'lucide-react'
import { AREAS } from '@/lib/rh/vagas'

type Curriculo = {
  id: number; criado_em: string; nome: string; celular: string | null; email: string | null; vaga: string
  cidade: string | null; estado: string | null; nascimento: string | null; escolaridade: string | null; cnh: string | null
  areas: string[]; anos_experiencia: number | null; pretensao: number | null
  disponivel_imediato: boolean | null; status: string; observacao: string | null
  ultima_empresa: string | null; ultimo_cargo: string | null; como_soube: string | null; origem: string | null
  indicado_por: string | null; conhece_alguem: boolean | null; conhece_quem: string | null
  aviso_whats_ok: boolean | null; aviso_email_ok: boolean | null
  arquivo_nome: string | null; arquivo_url: string | null
}

const STATUS: Record<string, { nome: string; cor: string; fundo: string }> = {
  novo: { nome: 'Novo', cor: '#1d4ed8', fundo: '#dbeafe' },
  analise: { nome: 'Em análise', cor: '#b45309', fundo: '#fef3c7' },
  entrevista: { nome: 'Entrevista', cor: '#7c3aed', fundo: '#ede9fe' },
  contratado: { nome: 'Contratado', cor: '#047857', fundo: '#d1fae5' },
  descartado: { nome: 'Descartado', cor: '#64748b', fundo: '#f1f5f9' },
}

const idade = (nasc: string | null) => {
  if (!nasc) return null
  const d = new Date(nasc + 'T12:00:00'); const h = new Date()
  let a = h.getFullYear() - d.getFullYear()
  if (h < new Date(h.getFullYear(), d.getMonth(), d.getDate())) a--
  return a
}
const foneBonito = (c: string | null) => {
  if (!c) return ''
  const d = c.replace(/^55/, '')
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
}
const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function CurriculosPage() {
  const { userProfile } = useAuth()
  const { isAdmin, loading: loadingPerm } = usePermissoes(userProfile?.id)
  const [lista, setLista] = useState<Curriculo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [busca, setBusca] = useState('')
  const [fVaga, setFVaga] = useState('')
  const [fArea, setFArea] = useState('')
  const [fCnh, setFCnh] = useState('')
  const [fStatus, setFStatus] = useState('ativos')

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    const r = await fetch('/api/admin/curriculos', { headers: await authHeaders() })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) setErro(j.error || 'Erro ao carregar')
    else setLista(j.curriculos || [])
    setCarregando(false)
  }, [])
  useEffect(() => { if (isAdmin) carregar() }, [isAdmin, carregar])

  const linkVagas = typeof window !== 'undefined' ? `${window.location.origin}/vagas` : '/vagas'
  const copiar = async () => {
    try { await navigator.clipboard.writeText(linkVagas); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { /* sem permissão */ }
  }

  const mudar = async (id: number, campos: Partial<Curriculo>) => {
    setLista((l) => l.map((c) => (c.id === id ? { ...c, ...campos } : c)))
    const r = await fetch('/api/admin/curriculos', {
      method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...campos }),
    })
    if (!r.ok) carregar()
  }

  const apagar = async (c: Curriculo) => {
    if (!confirm(`Apagar o currículo de ${c.nome}? O arquivo também some.`)) return
    await fetch(`/api/admin/curriculos?id=${c.id}`, { method: 'DELETE', headers: await authHeaders() })
    carregar()
  }

  const vagasNaLista = useMemo(() => [...new Set(lista.map((c) => c.vaga))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [lista])
  const novos = lista.filter((c) => c.status === 'novo').length
  const filtrados = lista.filter((c) => {
    if (fStatus === 'ativos' && (c.status === 'contratado' || c.status === 'descartado')) return false
    if (fStatus !== 'ativos' && fStatus !== 'todos' && c.status !== fStatus) return false
    if (fVaga && c.vaga !== fVaga) return false
    if (fArea && !c.areas.includes(fArea)) return false
    if (fCnh === 'tem' && (!c.cnh || c.cnh === 'Não tem')) return false
    if (fCnh && fCnh !== 'tem' && !(c.cnh || '').includes(fCnh)) return false
    if (busca) {
      const q = sem(busca)
      const alvo = sem([c.nome, c.cidade, c.vaga, c.observacao, c.celular, c.email, c.ultima_empresa, c.ultimo_cargo, c.indicado_por, c.conhece_quem, ...c.areas].filter(Boolean).join(' '))
      if (!alvo.includes(q)) return false
    }
    return true
  })

  if (loadingPerm) return <p style={{ padding: 40, color: '#94a3b8' }}>Carregando...</p>
  if (!isAdmin) return <p style={{ padding: 40, color: '#64748b' }}>Só a Administração vê os currículos.</p>

  return (
    <div className="cv-root">
      <style>{`
        .cv-root { padding: 32px 40px; font-family: Inter, sans-serif; background: var(--portal-bg); min-height: 100%; color: var(--portal-text) }
        .cv-topo { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 18px; flex-wrap: wrap }
        .cv-topo h1 { font-size: 22px; font-weight: 600; margin: 0; display: flex; align-items: center; gap: 10px }
        .cv-topo h1 span { font-size: 12.5px; font-weight: 600; color: #1d4ed8; background: #dbeafe; padding: 3px 10px; border-radius: 999px }
        .cv-topo p { margin: 4px 0 0; color: #64748b; font-size: 13.5px }
        .cv-link { display: flex; align-items: center; gap: 6px; flex-wrap: wrap }
        .cv-bt { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 12px; border: none; background: #dc2626; color: #fff; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer }
        .cv-bt2 { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 10px; border: 1px solid var(--portal-border); background: var(--portal-bg-card); color: var(--portal-text); font: inherit; font-size: 13px; cursor: pointer; text-decoration: none }
        .cv-bt2:hover { border-color: #94a3b8 }
        .cv-wa { background: #16a34a; color: #fff; border-color: #16a34a } .cv-wa:hover { border-color: #15803d; background: #15803d }
        .cv-card { background: var(--portal-bg-card); border: 1px solid var(--portal-border); border-radius: 18px; padding: 18px 20px }
        .cv-in { border: 1px solid var(--portal-border); background: var(--portal-bg); color: var(--portal-text); border-radius: 10px; padding: 8px 10px; font: inherit; font-size: 13px; outline: none }
        .cv-erro { color: #dc2626; font-size: 13px; margin: 0 0 10px }
        .cv-filtros { display: flex; gap: 10px; flex-wrap: wrap; margin: 0 0 14px; align-items: center }
        .cv-filtros .cv-in { min-width: 150px }
        .cv-busca { position: relative; flex: 1; min-width: 220px } .cv-busca svg { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8 }
        .cv-busca .cv-in { padding-left: 32px; width: 100%; box-sizing: border-box }
        .cv-conta { font-size: 13px; color: #64748b; margin-bottom: 10px }
        .cv-lista { display: grid; gap: 10px }
        .cv-item { display: grid; grid-template-columns: 1fr auto; gap: 14px; align-items: start }
        .cv-nome { font-size: 16px; font-weight: 600; margin: 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap }
        .cv-site { font-size: 11px; font-weight: 600; color: #047857; background: #d1fae5; padding: 2px 8px; border-radius: 999px }
        .cv-vaga { font-size: 13px; color: #dc2626; font-weight: 500 }
        .cv-info { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; color: var(--portal-text-secondary); margin-top: 6px }
        .cv-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px } .cv-tags span { font-size: 11.5px; padding: 3px 9px; border-radius: 999px; background: var(--portal-bg-secondary); color: var(--portal-text-secondary) }
        .cv-obs { font-size: 13px; color: #64748b; margin-top: 8px; white-space: pre-wrap }
        .cv-acoes { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end }
        .cv-status { appearance: none; border: none; border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer }
        .cv-lixo { border: none; background: none; color: #94a3b8; cursor: pointer; padding: 6px } .cv-lixo:hover { color: #dc2626 }
        @media (max-width: 700px) { .cv-root { padding: 20px 16px } .cv-item { grid-template-columns: 1fr } .cv-acoes { justify-content: flex-start } }
      `}</style>

      <div className="cv-topo">
        <div>
          <h1>Currículos {novos > 0 && <span>{novos} {novos === 1 ? 'novo' : 'novos'}</span>}</h1>
          <p>Os candidatos preenchem em <b>/vagas</b>. Mande o link nas redes e no WhatsApp.</p>
        </div>
        <div className="cv-link">
          <button className="cv-bt" onClick={copiar}>{copiado ? <><Check size={16} /> Link copiado</> : <><Link2 size={16} /> Copiar link da página</>}</button>
          <a className="cv-bt2" href="/vagas" target="_blank" rel="noreferrer"><ExternalLink size={15} /> Ver página</a>
        </div>
      </div>

      <div className="cv-filtros">
        <div className="cv-busca"><Search size={15} /><input className="cv-in" placeholder="Buscar nome, cidade, empresa, observação..." value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        <select className="cv-in" value={fVaga} onChange={(e) => setFVaga(e.target.value)}>
          <option value="">Todas as vagas</option>{vagasNaLista.map((v) => <option key={v}>{v}</option>)}
        </select>
        <select className="cv-in" value={fArea} onChange={(e) => setFArea(e.target.value)}>
          <option value="">Qualquer experiência</option>{AREAS.map((v) => <option key={v}>{v}</option>)}
        </select>
        <select className="cv-in" value={fCnh} onChange={(e) => setFCnh(e.target.value)}>
          <option value="">CNH: tanto faz</option><option value="tem">Tem CNH</option>
          {['B', 'C', 'D', 'E'].map((v) => <option key={v} value={v}>CNH {v}</option>)}
        </select>
        <select className="cv-in" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="ativos">Em aberto</option><option value="todos">Todos</option>
          {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.nome}</option>)}
        </select>
      </div>

      {erro && <p className="cv-erro">{erro}</p>}
      {carregando ? <p style={{ color: '#94a3b8' }}>Carregando...</p> : (
        <>
          <div className="cv-conta">{filtrados.length} {filtrados.length === 1 ? 'currículo' : 'currículos'}</div>
          <div className="cv-lista">
            {filtrados.map((c) => {
              const st = STATUS[c.status] || STATUS.novo
              const anos = idade(c.nascimento)
              return (
                <div key={c.id} className="cv-card cv-item">
                  <div>
                    <p className="cv-nome">{c.nome}{c.origem === 'site' && <span className="cv-site">pelo site</span>}{c.origem === 'site' && c.aviso_whats_ok != null && <span className="cv-site" style={c.aviso_whats_ok ? undefined : { background: '#fee2e2', color: '#b91c1c' }} title="Mensagem automática de recebimento">{c.aviso_whats_ok ? 'avisado no WhatsApp' : 'WhatsApp não foi'}{c.aviso_email_ok ? ' e e-mail' : ''}</span>}</p>
                    <div className="cv-vaga">{c.vaga}</div>
                    <div className="cv-info">
                      {c.celular && <span>{foneBonito(c.celular)}</span>}
                      {c.cidade && <span>{c.cidade}{c.estado ? `/${c.estado}` : ''}</span>}
                      {anos != null && <span>{anos} anos</span>}
                      {c.escolaridade && <span>{c.escolaridade}</span>}
                      {c.cnh && <span>CNH {c.cnh}</span>}
                      {c.anos_experiencia != null && <span>{c.anos_experiencia} anos de experiência</span>}
                      {(c.ultimo_cargo || c.ultima_empresa) && <span>Último: {[c.ultimo_cargo, c.ultima_empresa].filter(Boolean).join(' na ')}</span>}
                      {c.pretensao != null && <span>Pretensão R$ {Number(c.pretensao).toLocaleString('pt-BR')}</span>}
                      {c.disponivel_imediato && <span>Começa já</span>}
                      {c.como_soube && <span>Soube por: {c.como_soube}{c.indicado_por ? ` (${c.indicado_por})` : ''}</span>}
                      {c.conhece_alguem && <span style={{ color: '#1d4ed8', fontWeight: 600 }}>Conhece: {c.conhece_quem || 'alguém da empresa'}</span>}
                      <span style={{ color: '#94a3b8' }}>recebido {new Date(c.criado_em).toLocaleDateString('pt-BR')}</span>
                    </div>
                    {c.areas.length > 0 && <div className="cv-tags">{c.areas.map((a) => <span key={a}>{a}</span>)}</div>}
                    {c.observacao && <div className="cv-obs">{c.observacao}</div>}
                  </div>
                  <div className="cv-acoes">
                    <select className="cv-status" style={{ color: st.cor, background: st.fundo }} value={c.status} onChange={(e) => mudar(c.id, { status: e.target.value })}>
                      {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.nome}</option>)}
                    </select>
                    {c.celular && <a className="cv-bt2 cv-wa" href={`https://wa.me/${c.celular}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>}
                    {c.email && <a className="cv-bt2" href={`mailto:${c.email}`} title={c.email}><Mail size={15} /></a>}
                    {c.arquivo_url && <a className="cv-bt2" href={c.arquivo_url} target="_blank" rel="noreferrer"><FileText size={15} /> Currículo</a>}
                    <button className="cv-lixo" title="Apagar" onClick={() => apagar(c)}><Trash2 size={16} /></button>
                  </div>
                </div>
              )
            })}
            {!filtrados.length && !erro && <p style={{ color: '#94a3b8', fontSize: 14 }}>Nenhum currículo {lista.length ? 'com esses filtros' : 'ainda. Mande o link da página /vagas para os candidatos.'}</p>}
          </div>
        </>
      )}
    </div>
  )
}
