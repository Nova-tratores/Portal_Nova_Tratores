'use client'
// Atalhos da barra do topo, ao lado da logo (01/12/2026).
// A pessoa escolhe no botão ★ : "Mais usados" (o que ela mais abriu nos últimos
// 30 dias, pelo servidor; sem resposta, a contagem do navegador) ou "Favoritos"
// (lista dela, na ordem dela). Escolha e lista ficam no Supabase (portal_ui_prefs,
// chave 'topo-atalhos' via /api/perfil/ui-prefs) e valem em qualquer computador;
// o localStorage só guarda uma cópia para o topo não piscar ao abrir.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Star, ChevronLeft, ChevronRight, X, Search } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import {
  CHAVE_PREF_ATALHOS, MAX_FAVORITOS, PREF_PADRAO, normalizarPref, pesoPorItem, idsDoTopo,
  alternarFavorito, moverFavorito, type PrefAtalhos, type ModoAtalhos,
} from '@/lib/topo/atalhos'

export interface ItemAtalho { id: string; name: string; href: string; icon: ReactNode; cor: string; curto: string }

const semAc = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function AtalhosTopo({ itens, pathname, userId, usoLocal, mostrarFaixa }: {
  itens: ItemAtalho[]; pathname: string; userId: string; usoLocal: Record<string, number>; mostrarFaixa: boolean
}) {
  const cacheKey = `topo-atalhos-${userId}`
  // cópia local na criação (o componente só monta depois do login, já no navegador)
  const [pref, setPref] = useState<PrefAtalhos>(() => {
    try { const s = typeof window !== 'undefined' ? localStorage.getItem(cacheKey) : null; return s ? normalizarPref(JSON.parse(s)) : PREF_PADRAO } catch { return PREF_PADRAO }
  })
  const [rotasServ, setRotasServ] = useState<{ rota: string; peso: number }[] | null>(null)
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')
  const caixaRef = useRef<HTMLDivElement>(null)

  // preferência do banco (vence a cópia local)
  useEffect(() => {
    if (!userId) return
    let vivo = true
    ;(async () => {
      try {
        const r = await fetch(`/api/perfil/ui-prefs?chave=${CHAVE_PREF_ATALHOS}`, { headers: await authHeaders() })
        const j = await r.json()
        if (!vivo || !r.ok) return
        if (j.valor) {
          const p = normalizarPref(j.valor)
          setPref(p)
          try { localStorage.setItem(cacheKey, JSON.stringify(p)) } catch { /* sem storage */ }
        }
      } catch { /* fica a cópia local */ }
    })()
    return () => { vivo = false }
  }, [userId, cacheKey])

  // mais usados pelo servidor (o que a pessoa abriu em qualquer computador)
  useEffect(() => {
    if (!userId) return
    let vivo = true
    ;(async () => {
      try {
        const r = await fetch('/api/uso/meus-atalhos', { headers: await authHeaders() })
        const j = await r.json()
        if (vivo && Array.isArray(j.rotas)) setRotasServ(j.rotas)
      } catch { /* fica a contagem do navegador */ }
    })()
    return () => { vivo = false }
  }, [userId])

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (caixaRef.current && !caixaRef.current.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  const porId = useMemo(() => new Map(itens.map(i => [i.id, i])), [itens])
  const peso = useMemo(() => (rotasServ?.length ? pesoPorItem(rotasServ, itens) : usoLocal), [rotasServ, itens, usoLocal])
  const ids = useMemo(() => idsDoTopo(itens, pref, peso), [itens, pref, peso])
  const visiveis = ids.map(id => porId.get(id)).filter((i): i is ItemAtalho => !!i)

  const salvar = async (p: PrefAtalhos) => {
    setPref(p); setErro('')
    try { localStorage.setItem(cacheKey, JSON.stringify(p)) } catch { /* sem storage */ }
    try {
      const r = await fetch('/api/perfil/ui-prefs', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ chave: CHAVE_PREF_ATALHOS, valor: p }),
      })
      if (!r.ok) setErro('Não consegui salvar agora. Ficou só neste computador.')
    } catch { setErro('Sem conexão: ficou só neste computador.') }
  }
  const trocarModo = (modo: ModoAtalhos) => {
    // ao ir para Favoritos pela 1ª vez, começa com o que já aparece no topo
    const favoritos = modo === 'favoritos' && pref.favoritos.length === 0 ? idsDoTopo(itens, PREF_PADRAO, peso) : pref.favoritos
    salvar({ modo, favoritos })
  }

  const q = semAc(busca.trim())
  const disponiveis = itens.filter(i => i.id !== 'dashboard' && !pref.favoritos.includes(i.id) && (!q || semAc(`${i.name} ${i.curto}`).includes(q)))
    .sort((a, b) => a.curto.localeCompare(b.curto, 'pt-BR'))

  const btnIcone: React.CSSProperties = {
    width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none',
    border: 0, borderRadius: 10, cursor: 'pointer', background: aberto ? 'var(--portal-bg-secondary)' : 'transparent',
    color: pref.modo === 'favoritos' ? '#d97706' : 'var(--portal-text-secondary)',
  }
  const linha: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '0 8px', borderRadius: 8 }
  const mini: React.CSSProperties = { width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 0, borderRadius: 8, background: 'transparent', color: 'var(--portal-text-secondary)', cursor: 'pointer' }

  return (
    <div className="topbar-atalhos-wrap" style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, gap: 2, paddingLeft: 10, borderLeft: '1px solid var(--portal-border)' }}>
      <div ref={caixaRef} style={{ position: 'relative', flex: 'none' }}>
        <button type="button" onClick={() => setAberto(a => !a)} style={btnIcone} aria-expanded={aberto}
          title={pref.modo === 'favoritos' ? 'Atalhos: seus favoritos (clique para mudar)' : 'Atalhos: os mais usados (clique para mudar ou escolher favoritos)'}>
          <Star size={17} fill={pref.modo === 'favoritos' ? '#f59e0b' : 'none'} />
        </button>
        {aberto && (
          <div role="dialog" aria-label="Atalhos do topo" style={{
            position: 'absolute', top: 46, left: 0, zIndex: 9500, width: 340, maxHeight: '70vh', overflow: 'auto',
            background: 'var(--portal-card-bg, var(--portal-header-bg))', color: 'var(--portal-text)',
            border: '1px solid var(--portal-border)', borderRadius: 12, boxShadow: '0 12px 32px rgba(0,0,0,.18)', padding: 12,
          }}>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Atalhos do topo</div>
            <div style={{ display: 'flex', gap: 4, padding: 3, borderRadius: 10, background: 'var(--portal-bg-secondary)', marginBottom: 10 }}>
              {([['usados', 'Mais usados'], ['favoritos', 'Favoritos']] as [ModoAtalhos, string][]).map(([m, rot]) => (
                <button key={m} type="button" onClick={() => trocarModo(m)} style={{
                  flex: 1, minHeight: 40, border: 0, borderRadius: 8, cursor: 'pointer', fontSize: 13.5,
                  background: pref.modo === m ? 'var(--portal-header-bg)' : 'transparent',
                  color: pref.modo === m ? 'var(--portal-text)' : 'var(--portal-text-secondary)',
                  fontWeight: pref.modo === m ? 600 : 400, boxShadow: pref.modo === m ? '0 1px 3px var(--portal-shadow)' : 'none',
                }}>{rot}</button>
              ))}
            </div>

            {pref.modo === 'usados' ? (
              <div style={{ fontSize: 13, color: 'var(--portal-text-secondary)', lineHeight: 1.45 }}>
                O topo mostra as telas que você mais abriu nos últimos 30 dias (os últimos 7 dias contam em dobro). Muda sozinho conforme o uso.
                <br />Prefere escolher? Clique em <b>Favoritos</b>.
              </div>
            ) : (
              <>
                <div style={{ fontSize: 12.5, color: 'var(--portal-text-secondary)', marginBottom: 6 }}>
                  Seus favoritos ({pref.favoritos.length}/{MAX_FAVORITOS}) — aparecem nesta ordem, os que couberem.
                </div>
                {pref.favoritos.length === 0 && <div style={{ fontSize: 13, color: 'var(--portal-text-secondary)', padding: '6px 8px' }}>Nenhum ainda. Escolha abaixo.</div>}
                {pref.favoritos.map((id, i) => {
                  const it = porId.get(id)
                  if (!it) return null
                  return (
                    <div key={id} style={{ ...linha, background: 'var(--portal-bg-secondary)', marginBottom: 3 }}>
                      <span style={{ display: 'flex', color: it.cor }}>{it.icon}</span>
                      <span style={{ flex: 1, fontSize: 13.5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.curto}</span>
                      <button type="button" style={{ ...mini, opacity: i === 0 ? 0.3 : 1 }} disabled={i === 0} onClick={() => salvar(moverFavorito(pref, id, -1))} title="Mais para a esquerda"><ChevronLeft size={16} /></button>
                      <button type="button" style={{ ...mini, opacity: i === pref.favoritos.length - 1 ? 0.3 : 1 }} disabled={i === pref.favoritos.length - 1} onClick={() => salvar(moverFavorito(pref, id, 1))} title="Mais para a direita"><ChevronRight size={16} /></button>
                      <button type="button" style={mini} onClick={() => salvar(alternarFavorito(pref, id))} title="Tirar dos favoritos"><X size={15} /></button>
                    </div>
                  )
                })}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '10px 0 6px', padding: '0 10px', minHeight: 40, borderRadius: 8, border: '1px solid var(--portal-border)' }}>
                  <Search size={14} style={{ color: 'var(--portal-text-secondary)' }} />
                  <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Procurar tela para adicionar"
                    style={{ flex: 1, border: 0, outline: 'none', background: 'transparent', color: 'var(--portal-text)', fontSize: 13.5 }} />
                </div>
                {disponiveis.map(it => (
                  <button key={it.id} type="button" disabled={pref.favoritos.length >= MAX_FAVORITOS}
                    onClick={() => salvar(alternarFavorito(pref, it.id))}
                    style={{ ...linha, width: '100%', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--portal-text)', textAlign: 'left', fontSize: 13.5 }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--portal-bg-secondary)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                    title={pref.favoritos.length >= MAX_FAVORITOS ? `No máximo ${MAX_FAVORITOS}` : 'Adicionar aos favoritos'}>
                    <span style={{ display: 'flex', color: it.cor }}>{it.icon}</span>
                    <span style={{ flex: 1 }}>{it.curto}</span>
                    <Star size={14} style={{ color: 'var(--portal-text-secondary)' }} />
                  </button>
                ))}
              </>
            )}
            {erro && <div style={{ marginTop: 8, fontSize: 12.5, color: '#b45309' }}>{erro}</div>}
          </div>
        )}
      </div>

      {/* Só aparecem os que CABEM: faixa de uma linha, a quebra fica escondida. */}
      {mostrarFaixa && visiveis.length > 0 && (
        <div className="topbar-atalhos" style={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', flex: 1, minWidth: 0, height: 38, overflow: 'hidden' }}>
          {visiveis.map(item => {
            const ativo = pathname === item.href || pathname.startsWith(item.href + '/')
            const cor = item.cor
            return (
              <Link key={item.id} href={item.href}
                title={`${item.name} — ${pref.modo === 'favoritos' ? 'seu favorito' : 'um dos seus mais usados'}`}
                style={{
                  display: 'flex', alignItems: 'center', gap: 7, flex: 'none', height: 38, boxSizing: 'border-box',
                  padding: '0 13px', borderRadius: 10, textDecoration: 'none',
                  background: ativo ? `${cor}18` : 'transparent',
                  color: ativo ? cor : 'var(--portal-text-secondary)',
                  fontSize: 13.5, fontWeight: 400, whiteSpace: 'nowrap', transition: 'background .18s, color .18s',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = `${cor}18`; e.currentTarget.style.color = cor }}
                onMouseLeave={e => { e.currentTarget.style.background = ativo ? `${cor}18` : 'transparent'; e.currentTarget.style.color = ativo ? cor : 'var(--portal-text-secondary)' }}
              >
                <span style={{ display: 'flex', color: cor }}>{item.icon}</span>
                {item.curto}
              </Link>
            )
          })}
        </div>
      )}
      {mostrarFaixa && visiveis.length === 0 && pref.modo === 'favoritos' && (
        <button type="button" onClick={() => setAberto(true)} style={{ border: 0, background: 'transparent', color: 'var(--portal-text-secondary)', fontSize: 13, cursor: 'pointer', minHeight: 40 }}>
          Escolher favoritos
        </button>
      )}
    </div>
  )
}
