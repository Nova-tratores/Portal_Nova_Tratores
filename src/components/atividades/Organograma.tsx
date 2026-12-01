'use client'
// Organograma (aba Processos de /atividades): pessoas do portal + RH, ligadas pelo chefe gravado
// em org_pessoas. Três modos: Árvore (chefes lado a lado, equipe sem subordinados em coluna),
// Tarefas (listas do Pós-vendas e do Mariano, por função → pessoa; lista e matriz) e Funções
// (admin diz quem é "Auxiliar Adm 1" etc.). Admin escolhe o chefe na janela da pessoa.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw, X, Crown, EyeOff, Eye, Network, ListChecks, Users, Pencil, Search, ArrowUp, ArrowDown } from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import { montarArvore, contarEquipe, criaCiclo, semAcento, planejarMover, type NoOrg, type PessoaOrg, type VinculoOrg, type PosicaoSoltar } from '@/lib/organograma/arvore'
import { ligarFuncoes, tarefasPorPessoa, funcoesDaPessoa, tarefasSemPessoa, ORIGENS, alternarOrdem, ordenarPor, type Ordem, type TarefaOrg, type LigacaoFuncao } from '@/lib/organograma/tarefas'
import { fichaVazia, nomeDaFicha, tipoPadrao, type FichaFuncao } from '@/lib/organograma/fichas'
import FichaFuncaoJanela from './FichaFuncao'
import { layoutAutomatico, posicoesFinais, ligacoes, caminhoLinha, naGrade, tamanhoPalco, CARTAO_A, type Ponto } from '@/lib/organograma/layout'
import { sugerirFuncoes, type Contagem } from '@/lib/organograma/sugestoes'
import { compararAcessos, NOME_NIVEL_REAL, NOME_SITUACAO, type AcessoPessoa, type Situacao, type TelaMarcada, type TelaOpcao } from '@/lib/organograma/acessos'
import css from './organograma.module.css'

type Resp = {
  pessoas: PessoaOrg[]; vinculos: VinculoOrg[]; migracaoFaltando: boolean; rhConfigurado: boolean; podeEditar: boolean
  tarefas: TarefaOrg[]; funcoes: FichaFuncao[]; tarefasFaltando: boolean; fichasFaltando: boolean; error?: string
  telas: TelaOpcao[]; acessos: Record<string, AcessoPessoa> | null; telasFaltando: boolean
  posicaoFaltando?: boolean
}

const CORES = ['#0369A1', '#B45309', '#047857', '#7C3AED', '#BE185D', '#0891B2', '#DC2626', '#4D7C0F', '#C2410C', '#475569']
function corDe(txt: string | null): string {
  if (!txt) return '#94a3b8'
  let h = 0
  for (const c of semAcento(txt)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return CORES[h % CORES.length]
}
const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
const primeiroNome = (nome: string) => nome.split(/\s+/)[0]

const card: React.CSSProperties = { background: 'var(--portal-bg-card)', borderRadius: '16px', border: '1px solid var(--portal-border)', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }
const titulo: React.CSSProperties = { fontSize: '15px', fontWeight: 800, color: 'var(--portal-text)', margin: '0 0 4px' }
const sub: React.CSSProperties = { fontSize: '12px', color: 'var(--portal-text-muted)', margin: 0 }
const inp: React.CSSProperties = { padding: '8px 12px', borderRadius: '10px', background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)', color: 'var(--portal-text)', fontSize: '13px', fontFamily: 'Inter', outline: 'none' }
const rotuloSecao: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: 'var(--portal-text-muted)', textTransform: 'uppercase', letterSpacing: 1 }

type Ctx = {
  sel: string | null; onSel: (c: string) => void; nTarefas: Map<string, number>
  /** admin com a migration: pode arrastar os cartões */
  arrastar: boolean; arrastando: string | null; setArrastando: (c: string | null) => void
  onSoltar: (pessoa: string, alvo: string, pos: PosicaoSoltar) => void
}
const CtxOrg = createContext<Ctx>({ sel: null, onSel: () => {}, nTarefas: new Map(), arrastar: false, arrastando: null, setArrastando: () => {}, onSoltar: () => {} })

/** Borda de cima/baixo do cartão = ao lado (antes/depois); meio = vira da equipe. */
function posicaoNoCartao(e: React.DragEvent<HTMLElement>): PosicaoSoltar {
  const r = e.currentTarget.getBoundingClientRect()
  const y = (e.clientY - r.top) / r.height
  return y < 0.28 ? 'antes' : y > 0.72 ? 'depois' : 'dentro'
}

function Avatar({ p, tam = 36 }: { p: PessoaOrg; tam?: number }) {
  const [erro, setErro] = useState(false)
  if (p.foto && !erro) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.foto} alt="" className={css.avatar} style={{ width: tam, height: tam, flexBasis: tam }} onError={() => setErro(true)} />
  }
  return <span className={css.avatar} style={{ background: corDe(p.setor), width: tam, height: tam, flexBasis: tam }}>{iniciais(p.nome)}</span>
}

function Cartao({ n, arrastavel = true, altura }: { n: NoOrg; arrastavel?: boolean; altura?: number }) {
  const { sel, onSel, nTarefas, arrastar, arrastando, setArrastando, onSoltar } = useContext(CtxOrg)
  const [sobre, setSobre] = useState<PosicaoSoltar | null>(null)
  const p = n.pessoa
  const equipe = contarEquipe(n)
  const nt = nTarefas.get(p.chave) || 0
  const pode = arrastar && arrastavel
  const alvoValido = pode && !!arrastando && arrastando !== p.chave
  const marca: React.CSSProperties = sobre && alvoValido
    ? sobre === 'dentro' ? { outline: '2.5px dashed #0369a1', outlineOffset: 2 } : { boxShadow: `0 ${sobre === 'antes' ? -5 : 5}px 0 0 #0369a1` }
    : {}
  return (
    <div role="button" tabIndex={0} onClick={() => onSel(p.chave)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel(p.chave) } }}
      draggable={pode}
      onDragStart={pode ? (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.chave); setArrastando(p.chave) } : undefined}
      onDragEnd={pode ? () => { setArrastando(null); setSobre(null) } : undefined}
      onDragOver={alvoValido ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const pos = posicaoNoCartao(e); if (pos !== sobre) setSobre(pos) } : undefined}
      onDragLeave={alvoValido ? () => setSobre(null) : undefined}
      onDrop={alvoValido ? (e) => { e.preventDefault(); const pos = posicaoNoCartao(e); setSobre(null); setArrastando(null); onSoltar(arrastando!, p.chave, pos) } : undefined}
      title={pode ? 'Arraste: solte no meio de alguém para pôr na equipe dele; na borda de cima/baixo para pôr antes/depois' : undefined}
      className={`${css.cartao} ${sel === p.chave ? css.cartaoSel : ''}`}
      style={{ borderTop: `4px solid ${corDe(p.setor)}`, cursor: pode ? 'grab' : 'pointer', opacity: arrastando === p.chave ? 0.45 : 1, ...(altura ? { height: altura, overflow: 'hidden', boxSizing: 'border-box' as const } : {}), ...marca }}>
      <div className={css.topoCartao}>
        <Avatar p={p} />
        <div style={{ minWidth: 0 }}>
          <div className={css.nome}>{p.nome}</div>
          <div className={css.cargo} title={[p.cargo, p.setor].filter(Boolean).join(' · ')}>{p.cargo || p.setor || '—'}</div>
        </div>
      </div>
      {p.cargo && p.setor && <div className={css.linhaInfo}>{p.setor}{p.empresa ? ` · ${p.empresa}` : ''}</div>}
      {p.pratica.length > 0 && <div className={css.linhaInfo} title="Onde mais registrou ações nos últimos 90 dias">Faz: {p.pratica.map(([s]) => s).join(', ')}</div>}
      <div className={css.selos}>
        {nt > 0 && <span className={css.selo} style={{ background: '#ede9fe', color: '#5b21b6' }}>{nt} tarefa{nt > 1 ? 's' : ''}</span>}
        {p.papeis.length > 0 && <span className={css.selo} style={{ background: '#fef3c7', color: '#92400e' }} title={p.papeis.join('\n')}>dono de {p.papeis.length}</span>}
        {equipe > 0 && <span className={css.selo} style={{ background: '#e0f2fe', color: '#075985' }}>equipe {equipe}</span>}
        {p.origem === 'rh' && <span className={css.selo} style={{ background: '#f1f5f9', color: '#475569' }} title="Está no RH, sem login no portal">sem login</span>}
      </div>
    </div>
  )
}

/** Quem tem equipe fica lado a lado; quem não tem ninguém abaixo vai para uma coluna só. */
function Ramo({ n }: { n: NoOrg }) {
  const chefes = n.filhos.filter((f) => f.filhos.length > 0)
  const folhas = n.filhos.filter((f) => f.filhos.length === 0)
  return (
    <li>
      <Cartao n={n} />
      {n.filhos.length > 0 && (
        <ul>
          {chefes.map((f) => <Ramo key={f.pessoa.chave} n={f} />)}
          {folhas.length > 0 && (
            <li>
              <div className={css.pilha}>{folhas.map((f) => <Cartao key={f.pessoa.chave} n={f} />)}</div>
            </li>
          )}
        </ul>
      )}
    </li>
  )
}

/**
 * Modo Livre: cada cartão numa posição da tela (a salva ou a do desenho automático) e as linhas
 * desenhadas por baixo, ligando chefe e pessoa. Admin arrasta (mouse ou dedo) e a posição é salva.
 */
function ArvoreLivre({ raizes, vinculos, editar, onMover }: {
  raizes: NoOrg[]; vinculos: VinculoOrg[]; editar: boolean
  onMover: (pos: Map<string, Ponto>, movido: string) => void
}) {
  const auto = useMemo(() => layoutAutomatico(raizes), [raizes])
  const salvas = useMemo(() => new Map(vinculos.filter((v) => v.pos_x != null && v.pos_y != null).map((v) => [v.pessoa_chave, { x: Number(v.pos_x), y: Number(v.pos_y) }])), [vinculos])
  const base = useMemo(() => posicoesFinais(auto, salvas), [auto, salvas])
  const [arrasto, setArrasto] = useState<{ chave: string; inicio: Ponto; ponteiro: Ponto; agora: Ponto; moveu: boolean } | null>(null)
  const engoliClique = useRef(false)
  const pos = useMemo(() => {
    if (!arrasto?.moveu) return base
    const m = new Map(base)
    m.set(arrasto.chave, arrasto.agora)
    return m
  }, [base, arrasto])
  const nos = useMemo(() => {
    const l: NoOrg[] = []
    const andar = (n: NoOrg) => { l.push(n); n.filhos.forEach(andar) }
    raizes.forEach(andar)
    return l
  }, [raizes])
  const linhas = useMemo(() => ligacoes(raizes), [raizes])
  const palco = tamanhoPalco(pos)

  const soltar = () => {
    if (!arrasto) return
    if (arrasto.moveu) {
      engoliClique.current = true
      setTimeout(() => { engoliClique.current = false }, 0)
      const final = new Map(base)
      final.set(arrasto.chave, naGrade(arrasto.agora))
      onMover(final, arrasto.chave)
    }
    setArrasto(null)
  }

  return (
    <div style={{ position: 'relative', width: palco.largura, height: palco.altura }}>
      <svg width={palco.largura} height={palco.altura} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
        {linhas.map(({ de, para }) => {
          const a = pos.get(de), b = pos.get(para)
          if (!a || !b) return null
          return <path key={`${de}>${para}`} d={caminhoLinha(a, b)} fill="none" stroke="var(--org-linha, #cbd5e1)" strokeWidth={2} strokeLinejoin="round" />
        })}
      </svg>
      {nos.map((n) => {
        const p = pos.get(n.pessoa.chave)
        if (!p) return null
        const meu = arrasto?.chave === n.pessoa.chave
        return (
          <div key={n.pessoa.chave}
            style={{ position: 'absolute', left: p.x, top: p.y, zIndex: meu ? 5 : 1, touchAction: editar ? 'none' : 'auto', cursor: editar ? (meu ? 'grabbing' : 'grab') : 'pointer', transition: meu ? 'none' : 'left .15s, top .15s' }}
            onClickCapture={(e) => { if (engoliClique.current) { e.stopPropagation(); e.preventDefault() } }}
            onPointerDown={editar ? (e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              setArrasto({ chave: n.pessoa.chave, inicio: p, ponteiro: { x: e.clientX, y: e.clientY }, agora: p, moveu: false })
            } : undefined}
            onPointerMove={editar ? (e) => {
              if (!arrasto || arrasto.chave !== n.pessoa.chave) return
              const dx = e.clientX - arrasto.ponteiro.x, dy = e.clientY - arrasto.ponteiro.y
              const moveu = arrasto.moveu || Math.abs(dx) + Math.abs(dy) > 5
              setArrasto({ ...arrasto, moveu, agora: { x: Math.max(0, arrasto.inicio.x + dx), y: Math.max(0, arrasto.inicio.y + dy) } })
            } : undefined}
            onPointerUp={editar ? soltar : undefined}
            onPointerCancel={editar ? () => setArrasto(null) : undefined}>
            <Cartao n={n} arrastavel={false} altura={CARTAO_A} />
          </div>
        )
      })}
    </div>
  )
}

function ChipsFuncao({ funcoes, ligacoes, pessoas }: { funcoes: string[]; ligacoes: Map<string, LigacaoFuncao>; pessoas: Map<string, PessoaOrg> }) {
  if (!funcoes.length) return <span style={{ color: 'var(--portal-text-muted)', fontSize: 12 }}>sem responsável na planilha</span>
  return (
    <>
      {funcoes.map((f) => {
        const ps = ligacoes.get(f)?.pessoas || []
        const nomes = ps.map((c) => pessoas.get(c)?.nome).filter(Boolean) as string[]
        return (
          <span key={f} className={css.chip} style={{ background: nomes.length ? '#e0f2fe' : '#fef3c7', color: nomes.length ? '#075985' : '#92400e' }}
            title={nomes.length ? `${f}: ${nomes.join(', ')}` : `${f}: ninguém definido ainda (aba Funções)`}>
            {f}{nomes.length ? ` · ${nomes.map(primeiroNome).join(', ')}` : ' · ?'}
          </span>
        )
      })}
    </>
  )
}

function Janela({ p, dados, salvando, erro, tarefas, funcoes, vizinhos, onFechar, onSalvar, onMover }: {
  p: PessoaOrg; dados: Resp; salvando: boolean; erro: string; tarefas: TarefaOrg[]; funcoes: string[]
  vizinhos: { antes: string | null; depois: string | null }
  onFechar: () => void; onSalvar: (m: Partial<VinculoOrg>) => Promise<boolean>; onMover: (alvo: string, pos: PosicaoSoltar) => void
}) {
  const v = dados.vinculos.find((x) => x.pessoa_chave === p.chave)
  const chefeAtual = v?.topo ? '__topo' : (v?.gestor_chave || '')
  const [cargo, setCargo] = useState(v?.cargo || '')
  const [chefeSel, setChefeSel] = useState(chefeAtual)
  const [salvo, setSalvo] = useState(false)
  const mudou = chefeSel !== chefeAtual || cargo.trim() !== (v?.cargo || '')
  const nomeDe = (c: string | null | undefined) => dados.pessoas.find((o) => o.chave === c)?.nome || 'alguém'
  // Sobe a corrente de chefes: chega a alguém no topo? Se não, quem é o último sem chefe.
  const corrente = (() => {
    const porChave = new Map(dados.vinculos.map((x) => [x.pessoa_chave, x]))
    const vistos = new Set<string>([p.chave])
    let atual = v?.gestor_chave || null
    let ultimo = p.chave
    while (atual && !vistos.has(atual)) {
      vistos.add(atual); ultimo = atual
      const va = porChave.get(atual)
      if (va?.topo) return { ligado: true, solto: null as string | null }
      atual = va?.gestor_chave || null
    }
    return { ligado: false, solto: ultimo }
  })()
  const salvarTudo = async () => {
    const m: Partial<VinculoOrg> = { cargo: cargo.trim() || null }
    if (chefeSel === '__topo') m.topo = true
    else { m.gestor_chave = chefeSel || null; m.topo = false }
    const ok = await onSalvar(m)
    if (ok) { setSalvo(true); setTimeout(() => setSalvo(false), 2500) }
  }
  const outros = dados.vinculos.filter((x) => x.pessoa_chave !== p.chave)
  const opcoes = dados.pessoas.filter((o) => o.chave !== p.chave && !dados.vinculos.find((x) => x.pessoa_chave === o.chave)?.fora && !criaCiclo(p.chave, o.chave, outros))
  const chefe = v?.gestor_chave ? dados.pessoas.find((o) => o.chave === v.gestor_chave) : null
  const editar = dados.podeEditar && !dados.migracaoFaltando
  const porOrigem = new Map<string, TarefaOrg[]>()
  for (const t of tarefas) porOrigem.set(t.origem, [...(porOrigem.get(t.origem) || []), t])
  return (
    <div onClick={onFechar} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...card, width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', padding: '18px 20px', borderTop: `5px solid ${corDe(p.setor)}` }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
          <Avatar p={p} tam={48} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ ...titulo, margin: 0 }}>{p.nome}</h3>
            <p style={sub}>{[p.cargo, p.setor, p.empresa].filter(Boolean).join(' · ') || 'sem cargo cadastrado'}</p>
            {funcoes.length > 0 && <p style={{ ...sub, marginTop: 2 }}>Função nas listas: <strong style={{ color: 'var(--portal-text)' }}>{funcoes.join(', ')}</strong></p>}
          </div>
          <button onClick={onFechar} aria-label="Fechar" style={{ ...inp, padding: 6, cursor: 'pointer' }}><X size={16} /></button>
        </div>

        <div style={{ fontSize: 13, marginBottom: 12, color: 'var(--portal-text)' }}>
          {v?.topo ? <><Crown size={13} style={{ verticalAlign: -2 }} /> Está no topo do organograma.</> : chefe ? <>Responde a <strong>{chefe.nome}</strong>.</> : <span style={{ color: '#b45309' }}>Ainda sem chefe definido.</span>}
          {chefe && !corrente.ligado && (
            <div style={{ marginTop: 6, fontSize: 12, color: '#b45309', lineHeight: 1.4 }}>
              Ainda aparece em “a posicionar”: {corrente.solto === v?.gestor_chave ? <strong>{chefe.nome}</strong> : <>a corrente para em <strong>{nomeDe(corrente.solto)}</strong>, que</>} ainda não tem chefe.
              Defina a quem {corrente.solto === v?.gestor_chave ? 'ele/ela' : 'essa pessoa'} responde (ou marque “Ninguém: está no topo” em quem dirige a empresa).
            </div>
          )}
        </div>

        {editar && (
          <div style={{ display: 'grid', gap: 10, marginBottom: 14, padding: 12, borderRadius: 12, background: 'var(--portal-bg-secondary)' }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--portal-text)' }}>
              Responde a
              <select value={chefeSel} disabled={salvando} style={{ ...inp, width: '100%', marginTop: 4 }}
                onChange={(e) => { setChefeSel(e.target.value); setSalvo(false) }}>
                <option value="">— escolher —</option>
                <option value="__topo">Ninguém: está no topo</option>
                {opcoes.map((o) => <option key={o.chave} value={o.chave}>{o.nome}{o.setor ? ` (${o.setor})` : ''}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--portal-text)' }}>
              Cargo no organograma <span style={{ fontWeight: 400, color: 'var(--portal-text-muted)' }}>(vazio = o do RH)</span>
              <input value={cargo} maxLength={80} onChange={(e) => { setCargo(e.target.value); setSalvo(false) }} placeholder={p.cargo || 'ex.: Gerente de Pós-venda'} style={{ ...inp, width: '100%', marginTop: 4, boxSizing: 'border-box' }} />
            </label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button disabled={salvando || !mudou} onClick={salvarTudo} style={{ ...inp, cursor: salvando || !mudou ? 'default' : 'pointer', fontWeight: 700, background: '#0369A1', color: '#fff', border: 'none', opacity: salvando || !mudou ? 0.5 : 1, padding: '9px 18px' }}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
              {salvo && <span style={{ fontSize: 12, color: '#047857', fontWeight: 700 }}>Salvo ✓</span>}
              {!salvo && mudou && !salvando && <span style={{ fontSize: 12, color: 'var(--portal-text-muted)' }}>alterações não salvas</span>}
            </div>
            {!v?.fora && (vizinhos.antes || vizinhos.depois) && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, fontWeight: 700, color: 'var(--portal-text)' }}>
                Posição entre os colegas
                <button disabled={salvando || !vizinhos.antes} onClick={() => vizinhos.antes && onMover(vizinhos.antes, 'antes')} style={{ ...inp, minHeight: 40, padding: '6px 12px', cursor: 'pointer', display: 'inline-flex', gap: 4, alignItems: 'center', opacity: vizinhos.antes ? 1 : 0.4 }}><ArrowUp size={14} /> Antes</button>
                <button disabled={salvando || !vizinhos.depois} onClick={() => vizinhos.depois && onMover(vizinhos.depois, 'depois')} style={{ ...inp, minHeight: 40, padding: '6px 12px', cursor: 'pointer', display: 'inline-flex', gap: 4, alignItems: 'center', opacity: vizinhos.depois ? 1 : 0.4 }}><ArrowDown size={14} /> Depois</button>
              </div>
            )}
            <button disabled={salvando} onClick={() => onSalvar({ fora: !v?.fora })} style={{ ...inp, cursor: 'pointer', fontSize: 12, display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
              {v?.fora ? <><Eye size={14} /> Voltar para o organograma</> : <><EyeOff size={14} /> Tirar do organograma (não é da equipe / saiu)</>}
            </button>
            {erro && <div style={{ fontSize: 12, color: '#b91c1c' }}>{erro}</div>}
          </div>
        )}

        <div style={rotuloSecao}>Tarefas ({tarefas.length})</div>
        {tarefas.length === 0 && <p style={{ ...sub, margin: '4px 0 12px' }}>Nenhuma tarefa ligada a esta pessoa. As tarefas chegam pelas funções (aba Funções).</p>}
        {[...porOrigem.entries()].map(([origem, ts]) => (
          <div key={origem} style={{ margin: '6px 0 12px' }}>
            <div style={{ fontSize: 11, color: 'var(--portal-text-muted)', marginBottom: 2 }}>{ORIGENS[origem] || origem}</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--portal-text)' }}>
              {ts.map((t) => (
                <li key={t.id} style={{ padding: '2px 0' }}>
                  {t.acao}
                  {(t.frequencia || t.quando) && <span style={{ color: 'var(--portal-text-muted)', fontSize: 12 }}> — {[t.frequencia, t.quando].filter(Boolean).join(' · ')}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div style={rotuloSecao}>É responsável por (nos módulos)</div>
        <ul style={{ margin: '4px 0 12px', paddingLeft: 18, fontSize: 13, color: 'var(--portal-text)' }}>
          {p.papeis.map((x) => <li key={x}>{x}</li>)}
          {!p.papeis.length && <li style={{ listStyle: 'none', marginLeft: -18, color: 'var(--portal-text-muted)' }}>nada registrado nos módulos</li>}
        </ul>
        <div style={rotuloSecao}>Faz na prática (90 dias)</div>
        <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 13, color: 'var(--portal-text)' }}>
          {p.pratica.map(([s, n]) => <li key={s}>{s}: {n.toLocaleString('pt-BR')} ações</li>)}
          {!p.pratica.length && <li style={{ listStyle: 'none', marginLeft: -18, color: 'var(--portal-text-muted)' }}>sem ações registradas no portal</li>}
        </ul>
      </div>
    </div>
  )
}

/** Cabeçalho que ordena: 1º clique A→Z, 2º Z→A, 3º volta à ordem original. */
function ThOrdem<C extends string>({ coluna, ordem, onOrdem, children }: { coluna: C; ordem: Ordem<C>; onOrdem: (o: Ordem<C>) => void; children: React.ReactNode }) {
  const ativa = ordem?.coluna === coluna
  return (
    <th aria-sort={ativa ? (ordem!.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => onOrdem(alternarOrdem(ordem, coluna))} title="Ordenar A→Z / Z→A"
        style={{ all: 'unset', cursor: 'pointer', font: 'inherit', color: ativa ? '#0369A1' : 'inherit' }}>
        {children} <span style={{ opacity: ativa ? 1 : 0.35, fontSize: 10 }}>{ativa ? (ordem!.dir === 'asc' ? 'A→Z' : 'Z→A') : '↕'}</span>
      </button>
    </th>
  )
}

const COR_SITUACAO: Record<Situacao, { bg: string; fg: string }> = {
  ok: { bg: '#d1fae5', fg: '#065f46' }, falta: { bg: '#fee2e2', fg: '#991b1b' }, falta_editar: { bg: '#fee2e2', fg: '#991b1b' },
  a_mais: { bg: '#fef3c7', fg: '#92400e' }, nao_separa: { bg: '#e2e8f0', fg: '#334155' }, sem_login: { bg: '#e2e8f0', fg: '#334155' },
}

function ChipsTelas({ marcadas, nomes }: { marcadas: TelaMarcada[]; nomes: Map<string, string> }) {
  return <>{marcadas.map((m) => (
    <span key={m.tela} className={css.chip} style={m.nivel === 'editar' ? { background: '#d1fae5', color: '#065f46' } : { background: '#e0f2fe', color: '#075985' }}>
      {nomes.get(m.tela) || m.tela} · {m.nivel === 'editar' ? 'editar' : 'só ver'}
    </span>
  ))}</>
}

/** Janela para marcar as telas de uma tarefa. */
function EditorTelas({ tarefa, telas, onFechar, onSalvo }: { tarefa: TarefaOrg; telas: TelaOpcao[]; onFechar: () => void; onSalvo: (t: TelaMarcada[]) => void }) {
  const [marcadas, setMarcadas] = useState<TelaMarcada[]>(tarefa.telas || [])
  const [busca, setBusca] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const nomes = new Map(telas.map((t) => [t.id, t.nome]))
  const q = semAcento(busca)
  const ja = new Set(marcadas.map((m) => m.tela))
  const opcoes = telas.filter((t) => !ja.has(t.id) && (!q || semAcento(t.nome).includes(q)))
  const salvar = async () => {
    setSalvando(true); setErro('')
    try {
      const r = await fetch('/api/organograma/tarefas', {
        method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ id: tarefa.id, telas: marcadas }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      onSalvo(j.telas)
    } catch (e) { setErro((e as Error).message); setSalvando(false) }
  }
  return (
    <div role="dialog" aria-modal="true" onClick={onFechar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...card, width: 'min(560px, 100%)', maxHeight: '85vh', display: 'flex', flexDirection: 'column', padding: 18, gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <h3 style={titulo}>Telas da tarefa</h3>
            <p style={sub}>{tarefa.acao}. Isto é só um registro: não muda o acesso de ninguém.</p>
          </div>
          <button aria-label="Fechar" onClick={onFechar} style={{ border: 'none', background: 'transparent', color: 'var(--portal-text)', cursor: 'pointer' }}><X size={18} /></button>
        </div>
        {marcadas.map((m) => (
          <div key={m.tela} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--portal-text)' }}>
            <span style={{ flex: 1, fontWeight: 600 }}>{nomes.get(m.tela) || m.tela}</span>
            <select aria-label={`Nível em ${nomes.get(m.tela) || m.tela}`} value={m.nivel} onChange={(e) => setMarcadas(marcadas.map((x) => x.tela === m.tela ? { ...x, nivel: e.target.value as TelaMarcada['nivel'] } : x))} style={{ ...inp, padding: '5px 8px', fontSize: 12 }}>
              <option value="editar">Pode editar</option>
              <option value="ver">Só ver</option>
            </select>
            <button aria-label="Tirar" onClick={() => setMarcadas(marcadas.filter((x) => x.tela !== m.tela))} style={{ border: 'none', background: 'transparent', color: 'var(--portal-text)', cursor: 'pointer' }}><X size={15} /></button>
          </div>
        ))}
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--portal-text-muted)' }} />
          <input aria-label="Buscar tela" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tela…" style={{ ...inp, width: '100%', boxSizing: 'border-box', paddingLeft: 30 }} />
        </div>
        <div style={{ overflow: 'auto', flex: 1, minHeight: 120, border: '1px solid var(--portal-border)', borderRadius: 10 }}>
          {opcoes.map((t) => (
            <button key={t.id} onClick={() => setMarcadas([...marcadas, { tela: t.id, nivel: 'editar' }])} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', border: 'none', borderBottom: '1px solid var(--portal-border)', background: 'transparent', color: 'var(--portal-text)', fontSize: 13, cursor: 'pointer' }}>+ {t.nome}</button>
          ))}
          {!opcoes.length && <p style={{ ...sub, padding: 10 }}>Nenhuma tela encontrada.</p>}
        </div>
        {erro && <p style={{ fontSize: 12, color: '#b91c1c', fontWeight: 700, margin: 0 }}>{erro}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onFechar} style={{ ...inp, cursor: 'pointer' }}>Cancelar</button>
          <button onClick={salvar} disabled={salvando} style={{ ...inp, cursor: 'pointer', background: '#0369A1', color: '#fefefe', border: 'none', fontWeight: 700 }}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </div>
    </div>
  )
}

function VistaAcessos({ dados, porPessoa, pessoa }: { dados: Resp; porPessoa: Map<string, TarefaOrg[]>; pessoa: string }) {
  type Col = 'pessoa' | 'tela' | 'pede' | 'tem' | 'situacao'
  const [ordem, setOrdem] = useState<Ordem<Col>>(null)
  const nomes = new Map(dados.pessoas.map((p) => [p.chave, p.nome]))
  const nomesTela = new Map(dados.telas.map((t) => [t.id, t.nome]))
  const linhas = compararAcessos(porPessoa, dados.telas, dados.acessos || {}).filter((l) => !pessoa || l.pessoa === pessoa)
  const pesoSit: Record<Situacao, number> = { falta: 0, falta_editar: 1, a_mais: 2, nao_separa: 3, sem_login: 4, ok: 5 }
  const valor: Record<Col, (l: typeof linhas[number]) => string> = {
    pessoa: (l) => nomes.get(l.pessoa) || l.pessoa, tela: (l) => nomesTela.get(l.tela) || l.tela,
    pede: (l) => l.pede, tem: (l) => (l.tem ? NOME_NIVEL_REAL[l.tem] : ''), situacao: (l) => NOME_SITUACAO[l.situacao],
  }
  const lista = ordem ? ordenarPor(linhas, valor[ordem.coluna], ordem.dir)
    : [...linhas].sort((a, b) => pesoSit[a.situacao] - pesoSit[b.situacao] || valor.pessoa(a).localeCompare(valor.pessoa(b), 'pt-BR'))
  const th = (c: Col, txt: string) => <ThOrdem coluna={c} ordem={ordem} onOrdem={setOrdem}>{txt}</ThOrdem>
  return (
    <div style={{ ...card, overflow: 'auto', maxHeight: '70vh' }}>
      <table className={css.tabela}>
        <thead><tr>{th('pessoa', 'Pessoa')}{th('tela', 'Tela')}{th('pede', 'Tarefas pedem')}{th('tem', 'Tem hoje')}{th('situacao', 'Situação')}<th>Tarefas</th></tr></thead>
        <tbody>
          {lista.map((l) => (
            <tr key={`${l.pessoa}|${l.tela}`}>
              <td style={{ fontWeight: 600 }}>{nomes.get(l.pessoa) || l.pessoa}</td>
              <td>{nomesTela.get(l.tela) || l.tela}</td>
              <td>{l.pede === 'editar' ? 'Editar' : 'Só ver'}</td>
              <td>{l.tem ? NOME_NIVEL_REAL[l.tem] : '—'}</td>
              <td><span className={css.chip} style={{ background: COR_SITUACAO[l.situacao].bg, color: COR_SITUACAO[l.situacao].fg }}>{NOME_SITUACAO[l.situacao]}</span></td>
              <td style={{ fontSize: 12 }}>{l.tarefas.join(' · ')}</td>
            </tr>
          ))}
          {!lista.length && <tr><td colSpan={6} style={{ color: 'var(--portal-text-muted)' }}>Nenhuma tela marcada ainda. Marque as telas na coluna “Telas” da Lista.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

function VistaTarefas({ dados, ligacoes, porPessoa, onSel, onTelas }: { dados: Resp; ligacoes: LigacaoFuncao[]; porPessoa: Map<string, TarefaOrg[]>; onSel: (c: string) => void; onTelas: (id: number, telas: TelaMarcada[]) => void }) {
  const [origem, setOrigem] = useState('')
  const [pessoa, setPessoa] = useState('')
  const [busca, setBusca] = useState('')
  const [modo, setModo] = useState<'lista' | 'matriz' | 'acessos'>('lista')
  type ColTarefa = 'acao' | 'quem' | 'quando' | 'onde' | 'destinatario' | 'telas'
  const [ordem, setOrdem] = useState<Ordem<ColTarefa>>(null)
  const [editando, setEditando] = useState<TarefaOrg | null>(null)
  const nomesTela = useMemo(() => new Map(dados.telas.map((t) => [t.id, t.nome])), [dados.telas])
  const marcarTelas = dados.podeEditar && !dados.telasFaltando
  const ligMap = useMemo(() => new Map(ligacoes.map((l) => [l.funcao, l])), [ligacoes])
  const pessoasMap = useMemo(() => new Map(dados.pessoas.map((p) => [p.chave, p])), [dados.pessoas])
  const doPessoa = pessoa ? new Set((porPessoa.get(pessoa) || []).map((t) => t.id)) : null
  const q = semAcento(busca)
  const lista = dados.tarefas.filter((t) => (!origem || t.origem === origem) && (!doPessoa || doPessoa.has(t.id))
    && (!q || semAcento([t.acao, t.assunto, t.onde, t.destinatario, t.quem.join(' ')].join(' ')).includes(q)))
  const semPessoa = tarefasSemPessoa(dados.tarefas, ligacoes).length
  const comTarefas = dados.pessoas.filter((p) => (porPessoa.get(p.chave) || []).length > 0)
  const grupos = new Map<string, TarefaOrg[]>()
  for (const t of lista) {
    const g = `${ORIGENS[t.origem] || t.origem} › ${t.assunto || 'Sem assunto'}`
    grupos.set(g, [...(grupos.get(g) || []), t])
  }
  const valorTarefa: Record<ColTarefa, (x: TarefaOrg) => string> = {
    acao: (x) => x.acao, quem: (x) => x.quem.join(', '), quando: (x) => [x.quando, x.frequencia].filter(Boolean).join(' · '),
    onde: (x) => x.onde || '', destinatario: (x) => x.destinatario || '', telas: (x) => (x.telas || []).map((m) => nomesTela.get(m.tela) || m.tela).join(', '),
  }
  const ordenada = ordem ? ordenarPor(lista, valorTarefa[ordem.coluna], ordem.dir) : []
  const linhaTarefa = (x: TarefaOrg) => (
    <tr key={x.id}>
      <td style={{ fontWeight: 600 }}>{x.acao}{x.justificativa && <div style={{ fontWeight: 400, fontSize: 11.5, color: 'var(--portal-text-muted)' }}>{x.justificativa}</div>}</td>
      <td style={{ minWidth: 220 }}><ChipsFuncao funcoes={x.quem} ligacoes={ligMap} pessoas={pessoasMap} /></td>
      <td style={{ fontSize: 12 }}>{[x.quando, x.frequencia].filter(Boolean).join(' · ') || '—'}</td>
      <td style={{ fontSize: 12 }}>{x.onde || '—'}</td>
      <td style={{ fontSize: 12 }}>{x.destinatario || '—'}</td>
      <td style={{ minWidth: 170 }}>
        <ChipsTelas marcadas={x.telas || []} nomes={nomesTela} />
        {marcarTelas && <button onClick={() => setEditando(x)} style={{ ...inp, padding: '3px 8px', fontSize: 11.5, cursor: 'pointer' }}>{(x.telas || []).length ? 'Alterar' : '+ telas'}</button>}
        {!marcarTelas && !(x.telas || []).length && <span style={{ fontSize: 12, color: 'var(--portal-text-muted)' }}>—</span>}
      </td>
    </tr>
  )
  const thT = (c: ColTarefa, txt: string) => <ThOrdem coluna={c} ordem={ordem} onOrdem={setOrdem}>{txt}</ThOrdem>
  const colunas = (pessoa ? comTarefas.filter((p) => p.chave === pessoa) : comTarefas)

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <select value={origem} onChange={(e) => setOrigem(e.target.value)} style={inp}>
          <option value="">Todas as listas</option>
          {Object.entries(ORIGENS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select value={pessoa} onChange={(e) => setPessoa(e.target.value)} style={inp}>
          <option value="">Todas as pessoas</option>
          {comTarefas.map((p) => <option key={p.chave} value={p.chave}>{p.nome} ({(porPessoa.get(p.chave) || []).length})</option>)}
        </select>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tarefa…" style={{ ...inp, minWidth: 180 }} />
        <div style={{ flex: 1 }} />
        <div style={{ display: 'inline-flex', border: '1px solid var(--portal-border)', borderRadius: 10, overflow: 'hidden' }}>
          {(dados.acessos ? ['lista', 'matriz', 'acessos'] as const : ['lista', 'matriz'] as const).map((m) => (
            <button key={m} onClick={() => setModo(m)} style={{ padding: '7px 14px', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', fontFamily: 'Inter', background: modo === m ? '#0369A1' : 'var(--portal-bg-card)', color: modo === m ? '#fff' : 'var(--portal-text-muted)' }}>
              {m === 'lista' ? 'Lista' : m === 'matriz' ? 'Tarefa × Pessoa' : 'Telas × Acesso'}
            </button>
          ))}
        </div>
      </div>
      <p style={{ ...sub, marginBottom: 10 }}>
        {lista.length} de {dados.tarefas.length} tarefas · {semPessoa} ainda sem pessoa (função vaga ou sem responsável na planilha) · as pessoas chegam pelas funções da aba Funções.
      </p>

      {dados.telasFaltando && dados.podeEditar && (
        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 12, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#92400e' }}>
          Para marcar as telas de cada tarefa, falta aplicar <code>sql/organograma-tarefa-telas.sql</code> no Supabase.
        </div>
      )}
      {editando && <EditorTelas tarefa={editando} telas={dados.telas} onFechar={() => setEditando(null)} onSalvo={(telas) => { onTelas(editando.id, telas); setEditando(null) }} />}
      {modo === 'acessos' ? <VistaAcessos dados={dados} porPessoa={porPessoa} pessoa={pessoa} /> : modo === 'lista' ? (
        <div style={{ ...card, overflow: 'auto', maxHeight: '70vh' }}>
          <table className={css.tabela}>
            <thead><tr>{thT('acao', 'Tarefa')}{thT('quem', 'Quem (função · pessoa)')}{thT('quando', 'Quando / frequência')}{thT('onde', 'Onde')}{thT('destinatario', 'Para quem')}{thT('telas', 'Telas')}</tr></thead>
            <tbody>
              {ordem ? ordenada.map(linhaTarefa) : [...grupos.entries()].map(([g, ts]) => (
                <FragmentoGrupo key={g} titulo={g} n={ts.length} colunas={6}>{ts.map(linhaTarefa)}</FragmentoGrupo>
              ))}
              {!lista.length && <tr><td colSpan={6} style={{ color: 'var(--portal-text-muted)' }}>Nenhuma tarefa com esses filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ ...card, overflow: 'auto', maxHeight: '75vh' }}>
          <table className={css.matriz}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', minWidth: 260 }}>Tarefa</th>
                {colunas.map((p) => (
                  <th key={p.chave} className={css.vert} title={p.nome} style={{ cursor: 'pointer' }} onClick={() => onSel(p.chave)}>{p.nome}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...grupos.entries()].map(([g, ts]) => (
                <FragmentoGrupo key={g} titulo={g} n={ts.length} colunas={colunas.length + 1}>
                  {ts.map((t) => (
                    <tr key={t.id}>
                      <td>{t.acao}</td>
                      {colunas.map((p) => {
                        const tem = (porPessoa.get(p.chave) || []).some((x) => x.id === t.id)
                        return <td key={p.chave} className={css.cel} style={{ background: tem ? corDe(t.assunto) : undefined }} title={tem ? `${p.nome} — ${t.acao}` : ''} />
                      })}
                    </tr>
                  ))}
                </FragmentoGrupo>
              ))}
            </tbody>
          </table>
          {!colunas.length && <p style={{ ...sub, padding: 16 }}>Nenhuma pessoa com tarefa ainda — diga quem é cada função na aba Funções.</p>}
        </div>
      )}
    </div>
  )
}

function FragmentoGrupo({ titulo: t, n, colunas = 5, children }: { titulo: string; n: number; colunas?: number; children: React.ReactNode }) {
  return (
    <>
      <tr className={css.grupo}><td colSpan={colunas}>{t} <span style={{ fontWeight: 600, color: 'var(--portal-text-muted)' }}>({n})</span></td></tr>
      {children}
    </>
  )
}

function VistaFuncoes({ dados, ligacoes, onMudou, onRenomeou, onAbrir }: { dados: Resp; ligacoes: LigacaoFuncao[]; onMudou: (funcao: string, patch: Partial<FichaFuncao>) => void; onRenomeou: () => void; onAbrir: (funcao: string) => void }) {
  type ColFuncao = 'funcao' | 'tarefas' | 'pessoas'
  const [ordem, setOrdem] = useState<Ordem<ColFuncao>>(null)
  const [renomeando, setRenomeando] = useState<{ funcao: string; nome: string } | null>(null)
  const [salvando, setSalvando] = useState('')
  const [msg, setMsg] = useState<{ funcao: string; txt: string; ok: boolean } | null>(null)
  const pessoasMap = new Map(dados.pessoas.map((p) => [p.chave, p]))
  const fichas = new Map(dados.funcoes.map((f) => [f.funcao, f]))
  const ehGrupo = (funcao: string) => (fichas.get(funcao)?.tipo || tipoPadrao(funcao)) === 'grupo'
  const seloFicha = (funcao: string) => {
    if (ehGrupo(funcao)) return <span style={{ fontSize: 12, color: 'var(--portal-text-muted)' }}>grupo — sem ficha</span>
    const f = fichas.get(funcao)
    const tem = !!(f && (f.missao || f.responsabilidades?.length))
    const [txt, bg, cor] = !tem ? ['sem ficha', '#f1f5f9', '#475569'] : f!.status === 'aprovada' ? ['aprovada', '#dcfce7', '#166534'] : ['rascunho', '#fef3c7', '#92400e']
    return (
      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className={css.chip} style={{ background: bg, color: cor }}>{txt}</span>
        {(tem || dados.podeEditar) && <button onClick={() => onAbrir(funcao)} style={{ ...inp, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }}>{tem ? 'Abrir ficha' : 'Criar ficha'}</button>}
      </span>
    )
  }
  const editar = dados.podeEditar && !dados.tarefasFaltando
  const nomePessoas = (l: LigacaoFuncao) => l.pessoas.map((c) => pessoasMap.get(c)?.nome || c).join(', ')
  const valorFuncao: Record<ColFuncao, (l: LigacaoFuncao) => string | number> = { funcao: (l) => l.funcao, tarefas: (l) => l.tarefas, pessoas: nomePessoas }
  const linhas = ordem ? ordenarPor(ligacoes, valorFuncao[ordem.coluna], ordem.dir) : ligacoes
  // Sugestão pelo histórico do portal (só admin): carregada uma vez ao abrir a aba.
  const [historico, setHistorico] = useState<{ dias: number; contagem: Contagem } | null>(null)
  const [erroHist, setErroHist] = useState('')
  useEffect(() => {
    if (!editar) return
    let vivo = true
    ;(async () => {
      try {
        const r = await fetch('/api/organograma/sugestoes', { headers: await authHeaders() })
        const j = await r.json()
        if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
        if (vivo) setHistorico(j)
      } catch (e) { if (vivo) setErroHist((e as Error).message) }
    })()
    return () => { vivo = false }
  }, [editar])
  const sugestoes = useMemo(() => (historico ? sugerirFuncoes(dados.tarefas, historico.contagem) : null), [historico, dados.tarefas])
  const renomear = async (l: LigacaoFuncao, juntar = false): Promise<void> => {
    if (!renomeando) return
    setSalvando(l.funcao); setMsg(null)
    try {
      const r = await fetch('/api/organograma/funcoes', {
        method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ funcao: l.funcao, pessoas: l.pessoas, novoNome: renomeando.nome, juntar }),
      })
      const j = await r.json()
      if (r.status === 409 && j.existe) {
        if (window.confirm(`Já existe a função "${renomeando.nome.trim()}". Juntar "${l.funcao}" com ela? As tarefas e as pessoas das duas ficam numa só.`)) return renomear(l, true)
        return
      }
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setRenomeando(null)
      onRenomeou()
    } catch (e) { setMsg({ funcao: l.funcao, txt: (e as Error).message, ok: false }) } finally { setSalvando('') }
  }
  const gravar = async (funcao: string, pessoas: string[]) => {
    setSalvando(funcao); setMsg(null)
    try {
      const r = await fetch('/api/organograma/funcoes', {
        method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ funcao, pessoas }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      onMudou(funcao, { pessoas })
      setMsg({ funcao, txt: 'Salvo ✓', ok: true })
    } catch (e) { setMsg({ funcao, txt: (e as Error).message, ok: false }) } finally { setSalvando('') }
  }
  return (
    <div style={{ ...card, overflow: 'auto' }}>
      <div style={{ padding: '14px 18px' }}>
        <h3 style={titulo}>Funções: quem ocupa e a ficha</h3>
        <p style={sub}>As listas falam em funções (“Auxiliar Adm 1”, “Estagiário”…). Diga quem ocupa cada uma e as tarefas aparecem na pessoa.
          Função com o nome de alguém (“Henri”) liga sozinha — <em>automático</em> — até alguém salvar outra escolha.
          A <strong>ficha</strong> diz o que se espera da função: missão, a quem responde, responsabilidades (que agrupam as tarefas), autoridade, requisitos e indicadores{dados.podeEditar ? ' — a IA rascunha, você revisa e aprova' : ''}.</p>
        {dados.fichasFaltando && <p style={{ ...sub, marginTop: 4, color: '#92400e' }}>Para as fichas falta aplicar <code>sql/organograma-fichas.sql</code> no Supabase.</p>}
        {editar && <p style={{ ...sub, marginTop: 4 }}>{erroHist ? `Sugestões indisponíveis: ${erroHist}` : historico ? `Sugestão pelo histórico: quem mais fez, nos últimos ${historico.dias} dias, as tarefas da função que deixam rastro no portal (abrir e concluir OS, cheque de revisão, garantias, requisições, ligações de feedback). Nada é ligado sem você aceitar.` : 'Lendo o histórico para sugerir…'}</p>}
      </div>
      <table className={css.tabela}>
        <thead><tr><ThOrdem coluna="funcao" ordem={ordem} onOrdem={setOrdem}>Função</ThOrdem><ThOrdem coluna="tarefas" ordem={ordem} onOrdem={setOrdem}>Tarefas</ThOrdem><ThOrdem coluna="pessoas" ordem={ordem} onOrdem={setOrdem}>Pessoas</ThOrdem><th>Ficha</th>{editar && <th>Sugestão pelo histórico</th>}{editar && <th>Adicionar</th>}</tr></thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.funcao}>
              <td style={{ fontWeight: 700 }}>
                {renomeando?.funcao === l.funcao ? (
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input autoFocus aria-label="Novo nome da função" maxLength={80} value={renomeando.nome}
                      onChange={(e) => setRenomeando({ funcao: l.funcao, nome: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Enter') renomear(l); if (e.key === 'Escape') setRenomeando(null) }}
                      style={{ ...inp, padding: '4px 8px', fontSize: 12 }} />
                    <button disabled={!!salvando || !renomeando.nome.trim()} onClick={() => renomear(l)} style={{ ...inp, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}>Salvar</button>
                    <button disabled={!!salvando} onClick={() => setRenomeando(null)} style={{ ...inp, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}>Cancelar</button>
                  </span>
                ) : (
                  <>
                    {nomeDaFicha(fichas.get(l.funcao) || { funcao: l.funcao, titulo: null })}
                    {nomeDaFicha(fichas.get(l.funcao) || { funcao: l.funcao, titulo: null }) !== l.funcao && <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--portal-text-muted)' }}> ({l.funcao})</span>}
                    {editar && <button aria-label={`Renomear ${l.funcao}`} title="Renomear" disabled={!!salvando} onClick={() => setRenomeando({ funcao: l.funcao, nome: l.funcao })} style={{ border: 'none', background: 'transparent', color: 'var(--portal-text-muted)', cursor: 'pointer', marginLeft: 6, padding: 0, verticalAlign: 'middle' }}><Pencil size={13} /></button>}
                  </>
                )}
              </td>
              <td>{l.tarefas}</td>
              <td style={{ minWidth: 220 }}>
                {l.pessoas.map((c) => (
                  <span key={c} className={css.chip} style={{ background: '#e0f2fe', color: '#075985' }}>
                    {pessoasMap.get(c)?.nome || c}
                    {editar && <button aria-label="Tirar" disabled={!!salvando} onClick={() => gravar(l.funcao, l.pessoas.filter((x) => x !== c))} style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', marginLeft: 4, padding: 0, fontWeight: 800 }}>×</button>}
                  </span>
                ))}
                {!l.pessoas.length && <span style={{ fontSize: 12, color: '#b45309' }}>ninguém ainda</span>}
                {l.automatico && l.pessoas.length > 0 && <span style={{ fontSize: 11, color: 'var(--portal-text-muted)' }}> automático</span>}
                {msg?.funcao === l.funcao && <span style={{ fontSize: 12, marginLeft: 6, color: msg.ok ? '#047857' : '#b91c1c', fontWeight: 700 }}>{msg.txt}</span>}
              </td>
              <td style={{ minWidth: 150 }}>{seloFicha(l.funcao)}</td>
              {editar && (
                <td style={{ minWidth: 240, fontSize: 12 }}>
                  {(() => {
                    if (!sugestoes) return <span style={{ color: 'var(--portal-text-muted)' }}>…</span>
                    const s = sugestoes.get(l.funcao)
                    if (!s || s.situacao === 'sem_rastro') return <span style={{ color: 'var(--portal-text-muted)' }}>tarefas sem rastro no portal</span>
                    if (s.situacao === 'pouco_rastro') return <span style={{ color: 'var(--portal-text-muted)' }} title="Só requisições (todo o escritório faz) ou menos de 10 registros no período">pouco rastro para sugerir</span>
                    const novas = s.sugestoes.filter((x) => !l.pessoas.includes(x.pessoa) && pessoasMap.has(x.pessoa))
                    if (!s.sugestoes.length) return <span style={{ color: 'var(--portal-text-muted)' }}>ninguém se destaca</span>
                    if (!novas.length) return <span style={{ color: '#047857', fontWeight: 600 }}>já confere ✓</span>
                    return novas.map((x) => (
                      <div key={x.pessoa} style={{ marginBottom: 4 }}>
                        <strong style={{ color: 'var(--portal-text)' }}>{pessoasMap.get(x.pessoa)!.nome}</strong>
                        <span style={{ color: 'var(--portal-text-muted)' }}> · {Math.round(x.nota * 100)}%</span>
                        <button disabled={!!salvando} onClick={() => gravar(l.funcao, [...l.pessoas, x.pessoa])} style={{ ...inp, padding: '2px 8px', fontSize: 11.5, marginLeft: 6, cursor: 'pointer' }}>Aceitar</button>
                        <div style={{ color: 'var(--portal-text-muted)', fontSize: 11.5 }}>{x.motivos.join(' · ')}</div>
                      </div>
                    ))
                  })()}
                </td>
              )}
              {editar && (
                <td>
                  <select value="" disabled={!!salvando} onChange={(e) => e.target.value && gravar(l.funcao, [...l.pessoas, e.target.value])} style={{ ...inp, padding: '5px 8px', fontSize: 12 }}>
                    <option value="">+ pessoa…</option>
                    {dados.pessoas.filter((p) => !l.pessoas.includes(p.chave)).map((p) => <option key={p.chave} value={p.chave}>{p.nome}</option>)}
                  </select>
                  {l.automatico && l.pessoas.length > 0 && (
                    <button disabled={!!salvando} onClick={() => gravar(l.funcao, l.pessoas)} style={{ ...inp, padding: '5px 8px', fontSize: 12, marginLeft: 6, cursor: 'pointer' }} title="Grava a ligação automática como definitiva">Confirmar</button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Organograma() {
  const [dados, setDados] = useState<Resp | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erroSalvar, setErroSalvar] = useState('')
  const [verFora, setVerFora] = useState(false)
  const [modo, setModo] = useState<'arvore' | 'tarefas' | 'funcoes'>('arvore')
  const [fichaAberta, setFichaAberta] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [jeito, setJeitoState] = useState<'auto' | 'livre'>(() => {
    try { return typeof window !== 'undefined' && localStorage.getItem('org-arvore-jeito') === 'livre' ? 'livre' : 'auto' } catch { return 'auto' }
  })
  const setJeito = (j: 'auto' | 'livre') => { setJeitoState(j); try { localStorage.setItem('org-arvore-jeito', j) } catch { /* sem armazenamento */ } }
  const [movendo, setMovendo] = useState(false)
  const [avisoMover, setAvisoMover] = useState<{ txt: string; ok: boolean } | null>(null)

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    try {
      const r = await fetch('/api/organograma', { headers: await authHeaders() })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setDados({ tarefas: [], funcoes: [], tarefasFaltando: false, fichasFaltando: false, telas: [], acessos: null, telasFaltando: false, ...j })
    } catch (e) { setErro((e as Error).message) } finally { setCarregando(false) }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const arvore = useMemo(() => (dados ? montarArvore(dados.pessoas, dados.vinculos) : null), [dados])
  const ligacoes = useMemo(() => (dados ? ligarFuncoes(dados.tarefas, dados.funcoes, dados.pessoas) : []), [dados])
  const porPessoa = useMemo(() => (dados ? tarefasPorPessoa(dados.tarefas, ligacoes) : new Map<string, TarefaOrg[]>()), [dados, ligacoes])
  const nTarefas = useMemo(() => new Map([...porPessoa.entries()].map(([k, v]) => [k, v.length])), [porPessoa])
  const pessoaSel = dados?.pessoas.find((p) => p.chave === sel) || null

  const mudarFicha = (funcao: string, patch: Partial<FichaFuncao>) => setDados((d) => d && ({
    ...d, funcoes: [...d.funcoes.filter((x) => x.funcao !== funcao), { ...(d.funcoes.find((x) => x.funcao === funcao) || fichaVazia(funcao)), ...patch }],
  }))

  /** Arrastou `pessoa` e soltou em `alvo`: grava o novo chefe e a ordem dos colegas. */
  const mover = async (pessoa: string, alvo: string, pos: PosicaoSoltar) => {
    if (!dados || movendo) return
    const plano = planejarMover(dados.pessoas, dados.vinculos, pessoa, alvo, pos)
    if ('erro' in plano) { setAvisoMover({ txt: plano.erro, ok: false }); return }
    const nome = (c: string) => dados.pessoas.find((x) => x.chave === c)?.nome || 'alguém'
    setMovendo(true); setAvisoMover(null)
    try {
      const r = await fetch('/api/organograma', {
        method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ pessoa_chave: pessoa, nome: nome(pessoa), gestor_chave: plano.gestor_chave, topo: plano.topo, irmaos: plano.irmaos }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      const ordens = (j.ordens || {}) as Record<string, number>
      setDados((d) => {
        if (!d) return d
        const resto = d.vinculos.filter((v) => v.pessoa_chave !== pessoa).map((v) => (v.pessoa_chave in ordens ? { ...v, ordem: ordens[v.pessoa_chave] } : v))
        const novos = Object.entries(ordens).filter(([c]) => !resto.some((v) => v.pessoa_chave === c))
          .map(([c, o]) => ({ pessoa_chave: c, gestor_chave: plano.gestor_chave, topo: plano.topo, fora: false, cargo: null, ordem: o }))
        return { ...d, vinculos: [...resto, ...novos, j.vinculo as VinculoOrg] }
      })
      setAvisoMover({ txt: pos === 'dentro' ? `${nome(pessoa)} agora responde a ${nome(alvo)} ✓` : `${nome(pessoa)} foi para ${pos === 'antes' ? 'antes' : 'depois'} de ${nome(alvo)} ✓`, ok: true })
    } catch (e) { setAvisoMover({ txt: (e as Error).message, ok: false }) } finally { setMovendo(false) }
  }

  /** Modo Livre: soltou um cartão. Grava ele e "congela" quem ainda estava no automático, para nada pular. */
  const moverLivre = async (pos: Map<string, Ponto>, movido: string) => {
    if (!dados) return
    const salvos = new Set(dados.vinculos.filter((v) => v.pos_x != null).map((v) => v.pessoa_chave))
    const itens = [...pos.entries()].filter(([k]) => k === movido || !salvos.has(k)).map(([k, p]) => ({ pessoa_chave: k, x: p.x, y: p.y }))
    const antes = dados.vinculos
    const porChave = new Map(itens.map((i) => [i.pessoa_chave, i]))
    const novos: VinculoOrg[] = dados.vinculos.map((v) => (porChave.has(v.pessoa_chave) ? { ...v, pos_x: porChave.get(v.pessoa_chave)!.x, pos_y: porChave.get(v.pessoa_chave)!.y } : v))
    for (const i of itens) if (!novos.some((v) => v.pessoa_chave === i.pessoa_chave)) novos.push({ pessoa_chave: i.pessoa_chave, gestor_chave: null, topo: false, fora: false, cargo: null, ordem: 0, pos_x: i.x, pos_y: i.y })
    setDados({ ...dados, vinculos: novos })
    setAvisoMover(null)
    try {
      const r = await fetch('/api/organograma', { method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ posicoes: itens }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
    } catch (e) {
      setDados((d) => d && ({ ...d, vinculos: antes }))
      setAvisoMover({ txt: (e as Error).message, ok: false })
    }
  }
  const arrumarAutomatico = async () => {
    if (!dados || !window.confirm('Voltar todos os cartões para o desenho automático? As posições arrastadas serão apagadas.')) return
    setMovendo(true); setAvisoMover(null)
    try {
      const r = await fetch('/api/organograma', { method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ limparPosicoes: true }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setDados((d) => d && ({ ...d, vinculos: d.vinculos.map((v) => ({ ...v, pos_x: null, pos_y: null })) }))
      setAvisoMover({ txt: 'Cartões de volta ao desenho automático ✓', ok: true })
    } catch (e) { setAvisoMover({ txt: (e as Error).message, ok: false }) } finally { setMovendo(false) }
  }

  /** Colega de cima e de baixo na árvore (mesmo chefe, mesmo grupo: com equipe × sem equipe). */
  const vizinhos = useMemo(() => {
    const out = new Map<string, { antes: string | null; depois: string | null }>()
    if (!arvore) return out
    const grupo = (lista: NoOrg[]) => {
      for (const tipo of [true, false]) {
        const g = lista.filter((n) => (n.filhos.length > 0) === tipo)
        g.forEach((n, i) => out.set(n.pessoa.chave, { antes: g[i - 1]?.pessoa.chave || null, depois: g[i + 1]?.pessoa.chave || null }))
      }
      for (const n of lista) grupo(n.filhos)
    }
    grupo(arvore.raizes); grupo(arvore.aPosicionar)
    return out
  }, [arvore])

  const salvar = async (m: Partial<VinculoOrg>): Promise<boolean> => {
    if (!sel || !dados) return false
    setSalvando(true); setErroSalvar('')
    try {
      const r = await fetch('/api/organograma', {
        method: 'PATCH', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ pessoa_chave: sel, nome: pessoaSel?.nome, ...m }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || `Erro ${r.status}`)
      setDados({ ...dados, vinculos: [...dados.vinculos.filter((v) => v.pessoa_chave !== sel), { ordem: 0, ...j.vinculo }] })
      return true
    } catch (e) { setErroSalvar((e as Error).message); return false } finally { setSalvando(false) }
  }

  if (!dados) {
    return erro
      ? <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: '10px 16px', fontSize: 13, color: '#b91c1c' }}>{erro}</div>
      : <div style={{ padding: 40, textAlign: 'center', color: 'var(--portal-text-muted)' }}>Montando o organograma…</div>
  }
  const nPos = arvore!.aPosicionar.reduce((s, n) => s + 1 + contarEquipe(n), 0)
  const botao = (m: typeof modo, rotulo: string, icone: React.ReactNode) => (
    <button key={m} onClick={() => setModo(m)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', fontFamily: 'Inter', borderRadius: 8, background: modo === m ? 'var(--portal-text)' : 'transparent', color: modo === m ? 'var(--portal-bg-card)' : 'var(--portal-text-muted)' }}>{icone}{rotulo}</button>
  )

  return (
    <CtxOrg.Provider value={{ sel, onSel: setSel, nTarefas, arrastar: dados.podeEditar && !dados.migracaoFaltando && !movendo, arrastando, setArrastando, onSoltar: mover }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ display: 'inline-flex', gap: 2, padding: 3, borderRadius: 10, border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)' }}>
          {botao('arvore', 'Árvore', <Network size={13} />)}
          {botao('tarefas', `Tarefas (${dados.tarefas.length})`, <ListChecks size={13} />)}
          {botao('funcoes', 'Funções', <Users size={13} />)}
        </div>
        <span style={{ fontSize: 12, color: 'var(--portal-text-muted)' }}>
          {dados.pessoas.length} pessoas · {dados.pessoas.length - nPos - arvore!.fora.length} posicionadas · {nPos} a posicionar
        </span>
        <div style={{ flex: 1 }} />
        <button onClick={carregar} disabled={carregando} style={{ ...inp, padding: '6px 10px', cursor: 'pointer' }} title="Atualizar"><RefreshCw size={14} className={carregando ? 'animate-spin' : ''} /></button>
      </div>

      {dados.migracaoFaltando && (
        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 12, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#92400e' }}>
          Para salvar quem responde a quem, falta aplicar <code>sql/organograma.sql</code> no Supabase. Até lá todos aparecem em “a posicionar”.
        </div>
      )}
      {dados.tarefasFaltando && modo !== 'arvore' && (
        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 12, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#92400e' }}>
          As listas de tarefas ainda não estão no banco: falta aplicar <code>sql/organograma-tarefas.sql</code> no Supabase.
        </div>
      )}
      {!dados.rhConfigurado && (
        <div style={{ background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)', borderRadius: 12, padding: '8px 14px', marginBottom: 12, fontSize: 12, color: 'var(--portal-text-muted)' }}>
          O cadastro do RH não está ligado neste ambiente: aparecem só as pessoas com login no portal, sem cargo do RH.
        </div>
      )}

      {modo === 'tarefas' && <VistaTarefas dados={dados} ligacoes={ligacoes} porPessoa={porPessoa} onSel={setSel}
        onTelas={(id, telas) => setDados({ ...dados, tarefas: dados.tarefas.map((x) => x.id === id ? { ...x, telas } : x) })} />}
      {modo === 'funcoes' && (
        <VistaFuncoes dados={dados} ligacoes={ligacoes} onMudou={mudarFicha} onRenomeou={carregar} onAbrir={setFichaAberta} />
      )}

      {modo === 'arvore' && (
        <>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
            <div role="group" aria-label="Desenho da árvore" style={{ display: 'inline-flex', gap: 2, padding: 3, borderRadius: 10, border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)' }}>
              {(['auto', 'livre'] as const).map((j) => (
                <button key={j} onClick={() => setJeito(j)} aria-pressed={jeito === j}
                  style={{ minHeight: 40, padding: '6px 14px', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', fontFamily: 'Inter', borderRadius: 8, background: jeito === j ? '#0369A1' : 'transparent', color: jeito === j ? '#fefefe' : 'var(--portal-text-muted)' }}>
                  {j === 'auto' ? 'Automático' : 'Livre'}
                </button>
              ))}
            </div>
            {jeito === 'livre' && dados.podeEditar && !dados.posicaoFaltando && (
              <button onClick={arrumarAutomatico} disabled={movendo} style={{ ...inp, minHeight: 40, padding: '6px 12px', cursor: 'pointer', fontSize: 12 }}>Arrumar de novo</button>
            )}
          </div>
          {jeito === 'livre' && dados.podeEditar && dados.posicaoFaltando && (
            <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 12, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#92400e' }}>
              Para salvar a posição dos cartões, falta aplicar <code>sql/organograma-posicao-livre.sql</code> no Supabase. Até lá o modo Livre mostra o desenho automático.
            </div>
          )}
          <p style={{ ...sub, marginBottom: 10 }}>{jeito === 'livre'
            ? (dados.podeEditar && !dados.posicaoFaltando
              ? <>Modo Livre: <strong>arraste o cartão para qualquer lugar</strong> (mouse ou dedo) e a linha até o chefe acompanha. A posição fica salva para todos. Para trocar o chefe, clique na pessoa.</>
              : 'Modo Livre: os cartões ficam onde o administrador arrumou. Clique numa pessoa para ver o detalhe.')
            : dados.podeEditar
            ? <>Clique numa pessoa para escolher o chefe e ver as tarefas. <strong>Arraste o cartão</strong>: solte no meio de alguém para pôr na equipe dele, ou na borda de cima/baixo para mudar a ordem (no celular, use Antes/Depois na janela da pessoa).</>
            : 'Clique numa pessoa para ver o detalhe e as tarefas.'}
            {movendo && <span style={{ marginLeft: 8, fontWeight: 700 }}>Salvando…</span>}
            {avisoMover && !movendo && <span style={{ marginLeft: 8, fontWeight: 700, color: avisoMover.ok ? '#047857' : '#b91c1c' }}>{avisoMover.txt}</span>}
          </p>
          {arvore!.raizes.length > 0 ? (
            <div style={{ ...card, marginBottom: 16, ['--org-linha' as string]: '#cbd5e1' }}>
              {jeito === 'livre' ? (
                <div className={css.palco} style={{ overflow: 'auto', maxHeight: '78vh' }}>
                  <ArvoreLivre raizes={arvore!.raizes} vinculos={dados.vinculos} onMover={moverLivre}
                    editar={dados.podeEditar && !dados.migracaoFaltando && !dados.posicaoFaltando && !movendo} />
                </div>
              ) : (
                <div className={css.palco}>
                  <div className={css.arvore}>
                    <ul>{arvore!.raizes.map((n) => <Ramo key={n.pessoa.chave} n={n} />)}</ul>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ ...card, padding: '18px 20px', marginBottom: 16, fontSize: 13, color: 'var(--portal-text-muted)', lineHeight: 1.5 }}>
              Ninguém posicionado ainda. {dados.podeEditar ? <>Comece pelo topo: clique em quem dirige a empresa e escolha <strong>“Ninguém: está no topo”</strong>; depois, em cada pessoa, escolha a quem ela responde.</> : 'Um administrador precisa definir quem responde a quem.'}
            </div>
          )}

          {arvore!.aPosicionar.length > 0 && (
            <div style={{ ...card, padding: '14px 16px', marginBottom: 16, overflowX: 'auto', ['--org-linha' as string]: '#cbd5e1' }}>
              <h3 style={titulo}>A posicionar</h3>
              <p style={{ ...sub, marginBottom: 12 }}>Sem chefe definido, ou cuja corrente de chefes ainda não chega a alguém no topo.</p>
              <div className={css.solta} style={{ alignItems: 'flex-start' }}>
                {arvore!.aPosicionar.map((n) => (
                  <div key={n.pessoa.chave} className={css.arvore} style={{ justifyContent: 'flex-start' }}>
                    <ul><Ramo n={n} /></ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {arvore!.fora.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--portal-text-muted)' }}>
              <button onClick={() => setVerFora(!verFora)} style={{ ...inp, padding: '4px 10px', cursor: 'pointer', fontSize: 12 }}>{verFora ? 'Esconder' : 'Ver'} {arvore!.fora.length} fora do organograma</button>
              {verFora && (
                <div className={css.solta} style={{ marginTop: 10 }}>
                  {arvore!.fora.map((p) => <Cartao key={p.chave} n={{ pessoa: p, filhos: [] }} arrastavel={false} />)}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {fichaAberta && (
        <FichaFuncaoJanela key={fichaAberta}
          ficha={{ ...(dados.funcoes.find((x) => x.funcao === fichaAberta) || fichaVazia(fichaAberta)), pessoas: ligacoes.find((l) => l.funcao === fichaAberta)?.pessoas || [] }}
          tarefas={dados.tarefas.filter((t) => t.quem.includes(fichaAberta))}
          pessoas={dados.pessoas}
          funcoes={[...new Set([...ligacoes.map((l) => l.funcao), ...dados.funcoes.map((f) => f.funcao)])].map((f) => dados.funcoes.find((x) => x.funcao === f) || fichaVazia(f))}
          podeEditar={dados.podeEditar} fichasFaltando={dados.fichasFaltando}
          onFechar={() => setFichaAberta(null)} onSalvo={(patch) => mudarFicha(fichaAberta, patch)} />
      )}

      {pessoaSel && (
        <Janela key={pessoaSel.chave} p={pessoaSel} dados={dados} salvando={salvando} erro={erroSalvar}
          tarefas={porPessoa.get(pessoaSel.chave) || []} funcoes={funcoesDaPessoa(pessoaSel.chave, ligacoes)}
          vizinhos={vizinhos.get(pessoaSel.chave) || { antes: null, depois: null }}
          onFechar={() => { setSel(null); setErroSalvar('') }} onSalvar={salvar} onMover={(alvo, pos) => mover(pessoaSel.chave, alvo, pos)} />
      )}
    </CtxOrg.Provider>
  )
}
