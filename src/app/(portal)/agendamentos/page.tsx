'use client'
// Sincronizações & Agendamentos — o agendador do portal (Etapa 2 do plano
// docs/omie-fila-agendador-plano.md): Omie agora, linha do tempo de hoje, lista com
// "rodar agora"/pausar/horário (só Dev), histórico e os crons que ainda estão no GitHub.
// Ver: admin ou Dev. Alterar: só Dev (a rota confere).
import { useCallback, useEffect, useState } from 'react'
import { Clock, RefreshCw, AlertTriangle, Factory, Timer, Table2, History, Github, type LucideIcon } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import SemPermissao from '@/components/SemPermissao'
import { authHeaders } from '@/lib/auth/client'
import OmieAgora from '@/components/agendamentos/OmieAgora'
import LinhaDoTempo from '@/components/agendamentos/LinhaDoTempo'
import TabelaAgendamentos from '@/components/agendamentos/TabelaAgendamentos'
import HistoricoExecucoes from '@/components/agendamentos/HistoricoExecucoes'
import CatalogoGithub from '@/components/agendamentos/CatalogoGithub'
import CasaDeMaquinas from '@/components/agendamentos/CasaDeMaquinas'
import type { Painel } from '@/components/agendamentos/tipos'
import { tempoRelativo } from '@/components/agendamentos/tipos'

// 26/11/2026 (José): a Casa de Máquinas substitui a tela como entrada; as outras abas ficam de apoio.
type Aba = 'casa' | 'hoje' | 'agendamentos' | 'historico' | 'github'
const ABAS: { id: Aba; rotulo: string; Ic: LucideIcon }[] = [
  { id: 'casa', rotulo: 'Casa de Máquinas', Ic: Factory },
  { id: 'hoje', rotulo: 'Linha do dia', Ic: Timer },
  { id: 'agendamentos', rotulo: 'Tabela', Ic: Table2 },
  { id: 'historico', rotulo: 'Histórico completo', Ic: History },
  { id: 'github', rotulo: 'Ainda no GitHub', Ic: Github },
]
// 30/11/2026 (José): estilo New Portal, tela cheia, texto escuro (sem cinza). As abas de apoio (Linha do dia, Tabela…)
// ainda usam estilo inline: a camada .agd-outras escurece o cinza e tira o negrito delas sem mexer em cada uma.
const CHAVE_ABA = 'agendamentos-aba-v2' // v2: todo mundo abre uma vez na Casa de Máquinas

function abaSalva(): Aba {
  try {
    const v = localStorage.getItem(CHAVE_ABA)
    if (v && ABAS.some((a) => a.id === v)) return v as Aba
  } catch { /* sem localStorage */ }
  return 'casa'
}

export default function AgendamentosPage() {
  const { userProfile, loading: loadingAuth } = useAuth()
  const { isAdmin, loading: loadingPerm } = usePermissoes(userProfile?.id)
  const [aba, setAba] = useState<Aba>(abaSalva)
  const [painel, setPainel] = useState<Painel | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  // clicou no nome de uma máquina com problema → abre a ficha dela na Casa de Máquinas
  const [abrir, setAbrir] = useState<{ chave: string; n: number } | null>(null)

  const trocarAba = (a: Aba) => {
    setAba(a)
    try { localStorage.setItem(CHAVE_ABA, a) } catch { /* ok */ }
  }

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const r = await fetch('/api/agendador', { headers: await authHeaders() })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || `Erro ${r.status}`)
      setPainel(d); setErro('')
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setCarregando(false)
    }
  }, [])

  // link do sino: /agendamentos?maquina=<chave> abre a ficha da máquina (ex.: o Inspetor do Portal)
  useEffect(() => {
    try {
      const chave = new URLSearchParams(window.location.search).get('maquina')
      if (chave) { setAba('casa'); setAbrir({ chave, n: Date.now() }) }
    } catch { /* ok */ }
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    carregar()
    const id = setInterval(carregar, 20_000)
    return () => clearInterval(id)
  }, [isAdmin, carregar])

  if (loadingAuth || loadingPerm) return null
  if (userProfile && !isAdmin) return <SemPermissao />

  const batidaHa = painel?.batida?.batida_em ? (Date.now() - new Date(painel.batida.batida_em).getTime()) / 1000 : null
  const agendadorVivo = batidaHa != null && batidaHa < 120
  const falhas = (painel?.agendamentos || []).filter((a) => a.ultima && ['erro', 'interrompida', 'bloqueio'].includes(a.ultima.status))

  return (
    <div className="agd-pg">
      <style>{CSS_AGD}</style>
      {/* abas iguais às da Central de Trabalho (José, 30/11/2026: "deixa essas abas iguais às outras") */}
      <nav className="agd-nav" aria-label="Casa de Máquinas">
        <div className="agd-nav-abas" role="tablist">
          {ABAS.map((a) => (
            <button key={a.id} role="tab" aria-selected={aba === a.id} className={`agd-aba${aba === a.id ? ' on' : ''}`} onClick={() => trocarAba(a.id)}>
              <span className="agd-aba-ic"><a.Ic size={15} /></span><span>{a.rotulo}</span>
            </button>
          ))}
        </div>
        <button className="agd-bt" onClick={carregar} disabled={carregando}>
          <RefreshCw size={15} className={carregando ? 'agd-gira' : ''} />
          {carregando ? 'Atualizando…' : 'Atualizar'}
        </button>
      </nav>

      <div className="agd">
        <header className="agd-topo">
          <span className="agd-ic"><Clock size={22} /></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2>Casa de Máquinas</h2>
            {painel && !painel.migracaoFaltando && (
              <span className={`agd-vivo${agendadorVivo ? '' : ' morto'}`}>
                <i />
                {agendadorVivo
                  ? <>Agendador ligado · última volta {tempoRelativo(painel.batida!.batida_em)}{painel.batida?.versao ? ` · versão ${painel.batida.versao}` : ''}</>
                  : <>Agendador sem sinal de vida{painel.batida?.batida_em ? ` desde ${tempoRelativo(painel.batida.batida_em)}` : ''}: os agendamentos do portal não estão rodando</>}
              </span>
            )}
          </div>
        </header>

        {erro && <div className="agd-aviso"><AlertTriangle size={18} /> {erro}</div>}
        {painel?.migracaoFaltando && <div className="agd-aviso"><AlertTriangle size={18} /> {painel.mensagem}</div>}
        {/* na Casa de Máquinas os problemas já aparecem escritos em "Precisa de atenção"; nas outras abas fica este aviso */}
        {aba !== 'casa' && falhas.length > 0 && (
          <div className="agd-falhas">
            <span><i className="agd-ponto" /><b>{falhas.length}</b> com problema na última execução. Toque para ver o erro:</span>
            <div className="agd-chips">
              {falhas.map((a) => (
                <button key={a.chave} onClick={() => { trocarAba('casa'); setAbrir({ chave: a.chave, n: Date.now() }) }} title={a.ultima?.detalhe || ''}>
                  {a.nome}{a.pausado_por ? ' · pausada' : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {painel && <OmieAgora painel={painel} />}

        <div className={aba === 'casa' ? '' : 'agd-outras'}>
          {aba === 'casa' && painel && !painel.migracaoFaltando && <CasaDeMaquinas painel={painel} aoMudar={carregar} abrir={abrir} />}
          {aba === 'hoje' && painel && <LinhaDoTempo hoje={painel.hoje} agendamentos={painel.agendamentos} />}
          {aba === 'agendamentos' && painel && <TabelaAgendamentos agendamentos={painel.agendamentos} podeAlterar={painel.podeAlterar} aoMudar={carregar} />}
          {aba === 'historico' && painel && <HistoricoExecucoes agendamentos={painel.agendamentos} />}
          {aba === 'github' && <CatalogoGithub />}
        </div>
      </div>
    </div>
  )
}

const ambos = (prop: string, v: string) => [`[style*="${prop}:${v}"]`, `[style*="${prop}: ${v}"]`]
const CINZAS = ['#9ca3af', '#6b7280', '#94a3b8', '#64748b', '#4b5563', '#374151'].flatMap((c) => ambos('color', c)).map((x) => `.agd-outras ${x}`).join(',')
const PESADO = ['700', '800', '900'].flatMap((p) => ambos('font-weight', p)).map((x) => `.agd-outras ${x}:not(svg)`).join(',')
const CAIXA = ambos('text-transform', 'uppercase').map((x) => `.agd-outras ${x}`).join(',')

// Branco limpo (como o Marketing): fundo branco, linhas finas, texto quase preto; cor só no sinal.
// A faixa das abas copia a da Central de Trabalho (components/trabalho/visualCentral.ts, .ct-nav/.ct-aba).
const CSS_AGD = `
.agd-pg { --sup: var(--portal-surface, #fefefe); --bd: var(--portal-border, #eaeaec); --tx: var(--portal-text, #111113);
  --suave: color-mix(in srgb, var(--tx) 4%, var(--sup)); color: var(--tx) }
.agd { padding: 20px clamp(12px, 2vw, 28px) 32px; display: grid; gap: 16px }
.agd-gira { animation: agd-gira 1s linear infinite } @keyframes agd-gira { to { transform: rotate(360deg) } }

/* faixa das abas = Central de Trabalho */
.agd-nav { display: flex; align-items: flex-end; gap: 8px; padding: 8px 16px 0; border-bottom: 1px solid var(--bd); background: color-mix(in srgb, #2563eb 4%, var(--portal-bg, #f6f6f6)) }
.agd-nav-abas { display: flex; align-items: flex-end; gap: 2px; flex: 1; min-width: 0; overflow-x: auto }
.agd-aba { display: flex; align-items: center; gap: 8px; padding: 9px 16px 10px; margin-bottom: -1px; border: 1px solid transparent; border-bottom: 0;
  border-radius: 12px 12px 0 0; background: none; font: inherit; font-size: 14px; font-weight: 400; color: var(--portal-text-secondary, #475569); cursor: pointer; white-space: nowrap;
  transition: background .15s, color .15s }
.agd-aba:hover { background: color-mix(in srgb, #2563eb 6%, transparent); color: var(--tx) }
.agd-aba-ic { width: 24px; height: 24px; border-radius: 7px; display: grid; place-items: center; color: #2563eb; background: color-mix(in srgb, #2563eb 9%, transparent) }
.agd-aba.on { background: var(--sup); border-color: var(--bd); color: var(--tx); font-weight: 500 }
.agd-aba.on .agd-aba-ic { background: #2563eb; color: #fefefe }
.agd-bt { align-self: center; margin-bottom: 8px; display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; min-height: 38px; border-radius: 10px; border: 1px solid var(--bd); background: var(--sup);
  color: var(--tx); font: inherit; font-size: 14px; cursor: pointer; transition: border-color .2s; white-space: nowrap }
.agd-bt:hover:not(:disabled) { border-color: var(--tx) }
.agd-bt:disabled { cursor: default; opacity: .8 }
@media (max-width: 700px) { .agd-nav { flex-wrap: wrap; padding: 8px 12px 0 } .agd-nav-abas { flex: 1 1 100%; order: 2 } .agd-bt { margin-left: auto } }

/* cabeçalho */
.agd-ic { width: 46px; height: 46px; border-radius: 12px; display: grid; place-items: center; flex: none; background: var(--suave); border: 1px solid var(--bd) }
.agd-topo { display: flex; align-items: center; gap: 14px; flex-wrap: wrap }
.agd-topo h2 { margin: 0 0 4px; font-size: clamp(22px, 3vw, 28px); font-weight: 600; letter-spacing: -.02em; line-height: 1.15 }
.agd-vivo { display: inline-flex; align-items: center; gap: 8px; font-size: 14px }
.agd-vivo i { width: 9px; height: 9px; border-radius: 50%; background: #16a34a; flex: none; animation: agd-pulsa 1.8s ease-in-out infinite }
.agd-vivo.morto i { background: #dc2626; animation: none }
@keyframes agd-pulsa { 0%,100% { transform: scale(1); opacity: 1 } 50% { transform: scale(1.5); opacity: .5 } }

.agd-aviso { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 14px; background: var(--sup); border: 1px solid var(--bd); font-size: 14px }
.agd-aviso svg { color: #dc2626; flex: none }
.agd-ponto { width: 9px; height: 9px; border-radius: 50%; background: #dc2626; display: inline-block; margin-right: 8px }
.agd-falhas { display: grid; gap: 10px; padding: 14px 16px; border-radius: 16px; background: var(--sup); border: 1px solid var(--bd); font-size: 14px }
.agd-falhas b { font-weight: 600 }
.agd-chips { display: flex; flex-wrap: wrap; gap: 8px }
.agd-chips button { padding: 6px 12px; border-radius: 999px; border: 1px solid var(--bd); background: var(--sup); color: var(--tx); font: inherit; font-size: 13.5px; cursor: pointer; transition: transform .15s, border-color .2s }
.agd-chips button:hover { border-color: var(--tx); transform: translateY(-1px) }

${CINZAS} { color: var(--portal-text, #111113) !important }
${PESADO} { font-weight: 600 !important }
${CAIXA} { text-transform: none !important; letter-spacing: 0 !important }
/* tema escuro: nomes #111111, ok #047857 e erros #b91c1c sumiam no fundo escuro; no claro valem os hex de fallback */
[data-theme="dark"] { --agd-tx: var(--portal-text, #f5f5f5); --agd-ok: var(--portal-green-fg, #34d399); --agd-err: var(--portal-red-fg, #f87171); --agd-campo: var(--portal-bg-secondary, #262626) }
@media (prefers-reduced-motion: reduce) { .agd-pg * { animation: none !important; transition: none !important } }
`
