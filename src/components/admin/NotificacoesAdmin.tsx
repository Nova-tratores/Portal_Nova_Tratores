'use client'
// Administração → Notificações (José, 29/10/2026: "jogar isso aqui lá em Administração, onde a gente
// controla isso e vê o que cada app aciona de pessoas"). Duas visões:
//  - Quem recebe: o "Minhas notificações" de TODO mundo numa grade (pessoa × módulo); clicar liga/desliga na hora.
//  - O que cada app aciona: cada lugar do portal que manda aviso, quem ele atinge pela regra e quantos avisos mandou
//    de verdade nos últimos 30 dias (e para quem).
// 30/11/2026: visual novo, as 7 colunas que faltavam (agenda, opa, OS do técnico…) e o DEV decide o que é
// obrigatório (clicando no nome da coluna) — as regras ficam em portal_notif_regras e o porteiro do banco aplica.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Search, Lock, X } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import { obrigatoriosPelasRegras, type RegraNotif } from '@/lib/notif/prefs'
import { FONTES_NOTIF } from '@/lib/notif/fontes'

interface Usuario { id: string; nome: string; email: string; funcao: string; avatar_url: string | null; categoria: string | null; isAdmin: boolean; isDev: boolean; modulos: string[]; silenciados: string[] }
interface Dados {
  usuarios: Usuario[]; modulos: { id: string; nome: string }[]
  porTipo: Record<string, { total: number; pessoas: Record<string, number>; ultimo: string }>
  desde: string; podeEditar: boolean; regras: RegraNotif[]; regrasDoBanco: boolean; podeRegras: boolean
}

/** módulo do aviso → módulo de acesso (quem não tem acesso ao módulo, em geral, nem é candidato) */
const SEM_ACESSO_PROPRIO = new Set(['avisos', 'novazap', 'sistema', 'agenda', 'opa', 'tarefas', 'tickets', 'atividades', 'agendamentos', 'os_tecnico'])
const ACESSO: Record<string, string> = { site: 'marketing' }
const temAcesso = (u: Usuario, m: string) => u.isAdmin || u.isDev || SEM_ACESSO_PROPRIO.has(m) || u.modulos.includes(ACESSO[m] ?? m)
const curto = (n: string) => n.replace(/\s*\(.*\)$/, '').replace('Controle de ', '').replace('Base de conhecimento', 'Conhecimento')
  .replace('Propostas Comerciais', 'Propostas').replace('Avisos do Portal', 'Avisos').replace('Feedbacks & CRM', 'CRM')
  .replace('Robôs e agendamentos', 'Robôs').replace('Avisos do sistema', 'Sistema')
const CORES = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899']
const corDe = (s: string) => CORES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % CORES.length]

export default function NotificacoesAdmin() {
  const [d, setD] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState<'quem' | 'fontes'>('quem')
  const [busca, setBusca] = useState('')
  const [cargo, setCargo] = useState('')
  const [salvando, setSalvando] = useState<string | null>(null)
  const [regraAberta, setRegraAberta] = useState<string | null>(null)
  const pop = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const r = await fetch('/api/admin/notificacoes', { headers: await authHeaders(), cache: 'no-store' })
        const j = await r.json()
        if (!r.ok) throw new Error(j.error || 'Falha')
        if (vivo) setD(j)
      } catch (e) { if (vivo) setErro(e instanceof Error ? e.message : 'Falha ao carregar') }
    })()
    return () => { vivo = false }
  }, [])

  // fecha a janelinha da regra ao clicar fora
  useEffect(() => {
    if (!regraAberta) return
    const fora = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setRegraAberta(null) }
    setTimeout(() => document.addEventListener('mousedown', fora), 0)
    return () => document.removeEventListener('mousedown', fora)
  }, [regraAberta])

  const obrigDe = (u: Usuario) => obrigatoriosPelasRegras(d?.regras || [], u.categoria)
  const cargos = useMemo(() => [...new Set((d?.usuarios || []).map((u) => u.categoria).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [d])
  const usuarios = useMemo(() => (d?.usuarios || []).filter((u) =>
    (!cargo || u.categoria === cargo) &&
    (!busca || `${u.nome} ${u.categoria || ''} ${u.funcao}`.toLowerCase().includes(busca.toLowerCase()))), [d, busca, cargo])
  const nomeDe = useMemo(() => new Map((d?.usuarios || []).map((u) => [u.id, u.nome])), [d])

  const alternar = async (u: Usuario, m: string) => {
    if (!d?.podeEditar || obrigDe(u).includes(m)) return
    const novos = u.silenciados.includes(m) ? u.silenciados.filter((x) => x !== m) : [...u.silenciados, m]
    const antes = u.silenciados
    setD((x) => x && { ...x, usuarios: x.usuarios.map((y) => (y.id === u.id ? { ...y, silenciados: novos } : y)) })
    setSalvando(`${u.id}|${m}`); setErro('')
    try {
      const r = await fetch('/api/admin/notificacoes', { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ user_id: u.id, silenciados: novos }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || String(r.status))
      setD((x) => x && { ...x, usuarios: x.usuarios.map((y) => (y.id === u.id ? { ...y, silenciados: j.silenciados || novos } : y)) })
    } catch (e) {
      setD((x) => x && { ...x, usuarios: x.usuarios.map((y) => (y.id === u.id ? { ...y, silenciados: antes } : y)) })
      setErro(`Não salvou (${u.nome}): ${e instanceof Error ? e.message : 'erro'}`)
    }
    setSalvando(null)
  }

  const mudarRegra = async (modulo: string, nova: { todos: boolean; categorias: string[] }) => {
    if (!d) return
    const antes = d.regras
    const regras = [...d.regras.filter((r) => r.modulo !== modulo), { modulo, ...nova }]
    setD({ ...d, regras }); setErro('')
    try {
      const r = await fetch('/api/admin/notificacoes', { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ modulo, ...nova }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || String(r.status))
    } catch (e) {
      setD((x) => x && { ...x, regras: antes })
      setErro(`Regra não salvou: ${e instanceof Error ? e.message : 'erro'}`)
    }
  }

  return (
    <div className="na">
      <style>{ESTILO_NA}</style>
      <div className="na-topo">
        <div className="na-icone"><Bell size={20} /></div>
        <div className="na-tit">
          <h3>Notificações</h3>
          <p>{aba === 'quem'
            ? <>Clique na célula para ligar ou desligar (vale na hora). <Lock size={11} /> = obrigatório{d?.podeRegras ? '. Você é Dev: clique no nome da coluna para decidir o que é obrigatório.' : ', quem decide é o Dev.'}</>
            : 'Cada lugar do portal que manda aviso: para quem vai e quanto mandou de verdade nos últimos 30 dias.'}</p>
        </div>
        <div className="na-abas" role="tablist">
          <button type="button" className={aba === 'quem' ? 'on' : ''} onClick={() => setAba('quem')}>Quem recebe</button>
          <button type="button" className={aba === 'fontes' ? 'on' : ''} onClick={() => setAba('fontes')}>O que cada app aciona</button>
        </div>
      </div>
      {d && !d.regrasDoBanco && <div className="na-alerta">Falta rodar <b>sql/notif-regras.sql</b> no Supabase: sem ele o Dev não consegue mudar o obrigatório e alguns avisos ainda chegam para quem desligou.</div>}
      {erro && <div className="na-erro">{erro}</div>}

      {!d ? <div className="na-carr">{erro ? '' : 'carregando…'}</div> : aba === 'quem' ? (
        <>
          <div className="na-barra">
            <div className="na-busca"><Search size={14} /><input placeholder="Buscar pessoa…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
            <div className="na-cargos">
              <button type="button" className={!cargo ? 'on' : ''} onClick={() => setCargo('')}>Todos</button>
              {cargos.map((c) => <button type="button" key={c} className={cargo === c ? 'on' : ''} onClick={() => setCargo(cargo === c ? '' : c)}>{c}</button>)}
            </div>
          </div>
          <div className="na-tab-wrap">
            <table className="na-tab">
              <thead>
                <tr>
                  <th className="p">Pessoa <small>{usuarios.length}</small></th>
                  {d.modulos.map((m) => {
                    const n = d.usuarios.filter((u) => !u.silenciados.includes(m.id) || obrigDe(u).includes(m.id)).length
                    const pct = d.usuarios.length ? Math.round((n / d.usuarios.length) * 100) : 0
                    const regra = d.regras.find((r) => r.modulo === m.id)
                    const temRegra = !!regra && (regra.todos || regra.categorias.length > 0)
                    const qt = d.porTipo[m.id]?.total || 0
                    return (
                      <th key={m.id} className={`m ${d.podeRegras ? 'dev' : ''}`}
                        title={`${m.nome}: ${n} de ${d.usuarios.length} recebem · ${qt} avisos em 30 dias${regra?.todos ? ' · obrigatório para todos' : regra?.categorias.length ? ` · obrigatório para ${regra.categorias.join(', ')}` : ''}`}>
                        <button type="button" disabled={!d.podeRegras} onClick={() => setRegraAberta(regraAberta === m.id ? null : m.id)}>
                          <span className="nm">{temRegra && <Lock size={10} />}{curto(m.nome)}</span>
                          <span className="br"><i style={{ width: `${pct}%` }} /></span>
                          <small>{n}</small>
                        </button>
                        {regraAberta === m.id && (
                          <div className="na-pop" ref={pop}>
                            <div className="na-pop-cab"><b>{m.nome}</b><button type="button" onClick={() => setRegraAberta(null)}><X size={14} /></button></div>
                            <p>Obrigatório para quem? (quem é obrigatório não consegue desligar)</p>
                            <label className="na-sw">
                              <input type="checkbox" checked={!!regra?.todos} onChange={(e) => mudarRegra(m.id, { todos: e.target.checked, categorias: regra?.categorias || [] })} />
                              <span /> Todo mundo
                            </label>
                            {!regra?.todos && (
                              <div className="na-pop-cargos">
                                {cargos.map((c) => {
                                  const on = !!regra?.categorias.includes(c)
                                  return <button type="button" key={c} className={on ? 'on' : ''}
                                    onClick={() => mudarRegra(m.id, { todos: false, categorias: on ? (regra?.categorias || []).filter((x) => x !== c) : [...(regra?.categorias || []), c] })}>{c}</button>
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => {
                  const obrig = obrigDe(u)
                  return (
                    <tr key={u.id}>
                      <td className="p">
                        {u.avatar_url ? <img src={u.avatar_url} alt="" /> : <span className="av" style={{ background: corDe(u.nome) }}>{u.nome.slice(0, 1)}</span>}
                        <div><b>{u.nome}</b><small>{u.categoria || u.funcao || 'sem cargo'}{u.isDev ? ' · Dev' : u.isAdmin ? ' · Admin' : ''}</small></div>
                      </td>
                      {d.modulos.map((m) => {
                        const ob = obrig.includes(m.id)
                        const recebe = ob || !u.silenciados.includes(m.id)
                        const acesso = temAcesso(u, m.id)
                        const st = ob ? 'obrig' : recebe ? 'sim' : 'nao'
                        return (
                          <td key={m.id} className="c">
                            <button type="button" className={`na-cel ${st} ${acesso ? '' : 'sem'} ${salvando === `${u.id}|${m.id}` ? 'salva' : ''}`} disabled={!d.podeEditar || ob}
                              onClick={() => alternar(u, m.id)}
                              title={`${u.nome} · ${m.nome}: ${ob ? 'obrigatório' : recebe ? 'recebe (clique para desligar)' : 'desligado (clique para ligar)'}${acesso ? '' : ' · não tem acesso a esse módulo'}`}>
                              {ob ? <Lock size={12} /> : <span className="dot" />}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="na-leg">
            <span><span className="na-cel sim mini"><span className="dot" /></span> recebe</span>
            <span><span className="na-cel nao mini"><span className="dot" /></span> desligado</span>
            <span><span className="na-cel obrig mini"><Lock size={10} /></span> obrigatório</span>
            <span><span className="na-cel sim sem mini"><span className="dot" /></span> sem acesso ao módulo</span>
          </p>
        </>
      ) : (
        <div className="na-fontes">
          {FONTES_NOTIF.map((f) => {
            const st = f.tipos.reduce((acc, t) => {
              const x = d.porTipo[t]
              if (!x) return acc
              acc.total += x.total
              for (const [uid, n] of Object.entries(x.pessoas)) acc.pessoas[uid] = (acc.pessoas[uid] || 0) + n
              return acc
            }, { total: 0, pessoas: {} as Record<string, number> })
            const pessoas = Object.entries(st.pessoas).sort((a, b) => b[1] - a[1])
            const mod = f.modulo ? d.modulos.find((m) => m.id === f.modulo)?.nome : null
            const respeita = (r: boolean) => r || d.regrasDoBanco // com o porteiro no banco, tudo respeita o desligar
            const algumNao = f.eventos.some((e) => !respeita(e.respeita))
            return (
              <article key={f.id} className={`na-f ${algumNao ? 'nao' : ''}`}>
                <header>
                  <span className="ic"><i className={`fas ${f.ic}`} /></span>
                  <div><b>{f.app}</b><small>{mod ? `desliga em "${mod}"` : 'sem chave para desligar'}</small></div>
                  <em>{st.total ? `${st.total} avisos · ${pessoas.length} ${pessoas.length === 1 ? 'pessoa' : 'pessoas'}` : 'nenhum aviso em 30 dias'}</em>
                </header>
                <ul className="na-ev">
                  {f.eventos.map((e, k) => (
                    <li key={k} className={respeita(e.respeita) ? 'ok' : 'x'} title={respeita(e.respeita) ? 'quem desligou não recebe' : 'manda mesmo para quem desligou'}>
                      <i className={`fas ${respeita(e.respeita) ? 'fa-sliders' : 'fa-triangle-exclamation'}`} />
                      <span><b>{e.evento}</b><small>→ {e.quem}{respeita(e.respeita) ? '' : ' · não dá para desligar'}</small></span>
                    </li>
                  ))}
                </ul>
                {pessoas.length > 0 && <div className="na-pess">{pessoas.map(([uid, n]) => <span key={uid}>{nomeDe.get(uid) || 'usuário inativo'} <small>{n}</small></span>)}</div>}
              </article>
            )
          })}
          {(() => {
            const conhecidos = new Set(FONTES_NOTIF.flatMap((f) => f.tipos))
            const outros = Object.entries(d.porTipo).filter(([t]) => !conhecidos.has(t))
            return outros.length ? <p className="na-sub">Outros tipos de aviso nos últimos 30 dias: {outros.map(([t, x]) => `${t} (${x.total})`).join(', ')}</p> : null
          })()}
        </div>
      )}
    </div>
  )
}

const ESTILO_NA = `
.na { margin-top: 28px }
.na-topo { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 14px }
.na-icone { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; background: linear-gradient(135deg, #ef4444, #b91c1c); color: #fff; flex-shrink: 0; box-shadow: 0 6px 16px -6px rgb(239 68 68 / .6) }
.na-tit { flex: 1; min-width: 240px } .na-tit h3 { margin: 0; font-size: 16px; font-weight: 600; color: var(--portal-text) }
.na-tit p { margin: 2px 0 0; font-size: 12.5px; color: var(--portal-text-muted, #94a3b8); line-height: 1.45 } .na-tit p svg { vertical-align: -1px }
.na-abas { display: inline-flex; gap: 2px; background: var(--portal-bg-secondary, #f1f5f9); border-radius: 99px; padding: 3px }
.na-abas button { border: 0; background: transparent; border-radius: 99px; padding: 6px 14px; font-family: inherit; font-size: 13px; color: var(--portal-text-secondary); cursor: pointer; transition: all .15s } .na-abas button.on { background: var(--portal-bg-card, #fefefe); color: var(--portal-text); box-shadow: 0 1px 3px rgba(15,23,42,.12); font-weight: 600 }
.na-sub { font-size: 12px; color: #a3a3a3; margin: 0 0 12px }
.na-alerta { margin-bottom: 12px; padding: 10px 14px; border-radius: 12px; background: #fffbeb; color: #92400e; font-size: 13px; border: 1px solid #fde68a }
[data-theme="dark"] .na-alerta { background: rgb(251 191 36 / .1); color: #fbbf24; border-color: rgb(251 191 36 / .3) }
.na-erro { margin-bottom: 10px; color: #dc2626; font-size: 13px; font-weight: 600 } .na-carr { padding: 20px; color: #a3a3a3; font-size: 13px }
.na-barra { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 12px }
.na-busca { position: relative; width: min(260px, 100%) } .na-busca svg { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: #94a3b8 }
.na-busca input { width: 100%; box-sizing: border-box; padding: 8px 12px 8px 32px; border-radius: 12px; border: 1px solid var(--portal-border); background: var(--portal-bg-card); color: var(--portal-text); font-family: inherit; font-size: 13px; outline: none } .na-busca input:focus { border-color: #ef4444 }
.na-cargos { display: flex; gap: 5px; flex-wrap: wrap }
.na-cargos button { border: 1px solid var(--portal-border); background: var(--portal-bg-card); color: var(--portal-text-secondary); border-radius: 99px; padding: 5px 11px; font-family: inherit; font-size: 12.5px; cursor: pointer; transition: all .15s }
.na-cargos button:hover { border-color: #cbd5e1 } .na-cargos button.on { background: #0f172a; border-color: #0f172a; color: #fff }
[data-theme="dark"] .na-cargos button.on { background: #f1f5f9; border-color: #f1f5f9; color: #0f172a }
.na-tab-wrap { overflow: auto; max-height: 72vh; border-radius: 18px; background: var(--portal-bg-card); border: 1px solid var(--portal-border) }
.na-tab { border-collapse: separate; border-spacing: 0; font-size: 13px; min-width: 100% }
.na-tab th { position: sticky; top: 0; z-index: 2; background: var(--portal-bg-card); border-bottom: 1px solid var(--portal-border); font-weight: 600; color: var(--portal-text-secondary); vertical-align: bottom; padding: 0 }
.na-tab th.p { padding: 10px 14px; font-size: 12px; text-transform: uppercase; letter-spacing: .6px; color: #94a3b8 } .na-tab th.p small { font-weight: 400; margin-left: 4px }
.na-tab th.m > button { width: 100%; min-width: 66px; display: grid; justify-items: center; gap: 5px; padding: 10px 6px 8px; border: 0; background: none; font: inherit; color: inherit; cursor: default; border-radius: 10px }
.na-tab th.m.dev > button { cursor: pointer } .na-tab th.m.dev > button:hover { background: var(--portal-bg-secondary) }
.na-tab th .nm { display: flex; align-items: center; justify-content: center; gap: 3px; font-size: 11.5px; line-height: 1.2; min-height: 28px; max-width: 72px; text-align: center } .na-tab th .nm svg { color: #b45309; flex-shrink: 0 }
.na-tab th .br { width: 34px; height: 4px; border-radius: 99px; background: var(--portal-bg-secondary, #f1f5f9); overflow: hidden } .na-tab th .br i { display: block; height: 100%; background: #22c55e; border-radius: 99px; transition: width .3s }
.na-tab th small { font-size: 11px; color: #94a3b8; font-weight: 400 }
.na-tab th.p, .na-tab td.p { position: sticky; left: 0; z-index: 1; background: var(--portal-bg-card); text-align: left } .na-tab th.p { z-index: 3 }
.na-tab td { border-bottom: 1px solid var(--portal-border); padding: 5px 4px; transition: background .12s } .na-tab tr:hover td { background: var(--portal-bg-secondary, #f8fafc) }
.na-tab td.p { display: flex; gap: 10px; align-items: center; min-width: 220px; padding: 7px 14px } .na-tab td.p img, .na-tab td.p .av { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; flex: none; display: inline-grid; place-items: center; font-size: 12px; color: #fff; font-weight: 600 }
.na-tab td.p div { display: grid; line-height: 1.25 } .na-tab td.p b { font-weight: 600; color: var(--portal-text) } .na-tab td.p small { font-size: 11.5px; color: #94a3b8 }
.na-tab td.c { text-align: center }
.na-cel { width: 34px; height: 26px; border-radius: 99px; border: 0; background: var(--portal-bg-secondary, #f1f5f9); cursor: pointer; display: inline-grid; place-items: center; transition: background .2s, transform .12s; padding: 0; vertical-align: middle }
.na-cel .dot { width: 9px; height: 9px; border-radius: 50%; background: #cbd5e1; transition: all .2s }
.na-cel.sim { background: rgb(34 197 94 / .14) } .na-cel.sim .dot { background: #16a34a; box-shadow: 0 0 0 3px rgb(34 197 94 / .18) }
.na-cel.nao .dot { background: #cbd5e1 }
.na-cel.obrig { background: rgb(245 158 11 / .14); color: #b45309; cursor: default }
.na-cel:not(:disabled):hover { transform: scale(1.12) } .na-cel:not(:disabled):active { transform: scale(.92) }
.na-cel.sem { opacity: .35 } .na-cel.salva { animation: naPisca .6s infinite alternate } @keyframes naPisca { to { opacity: .4 } }
.na-cel.mini { width: 26px; height: 18px; cursor: default; margin-right: 4px } .na-cel.mini .dot { width: 7px; height: 7px }
.na-leg { display: flex; gap: 6px 18px; flex-wrap: wrap; align-items: center; font-size: 12px; color: #94a3b8; margin: 10px 0 0 } .na-leg > span { display: inline-flex; align-items: center }
.na-pop { position: absolute; top: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 10; width: 260px; text-align: left; background: var(--portal-bg-card); border: 1px solid var(--portal-border); border-radius: 14px; padding: 12px 14px; box-shadow: 0 16px 40px -12px rgb(15 23 42 / .35); font-weight: 400; animation: naAbre .18s ease; cursor: default }
@keyframes naAbre { from { opacity: 0; transform: translate(-50%, -4px) } to { opacity: 1; transform: translate(-50%, 0) } }
.na-pop-cab { display: flex; justify-content: space-between; align-items: center; gap: 8px } .na-pop-cab b { font-size: 13.5px; color: var(--portal-text) } .na-pop-cab button { border: 0; background: none; color: #94a3b8; cursor: pointer; padding: 2px }
.na-pop p { margin: 4px 0 10px; font-size: 12px; color: var(--portal-text-secondary); line-height: 1.4; white-space: normal }
.na-sw { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--portal-text); cursor: pointer; margin-bottom: 10px }
.na-sw input { display: none } .na-sw span { width: 34px; height: 20px; border-radius: 99px; background: #cbd5e1; position: relative; transition: background .2s; flex-shrink: 0 }
.na-sw span::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 3px rgb(0 0 0 / .2) }
.na-sw input:checked + span { background: #f59e0b } .na-sw input:checked + span::after { transform: translateX(14px) }
.na-pop-cargos { display: flex; flex-wrap: wrap; gap: 5px }
.na-pop-cargos button { border: 1px solid var(--portal-border); background: var(--portal-bg); color: var(--portal-text-secondary); border-radius: 99px; padding: 4px 10px; font-family: inherit; font-size: 12px; cursor: pointer }
.na-pop-cargos button.on { background: #f59e0b; border-color: #f59e0b; color: #fff }
.na-tab th.m { position: sticky }
.na-fontes { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 10px }
.na-f { display: grid; gap: 8px; align-content: start; border-radius: 14px; background: var(--portal-bg-card); border: 1px solid var(--portal-border); padding: 12px 14px }
.na-f header { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 10px; align-items: center } .na-f header .ic { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: rgba(239,68,68,.1); color: #ef4444 }
.na-f header div { display: grid; line-height: 1.3 } .na-f header b { font-size: 14px; font-weight: 600; color: var(--portal-text) } .na-f header small { font-size: 12px; color: #94a3b8 } .na-f header em { font-style: normal; font-size: 12px; color: var(--portal-text-secondary); white-space: nowrap }
.na-f.nao { border-color: #fecaca }
.na-ev { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px } .na-ev li { display: grid; grid-template-columns: 16px 1fr; gap: 6px; font-size: 12.5px; line-height: 1.4 } .na-ev li > i { font-size: 11px; margin-top: 3px; color: #16a34a } .na-ev li.x > i { color: #dc2626 }
.na-ev b { font-weight: 500; color: var(--portal-text) } .na-ev small { display: block; color: var(--portal-text-secondary) } .na-ev li.x small { color: #b91c1c }
.na-pess { display: flex; gap: 4px; flex-wrap: wrap } .na-pess span { font-size: 11.5px; background: var(--portal-bg-secondary, #f1f5f9); color: var(--portal-text-secondary); border-radius: 99px; padding: 2px 8px } .na-pess small { color: #94a3b8; margin-left: 2px }
`
