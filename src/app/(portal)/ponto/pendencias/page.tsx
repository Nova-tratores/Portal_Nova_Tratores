'use client'
// Ponto › Pendências: o que precisa de alguém (líder ou RH) olhar — exceções do motor agrupadas por gravidade e dia,
// pedidos de ajuste esperando o RH fazer no Pontotel e batidas sem dono. Cada cartão já traz a régua do dia,
// a explicação em 1 linha, o prazo (2 dias úteis) e os botões da decisão.
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { AlertOctagon, AlertTriangle, Info, Link2 } from 'lucide-react'
import type { ExcecaoPendente, PedidoPendente, Severidade, TelaPendencias } from '@/lib/ponto/tipos'
import { dataBR, diaCurto, fmtMin, hora, rotuloFlag } from '@/lib/ponto/formato'
import { rotaNova } from '@/lib/rotas/useRotaInterna'
import { acaoPonto, usePontoTela } from '@/components/ponto/api'
import { usePonto } from '@/components/ponto/PontoContexto'
import ReguaDia from '@/components/ponto/ReguaDia'
import { Botao, campo, Carregando, Erro, Vazio } from '@/components/ponto/comum'

type Aba = 'minhas' | 'todas'

const GRUPOS: { sev: Severidade; nome: string; icone: React.ReactNode; cor: string }[] = [
  { sev: 'critica', nome: 'Crítica', icone: <AlertOctagon size={17} />, cor: 'text-rose-700' },
  { sev: 'atencao', nome: 'Atenção', icone: <AlertTriangle size={17} />, cor: 'text-amber-700' },
  { sev: 'info', nome: 'Info', icone: <Info size={17} />, cor: 'text-sky-700' },
]

const SLOT_NOME: Record<string, string> = { E1: 'a entrada', S1: 'a saída do almoço', E2: 'a volta do almoço', S2: 'a saída' }
const TIPO_PEDIDO: Record<string, string> = { incluir: 'Incluir batida', corrigir: 'Corrigir batida', desconsiderar: 'Desconsiderar batida' }

export default function PaginaPendencias() {
  return (
    <Suspense fallback={<Carregando />}>
      <Pendencias />
    </Suspense>
  )
}

function Pendencias() {
  const { ctx, versao } = usePonto()
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const podeTodas = !!ctx?.acesso.todos
  const aba: Aba = podeTodas && sp.get('aba') === 'todas' ? 'todas' : 'minhas'
  const { dados, erro, carregando } = usePontoTela<TelaPendencias>('pendencias', { aba, v: String(versao) }, 60_000)

  function trocarAba(a: Aba) {
    const q = new URLSearchParams(sp.toString())
    if (a === 'minhas') q.delete('aba')
    else q.set('aba', a)
    const s = q.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }

  const excecoes = dados?.excecoes ?? []
  const pedidos = dados?.pedidos ?? []
  const orfas = dados?.orfas ?? []
  const nada = !!dados && excecoes.length === 0 && pedidos.length === 0 && orfas.length === 0

  return (
    <div className="max-w-[1100px] space-y-6">
      {podeTodas && (
        <div className="flex gap-1.5" role="tablist" aria-label="Quais pendências">
          {([['minhas', 'Minhas'], ['todas', 'Todas']] as const).map(([v, r]) => (
            <button key={v} type="button" role="tab" aria-selected={aba === v} onClick={() => trocarAba(v)}
              className={`min-h-[40px] px-4 rounded-xl border text-[13.5px] ${aba === v ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-300 text-zinc-700'}`}
              style={{ fontWeight: 600 }}>{r}</button>
          ))}
          <p className="self-center text-[12.5px] text-zinc-500 ml-2">
            {aba === 'minhas' ? 'Só o que cabe a você resolver.' : 'Tudo o que está aberto, de todos os setores.'}
          </p>
        </div>
      )}

      {erro && <Erro>{erro}</Erro>}
      {!dados && carregando && <Carregando />}
      {nada && <Vazio>Tudo em dia no setor ✓</Vazio>}

      {dados && GRUPOS.map((g) => {
        const lista = excecoes.filter((e) => e.severidade === g.sev)
        if (lista.length === 0) return null
        const porDia = new Map<string, ExcecaoPendente[]>()
        for (const e of lista) porDia.set(e.data, [...(porDia.get(e.data) ?? []), e])
        return (
          <section key={g.sev} className="space-y-3">
            <h2 className={`text-[16px] flex items-center gap-2 ${g.cor}`} style={{ fontWeight: 650 }}>
              {g.icone} {g.nome} <span className="text-zinc-500 text-[13.5px]" style={{ fontWeight: 500 }}>· {lista.length}</span>
            </h2>
            {[...porDia.entries()].map(([data, itens]) => (
              <div key={data} className="space-y-2">
                <p className="text-[13px] text-zinc-600 capitalize" style={{ fontWeight: 600 }}>{diaCurto(data)} · {dataBR(data)}</p>
                <div className="grid gap-3 lg:grid-cols-2">
                  {itens.map((e) => <CartaoExcecao key={e.id} e={e} hoje={dados.hoje} />)}
                </div>
              </div>
            ))}
          </section>
        )
      })}

      {dados && pedidos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[16px]" style={{ fontWeight: 650 }}>Pedidos de ajuste aguardando o RH <span className="text-zinc-500 text-[13.5px]" style={{ fontWeight: 500 }}>· {pedidos.length}</span></h2>
          <p className="text-[12.5px] text-zinc-500">O RH faz a mudança no Pontotel. Quando o próximo arquivo for importado, o pedido se confirma sozinho.</p>
          <div className="grid gap-3 lg:grid-cols-2">
            {pedidos.map((p) => <CartaoPedido key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {dados && orfas.length > 0 && ctx?.acesso.rh && <Orfas orfas={orfas} />}
    </div>
  )
}

/** "atraso de 25 min · almoço de 40 min · falta a volta do almoço (13:00?)". */
function explicacao(e: ExcecaoPendente): string {
  const d = e.detalhe ?? {}
  const n = (k: string) => (typeof d[k] === 'number' ? (d[k] as number) : null)
  const partes: string[] = [rotuloFlag(e.tipo)]
  const atraso = n('atraso_min'), sa = n('saida_antecipada_min'), int = n('intervalo_min'), bruto = n('trabalhado_bruto_min'), bat = n('batidas')
  if (atraso) partes.push(`chegou ${fmtMin(atraso)} atrasado`)
  if (sa) partes.push(`saiu ${fmtMin(sa)} mais cedo`)
  if (int !== null && ['intervalo_curto', 'sem_intervalo', 'intervalo_longo', 'troca_sem_aprovacao', 'troca_nao_autorizada'].includes(e.tipo)) partes.push(`almoço de ${fmtMin(int)}`)
  if (bruto !== null && e.tipo === 'jornada_acima_10h') partes.push(`${fmtMin(bruto)} no dia`)
  if (bat !== null && (e.tipo === 'marcacao_impar' || e.tipo === 'batida_duplicada')) partes.push(`${bat} batida${bat === 1 ? '' : 's'}`)
  const falta = typeof d.faltante_sugerido === 'string' ? d.faltante_sugerido : null
  if (falta === 'ambiguo') partes.push('não dá para saber qual batida falta')
  else if (falta && SLOT_NOME[falta]) partes.push(`parece faltar ${SLOT_NOME[falta]}${e.dia?.slots?.hora_sugerida ? ` (perto de ${e.dia.slots.hora_sugerida})` : ''}`)
  if (typeof d.motivo === 'string' && d.motivo) partes.push(`líder: "${d.motivo}"`)
  return partes.join(' · ')
}

function diasEntre(a: string, b: string) {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000)
}

/** Barra de prazo: 2 dias úteis para tratar. */
function Prazo({ prazo, hoje }: { prazo: string | null; hoje: string }) {
  if (!prazo) return <p className="text-[12.5px] text-zinc-500">Sem prazo</p>
  const faltam = diasEntre(hoje, prazo)
  const vencida = faltam < 0
  const pct = vencida ? 100 : faltam === 0 ? 90 : faltam === 1 ? 60 : 30
  const cor = vencida ? 'bg-rose-600' : faltam === 0 ? 'bg-amber-500' : 'bg-emerald-500'
  const texto = vencida ? `vencida há ${-faltam} dia${faltam === -1 ? '' : 's'} (prazo ${dataBR(prazo)})`
    : faltam === 0 ? `vence hoje (${dataBR(prazo)})` : `prazo ${dataBR(prazo)} · faltam ${faltam} dia${faltam === 1 ? '' : 's'}`
  return (
    <div>
      <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden"><div className={`h-full ${cor}`} style={{ width: `${pct}%` }} /></div>
      <p className={`text-[12.5px] mt-1 ${vencida ? 'text-rose-700' : 'text-zinc-500'}`} style={{ fontWeight: vencida ? 600 : 400 }}>{texto}</p>
    </div>
  )
}

type Modo = { acao: Record<string, unknown>; rotulo: string; pergunta: string; placeholder: string; minimo: number; campoTexto: string; tipo?: 'principal' | 'perigo' }

function CartaoExcecao({ e, hoje }: { e: ExcecaoPendente; hoje: string }) {
  const { ctx, abrirDia, depoisDeAcao } = usePonto()
  const [modo, setModo] = useState<Modo | null>(null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const rh = !!ctx?.acesso.rh
  const podeAgir = rh || (e.dono === 'lider' && !!e.setor && !!ctx?.acesso.lider.includes(e.setor))

  function abrir(m: Modo) { setModo(m); setTexto(''); setErro('') }
  async function confirmar() {
    if (!modo) return
    setEnviando(true); setErro('')
    try {
      await acaoPonto({ ...modo.acao, id: e.id, [modo.campoTexto]: texto })
      setModo(null); setTexto('')
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  const conferido: Modo = { acao: { acao: 'excecao_resolver', acao_excecao: 'conferido' }, rotulo: 'Conferido', pergunta: 'O que você conferiu?', placeholder: 'Ex.: falei com ele, foi consulta médica', minimo: 3, campoTexto: 'resolucao', tipo: 'principal' }
  const ignorar: Modo = { acao: { acao: 'excecao_ignorar' }, rotulo: 'Ignorar', pergunta: 'Por que ignorar?', placeholder: 'Ex.: batida de teste do relógio', minimo: 3, campoTexto: 'motivo', tipo: 'perigo' }
  const aprovar: Modo = { acao: { acao: 'excecao_decidir_troca', decisao: 'aprovar' }, rotulo: 'Aprovar troca (depois)', pergunta: 'Motivo da aprovação', placeholder: 'Ex.: combinado comigo, consulta no fim da tarde', minimo: 3, campoTexto: 'motivo', tipo: 'principal' }
  const naoAut: Modo = { acao: { acao: 'excecao_decidir_troca', decisao: 'nao_autorizar' }, rotulo: 'Não autorizar', pergunta: 'Por que não autoriza?', placeholder: 'Ex.: não combinou antes', minimo: 3, campoTexto: 'motivo', tipo: 'perigo' }
  const ocorrencia: Modo = { acao: { acao: 'excecao_resolver', acao_excecao: 'ocorrencia' }, rotulo: 'Registrar ocorrência', pergunta: 'Qual ocorrência? (ex.: atestado, férias)', placeholder: 'Ex.: atestado de 1 dia', minimo: 0, campoTexto: 'resolucao', tipo: 'principal' }

  const ehTroca = e.tipo === 'troca_sem_aprovacao'
  const ehBatida = e.tipo === 'marcacao_impar' || e.tipo === 'sem_marcacao'
  const termoErro = !!erro && /termo/i.test(erro)

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {e.pessoa ? (
            <button type="button" onClick={() => abrirDia(e.pessoa!.id, e.data)} className="text-[15.5px] text-left underline-offset-2 hover:underline truncate max-w-full" style={{ fontWeight: 650 }}>
              {e.pessoa.nome}
            </button>
          ) : <p className="text-[15.5px]" style={{ fontWeight: 650 }}>Pessoa não identificada</p>}
          <p className="text-[12.5px] text-zinc-500">{e.setor || 'Sem setor'} · <span className="capitalize">{diaCurto(e.data)}</span> {dataBR(e.data)} · trata: {e.dono === 'rh' ? 'RH' : 'líder'}</p>
        </div>
      </div>

      {e.dia && (
        <ReguaDia data={e.data} escala={e.escala} pares={e.dia.pares ?? []} marcacoes={e.dia.marcacoes ?? []} slots={e.dia.slots} altura={30} />
      )}

      <p className="text-[13.5px] text-zinc-800">{explicacao(e)}</p>
      <Prazo prazo={e.prazo} hoje={hoje} />

      {!podeAgir ? (
        <p className="text-[12.5px] text-zinc-500">{e.dono === 'rh' ? 'Quem trata esta é o RH.' : 'Quem trata esta é o líder do setor.'}</p>
      ) : modo ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
          <label className="block text-[13px] text-zinc-700" style={{ fontWeight: 600 }}>{modo.pergunta}
            <input autoFocus value={texto} onChange={(x) => setTexto(x.target.value)} placeholder={modo.placeholder}
              onKeyDown={(x) => { if (x.key === 'Enter' && texto.trim().length >= modo.minimo) confirmar() }}
              className={campo + ' block w-full mt-1'} style={{ fontWeight: 400 }} />
          </label>
          {modo.rotulo === aprovar.rotulo && (
            <p className="text-[12px] text-zinc-500">Aprovar exige o termo de aceite assinado da pessoa (o RH anexa em Trocas de almoço).</p>
          )}
          {modo.rotulo === ocorrencia.rotulo && (
            <p className="text-[12px] text-zinc-500">Isto só fecha a pendência. A ocorrência em si (férias, atestado…) é cadastrada em Configuração › Ocorrências.</p>
          )}
          {erro && <Erro>{erro}</Erro>}
          {termoErro && (
            <Link href={rotaNova('/ponto/trocas')} className="inline-block text-[13px] underline text-teal-800">Ir para Trocas de almoço (termos)</Link>
          )}
          <div className="flex flex-wrap gap-2">
            <Botao tipo={modo.tipo} onClick={confirmar} carregando={enviando} disabled={texto.trim().length < modo.minimo}>Confirmar: {modo.rotulo}</Botao>
            <Botao onClick={() => { setModo(null); setErro('') }}>Voltar</Botao>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {ehTroca ? (
            <>
              <Botao tipo="principal" onClick={() => abrir(aprovar)}>Aprovar troca (depois)</Botao>
              <Botao tipo="perigo" onClick={() => abrir(naoAut)}>Não autorizar</Botao>
            </>
          ) : ehBatida ? (
            <>
              {e.pessoa && <Botao tipo="principal" onClick={() => abrirDia(e.pessoa!.id, e.data)}>Pedir ajuste no Pontotel</Botao>}
              <Botao onClick={() => abrir(conferido)}>Conferido</Botao>
              {rh && <Botao onClick={() => abrir(ocorrencia)}>Registrar ocorrência</Botao>}
            </>
          ) : (
            <>
              <Botao tipo="principal" onClick={() => abrir(conferido)}>Conferido</Botao>
              <Botao tipo="perigo" onClick={() => abrir(ignorar)}>Ignorar</Botao>
            </>
          )}
        </div>
      )}
      {ehTroca && podeAgir && !modo && (
        <p className="text-[12px] text-zinc-500">Aprovar exige termo assinado; o almoço não pode ficar abaixo de 1h.</p>
      )}
    </article>
  )
}

function CartaoPedido({ p }: { p: PedidoPendente }) {
  const { ctx, abrirDia, depoisDeAcao } = usePonto()
  const rh = !!ctx?.acesso.rh
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState<'' | 'feito' | 'recusado'>('')
  const [erro, setErro] = useState('')

  async function decidir(status: 'feito' | 'recusado') {
    setEnviando(status); setErro('')
    try {
      await acaoPonto({ acao: 'pedido_ajuste_decidir', id: p.id, status, resolucao: status === 'recusado' ? motivo : '' })
      setRecusando(false); setMotivo('')
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando('') }
  }

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2 min-w-0">
      <button type="button" onClick={() => abrirDia(p.pessoa.id, p.data)} className="text-[15.5px] text-left hover:underline" style={{ fontWeight: 650 }}>{p.pessoa.nome}</button>
      <p className="text-[12.5px] text-zinc-500">{p.setor || 'Sem setor'} · <span className="capitalize">{diaCurto(p.data)}</span> {dataBR(p.data)}</p>
      <p className="text-[14px]"><b>{TIPO_PEDIDO[p.tipo] ?? p.tipo}</b>{p.hora ? <> às <b className="tabular-nums">{hora(p.hora)}</b></> : null}</p>
      <p className="text-[13.5px] text-zinc-700">Motivo: {p.motivo}</p>
      <p className="text-[12.5px] text-zinc-500">Pedido por {p.pedido_por || '—'} em {dataBR(p.pedido_em.slice(0, 10))}</p>
      {rh ? (
        recusando ? (
          <div className="space-y-2">
            <label className="block text-[13px] text-zinc-700" style={{ fontWeight: 600 }}>Por que recusar?
              <input autoFocus value={motivo} onChange={(x) => setMotivo(x.target.value)} placeholder="Ex.: a batida está certa no Pontotel" className={campo + ' block w-full mt-1'} style={{ fontWeight: 400 }} />
            </label>
            {erro && <Erro>{erro}</Erro>}
            <div className="flex flex-wrap gap-2">
              <Botao tipo="perigo" onClick={() => decidir('recusado')} carregando={enviando === 'recusado'} disabled={motivo.trim().length < 3}>Confirmar recusa</Botao>
              <Botao onClick={() => { setRecusando(false); setErro('') }}>Voltar</Botao>
            </div>
          </div>
        ) : (
          <>
            {erro && <Erro>{erro}</Erro>}
            <div className="flex flex-wrap gap-2">
              <Botao tipo="principal" onClick={() => decidir('feito')} carregando={enviando === 'feito'}>Feito no Pontotel</Botao>
              <Botao tipo="perigo" onClick={() => { setRecusando(true); setErro('') }}>Recusar</Botao>
            </div>
          </>
        )
      ) : (
        <p className="text-[12.5px] text-zinc-500">Aguardando o RH fazer no Pontotel.</p>
      )}
    </article>
  )
}

function Orfas({ orfas }: { orfas: TelaPendencias['orfas'] }) {
  const { depoisDeAcao } = usePonto()
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [resultado, setResultado] = useState('')
  const dias = new Set(orfas.map((o) => o.data)).size
  const empresas = [...new Set(orfas.map((o) => o.empresa).filter(Boolean))].join(', ')

  async function ligar() {
    setEnviando(true); setErro(''); setResultado('')
    try {
      const r = await acaoPonto<{ ligadas: number }>({ acao: 'ligar_orfas' })
      const n = Number(r?.ligadas) || 0
      setResultado(n > 0 ? `${n} batida${n === 1 ? '' : 's'} ligada${n === 1 ? '' : 's'} à pessoa certa.` : 'Nenhuma batida ligada. Confira se o CPF da pessoa está cadastrado no RH.')
      depoisDeAcao()
    } catch (x) { setErro((x as Error).message) } finally { setEnviando(false) }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 space-y-2">
      <h2 className="text-[16px] flex items-center gap-2" style={{ fontWeight: 650 }}><Link2 size={17} /> Batidas sem dono</h2>
      <p className="text-[13.5px] text-zinc-700">
        Há batidas em <b>{dias} dia{dias === 1 ? '' : 's'}</b>{empresas ? ` (${empresas})` : ''} de um CPF que não está cadastrado no RH.
        Cadastre o CPF da pessoa e depois clique abaixo.
      </p>
      {erro && <Erro>{erro}</Erro>}
      {resultado && <p className="text-[13.5px] text-emerald-800">{resultado}</p>}
      <Botao tipo="principal" onClick={ligar} carregando={enviando}>Ligar batidas sem dono</Botao>
    </section>
  )
}
