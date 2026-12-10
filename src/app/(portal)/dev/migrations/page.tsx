'use client'
// =============================================
// DEV → MIGRATIONS DO BANCO
// Quais arquivos de sql/ já estão no banco. O banco não guarda essa lista, então
// cada arquivo é lido e o que ele cria (tabela, coluna, função, view) é procurado
// no banco. Regras em lib/dev/migrations.ts. SÓ Dev.
// =============================================
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePermissoes } from '@/hooks/usePermissoes'
import { useAuth } from '@/hooks/useAuth'
import SemPermissao from '@/components/SemPermissao'
import { fetchAuth } from '@/lib/auth/client'
import { descreverObjeto, type ResultadoArquivo, type SituacaoArquivo } from '@/lib/dev/migrations'
import { Database, RefreshCw, Copy, Check, HelpCircle, Search } from 'lucide-react'

interface Linha extends ResultadoArquivo { resumo: string }

const SITUACOES: { id: SituacaoArquivo; rotulo: string; cor: string; fundo: string; ajuda: string }[] = [
  { id: 'faltando', rotulo: 'Falta aplicar', cor: 'var(--c-danger-fg)', fundo: 'var(--c-danger-bg)', ajuda: 'Nada do que o arquivo cria existe no banco.' },
  { id: 'parcial', rotulo: 'Pela metade', cor: 'var(--c-warning-fg)', fundo: 'var(--c-warning-bg)', ajuda: 'Parte existe, parte não. Pode ser arquivo rodado pela metade ou coisa apagada depois — confira.' },
  { id: 'aplicada', rotulo: 'Aplicada', cor: 'var(--c-success-fg)', fundo: 'var(--c-success-bg)', ajuda: 'Tudo o que o arquivo cria está no banco.' },
  { id: 'sem_conferencia', rotulo: 'Sem como conferir', cor: 'var(--c-text-muted)', fundo: 'var(--c-surface-2)', ajuda: 'Só tem gatilho, índice, política, grant ou INSERT — o banco não mostra isso pela API.' },
  { id: 'nao_aplicar', rotulo: 'Rollback / teste', cor: 'var(--c-text-muted)', fundo: 'var(--c-surface-2)', ajuda: 'Desfazer, teste ou limpeza opcional. Não é para rodar no dia a dia.' },
]
const INFO = Object.fromEntries(SITUACOES.map((s) => [s.id, s])) as Record<SituacaoArquivo, (typeof SITUACOES)[number]>

// Arquivo antigo que não vale mais (tabela abandonada): a pessoa marca e ele sai
// dos pendentes. Guardado só neste navegador.
const CHAVE_IGNORADOS = 'nt.dev.migrations.ignorados'
function lerIgnorados(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(CHAVE_IGNORADOS) || '[]')) } catch { return new Set() }
}

const botao: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-2)', minHeight: 40, padding: '0 var(--sp-3)',
  borderRadius: 8, border: '1px solid var(--c-border)', background: 'var(--c-surface)', color: 'var(--c-text)',
  fontSize: 'var(--fs-sm)', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
}

export default function MigrationsPage() {
  const { userProfile } = useAuth()
  const { isDev, loading: carregandoPerm } = usePermissoes(userProfile?.id)
  const [linhas, setLinhas] = useState<Linha[] | null>(null)
  const [lidoEm, setLidoEm] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [filtro, setFiltro] = useState<SituacaoArquivo | 'pendentes' | 'ignoradas'>('pendentes')
  const [ignorados, setIgnorados] = useState<Set<string>>(new Set())
  useEffect(() => { setIgnorados(lerIgnorados()) }, [])
  const alternarIgnorado = (arquivo: string) => {
    const n = new Set(ignorados)
    if (n.has(arquivo)) n.delete(arquivo); else n.add(arquivo)
    setIgnorados(n)
    try { localStorage.setItem(CHAVE_IGNORADOS, JSON.stringify(Array.from(n))) } catch { /* ignora */ }
  }
  const [busca, setBusca] = useState('')
  const [copiado, setCopiado] = useState<string | null>(null)
  const [ajuda, setAjuda] = useState(false)

  const carregar = useCallback(async (forcar = false) => {
    setCarregando(true); setErro(null)
    try {
      const r = await fetchAuth(`/api/dev/migrations${forcar ? '?forcar=1' : ''}`)
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setLinhas(j.linhas); setLidoEm(j.lidoEm)
    } catch (e) { setErro((e as Error).message) }
    setCarregando(false)
  }, [])

  useEffect(() => { if (isDev) carregar() }, [isDev, carregar])

  const contagem = useMemo(() => {
    const c: Record<string, number> = {}
    for (const l of linhas || []) {
      const k = ignorados.has(l.arquivo) && (l.situacao === 'faltando' || l.situacao === 'parcial') ? 'ignoradas' : l.situacao
      c[k] = (c[k] || 0) + 1
    }
    return c
  }, [linhas, ignorados])

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return (linhas || []).filter((l) => {
      const pend = l.situacao === 'faltando' || l.situacao === 'parcial'
      const ign = pend && ignorados.has(l.arquivo)
      if (filtro === 'ignoradas') { if (!ign) return false }
      else if (filtro === 'pendentes') { if (!pend || ign) return false }
      else if (l.situacao !== filtro || ign) return false
      if (!q) return true
      return l.arquivo.toLowerCase().includes(q) || l.resumo.toLowerCase().includes(q)
        || l.faltam.some((o) => o.nome.toLowerCase().includes(q))
    })
  }, [linhas, filtro, busca, ignorados])

  const copiar = async (arquivo: string) => {
    try {
      const r = await fetchAuth(`/api/dev/migrations?arquivo=${encodeURIComponent(arquivo)}`)
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      await navigator.clipboard.writeText(j.texto)
      setCopiado(arquivo); setTimeout(() => setCopiado(null), 2500)
    } catch (e) { alert(`Não consegui copiar: ${(e as Error).message}`) }
  }

  if (carregandoPerm) return null
  if (!isDev) return <SemPermissao />

  const pendentes = (contagem.faltando || 0) + (contagem.parcial || 0) // ignoradas já ficaram fora da contagem

  return (
    <div style={{ padding: 'var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', color: 'var(--c-text)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--sp-3)' }}>
        <Database size={22} style={{ color: 'var(--c-danger)' }} />
        <h1 style={{ fontSize: 'var(--fs-xl)', margin: 0, flex: '1 1 auto' }}>Migrations do banco</h1>
        <Link href="/dev/envios-email" style={{ ...botao, textDecoration: 'none' }}>Envios de e-mail</Link>
        <button type="button" style={botao} onClick={() => setAjuda((v) => !v)}><HelpCircle size={16} /> Como ler esta tela</button>
        <button type="button" style={botao} onClick={() => carregar(true)} disabled={carregando}>
          <RefreshCw size={16} className={carregando ? 'animate-spin' : undefined} /> Conferir de novo
        </button>
      </div>

      {ajuda && (
        <div style={{ background: 'var(--c-info-bg)', color: 'var(--c-info-fg)', borderRadius: 8, padding: 'var(--sp-3) var(--sp-4)', fontSize: 'var(--fs-sm)', lineHeight: 1.5 }}>
          O banco não guarda quais arquivos de <code>sql/</code> já rodaram. Esta tela lê cada arquivo, separa o que ele
          cria (tabela, coluna, função, view) e procura no banco. Comentários são ignorados. Gatilhos, índices, políticas
          e INSERTs não aparecem pela API, por isso arquivo só com isso fica em &quot;Sem como conferir&quot;.
          Para aplicar: <strong>Copiar SQL</strong> e colar no SQL Editor do Supabase; depois <strong>Conferir de novo</strong>.
          <ul style={{ margin: 'var(--sp-2) 0 0', paddingLeft: 'var(--sp-5)' }}>
            {SITUACOES.map((s) => <li key={s.id}><strong>{s.rotulo}:</strong> {s.ajuda}</li>)}
          </ul>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
        <Chip ativo={filtro === 'pendentes'} onClick={() => setFiltro('pendentes')} cor="var(--c-danger-fg)" fundo="var(--c-danger-bg)">
          Pendentes · {pendentes}
        </Chip>
        {SITUACOES.map((s) => (
          <Chip key={s.id} ativo={filtro === s.id} onClick={() => setFiltro(s.id)} cor={s.cor} fundo={s.fundo}>
            {s.rotulo} · {contagem[s.id] || 0}
          </Chip>
        ))}
        <Chip ativo={filtro === 'ignoradas'} onClick={() => setFiltro('ignoradas')} cor="var(--c-text-muted)" fundo="var(--c-surface-2)">
          Não vale mais · {contagem.ignoradas || 0}
        </Chip>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', border: '1px solid var(--c-border)', borderRadius: 8, padding: '0 var(--sp-3)', background: 'var(--c-surface)', minHeight: 40, maxWidth: 480 }}>
        <Search size={16} style={{ color: 'var(--c-text-muted)' }} />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar arquivo, tabela ou coluna"
          style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: 'var(--c-text)', fontSize: 'var(--fs-sm)', fontFamily: 'inherit' }} />
      </label>

      {erro && <div style={{ background: 'var(--c-danger-bg)', color: 'var(--c-danger-fg)', borderRadius: 8, padding: 'var(--sp-3)' }}>{erro}</div>}
      {!linhas && !erro && <div style={{ color: 'var(--c-text-muted)' }}>Conferindo os arquivos…</div>}
      {lidoEm && <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)' }}>Banco lido às {new Date(lidoEm).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · {linhas?.length || 0} arquivos</div>}

      {linhas && visiveis.length === 0 && (
        <div style={{ color: 'var(--c-text-muted)', padding: 'var(--sp-4) 0' }}>
          {filtro === 'pendentes' ? 'Nenhuma migration pendente. 🎉' : 'Nada neste filtro.'}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
        {visiveis.map((l) => {
          const s = INFO[l.situacao]
          return (
            <div key={l.arquivo} style={{ border: '1px solid var(--c-border)', borderLeft: `4px solid ${s.cor}`, borderRadius: 8, background: 'var(--c-surface)', padding: 'var(--sp-3)', display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
              <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--sp-2)' }}>
                  <code style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, overflowWrap: 'anywhere' }}>{l.arquivo}</code>
                  <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: s.cor, background: s.fundo, borderRadius: 999, padding: '2px var(--sp-2)' }}>{s.rotulo}</span>
                  {l.conferidos > 0 && l.situacao !== 'nao_aplicar' && (
                    <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-text-muted)' }}>{l.ok} de {l.conferidos} no banco</span>
                  )}
                </div>
                {l.resumo && <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--c-text-muted)', marginTop: 'var(--sp-1)', overflowWrap: 'anywhere' }}>{l.resumo}</div>}
                {l.faltam.length > 0 && (
                  <div style={{ fontSize: 'var(--fs-xs)', marginTop: 'var(--sp-2)', overflowWrap: 'anywhere' }}>
                    <strong>Falta no banco:</strong> {l.faltam.slice(0, 8).map(descreverObjeto).join(' · ')}
                    {l.faltam.length > 8 && ` · e mais ${l.faltam.length - 8}`}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
                {(l.situacao === 'faltando' || l.situacao === 'parcial') && (
                  <button type="button" style={botao} onClick={() => alternarIgnorado(l.arquivo)}
                    title="Arquivo antigo que não precisa mais ser aplicado (fica guardado só neste navegador)">
                    {ignorados.has(l.arquivo) ? 'Voltar para pendentes' : 'Não vale mais'}
                  </button>
                )}
                <button type="button" style={botao} onClick={() => copiar(l.arquivo)}>
                  {copiado === l.arquivo ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar SQL</>}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Chip({ ativo, onClick, cor, fundo, children }: { ativo: boolean; onClick: () => void; cor: string; fundo: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      style={{ minHeight: 40, padding: '0 var(--sp-3)', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit',
        fontSize: 'var(--fs-sm)', fontWeight: 700, color: cor, background: fundo,
        border: ativo ? `2px solid ${cor}` : '2px solid transparent' }}>
      {children}
    </button>
  )
}
