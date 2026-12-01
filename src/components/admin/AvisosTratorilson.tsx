'use client'
// Administração: quem recebe os avisos do Tratorilson — alerta das perguntas
// dele, "precisa de atendimento" e "mensagem nova no NovaZap" (com o robô
// desligado). Devs recebem sempre; aqui se escolhe quem recebe a mais.
// Visual novo (José, 30/11/2026): busca, cartões com animação, fila de fotos de
// quem recebe e salvamento automático (sem botão Salvar).
import { useEffect, useRef, useState } from 'react'
import { Bot, Check, Search, Info, Loader2 } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'

interface UsuarioPortal { nome: string; email: string; avatar_url?: string }

const CORES = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899']
const corDe = (s: string) => CORES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % CORES.length]
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

function Avatar({ u, tam = 34 }: { u: UsuarioPortal; tam?: number }) {
  return u.avatar_url
    ? <img src={u.avatar_url} alt="" className="at-av" style={{ width: tam, height: tam }} />
    : <span className="at-av" style={{ width: tam, height: tam, background: corDe(u.nome), fontSize: tam * 0.38 }}>{iniciais(u.nome)}</span>
}

export default function AvisosTratorilson() {
  const [usuarios, setUsuarios] = useState<UsuarioPortal[]>([])
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'salvando' | 'salvo' | 'erro'>('carregando')
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [verComo, setVerComo] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let vivo = true
    authHeaders()
      .then((headers) => fetch('/api/tratorilson/notificados', { headers, cache: 'no-store' }))
      .then((r) => r.json())
      .then((j: { usuarios?: UsuarioPortal[]; notificados?: { email?: string }[]; aviso?: string }) => {
        if (!vivo) return
        if (Array.isArray(j.usuarios)) setUsuarios(j.usuarios)
        if (Array.isArray(j.notificados)) setEscolhidos(j.notificados.map((n) => String(n.email || '').toLowerCase()))
        if (j.aviso) setErro(j.aviso)
        setEstado('ok')
      })
      .catch(() => { if (vivo) { setErro('Falha ao carregar'); setEstado('erro') } })
    return () => { vivo = false; if (timer.current) clearTimeout(timer.current) }
  }, [])

  // salva sozinho 0,7 s depois do último clique (vários cliques seguidos = 1 envio só)
  const salvar = (lista: string[]) => {
    if (timer.current) clearTimeout(timer.current)
    setEstado('salvando')
    timer.current = setTimeout(async () => {
      try {
        const corpo = usuarios.filter((u) => lista.includes(u.email.toLowerCase())).map((u) => ({ email: u.email, nome: u.nome }))
        const r = await fetch('/api/tratorilson/notificados', {
          method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({ notificados: corpo }),
        })
        if (!r.ok) { setErro('Não salvou: ' + ((await r.json().catch(() => ({}))).error || r.status)); setEstado('erro') }
        else { setErro(''); setEstado('salvo') }
      } catch { setErro('Falha de conexão.'); setEstado('erro') }
    }, 700)
  }

  const alternar = (email: string) => {
    const e = email.toLowerCase()
    const nova = escolhidos.includes(e) ? escolhidos.filter((x) => x !== e) : [...escolhidos, e]
    setEscolhidos(nova)
    salvar(nova)
  }

  const q = semAcento(busca.trim())
  const visiveis = usuarios.filter((u) => !q || semAcento(u.nome).includes(q) || u.email.toLowerCase().includes(q))
  const quemRecebe = usuarios.filter((u) => escolhidos.includes(u.email.toLowerCase()))

  return (
    <div className="at-root">
      <style>{`
        .at-root { margin-top: 28px }
        .at-card { border-radius: 20px; background: var(--portal-bg-card); border: 1px solid var(--portal-border); overflow: hidden }
        .at-topo { display: flex; align-items: center; gap: 14px; padding: 18px 20px; flex-wrap: wrap; border-bottom: 1px solid var(--portal-border) }
        .at-icone { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; background: linear-gradient(135deg, #ef4444, #b91c1c); color: #fff; flex-shrink: 0; box-shadow: 0 6px 16px -6px rgb(239 68 68 / .6) }
        .at-tit { flex: 1; min-width: 200px } .at-tit h3 { margin: 0; font-size: 16px; font-weight: 600; color: var(--portal-text) }
        .at-tit p { margin: 2px 0 0; font-size: 13px; color: var(--portal-text-muted, #94a3b8) }
        .at-info { border: none; background: none; color: var(--portal-text-muted, #94a3b8); cursor: pointer; padding: 0; display: inline-flex; vertical-align: -2px; margin-left: 4px }
        .at-info:hover { color: var(--portal-text) }
        .at-pilha { display: flex; align-items: center }
        .at-pilha .at-av { margin-left: -8px; box-shadow: 0 0 0 2px var(--portal-bg-card); animation: at-entra .25s ease }
        .at-pilha .at-av:first-child { margin-left: 0 }
        .at-mais { margin-left: 6px; font-size: 12.5px; color: var(--portal-text-secondary); font-weight: 600 }
        .at-status { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; padding: 5px 10px; border-radius: 999px; white-space: nowrap }
        .at-status.salvando { color: var(--portal-text-secondary); background: var(--portal-bg-secondary) }
        .at-status.salvo { color: #047857; background: #d1fae5; animation: at-entra .25s ease }
        .at-status.erro { color: #b91c1c; background: #fee2e2 }
        [data-theme="dark"] .at-status.salvo { color: #34d399; background: rgb(52 211 153 / .15) }
        [data-theme="dark"] .at-status.erro { color: #f87171; background: rgb(248 113 113 / .15) }
        .at-gira { animation: at-gira 1s linear infinite }
        .at-como { padding: 12px 20px; font-size: 13px; line-height: 1.5; color: var(--portal-text-secondary); background: var(--portal-bg-secondary); border-bottom: 1px solid var(--portal-border) }
        .at-corpo { padding: 16px 20px 20px }
        .at-busca { position: relative; margin-bottom: 14px; max-width: 320px }
        .at-busca svg { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: #94a3b8 }
        .at-busca input { width: 100%; box-sizing: border-box; border: 1px solid var(--portal-border); background: var(--portal-bg); color: var(--portal-text); border-radius: 12px; padding: 9px 12px 9px 34px; font: inherit; font-size: 13.5px; outline: none; transition: border-color .15s }
        .at-busca input:focus { border-color: #ef4444 }
        .at-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px }
        .at-pes { position: relative; display: flex; align-items: center; gap: 10px; padding: 9px 12px 9px 9px; border-radius: 14px; border: 1px solid var(--portal-border); background: var(--portal-bg); color: var(--portal-text); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; transition: transform .12s, border-color .15s, background .15s, box-shadow .15s }
        .at-pes:hover { transform: translateY(-1px); border-color: #cbd5e1; box-shadow: 0 4px 12px -6px rgb(15 23 42 / .25) }
        .at-pes:active { transform: scale(.97) }
        .at-pes.on { border-color: #ef4444; background: rgb(239 68 68 / .07) }
        .at-pes span.at-nome { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
        .at-pes.on span.at-nome { font-weight: 600 }
        .at-marca { width: 20px; height: 20px; border-radius: 50%; border: 1.5px solid var(--portal-border); display: grid; place-items: center; flex-shrink: 0; color: #fff; transition: background .15s, border-color .15s, transform .2s }
        .at-pes.on .at-marca { background: #ef4444; border-color: #ef4444; transform: scale(1.08) }
        .at-av { border-radius: 50%; object-fit: cover; flex-shrink: 0; display: inline-grid; place-items: center; color: #fff; font-weight: 600 }
        .at-vazio { color: var(--portal-text-muted, #94a3b8); font-size: 13.5px; padding: 8px 0 }
        @keyframes at-entra { from { opacity: 0; transform: scale(.7) } to { opacity: 1; transform: scale(1) } }
        @keyframes at-gira { to { transform: rotate(360deg) } }
      `}</style>

      <div className="at-card">
        <div className="at-topo">
          <div className="at-icone"><Bot size={22} /></div>
          <div className="at-tit">
            <h3>Quem recebe os avisos do Tratorilson
              <button className="at-info" title="Como funciona" onClick={() => setVerComo((v) => !v)}><Info size={15} /></button>
            </h3>
            <p>{escolhidos.length === 0 ? 'Só os Devs recebem por enquanto' : `${escolhidos.length} ${escolhidos.length === 1 ? 'pessoa recebe' : 'pessoas recebem'} além dos Devs`}</p>
          </div>
          {quemRecebe.length > 0 && (
            <div className="at-pilha" title={quemRecebe.map((u) => u.nome).join(', ')}>
              {quemRecebe.slice(0, 6).map((u) => <Avatar key={u.email} u={u} tam={30} />)}
              {quemRecebe.length > 6 && <span className="at-mais">+{quemRecebe.length - 6}</span>}
            </div>
          )}
          {estado === 'salvando' && <span className="at-status salvando"><Loader2 size={13} className="at-gira" /> Salvando</span>}
          {estado === 'salvo' && <span className="at-status salvo"><Check size={13} /> Salvo</span>}
          {estado === 'erro' && <span className="at-status erro">{erro || 'Erro'}</span>}
        </div>

        {verComo && (
          <div className="at-como">
            Recebem as perguntas que ele faz à equipe, os clientes que precisam de atendimento e, com o robô desligado no NovaZap,
            o aviso de mensagem nova. Os Devs recebem sempre. Quem é do pós-vendas vê o aviso em janela no meio da tela; os demais, no sino.
          </div>
        )}

        <div className="at-corpo">
          {estado !== 'erro' && erro && <div className="at-vazio" style={{ color: '#dc2626' }}>{erro}</div>}
          <div className="at-busca">
            <Search size={15} />
            <input placeholder="Buscar pessoa..." value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          {estado === 'carregando' ? <div className="at-vazio">Carregando...</div> : (
            <div className="at-grade">
              {visiveis.map((u) => {
                const on = escolhidos.includes(u.email.toLowerCase())
                return (
                  <button key={u.email} className={`at-pes ${on ? 'on' : ''}`} onClick={() => alternar(u.email)} title={u.email}>
                    <Avatar u={u} />
                    <span className="at-nome">{u.nome}</span>
                    <span className="at-marca">{on && <Check size={12} strokeWidth={3} />}</span>
                  </button>
                )
              })}
              {!visiveis.length && <div className="at-vazio">Ninguém com esse nome.</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
