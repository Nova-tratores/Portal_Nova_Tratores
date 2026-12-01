'use client'
// POPs — Mapa de processos: um POP para cada processo da empresa (pedido de 22/10/2026).
// 01/12/2026 (José): "deixa o mapa algo mais dinâmico" + juntar com a lista de POPs. Agora é a entrada do módulo:
//   placar → "próximos a fazer" → cartões por área (clicar filtra) → processos em linhas leves → gaveta ao lado
//   com tudo do processo. Marcar vários abre a barra de "dono/prazo/prioridade de uma vez" (PATCH { ids }).
//   POPs que não estão ligados a nenhum processo aparecem no fim ("Outros POPs").
// Sem ícones e sem texto cinza (estilo New Portal do módulo, components/pops/visualPops.ts).
// A situação continua saindo sozinha do POP ligado (lib/pops/processos.ts).
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { chamar, campo, rotulo, botao, botaoClaro, chip, Modal, br, COR_POPS, pagina, vazio, EstadoChip, areasQuePossoCriar, type AreasResp, type PopLista } from './comum'
import ModalNovoPop from './ModalNovoPop'
import { SITUACAO_INFO, PRIORIDADES, type Situacao, type Prioridade, type ResumoMapa } from '@/lib/pops/processos'

interface Processo {
  id: string; area_id: string; titulo: string; tela: string | null; prioridade: Prioridade
  dono_id: string | null; prazo: string | null; observacao: string | null; arquivado: boolean
  situacao: Situacao; atrasado: boolean
  pop: { id: string; codigo: string; titulo: string } | null
  modelo: { id: string; codigo: string } | null
  modelo_codigo: string | null
  pode_editar: boolean; pode_criar_pop: boolean
  rotina?: string | null // repetição do POP ligado ("Todo dia 10")
  sugestao?: boolean // tem rascunho sugerido pronto para criar (lib/pops/rascunhos-sugeridos)
}
interface Area { id: string; sigla: string; nome: string }
interface Usuario { id: string; nome: string; avatar_url: string | null }
interface Resp { processos: Processo[]; resumo: ResumoMapa; hoje: string; areas: Area[]; usuarios: Usuario[]; eu: { userId: string; admin: boolean; areasQueEdito: string[] } }

const ORDEM_PRIORIDADE: Record<Prioridade, number> = { alta: 0, media: 1, baixa: 2 }
const pronto = (s: Situacao) => s === 'publicado' || s === 'publicado_editando'

const CSS = `
.mp-entra { animation: mp-entra .28s ease both }
@keyframes mp-entra { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
.mp-linha { display: grid; grid-template-columns: 26px minmax(220px,1fr) 150px 170px 110px 190px; gap: 12px; align-items: center;
  padding: 10px 14px; border-top: 1px solid var(--portal-border,#eef0f3); cursor: pointer; transition: background .15s }
.mp-linha:hover { background: color-mix(in srgb, ${COR_POPS} 4%, transparent) }
.mp-linha[data-sel="true"] { background: color-mix(in srgb, ${COR_POPS} 8%, transparent) }
@media (max-width: 900px) { .mp-linha { grid-template-columns: 26px 1fr; } .mp-linha > .mp-col { grid-column: 2 } }
.mp-prox { min-width: 230px; flex: 1 1 230px; text-align: left; font: inherit; color: inherit; cursor: pointer;
  background: var(--portal-surface,#fefefe); border: 1px solid var(--portal-border,#e2e8f0); border-radius: 14px; padding: 12px 14px;
  display: grid; gap: 6px; transition: transform .2s, box-shadow .2s }
.mp-prox:hover { transform: translateY(-2px); box-shadow: 0 14px 28px -20px rgba(15,23,42,.55) }
.mp-fundo { position: fixed; inset: 0; background: rgba(15,23,42,.28); z-index: 9000; animation: mp-fade .2s ease both }
.mp-gaveta { position: fixed; top: 0; right: 0; bottom: 0; width: min(540px, 100vw); z-index: 9001; overflow-y: auto;
  background: var(--portal-surface,#fefefe); border-left: 1px solid var(--portal-border,#e2e8f0);
  box-shadow: -20px 0 40px -30px rgba(15,23,42,.6); animation: mp-desliza .25s ease both; padding: 20px 22px 32px }
@keyframes mp-desliza { from { transform: translateX(30px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes mp-fade { from { opacity: 0 } to { opacity: 1 } }
.mp-janela { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 9001; width: min(1120px, calc(100vw - 32px));
  max-height: calc(100vh - 48px); overflow-y: auto; background: var(--portal-surface,#fefefe); border: 1px solid var(--portal-border,#e2e8f0);
  border-radius: 20px; box-shadow: 0 30px 80px -30px rgba(15,23,42,.55); animation: mp-abre .22s ease both }
@keyframes mp-abre { from { opacity: 0; transform: translate(-50%, calc(-50% + 12px)) scale(.98) } to { opacity: 1; transform: translate(-50%, -50%) } }
.mp-jan-topo { display: flex; gap: 16px; align-items: flex-start; padding: 20px 24px 14px; position: sticky; top: 0; z-index: 2;
  background: var(--portal-surface,#fefefe); border-bottom: 1px solid var(--portal-border,#eef0f3) }
.mp-jan-campos { display: grid; grid-template-columns: minmax(200px, 1.3fr) minmax(220px, 1.2fr) minmax(140px, .8fr) auto; gap: 12px;
  padding: 14px 24px; background: color-mix(in srgb, var(--portal-border,#e2e8f0) 22%, transparent); border-bottom: 1px solid var(--portal-border,#eef0f3) }
@media (max-width: 820px) { .mp-jan-campos { grid-template-columns: 1fr 1fr } }
.mp-jan-corpo { padding: 20px 24px 26px; display: grid; gap: 18px }
.mp-resumo { display: grid; gap: 28px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start }
@media (max-width: 820px) { .mp-resumo { grid-template-columns: 1fr } }
.mp-ajustes { border-top: 1px solid var(--portal-border,#e2e8f0); padding-top: 14px; margin-top: 4px }
.mp-ajustes > summary { cursor: pointer; font-size: 15px; font-weight: 500; list-style: none; display: flex; justify-content: space-between }
.mp-ajustes > summary::after { content: 'abrir'; font-size: 13px; font-weight: 400; color: #0f766e }
.mp-ajustes[open] > summary::after { content: 'fechar' }
.mp-sec { display: grid; gap: 6px; padding: 16px 0; border-top: 1px solid var(--portal-border,#eef0f3) }
.mp-sec:first-child { border-top: none; padding-top: 0 }
.mp-sec-tit { font-size: 12.5px; letter-spacing: .02em; color: #0f766e; font-weight: 500 }
.mp-massa { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 8000; width: min(980px, calc(100vw - 24px));
  background: var(--portal-surface,#fefefe); border: 1px solid ${COR_POPS}; border-radius: 16px; padding: 12px 14px;
  box-shadow: 0 20px 40px -24px rgba(15,23,42,.7); display: flex; flex-wrap: wrap; gap: 10px; align-items: center; animation: mp-sobe .22s ease both }
@keyframes mp-sobe { from { transform: translate(-50%, 16px); opacity: 0 } to { transform: translateX(-50%); opacity: 1 } }
`

export default function MapaProcessos() {
  const [d, setD] = useState<Resp | null>(null)
  const [areasPop, setAreasPop] = useState<AreasResp | null>(null)
  const [pops, setPops] = useState<PopLista[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [f, setF] = useState({ area: '', situacao: '', semDono: false, atrasados: false, meus: false, q: '', mes: '' })
  const [aberto, setAberto] = useState<string | null>(null)
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [incluirEm, setIncluirEm] = useState<Area | null>(null)
  const [novo, setNovo] = useState(false)
  const [criandoTodos, setCriandoTodos] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const [m, a, l] = await Promise.all([
        chamar<Resp>('/api/pops/processos'),
        chamar<AreasResp>('/api/pops/areas').catch(() => null),
        chamar<{ pops: PopLista[] }>('/api/pops').catch(() => ({ pops: [] as PopLista[] })),
      ])
      setD(m); setAreasPop(a); setPops(l.pops); setErro(null)
    } catch (e) { setErro((e as Error).message) }
  }, [])
  // carregar ao montar: o setState vem depois do fetch (padrão do portal, ver CentralNav)
  useEffect(() => { carregar() }, [carregar])

  const usuarioPor = useMemo(() => new Map((d?.usuarios || []).map((u) => [u.id, u])), [d])
  const areaPor = useMemo(() => new Map((d?.areas || []).map((a) => [a.id, a])), [d])
  const lista = useMemo(() => {
    if (!d) return []
    const q = f.q.trim().toLowerCase()
    return d.processos.filter((p) =>
      (!f.area || p.area_id === f.area)
      && (!f.situacao || p.situacao === f.situacao)
      && (!f.semDono || !p.dono_id)
      && (!f.atrasados || p.atrasado)
      && (!f.meus || p.dono_id === d.eu.userId)
      && (!f.mes || colunaDoMes(p, d.hoje) === f.mes)
      && (!q || p.titulo.toLowerCase().includes(q) || (p.pop?.codigo || '').toLowerCase().includes(q) || (p.tela || '').toLowerCase().includes(q)))
      .sort((x, y) => ORDEM_PRIORIDADE[x.prioridade] - ORDEM_PRIORIDADE[y.prioridade] || SITUACAO_INFO[x.situacao].ordem - SITUACAO_INFO[y.situacao].ordem)
  }, [d, f])

  // Próximos a fazer: não prontos, com quem fazer; vencidos primeiro, depois prazo mais perto e prioridade.
  const proximos = useMemo(() => (d?.processos || [])
    .filter((p) => !pronto(p.situacao) && p.dono_id && (!f.meus || p.dono_id === d?.eu.userId))
    .sort((x, y) => Number(y.atrasado) - Number(x.atrasado)
      || (x.prazo || '9999').localeCompare(y.prazo || '9999')
      || ORDEM_PRIORIDADE[x.prioridade] - ORDEM_PRIORIDADE[y.prioridade])
    .slice(0, 5), [d, f.meus])

  if (erro) return <div style={pagina}><div style={vazio}>{erro}</div></div>
  if (!d) return <div style={pagina}><div style={vazio}>Carregando o mapa…</div></div>

  const r = d.resumo
  const filtro = (k: keyof typeof f, v: string | boolean) => { setF((x) => ({ ...x, [k]: v })); setSel(new Set()) }
  const editaveis = lista.filter((p) => p.pode_editar)
  const sugeridos = d.processos.filter((p) => !p.pop && p.sugestao && p.pode_criar_pop)
  const criarTodos = async () => {
    if (!window.confirm(`Criar ${sugeridos.length} POPs em rascunho, já escritos a partir das telas do portal?

Nada passa a valer: cada um precisa ser revisado e aprovado antes.`)) return
    setCriandoTodos(true)
    try {
      const x = await chamar<{ criados: number; falhas: { titulo: string; erro: string }[] }>('/api/pops/processos', { method: 'PATCH', json: { acao: 'criar_rascunhos' } })
      window.dispatchEvent(new Event('pops-mudou'))
      setAviso(`${x.criados} POPs criados em rascunho.${x.falhas.length ? ` ${x.falhas.length} deram erro: ${x.falhas.map((q) => q.titulo).join('; ')}.` : ''} Agora é revisar cada um e enviar para aprovação.`)
      await carregar()
    } catch (e) { setAviso((e as Error).message) } finally { setCriandoTodos(false) }
  }
  const posso = areasQuePossoCriar(areasPop)
  const ligados = new Set(d.processos.map((p) => p.pop?.id).filter(Boolean))
  const outros = pops.filter((p) => !p.eh_template && !p.arquivado && !ligados.has(p.id) && (!f.area || p.area_id === f.area)
    && (!f.q.trim() || `${p.codigo} ${p.titulo}`.toLowerCase().includes(f.q.trim().toLowerCase())))
  const procAberto = aberto ? d.processos.find((p) => p.id === aberto) || null : null
  const marcar = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const grupos = (f.area ? d.areas.filter((a) => a.id === f.area) : d.areas)
    .map((a) => ({ area: a, ps: lista.filter((p) => p.area_id === a.id) }))
    .filter((g) => g.ps.length || (f.area && d.eu.areasQueEdito.includes(g.area.id)))

  return (
    <div style={{ ...pagina, paddingBottom: sel.size ? 120 : 60 }}>
      <style>{CSS}</style>

      {/* Placar */}
      <section className="mp-entra" style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input id="mp-busca" value={f.q} onChange={(e) => filtro('q', e.target.value)} placeholder="Buscar processo, POP ou tela" style={{ ...campo, width: 260 }} />
          {posso.length > 0 && <button onClick={() => setNovo(true)} style={botao(COR_POPS)}>Novo POP</button>}
          {sugeridos.length > 0 && (
            <button onClick={criarTodos} disabled={criandoTodos} style={botaoClaro()}
              title="Cria um rascunho já escrito para cada processo sem POP. Nada vale antes de ser revisado e aprovado.">
              {criandoTodos ? `Criando ${sugeridos.length} rascunhos…` : `Criar os ${sugeridos.length} rascunhos sugeridos`}
            </button>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(['sem_pop', 'rascunho', 'em_revisao', 'publicado'] as Situacao[])
            .filter((s) => f.situacao === s || (s === 'publicado' ? r.porSituacao.publicado + r.porSituacao.publicado_editando : r.porSituacao[s]) > 0).map((s) => (
            <Filtro key={s} ativo={f.situacao === s} cor={SITUACAO_INFO[s].cor} onClick={() => filtro('situacao', f.situacao === s ? '' : s)}>
              {SITUACAO_INFO[s].label} {s === 'publicado' ? r.porSituacao.publicado + r.porSituacao.publicado_editando : r.porSituacao[s]}
            </Filtro>
          ))}
          {(r.semDono > 0 || f.semDono) && <Filtro ativo={f.semDono} cor="#b45309" onClick={() => filtro('semDono', !f.semDono)}>Sem dono {r.semDono}</Filtro>}
          {r.atrasados > 0 && <Filtro ativo={f.atrasados} cor="#b91c1c" onClick={() => filtro('atrasados', !f.atrasados)}>Prazo vencido {r.atrasados}</Filtro>}
          <Filtro ativo={f.meus} cor={COR_POPS} onClick={() => filtro('meus', !f.meus)}>Só os meus</Filtro>
        </div>
      </section>

      {/* Próximos a fazer */}
      <section className="mp-entra" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 500, margin: '0 0 10px' }}>Próximos a fazer</h2>
        {proximos.length ? (
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
            {proximos.map((p) => (
              <button key={p.id} className="mp-prox" onClick={() => setAberto(p.id)}>
                <span style={{ fontSize: 12.5 }}>{areaPor.get(p.area_id)?.sigla} · {usuarioPor.get(p.dono_id!)?.nome?.split(' ')[0]}</span>
                <span style={{ fontSize: 14.5, fontWeight: 500, lineHeight: 1.3 }}>{p.titulo}</span>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <Situ s={p.situacao} />
                  {p.prazo && <span style={chip(p.atrasado ? '#b91c1c' : COR_POPS, p.atrasado ? '#b91c1c1a' : `${COR_POPS}14`)}>{p.atrasado ? 'venceu ' : 'até '}{br(p.prazo).slice(0, 5)}</span>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div style={{ border: '1px dashed var(--portal-border,#e2e8f0)', borderRadius: 14, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 300px', fontSize: 14 }}>
              {f.meus ? 'Nenhum processo seu para escrever agora.' : 'Ninguém está com processo para escrever ainda. O primeiro passo é escolher um dono para cada um.'}
            </span>
            {!f.meus && editaveis.some((p) => !p.dono_id) && (
              <button style={botao(COR_POPS)} onClick={() => { setF((x) => ({ ...x, semDono: true })); setSel(new Set(d.processos.filter((p) => p.pode_editar && !p.dono_id && (!f.area || p.area_id === f.area)).map((p) => p.id))) }}>
                Escolher donos agora
              </button>
            )}
          </div>
        )}
      </section>

      {/* Gráficos: rosca, corrida por área e plano por mês */}
      <Graficos d={d} f={f} onCelula={(area, mes) => {
        const igual = f.area === area && f.mes === mes
        setF((x) => ({ ...x, area: igual ? '' : area, mes: igual ? '' : mes }))
        // "Sem prazo": já marca os que eu posso editar, para dar prazo a todos de uma vez na barra de baixo
        setSel(!igual && mes === 'sem'
          ? new Set(d.processos.filter((p) => p.pode_editar && !pronto(p.situacao) && !p.prazo && (!area || p.area_id === area)).map((p) => p.id))
          : new Set())
      }} />

      {aviso && <div style={{ border: '1px solid var(--portal-border,#e2e8f0)', borderRadius: 12, padding: '10px 14px', marginBottom: 12, fontSize: 14 }} role="status">{aviso}</div>}

      {/* Processos */}
      {!grupos.length ? <div style={vazio}>Nenhum processo com esses filtros.</div> : grupos.map(({ area: a, ps }) => {
        const edito = d.eu.areasQueEdito.includes(a.id)
        const marcaveis = ps.filter((p) => p.pode_editar)
        const todosMarcados = marcaveis.length > 0 && marcaveis.every((p) => sel.has(p.id))
        return (
          <section key={a.id} className="mp-entra" style={{ border: '1px solid var(--portal-border,#e2e8f0)', borderRadius: 16, marginBottom: 14, overflow: 'hidden', background: 'var(--portal-surface,#fefefe)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', flexWrap: 'wrap' }}>
              {marcaveis.length > 0 && (
                <input type="checkbox" aria-label={`Marcar todos de ${a.nome}`} checked={todosMarcados}
                  onChange={() => setSel((s) => { const n = new Set(s); marcaveis.forEach((p) => (todosMarcados ? n.delete(p.id) : n.add(p.id))); return n })} />
              )}
              <span style={{ fontSize: 16, fontWeight: 500, flex: 1 }}>{a.nome} <span style={{ fontSize: 13 }}>· {ps.length} {ps.length === 1 ? 'processo' : 'processos'}</span></span>
              {edito && <button style={botaoClaro()} onClick={() => setIncluirEm(a)}>Incluir processo</button>}
            </div>
            {ps.map((p) => {
              const dono = p.dono_id ? usuarioPor.get(p.dono_id) : null
              return (
                <div key={p.id} className="mp-linha" data-sel={sel.has(p.id)} onClick={() => setAberto(p.id)}>
                  <span onClick={(e) => e.stopPropagation()}>
                    {p.pode_editar && <input type="checkbox" aria-label={`Marcar ${p.titulo}`} checked={sel.has(p.id)} onChange={() => marcar(p.id)} />}
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14.5, fontWeight: 500 }}>{p.titulo}</span>
                    <span style={{ fontSize: 12.5 }}>{p.tela || 'sem tela'}{p.prioridade === 'alta' ? ' · prioridade alta' : ''}</span>
                    {p.rotina && <span style={{ ...chip(COR_POPS, `${COR_POPS}14`), marginLeft: 6 }}>{p.rotina.split(',')[0]}</span>}
                  </span>
                  <span className="mp-col"><Situ s={p.situacao} /></span>
                  <span className="mp-col" style={{ fontSize: 13.5, color: dono ? undefined : '#b45309' }}>{dono?.nome || 'sem dono'}</span>
                  <span className="mp-col" style={{ fontSize: 13.5, color: p.atrasado ? '#b91c1c' : undefined }}>{p.prazo ? `${p.atrasado ? 'venceu ' : ''}${br(p.prazo)}` : 'indeterminado'}</span>
                  <span className="mp-col" onClick={(e) => e.stopPropagation()}>
                    {p.pop ? <Link href={`/pops/${p.pop.id}`} style={{ color: COR_POPS, fontWeight: 500, textDecoration: 'none' }}>{p.pop.codigo}</Link>
                      : p.pode_criar_pop ? <BotaoCriar p={p} onFeito={async (msg) => { setAviso(msg); await carregar() }} />
                      : <span style={{ fontSize: 13 }}>falta criar</span>}
                  </span>
                </div>
              )
            })}
          </section>
        )
      })}

      {/* POPs que não estão ligados a processo nenhum */}
      {outros.length > 0 && (
        <section className="mp-entra" style={{ border: '1px solid var(--portal-border,#e2e8f0)', borderRadius: 16, overflow: 'hidden', background: 'var(--portal-surface,#fefefe)', marginTop: 6 }}>
          <div style={{ padding: '12px 14px', fontSize: 16, fontWeight: 500 }}>Outros POPs <span style={{ fontSize: 13 }}>· sem processo no mapa</span></div>
          {outros.map((p) => (
            <Link key={p.id} href={`/pops/${p.id}`} className="mp-linha" style={{ gridTemplateColumns: '90px 1fr auto', textDecoration: 'none', color: 'inherit' }}>
              <span style={{ color: COR_POPS, fontWeight: 500 }}>{p.codigo}</span>
              <span>{p.titulo}</span>
              <span style={{ display: 'flex', gap: 6 }}>
                {p.rotina && <span style={chip(COR_POPS, `${COR_POPS}14`)} title={p.rotina}>{p.rotina.split(',')[0]}</span>}
                {p.publicada && <EstadoChip estado="publicado" numero={p.publicada.numero} />}
                {p.edicao && <EstadoChip estado={p.edicao.estado} numero={p.edicao.numero} />}
              </span>
            </Link>
          ))}
        </section>
      )}

      {sel.size > 0 && <BarraMassa ids={[...sel]} usuarios={d.usuarios} onLimpar={() => setSel(new Set())}
        onFeito={async (n) => { setSel(new Set()); setAviso(`${n} ${n === 1 ? 'processo atualizado' : 'processos atualizados'}.`); await carregar() }} />}
      {procAberto && <Gaveta p={procAberto} area={areaPor.get(procAberto.area_id)} usuarios={d.usuarios} onFechar={() => setAberto(null)}
        onSalvo={async (msg) => { if (msg) setAviso(msg); await carregar() }} />}
      {incluirEm && <ModalIncluir area={incluirEm} onFechar={() => setIncluirEm(null)} onSalvo={async () => { setIncluirEm(null); await carregar() }} />}
      {novo && areasPop && <ModalNovoPop areas={posso} admin={areasPop.eu.admin} usuarios={d.usuarios} onFechar={() => setNovo(false)} />}
    </div>
  )
}

function Filtro({ ativo, cor, onClick, children }: { ativo: boolean; cor: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={ativo} style={{
      ...chip(ativo ? '#fefefe' : cor, ativo ? cor : `${cor}14`), border: `1px solid ${ativo ? cor : `${cor}40`}`, cursor: 'pointer',
      padding: '4px 11px', fontSize: 13, transition: 'background .15s, color .15s',
    }}>{children}</button>
  )
}

function Situ({ s }: { s: Situacao }) {
  const i = SITUACAO_INFO[s]
  return <span style={chip(i.cor, `${i.cor}1a`)}>{i.label}</span>
}

function BotaoCriar({ p, onFeito }: { p: Processo; onFeito: (msg: string) => void }) {
  const [ocupado, setOcupado] = useState(false)
  const criar = async () => {
    setOcupado(true)
    try {
      const r = await chamar<{ codigo: string; origem: string | null }>('/api/pops/processos', { method: 'PATCH', json: { id: p.id, acao: 'criar_pop' } })
      window.dispatchEvent(new Event('pops-mudou'))
      onFeito(r.origem === 'rascunho sugerido'
        ? `POP ${r.codigo} criado em rascunho, já com os passos sugeridos. Abra para revisar e enviar para aprovação.`
        : `POP ${r.codigo} criado em rascunho${r.origem ? ` a partir do modelo ${r.origem}` : ''}. Abra o POP para escrever os passos.`)
    } catch (e) { onFeito((e as Error).message) } finally { setOcupado(false) }
  }
  return <button style={{ ...botao(COR_POPS), minHeight: 32, padding: '6px 12px' }} disabled={ocupado} onClick={criar}>{ocupado ? 'Criando…' : p.sugestao ? 'Criar POP (já vem escrito)' : p.modelo ? 'Criar do modelo' : 'Criar POP'}</button>
}

// Barra que aparece embaixo quando há processos marcados.
function BarraMassa({ ids, usuarios, onLimpar, onFeito }: { ids: string[]; usuarios: Usuario[]; onLimpar: () => void; onFeito: (n: number) => void }) {
  const [dono, setDono] = useState('')
  const [prazo, setPrazo] = useState('')
  const [prio, setPrio] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const nada = !dono && !prazo && !prio
  const aplicar = async () => {
    setOcupado(true); setMsg(null)
    const json: Record<string, unknown> = { ids }
    if (dono) json.dono_id = dono === '__tirar' ? null : dono
    if (prazo) json.prazo = prazo
    if (prio) json.prioridade = prio
    try { const r = await chamar<{ alterados: number }>('/api/pops/processos', { method: 'PATCH', json }); onFeito(r.alterados) }
    catch (e) { setMsg((e as Error).message) } finally { setOcupado(false) }
  }
  return (
    <div className="mp-massa" role="region" aria-label="Mudar vários processos">
      <span style={{ fontWeight: 500, fontSize: 14 }}>{ids.length} {ids.length === 1 ? 'marcado' : 'marcados'}</span>
      <select aria-label="Dono" value={dono} onChange={(e) => setDono(e.target.value)} style={{ ...campo, width: 210 }}>
        <option value="">Dono: não mudar</option>
        <option value="__tirar">Tirar o dono</option>
        {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
      </select>
      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>Prazo
        <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} style={{ ...campo, width: 150 }} />
      </label>
      <select aria-label="Prioridade" value={prio} onChange={(e) => setPrio(e.target.value)} style={{ ...campo, width: 170 }}>
        <option value="">Prioridade: não mudar</option>
        {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      <span style={{ flex: 1 }} />
      {msg && <span style={{ color: '#b91c1c', fontSize: 13, flexBasis: '100%' }}>{msg}</span>}
      <button style={botaoClaro()} onClick={onLimpar}>Desmarcar</button>
      <button style={{ ...botao(COR_POPS), opacity: nada ? .5 : 1 }} disabled={ocupado || nada} onClick={aplicar}>{ocupado ? 'Salvando…' : 'Aplicar'}</button>
    </div>
  )
}

// Gaveta ao lado com tudo do processo.
// Janela do processo (01/12/2026, José: "modal grande no meio da tela", com dono, prazo e
// prioridade em cima, e o porquê + passo a passo explicados ali mesmo).
function Gaveta({ p, area, usuarios, onFechar, onSalvo }: { p: Processo; area?: Area; usuarios: Usuario[]; onFechar: () => void; onSalvo: (msg?: string) => void }) {
  const [v, setV] = useState({ titulo: p.titulo, tela: p.tela || '', observacao: p.observacao || '', dono_id: p.dono_id || '', prazo: p.prazo || '', prioridade: p.prioridade })
  const [popId, setPopId] = useState(p.pop?.id || '')
  const [popsArea, setPopsArea] = useState<Array<{ id: string; codigo: string; titulo: string }>>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    if (!p.pode_editar) return
    chamar<{ pops: Array<{ id: string; codigo: string; titulo: string; eh_template: boolean }> }>(`/api/pops?area=${p.area_id}`)
      .then((r) => setPopsArea(r.pops.filter((x) => !x.eh_template))).catch(() => {})
  }, [p.area_id, p.pode_editar])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc)
  }, [onFechar])

  const mudou = v.titulo !== p.titulo || v.tela !== (p.tela || '') || v.observacao !== (p.observacao || '') || v.dono_id !== (p.dono_id || '')
    || v.prazo !== (p.prazo || '') || v.prioridade !== p.prioridade || popId !== (p.pop?.id || '')
  const salvar = async (extra?: Record<string, unknown>) => {
    setOcupado(true); setMsg(null)
    try {
      await chamar('/api/pops/processos', { method: 'PATCH', json: { id: p.id, ...v, dono_id: v.dono_id || null, prazo: v.prazo || null, ...extra } })
      if (popId !== (p.pop?.id || '')) await chamar('/api/pops/processos', { method: 'PATCH', json: { id: p.id, acao: 'vincular', pop_id: popId || null } })
      onSalvo(extra?.arquivado ? `"${p.titulo}" saiu do mapa.` : 'Salvo.')
      if (extra?.arquivado) onFechar()
    } catch (e) { setMsg((e as Error).message) } finally { setOcupado(false) }
  }
  const nomeDono = usuarios.find((u) => u.id === p.dono_id)?.nome
  const ed = p.pode_editar
  const prio = PRIORIDADES.find((x) => x.id === p.prioridade)?.label

  return (
    <>
      <div className="mp-fundo" onClick={onFechar} />
      <div className="mp-janela" role="dialog" aria-modal="true" aria-label={p.titulo}>
        {/* Cabeçalho */}
        <div className="mp-jan-topo">
          <div style={{ minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: 13 }}>{area?.nome}{p.pop ? ` · ${p.pop.codigo}` : ''}</span>
            {ed ? <input aria-label="Nome do processo" value={v.titulo} onChange={(e) => setV({ ...v, titulo: e.target.value })}
                style={{ ...campo, fontSize: 21, fontWeight: 500, margin: '2px 0 6px -8px', border: '1px solid transparent', padding: '4px 8px', background: 'transparent' }} />
              : <h2 style={{ fontSize: 21, fontWeight: 500, margin: '2px 0 6px' }}>{p.titulo}</h2>}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Situ s={p.situacao} />
              {p.atrasado && <span style={chip('#b91c1c', '#b91c1c1a')}>prazo vencido</span>}
            </div>
          </div>
          <button onClick={onFechar} style={{ ...botaoClaro(), minHeight: 34, padding: '4px 14px' }}>Fechar</button>
        </div>

        {/* Dono, prazo e prioridade: em cima */}
        {ed ? (
          <div className="mp-jan-campos">
            <label><span style={rotulo}>Responsável pelo POP</span>
              <select value={v.dono_id} onChange={(e) => setV({ ...v, dono_id: e.target.value })} style={campo}>
                <option value="">Ainda sem responsável</option>
                {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </label>
            <label><span style={rotulo}>Prazo</span>
              <span style={{ display: 'flex', gap: 6 }}>
                <select value={v.prazo ? 'data' : ''} style={{ ...campo, flex: v.prazo ? '0 0 130px' : 1 }}
                  onChange={(e) => setV({ ...v, prazo: e.target.value === 'data' ? (p.prazo || somarDiasISO(30)) : '' })}>
                  <option value="">Indeterminado</option>
                  <option value="data">Com data</option>
                </select>
                {v.prazo && <input type="date" aria-label="Data do prazo" value={v.prazo} onChange={(e) => setV({ ...v, prazo: e.target.value })} style={{ ...campo, flex: 1 }} />}
              </span>
            </label>
            <label><span style={rotulo}>Prioridade</span>
              <select value={v.prioridade} onChange={(e) => setV({ ...v, prioridade: e.target.value as Prioridade })} style={campo}>
                {PRIORIDADES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>
            <button style={{ ...botao(COR_POPS), opacity: mudou ? 1 : .45, alignSelf: 'end', minHeight: 42 }} disabled={ocupado || !mudou || v.titulo.trim().length < 3} onClick={() => salvar()}>
              {ocupado ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        ) : (
          <div className="mp-jan-campos" style={{ fontSize: 14 }}>
            <span><span style={rotulo}>Responsável pelo POP</span>{nomeDono || 'ainda sem responsável'}</span>
            <span><span style={rotulo}>Prazo</span>{p.prazo ? br(p.prazo) : 'indeterminado'}</span>
            <span><span style={rotulo}>Prioridade</span>{prio}</span>
          </div>
        )}
        {msg && <div style={{ color: '#b91c1c', fontSize: 13, margin: '0 24px 8px' }}>{msg}</div>}

        {/* Corpo: o porquê e o passo a passo */}
        <div className="mp-jan-corpo">
          {p.pop ? <ResumoDoPop pop={p.pop} situacao={p.situacao} tela={p.tela} /> : (
            <div style={{ border: '1px dashed var(--portal-border,#e2e8f0)', borderRadius: 14, padding: 18, display: 'grid', gap: 10 }}>
              <span style={{ fontSize: 15 }}>Este processo ainda não tem POP.{p.sugestao ? ' Já existe um rascunho sugerido, escrito a partir da tela: é só criar e revisar.' : p.modelo ? ` Existe o modelo ${p.modelo.codigo} para começar.` : ''}</span>
              {p.pode_criar_pop && <BotaoCriar p={p} onFeito={(m) => onSalvo(m)} />}
              {p.tela && <Link href={p.tela} style={{ fontSize: 13.5, color: COR_POPS }}>Abrir a tela onde acontece ({p.tela})</Link>}
            </div>
          )}

          {ed && (
            <details className="mp-ajustes">
              <summary>Mais opções</summary>
              <div style={{ display: 'grid', gap: 12, paddingTop: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
                <label><span style={rotulo}>Tela no portal onde acontece</span><input value={v.tela} onChange={(e) => setV({ ...v, tela: e.target.value })} placeholder="/pos" style={campo} /></label>
                <label><span style={rotulo}>POP ligado</span>
                  <select value={popId} onChange={(e) => setPopId(e.target.value)} style={campo}>
                    <option value="">Nenhum</option>
                    {popsArea.map((x) => <option key={x.id} value={x.id}>{x.codigo} · {x.titulo}</option>)}
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}><span style={rotulo}>Observação</span><textarea value={v.observacao} onChange={(e) => setV({ ...v, observacao: e.target.value })} rows={2} style={{ ...campo, resize: 'vertical' }} /></label>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button style={botaoClaro()} disabled={ocupado} onClick={() => { if (confirm('Tirar este processo do mapa?')) salvar({ arquivado: true }) }}>Tirar do mapa</button>
                </div>
              </div>
            </details>
          )}
        </div>
      </div>
    </>
  )
}

function ModalIncluir({ area, onFechar, onSalvo }: { area: Area; onFechar: () => void; onSalvo: () => void }) {
  const [titulo, setTitulo] = useState('')
  const [tela, setTela] = useState('')
  const [prioridade, setPrioridade] = useState<Prioridade>('media')
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const salvar = async () => {
    setOcupado(true); setMsg(null)
    try { await chamar('/api/pops/processos', { json: { area_id: area.id, titulo, tela, prioridade } }); onSalvo() }
    catch (e) { setMsg((e as Error).message); setOcupado(false) }
  }
  return (
    <Modal titulo={`Incluir processo · ${area.nome}`} onFechar={onFechar}>
      <div style={{ display: 'grid', gap: 12 }}>
        <label><span style={rotulo}>Processo</span><input id="in-titulo" autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Lavagem da máquina antes da entrega" style={campo} /></label>
        <label><span style={rotulo}>Tela no portal (opcional)</span><input id="in-tela" value={tela} onChange={(e) => setTela(e.target.value)} placeholder="/pos" style={campo} /></label>
        <label><span style={rotulo}>Prioridade</span>
          <select id="in-prio" value={prioridade} onChange={(e) => setPrioridade(e.target.value as Prioridade)} style={campo}>
            {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        {msg && <div style={{ color: '#b91c1c', fontSize: 13 }}>{msg}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button style={botaoClaro()} onClick={onFechar}>Cancelar</button>
          <button style={botao(COR_POPS)} disabled={ocupado || titulo.trim().length < 3} onClick={salvar}>Incluir</button>
        </div>
      </div>
    </Modal>
  )
}


// ── Gráficos do Mapa (01/12/2026, José: "gráficos modernos, algo mais dinâmico") ─────────────
// Três leituras: a rosca (onde o módulo está), as barras por área (quem está andando) e as colunas
// por mês (o plano, pelo prazo). Cor = etapa do POP numa rampa de UM tom (validada: dataviz
// --ordinal): rascunho claro → em revisão → valendo escuro; o que falta é o trilho neutro.
// Cada processo cai no mês do seu prazo; não pronto com prazo vencido vai para "Atrasado".
const mesDe = (iso: string) => iso.slice(0, 7)
function colunaDoMes(p: Processo, hoje: string): string {
  if (!p.prazo) return 'sem'
  if (!pronto(p.situacao) && p.prazo < hoje) return 'atrasado'
  return mesDe(p.prazo)
}
function somaMes(ym: string, n: number) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const nomeMes = (ym: string) => `${MESES_CURTOS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`

const ETAPAS = [
  { id: 'valendo', label: 'Valendo', cor: '#0b5e57' },
  { id: 'revisao', label: 'Em revisão', cor: '#2a8f83' },
  { id: 'rascunho', label: 'Rascunho', cor: '#6ab8ac' },
  { id: 'falta', label: 'Sem POP', cor: 'var(--gr-trilho)' },
] as const
type Etapa = (typeof ETAPAS)[number]['id']
const etapaDe = (s: Situacao): Etapa =>
  pronto(s) ? 'valendo' : s === 'em_revisao' ? 'revisao' : s === 'rascunho' ? 'rascunho' : 'falta'
const contar = (ps: Processo[]) => {
  const c: Record<Etapa, number> = { valendo: 0, revisao: 0, rascunho: 0, falta: 0 }
  for (const p of ps) c[etapaDe(p.situacao)]++
  return c
}

const CSS_GRAFICOS = `
.gr { --gr-trilho: #e3e8ee; --gr-linha: #eef1f4 }
@media (prefers-color-scheme: dark) { .gr { --gr-trilho: #343a40; --gr-linha: #2a2f35 } }
.gr-cartao { background: var(--portal-surface,#fefefe); border: 1px solid var(--portal-border,#e2e8f0); border-radius: 18px; padding: 18px 20px; min-width: 0 }
.gr-tit { font-size: 15px; font-weight: 500; margin: 0 0 2px }
.gr-sub { font-size: 13px; margin: 0 0 14px }
.gr-arco { animation: gr-arco 1.1s cubic-bezier(.2,.8,.2,1) both }
@keyframes gr-arco { from { stroke-dasharray: 0 1000 } }
.gr-cresce { transform-origin: left; animation: gr-cresce .9s cubic-bezier(.2,.8,.2,1) both }
@keyframes gr-cresce { from { transform: scaleX(0) } }
.gr-sobe { transform-origin: bottom; animation: gr-sobe .9s cubic-bezier(.2,.8,.2,1) both }
@keyframes gr-sobe { from { transform: scaleY(0) } }
.gr-area { display: grid; grid-template-columns: 120px minmax(0,1fr) 74px; gap: 12px; align-items: center; width: 100%;
  font: inherit; color: inherit; background: none; border: none; border-radius: 10px; padding: 7px 8px; cursor: pointer; text-align: left;
  transition: background .15s }
.gr-area:hover, .gr-area[aria-pressed="true"] { background: color-mix(in srgb, #0b5e57 7%, transparent) }
.gr-col { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; display: grid; justify-items: center; gap: 6px; height: 100%; align-content: end }
.gr-col:disabled { cursor: default }
.gr-col:hover:not(:disabled) .gr-pilha, .gr-col[aria-pressed="true"] .gr-pilha { filter: brightness(1.08); outline: 2px solid color-mix(in srgb, #0b5e57 40%, transparent); outline-offset: 2px }
.gr-dica { position: fixed; z-index: 9600; pointer-events: none; background: var(--portal-surface,#fefefe); border: 1px solid var(--portal-border,#e2e8f0);
  border-radius: 10px; padding: 8px 10px; font-size: 12.5px; box-shadow: 0 12px 28px -18px rgba(15,23,42,.6); min-width: 140px }
`

interface Dica { x: number; y: number; titulo: string; linhas: [string, string, number][] }
function linhasDica(c: Record<Etapa, number>): Dica['linhas'] {
  return ETAPAS.map((e) => [e.label, e.cor, c[e.id]] as [string, string, number])
}

function Legenda() {
  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5 }}>
      {ETAPAS.map((e) => (
        <span key={e.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: e.cor }} />{e.label}
        </span>
      ))}
    </div>
  )
}

// Rosca: onde o módulo inteiro está
function Rosca({ c, total, onDica }: { c: Record<Etapa, number>; total: number; onDica: (d: Dica | null) => void }) {
  const R = 62, L = 2 * Math.PI * R, VAO = total > 1 ? 3 : 0
  const visiveis = ETAPAS.filter((e) => e.id !== 'falta' && c[e.id] > 0)
  const parte = (id: Etapa) => (c[id] / Math.max(1, total)) * L
  const fatias = visiveis.map((e, i) => ({
    e, comp: Math.max(0, parte(e.id) - VAO), atraso: i * 0.15,
    ini: visiveis.slice(0, i).reduce((soma, x) => soma + parte(x.id), 0),
  }))
  const pct = total ? Math.round((c.valendo / total) * 100) : 0
  return (
    <div style={{ position: 'relative', width: 168, height: 168, flex: 'none' }}
      onMouseMove={(ev) => onDica({ x: ev.clientX, y: ev.clientY, titulo: `${total} processos`, linhas: linhasDica(c) })}
      onMouseLeave={() => onDica(null)}>
      <svg viewBox="0 0 160 160" width="168" height="168" role="img" aria-label={`${c.valendo} de ${total} processos com POP valendo`}>
        <circle cx="80" cy="80" r={R} fill="none" stroke="var(--gr-trilho)" strokeWidth="16" />
        <g transform="rotate(-90 80 80)">
          {fatias.map((f) => (
            <circle key={f.e.id} className="gr-arco" cx="80" cy="80" r={R} fill="none" stroke={f.e.cor} strokeWidth="16" strokeLinecap="butt"
              style={{ strokeDasharray: `${f.comp} ${L}`, strokeDashoffset: -f.ini, animationDelay: `${f.atraso}s` }} />
          ))}
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center' }}>
        <span style={{ fontSize: 34, fontWeight: 500, lineHeight: 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-.02em' }}>{pct}%</span>
        <span style={{ fontSize: 12.5, marginTop: 4 }}>valendo</span>
      </div>
    </div>
  )
}

function Graficos({ d, f, onCelula }: { d: Resp; f: { area: string; mes: string }; onCelula: (area: string, mes: string) => void }) {
  const [dica, setDica] = useState<Dica | null>(null)
  const hoje = d.hoje
  const geral = contar(d.processos)
  const total = d.processos.length

  // Barras por área: quem está mais adiantado primeiro
  const areas = d.areas.map((a) => {
    const ps = d.processos.filter((p) => p.area_id === a.id)
    const c = contar(ps)
    return { a, ps, c, nota: (c.valendo * 3 + c.revisao * 2 + c.rascunho) / Math.max(1, ps.length * 3) }
  }).filter((x) => x.ps.length).sort((x, y) => y.nota - x.nota || y.ps.length - x.ps.length)

  // Colunas por mês: do mês atual até o último prazo (6 a 12 meses), mais "Atrasado" se houver
  const atual = mesDe(hoje)
  const ultimo = d.processos.reduce((m, p) => (p.prazo && mesDe(p.prazo) > m ? mesDe(p.prazo) : m), somaMes(atual, 5))
  const meses: string[] = []
  for (let k = 0; k < 12; k++) { const m = somaMes(atual, k); if (m > ultimo) break; meses.push(m) }
  const atrasados = d.processos.filter((p) => colunaDoMes(p, hoje) === 'atrasado')
  const colunas = [...(atrasados.length ? ['atrasado'] : []), ...meses].map((id) => {
    const ps = d.processos.filter((p) => colunaDoMes(p, hoje) === id)
    return { id, nome: id === 'atrasado' ? 'Atrasado' : nomeMes(id), ps, c: contar(ps) }
  })
  const maxCol = Math.max(1, ...colunas.map((c) => c.ps.length))
  const semPrazo = d.processos.filter((p) => !p.prazo)
  const semPrazoAberto = semPrazo.filter((p) => !pronto(p.situacao)).length
  const ALTURA = 150

  return (
    <section className="gr mp-entra" style={{ display: 'grid', gap: 14, marginBottom: 20 }}>
      <style>{CSS_GRAFICOS}</style>

      <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' }}>
        {/* Rosca */}
        <div className="gr-cartao" style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
          <Rosca c={geral} total={total} onDica={setDica} />
          <div style={{ display: 'grid', gap: 10, flex: '1 1 150px' }}>
            <div>
              <p className="gr-tit">Onde o módulo está</p>
              <p className="gr-sub" style={{ margin: 0 }}>{total} processos da empresa</p>
            </div>
            {ETAPAS.map((e) => (
              <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: e.cor, flex: 'none' }} />
                <span style={{ flex: 1 }}>{e.label}</span>
                <span style={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{geral[e.id]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Barras por área */}
        <div className="gr-cartao" style={{ gridColumn: 'span 2' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
            <div>
              <p className="gr-tit">Corrida por área</p>
              <p className="gr-sub">Clique numa área para ver só os processos dela</p>
            </div>
            <Legenda />
          </div>
          <div style={{ display: 'grid', gap: 2 }}>
            {areas.map(({ a, ps, c }, i) => {
              const n = Math.max(1, ps.length)
              return (
                <button key={a.id} className="gr-area" aria-pressed={f.area === a.id && !f.mes} onClick={() => onCelula(a.id, '')}
                  onMouseMove={(ev) => setDica({ x: ev.clientX, y: ev.clientY, titulo: `${a.nome} · ${ps.length} processos`, linhas: linhasDica(c) })}
                  onMouseLeave={() => setDica(null)}>
                  <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.nome}</span>
                  <span style={{ display: 'flex', gap: 2, height: 14, borderRadius: 4, overflow: 'hidden', background: 'var(--gr-trilho)' }}>
                    {ETAPAS.filter((e) => e.id !== 'falta' && c[e.id] > 0).map((e, k) => (
                      <span key={e.id} className="gr-cresce" style={{ width: `${(c[e.id] / n) * 100}%`, background: e.cor, animationDelay: `${i * 0.05 + k * 0.12}s` }} />
                    ))}
                  </span>
                  <span style={{ fontSize: 13, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    <span style={{ fontWeight: 500, fontSize: 14.5 }}>{c.valendo}</span> de {ps.length}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Colunas por mês: só aparece quando algum processo tem data (todos indeterminados = nada a mostrar) */}
      {d.processos.some((p) => p.prazo) && (
      <div className="gr-cartao">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <div>
            <p className="gr-tit">Plano por mês</p>
            <p className="gr-sub">Quantos POPs precisam ficar prontos em cada mês, pelo prazo de cada processo</p>
          </div>
          <Legenda />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 18, alignItems: 'stretch' }}>
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${colunas.length}, minmax(44px, 1fr))`, gap: 10, height: ALTURA + 40, alignItems: 'end',
              borderBottom: '1px solid var(--gr-linha)', backgroundImage: `linear-gradient(var(--gr-linha) 1px, transparent 1px)`, backgroundSize: `100% ${ALTURA / 3}px`, backgroundPosition: '0 40px' }}>
              {colunas.map((col, i) => {
                const h = (col.ps.length / maxCol) * ALTURA
                return (
                  <button key={col.id} className="gr-col" disabled={!col.ps.length} aria-pressed={f.mes === col.id}
                    onClick={() => onCelula(f.area && f.mes === col.id ? f.area : '', col.id)}
                    onMouseMove={(ev) => col.ps.length && setDica({ x: ev.clientX, y: ev.clientY, titulo: `${col.nome} · ${col.ps.length} com prazo`, linhas: linhasDica(col.c) })}
                    onMouseLeave={() => setDica(null)}>
                    {col.ps.length > 0 && <span style={{ fontSize: 13, fontWeight: 500, fontVariantNumeric: 'tabular-nums', color: col.id === 'atrasado' ? '#b91c1c' : undefined }}>{col.ps.length}</span>}
                    <span className="gr-pilha gr-sobe" style={{ width: 'min(100%, 46px)', height: Math.max(col.ps.length ? 6 : 0, h), display: 'flex', flexDirection: 'column-reverse', gap: 2,
                      borderRadius: '4px 4px 0 0', overflow: 'hidden', animationDelay: `${i * 0.06}s` }}>
                      {ETAPAS.map((e) => col.c[e.id] > 0 && (
                        <span key={e.id} style={{ flex: col.c[e.id], background: col.id === 'atrasado' && e.id === 'falta' ? '#e8b4b4' : e.cor }} />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${colunas.length}, minmax(44px, 1fr))`, gap: 10, marginTop: 6 }}>
              {colunas.map((col) => (
                <span key={col.id} style={{ textAlign: 'center', fontSize: 12.5, fontWeight: col.id === atual ? 500 : undefined, color: col.id === 'atrasado' ? '#b91c1c' : undefined }}>
                  {col.nome}{col.id === atual ? ' · agora' : ''}
                </span>
              ))}
            </div>
            {!colunas.some((c) => c.ps.length) && (
              <div style={{ position: 'absolute', inset: '0 0 26px', display: 'grid', placeContent: 'center', textAlign: 'center', fontSize: 14, pointerEvents: 'none' }}>
                Todos os prazos estão indeterminados.<br />Quando um processo ganhar data, ele aparece no mês dela.
              </div>
            )}
          </div>

          {/* Sem prazo: o que falta planejar */}
          <div style={{ border: '1px dashed var(--portal-border,#e2e8f0)', borderRadius: 14, padding: '14px 16px', display: 'grid', gap: 6, alignContent: 'center', minWidth: 170 }}>
            <span style={{ fontSize: 13 }}>Prazo indeterminado</span>
            <span style={{ fontSize: 34, fontWeight: 500, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{semPrazoAberto}</span>
            <span style={{ fontSize: 12.5 }}>processos ainda sem data para ficar pronto</span>
            {semPrazoAberto > 0 && (
              <button onClick={() => onCelula(f.area, 'sem')} style={{ ...botaoClaro(), minHeight: 34, padding: '6px 12px', marginTop: 4 }}>Ver e escolher datas</button>
            )}
          </div>
        </div>
      </div>
      )}

      {(f.area || f.mes) && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5 }}>
          Mostrando: {f.area ? d.areas.find((a) => a.id === f.area)?.nome : 'todas as áreas'}
          {f.mes ? ` · ${f.mes === 'sem' ? 'prazo indeterminado' : f.mes === 'atrasado' ? 'atrasados' : nomeMes(f.mes)}` : ''}
          <button onClick={() => onCelula(f.area, f.mes)} style={{ ...botaoClaro(), minHeight: 28, padding: '2px 10px' }}>Ver tudo</button>
        </div>
      )}

      {dica && (
        <div className="gr-dica" style={{ left: Math.min(dica.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 9999) - 200), top: dica.y + 14 }}>
          <div style={{ fontWeight: 500, marginBottom: 6 }}>{dica.titulo}</div>
          {dica.linhas.map(([nome, cor, v]) => (
            <div key={nome} style={{ display: 'flex', alignItems: 'center', gap: 8, lineHeight: 1.7 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: cor }} />
              <span style={{ flex: 1 }}>{nome}</span><span style={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}


// ── Resumo do POP na gaveta: por que existe, o que fazer agora e o passo a passo ──────────────
// Lê a versão que a pessoa pode ver (rascunho para quem edita; senão a publicada) de /api/pops/[id].
// O escopo dos rascunhos sugeridos traz "Como é feito hoje:" e "O que este POP muda:" em parágrafos.
function somarDiasISO(dias: number) {
  const d = new Date(); d.setDate(d.getDate() + dias)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const TIPO_ROTULO: Record<string, string> = { instrucao: 'Leitura', check: 'Confirmar', foto: 'Foto', numero: 'Número', texto: 'Anotar', selecao: 'Escolher', assinatura: 'Assinar' }
function partesDoEscopo(escopo: string) {
  const blocos = escopo.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  const pega = (pre: string) => blocos.find((b) => b.startsWith(pre))?.slice(pre.length).trim() || ''
  return {
    quem: blocos.filter((b) => !b.startsWith('Como é feito hoje:') && !b.startsWith('O que este POP muda:') && !b.startsWith('Rascunho sugerido')).join('\n\n'),
    hoje: pega('Como é feito hoje:'),
    muda: pega('O que este POP muda:'),
  }
}
function oQueFazer(s: Situacao, codigo: string): string[] {
  if (s === 'rascunho') return [
    `Leia o passo a passo abaixo e compare com o que a equipe faz de verdade.`,
    `Abra o ${codigo} e ajuste o que não bate com a loja (botão "Abrir o POP para ajustar").`,
    'Quando estiver certo, clique em "Enviar para aprovação" dentro do POP.',
    'Depois de aprovado, o POP passa a valer e a equipe começa a seguir.',
  ]
  if (s === 'em_revisao') return ['O POP está com o aprovador. Ele aprova ou devolve com o que mudar.', 'Se voltar, ajuste e envie de novo.']
  if (s === 'publicado' || s === 'publicado_editando') return ['O POP está valendo: a equipe segue o passo a passo abaixo.', 'Peça a ciência de quem executa e acompanhe os desvios na aba "Fora do POP".']
  return ['Crie o POP deste processo.']
}

function ResumoDoPop({ pop, situacao, tela }: { pop: { id: string; codigo: string }; situacao: Situacao; tela: string | null }) {
  const [det, setDet] = useState<{ versao: { objetivo: string; escopo: string; materiais: string; estado: string; numero: number }; passos: Array<{ id: string; tipo: string; titulo: string; ajuda: string; obrigatorio: boolean }> } | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    chamar<NonNullable<typeof det>>(`/api/pops/${pop.id}`).then(setDet).catch((e) => setErro((e as Error).message))
  }, [pop.id])
  if (erro) return <div style={{ fontSize: 13, color: '#b91c1c', marginBottom: 14 }}>{erro}</div>
  if (!det) return <div style={{ fontSize: 13, marginBottom: 14 }}>Carregando o POP…</div>
  const e = partesDoEscopo(det.versao.escopo || '')
  const passosAFazer = oQueFazer(situacao, pop.codigo)

  return (
    <div className="mp-resumo">
      <div>
      {/* Em destaque: o que fazer agora */}
      <div style={{ borderRadius: 16, padding: '16px 18px', marginBottom: 20, display: 'grid', gap: 10,
        background: `color-mix(in srgb, ${COR_POPS} 8%, var(--portal-surface,#fefefe))`, border: `1px solid color-mix(in srgb, ${COR_POPS} 30%, transparent)` }}>
        <span style={{ fontSize: 13, color: COR_POPS, fontWeight: 500 }}>Próximo passo</span>
        <span style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.4 }}>{passosAFazer[0]}</span>
        {passosAFazer.length > 1 && (
          <ol start={2} style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 3, fontSize: 13.5, lineHeight: 1.45 }}>
            {passosAFazer.slice(1).map((x) => <li key={x}>{x}</li>)}
          </ol>
        )}
        <Link href={`/pops/${pop.id}`} style={{ ...botao(COR_POPS), textDecoration: 'none', justifySelf: 'start', minHeight: 36, padding: '7px 16px' }}>
          {situacao === 'rascunho' ? `Abrir o ${pop.codigo} para ajustar` : `Abrir o ${pop.codigo}`}
        </Link>
      </div>

      <div className="mp-sec">
        <span className="mp-sec-tit">Para que serve</span>
        <span style={{ fontSize: 15.5, lineHeight: 1.5 }}>{det.versao.objetivo || 'O objetivo ainda não foi escrito.'}</span>
      </div>

      {e.quem && (
        <div className="mp-sec">
          <span className="mp-sec-tit">Quem faz e quando</span>
          <span style={{ fontSize: 14, lineHeight: 1.55 }}>{e.quem}</span>
          {tela && <Link href={tela} style={{ fontSize: 13.5, color: COR_POPS }}>Acontece na tela {tela}</Link>}
        </div>
      )}

      {e.hoje && (
        <div className="mp-sec">
          <span className="mp-sec-tit">Como é feito hoje</span>
          <span style={{ fontSize: 14, lineHeight: 1.55 }}>{e.hoje}</span>
        </div>
      )}

      {e.muda && (
        <div className="mp-sec">
          <span className="mp-sec-tit">O que muda com o POP</span>
          <span style={{ fontSize: 14, lineHeight: 1.55, fontWeight: 500 }}>{e.muda}</span>
        </div>
      )}

      </div>

      <div className="mp-sec" style={{ borderTop: 'none', paddingTop: 0 }}>
        <span className="mp-sec-tit">Passo a passo · {det.passos.length} {det.passos.length === 1 ? 'passo' : 'passos'}</span>
        {det.passos.length ? (
          <ol style={{ margin: '4px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 12 }}>
            {det.passos.map((x, i) => (
              <li key={x.id} style={{ display: 'grid', gridTemplateColumns: '26px minmax(0,1fr)', gap: 10, alignItems: 'start' }}>
                <span style={{ width: 26, height: 26, borderRadius: 99, display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 500,
                  background: COR_POPS, color: '#fefefe' }}>{i + 1}</span>
                <span style={{ display: 'grid', gap: 3, paddingTop: 2 }}>
                  <span style={{ fontSize: 14.5, lineHeight: 1.4 }}>{x.titulo}</span>
                  <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={chip(COR_POPS, `${COR_POPS}14`)}>{TIPO_ROTULO[x.tipo] || x.tipo}</span>
                    {x.tipo !== 'instrucao' && !x.obrigatorio && <span style={{ fontSize: 12.5 }}>opcional</span>}
                  </span>
                  {x.ajuda && <span style={{ fontSize: 13, lineHeight: 1.45 }}>{x.ajuda}</span>}
                </span>
              </li>
            ))}
          </ol>
        ) : <span style={{ fontSize: 13.5 }}>Ainda sem passos. Abra o POP para escrever.</span>}
      </div>
    </div>
  )
}
