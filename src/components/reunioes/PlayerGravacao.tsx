'use client'
// Player de UMA gravação (uma transmissão, do "Transmitir" ao "Parar") que por dentro são partes de 5 min.
// José, 17/11/2026: "assistir uma atrás da outra e não parecer que são arquivos divididos".
// • Barra de tempo única com a duração total (tempo de cada parte = fim − início gravados).
// • Dois <video>: um toca, o outro já carrega a parte seguinte — a troca é imediata.
// • Arrastar a barra leva para qualquer ponto (abre a parte certa e pula para o segundo dentro dela).
// EDIÇÃO (José, 02/12/2026): o secretário marca trechos para cortar — quantos quiser — e pode desfazer cada um.
// • Assistindo: o player PULA os cortes e a barra mostra o tempo já editado.
// • Editando: mostra o vídeo inteiro + faixa embaixo com os cortes em vermelho. Nada sai do arquivo.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, Volume2, VolumeX, Maximize, Loader2, Scissors, Undo2, Save, X, Rewind, FastForward } from 'lucide-react'
import type { Gravacao } from './AoVivo'
import { corteNoTempo, duracaoEditada, normalizarCortes, paraEditado, paraOriginal, type Corte } from '@/lib/reunioes/gravacoes-regras'

const mmss = (s: number) => {
  const t = Math.max(0, Math.floor(s)); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const ss = t % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`
}

const CSS = `
.pg{position:relative;border-radius:12px;overflow:hidden;background:#0f172a;user-select:none}
.pg video{width:100%;aspect-ratio:16/9;object-fit:contain;display:block;background:#0f172a}
.pg video.escondido{position:absolute;inset:0;opacity:0;pointer-events:none}
.pg-barra{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:10px 12px;background:linear-gradient(transparent,rgba(15,23,42,.85));color:#fefefe;font-size:13px;font-variant-numeric:tabular-nums}
.pg-barra button{display:grid;place-items:center;width:36px;height:36px;border:none;border-radius:9px;background:rgba(255,255,255,.12);color:#fefefe;cursor:pointer;flex:none}
.pg-barra input[type=range]{flex:1;accent-color:#3b82f6;min-width:60px;height:24px;cursor:pointer}
.pg-carregando{position:absolute;inset:0;display:grid;place-items:center;color:#fefefe;pointer-events:none}
.pg:fullscreen{border-radius:0;display:flex;align-items:center}
.pg:fullscreen video{height:100%;aspect-ratio:auto}
.pg-ed{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:12px;border:1px solid var(--portal-border,#e2e8f0);background:var(--portal-bg-secondary,#f8fafc);font-size:13.5px;color:var(--portal-text,#0f172a)}
.pg-faixa{position:relative;height:34px;border-radius:8px;background:#cbd5e1;cursor:pointer;overflow:hidden}
.pg-faixa .c{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(45deg,#dc2626 0 6px,#ef4444 6px 12px)}
.pg-faixa .m{position:absolute;top:0;bottom:0;background:rgba(220,38,38,.3);border-left:2px solid #dc2626}
.pg-faixa .agulha{position:absolute;top:-2px;bottom:-2px;width:3px;margin-left:-1px;background:#0f172a;border-radius:2px}
.pg-bt{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 12px;border-radius:10px;font-size:13px;font-weight:500;cursor:pointer;border:1px solid var(--portal-border,#e2e8f0);background:var(--portal-surface,#fefefe);color:var(--portal-text-secondary,#475569);white-space:nowrap;font-family:inherit}
.pg-bt.cheio{border:none;color:#fefefe;background:var(--c)}
.pg-bt:disabled{opacity:.5;cursor:default}
.pg-lista{display:flex;flex-direction:column;gap:6px}
.pg-lista div{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:10px;background:var(--portal-surface,#fefefe);border:1px solid var(--portal-border,#e2e8f0)}
.pg-lista b{font-weight:500}
`

export default function PlayerGravacao({ partes, linkDe, cortes = [], editar = false, onSalvar, onFecharEdicao }: {
  partes: Gravacao[]
  linkDe: (key: string) => Promise<string>
  /** trechos cortados (salvos): o player pula */
  cortes?: Corte[]
  /** modo edição: mostra tudo e deixa marcar/desfazer cortes */
  editar?: boolean
  onSalvar?: (cortes: Corte[]) => Promise<void>
  onFecharEdicao?: () => void
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const vA = useRef<HTMLVideoElement>(null)
  const vB = useRef<HTMLVideoElement>(null)
  const el = (lado: number) => (lado === 0 ? vA : vB).current
  const [ativo, setAtivo] = useState(0)            // qual dos dois <video> está na tela
  const [idx, setIdx] = useState(0)                // parte que está tocando
  const [urls, setUrls] = useState<string[]>([])
  const [tempo, setTempo] = useState(0)            // segundos desde o começo da gravação (tempo ORIGINAL)
  const [tocando, setTocando] = useState(false)
  const [mudo, setMudo] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const pular = useRef<number | null>(null)        // segundo a pular dentro da parte quando ela abrir

  // duração de cada parte pelos horários gravados (o webm do navegador não traz a duração)
  const dur = useMemo(() => partes.map((g) => Math.max(1, (new Date(g.fim).getTime() - new Date(g.inicio).getTime()) / 1000)), [partes])
  const comeco = useMemo(() => dur.map((_, i) => dur.slice(0, i).reduce((a, b) => a + b, 0)), [dur])
  const total = dur.reduce((a, b) => a + b, 0)

  // ── edição ──
  const salvosTxt = JSON.stringify(cortes)
  const [rasc, setRasc] = useState<Corte[]>(cortes)        // cortes sendo editados (ainda não salvos)
  const [marca, setMarca] = useState<number | null>(null)  // início de um corte marcado, esperando o fim
  const [salvando, setSalvando] = useState(false)
  const [erroEd, setErroEd] = useState('')
  useEffect(() => { setRasc(JSON.parse(salvosTxt)); setMarca(null); setErroEd('') }, [salvosTxt, editar])
  const mudou = JSON.stringify(rasc) !== salvosTxt
  const pulando = editar ? [] : cortes                     // editando, mostra o vídeo inteiro

  useEffect(() => {
    let vivo = true
    Promise.all(partes.map((g) => linkDe(g.key))).then((u) => {
      if (!vivo) return
      setUrls(u)
      // começa já: 1ª parte na tela, 2ª carregando por trás
      const a = vA.current; const b = vB.current
      if (a && u[0]) { a.src = u[0]; void a.play().catch(() => {}) }
      if (b && u[1]) { b.src = u[1]; b.preload = 'auto'; b.load() }
    }).catch(() => {})
    return () => { vivo = false }
  }, [partes, linkDe])

  // põe a parte i no vídeo da tela e a i+1 no de trás
  const carregar = useCallback((i: number, lado: number, segundo = 0, play = true) => {
    const v = el(lado); const outro = el(1 - lado)
    if (!v || !urls[i]) return
    setCarregando(true)
    if (v.src !== urls[i]) { pular.current = segundo; v.src = urls[i] } else { v.currentTime = segundo; pular.current = null }
    if (play) void v.play().catch(() => {})
    if (outro && urls[i + 1] && outro.src !== urls[i + 1]) { outro.src = urls[i + 1]; outro.preload = 'auto'; outro.load() }
    setIdx(i); setAtivo(lado)
  }, [urls])

  const aoTerminar = () => {
    if (idx + 1 >= partes.length) { setTocando(false); return }
    // a próxima já está carregada no vídeo de trás: só troca e toca
    const lado = 1 - ativo; const v = el(lado)
    if (v && v.src === urls[idx + 1]) {
      v.currentTime = 0; void v.play().catch(() => {}); setAtivo(lado); setIdx(idx + 1)
      const outro = el(ativo)
      if (outro && urls[idx + 2]) { outro.src = urls[idx + 2]; outro.preload = 'auto'; outro.load() }
    } else carregar(idx + 1, lado)
  }

  /** Vai para o segundo t do vídeo ORIGINAL. */
  const irPara = (t: number, play?: boolean) => {
    t = Math.max(0, Math.min(total, t))
    let i = comeco.findIndex((c, k) => t >= c && t < c + dur[k]); if (i < 0) i = partes.length - 1
    const dentro = Math.max(0, t - comeco[i])
    setTempo(t)
    if (i === idx) { const v = el(ativo); if (v) { v.currentTime = dentro; if (play) void v.play().catch(() => {}) } }
    else carregar(i, ativo, dentro, play ?? tocando)
  }

  const aoAndar = (t: number) => {
    // assistindo: caiu num corte → pula para o fim dele (ou termina, se o corte vai até o fim)
    const c = corteNoTempo(t, pulando)
    if (c) {
      if (c.fim >= total - 0.5) { el(ativo)?.pause(); setTempo(total) }
      else irPara(c.fim, true)
      return
    }
    setTempo(t)
  }

  const alternar = () => { const v = el(ativo); if (!v) return; if (v.paused) void v.play().catch(() => {}); else v.pause() }
  const telaCheia = () => {
    const c = caixa.current; const v = el(ativo) as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    if (document.fullscreenElement) { void document.exitFullscreen(); return }
    if (c?.requestFullscreen) c.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.())
    else v?.webkitEnterFullscreen?.()
  }

  // barra: assistindo mostra o tempo editado; editando, o original
  const totalBarra = editar ? total : duracaoEditada(total, cortes)
  const tempoBarra = editar ? tempo : paraEditado(tempo, cortes)

  const fecharCorte = () => {
    if (marca == null) return
    const novo = normalizarCortes([...rasc, { ini: Math.min(marca, tempo), fim: Math.max(marca, tempo) }], total)
    if (novo.length === rasc.length && JSON.stringify(novo) === JSON.stringify(rasc)) { setErroEd('O trecho precisa ter pelo menos 1 segundo. Ande o vídeo até o fim do trecho.'); return }
    setRasc(novo); setMarca(null); setErroEd('')
  }
  const salvar = async () => {
    if (!onSalvar) return
    setSalvando(true); setErroEd('')
    try { await onSalvar(rasc) } catch (e) { setErroEd((e as Error).message) } finally { setSalvando(false) }
  }
  const pct = (s: number) => `${(Math.max(0, Math.min(total, s)) / Math.max(1, total)) * 100}%`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="pg" ref={caixa}>
        <style>{CSS}</style>
        {[0, 1].map((lado) => (
          <video key={lado} ref={lado === 0 ? vA : vB} playsInline muted={mudo} preload="auto"
            className={lado === ativo ? '' : 'escondido'}
            onClick={lado === ativo ? alternar : undefined}
            onLoadedMetadata={(e) => { if (lado === ativo && pular.current != null) { e.currentTarget.currentTime = pular.current; pular.current = null } }}
            onCanPlay={() => { if (lado === ativo) setCarregando(false) }}
            onWaiting={() => { if (lado === ativo) setCarregando(true) }}
            onPlay={() => { if (lado === ativo) setTocando(true) }}
            onPause={() => { if (lado === ativo) setTocando(false) }}
            onTimeUpdate={(e) => { if (lado === ativo) aoAndar(comeco[idx] + Math.min(e.currentTarget.currentTime, dur[idx])) }}
            onEnded={() => { if (lado === ativo) aoTerminar() }} />
        ))}
        {carregando && <div className="pg-carregando"><Loader2 size={28} className="fa-spin" /></div>}
        <div className="pg-barra">
          <button onClick={alternar} aria-label={tocando ? 'Pausar' : 'Tocar'}>{tocando ? <Pause size={17} /> : <Play size={17} />}</button>
          <span>{mmss(tempoBarra)} / {mmss(totalBarra)}</span>
          <input type="range" min={0} max={Math.max(1, Math.floor(totalBarra))} step={1} value={Math.floor(tempoBarra)}
            onChange={(e) => { const v = Number(e.target.value); irPara(editar ? v : paraOriginal(v, cortes)) }} aria-label="Tempo da gravação" />
          <button onClick={() => setMudo(!mudo)} aria-label={mudo ? 'Ligar o som' : 'Tirar o som'}>{mudo ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
          <button onClick={telaCheia} aria-label="Tela cheia"><Maximize size={17} /></button>
        </div>
      </div>

      {editar && (
        <div className="pg-ed">
          <b style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 7 }}><Scissors size={15} /> Editar o vídeo</b>
          <span style={{ fontSize: 12.5, color: 'var(--portal-text-muted,#64748b)' }}>
            Ande até onde o trecho começa e clique em <b style={{ fontWeight: 500 }}>Começo do corte</b>. Depois ande até onde ele termina e clique em <b style={{ fontWeight: 500 }}>Fim do corte</b>. Faça quantos cortes quiser e clique em Salvar. Nada é apagado: dá para desfazer depois.
          </span>
          {/* faixa do vídeo inteiro: vermelho = cortado; clique para ir ao ponto */}
          <div className="pg-faixa" title="Clique para ir a esse ponto do vídeo"
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); irPara(((e.clientX - r.left) / r.width) * total) }}>
            {rasc.map((c, i) => <span key={i} className="c" style={{ left: pct(c.ini), width: `calc(${pct(c.fim)} - ${pct(c.ini)})` }} />)}
            {marca != null && <span className="m" style={{ left: pct(Math.min(marca, tempo)), width: `calc(${pct(Math.max(marca, tempo))} - ${pct(Math.min(marca, tempo))})` }} />}
            <span className="agulha" style={{ left: pct(tempo) }} />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="pg-bt" onClick={() => irPara(tempo - 5)} title="Voltar 5 segundos"><Rewind size={14} /> 5 s</button>
            <button className="pg-bt" onClick={() => irPara(tempo + 5)} title="Avançar 5 segundos">5 s <FastForward size={14} /></button>
            <span style={{ fontVariantNumeric: 'tabular-nums', minWidth: 60 }}>{mmss(tempo)}</span>
            {marca == null
              ? <button className="pg-bt cheio" style={{ ['--c' as string]: '#dc2626' }} onClick={() => { setMarca(tempo); setErroEd('') }}><Scissors size={14} /> Começo do corte</button>
              : <>
                <button className="pg-bt cheio" style={{ ['--c' as string]: '#dc2626' }} onClick={fecharCorte}><Scissors size={14} /> Fim do corte (começou em {mmss(marca)})</button>
                <button className="pg-bt" onClick={() => setMarca(null)}>Cancelar</button>
              </>}
          </div>
          {rasc.length > 0 && (
            <div className="pg-lista">
              {rasc.map((c, i) => (
                <div key={`${c.ini}-${c.fim}`}>
                  <b>Corte {i + 1}</b>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{mmss(c.ini)} até {mmss(c.fim)} · {mmss(c.fim - c.ini)}</span>
                  <span style={{ flex: 1 }} />
                  <button className="pg-bt" onClick={() => irPara(Math.max(0, c.ini - 3), true)}><Play size={13} /> Ver</button>
                  <button className="pg-bt" onClick={() => setRasc(rasc.filter((_, k) => k !== i))}><Undo2 size={13} /> Desfazer corte</button>
                </div>
              ))}
            </div>
          )}
          {erroEd && <span style={{ fontSize: 13, color: '#b45309' }}>{erroEd}</span>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--portal-text-muted,#64748b)' }}>
              Vai ficar com <b style={{ fontWeight: 500, color: 'var(--portal-text,#0f172a)' }}>{mmss(duracaoEditada(total, rasc))}</b> (o original tem {mmss(total)})
            </span>
            <span style={{ flex: 1 }} />
            <button className="pg-bt" disabled={!mudou || salvando} onClick={() => { setRasc(JSON.parse(salvosTxt)); setMarca(null) }}><Undo2 size={14} /> Descartar mudanças</button>
            <button className="pg-bt" onClick={() => { if (!mudou || window.confirm('Sair sem salvar os cortes?')) onFecharEdicao?.() }}><X size={14} /> Fechar</button>
            <button className="pg-bt cheio" style={{ ['--c' as string]: '#2563eb' }} disabled={!mudou || salvando} onClick={() => void salvar()}>
              {salvando ? <Loader2 size={14} className="fa-spin" /> : <Save size={14} />} Salvar edição
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
