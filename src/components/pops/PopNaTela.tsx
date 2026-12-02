'use client'
// POP onde o trabalho acontece (01/12/2026, José: "faz um ícone que remeta ao POP, colocando ele onde o
// trabalho acontece, e sempre espelhando aqui para centralizar"; depois: "modal grande, com cartões
// indicando o que cada um é, com imagens, e quando clicar explica ali mesmo no lugar de jogar para o POP").
// Fica no cabeçalho do portal (PortalLayout) e só aparece nas telas que têm processo no Mapa
// (pops_processos.tela). Vale a tela mais específica: /pos/modelos-fiscais mostra só o processo dela.
// Nada é guardado aqui: a lista e a explicação vêm de /api/pops/na-tela (espelho do módulo /pops).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { ClipboardCheck } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { chamar, chip, botao, botaoClaro, COR_POPS } from './comum'
import type { Situacao } from '@/lib/pops/processos'
import ModalExecutar from './ModalExecutar'

export interface Item {
  processo_id: string; titulo: string; tela: string; situacao: Situacao; valendo: boolean
  dono: string | null; prazo: string | null; pop: { id: string; codigo: string; titulo: string } | null
  objetivo: string; passos: number; imagem: string | null
  area_id?: string; prioridade?: string
}
interface PassoDet {
  id: string; chave: string; tipo: string; titulo: string; ajuda: string; obrigatorio: boolean
  config: Record<string, unknown>; midia_path: string | null; midia: string | null
}
export interface Detalhe {
  pode_editar: boolean
  pode_publicar: boolean
  pop: { id: string; codigo: string; titulo: string }
  versao: { id: string; numero: number; estado: string; objetivo: string; escopo: string; materiais: string }
  valendo: boolean
  passos: PassoDet[]
}

// Uma busca por sessão de navegador (5 min), dividida entre as telas.
let cache: { em: number; itens: Item[] } | null = null
async function baixar(forcar = false): Promise<Item[]> {
  if (!forcar && cache && Date.now() - cache.em < 5 * 60_000) return cache.itens
  const r = await chamar<{ itens: Item[] }>('/api/pops/na-tela')
  cache = { em: Date.now(), itens: r.itens }
  return r.itens
}

const limpa = (s: string) => s.replace(/\/+$/, '') || '/'
export function processosDaTela(itens: Item[], pathname: string): Item[] {
  const p = limpa(pathname)
  if (p.startsWith('/pops')) return []
  const casam = itens.filter((i) => { const t = limpa(i.tela); return p === t || p.startsWith(`${t}/`) })
  if (!casam.length) return []
  const maior = Math.max(...casam.map((i) => limpa(i.tela).length))
  return casam.filter((i) => limpa(i.tela).length === maior)
    .sort((a, b) => Number(b.valendo) - Number(a.valendo) || a.titulo.localeCompare(b.titulo, 'pt-BR'))
}

// O escopo dos POPs traz "Como é feito hoje:" e "O que este POP muda:" em parágrafos próprios.
function partesDoEscopo(escopo: string) {
  const blocos = escopo.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  const pega = (pre: string) => blocos.find((b) => b.startsWith(pre))?.slice(pre.length).trim() || ''
  return {
    quem: blocos.filter((b) => !b.startsWith('Como é feito hoje:') && !b.startsWith('O que este POP muda:') && !b.startsWith('Rascunho sugerido')).join('\n\n'),
    hoje: pega('Como é feito hoje:'),
    muda: pega('O que este POP muda:'),
  }
}
const TIPO_ROTULO: Record<string, string> = { instrucao: 'Leitura', check: 'Confirmar', foto: 'Foto', numero: 'Número', texto: 'Anotar', selecao: 'Escolher', assinatura: 'Assinar' }

const CSS = `
.pnt-btn { position: relative; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; cursor: pointer;
  border: 1px solid color-mix(in srgb, ${COR_POPS} 30%, transparent); background: color-mix(in srgb, ${COR_POPS} 8%, var(--portal-surface,#fefefe));
  color: ${COR_POPS}; transition: transform .2s, box-shadow .2s }
.pnt-btn:hover { transform: translateY(-1px); box-shadow: 0 10px 22px -16px rgba(15,23,42,.6) }
.pnt-tag { position: absolute; bottom: -6px; left: 50%; transform: translateX(-50%); font-size: 9.5px; font-weight: 500; letter-spacing: .02em;
  padding: 0 5px; border-radius: 6px; background: ${COR_POPS}; color: #fefefe; line-height: 15px }
.pnt-fundo { position: fixed; inset: 0; background: rgba(15,23,42,.4); z-index: 9500; animation: pnt-fade .2s ease both }
.pnt-janela { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 9501; width: min(1160px, calc(100vw - 32px));
  height: min(820px, calc(100vh - 48px)); display: flex; flex-direction: column; overflow: hidden;
  background: var(--portal-surface,#fefefe); color: var(--portal-text,#0f172a); border: 1px solid var(--portal-border,#e2e8f0);
  border-radius: 22px; box-shadow: 0 30px 80px -30px rgba(15,23,42,.6); animation: pnt-abre .22s ease both }
@keyframes pnt-abre { from { opacity: 0; transform: translate(-50%, calc(-50% + 14px)) scale(.98) } to { opacity: 1; transform: translate(-50%, -50%) } }
@keyframes pnt-fade { from { opacity: 0 } to { opacity: 1 } }
.pnt-topo { display: flex; gap: 14px; align-items: center; padding: 18px 24px; border-bottom: 1px solid var(--portal-border,#eef0f3) }
.pnt-corpo { flex: 1; overflow-y: auto; padding: 22px 24px 28px }
.pnt-grade { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)) }
.pnt-cartao { font: inherit; color: inherit; text-align: left; cursor: pointer; padding: 0; overflow: hidden; display: flex; flex-direction: column;
  background: var(--portal-surface,#fefefe); border: 1px solid var(--portal-border,#e2e8f0); border-radius: 18px;
  transition: transform .2s, box-shadow .2s, border-color .2s; animation: pnt-entra .3s ease both }
.pnt-cartao:hover { transform: translateY(-3px); box-shadow: 0 18px 36px -22px rgba(15,23,42,.55); border-color: color-mix(in srgb, ${COR_POPS} 40%, var(--portal-border,#e2e8f0)) }
@keyframes pnt-entra { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
.pnt-capa { height: 132px; position: relative; display: grid; place-items: center; overflow: hidden;
  background: linear-gradient(135deg, color-mix(in srgb, ${COR_POPS} 16%, var(--portal-surface,#fefefe)), color-mix(in srgb, ${COR_POPS} 4%, var(--portal-surface,#fefefe))) }
.pnt-capa img { width: 100%; height: 100%; object-fit: cover }
.pnt-sec { display: grid; gap: 6px; padding: 16px 0; border-top: 1px solid var(--portal-border,#eef0f3) }
.pnt-sec:first-child { border-top: none; padding-top: 0 }
.pnt-sec-tit { font-size: 12.5px; color: ${COR_POPS}; font-weight: 500 }
.pnt-det { display: grid; gap: 32px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); align-items: start; animation: pnt-entra .25s ease both }
@media (max-width: 860px) { .pnt-det { grid-template-columns: 1fr } }
/* Celular (02/12/2026): a barra de cima é só logo + sino + foto; o botão POP encolhe pra caber,
   e a janela vira tela cheia (dvh = altura visível de verdade, sem a barra do navegador). */
@media (max-width: 640px) {
  .pnt-btn { width: 34px; height: 34px; border-radius: 10px; padding: 0 !important; flex: none }
  .pnt-btn svg { width: 17px; height: 17px }
  .pnt-tag { font-size: 8.5px; line-height: 13px; bottom: -5px }
  .pnt-janela { left: 0; top: 0; transform: none; width: 100vw; height: 100dvh; border-radius: 0; border: none; animation: pnt-fade .2s ease both }
  .pnt-topo { flex-wrap: wrap; gap: 10px; padding: 12px 14px }
  .pnt-topo h2 { font-size: 18px !important }
  .pnt-corpo { padding: 14px 14px 22px }
  .pnt-grade { grid-template-columns: 1fr; gap: 12px }
  .pnt-capa { height: 96px }
  .pnt-det { gap: 18px }
}
`

export default function PopNaTela({ pathname }: { pathname: string }) {
  const [itens, setItens] = useState<Item[]>([])
  // guarda EM QUAL tela o modal foi aberto: trocou de tela, ele fecha sozinho (sem efeito)
  const [abertaEm, setAbertaEm] = useState<string | null>(null)
  const aberto = abertaEm === pathname

  const carregar = useCallback((forcar = false) => { baixar(forcar).then(setItens).catch(() => {}) }, [])
  useEffect(() => {
    carregar()
    const mudou = () => carregar(true)
    window.addEventListener('pops-mudou', mudou)
    return () => window.removeEventListener('pops-mudou', mudou)
  }, [carregar])

  const daTela = useMemo(() => processosDaTela(itens, pathname), [itens, pathname])
  if (!daTela.length) return null
  const valendo = daTela.filter((i) => i.valendo).length

  return (
    <>
      <style>{CSS}</style>
      <button className="pnt-btn" onClick={() => setAbertaEm(pathname)}
        title={`Procedimentos desta tela: ${valendo} valendo de ${daTela.length}`} aria-label="Procedimentos (POP) desta tela">
        <ClipboardCheck size={20} />
        <span className="pnt-tag">POP</span>
      </button>
      {aberto && <Janela itens={daTela} onFechar={() => setAbertaEm(null)} />}
    </>
  )
}

// A mesma janela serve ao ícone das telas e ao modal do líder (PopsDoLider): só muda o topo.
export interface TopoJanela { rotulo: string; titulo: string; sub: string; fechar?: string }
export function Janela({ itens, onFechar, topo, onMudou }: { itens: Item[]; onFechar: () => void; topo?: TopoJanela; onMudou?: () => void }) {
  const [escolhido, setEscolhido] = useState<Item | null>(itens.length === 1 && itens[0].pop ? itens[0] : null)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc)
  }, [onFechar])
  const valendo = itens.filter((i) => i.valendo).length

  // 02/12/2026: a janela leva o próprio CSS (o modal do líder abre no dashboard, onde o ícone POP não
  // existe e o CSS não carregava: a janela aparecia "sem fundo" por cima de tudo) e vai direto pro
  // <body> (createPortal), fora da barra de cima, que é sticky com zIndex 50 e prendia a janela embaixo.
  return createPortal(
    <>
      <style>{CSS}</style>
      <div className="pnt-fundo" onClick={onFechar} />
      <div className="pnt-janela" role="dialog" aria-modal="true" aria-label="Procedimentos desta tela">
        <div className="pnt-topo">
          {escolhido && itens.length > 1 && (
            <button onClick={() => setEscolhido(null)} style={{ ...botaoClaro(), minHeight: 34, padding: '4px 12px' }}>Voltar</button>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13 }}>{escolhido ? `Procedimento · ${escolhido.pop?.codigo || ''}` : topo?.rotulo || 'Procedimentos desta tela'}</div>
            <h2 style={{ margin: '2px 0 0', fontSize: 21, fontWeight: 500 }}>
              {escolhido ? escolhido.titulo : topo?.titulo || `${itens.length} ${itens.length === 1 ? 'processo acontece' : 'processos acontecem'} aqui`}
            </h2>
            {!escolhido && <div style={{ fontSize: 13.5, marginTop: 2 }}>{topo?.sub || `${valendo ? `${valendo} já valendo. ` : 'Nenhum valendo ainda. '}Clique num cartão para ver o porquê e o passo a passo.`}</div>}
          </div>
          <button onClick={onFechar} style={{ ...botaoClaro(), minHeight: 34, padding: '4px 14px' }}>{topo?.fechar || 'Fechar'}</button>
        </div>
        <div className="pnt-corpo">
          {escolhido ? <Explicacao i={escolhido} onMudou={onMudou} /> : (
            <div className="pnt-grade">
              {itens.map((i, k) => <Cartao key={i.processo_id} i={i} atraso={k * 0.04} onClick={() => setEscolhido(i)} />)}
            </div>
          )}
        </div>
      </div>
    </>,
    document.body,
  )
}

function Etiqueta({ i }: { i: Item }) {
  if (i.valendo) return <span style={chip('#0b5e57', '#0b5e571a')}>Valendo</span>
  if (i.situacao === 'em_revisao') return <span style={chip('#b45309', '#b453091a')}>Em aprovação</span>
  if (i.pop) return <span style={chip('#475569', '#4755691a')}>Rascunho, ainda não vale</span>
  return <span style={chip('#b91c1c', '#b91c1c1a')}>Sem POP</span>
}

function Cartao({ i, atraso, onClick }: { i: Item; atraso: number; onClick: () => void }) {
  return (
    <button className="pnt-cartao" style={{ animationDelay: `${atraso}s` }} onClick={onClick} disabled={!i.pop}>
      <span className="pnt-capa">
        {i.imagem
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={i.imagem} alt="" />
          : (
            <span style={{ display: 'grid', justifyItems: 'center', gap: 4, color: COR_POPS }}>
              <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: '-.01em' }}>{i.pop?.codigo || 'Sem POP'}</span>
              {i.passos > 0 && <span style={{ fontSize: 13 }}>{i.passos} passos</span>}
            </span>
          )}
      </span>
      <span style={{ padding: '14px 16px 16px', display: 'grid', gap: 8, flex: 1, alignContent: 'start' }}>
        <span style={{ fontSize: 15.5, fontWeight: 500, lineHeight: 1.3 }}>{i.titulo}</span>
        {i.objetivo && <span style={{ fontSize: 13.5, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{i.objetivo}</span>}
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 'auto' }}>
          <Etiqueta i={i} />
          {i.dono && <span style={{ fontSize: 12.5 }}>{i.dono.split(' ')[0]}</span>}
        </span>
      </span>
    </button>
  )
}

function Explicacao({ i, onMudou }: { i: Item; onMudou?: () => void }) {
  const { userProfile } = useAuth()
  const [det, setDet] = useState<Detalhe | null>(null)
  const [erro, setErro] = useState('')
  const [executar, setExecutar] = useState(false)
  const [editando, setEditando] = useState(false)
  const [publicando, setPublicando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [versaoCarga, setVersaoCarga] = useState(0) // muda depois de salvar: recarrega o detalhe
  useEffect(() => {
    chamar<Detalhe>(`/api/pops/na-tela?processo=${i.processo_id}`).then(setDet).catch((e) => setErro((e as Error).message))
  }, [i.processo_id, versaoCarga])
  if (erro) return <div style={{ color: '#b91c1c', fontSize: 14 }}>{erro}</div>
  if (!det) return <div style={{ fontSize: 14 }}>Carregando…</div>
  const e = partesDoEscopo(det.versao.escopo)
  const mudou = () => { setVersaoCarga((n) => n + 1); window.dispatchEvent(new Event('pops-mudou')); onMudou?.() }

  // Líder do setor (ou admin/dev): rascunho → valendo na hora (José, 01/12/2026: "Líder publica direto").
  const colocarEmPratica = async () => {
    if (!window.confirm(`Colocar o ${det.pop.codigo} em prática?\n\nA partir de agora ele vale: a equipe passa a seguir este passo a passo.`)) return
    setPublicando(true); setAviso('')
    try {
      await chamar(`/api/pops/${det.pop.id}/acoes`, { method: 'POST', json: { acao: 'colocar_em_pratica', versao_id: det.versao.id } })
      setAviso(`${det.pop.codigo} está valendo.`)
      mudou()
    } catch (er) { setAviso((er as Error).message) } finally { setPublicando(false) }
  }
  const podePublicar = det.pode_publicar && !det.valendo && (det.versao.estado === 'rascunho' || det.versao.estado === 'em_revisao')

  return (
    <div className="pnt-det">
      <div>
        {podePublicar && !editando && (
          <div style={{ borderRadius: 16, padding: '14px 16px', marginBottom: 16, display: 'grid', gap: 8,
            background: `color-mix(in srgb, ${COR_POPS} 8%, var(--portal-surface,#fefefe))`, border: `1px solid color-mix(in srgb, ${COR_POPS} 30%, transparent)` }}>
            <span style={{ fontSize: 15, fontWeight: 500 }}>Você é o líder deste setor</span>
            <span style={{ fontSize: 13.5, lineHeight: 1.5 }}>Leia o porquê e o passo a passo. Se precisar, clique em &quot;Editar passo a passo&quot; e ajuste. Quando estiver certo, coloque em prática: o POP passa a valer na hora.</span>
            <button style={{ ...botao(COR_POPS), justifySelf: 'start' }} onClick={colocarEmPratica} disabled={publicando}>{publicando ? 'Colocando…' : 'Colocar em prática'}</button>
          </div>
        )}
        {aviso && <div role="status" style={{ fontSize: 14, marginBottom: 12, color: det.valendo ? '#0b5e57' : '#b91c1c' }}>{aviso}</div>}
        <div className="pnt-sec">
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {det.valendo ? <span style={chip('#0b5e57', '#0b5e571a')}>Valendo</span> : <Etiqueta i={i} />}
            {!det.valendo && <span style={{ fontSize: 13 }}>Ainda está sendo escrito. Pode mudar até ser colocado em prática.</span>}
          </span>
        </div>
        <div className="pnt-sec">
          <span className="pnt-sec-tit">Para que serve</span>
          <span style={{ fontSize: 17, lineHeight: 1.5 }}>{det.versao.objetivo || 'O objetivo ainda não foi escrito.'}</span>
        </div>
        {e.quem && <div className="pnt-sec"><span className="pnt-sec-tit">Quem faz e quando</span><span style={{ fontSize: 14.5, lineHeight: 1.55 }}>{e.quem}</span></div>}
        {e.hoje && <div className="pnt-sec"><span className="pnt-sec-tit">Como é feito hoje</span><span style={{ fontSize: 14.5, lineHeight: 1.55 }}>{e.hoje}</span></div>}
        {e.muda && <div className="pnt-sec"><span className="pnt-sec-tit">O que muda com o POP</span><span style={{ fontSize: 14.5, lineHeight: 1.55, fontWeight: 500 }}>{e.muda}</span></div>}
        {det.versao.materiais && <div className="pnt-sec"><span className="pnt-sec-tit">O que ter à mão</span><span style={{ fontSize: 14.5, lineHeight: 1.55 }}>{det.versao.materiais}</span></div>}
        <div className="pnt-sec" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {det.valendo && userProfile?.id && <button style={botao(COR_POPS)} onClick={() => setExecutar(true)}>Fazer o checklist agora</button>}
          <Link href={`/pops/${det.pop.id}`} style={{ ...botaoClaro(), textDecoration: 'none' }}>Abrir no módulo de POPs</Link>
        </div>
      </div>

      {editando ? (
        <EditorPassos det={det} onCancelar={() => setEditando(false)}
          onSalvo={() => { setEditando(false); mudou() }} />
      ) : (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span className="pnt-sec-tit">Passo a passo · {det.passos.length} passos</span>
          {det.pode_editar && det.versao.estado === 'rascunho' && (
            <button style={{ ...botaoClaro(), minHeight: 32, padding: '4px 12px' }} onClick={() => setEditando(true)}>Editar passo a passo</button>
          )}
          {det.pode_editar && det.versao.estado !== 'rascunho' && (
            <span style={{ fontSize: 12.5 }}>{det.valendo ? 'Para mudar, abra uma nova versão no módulo.' : 'Em aprovação: não dá para mudar agora.'}</span>
          )}
        </div>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 14 }}>
          {det.passos.map((x, k) => (
            <li key={x.id} style={{ display: 'grid', gridTemplateColumns: '30px minmax(0,1fr)', gap: 12, alignItems: 'start' }}>
              <span style={{ width: 30, height: 30, borderRadius: 99, display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 500, background: COR_POPS, color: '#fefefe' }}>{k + 1}</span>
              <span style={{ display: 'grid', gap: 4, paddingTop: 4 }}>
                <span style={{ fontSize: 15, lineHeight: 1.4 }}>{x.titulo}</span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={chip(COR_POPS, `${COR_POPS}14`)}>{TIPO_ROTULO[x.tipo] || x.tipo}</span>
                  {x.tipo !== 'instrucao' && !x.obrigatorio && <span style={{ fontSize: 12.5 }}>opcional</span>}
                </span>
                {x.ajuda && <span style={{ fontSize: 13.5, lineHeight: 1.45 }}>{x.ajuda}</span>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {x.midia && <img src={x.midia} alt="" style={{ marginTop: 4, maxWidth: '100%', maxHeight: 220, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--portal-border,#e2e8f0)' }} />}
              </span>
            </li>
          ))}
        </ol>
      </div>
      )}
      {executar && userProfile?.id && <ModalExecutar popId={det.pop.id} codigo={det.pop.codigo} meuId={userProfile.id} onFechar={() => setExecutar(false)} />}
    </div>
  )
}

// ── Editor do passo a passo, ali mesmo (01/12/2026, José: "os devs devem conseguir alterar a ordem,
// editar as frases e adicionar ou excluir"). Só aparece para quem pode editar o POP e só no RASCUNHO
// (o que está valendo muda por nova versão + aprovação). Salva pelo mesmo caminho do editor do módulo:
// POST /api/pops/[id]/acoes { acao: 'salvar_rascunho' }; a rota confere a permissão e valida cada passo.
// A `chave` de cada passo vai junto: assim o histórico das execuções continua ligado ao mesmo passo.
type PassoEd = { k: string; chave?: string; tipo: string; titulo: string; ajuda: string; obrigatorio: boolean; config: Record<string, unknown>; midia_path: string | null }
const TIPOS_ED = ['check', 'foto', 'numero', 'texto', 'selecao', 'assinatura', 'instrucao']
let seq = 0
const novoPasso = (): PassoEd => ({ k: `n${++seq}`, tipo: 'check', titulo: '', ajuda: '', obrigatorio: true, config: {}, midia_path: null })
const campoEd = { font: 'inherit', fontSize: 14, width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 10,
  border: '1px solid var(--portal-border,#e2e8f0)', background: 'var(--portal-surface,#fefefe)', color: 'inherit' } as const
const btnMini = { ...botaoClaro(), minHeight: 30, padding: '2px 10px', fontSize: 13 }

function EditorPassos({ det, onCancelar, onSalvo }: { det: Detalhe; onCancelar: () => void; onSalvo: () => void }) {
  const [lista, setLista] = useState<PassoEd[]>(() => det.passos.map((p) => ({
    k: p.id, chave: p.chave, tipo: p.tipo, titulo: p.titulo, ajuda: p.ajuda, obrigatorio: p.obrigatorio, config: p.config || {}, midia_path: p.midia_path,
  })))
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const muda = (i: number, x: Partial<PassoEd>) => setLista((l) => l.map((p, j) => (j === i ? { ...p, ...x } : p)))
  const mover = (de: number, para: number) => setLista((l) => {
    if (para < 0 || para >= l.length || de === para) return l
    const n = [...l]; const [p] = n.splice(de, 1); n.splice(para, 0, p); return n
  })
  const inserir = (i: number) => setLista((l) => { const n = [...l]; n.splice(i, 0, novoPasso()); return n })
  const excluir = (i: number) => setLista((l) => l.filter((_, j) => j !== i))
  const cfg = (i: number, k: string, v: unknown) => muda(i, { config: { ...lista[i].config, [k]: v } })

  const salvar = async () => {
    setErro('')
    if (!lista.length) { setErro('O POP precisa de pelo menos um passo.'); return }
    const vazio = lista.findIndex((p) => !p.titulo.trim())
    if (vazio >= 0) { setErro(`Escreva o texto do passo ${vazio + 1}.`); return }
    setOcupado(true)
    try {
      await chamar(`/api/pops/${det.pop.id}/acoes`, { method: 'POST', json: {
        acao: 'salvar_rascunho', versao_id: det.versao.id,
        passos: lista.map((p) => ({ chave: p.chave, tipo: p.tipo, titulo: p.titulo.trim(), ajuda: p.ajuda.trim(), obrigatorio: p.obrigatorio, config: p.config, midia_path: p.midia_path })),
      } })
      onSalvo()
    } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="pnt-sec-tit">Editando o passo a passo · {lista.length} passos</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <button style={btnMini} onClick={onCancelar} disabled={ocupado}>Cancelar</button>
          <button style={{ ...botao(COR_POPS), minHeight: 30, padding: '2px 14px', fontSize: 13 }} onClick={salvar} disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
        </span>
      </div>
      <div style={{ fontSize: 12.5, marginBottom: 10 }}>Arraste um passo para mudar a ordem, ou use Subir e Descer.</div>
      {erro && <div style={{ color: '#b91c1c', fontSize: 13, marginBottom: 10 }}>{erro}</div>}
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 10 }}>
        {lista.map((p, i) => (
          <li key={p.k} draggable onDragStart={() => setArrastando(i)} onDragEnd={() => setArrastando(null)}
            onDragOver={(e) => e.preventDefault()} onDrop={() => { if (arrastando !== null) mover(arrastando, i); setArrastando(null) }}
            style={{ border: '1px solid var(--portal-border,#e2e8f0)', borderRadius: 14, padding: 12, display: 'grid', gap: 8, cursor: 'grab',
              opacity: arrastando === i ? 0.45 : 1, background: 'var(--portal-surface,#fefefe)' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ width: 26, height: 26, borderRadius: 99, display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 500, background: COR_POPS, color: '#fefefe' }}>{i + 1}</span>
              <select value={p.tipo} onChange={(e) => muda(i, { tipo: e.target.value, config: {} })} style={{ ...campoEd, width: 'auto' }} aria-label="Tipo do passo">
                {TIPOS_ED.map((t) => <option key={t} value={t}>{TIPO_ROTULO[t]}</option>)}
              </select>
              {p.tipo !== 'instrucao' && (
                <label style={{ fontSize: 13, display: 'flex', gap: 5, alignItems: 'center' }}>
                  <input type="checkbox" checked={p.obrigatorio} onChange={(e) => muda(i, { obrigatorio: e.target.checked })} />obrigatório
                </label>
              )}
              <span style={{ flex: 1 }} />
              <button style={btnMini} onClick={() => mover(i, i - 1)} disabled={i === 0}>Subir</button>
              <button style={btnMini} onClick={() => mover(i, i + 1)} disabled={i === lista.length - 1}>Descer</button>
              <button style={{ ...btnMini, color: '#b91c1c' }} onClick={() => excluir(i)}>Excluir</button>
            </div>
            <textarea value={p.titulo} onChange={(e) => muda(i, { titulo: e.target.value })} rows={2} maxLength={300}
              placeholder="O que a pessoa faz neste passo" style={{ ...campoEd, resize: 'vertical' }} aria-label={`Texto do passo ${i + 1}`} />
            <input value={p.ajuda} onChange={(e) => muda(i, { ajuda: e.target.value })} maxLength={1000}
              placeholder="Ajuda (opcional): onde fica, o que olhar" style={campoEd} aria-label={`Ajuda do passo ${i + 1}`} />
            {p.tipo === 'selecao' && (
              <input value={((p.config.opcoes as string[]) || []).join(', ')} placeholder="Opções separadas por vírgula (mínimo 2)" style={campoEd}
                onChange={(e) => cfg(i, 'opcoes', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} aria-label="Opções" />
            )}
            {p.tipo === 'numero' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
                <input value={String(p.config.unidade ?? '')} placeholder="Unidade (h, km, R$)" style={campoEd} onChange={(e) => cfg(i, 'unidade', e.target.value)} aria-label="Unidade" />
                <input value={String(p.config.min ?? '')} placeholder="Mínimo" inputMode="decimal" style={campoEd} onChange={(e) => cfg(i, 'min', e.target.value === '' ? undefined : e.target.value)} aria-label="Mínimo" />
                <input value={String(p.config.max ?? '')} placeholder="Máximo" inputMode="decimal" style={campoEd} onChange={(e) => cfg(i, 'max', e.target.value === '' ? undefined : e.target.value)} aria-label="Máximo" />
              </div>
            )}
            {p.tipo === 'assinatura' && (
              <select value={String(p.config.quem || 'executor')} onChange={(e) => cfg(i, 'quem', e.target.value)} style={{ ...campoEd, width: 'auto' }} aria-label="Quem assina">
                <option value="executor">Assina quem faz</option><option value="cliente">Assina o cliente</option>
              </select>
            )}
            <button style={{ ...btnMini, justifySelf: 'start' }} onClick={() => inserir(i + 1)}>Inserir passo abaixo</button>
          </li>
        ))}
      </ol>
      <button style={{ ...botaoClaro(), marginTop: 12 }} onClick={() => inserir(lista.length)}>Adicionar passo no fim</button>
    </div>
  )
}
