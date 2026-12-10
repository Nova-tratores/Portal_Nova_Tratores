'use client'
// Atalhos da barra do topo, ao lado da logo (01/12/2026).
// A pessoa escolhe no botão ★ : "Mais usados" (o que ela mais abriu nos últimos
// 30 dias, pelo servidor; sem resposta, a contagem do navegador) ou "Favoritos"
// (lista dela, na ordem dela). Escolha e lista ficam no Supabase (portal_ui_prefs,
// chave 'topo-atalhos' via /api/perfil/ui-prefs) e valem em qualquer computador;
// o localStorage só guarda uma cópia para o topo não piscar ao abrir.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Star, ChevronLeft, ChevronRight, X, Search, Pencil, Check } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import {
  CHAVE_PREF_ATALHOS, MAX_FAVORITOS, PREF_PADRAO, normalizarPref, pesoPorItem, idsDoTopo,
  alternarFavorito, moverFavorito, renomearFavorito, ehFavUrl, hrefDoFav, MAX_NOME, type PrefAtalhos, type ModoAtalhos,
} from '@/lib/topo/atalhos'

export interface ItemAtalho { id: string; name: string; href: string; icon: ReactNode; cor: string; curto: string }
/** Tela de dentro de um módulo que pode virar favorito (catálogo da busca, só as que a pessoa abre). */
export interface TelaAtalho extends ItemAtalho { area: string; sinonimos?: string[] }

const semAc = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function AtalhosTopo({ itens, telas, itemDaUrl, paginaAtual, pathname, userId, usoLocal, mostrarFaixa }: {
  itens: ItemAtalho[]
  /** Telas de dentro dos módulos (favoritos 'url:'), já filtradas pela permissão. */
  telas: TelaAtalho[]
  /** Favorito 'url:' → item do topo; null = a pessoa não pode mais abrir. */
  itemDaUrl: (id: string, nome?: string) => ItemAtalho | null
  /** Tela aberta agora → id do favorito e nome sugerido. */
  paginaAtual: () => { id: string; nome: string }
  pathname: string; userId: string; usoLocal: Record<string, number>; mostrarFaixa: boolean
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
  const [atual, setAtual] = useState<{ id: string; nome: string } | null>(null)   // tela aberta (lida ao abrir a janela)
  const [nomeNovo, setNomeNovo] = useState<string | null>(null)                    // nome digitado para "Favoritar esta tela"
  const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null)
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
  // módulo pelo id; tela qualquer ('url:') pelo itemDaUrl, com o nome que a pessoa deu
  const resolver = (id: string): ItemAtalho | null => (ehFavUrl(id) ? itemDaUrl(id, pref.nomes?.[id]) : porId.get(id) ?? null)
  const peso = useMemo(() => (rotasServ?.length ? pesoPorItem(rotasServ, itens) : usoLocal), [rotasServ, itens, usoLocal])
  const ids = idsDoTopo(itens, pref, peso, id => !!itemDaUrl(id))
  const visiveis = ids.map(resolver).filter((i): i is ItemAtalho => !!i)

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
  // Telas de dentro dos módulos: só aparecem buscando (são ~200)
  const telasAchadas = q.length < 2 ? [] : telas
    .filter(t => !pref.favoritos.includes(t.id) && semAc(`${t.name} ${t.area} ${(t.sinonimos || []).join(' ')}`).includes(q))
    .sort((a, b) => a.curto.localeCompare(b.curto, 'pt-BR'))
    .slice(0, 25)

  const abrirJanela = () => {
    setAberto(a => {
      if (!a) { try { setAtual(paginaAtual()) } catch { setAtual(null) } setNomeNovo(null); setEditando(null) }
      return !a
    })
  }
  // "Favoritar esta tela": em Mais usados, passa para Favoritos (começando com o que está no topo)
  const favoritarAtual = (nome: string) => {
    if (!atual) return
    const base: PrefAtalhos = pref.modo === 'favoritos' ? pref
      : { ...pref, modo: 'favoritos', favoritos: pref.favoritos.length ? pref.favoritos : idsDoTopo(itens, PREF_PADRAO, peso) }
    if (base.favoritos.includes(atual.id)) { salvar(base); setNomeNovo(null); return }
    if (base.favoritos.length >= MAX_FAVORITOS) { setErro(`No máximo ${MAX_FAVORITOS} favoritos: tire um para pôr este.`); return }
    let p = alternarFavorito(base, atual.id)
    if (ehFavUrl(atual.id) && nome.trim() && nome.trim() !== atual.nome) p = renomearFavorito(p, atual.id, nome)
    salvar(p); setNomeNovo(null)
  }
  const atualJaFavorito = !!atual && pref.favoritos.includes(atual.id)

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
        <button type="button" onClick={abrirJanela} style={btnIcone} aria-expanded={aberto}
          title={pref.modo === 'favoritos' ? 'Atalhos: seus favoritos (clique para mudar)' : 'Atalhos: os mais usados (clique para mudar ou escolher favoritos)'}>
          <Star size={17} fill={pref.modo === 'favoritos' ? '#f59e0b' : 'none'} />
        </button>
        {aberto && (
          <div role="dialog" aria-label="Atalhos do topo" style={{
            position: 'absolute', top: 46, left: 0, zIndex: 9500, width: 340, maxHeight: '70vh', overflow: 'auto',
            background: 'var(--portal-card-bg, var(--portal-header-bg))', color: 'var(--portal-text)',
            border: '1px solid var(--portal-border)', borderRadius: 12, boxShadow: '0 12px 32px rgba(0,0,0,.18)', padding: 12,
          }}>
            <div style={{ fontWeight: 600, fontSize: 'var(--fs-sm)', marginBottom: 8 }}>Atalhos do topo</div>
            {atual && (
              <div style={{ marginBottom: 10, padding: 8, borderRadius: 10, border: '1px dashed var(--portal-border)' }}>
                {atualJaFavorito ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 40, fontSize: 'var(--fs-sm)' }}>
                    <Star size={15} fill="var(--c-warning)" style={{ color: 'var(--c-warning)', flex: 'none' }} />
                    <span style={{ flex: 1 }}>Esta tela já está nos favoritos</span>
                    <button type="button" style={{ ...mini, width: 'auto', padding: '0 10px', minHeight: 40, fontSize: 'var(--fs-xs)' }}
                      onClick={() => salvar(alternarFavorito(pref, atual.id))}>Tirar</button>
                  </div>
                ) : nomeNovo === null ? (
                  <button type="button" onClick={() => (ehFavUrl(atual.id) ? setNomeNovo(atual.nome) : favoritarAtual(''))}
                    disabled={pref.favoritos.length >= MAX_FAVORITOS && pref.modo === 'favoritos'}
                    title={`Guarda o endereço exato desta tela${ehFavUrl(atual.id) ? ` (${hrefDoFav(atual.id)})` : ''}`}
                    style={{ ...linha, width: '100%', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)', textAlign: 'left' }}>
                    <Star size={15} style={{ color: 'var(--c-warning)', flex: 'none' }} />
                    <span style={{ flex: 1 }}>Favoritar esta tela <span style={{ color: 'var(--portal-text-secondary)' }}>· {atual.nome}</span></span>
                  </button>
                ) : (
                  <form onSubmit={e => { e.preventDefault(); favoritarAtual(nomeNovo) }} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-secondary)' }}>Nome no topo</label>
                    <input autoFocus value={nomeNovo} maxLength={MAX_NOME} onChange={e => setNomeNovo(e.target.value)}
                      style={{ minHeight: 40, padding: '0 10px', borderRadius: 8, border: '1px solid var(--portal-border)', background: 'transparent', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)' }} />
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      <button type="button" onClick={() => setNomeNovo(null)} style={{ ...mini, width: 'auto', padding: '0 12px', minHeight: 40, fontSize: 'var(--fs-sm)' }}>Cancelar</button>
                      <button type="submit" style={{ minHeight: 40, padding: '0 14px', border: 0, borderRadius: 8, background: 'var(--c-warning-bg)', color: 'var(--c-warning-fg)', fontSize: 'var(--fs-sm)', fontWeight: 600, cursor: 'pointer' }}>Favoritar</button>
                    </div>
                  </form>
                )}
              </div>
            )}
            <div style={{ display: 'flex', gap: 4, padding: 3, borderRadius: 10, background: 'var(--portal-bg-secondary)', marginBottom: 10 }}>
              {([['usados', 'Mais usados'], ['favoritos', 'Favoritos']] as [ModoAtalhos, string][]).map(([m, rot]) => (
                <button key={m} type="button" onClick={() => trocarModo(m)} style={{
                  flex: 1, minHeight: 40, border: 0, borderRadius: 8, cursor: 'pointer', fontSize: 'var(--fs-sm)',
                  background: pref.modo === m ? 'var(--portal-header-bg)' : 'transparent',
                  color: pref.modo === m ? 'var(--portal-text)' : 'var(--portal-text-secondary)',
                  fontWeight: pref.modo === m ? 600 : 400, boxShadow: pref.modo === m ? '0 1px 3px var(--portal-shadow)' : 'none',
                }}>{rot}</button>
              ))}
            </div>

            {pref.modo === 'usados' ? (
              <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-secondary)', lineHeight: 1.45 }}>
                O topo mostra as telas que você mais abriu nos últimos 30 dias (os últimos 7 dias contam em dobro). Muda sozinho conforme o uso.
                <br />Prefere escolher? Clique em <b>Favoritos</b>.
              </div>
            ) : (
              <>
                <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-secondary)', marginBottom: 6 }}>
                  Seus favoritos ({pref.favoritos.length}/{MAX_FAVORITOS}) — aparecem nesta ordem, os que couberem.
                </div>
                {pref.favoritos.length === 0 && <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-secondary)', padding: '6px 8px' }}>Nenhum ainda. Escolha abaixo.</div>}
                {pref.favoritos.map((id, i) => {
                  const it = resolver(id)
                  // tela que a pessoa não abre mais: fica na lista, apagada, para poder tirar
                  if (!it && !ehFavUrl(id)) return null
                  if (editando?.id === id) return (
                    <form key={id} onSubmit={e => { e.preventDefault(); salvar(renomearFavorito(pref, id, editando.nome)); setEditando(null) }}
                      style={{ ...linha, background: 'var(--portal-bg-secondary)', marginBottom: 3 }}>
                      <input autoFocus value={editando.nome} maxLength={MAX_NOME} onChange={e => setEditando({ id, nome: e.target.value })}
                        placeholder="Vazio = nome automático"
                        style={{ flex: 1, minWidth: 0, minHeight: 34, padding: '0 8px', borderRadius: 6, border: '1px solid var(--portal-border)', background: 'transparent', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)' }} />
                      <button type="submit" style={mini} title="Salvar nome"><Check size={16} /></button>
                      <button type="button" style={mini} onClick={() => setEditando(null)} title="Cancelar"><X size={15} /></button>
                    </form>
                  )
                  return (
                    <div key={id} style={{ ...linha, background: 'var(--portal-bg-secondary)', marginBottom: 3, opacity: it ? 1 : 0.55 }}
                      title={it ? (ehFavUrl(id) ? hrefDoFav(id) : it.name) : 'Você não tem mais acesso a esta tela'}>
                      <span style={{ display: 'flex', color: it?.cor }}>{it?.icon ?? <Star size={18} />}</span>
                      <span style={{ flex: 1, fontSize: 'var(--fs-sm)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {it ? it.curto : `${pref.nomes?.[id] || hrefDoFav(id)} (sem acesso)`}
                      </span>
                      {it && ehFavUrl(id) && (
                        <button type="button" style={mini} onClick={() => setEditando({ id, nome: pref.nomes?.[id] || it.curto })} title="Mudar o nome"><Pencil size={14} /></button>
                      )}
                      <button type="button" style={{ ...mini, opacity: i === 0 ? 0.3 : 1 }} disabled={i === 0} onClick={() => salvar(moverFavorito(pref, id, -1))} title="Mais para a esquerda"><ChevronLeft size={16} /></button>
                      <button type="button" style={{ ...mini, opacity: i === pref.favoritos.length - 1 ? 0.3 : 1 }} disabled={i === pref.favoritos.length - 1} onClick={() => salvar(moverFavorito(pref, id, 1))} title="Mais para a direita"><ChevronRight size={16} /></button>
                      <button type="button" style={mini} onClick={() => salvar(alternarFavorito(pref, id))} title="Tirar dos favoritos"><X size={15} /></button>
                    </div>
                  )
                })}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '10px 0 6px', padding: '0 10px', minHeight: 40, borderRadius: 8, border: '1px solid var(--portal-border)' }}>
                  <Search size={14} style={{ color: 'var(--portal-text-secondary)' }} />
                  <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Procurar módulo ou tela (ex.: vencidos)"
                    style={{ flex: 1, border: 0, outline: 'none', background: 'transparent', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)' }} />
                </div>
                {disponiveis.map(it => (
                  <button key={it.id} type="button" disabled={pref.favoritos.length >= MAX_FAVORITOS}
                    onClick={() => salvar(alternarFavorito(pref, it.id))}
                    style={{ ...linha, width: '100%', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--portal-text)', textAlign: 'left', fontSize: 'var(--fs-sm)' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--portal-bg-secondary)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                    title={pref.favoritos.length >= MAX_FAVORITOS ? `No máximo ${MAX_FAVORITOS}` : 'Adicionar aos favoritos'}>
                    <span style={{ display: 'flex', color: it.cor }}>{it.icon}</span>
                    <span style={{ flex: 1 }}>{it.curto}</span>
                    <Star size={14} style={{ color: 'var(--portal-text-secondary)' }} />
                  </button>
                ))}
                {telasAchadas.length > 0 && (
                  <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--portal-text-secondary)', margin: '8px 8px 2px' }}>Telas dentro dos módulos</div>
                )}
                {telasAchadas.map(t => (
                  <button key={t.id} type="button" disabled={pref.favoritos.length >= MAX_FAVORITOS}
                    onClick={() => salvar(alternarFavorito(pref, t.id))}
                    style={{ ...linha, width: '100%', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--portal-text)', textAlign: 'left', fontSize: 'var(--fs-sm)' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--portal-bg-secondary)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                    title={pref.favoritos.length >= MAX_FAVORITOS ? `No máximo ${MAX_FAVORITOS}` : `Adicionar aos favoritos (${hrefDoFav(t.id)})`}>
                    <span style={{ display: 'flex', color: t.cor }}>{t.icon}</span>
                    <span style={{ flex: 1, minWidth: 0, padding: '4px 0' }}>
                      {t.curto}
                      <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--portal-text-secondary)' }}>{t.area}</span>
                    </span>
                    <Star size={14} style={{ color: 'var(--portal-text-secondary)' }} />
                  </button>
                ))}
                {q.length >= 2 && disponiveis.length === 0 && telasAchadas.length === 0 && (
                  <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-secondary)', padding: '6px 8px' }}>Nada com esse nome. Abra a tela e use “Favoritar esta tela”.</div>
                )}
              </>
            )}
            {erro && <div style={{ marginTop: 8, fontSize: 'var(--fs-xs)', color: '#b45309' }}>{erro}</div>}
          </div>
        )}
      </div>

      {/* Só aparecem os que CABEM: faixa de uma linha, a quebra fica escondida. */}
      {mostrarFaixa && visiveis.length > 0 && (
        <div className="topbar-atalhos" style={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', flex: 1, minWidth: 0, height: 38, overflow: 'hidden' }}>
          {visiveis.map(item => {
            // tela favorita: só acende no endereço exato; módulo: em qualquer tela dele
            const caminho = item.href.split(/[?#]/)[0]
            const ativo = ehFavUrl(item.id) ? pathname === caminho : (pathname === item.href || pathname.startsWith(item.href + '/'))
            const cor = item.cor
            return (
              <Link key={item.id} href={item.href}
                title={`${item.name} — ${pref.modo === 'favoritos' ? 'seu favorito' : 'um dos seus mais usados'}`}
                style={{
                  display: 'flex', alignItems: 'center', gap: 7, flex: 'none', height: 38, boxSizing: 'border-box',
                  padding: '0 13px', borderRadius: 10, textDecoration: 'none',
                  background: ativo ? `${cor}18` : 'transparent',
                  color: ativo ? cor : 'var(--portal-text-secondary)',
                  fontSize: 'var(--fs-sm)', fontWeight: 400, whiteSpace: 'nowrap', transition: 'background .18s, color .18s',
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
        <button type="button" onClick={() => setAberto(true)} style={{ border: 0, background: 'transparent', color: 'var(--portal-text-secondary)', fontSize: 'var(--fs-sm)', cursor: 'pointer', minHeight: 40 }}>
          Escolher favoritos
        </button>
      )}
    </div>
  )
}
