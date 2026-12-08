'use client'
// Radar de Ocorrências do pós-vendas (José, 16/10/2026) — no MESMO estilo das outras abas
// (cartões e indicadores do ./ui, tema do portal).
//  • Escudos: cada técnico começa o mês com 100 pontos; o anel esvazia com o que vale.
//  • Radar: cada ponto é uma ocorrência — quadrante = categoria, distância do centro = há
//    quanto tempo (centro = agora), tamanho = pontos. A varredura acende os pontos ao passar.
//  • Tribunal: defesas dos técnicos esperando julgamento (aceitar anula os pontos).
//  • Linha do tempo do mês, motivos mais comuns e os últimos 6 meses.
// Atualiza sozinho pelo Realtime (tecnico_ocorrencias / tecnico_justificativas).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useModalMec, abrirModalMec, contagensMec } from './BotoesMecanicos'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { authHeaders } from '@/lib/auth/client'
import { supabase } from '@/lib/supabase'
import { BASE_PONTOS, faixa, type Cat, type HistoricoPessoa, type LinhaEscudo, type OcorrenciaPainel } from '@/lib/mecanicos/ocorrencias-painel'
import { Kpi, Cartao, EstilosCPV, useContador, brl } from './ui'
import TecnicosDoMes from './TecnicosDoMes'
import { useMesGestao } from './useMesGestao'
import CartaLiga, { IconeLiga } from './CartaLiga'
import { useCarreira } from './useCarreira'
import FantasmasMec from './FantasmasMec'
import EquipeCapa from './EquipeCapa'
import { ESTILO_ASSUNTOS } from './PainelTecnicos'
import { AbasAssuntos, useAbaAssunto, type AbaAssunto } from './AbasAssuntos'
import ComissoesAba from './ComissoesAba'
import PodioMeses from './PodioMeses'
import TemparioJanela from './TemparioJanela'
import { LigaJanela, JanelaEmbutida } from './JanelasInfo'
import { AutorizacoesJanela, useAutorizacoes } from './AutorizacoesJanela'
import { PontosPorTecnico, FontesDosPontos } from './TribunalPontos'

// as janelas do topo viraram abas da Equipe (José, 29/10/2026); os técnicos do mês e a caixinha foram para Comissões
const ABAS_EQUIPE_BASE: AbaAssunto[] = [
  { id: 'horas', cor: '#0369a1', ic: 'fa-bullseye', titulo: 'Metas', sub: 'horas e km da equipe no mês', alvos: ['oc-horas'] },
  { id: 'fantasmas', cor: '#be123c', ic: 'fa-ghost', titulo: 'Fantasmas', sub: 'carro × relatório × OS', alvos: ['oc-fantasmas'] },
  { id: 'comissoes', cor: '#047857', ic: 'fa-sack-dollar', titulo: 'Comissões', sub: 'técnicos e escritório', alvos: ['oc-carreira', 'oc-radar'] },
  { id: 'podio', cor: '#b45309', ic: 'fa-trophy', titulo: 'Pódio', sub: 'vencedor de cada mês' },
  // Tribunal e Ocorrências juntos (José, 29/10/2026: "tem que ficar junto, o ocorrência tá horrível para mexer")
  { id: 'tribunal', cor: '#9f1239', ic: 'fa-gavel', titulo: 'Tribunal e ocorrências', sub: 'defesas, pontos e motivos', alvos: ['oc-tribunal', 'oc-pontos'] },
  { id: 'liga', cor: '#475569', ic: 'fa-ranking-star', titulo: 'Liga', sub: 'como funciona' },
  { id: 'tempario', cor: '#0f766e', ic: 'fa-stopwatch', titulo: 'Tempário', sub: 'tempo de cada serviço' },
]
const ABAS_EQUIPE_DIRETOR: AbaAssunto[] = [...ABAS_EQUIPE_BASE.slice(0, 6), { id: 'autorizacoes', cor: '#1d4ed8', ic: 'fa-signature', titulo: 'Autorizações', sub: 'comissões para autorizar' }, ...ABAS_EQUIPE_BASE.slice(6)]

// assuntos da aba Mecânicos, com as bolinhas iguais às do Painel (José, 20/10/2026)
import { patente } from '@/lib/mecanicos/carreira'

interface Resp {
  mes: string
  periodo: { de: string; ate: string }
  ocorrencias: OcorrenciaPainel[]
  linhas: LinhaEscudo[]
  motivos: { rotulo: string; cor: string; qtd: number; pontos: number }[]
  serie: ({ mes: string; qtd: number } & Record<Cat, number>)[]
  pendentes: OcorrenciaPainel[]
  meses?: string[]
  historico?: HistoricoPessoa[]
  podeJulgar: boolean
}

// valor do ponto em R$ — por enquanto só simulação, lembrado neste navegador
const CHAVE_VALOR = 'cpv-valor-ponto'
const lerValor = () => { try { return Number(localStorage.getItem(CHAVE_VALOR)) || 0 } catch { return 0 } }

// cores das categorias = as do catálogo de ocorrências
const COR_CAT: Record<Cat, string> = { os: '#0c63e4', pv: '#7c3aed', rh: '#d97706', frota: '#0d9488', req: '#e11d48', legado: '#71717a' }
const NOME_CAT: Record<Cat, string> = { os: 'OS', pv: 'PV', rh: 'RH', frota: 'Frota', req: 'Requisição', legado: 'Antigas' }
const FAIXA = { ok: '#059669', atencao: '#d97706', critico: '#dc2626' }
const QUAD: Cat[] = ['os', 'pv', 'rh', 'frota'] // sentido horário a partir do topo
const VARREDURA = 6 // segundos por volta
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const TXT = 'var(--portal-text, #0f172a)'
const MUDO = 'var(--portal-text-muted, #64748b)'
const BORDA = 'var(--portal-border, #e5e7eb)'

const nomeMes = (m: string) => { const n = MESES[Number(m.slice(5, 7)) - 1] || ''; return `${n.charAt(0).toUpperCase()}${n.slice(1)} de ${m.slice(0, 4)}` }
const mesCurto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1].slice(0, 3)}/${m.slice(2, 4)}`
const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const hash = (n: number) => { let x = n * 2654435761; x ^= x >>> 13; return Math.abs(x) % 1000 / 1000 }
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
const haQuanto = (iso: string | null) => {
  if (!iso) return ''
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`
}

export default function RadarOcorrencias() {
  const { dados: carreira } = useCarreira()
  const [carta, setCarta] = useState<number | null>(null)
  // o mesmo mês dos Resultados (José, 03/11/2026: não precisa escolher de novo ao entrar na Equipe)
  const [mes] = useMesGestao()
  const [d, setD] = useState<Resp | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [tec, setTec] = useState<string | null>(null)
  const [cat, setCat] = useState<Cat | null>(null)
  const [aberta, setAberta] = useState<OcorrenciaPainel | null>(null)
  // Tribunal e Ocorrências escondidos atrás dos botões do topo (José, 20/10/2026)
  const { modal: ver } = useModalMec()
  useEffect(() => { if (d) contagensMec(d.pendentes.length, d.ocorrencias.length) }, [d])
  useEffect(() => () => abrirModalMec(null), [])
  const [hover, setHover] = useState<{ o: OcorrenciaPainel; x: number; y: number } | null>(null)
  const [julgando, setJulgando] = useState<number | null>(null)
  const [saindo, setSaindo] = useState<Set<number>>(new Set())
  // animação do julgamento: o número sobe no card e o escudo da pessoa treme
  const [efeito, setEfeito] = useState<{ ocId: number; texto: string; ok: boolean } | null>(null)
  const [tremer, setTremer] = useState<string | null>(null)
  const [valorPonto, setValorPonto] = useState(0)
  useEffect(() => { const t = setTimeout(() => setValorPonto(lerValor()), 0); return () => clearTimeout(t) }, [])
  const mudarValor = (v: number) => { setValorPonto(v); try { localStorage.setItem(CHAVE_VALOR, String(v)) } catch { /* sem armazenamento */ } }

  // abre na hora com o último mês guardado no navegador; o servidor também responde com o resultado
  // guardado. `forcar` = refazer a conta (entrou ocorrência/defesa nova ou julgou) — José, 22/10/2026.
  const carregar = useCallback(async (m: string, forcar = false) => {
    if (!forcar) setCarregando(true)
    try {
      const r = await fetch(`/api/mecanicos/ocorrencias-painel?mes=${m}${forcar ? '&forcar=1' : ''}`, { headers: await authHeaders(), cache: 'no-store' })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setD(j); setErro('')
      try { localStorage.setItem(`cpv-ocpainel-${m}`, JSON.stringify(j)) } catch { /* sem espaço: segue sem guardar */ }
    } catch (e) { setErro(e instanceof Error ? e.message : 'Falha') } finally { setCarregando(false) }
  }, [])

  useEffect(() => {
    let vivo = true
    Promise.resolve().then(() => {
      if (!vivo) return
      try { const t = localStorage.getItem(`cpv-ocpainel-${mes}`); if (t) setD(JSON.parse(t) as Resp) } catch { /* nada guardado */ }
      void carregar(mes)
    })
    let t: ReturnType<typeof setTimeout> | null = null
    const recarregar = () => { if (t) clearTimeout(t); t = setTimeout(() => { if (vivo) void carregar(mes, true) }, 800) }
    const canal = supabase.channel(`radar-ocorrencias-${mes}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tecnico_ocorrencias' }, recarregar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tecnico_justificativas' }, recarregar)
      .subscribe()
    return () => { vivo = false; if (t) clearTimeout(t); void supabase.removeChannel(canal) }
  }, [mes, carregar])

  const julgar = async (justificativaId: number, aprovada: boolean, ocId: number) => {
    setJulgando(justificativaId)
    try {
      const r = await fetch('/api/mecanicos/ocorrencias-painel', { method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ justificativaId, aprovada }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      const oc = [...(d?.pendentes || []), ...(d?.ocorrencias || [])].find((o) => o.id === ocId)
      const pts = oc?.pontos || 0
      setAberta(null)
      setEfeito({ ocId, ok: aprovada, texto: aprovada ? `+${pts} pts devolvidos` : `−${pts} pts confirmados${valorPonto ? ` · ${brl(pts * valorPonto)}` : ''}` })
      if (oc) setTremer(oc.tecnico)
      setTimeout(() => setSaindo((s) => new Set(s).add(ocId)), 1100)
      setTimeout(() => { void carregar(mes, true); setSaindo(new Set()); setEfeito(null); setTremer(null) }, 1800)
    } catch (e) { alert(e instanceof Error ? e.message : 'Falha ao julgar') } finally { setJulgando(null) }
  }

  const [buscaOc, setBuscaOc] = useState('')
  const [sitOc, setSitOc] = useState<'todas' | 'valem' | 'julgamento' | 'anuladas'>('todas')
  const filtradas = useMemo(() => {
    const q = buscaOc.trim().toLowerCase()
    return (d?.ocorrencias || []).filter((o) => (!tec || o.tecnico === tec) && (!cat || o.categoria === cat)
      && (sitOc === 'todas' || (sitOc === 'valem' ? o.vale : sitOc === 'anuladas' ? !o.vale : o.defesas.some((x) => x.status === 'pendente')))
      && (!q || `${o.tecnico} ${o.rotulo} ${o.descricao} ${o.idOrdem || ''}`.toLowerCase().includes(q)))
  }, [d, tec, cat, sitOc, buscaOc])
  const tot = useMemo(() => {
    const oc = d?.ocorrencias || []
    return {
      qtd: oc.length,
      pontos: oc.filter((o) => o.vale).reduce((s, o) => s + o.pontos, 0),
      anulados: oc.filter((o) => !o.vale).reduce((s, o) => s + o.pontos, 0),
      pend: d?.pendentes.length || 0,
      auto: oc.filter((o) => o.origem === 'auto').length,
    }
  }, [d])

  // antigas × atuais (totais do mês escolhido, do anterior e média dos anteriores)
  const comp = useMemo(() => {
    const h = d?.historico || [], n = d?.meses?.length || 0
    if (!h.length || n < 2) return null
    const soma = (k: 'qtd' | 'pontos', i: number) => h.reduce((s, x) => s + x[k][i], 0)
    const media = (k: 'qtd' | 'pontos') => Math.round((Array.from({ length: n - 1 }, (_, i) => soma(k, i)).reduce((a, b) => a + b, 0) / (n - 1)) * 10) / 10
    return { qtdAnt: soma('qtd', n - 2), ptsAnt: soma('pontos', n - 2), qtdMedia: media('qtd'), ptsMedia: media('pontos') }
  }, [d])
  const au = useAutorizacoes()
  const abasEquipe = au.diretor || au.abertos.length > 0 ? ABAS_EQUIPE_DIRETOR : ABAS_EQUIPE_BASE
  const [assunto, setAssunto] = useAbaAssunto('equipe', abasEquipe)
  // número em cima da aba: defesas para julgar e comissões para autorizar
  const abasVis = abasEquipe.map((x) => (x.id === 'tribunal' ? { ...x, n: d?.pendentes.length || 0 } : x.id === 'autorizacoes' ? { ...x, n: au.abertos.length } : x))
  // pedido de abrir o Tribunal/Ocorrências (endereço ?janela= ou o Tratorilson) abre a aba
  useEffect(() => { if (ver === 'tribunal' || ver === 'ocorrencias') setAssunto('tribunal') }, [ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const filtro = (tec || cat) && <button type="button" className="rdr-chip" onClick={() => { setCat(null); setTec(null) }}>limpar filtro ✕</button>
  return (
    <div>
      <EstilosCPV />
      <EstilosRadar />
      <style>{ESTILO_ASSUNTOS}</style>
      {carta != null && d && d.linhas.length > 0 && (
        <CartaLiga lista={d.linhas.map((l) => ({ tecnico: l.tecnico, escudo: l, carreira: carreira?.carreira.find((c) => c.tecnico === l.tecnico) }))}
          inicio={Math.min(carta, d.linhas.length - 1)} nomesCat={NOME_CAT} coresCat={COR_CAT} onFechar={() => setCarta(null)} />
      )}

      {/* barra do mês: navegador de mês + Tribunal e Ocorrências (José, 20/10/2026: "algo profissional") */}
      <div className="rdr-topo">
      <div className="rdr-tb">
        {/* o mês saiu daqui e foi para o topo do Centro (PeriodoNoTopo, José 04/11/2026) */}
        {carregando && !d && <span className="rdr-carr"><i className="fas fa-circle-notch fa-spin" /> carregando…</span>}
        <span className="rdr-vivo" title={`ao vivo · cada mecânico começa o mês com ${BASE_PONTOS} pontos`}><span className="cpv-pulso" /></span>
      </div>
      {/* 28/10/2026: a barra de assuntos saiu (José: "pode remover esse") */}
      </div>

      {erro && <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--mx-p-red, #fef2f2)', color: 'var(--mx-fg-red, #b91c1c)', marginBottom: 12 }}>{erro}</div>}

      {d && (
        <div className="pt-amb" style={{ display: 'grid', gap: 14 }}>

          {/* técnicos do mês: pódio + cartões com contador vivo; clicar abre a ficha completa
              (José, 19/10/2026: "tira o primeiro e coloca esses dois" — saiu o bloco de Comissões) */}
          {/* caixinha dos técnicos, lida do RH (José, 27/10/2026: "antes de mecânicos do mês") */}
          {/* 28/10/2026: no lugar da caixinha (que virou ícone nos atalhos), a capa das horas e km da equipe toda */}
          {/* 28/10/2026 (José: "espaço em branco, remove"): sem a barra de assuntos os títulos das seções ficavam
              invisíveis (só ela marcava .pt-visto) — a capa e os cartões já se explicam, então os títulos saíram */}
          {/* assuntos em abas fechadas (José, 29/10/2026: "em ambos os lados") */}
          <AbasAssuntos abas={abasVis} atual={assunto} onTroca={setAssunto} />
          {assunto === 'horas' && <div id="oc-horas" className="aa-conteudo"><EquipeCapa mes={mes} /></div>}
          {assunto === 'comissoes' && <div className="aa-conteudo"><ComissoesAba tecnicosDoMes={<div id="oc-carreira"><span id="oc-radar" /><TecnicosDoMes /></div>} /></div>}
          {assunto === 'podio' && <div className="aa-conteudo"><PodioMeses /></div>}
          {assunto === 'liga' && <div className="aa-conteudo"><JanelaEmbutida><LigaJanela /></JanelaEmbutida></div>}
          {assunto === 'autorizacoes' && <div className="aa-conteudo"><JanelaEmbutida><AutorizacoesJanela /></JanelaEmbutida></div>}
          {assunto === 'tempario' && <div className="aa-conteudo"><JanelaEmbutida><TemparioJanela onFechar={() => setAssunto('horas')} /></JanelaEmbutida></div>}

          {/* horas e km fantasmas: carro × relatório × OS × tempário (José, 20/10/2026) */}
          {assunto === 'fantasmas' && <div id="oc-fantasmas" className="aa-conteudo"><FantasmasMec mes={mes} /></div>}

          {/* Tribunal e ocorrências ficam atrás dos botões do topo (José, 20/10/2026) */}
          <div id="oc-tribunal" />
          {assunto === 'tribunal' && (
            <JanelaMec titulo="Tribunal e ocorrências" sub={`${d.pendentes.length ? `${d.pendentes.length} defesa(s) para julgar · ` : ''}${d.ocorrencias.length} ocorrência(s) · ${nomeMes(mes)}`} ic="fa-gavel" cor="#9f1239">
            {/* de cara, quantos pontos cada técnico perdeu; clicar mostra o que mais tirou e o que fazer (José, 04/11/2026) */}
            <PontosPorTecnico ocorrencias={d.ocorrencias} linhas={d.linhas} podeJulgar={d.podeJulgar} julgando={julgando} onJulgar={julgar} onAbrir={setAberta} onRecarregar={() => void carregar(mes, true)} />
            {d.pendentes.length === 0 ? <p className="oc-nada"><i className="fas fa-circle-check" /> Nenhuma defesa esperando julgamento.</p> : (
            <Cartao titulo={<>Defesas para julgar <span className="rdr-badge">{d.pendentes.length}</span></>} atraso={0}>
              {(
                <div style={{ display: 'grid', gap: 10, maxHeight: 460, overflowY: 'auto', paddingRight: 4 }}>
                  {d.pendentes.map((o, i) => {
                    const def = o.defesas.find((x) => x.status === 'pendente')!
                    return (
                      <div key={o.id} className={`rdr-caso ${saindo.has(o.id) ? 'rdr-sai' : ''}`} style={{ animationDelay: `${i * 60}ms`, borderLeftColor: COR_CAT[o.categoria], position: 'relative' }}>
                        {efeito?.ocId === o.id && <div className={`rdr-efeito ${efeito.ok ? 'rdr-efeito-ok' : ''}`}>{efeito.texto}</div>}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar nome={o.tecnico} cor={COR_CAT[o.categoria]} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: 14, color: TXT }}>{o.tecnico}</div>
                            <div style={{ fontSize: 12, color: MUDO }}>{o.rotulo} · {br(o.data)}{o.idOrdem ? ` · ${o.idOrdem}` : ''}</div>
                          </div>
                          <span className="rdr-pts">−{o.pontos}</span>
                        </div>
                        <div className="rdr-fala">“{def.texto || 'sem texto'}”<span style={{ display: 'block', fontSize: 11, color: MUDO, marginTop: 4, fontStyle: 'normal' }}>defesa enviada {haQuanto(def.criadaEm)}{def.anexos.length ? ` · ${def.anexos.length} anexo(s)` : ''}</span></div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button type="button" className="rdr-btn" onClick={() => setAberta(o)}><i className="fas fa-eye" /> Ver tudo</button>
                          {d.podeJulgar && <>
                            <button type="button" className="rdr-btn rdr-ok" disabled={julgando != null} onClick={() => julgar(def.id, true, o.id)}><i className="fas fa-check" /> Aceitar · anula {o.pontos} pts</button>
                            <button type="button" className="rdr-btn rdr-nao" disabled={julgando != null} onClick={() => julgar(def.id, false, o.id)}><i className="fas fa-xmark" /> Recusar</button>
                          </>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Cartao>
            )}
          <div id="oc-pontos" />
            {/* ocorrências em lista larga, com busca e filtros à vista (antes: caixinha de 460 px com rolagem própria) */}
            <section className="oc-sec" id="oc-lista">
              <div className="oc-filtros">
                <div className="oc-busca"><i className="fas fa-magnifying-glass" /><input value={buscaOc} onChange={(ev) => setBuscaOc(ev.target.value)} placeholder="buscar técnico, motivo ou OS" /></div>
                <select value={tec || ''} onChange={(ev) => setTec(ev.target.value || null)} aria-label="Técnico">
                  <option value="">Todos os técnicos</option>
                  {[...new Set(d.ocorrencias.map((o) => o.tecnico))].sort().map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <div className="oc-pilulas">
                  {([['todas', 'Todas'], ['valem', 'Valendo'], ['julgamento', 'Em julgamento'], ['anuladas', 'Anuladas']] as const).map(([k, r]) => (
                    <button key={k} type="button" className={sitOc === k ? 'on' : ''} onClick={() => setSitOc(k)}>{r}</button>
                  ))}
                </div>
              </div>
              <div className="oc-cats">
                <button type="button" className={!cat ? 'on' : ''} onClick={() => setCat(null)}>Todas as áreas</button>
                {(Object.keys(NOME_CAT) as Cat[]).filter((c) => d.ocorrencias.some((o) => o.categoria === c)).map((c) => (
                  <button key={c} type="button" className={cat === c ? 'on' : ''} style={{ '--c': COR_CAT[c] } as React.CSSProperties} onClick={() => setCat(cat === c ? null : c)}><i />{NOME_CAT[c]}</button>
                ))}
                <span className="oc-conta">{filtradas.length} de {d.ocorrencias.length} · <b>−{filtradas.filter((o) => o.vale).reduce((a, o) => a + o.pontos, 0)} pts</b>{(tec || cat || sitOc !== 'todas' || buscaOc) && <button type="button" className="oc-limpa" onClick={() => { setTec(null); setCat(null); setSitOc('todas'); setBuscaOc('') }}>limpar ✕</button>}</span>
              </div>
              {filtradas.length === 0 ? <Vazio icone="fa-face-smile" texto="Nenhuma ocorrência neste filtro." /> : (
                <div className="oc-tab">
                  <div className="oc-l cab"><span>Data</span><span>Técnico</span><span>O que aconteceu</span><span>Área</span><span>Situação</span><span className="n">Pontos</span></div>
                  {filtradas.map((o) => {
                    const julg = o.defesas.some((x) => x.status === 'pendente')
                    return (
                      <button key={o.id} type="button" className={`oc-l ${o.vale ? '' : 'anulada'}`} onClick={() => setAberta(o)} title="ver tudo, anexos e defesa">
                        <span>{br(o.data)}</span>
                        <span className="oc-tec"><Avatar nome={o.tecnico} cor={COR_CAT[o.categoria]} />{o.tecnico}</span>
                        <span className="oc-o"><b>{o.rotulo}</b><small>{o.idOrdem ? `${o.idOrdem} · ` : ''}{o.origem === 'auto' ? 'automática' : o.criadoPor ? `por ${o.criadoPor}` : 'manual'}</small></span>
                        <span><em className="oc-cat" style={{ '--c': COR_CAT[o.categoria] } as React.CSSProperties}>{NOME_CAT[o.categoria]}</em></span>
                        <span><em className={`oc-st ${julg ? 'julg' : o.vale ? 'vale' : 'anul'}`}>{julg ? 'em julgamento' : o.vale ? 'valendo' : 'anulada'}</em></span>
                        <span className="n"><b>{o.vale ? `−${o.pontos}` : '0'}</b></span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          {/* de onde vem cada ponto: qual robô ou quem lançou (José, 04/11/2026) */}
          <FontesDosPontos ocorrencias={d.ocorrencias} />
          <div className="rdr-duas">
            <Cartao titulo="O que mais tira pontos" atraso={360}>
              {d.motivos.length === 0 ? <Vazio icone="fa-face-smile" texto="Mês limpo até agora." /> : (
                <div style={{ display: 'grid', gap: 9 }}>
                  {d.motivos.slice(0, 8).map((m, i) => {
                    const max = d.motivos[0].pontos || 1
                    return (
                      <div key={m.rotulo + i}>
                        <div style={{ display: 'flex', fontSize: 12.5, marginBottom: 4, color: TXT }}>
                          <span style={{ flex: 1, fontWeight: 700 }}>{m.rotulo}</span>
                          <span style={{ color: MUDO }}>{m.qtd}× · <b style={{ color: 'var(--mx-fg-red, #dc2626)' }}>−{m.pontos}</b></span>
                        </div>
                        <div style={{ height: 8, background: 'var(--portal-bg-secondary, #f1f5f9)', borderRadius: 99, overflow: 'hidden' }}>
                          <div className="rdr-barra" style={{ width: `${(m.pontos / max) * 100}%`, background: m.cor, animationDelay: `${i * 80}ms` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Cartao>
            <Cartao titulo="Pontos descontados · últimos 6 meses" atraso={420}>
              <div style={{ height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={d.serie.map((s) => ({ ...s, rot: mesCurto(s.mes) }))} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                    <XAxis dataKey="rot" tick={{ fontSize: 11.5 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(148,163,184,.12)' }} formatter={(v: number, n: string) => [`−${v} pts`, NOME_CAT[n as Cat] || n]} />
                    {(['os', 'pv', 'rh', 'frota', 'legado'] as Cat[]).map((c, i, arr) => (
                      <Bar key={c} dataKey={c} stackId="p" fill={COR_CAT[c]} radius={i === arr.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]} animationDuration={900} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Cartao>
          </div>
            </JanelaMec>
          )}
        </div>
      )}

      {hover && <Dica o={hover.o} x={hover.x} y={hover.y} />}
      {/* no <body>: abre por cima da janela do técnico (TribunalPontos) */}
      {aberta && createPortal(<Detalhe o={aberta} podeJulgar={!!d?.podeJulgar} julgando={julgando} onJulgar={julgar} onFechar={() => setAberta(null)} />, document.body)}
    </div>
  )
}

// ---------------------------------------------------------------- peças

/** ▲▼ comparando com antes (mais ocorrência = vermelho). */
function Seta({ atual, antes, rotulo }: { atual: number; antes: number; rotulo: string }) {
  const dif = atual - antes
  const cor = dif > 0 ? '#dc2626' : dif < 0 ? '#059669' : MUDO
  return <span><b style={{ color: cor }}>{dif > 0 ? '▲' : dif < 0 ? '▼' : '='} {Math.abs(Math.round(dif))}</b> · {rotulo}</span>
}

function Comparacao({ h, meses, valorPonto, onValor, onFoco, foco }: { h: HistoricoPessoa[]; meses: string[]; valorPonto: number; onValor: (v: number) => void; onFoco: (t: string) => void; foco: string | null }) {
  const n = meses.length
  const max = Math.max(1, ...h.flatMap((x) => x.qtd))
  const visiveis = h.filter((x) => x.qtd.some((v) => v > 0))
  return (
    <Cartao titulo="Antigas × atuais · últimos 6 meses" atraso={330}
      extra={<label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: MUDO }} title="Simulação: quanto os pontos representariam em dinheiro">
        Valor do ponto R$
        <input type="number" min={0} step={1} value={valorPonto || ''} placeholder="0" onChange={(e) => onValor(Math.max(0, Number(e.target.value) || 0))}
          style={{ width: 70, padding: '5px 8px', borderRadius: 8, border: `1px solid ${BORDA}`, fontFamily: 'inherit', fontSize: 13, fontWeight: 800, background: 'var(--portal-bg-card, #fefefe)', color: TXT }} />
      </label>}>
      <div style={{ overflowX: 'auto' }}>
        <table className="rdr-tab">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Pessoa</th>
              <th>Ocorrências por mês</th>
              <th>Média antes</th>
              <th>{mesCurto(meses[n - 1])}</th>
              <th>Variação</th>
              <th>Pontos {mesCurto(meses[n - 1])}</th>
              {valorPonto > 0 && <th>Em R$ (mês)</th>}
              {valorPonto > 0 && <th>Média R$/mês</th>}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((x, i) => {
              const atual = x.qtd[n - 1], ptsAtual = x.pontos[n - 1]
              const dif = atual - x.mediaQtdAntes
              return (
                <tr key={x.tecnico} className="cpv-entra" style={{ animationDelay: `${i * 40}ms`, opacity: foco && foco !== x.tecnico ? .45 : 1, cursor: 'pointer' }} onClick={() => onFoco(x.tecnico)}>
                  <td style={{ textAlign: 'left', fontWeight: 800 }}>{x.tecnico}</td>
                  <td>
                    <div className="rdr-mini">
                      {x.qtd.map((v, j) => (
                        <span key={j} title={`${mesCurto(meses[j])}: ${v} ocorrência(s) · −${x.pontos[j]} pts`}
                          style={{ height: `${Math.max(6, (v / max) * 100)}%`, background: j === n - 1 ? '#0369a1' : v ? '#93c5fd' : 'var(--portal-bg-secondary, #eef2f7)', animationDelay: `${j * 60}ms` }} />
                      ))}
                    </div>
                  </td>
                  <td>{x.mediaQtdAntes.toLocaleString('pt-BR')} <span style={{ color: MUDO, fontSize: 11 }}>(−{x.mediaPontosAntes.toLocaleString('pt-BR')} pts)</span></td>
                  <td style={{ fontWeight: 900 }}>{atual}</td>
                  <td><span className="rdr-var" style={{ color: dif > 0 ? 'var(--mx-fg-red, #dc2626)' : dif < 0 ? '#059669' : MUDO, background: dif > 0 ? 'var(--mx-p-red, #fef2f2)' : dif < 0 ? 'var(--mx-p-green, #ecfdf5)' : 'var(--portal-bg-secondary, #f1f5f9)' }}>{dif > 0 ? '▲' : dif < 0 ? '▼' : '='} {Math.abs(Math.round(dif * 10) / 10).toLocaleString('pt-BR')}</span></td>
                  <td style={{ color: ptsAtual ? 'var(--mx-fg-red, #dc2626)' : MUDO, fontWeight: 800 }}>{ptsAtual ? `−${ptsAtual}` : '0'}</td>
                  {valorPonto > 0 && <td style={{ fontWeight: 800 }}>{brl(ptsAtual * valorPonto)}</td>}
                  {valorPonto > 0 && <td style={{ color: MUDO }}>{brl(x.mediaPontosAntes * valorPonto)}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 11.5, color: MUDO, marginTop: 8 }}>
        Média antes = média dos 5 meses anteriores ao mês escolhido (o mês atual ainda está em andamento). ▲ = mais ocorrências que a média.
        {valorPonto > 0 ? ' Os valores em R$ são simulação — o valor do ponto ainda não foi definido.' : ' Informe um valor do ponto para ver quanto isso representa em R$.'}
      </div>
    </Cartao>
  )
}

function Vazio({ icone, texto }: { icone: string; texto: string }) {
  return <div style={{ textAlign: 'center', padding: '36px 10px', color: MUDO }}><i className={`fas ${icone}`} style={{ fontSize: 26, color: '#059669', opacity: .7 }} /><div style={{ marginTop: 10, fontSize: 13 }}>{texto}</div></div>
}

function Avatar({ nome, cor }: { nome: string; cor: string }) {
  return <span style={{ width: 36, height: 36, borderRadius: '50%', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 13, color: '#fefefe', background: cor }}>{iniciais(nome)}</span>
}

function Escudo({ l, i, nivel, ativo, apagado, treme, onClick }: { l: LinhaEscudo; i: number; nivel?: number; ativo: boolean; apagado: boolean; treme?: boolean; onClick: () => void }) {
  const saldo = useContador(l.saldo, 1300)
  const f = faixa(l.saldo)
  const cor = FAIXA[f]
  const R = 38, C = 2 * Math.PI * R
  const perdido = Math.max(1, l.descontado)
  return (
    <button type="button" onClick={onClick} className={`rdr-escudo cpv-entra ${f === 'critico' ? 'rdr-alerta' : ''} ${treme ? 'rdr-treme' : ''}`}
      style={{ animationDelay: `${i * 45}ms`, opacity: apagado ? .4 : 1, borderColor: ativo ? cor : undefined, boxShadow: ativo ? `0 0 0 2px ${cor}55` : undefined }}>
      <div style={{ position: 'relative', width: 92, height: 92, margin: '0 auto' }}>
        <svg viewBox="0 0 96 96" width="92" height="92" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="48" cy="48" r={R} fill="none" stroke="var(--portal-bg-secondary, #eef2f7)" strokeWidth="7" />
          <circle cx="48" cy="48" r={R} fill="none" stroke={cor} strokeWidth="7" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - saldo / BASE_PONTOS)} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 23, fontWeight: 900, color: cor, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{Math.round(saldo)}</span>
          <span style={{ fontSize: 9.5, color: MUDO, letterSpacing: 1 }}>PONTOS</span>
        </div>
        {l.pendentes > 0 && <span className="rdr-badge" style={{ position: 'absolute', top: -2, right: -6 }} title="defesas aguardando">{l.pendentes}</span>}
        {nivel != null && <span style={{ position: 'absolute', bottom: -4, left: -8 }} className="rdr-liga"><IconeLiga nivel={nivel} tamanho={30} /></span>}
      </div>
      <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 8, color: TXT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.tecnico}</div>
      {nivel != null && <div style={{ fontSize: 11, fontWeight: 900, color: patente(nivel).cor, textTransform: 'uppercase', letterSpacing: .5 }}>{patente(nivel).nome}</div>}
      <div style={{ fontSize: 11, color: MUDO }}>{l.qtd ? `${l.qtd} ocorrência${l.qtd > 1 ? 's' : ''}` : 'sem ocorrências'}</div>
      <div style={{ display: 'flex', height: 4, borderRadius: 99, overflow: 'hidden', marginTop: 7, background: 'var(--portal-bg-secondary, #f1f5f9)' }}>
        {l.descontado > 0 && (Object.keys(l.porCategoria) as Cat[]).filter((c) => l.porCategoria[c] > 0).map((c) => (
          <span key={c} title={`${NOME_CAT[c]}: −${l.porCategoria[c]}`} style={{ width: `${(l.porCategoria[c] / perdido) * 100}%`, background: COR_CAT[c] }} />
        ))}
      </div>
    </button>
  )
}

function Radar({ ocs, periodo, atual, cat, onCat, onHover, onAbrir }: {
  ocs: OcorrenciaPainel[]; periodo: { de: string; ate: string }; atual: boolean; cat: Cat | null
  onCat: (c: Cat) => void; onHover: (h: { o: OcorrenciaPainel; x: number; y: number } | null) => void; onAbrir: (o: OcorrenciaPainel) => void
}) {
  const S = 400, M = S / 2, RMIN = 26, RMAX = 168
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const ref = atual && hoje < periodo.ate ? hoje : periodo.ate
  const span = Math.max(1, diasEntre(periodo.de, ref))
  const pontos = ocs.map((o) => {
    const q = QUAD.indexOf(o.categoria)
    const ang = q >= 0 ? q * 90 + 8 + hash(o.id) * 74 : 315 + hash(o.id) * 40 // antigas no fim do último quadrante
    const r = RMIN + Math.min(1, Math.max(0, diasEntre(o.data, ref) / span)) * (RMAX - RMIN)
    const rad = ((ang - 90) * Math.PI) / 180
    return { o, ang, x: M + r * Math.cos(rad), y: M + r * Math.sin(rad), tam: 4 + Math.min(10, o.pontos) * .55 }
  })
  const porCat = (c: Cat) => ocs.filter((o) => o.categoria === c && o.vale).reduce((s, o) => s + o.pontos, 0)
  const R = RMAX + 8
  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: 440, margin: '0 auto', aspectRatio: '1' }}>
      <svg viewBox={`0 0 ${S} ${S}`} width="100%" height="100%" onMouseLeave={() => onHover(null)}>
        <defs>
          <linearGradient id="rdrVarre" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#0891b2" stopOpacity="0" /><stop offset="100%" stopColor="#0891b2" stopOpacity=".22" /></linearGradient>
        </defs>
        {QUAD.map((c, q) => {
          const a0 = ((q * 90 - 90) * Math.PI) / 180, a1 = (((q + 1) * 90 - 90) * Math.PI) / 180
          const dPath = `M${M},${M} L${M + R * Math.cos(a0)},${M + R * Math.sin(a0)} A${R},${R} 0 0 1 ${M + R * Math.cos(a1)},${M + R * Math.sin(a1)} Z`
          const meio = ((q * 90 + 45 - 90) * Math.PI) / 180
          const apaga = cat && cat !== c
          return (
            <g key={c} style={{ cursor: 'pointer' }} onClick={() => onCat(c)}>
              <path d={dPath} fill={COR_CAT[c]} fillOpacity={cat === c ? .12 : apaga ? .015 : .045} />
              <text x={M + (RMAX + 2) * Math.cos(meio)} y={M + (RMAX + 2) * Math.sin(meio)} fill={COR_CAT[c]} fontSize="13" fontWeight="800" textAnchor="middle" dominantBaseline="middle" opacity={apaga ? .35 : 1}>{NOME_CAT[c].toUpperCase()}</text>
              <text x={M + (RMAX - 16) * Math.cos(meio)} y={M + (RMAX - 16) * Math.sin(meio)} fill="#64748b" fontSize="10.5" textAnchor="middle" dominantBaseline="middle" opacity={apaga ? .35 : 1}>−{porCat(c)}</text>
            </g>
          )
        })}
        {[.25, .5, .75, 1].map((k) => <circle key={k} cx={M} cy={M} r={RMIN + (RMAX - RMIN) * k} fill="none" stroke="#94a3b8" strokeOpacity={k === 1 ? .55 : .3} strokeDasharray={k === 1 ? undefined : '3 5'} />)}
        <line x1={M} y1={M - R} x2={M} y2={M + R} stroke="#94a3b8" strokeOpacity=".3" />
        <line x1={M - R} y1={M} x2={M + R} y2={M} stroke="#94a3b8" strokeOpacity=".3" />
        <g className="rdr-varre" style={{ transformOrigin: `${M}px ${M}px`, animationDuration: `${VARREDURA}s` }}>
          <path d={`M${M},${M} L${M},${M - R} A${R},${R} 0 0 1 ${M + R * Math.sin(Math.PI / 5)},${M - R * Math.cos(Math.PI / 5)} Z`} fill="url(#rdrVarre)" transform={`rotate(-36 ${M} ${M})`} />
          <line x1={M} y1={M} x2={M} y2={M - R} stroke="#0891b2" strokeWidth="1.6" strokeOpacity=".7" />
        </g>
        {pontos.map(({ o, ang, x, y, tam }) => {
          const cor = COR_CAT[o.categoria]
          return (
            <g key={o.id} style={{ cursor: 'pointer' }} onClick={() => onAbrir(o)}
              onMouseEnter={(e) => { const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(); onHover({ o, x: r.left + (x / S) * r.width, y: r.top + (y / S) * r.height }) }}>
              <circle cx={x} cy={y} r={tam + 7} fill="transparent" />
              {o.vale
                ? <circle cx={x} cy={y} r={tam} fill={cor} stroke="#fefefe" strokeWidth="1.5" className="rdr-blip" style={{ animationDelay: `${(ang / 360) * VARREDURA}s`, animationDuration: `${VARREDURA}s`, transformOrigin: `${x}px ${y}px` }} />
                : <circle cx={x} cy={y} r={tam} fill="#fefefe" stroke={cor} strokeOpacity=".7" strokeWidth="1.6" />}
            </g>
          )
        })}
        <circle cx={M} cy={M} r="5" fill="#0891b2" className="rdr-centro" />
      </svg>
    </div>
  )
}

function Dica({ o, x, y }: { o: OcorrenciaPainel; x: number; y: number }) {
  const cor = COR_CAT[o.categoria]
  return (
    <div style={{ position: 'fixed', left: Math.min(x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 280), top: y + 12, zIndex: 9500, pointerEvents: 'none', width: 260, background: 'var(--portal-bg-card, #fefefe)', border: `1px solid ${BORDA}`, borderTop: `3px solid ${cor}`, borderRadius: 12, padding: '10px 12px', boxShadow: '0 12px 30px rgba(15,23,42,.18)', color: TXT }}>
      <div style={{ fontSize: 11, color: cor, fontWeight: 800, letterSpacing: .6 }}>{NOME_CAT[o.categoria].toUpperCase()} · {br(o.data)}</div>
      <div style={{ fontWeight: 800, fontSize: 13.5, marginTop: 2 }}>{o.rotulo}</div>
      <div style={{ fontSize: 12, color: MUDO }}>{o.tecnico} · {o.vale ? <b style={{ color: 'var(--mx-fg-red, #dc2626)' }}>−{o.pontos} pts</b> : 'anulada'}</div>
      {o.descricao && <div style={{ fontSize: 12, marginTop: 6, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{o.descricao}</div>}
    </div>
  )
}

function Detalhe({ o, podeJulgar, julgando, onJulgar, onFechar }: { o: OcorrenciaPainel; podeJulgar: boolean; julgando: number | null; onJulgar: (j: number, a: boolean, oc: number) => void; onFechar: () => void }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onFechar])
  const cor = COR_CAT[o.categoria]
  const pend = o.defesas.find((x) => x.status === 'pendente')
  const mapa = typeof o.detalhes.maps_url === 'string' ? o.detalhes.maps_url : null
  return (
    <div data-oc-detalhe onClick={onFechar} style={{ position: 'fixed', inset: 0, zIndex: 9400, background: 'rgba(15,23,42,.45)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} className="rdr-abre" style={{ width: 'min(640px, 100%)', maxHeight: '90vh', overflowY: 'auto', padding: 22, color: TXT, background: 'var(--portal-bg-card, #fefefe)', borderRadius: 16, borderTop: `4px solid ${cor}`, boxShadow: '0 24px 60px rgba(15,23,42,.3)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <Avatar nome={o.tecnico} cor={cor} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: cor, fontWeight: 800, letterSpacing: .8 }}>{NOME_CAT[o.categoria].toUpperCase()}{o.origem === 'auto' ? ' · AUTOMÁTICA' : ''}</div>
            <div style={{ fontSize: 19, fontWeight: 900 }}>{o.rotulo}</div>
            <div style={{ fontSize: 13, color: MUDO }}>{o.tecnico} · {br(o.data)}/{o.data.slice(0, 4)}{o.idOrdem ? ` · ${o.idOrdem}` : ''}{o.criadoPor ? ` · lançada por ${o.criadoPor}` : ''}</div>
          </div>
          <span className="rdr-pts" style={{ fontSize: 18, opacity: o.vale ? 1 : .4 }}>{o.vale ? `−${o.pontos}` : 'anulada'}</span>
          <button type="button" className="rdr-btn rdr-seta" onClick={onFechar} title="Fechar (Esc)"><i className="fas fa-xmark" /></button>
        </div>
        {o.descricao && <div style={{ marginTop: 14, fontSize: 14, lineHeight: 1.55, background: 'var(--portal-bg-secondary, #f8fafc)', border: `1px solid ${BORDA}`, borderRadius: 12, padding: '12px 14px', whiteSpace: 'pre-wrap' }}>{o.descricao}</div>}
        {(o.anexos.length > 0 || mapa) && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {o.anexos.map((a, i) => a.tipo === 'imagem'
              // eslint-disable-next-line @next/next/no-img-element
              ? <a key={i} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.nome} style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 10, border: `1px solid ${BORDA}` }} /></a>
              : <a key={i} href={a.url} target="_blank" rel="noreferrer" className="rdr-btn"><i className="fas fa-film" /> {a.nome || 'vídeo'}</a>)}
            {mapa && <a href={mapa} target="_blank" rel="noreferrer" className="rdr-btn"><i className="fas fa-location-dot" /> Ver no mapa</a>}
          </div>
        )}
        <div style={{ fontSize: 11.5, letterSpacing: .8, fontWeight: 800, color: MUDO, margin: '18px 0 8px' }}>DEFESA DO TÉCNICO</div>
        {o.defesas.length === 0 ? <div style={{ fontSize: 13, color: MUDO }}>O técnico não mandou defesa.</div> : o.defesas.map((j) => (
          <div key={j.id} className="rdr-fala" style={{ marginBottom: 8 }}>
            “{j.texto}”
            <span style={{ display: 'block', fontSize: 11.5, marginTop: 6, fontStyle: 'normal', fontWeight: 700, color: j.status === 'aprovada' ? '#059669' : j.status === 'recusada' ? 'var(--mx-fg-red, #dc2626)' : '#d97706' }}>
              {j.status === 'pendente' ? `aguardando julgamento · enviada ${haQuanto(j.criadaEm)}` : `${j.status === 'aprovada' ? 'aceita' : 'recusada'}${j.avaliadoPor ? ` por ${j.avaliadoPor}` : ''}${j.dataAvaliacao ? ` em ${br(j.dataAvaliacao.slice(0, 10))}` : ''}`}
            </span>
            {j.anexos.length > 0 && <span style={{ display: 'flex', gap: 6, marginTop: 6, fontStyle: 'normal' }}>{j.anexos.map((a, i) => <a key={i} href={a.url} target="_blank" rel="noreferrer" style={{ color: 'var(--mx-fg-blue, #0369a1)', fontSize: 12 }}>📎 {a.nome || 'anexo'}</a>)}</span>}
          </div>
        ))}
        {pend && podeJulgar && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button type="button" className="rdr-btn rdr-ok" disabled={julgando != null} onClick={() => onJulgar(pend.id, true, o.id)}><i className="fas fa-check" /> Aceitar defesa · anula {o.pontos} pts</button>
            <button type="button" className="rdr-btn rdr-nao" disabled={julgando != null} onClick={() => onJulgar(pend.id, false, o.id)}><i className="fas fa-xmark" /> Recusar · pontos continuam</button>
          </div>
        )}
      </div>
    </div>
  )
}

function EstilosRadar() {
  return (
    <style>{`
      .rdr-topo { position: relative; z-index: 30; display: flex; gap: 10px; align-items: stretch; margin-bottom: 14px } .rdr-topo .pt-atalhos { position: static; margin: 0; flex: 1; min-width: 0 }
      .rdr-tb { flex: none; display: flex; align-items: center; gap: 8px; padding: 4px 10px 4px 4px; border-radius: 99px; background: var(--portal-bg-card, #fefefe); border: 1px solid var(--portal-border, #e2e8f0); box-shadow: 0 1px 2px rgba(15,23,42,.04), 0 6px 18px rgba(15,23,42,.05) }
      .rdr-mes { display: inline-flex; align-items: center; gap: 2px; background: transparent; border-radius: 99px; padding: 0 }
      .rdr-mes button { width: 30px; height: 30px; border-radius: 50%; border: none; background: transparent; color: var(--mx-t2, #334155); cursor: pointer; transition: all .2s } .rdr-mes button:hover:not(:disabled) { background: var(--mx-bg0, #fefefe); color: var(--mx-fg-violet, #6d28d9); box-shadow: 0 1px 4px rgba(15,23,42,.1) } .rdr-mes button:disabled { opacity: .3; cursor: default }
      .rdr-mes span { min-width: 140px; text-align: center; font-size: 14px; font-weight: 600; color: var(--portal-text, #0f172a) } .rdr-mes span i { color: var(--mx-fg-violet, #6d28d9); font-size: 12.5px; margin-right: 4px }
      .rdr-hoje { border: 1px solid var(--portal-border, #e2e8f0); background: var(--mx-bg0, #fefefe); border-radius: 99px; padding: 5px 10px; font-family: inherit; font-size: 12.5px; font-weight: 800; color: var(--mx-fg-violet, #6d28d9); cursor: pointer }
      .rdr-div { width: 1px; height: 30px; background: var(--portal-border, #e2e8f0) }
      .rdr-abre { display: inline-flex; gap: 8px; flex-wrap: wrap }
      .rdr-abre button { --cc: #6d28d9; display: inline-flex; gap: 10px; align-items: center; border: 1px solid var(--portal-border, #e2e8f0); background: var(--mx-bg0, #fefefe); color: var(--portal-text, #0f172a); border-radius: 12px; padding: 6px 12px 6px 6px; font-family: inherit; text-align: left; cursor: pointer; transition: border-color .2s, box-shadow .2s, background .2s }
      .rdr-abre button.trib { --cc: #b45309 }
      .rdr-abre button:hover { border-color: color-mix(in srgb, var(--cc) 40%, transparent); box-shadow: 0 4px 12px rgba(15,23,42,.07) }
      .rdr-abre button.on { background: color-mix(in srgb, var(--cc) 8%, var(--mx-bg0, #fefefe)); border-color: color-mix(in srgb, var(--cc) 45%, transparent); box-shadow: inset 0 -3px 0 var(--cc) }
      .rdr-abre-ic { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: color-mix(in srgb, var(--cc) 12%, transparent); color: var(--cc); font-size: 14px; transition: all .2s } .rdr-abre button.on .rdr-abre-ic { background: var(--cc); color: #fefefe }
      .rdr-abre-t { display: grid; line-height: 1.15 } .rdr-abre-t b { font-size: 13.5px; font-weight: 900 } .rdr-abre-t small { font-size: 11.5px; font-weight: 600; color: ${MUDO} }
      .rdr-abre-n { min-width: 22px; height: 22px; border-radius: 99px; display: grid; place-items: center; padding: 0 6px; font-size: 12px; font-weight: 900; color: #fefefe; background: #f59e0b; box-shadow: 0 0 0 3px #fef3c7 }
      .rdr-abre-seta { font-size: 11px; color: ${MUDO}; transition: transform .3s } .rdr-abre-seta.gira { transform: rotate(180deg) }
      .rdr-carr { font-size: 12.5px; color: ${MUDO} }
      .rdr-vivo { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; color: ${MUDO} } .rdr-vivo .cpv-pulso { width: 8px; height: 8px; border-radius: 50%; background: #16a34a }
      @media (max-width: 900px) { .rdr-topo { flex-wrap: wrap } .rdr-div { display: none } .rdr-vivo { margin-left: 0 } .rdr-mes span { min-width: 130px } }
      .rdr-painel { animation: rdrAbre .35s cubic-bezier(.2,.9,.3,1) both } @keyframes rdrAbre { from { opacity: 0; transform: translateY(-8px) } }
      .rdr-duas { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 14px }
      @media (max-width: 1000px) { .rdr-duas { grid-template-columns: 1fr } }
      .rdr-btn { display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--portal-border, #e2e8f0); background: var(--portal-bg-card, #fefefe); color: var(--portal-text, #334155); border-radius: 10px; padding: 7px 12px; font-weight: 700; font-size: 12.5px; cursor: pointer; font-family: inherit; text-decoration: none; transition: border-color .15s, box-shadow .15s, transform .1s }
      .rdr-btn:hover:not(:disabled) { border-color: #0891b2; box-shadow: 0 2px 10px rgba(8,145,178,.18) }
      .rdr-btn:active:not(:disabled) { transform: scale(.97) }
      .rdr-btn:disabled { opacity: .4; cursor: default }
      .rdr-seta { width: 34px; height: 34px; padding: 0; justify-content: center }
      .rdr-ok { border-color: var(--mx-pb-green, #a7f3d0); color: var(--mx-fg-green, #047857); background: var(--mx-p-green, #ecfdf5) } .rdr-ok:hover:not(:disabled) { border-color: #10b981; box-shadow: 0 2px 10px rgba(16,185,129,.25) }
      .rdr-nao { border-color: var(--mx-pb-red, #fecaca); color: var(--mx-fg-red, #b91c1c); background: var(--mx-p-red, #fef2f2) } .rdr-nao:hover:not(:disabled) { border-color: #ef4444; box-shadow: 0 2px 10px rgba(239,68,68,.22) }
      .rdr-chip { border: 1px solid var(--mx-pb-blue, #bae6fd); background: var(--mx-bg1, #f0f9ff); color: var(--mx-fg-blue, #0369a1); border-radius: 99px; padding: 3px 10px; font-size: 11.5px; cursor: pointer; font-family: inherit; font-weight: 700 }
      .rdr-badge { display: inline-flex; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 99px; align-items: center; justify-content: center; background: #f59e0b; color: #fefefe; font-weight: 900; font-size: 11px; vertical-align: middle; animation: rdrPisca 1.8s ease-in-out infinite }
      @keyframes rdrPisca { 50% { box-shadow: 0 0 0 5px rgba(245,158,11,.18) } }
      .rdr-pts { font-weight: 900; color: var(--mx-fg-red, #dc2626); font-variant-numeric: tabular-nums; white-space: nowrap }
      .rdr-varre { animation-name: rdrGira; animation-timing-function: linear; animation-iteration-count: infinite }
      @keyframes rdrGira { to { transform: rotate(360deg) } }
      .rdr-blip { animation-name: rdrBlip; animation-timing-function: ease-out; animation-iteration-count: infinite }
      @keyframes rdrBlip { 0% { opacity: 1; transform: scale(1.7) } 18% { opacity: 1; transform: scale(1) } 100% { opacity: .55; transform: scale(1) } }
      .rdr-centro { animation: rdrPisca2 2s ease-in-out infinite } @keyframes rdrPisca2 { 50% { opacity: .35 } }
      .rdr-escudo { background: var(--portal-bg-card, #fefefe); border: 1px solid var(--portal-border, #e5e7eb); border-radius: 14px; padding: 12px 10px 10px; cursor: pointer; font-family: inherit; text-align: center; transition: transform .2s, opacity .25s, box-shadow .2s, border-color .2s; min-width: 0 }
      .rdr-escudo:hover { transform: translateY(-3px); box-shadow: 0 8px 18px rgba(15,23,42,.08) }
      .rdr-alerta { animation: cpvEntra .5s cubic-bezier(.2,.8,.2,1) both, rdrAlerta 2.4s ease-in-out .6s infinite }
      @keyframes rdrAlerta { 50% { box-shadow: 0 0 0 3px rgba(220,38,38,.18); border-color: #fca5a5 } }
      .rdr-caso { background: var(--portal-bg-card, #fefefe); border: 1px solid var(--portal-border, #e5e7eb); border-left: 4px solid; border-radius: 12px; padding: 12px; display: grid; gap: 10px; animation: cpvEntra .5s cubic-bezier(.2,.8,.2,1) both; transition: transform .6s cubic-bezier(.6,0,.4,1), opacity .6s }
      .rdr-sai { transform: translateX(110%) !important; opacity: 0 !important }
      .rdr-fala { font-size: 13px; line-height: 1.5; color: var(--portal-text, #334155); background: var(--portal-bg-secondary, #f8fafc); border: 1px dashed var(--portal-border, #cbd5e1); border-radius: 10px; padding: 9px 11px; font-style: italic }
      .rdr-linha { position: relative; display: grid; gap: 2px }
      .rdr-linha::before { content: ''; position: absolute; left: 6px; top: 6px; bottom: 6px; width: 2px; background: var(--portal-border, #e5e7eb) }
      .rdr-evento { display: flex; align-items: center; gap: 10px; width: 100%; background: transparent; border: 1px solid transparent; border-radius: 10px; padding: 8px 8px 8px 0; color: inherit; cursor: pointer; font-family: inherit; font-size: 13px; animation: cpvEntra .45s ease both; transition: background .15s, border-color .15s }
      .rdr-evento:hover { background: var(--portal-bg-secondary, #f8fafc); border-color: var(--portal-border, #e5e7eb) }
      .rdr-no { position: relative; z-index: 1; width: 14px; height: 14px; border-radius: 50%; border: 2px solid; flex-shrink: 0 }
      .rdr-barra { height: 100%; border-radius: 99px; animation: rdrBarra 1s cubic-bezier(.2,.8,.2,1) both; transform-origin: left }
      @keyframes rdrBarra { from { transform: scaleX(0) } to { transform: scaleX(1) } }
      .rdr-tab { width: 100%; border-collapse: collapse; font-size: 13px; color: var(--portal-text, #0f172a) }
      .rdr-tab th { font-size: 11px; text-transform: uppercase; letter-spacing: .4px; color: var(--portal-text-muted, #64748b); font-weight: 800; padding: 6px 8px; border-bottom: 1px solid var(--portal-border, #e5e7eb); text-align: center; white-space: nowrap }
      .rdr-tab td { padding: 8px; border-bottom: 1px solid var(--portal-border, #f1f5f9); text-align: center; white-space: nowrap }
      .rdr-tab tbody tr:hover { background: var(--portal-bg-secondary, #f8fafc) }
      .rdr-mini { display: inline-flex; align-items: flex-end; gap: 3px; height: 26px }
      .rdr-mini span { width: 10px; border-radius: 3px 3px 1px 1px; animation: rdrBarraV .6s cubic-bezier(.2,.8,.2,1) both; transform-origin: bottom }
      @keyframes rdrBarraV { from { transform: scaleY(0) } to { transform: scaleY(1) } }
      .rdr-var { display: inline-block; border-radius: 99px; padding: 2px 9px; font-weight: 900; font-size: 12px }
      .rdr-efeito { position: absolute; right: 14px; top: 8px; z-index: 3; font-weight: 900; font-size: 18px; color: var(--mx-fg-red, #dc2626); pointer-events: none; animation: rdrSobe 1.6s cubic-bezier(.2,.8,.2,1) both; white-space: nowrap; background: var(--portal-bg-card, #fefefe); padding: 2px 8px; border-radius: 8px; box-shadow: 0 4px 14px rgba(15,23,42,.12) }
      .rdr-efeito-ok { color: #059669 }
      @keyframes rdrSobe { 0% { opacity: 0; transform: translateY(14px) scale(.7) } 20% { opacity: 1; transform: translateY(0) scale(1.15) } 70% { opacity: 1; transform: translateY(-10px) scale(1) } 100% { opacity: 0; transform: translateY(-30px) } }
      .rdr-treme { animation: rdrTreme .5s ease-in-out 3 !important; border-color: #fca5a5 !important }
      @keyframes rdrTreme { 0%, 100% { transform: none } 20% { transform: translateX(-5px) rotate(-2deg) } 40% { transform: translateX(5px) rotate(2deg) } 60% { transform: translateX(-3px) } 80% { transform: translateX(3px) } }
      .rdr-abre { animation: rdrAbre .3s cubic-bezier(.2,.8,.2,1) both }
      @keyframes rdrAbre { from { opacity: 0; transform: scale(.94) } to { opacity: 1; transform: none } }
      @media (prefers-reduced-motion: reduce) { .rdr-varre, .rdr-blip, .rdr-alerta, .rdr-badge { animation: none !important } }
/* tema escuro: cores dos hex fixos acima (no claro valem os próprios hex) */
[data-theme="dark"] { --mx-bg0: var(--portal-bg-card, #1a1a1a); --mx-bg1: var(--portal-bg-secondary, #262626); --mx-bg2: #2e2e2e; --mx-bg3: #3a3a3a; --mx-bd: var(--portal-border, #2a2a2a); --mx-t: var(--portal-text, #f5f5f5); --mx-t2: var(--portal-text-secondary, #a3a3a3); --mx-t3: var(--portal-text-muted, #949494); --mx-fg-red: var(--portal-red-fg, #f87171); --mx-p-red: rgb(248 113 113 / .15); --mx-pb-red: rgb(248 113 113 / .35); --mx-fg-orange: #fb923c; --mx-p-orange: rgb(251 146 60 / .15); --mx-pb-orange: rgb(251 146 60 / .35); --mx-fg-amber: var(--portal-amber-fg, #fbbf24); --mx-p-amber: rgb(251 191 36 / .15); --mx-pb-amber: rgb(251 191 36 / .35); --mx-fg-green: var(--portal-green-fg, #34d399); --mx-p-green: rgb(52 211 153 / .15); --mx-pb-green: rgb(52 211 153 / .35); --mx-fg-teal: var(--portal-teal-fg, #2dd4bf); --mx-p-teal: rgb(45 212 191 / .15); --mx-pb-teal: rgb(45 212 191 / .35); --mx-fg-blue: var(--portal-blue-fg, #60a5fa); --mx-p-blue: rgb(96 165 250 / .15); --mx-pb-blue: rgb(96 165 250 / .35); --mx-fg-violet: var(--portal-violet-fg, #a78bfa); --mx-p-violet: rgb(167 139 250 / .15); --mx-pb-violet: rgb(167 139 250 / .35); --mx-fg-pink: var(--portal-pink-fg, #f472b6); --mx-p-pink: rgb(244 114 182 / .15); --mx-pb-pink: rgb(244 114 182 / .35); }

    `}</style>
  )
}

/** Janela do Tribunal e das Ocorrências (abertas pelos botões do topo, ao lado do Pódio — José, 20/10/2026). */
function JanelaMec({ titulo, sub, ic, cor, children }: { titulo: string; sub: string; ic: string; cor: string; children: React.ReactNode }) {
  // virou o conteúdo da aba (Tribunal e Ocorrências) — José, 29/10/2026
  return (
    <div className="jm jm-emb aa-conteudo" style={{ '--jc': cor } as React.CSSProperties}>
      <style>{ESTILO_JM}</style>
      {/* o título saiu (José, 04/11/2026: "remove o título tribunal") — a aba já diz onde está */}
      <div className="jm-corpo" aria-label={`${titulo} · ${sub}`} data-ic={ic}>{children}</div>
    </div>
  )
}
const ESTILO_JM = `
.oc-nada { margin: 0; padding: 10px 14px; border-radius: 12px; background: var(--mx-p-green, #f0fdf4); color: var(--mx-fg-green, #166534); font-size: 13.5px } .oc-nada i { margin-right: 6px }
.oc-sec { display: grid; gap: 12px; background: var(--portal-bg-card, #fefefe); border: 1px solid var(--portal-border, #e2e8f0); border-radius: 16px; padding: 14px 16px }
.oc-filtros { display: flex; gap: 10px; flex-wrap: wrap; align-items: center }
.oc-busca { flex: 1 1 260px; display: flex; align-items: center; gap: 8px; border: 1px solid var(--mx-bd, #cbd5e1); border-radius: 10px; padding: 0 12px; background: var(--mx-bg0, #fefefe) } .oc-busca i { color: #94a3b8 }
.oc-busca input { flex: 1; border: 0; outline: 0; padding: 10px 0; font: inherit; font-size: 14px; background: transparent; color: var(--mx-t, #0f172a) }
.oc-filtros select { border: 1px solid var(--mx-bd, #cbd5e1); border-radius: 10px; padding: 10px 12px; font: inherit; font-size: 14px; background: var(--mx-bg0, #fefefe); color: var(--mx-t, #0f172a) }
.oc-pilulas { display: inline-flex; gap: 2px; padding: 3px; border-radius: 99px; background: var(--mx-bg1, #f1f5f9) }
.oc-pilulas button, .oc-cats button { border: 0; background: transparent; font: inherit; font-size: 13px; padding: 7px 13px; border-radius: 99px; cursor: pointer; color: var(--mx-t2, #475569) }
.oc-pilulas button.on { background: var(--mx-bg0, #fefefe); color: var(--mx-t, #0f172a); font-weight: 600; box-shadow: 0 1px 3px rgba(15,23,42,.14) }
.oc-cats { display: flex; gap: 6px; flex-wrap: wrap; align-items: center }
.oc-cats button { border: 1px solid var(--portal-border, #e2e8f0); display: inline-flex; gap: 6px; align-items: center } .oc-cats button i { width: 9px; height: 9px; border-radius: 50%; background: var(--c) }
.oc-cats button.on { border-color: var(--c, #0f172a); background: color-mix(in srgb, var(--c, #0f172a) 10%, var(--mx-bg0, #fefefe)); color: var(--c, #0f172a); font-weight: 600 }
.oc-conta { margin-left: auto; font-size: 13px; color: var(--mx-t3, #64748b) } .oc-conta b { color: var(--mx-fg-red, #dc2626) }
.oc-limpa { margin-left: 8px; border: 0 !important; color: var(--mx-fg-red, #dc2626) !important; padding: 4px 8px !important }
.oc-tab { display: grid }
.oc-l { display: grid; grid-template-columns: 60px minmax(160px, 1.1fr) minmax(220px, 2fr) 110px 120px 70px; gap: 12px; align-items: center; padding: 10px 8px; border: 0; border-top: 1px solid var(--mx-bd, #f1f5f9); background: transparent; font: inherit; font-size: 13.5px; text-align: left; color: var(--mx-t, #0f172a); cursor: pointer; border-radius: 8px }
.oc-l:hover { background: var(--mx-bg1, #f8fafc) } .oc-l.cab { cursor: default; font-size: 12px; color: var(--mx-t3, #64748b); border-top: 0 } .oc-l.cab:hover { background: transparent }
.oc-l .n { text-align: right } .oc-l .n b { color: var(--mx-fg-red, #dc2626) } .oc-l.anulada .n b { color: #94a3b8 } .oc-l.anulada .oc-o b { text-decoration: line-through; color: var(--mx-t3, #64748b) }
.oc-tec { display: flex; gap: 8px; align-items: center; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.oc-o { display: grid; min-width: 0 } .oc-o b { font-weight: 600 } .oc-o small { font-size: 12px; color: var(--mx-t3, #64748b); white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.oc-cat, .oc-st { font-style: normal; font-size: 12px; padding: 3px 9px; border-radius: 99px; white-space: nowrap }
.oc-cat { background: color-mix(in srgb, var(--c) 12%, var(--mx-bg0, #fefefe)); color: var(--c) }
.oc-st.vale { background: var(--mx-p-red, #fee2e2); color: var(--mx-fg-red, #b91c1c) } .oc-st.julg { background: var(--mx-p-amber, #fef3c7); color: var(--mx-fg-orange, #92400e) } .oc-st.anul { background: var(--mx-bg1, #f1f5f9); color: var(--mx-t3, #64748b) }
@media (max-width: 900px) { .oc-l { grid-template-columns: 50px 1fr 70px } .oc-l > :nth-child(2), .oc-l > :nth-child(4), .oc-l > :nth-child(5) { display: none } .oc-conta { margin-left: 0; width: 100% } }

@keyframes jmFade { from { opacity: 0 } } @keyframes jmSobe { from { opacity: 0; transform: translateY(24px) scale(.97) } }
.jm-fundo { position: fixed; inset: 0; z-index: 9300; background: rgba(15,23,42,.5); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 16px; animation: jmFade .2s both }
.jm { width: min(1180px, 100%); max-height: 92vh; display: flex; flex-direction: column; background: var(--portal-bg, #f8fafc); border-radius: 22px; overflow: hidden; box-shadow: 0 30px 80px rgba(15,23,42,.35); animation: jmSobe .4s cubic-bezier(.2,1.1,.3,1) both }
.jm.jm-emb { width: 100%; max-height: none; box-shadow: none; border: 1px solid var(--portal-border, #e2e8f0); animation: none } .jm-emb .jm-corpo { overflow: visible }
.jm-cab { display: flex; gap: 14px; align-items: center; padding: 16px 20px; background: linear-gradient(120deg, color-mix(in srgb, var(--jc) 10%, var(--mx-bg0, #fefefe)), var(--mx-bg0, #fefefe)); border-bottom: 1px solid var(--portal-border, #e2e8f0) }
.jm-ic { width: 44px; height: 44px; border-radius: 13px; display: grid; place-items: center; font-size: 19px; color: #fefefe; background: var(--jc); box-shadow: 0 6px 16px color-mix(in srgb, var(--jc) 35%, transparent) }
.jm-cab > div { flex: 1; display: grid } .jm-cab b { font-size: 19px; font-weight: 900; color: var(--portal-text, #0f172a) } .jm-cab small { font-size: 13px; color: var(--portal-text-muted, #64748b) }
.jm-cab button { width: 36px; height: 36px; border-radius: 50%; border: none; background: var(--portal-bg, #f1f5f9); color: var(--mx-t2, #334155); font-size: 16px; cursor: pointer } .jm-cab button:hover { background: var(--mx-p-red, #fee2e2); color: var(--mx-fg-red, #dc2626) }
.jm-corpo { flex: 1; overflow: auto; padding: 18px 20px 22px; display: grid; gap: 14px; align-content: start }
/* tema escuro: cores dos hex fixos acima (no claro valem os próprios hex) */
[data-theme="dark"] { --mx-bg0: var(--portal-bg-card, #1a1a1a); --mx-bg1: var(--portal-bg-secondary, #262626); --mx-bg2: #2e2e2e; --mx-bg3: #3a3a3a; --mx-bd: var(--portal-border, #2a2a2a); --mx-t: var(--portal-text, #f5f5f5); --mx-t2: var(--portal-text-secondary, #a3a3a3); --mx-t3: var(--portal-text-muted, #949494); --mx-fg-red: var(--portal-red-fg, #f87171); --mx-p-red: rgb(248 113 113 / .15); --mx-pb-red: rgb(248 113 113 / .35); --mx-fg-orange: #fb923c; --mx-p-orange: rgb(251 146 60 / .15); --mx-pb-orange: rgb(251 146 60 / .35); --mx-fg-amber: var(--portal-amber-fg, #fbbf24); --mx-p-amber: rgb(251 191 36 / .15); --mx-pb-amber: rgb(251 191 36 / .35); --mx-fg-green: var(--portal-green-fg, #34d399); --mx-p-green: rgb(52 211 153 / .15); --mx-pb-green: rgb(52 211 153 / .35); --mx-fg-teal: var(--portal-teal-fg, #2dd4bf); --mx-p-teal: rgb(45 212 191 / .15); --mx-pb-teal: rgb(45 212 191 / .35); --mx-fg-blue: var(--portal-blue-fg, #60a5fa); --mx-p-blue: rgb(96 165 250 / .15); --mx-pb-blue: rgb(96 165 250 / .35); --mx-fg-violet: var(--portal-violet-fg, #a78bfa); --mx-p-violet: rgb(167 139 250 / .15); --mx-pb-violet: rgb(167 139 250 / .35); --mx-fg-pink: var(--portal-pink-fg, #f472b6); --mx-p-pink: rgb(244 114 182 / .15); --mx-pb-pink: rgb(244 114 182 / .35); }
[data-theme="dark"] :is(.oc-cat) { color: color-mix(in srgb, var(--c) 60%, #fff) }

`
