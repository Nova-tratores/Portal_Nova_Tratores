'use client'
// Detalhe do ticket. Organizado para responder de cara, nesta ordem:
//   1. O QUE É e EM QUE PÉ ESTÁ — título, situação, quem faz, quem pediu, prazo.
//   2. O PRÓXIMO PASSO — botões de situação (o principal em verde).
//   3. O PEDIDO, as TAREFAS e a CONVERSA (coluna larga).
//   4. Bloco, detalhes, pessoas e requisições (coluna lateral).
// Usado como PÁGINA (/tickets/[id], links de notificação) e como JANELA
// (clique no cartão: TicketModal) — com onFechar, vira janela.
//
// Agilidade: reabrir mostra na hora o que já foi carregado (cache em memória)
// e atualiza por trás; comentário e mudança de situação aparecem antes da
// resposta do servidor (voltam atrás se der erro); recargas em sequência
// (ação + realtime + foco) viram uma só.
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, Send, Users, CalendarDays, Tag, Building2, Lock, Globe,
  ArrowRightLeft, BellRing, Plus, X, MessageSquare, CircleDot, PenLine, Paperclip,
  CheckCircle2, RotateCcw, Ban, Clock, Link2, Unlink, ShoppingCart, Package, ExternalLink, LayoutGrid, GanttChart,
  Infinity as InfinityIcon, History, Play,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { useIsMobile } from '@/hooks/useIsMobile'
import { authHeaders } from '@/lib/auth/client'
import {
  STATUS_INFO, STATUS_FINAIS, statusDisponiveis, diasParado, prazoVencido,
  type Ticket, type TicketEvento, type TicketParticipante, type TicketStatus, type UsuarioMin,
} from '@/lib/tickets/constantes'
import StatusBadge from '@/components/tickets/StatusBadge'
import UserSelect from '@/components/tickets/UserSelect'
import CardVinculos from '@/components/tickets/CardVinculos'
import type { TicketVinculoEnriquecido } from '@/lib/tickets/vinculos'
import { SC_ETAPA_INFO, SC_CONFIANCA_INFO, margemPrevista, type PayloadSC, type ScEtapa } from '@/lib/tickets/compras'
import PainelCompras from '@/components/tickets/compras/PainelCompras'
import SeletorDataAgenda from '@/components/trabalho/SeletorDataAgenda'
import { fimDeSemana } from '@/lib/trabalho/agenda'
import EstimarTempo from '@/components/trabalho/EstimarTempo'

/** O quadro saiu da Central (24/11/2026): o servidor escolhe sozinho e ninguém precisa ver nem
 *  escolher. true = volta a etiqueta, o aviso "escolha um quadro" e o Trocar/Escolher. */
const MOSTRAR_QUADRO = false
import { ESTILO_FILA } from '@/components/trabalho/estiloFila'
import { cacheBruto } from './cacheTicket'

const fmtData = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("pt-BR")
const fmtQuando = (d: string) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const EVENTO_ICONE: Record<string, React.ReactNode> = {
  criacao: <CircleDot size={14} />,
  comentario: <MessageSquare size={14} />,
  status: <CircleDot size={14} />,
  transferencia: <ArrowRightLeft size={14} />,
  participante_adicionado: <Plus size={14} />,
  participante_removido: <X size={14} />,
  pedido_atualizacao: <BellRing size={14} />,
  edicao: <PenLine size={14} />,
  anexo: <Paperclip size={14} />,
  vinculo_adicionado: <Link2 size={14} />,
  vinculo_removido: <Unlink size={14} />,
  sc_criada: <ShoppingCart size={14} />,
  qtd_alterada: <Package size={14} />,
  parecer_financeiro: <PenLine size={14} />,
  pc_emitido: <CheckCircle2 size={14} />,
}

// O que conta como "conversa" (o resto é histórico de mudanças).
const TIPOS_CONVERSA = new Set(['comentario', 'anexo', 'pedido_atualizacao'])

const ROTULO_STATUS_ACAO: Partial<Record<TicketStatus, { rotulo: string; icone: React.ReactNode; destaque?: boolean }>> = {
  aberto: { rotulo: 'Voltar para aberto', icone: <RotateCcw size={15} /> },
  em_andamento: { rotulo: 'Em andamento', icone: <RotateCcw size={15} /> },
  aguardando_terceiro: { rotulo: 'Aguardando terceiro', icone: <Clock size={15} /> },
  aguardando_interno: { rotulo: 'Aguardando interno', icone: <Clock size={15} /> },
  resolvido: { rotulo: 'Concluir', icone: <CheckCircle2 size={15} />, destaque: true },
  fechado: { rotulo: 'Confirmar e fechar', icone: <CheckCircle2 size={15} />, destaque: true },
  cancelado: { rotulo: 'Cancelar ticket', icone: <Ban size={15} /> },
}

interface Dados {
  ticket: Ticket
  eventos: TicketEvento[]
  participantes: TicketParticipante[]
  usuarios: Record<string, UsuarioMin>
  vinculos: TicketVinculoEnriquecido[]
  quadro: { id: string; nome: string; cor: string; colunas: { id: string; nome: string }[] } | null
  etapa: { projeto_id: string; projeto_nome: string; nome: string; inicio: string | null; fim: string | null; critica: boolean; status: string } | null
  projetoQuadro: { id: string; nome: string } | null
}

// Último carregamento de cada ticket: reabrir a janela é instantâneo.
const cache = new Map<string, Dados>()
/** Monta os dados a partir da resposta da API (também usado com o que a fila pré-carregou). */
function dadosDe(json: Record<string, unknown>): Dados {
  return {
    ticket: json.ticket as Ticket, eventos: (json.eventos || []) as TicketEvento[], participantes: (json.participantes || []) as TicketParticipante[],
    usuarios: (json.usuarios || {}) as Dados['usuarios'], vinculos: (json.vinculos || []) as Dados['vinculos'], quadro: (json.quadro || null) as Dados['quadro'],
    etapa: (json.etapa || null) as Dados['etapa'], projetoQuadro: (json.projetoQuadro || null) as Dados['projetoQuadro'],
  }
}
/** O que já está na memória: o que esta janela carregou antes ou o que a fila pré-carregou. */
function daMemoria(id: string): Dados | null {
  const c = cache.get(id)
  if (c) return c
  const b = cacheBruto.get(id)
  if (!b) return null
  const d = dadosDe(b.json)
  cache.set(id, d)
  return d
}

interface Props {
  id: string
  /** Modo janela: troca o "voltar" por fechar. */
  onFechar?: () => void
  /** Avisa quem abriu a janela que o ticket mudou (para recarregar a lista). */
  onMudou?: () => void
}

function Avatar({ u, tamanho = 28 }: { u?: UsuarioMin; tamanho?: number }) {
  const ini = (u?.nome || '?').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  if (u?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={u.avatar_url} alt="" style={{ width: tamanho, height: tamanho, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
  }
  return (
    <span style={{ width: tamanho, height: tamanho, borderRadius: '50%', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontSize: tamanho * .38, fontWeight: 800, background: 'rgba(37,99,235,.1)', color: '#1d4ed8' }}>{ini}</span>
  )
}

export default function TicketDetalhe({ id, onFechar, onMudou }: Props) {
  const router = useRouter()
  const { userProfile } = useAuth()
  const { isAdmin } = usePermissoes(userProfile?.id)
  const isMobile = useIsMobile()

  const inicial = daMemoria(id)
  const [dados, setDados] = useState<Dados | null>(inicial)
  const [carregando, setCarregando] = useState(!inicial)
  const [erro, setErro] = useState('')
  const [erroAcao, setErroAcao] = useState('')
  const [agindo, setAgindo] = useState(false)

  const [comentario, setComentario] = useState('')
  const [modalTransferir, setModalTransferir] = useState(false)
  const [novoResponsavel, setNovoResponsavel] = useState('')
  const [addParticipante, setAddParticipante] = useState(false)
  const [novoParticipante, setNovoParticipante] = useState('')
  const [editando, setEditando] = useState(false)
  // Tempo do trabalho (24/11/2026): o mesmo escolhedor da Minha fila (tamanho, sugestão, previsão).
  const [estimarTempo, setEstimarTempo] = useState(false)
  const [editPrazo, setEditPrazo] = useState('')
  const [editCategoria, setEditCategoria] = useState('')
  const [editTerceiro, setEditTerceiro] = useState('')
  const [editTitulo, setEditTitulo] = useState('')
  const [editInicio, setEditInicio] = useState('')
  const [editDias, setEditDias] = useState('')
  const [editHoras, setEditHoras] = useState('')
  const [modalQuadro, setModalQuadro] = useState(false)
  const [opcoesQuadro, setOpcoesQuadro] = useState<{ id: string; nome: string; cor: string }[] | null>(null)
  const [planejando, setPlanejando] = useState(false)
  const [planDur, setPlanDur] = useState(2)
  const [planIni, setPlanIni] = useState('')
  // Linha do tempo: só a conversa (padrão) ou tudo, lembrado no navegador.
  const [verTudo, setVerTudo] = useState(false)
  useEffect(() => {
    try { setVerTudo(localStorage.getItem('ticket-timeline-tudo') === '1') } catch { /* sem storage */ }
  }, [])
  const trocarVerTudo = (v: boolean) => { setVerTudo(v); try { localStorage.setItem('ticket-timeline-tudo', v ? '1' : '0') } catch { /* sem storage */ } }

  const ticket = dados?.ticket ?? null
  const eventos = useMemo(() => dados?.eventos ?? [], [dados])
  const participantes = useMemo(() => dados?.participantes ?? [], [dados])
  const usuarios = useMemo(() => dados?.usuarios ?? {}, [dados])
  const vinculos = dados?.vinculos ?? []
  const quadro = dados?.quadro ?? null
  const etapa = dados?.etapa ?? null
  const projetoQuadro = dados?.projetoQuadro ?? null

  const abrirModalQuadro = async () => {
    setModalQuadro(true)
    setOpcoesQuadro(null)
    try {
      const res = await fetch('/api/tickets/quadros', { headers: await authHeaders() })
      const json = await res.json()
      setOpcoesQuadro(((json.quadros || []) as { id: string; nome: string; cor: string; pode_trabalhar: boolean; meu?: boolean }[])
        .filter((q) => q.pode_trabalhar && q.meu))
    } catch {
      setOpcoesQuadro([])
    }
  }

  const ultimaCarga = useRef(0)
  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true)
    try {
      const res = await fetch(`/api/tickets/${id}`, { headers: await authHeaders() })
      const json = await res.json()
      if (!res.ok) {
        // Recarga por trás que falha não derruba a tela já carregada (nem o comentário digitado).
        if (silencioso && cache.get(id)) setErroAcao(json.error || 'Não deu para atualizar agora — tente de novo.')
        else setErro(json.error || 'Falha ao carregar')
        return
      }
      const novo = dadosDe(json)
      cache.set(id, novo)
      cacheBruto.set(id, { json, em: Date.now() })
      setDados(novo)
      setErro('')
      ultimaCarga.current = Date.now()
    } catch {
      if (!silencioso) setErro('Falha de conexão')
    } finally {
      setCarregando(false)
    }
  }, [id])

  // Várias recargas pedidas juntas (ação + realtime + foco) viram uma só.
  const tmrRecarga = useRef<ReturnType<typeof setTimeout> | null>(null)
  const recarregarLogo = useCallback((minimoMs = 0) => {
    if (Date.now() - ultimaCarga.current < minimoMs) return
    if (tmrRecarga.current) clearTimeout(tmrRecarga.current)
    tmrRecarga.current = setTimeout(() => carregar(true), 250)
  }, [carregar])

  useEffect(() => { if (userProfile) carregar(!!daMemoria(id)) }, [carregar, userProfile, id])

  // Timeline ao vivo: evento novo neste ticket → recarrega (ignora o eco da
  // própria ação, que já recarregou). Foco da janela só se faz tempo.
  useEffect(() => {
    if (!userProfile) return
    const channel = supabase
      .channel(`ticket-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tickets_eventos', filter: `ticket_id=eq.${id}` },
        () => recarregarLogo(1200))
      .subscribe()
    const onFocus = () => recarregarLogo(30_000)
    window.addEventListener('focus', onFocus)
    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('focus', onFocus)
      if (tmrRecarga.current) clearTimeout(tmrRecarga.current)
    }
  }, [id, userProfile, recarregarLogo])

  const uid = userProfile?.id
  const souResponsavel = !!ticket && ticket.responsavel_id === uid
  const souSolicitante = !!ticket && ticket.solicitante_id === uid
  const participantesAtivos = useMemo(() => participantes.filter((p) => !p.removido_em), [participantes])
  const souParticipante = participantesAtivos.some((p) => p.user_id === uid)
  const encerrado = !!ticket && STATUS_FINAIS.includes(ticket.status)
  const ehSC = !!ticket && ticket.tipo === 'compras'
  // POP: execução não precisa de bloco; revisão anda só por Aprovar/Reprovar (módulo de POPs).
  const ehExecPop = !!ticket && ticket.tipo === 'pop'
  const ehRevisaoPop = !!ticket && ticket.tipo === 'pop_revisao'
  const scPayload = (ticket?.payload || {}) as PayloadSC
  const scMargem = ehSC ? margemPrevista(scPayload.valor_unitario ?? scPayload.preco_alvo, scPayload.preco_venda_previsto) : null
  const scInfo = ehSC && ticket?.sc_etapa ? SC_ETAPA_INFO[ticket.sc_etapa as ScEtapa] : null

  const nome = useCallback((userId: string | null | undefined) => {
    if (!userId) return 'Sistema'
    return usuarios[userId]?.nome || 'Usuário'
  }, [usuarios])

  // Mexe nos dados da tela já (otimista) e devolve como desfazer.
  const mexer = (f: (d: Dados) => Dados): (() => void) => {
    const antes = dados
    setDados((d) => (d ? f(d) : d))
    return () => setDados(antes)
  }

  const poster = (endpoint: string) => async (
    payload: Record<string, unknown>,
    aposOk?: () => void,
    opts?: { otimista?: () => () => void; semTravar?: boolean },
  ): Promise<boolean> => {
    setErroAcao('')
    if (!opts?.semTravar) setAgindo(true)
    const desfazer = opts?.otimista?.()
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { desfazer?.(); setErroAcao(json.error || 'Falha na ação'); return false }
      aposOk?.()
      await carregar(true)
      onMudou?.()
      return true
    } catch {
      desfazer?.()
      setErroAcao('Falha de conexão')
      return false
    } finally {
      if (!opts?.semTravar) setAgindo(false)
    }
  }
  const acao = poster(`/api/tickets/${id}/acoes`)
  const acaoCompras = poster(`/api/tickets/${id}/compras`)
  const acaoTrabalho = poster('/api/trabalho/cronograma')

  // Comentário aparece na hora; volta para a caixa se o envio falhar.
  const enviarComentario = async () => {
    const texto = comentario.trim()
    if (!texto || !uid) return
    setComentario('')
    const ok = await acao({ acao: 'comentar', texto }, undefined, {
      semTravar: true,
      otimista: () => mexer((d) => ({
        ...d,
        eventos: [...d.eventos, { id: `tmp-${Date.now()}`, ticket_id: id, autor_id: uid, tipo: 'comentario', payload: { texto }, created_at: new Date().toISOString() } as TicketEvento],
      })),
    })
    if (!ok) setComentario(texto)
  }

  // Concluir (quem faz): abre o campo da observação para quem pediu (José, 30/11/2026). null = fechado.
  const [obsConc, setObsConc] = useState<string | null>(null)
  const pedirStatus = (para: TicketStatus) => {
    if (para === 'resolvido' && souResponsavel) { setObsConc(''); return }
    void mudarStatus(para)
  }
  const mudarStatus = async (para: TicketStatus, motivo?: string) => {
    const ok = await acao({ acao: 'status', para, ...(motivo?.trim() ? { motivo: motivo.trim() } : {}) }, undefined, {
      otimista: () => mexer((d) => ({ ...d, ticket: { ...d.ticket, status: para } })),
    })
    // Cronômetro do Modo Agora (24/11/2026): quem faz clicou "Começar" → conta o tempo;
    // resolveu, pausou ou cancelou → para (só se estava contando ESTE ticket).
    if (ok && souResponsavel) {
      const corpo = para === 'em_andamento' ? { acao: 'comecar', ticket_id: id }
        : ['resolvido', 'aguardando_terceiro', 'aguardando_interno', 'cancelado', 'fechado'].includes(para) ? { acao: 'pausar', ticket_id: id } : null
      if (corpo) void (async () => {
        try { await fetch('/api/trabalho/agora', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(corpo) }) } catch { /* sem cronômetro */ }
      })()
    }
    return ok
  }

  // Imagens/prints na timeline: Ctrl+V no comentário cola direto, e o
  // clipe abre o seletor de arquivos (upload no bucket público `anexos`)
  const fileRef = useRef<HTMLInputElement>(null)
  const [anexando, setAnexando] = useState(false)
  const anexarArquivos = async (lista: File[] | null) => {
    if (!lista || lista.length === 0) return
    setAnexando(true)
    try {
      for (const f of lista.slice(0, 5)) {
        if (f.size > 10 * 1024 * 1024) { setErroAcao(`"${f.name}" passa de 10MB.`); continue }
        const pasta = `tickets/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        const nomeArq = (f.name || 'print.png').replace(/[^a-zA-Z0-9._-]/g, '_')
        const { error: upErr } = await supabase.storage.from('anexos').upload(`${pasta}/${nomeArq}`, f)
        if (upErr) { setErroAcao(`Falha ao subir "${f.name}".`); continue }
        const url = supabase.storage.from('anexos').getPublicUrl(`${pasta}/${nomeArq}`).data.publicUrl
        await acao({ acao: 'anexar', url, nome: f.name || 'print.png' }, undefined, { semTravar: true })
      }
    } finally {
      setAnexando(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const eventosVisiveis = useMemo(() => verTudo ? eventos : eventos.filter((e) => TIPOS_CONVERSA.has(e.tipo)), [eventos, verTudo])
  const nHistorico = eventos.length - eventos.filter((e) => TIPOS_CONVERSA.has(e.tipo)).length

  if (carregando && !dados) {
    return <Esqueleto janela={!!onFechar} onFechar={onFechar} />
  }
  if (erro || !ticket) {
    return (
      <div style={{ padding: 60, textAlign: 'center' }}>
        <div style={{ color: '#dc2626', fontWeight: 700, marginBottom: 14 }}>{erro || 'Ticket não encontrado'}</div>
        <button onClick={() => (onFechar ? onFechar() : router.push('/tickets/quadros'))} style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid var(--portal-border,#ddd)', background: 'transparent', cursor: 'pointer', color: 'var(--portal-text-secondary,#555)' }}>
          Voltar aos tickets
        </button>
      </div>
    )
  }

  const dias = diasParado(ticket.ultima_atividade_em)
  const vencido = prazoVencido(ticket.prazo, ticket.status)
  const proximosStatus = statusDisponiveis(ticket.status, souResponsavel, souSolicitante, isAdmin)
  // Em quadro, quem enxerga o quadro também comenta (entra como participante).
  const podeComentar = !encerrado && (souResponsavel || souSolicitante || souParticipante || isAdmin || ticket.visibilidade === 'publico' || !!quadro)
  const podeTransferir = !ehSC && !encerrado && (souResponsavel || souSolicitante || isAdmin)
  const podeCutucar = !encerrado && !souResponsavel && (souSolicitante || souParticipante || isAdmin)
  const podeEditar = !encerrado && (souResponsavel || souSolicitante || isAdmin)
  // Quem pediu ou quem recebeu decide se fica privado ou compartilhado (com o bloco).
  const podeVisibilidade = souSolicitante || souResponsavel || isAdmin
  const podeMoverQuadro = !ehSC && (souSolicitante || souResponsavel || isAdmin)
  const podeMexerPessoas = !encerrado && (souResponsavel || souSolicitante || souParticipante || isAdmin)
  // Quem pediu para outra pessoa vê a agenda (Fila) dela: quando o pedido sai.
  const verAgenda = !ehSC && !encerrado && souSolicitante && !souResponsavel
  // Sem bloco o ticket não anda (mesma regra do servidor): quem pediu ainda
  // confirma/contesta o resolvido e todos podem cancelar.
  const semBlocoPode = (s: TicketStatus) => s === 'fechado' || (souSolicitante && ticket.status === 'resolvido')
  const statusBotoes = ehSC || ehRevisaoPop ? [] : proximosStatus.filter((s) => s !== 'cancelado' && ROTULO_STATUS_ACAO[s] && (!!quadro || souResponsavel || semBlocoPode(s) || ehExecPop))
    .sort((a, b) => Number(!!ROTULO_STATUS_ACAO[b]?.destaque) - Number(!!ROTULO_STATUS_ACAO[a]?.destaque))
  const podeCancelar = !ehSC && proximosStatus.includes('cancelado')
  const continuo = !ticket.prazo
  // Planejamento guardado no payload (Fila/Cronograma): 1º dia, dias e horas/dia.
  const plano = (ticket.payload || {}) as { inicio?: string | null; dias?: number; horas_dia?: number }
  // Quando começou = 1ª vez que a situação foi para "em andamento" (histórico).
  const comecouEm = eventos.find((e) => e.tipo === 'status' && e.payload?.para === 'em_andamento')?.created_at || null
  const rotuloCampo: React.CSSProperties = { fontSize: 11.5, fontWeight: 700, color: 'var(--portal-text-muted,#888)' }
  const campoEdit: React.CSSProperties = {
    display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 3, padding: '7px 10px', borderRadius: 8, fontSize: 13,
    border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-bg,#fff)', color: 'var(--portal-text,#111)',
  }

  const cartao: React.CSSProperties = {
    background: 'var(--portal-surface,#fff)', border: '1px solid var(--portal-border,#e5e7eb)',
    borderRadius: 12, padding: 16,
  }
  // Títulos dos cartões sem caixa alta e sem negrito pesado (26/11/2026: "confusa pra caramba").
  const tituloCartao: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: 'var(--portal-text,#0f172a)',
  }
  const botaoAcao = (destaque?: boolean): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 6, padding: destaque ? '9px 16px' : '8px 13px', borderRadius: 9,
    fontSize: 13, fontWeight: 700, cursor: 'pointer',
    border: destaque ? 'none' : '1px solid var(--portal-border,#e5e7eb)',
    background: destaque ? '#059669' : 'var(--portal-surface,#fff)',
    color: destaque ? '#fff' : 'var(--portal-text,#333)',
    opacity: agindo ? .6 : 1,
  })
  const botaoMini: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer',
    border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', color: 'var(--portal-text-secondary,#555)',
  }
  const fato = (rotulo: string, conteudo: React.ReactNode, cor?: string) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--portal-text-secondary,#475569)', marginBottom: 4 }}>{rotulo}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 600, color: cor || 'var(--portal-text,#0f172a)', minWidth: 0 }}>{conteudo}</div>
    </div>
  )

  return (
    <div style={{ padding: onFechar ? 0 : isMobile ? '14px 12px' : 20, maxWidth: 1320, margin: '0 auto' }}>
      {!onFechar && (
        <button onClick={() => router.push(ehSC ? '/propostas?aba=compras' : '/tickets/quadros')}
          style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--portal-text-muted,#888)' }}>
          <ArrowLeft size={15} /> {ehSC ? 'Solicitações de Compras' : 'Quadros'}
        </button>
      )}

      {/* Layout (José, 26/11/2026: "você olha para tudo menos o que foi pedido; a conversa fica do
          lado direito do pedido"): à esquerda o PEDIDO em destaque (+ detalhes embaixo), à direita a
          CONVERSA na altura toda. Grid com áreas: cab | conv / lado | conv. No celular, um embaixo do outro. */}
      <div className="td-grade" style={{
        display: 'grid', gap: 14, alignItems: 'start',
        gridTemplateColumns: isMobile ? 'minmax(0,1fr)' : 'minmax(0,1.15fr) minmax(340px,1fr)',
        gridTemplateAreas: isMobile ? '"cab" "conv" "lado"' : '"cab conv" "lado conv"',
        gridTemplateRows: isMobile ? undefined : 'auto 1fr',
      }}>
      <style>{`@keyframes tdEntra{from{opacity:0;transform:translateY(6px)}}.td-grade>*{animation:tdEntra .35s cubic-bezier(.2,.8,.2,1) both}.td-grade>*:nth-child(3){animation-delay:60ms}.td-grade>*:nth-child(4){animation-delay:120ms}.td-pulsa{animation:tdPulsa 1.8s ease-in-out infinite}@keyframes tdPulsa{0%,100%{box-shadow:0 0 0 0 rgba(5,150,105,.55)}50%{box-shadow:0 0 0 8px rgba(5,150,105,0)}}@media (prefers-reduced-motion:reduce){.td-grade>*,.td-pulsa{animation:none}}`}</style>
      {/* ── 1. O que é e em que pé está ── */}
      <div style={{ ...cartao, gridArea: 'cab', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--portal-text-muted,#999)' }}>
            {ehSC ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ShoppingCart size={11} /> SC #{ticket.numero}</span> : <>#{ticket.numero}</>}
          </span>
          {ticket.origem_reuniao_id && (
            <a href={`/reunioes/${ticket.origem_reuniao_id}`} title="Abrir a reunião onde esta ação nasceu"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700, textDecoration: 'none', color: '#4f46e5', background: 'rgba(79,70,229,.1)', border: '1px solid rgba(79,70,229,.3)' }}>
              Nascida na reunião{(ticket.payload as { reuniao_titulo?: string })?.reuniao_titulo ? `: ${(ticket.payload as { reuniao_titulo?: string }).reuniao_titulo}` : ''}
            </a>
          )}
          {(ticket.tipo === 'pop' || ticket.tipo === 'pop_revisao') && (
            <a href={ticket.tipo === 'pop' ? `/pops/executar/${ticket.id}` : `/pops/${String((ticket.payload as { pop_id?: string }).pop_id || '')}?versao=${String((ticket.payload as { versao_id?: string }).versao_id || '')}`}
              title={ticket.tipo === 'pop' ? 'Abrir a execução passo a passo' : 'Abrir a versão para aprovar'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700, textDecoration: 'none', color: '#0f766e', background: 'rgba(15,118,110,.1)', border: '1px solid rgba(15,118,110,.3)' }}>
              {ticket.tipo === 'pop' ? 'Abrir execução do POP' : 'Revisão de POP — abrir'}
            </a>
          )}
          {MOSTRAR_QUADRO && quadro && (
            <a href={`/tickets/quadros/${quadro.id}`} title="Abrir o quadro"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 999, fontSize: 12, fontWeight: 700, textDecoration: 'none', color: 'var(--portal-text,#111)', background: quadro.cor + '1f', border: `1px solid ${quadro.cor}55` }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: quadro.cor }} /> {quadro.nome}
            </a>
          )}
          {/* "visível a todos" saiu daqui: já está em Detalhes (era repetido). */}
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            {scInfo
              ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 11px', borderRadius: 999, fontSize: 13, fontWeight: 700, color: scInfo.cor, background: scInfo.fundo, whiteSpace: 'nowrap' }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: scInfo.cor }} /> {scInfo.label}
                </span>
              : <StatusBadge status={ticket.status} tamanho={13} />}
            {/* No computador o X fica no canto da conversa (lado direito); no celular, aqui. */}
            {onFechar && isMobile && (
              <>
                <a href={`/tickets/${id}`} target="_blank" rel="noopener" title="Abrir em página própria" aria-label="Abrir em página própria"
                  style={{ display: 'flex', padding: isMobile ? 9 : 6, borderRadius: 8, color: 'var(--portal-text-muted,#888)', border: '1px solid var(--portal-border,#e5e7eb)' }}>
                  <ExternalLink size={15} />
                </a>
                <button onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)"
                  style={{ display: 'flex', padding: isMobile ? 9 : 6, borderRadius: 8, cursor: 'pointer', border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', color: 'var(--portal-text-secondary,#555)' }}>
                  <X size={15} />
                </button>
              </>
            )}
          </span>
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: 'var(--portal-text,#0f172a)', margin: '2px 0 12px', lineHeight: 1.25, letterSpacing: '-.01em' }}>{ticket.titulo}</h1>

        {/* O motivo do pedido fica logo abaixo do título (José, 26/11/2026: "fica lá embaixo"). */}
        {ticket.descricao && (
          // O pedido é o centro da janela: texto grande, escuro, com quem pediu e quando.
          <div style={{ marginBottom: 14, padding: '18px 20px', borderRadius: 14, background: 'var(--portal-surface,#fff)', border: '2px solid #2563eb', boxShadow: '0 14px 30px -24px rgba(37,99,235,.8)' }}>
            <div style={{ display: 'inline-block', fontSize: 12.5, fontWeight: 700, color: '#fff', background: '#2563eb', padding: '2px 10px', borderRadius: 999, marginBottom: 10 }}>Objetivo</div>
            <div style={{ fontSize: 18, fontWeight: 500, lineHeight: 1.55, color: 'var(--portal-text,#0f172a)', whiteSpace: 'pre-wrap' }}>{ticket.descricao}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 13, color: 'var(--portal-text-secondary,#475569)' }}>
              <Avatar u={usuarios[ticket.solicitante_id]} tamanho={22} />
              <span><b style={{ fontWeight: 600, color: 'var(--portal-text,#0f172a)' }}>{nome(ticket.solicitante_id)}</b> · {new Date(ticket.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
        )}

        {/* Uma linha de fatos, sem caixas (antes: 5 cartões, um quebrava sozinho). "Pedido por" saiu:
            já aparece no quadro do pedido. */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, minmax(0, 1fr))', gap: '10px 16px', padding: '4px 2px' }}>
          {fato('Quem faz', <><Avatar u={usuarios[ticket.responsavel_id]} tamanho={22} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nome(ticket.responsavel_id).split(' ')[0]}</span></>)}
          {fato('Prazo',
            continuo
              ? <><InfinityIcon size={15} /> Contínuo</>
              : <><CalendarDays size={14} /> {fmtData(ticket.prazo!)}{vencido && ' · vencido'}</>,
            vencido ? 'var(--cor-atrasado-texto)' : continuo ? '#0369a1' : undefined)}
          {fato('Começou',
            comecouEm
              ? <><Play size={14} /> {new Date(comecouEm).toLocaleDateString('pt-BR')}</>
              : <><Play size={14} /> ainda não{plano.inicio ? ` · previsto ${fmtData(plano.inicio)}` : ''}</>,
            comecouEm ? '#059669' : 'var(--portal-text-muted,#999)')}
          {fato('Última mexida',
            <><Clock size={14} /> {dias === 0 ? 'hoje' : `há ${dias} dia${dias > 1 ? 's' : ''}`}</>,
            dias >= 5 && !encerrado ? '#dc2626' : undefined)}
        </div>

        {ehSC && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--portal-border,#f0f0f0)' }}>
            <PainelCompras ticket={ticket} uid={uid} isAdmin={isAdmin} agindo={agindo} onAcao={acaoCompras} />
          </div>
        )}

        {/* Todo ticket precisa estar num bloco antes de andar */}
        {MOSTRAR_QUADRO && !ehSC && !ehExecPop && !ehRevisaoPop && !quadro && !encerrado && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12, padding: '10px 12px', borderRadius: 10, background: 'rgba(217,119,6,.1)', color: '#b45309', fontSize: 13, fontWeight: 600 }}>
            <LayoutGrid size={15} />
            <span style={{ flex: 1, minWidth: 200 }}>
              {souResponsavel ? 'Este ticket ainda não está em nenhum quadro. Escolha um para poder trabalhar nele.' : 'Esperando quem recebeu escolher o quadro.'}
            </span>
            {podeMoverQuadro && (
              <button disabled={agindo} onClick={abrirModalQuadro}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 8, border: 'none', background: '#d97706', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                <LayoutGrid size={14} /> Escolher quadro
              </button>
            )}
          </div>
        )}

        {/* ── 2. Próximo passo ── */}
        {(statusBotoes.length > 0 || podeCutucar || podeCancelar) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--portal-border,#f0f0f0)' }}>
            {(() => {
              // UM botão principal (o 1º da lista, que já vem com o destaque na frente); o resto
              // num menu "Mudar situação" (26/11/2026: 4 botões iguais confundiam).
              const rotuloDe = (s: TicketStatus) => {
                const cfg = ROTULO_STATUS_ACAO[s]!
                const voltando = ticket.status === 'resolvido' || encerrado
                return s === 'em_andamento' && ticket.status === 'resolvido' && souSolicitante && !souResponsavel
                  ? 'Contestar (reabrir)'
                  : s === 'em_andamento' ? (encerrado ? 'Reabrir' : ticket.status === 'aberto' ? 'Começar' : 'Voltar para em andamento')
                  : s === 'aberto' && encerrado ? 'Reabrir'
                  : voltando && s.startsWith('aguardando') ? `Voltar: ${cfg.rotulo.toLowerCase()}` : cfg.rotulo
              }
              const [principal, ...resto] = statusBotoes
              return (
                <>
                  {principal && (
                    <button disabled={agindo} className={principal === 'resolvido' || principal === 'fechado' ? 'td-pulsa' : undefined} style={{ ...botaoAcao(true), padding: '11px 22px', fontSize: 15 }} onClick={() => pedirStatus(principal)}>
                      {ROTULO_STATUS_ACAO[principal]!.icone} {rotuloDe(principal)}
                    </button>
                  )}
                  {resto.length > 0 && (
                    <details className="td-menu" style={{ position: 'relative' }}>
                      <summary style={{ ...botaoAcao(), listStyle: 'none', userSelect: 'none' }}>Mudar situação ▾</summary>
                      <div style={{ position: 'absolute', zIndex: 20, top: 'calc(100% + 6px)', left: 0, minWidth: 230, padding: 6, borderRadius: 12, background: 'var(--portal-surface,#fff)', border: '1px solid var(--portal-border,#e2e8f0)', boxShadow: '0 16px 40px -16px rgba(15,23,42,.45)' }}>
                        {resto.map((s) => (
                          <button key={s} disabled={agindo} onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement | null)?.removeAttribute('open'); pedirStatus(s) }}
                            style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '9px 10px', borderRadius: 8, border: 'none', background: 'transparent', fontSize: 14, fontWeight: 500, color: 'var(--portal-text,#0f172a)', cursor: 'pointer', textAlign: 'left' }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--portal-bg-secondary,#f1f5f9)' }} onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}>
                            {ROTULO_STATUS_ACAO[s]!.icone} {rotuloDe(s)}
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                </>
              )
            })()}
            {podeCutucar && (
              <button disabled={agindo} style={{ ...botaoAcao(), color: '#b45309', borderColor: 'rgba(217,119,6,.45)' }}
                onClick={() => acao({ acao: 'pedir_atualizacao' })}
                title="Registra a cobrança na conversa (visível a todos) e avisa quem faz">
                <BellRing size={15} /> Pedir atualização
              </button>
            )}
            {podeCancelar && (
              <button disabled={agindo}
                style={{ ...botaoAcao(), marginLeft: 'auto', border: '1.5px solid #fca5a5', background: 'var(--portal-surface,#fff)', color: '#b91c1c', fontWeight: 600, padding: '10px 16px', fontSize: 14 }}
                onClick={() => { if (window.confirm('Cancelar este ticket? Essa ação encerra a demanda.')) mudarStatus('cancelado') }}>
                <Ban size={15} /> Cancelar
              </button>
            )}
          </div>
        )}

        {obsConc !== null && (
          <div style={{ marginTop: 12, padding: 14, borderRadius: 12, border: '1px solid var(--portal-border,#e2e8f0)', background: 'var(--portal-bg-secondary,#f8fafc)' }}>
            <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--portal-text,#0f172a)', marginBottom: 4 }}>Observação para quem pediu</div>
            <div style={{ fontSize: 13.5, color: 'var(--portal-text,#0f172a)', marginBottom: 8 }}>O que foi feito, onde está, o que falta. Vai na conversa e no aviso; depois a pessoa confirma.</div>
            <textarea autoFocus value={obsConc} onChange={(e) => setObsConc(e.target.value)} rows={3} maxLength={1000}
              placeholder="Ex.: Feito. A planilha está na pasta do cliente; falta só a assinatura dele."
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { const t = obsConc; setObsConc(null); void mudarStatus('resolvido', t) } }}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--portal-border,#cbd5e1)', font: 'inherit', fontSize: 14.5, color: 'var(--portal-text,#0f172a)', background: 'var(--portal-surface,#fff)', resize: 'vertical' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
              <button onClick={() => setObsConc(null)} style={{ ...botaoAcao(), fontWeight: 500 }}>Cancelar</button>
              <button disabled={agindo} onClick={() => { const t = obsConc; setObsConc(null); void mudarStatus('resolvido', t) }} style={{ ...botaoAcao(true) }}>
                {obsConc.trim() ? 'Concluir e enviar' : 'Concluir sem observação'}
              </button>
            </div>
          </div>
        )}

        {erroAcao && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, padding: '9px 12px', borderRadius: 8, background: 'rgba(220,38,38,.08)', color: '#dc2626', fontSize: 13, fontWeight: 600 }}>
            <span style={{ flex: 1 }}>{erroAcao}</span>
            <button onClick={() => setErroAcao('')} aria-label="Fechar aviso" style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'inherit', display: 'flex' }}><X size={14} /></button>
          </div>
        )}
      </div>

      {/* (display: contents) as duas colunas antigas viram áreas do grid de cima. */}
      <div style={{ display: 'contents' }}>
        {/* ── 3. Conversa (à direita, presa na tela ao rolar) ── */}
        <div style={{ gridArea: 'conv', display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, position: isMobile ? undefined : 'sticky', top: 0 }}>
          {/* Checklist saiu da janela (José, 26/11/2026: "remove esse checklist"). Os passos já
              criados continuam no banco (portal_tarefas); só não aparecem mais aqui. */}
          <div style={{ ...cartao, display: 'flex', flexDirection: 'column', maxHeight: isMobile ? undefined : 'calc(100vh - 64px)', minHeight: isMobile ? undefined : 420 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <span style={tituloCartao}>{verTudo ? 'Conversa e histórico' : 'Conversa'}</span>
              <div role="group" aria-label="O que mostrar" style={{ marginLeft: 'auto', display: 'flex', borderRadius: 8, border: '1px solid var(--portal-border,#e5e7eb)', overflow: 'hidden' }}>
                {([[false, 'Conversa', <MessageSquare key="c" size={13} />], [true, `Histórico${nHistorico ? ` (${nHistorico})` : ''}`, <History key="h" size={13} />]] as [boolean, string, React.ReactNode][]).map(([v, rot, ic]) => (
                  <button key={rot} aria-pressed={verTudo === v} onClick={() => trocarVerTudo(v)}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: isMobile ? '9px 12px' : '5px 10px', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                      background: verTudo === v ? 'rgba(37,99,235,.1)' : 'transparent', color: verTudo === v ? '#2563eb' : 'var(--portal-text-muted,#777)' }}>
                    {ic} {rot}
                  </button>
                ))}
              </div>
              {/* Fechar no canto de cima da janela (a conversa ocupa o lado direito). */}
              {onFechar && !isMobile && (
                <>
                  <a href={`/tickets/${id}`} target="_blank" rel="noopener" title="Abrir em página própria" aria-label="Abrir em página própria"
                    style={{ display: 'flex', padding: 7, borderRadius: 8, color: 'var(--portal-text-secondary,#475569)', border: '1px solid var(--portal-border,#e5e7eb)' }}>
                    <ExternalLink size={15} />
                  </a>
                  <button onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)"
                    style={{ display: 'flex', padding: 7, borderRadius: 8, cursor: 'pointer', border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', color: 'var(--portal-text,#0f172a)' }}>
                    <X size={16} />
                  </button>
                </>
              )}
            </div>

            {eventosVisiveis.length === 0 ? (
              <div style={{ padding: '14px 0', fontSize: 13, color: 'var(--portal-text-muted,#999)', textAlign: 'center' }}>
                Ninguém escreveu ainda.{!verTudo && nHistorico > 0 && <> <button onClick={() => trocarVerTudo(true)} style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', color: '#2563eb', fontWeight: 700, fontSize: 13 }}>Ver o histórico</button></>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minHeight: 0, overflowY: isMobile ? undefined : 'auto', paddingRight: 4 }}>
                {eventosVisiveis.map((e) => <LinhaEvento key={e.id} e={e} uid={uid} nome={nome} usuarios={usuarios} />)}
              </div>
            )}

            {/* Comentar */}
            {podeComentar && (
              <div style={{ display: 'flex', gap: 8, marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--portal-border,#f0f0f0)' }}>
                <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }}
                  onChange={(e) => anexarArquivos(Array.from(e.target.files || []))} />
                <button
                  disabled={anexando}
                  onClick={() => fileRef.current?.click()}
                  title="Anexar imagens/prints (ou cole com Ctrl+V na caixa) — máx 5, 10MB cada"
                  aria-label="Anexar imagem"
                  style={{
                    alignSelf: 'flex-end', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 40, height: 40, borderRadius: 10, border: '1px solid var(--portal-border,#e5e7eb)',
                    background: 'var(--portal-bg,#fff)', color: 'var(--portal-text-secondary,#555)',
                    cursor: 'pointer', opacity: anexando ? .5 : 1, flexShrink: 0,
                  }}>
                  {anexando ? <Clock size={15} /> : <Paperclip size={15} />}
                </button>
                <textarea
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviarComentario() } }}
                  onPaste={(e) => {
                    const imagens = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'))
                    if (imagens.length > 0) { e.preventDefault(); anexarArquivos(imagens) }
                  }}
                  rows={2}
                  placeholder="Escreva aqui... (Ctrl+Enter envia · Ctrl+V cola print)"
                  style={{
                    flex: 1, padding: '10px 12px', borderRadius: 10, fontSize: 14, resize: 'vertical', outline: 'none', minWidth: 0,
                    border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-bg,#fff)', color: 'var(--portal-text,#111)',
                  }}
                />
                <button
                  disabled={!comentario.trim()}
                  onClick={enviarComentario}
                  style={{
                    alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px',
                    borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 700,
                    fontSize: 13, cursor: 'pointer', opacity: !comentario.trim() ? .5 : 1,
                  }}>
                  <Send size={14} /> Enviar
                </button>
              </div>
            )}
            {encerrado && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--portal-border,#f0f0f0)', fontSize: 13, color: 'var(--portal-text-muted,#999)', textAlign: 'center' }}>
                Ticket encerrado — a conversa fica guardada como registro.
              </div>
            )}
          </div>
        </div>

        {/* ── 4. Detalhes · pessoas · requisições — embaixo do pedido, lado a lado ── */}
        <div style={{ gridArea: 'lado', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, alignItems: 'start', minWidth: 0 }}>
          {ehSC && (
            <div style={cartao}>
              <div style={{ ...tituloCartao, marginBottom: 10 }}><ShoppingCart size={13} /> Dados da compra</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13, color: 'var(--portal-text-secondary,#555)' }}>
                <span><strong style={{ color: 'var(--portal-text,#111)' }}>{scPayload.produto || '—'}</strong>{scPayload.produto_codigo ? <span style={{ color: 'var(--portal-text-muted,#999)' }}> · {scPayload.produto_codigo}</span> : null}</span>
                <span>Qtd solicitada: <strong>{scPayload.quantidade_solicitada ?? '—'}</strong>{scPayload.quantidade_aprovada != null ? <> · aprovada: <strong>{scPayload.quantidade_aprovada}</strong></> : null}</span>
                {(scPayload.marca || scPayload.modelo) && <span>{[scPayload.marca, scPayload.modelo].filter(Boolean).join(' · ')}</span>}
                {scPayload.preco_alvo != null && <span>Custo-alvo de compra: {Number(scPayload.preco_alvo).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>}
                {scPayload.preco_venda_previsto != null && <span>Venda prevista: {Number(scPayload.preco_venda_previsto).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>}
                {scMargem && (
                  <span style={{ color: scMargem.valor < 0 ? '#dc2626' : undefined, fontWeight: scMargem.valor < 0 ? 700 : undefined }}>
                    Margem prevista: {scMargem.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}{scMargem.pct != null ? ` (${scMargem.pct.toFixed(1).replace('.', ',')}%)` : ''}
                  </span>
                )}
                {scPayload.valor_unitario != null && <span>Valor unitário: {Number(scPayload.valor_unitario).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>}
                {scPayload.valor_total != null && <span>Total: <strong>{Number(scPayload.valor_total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></span>}
                {scPayload.destino === 'estoque' && <span>Destino: <strong>compra para estoque</strong></span>}
                {scPayload.cliente_destino && <span>Cliente: {scPayload.cliente_destino}</span>}
                {scPayload.confianca && SC_CONFIANCA_INFO[scPayload.confianca] && (
                  <span>Confiança na venda:{' '}
                    <span title={SC_CONFIANCA_INFO[scPayload.confianca].dica} style={{ padding: '1px 9px', borderRadius: 999, fontWeight: 700, color: SC_CONFIANCA_INFO[scPayload.confianca].cor, background: SC_CONFIANCA_INFO[scPayload.confianca].fundo }}>
                      {SC_CONFIANCA_INFO[scPayload.confianca].label}
                    </span>
                  </span>
                )}
                {scPayload.pedido_maquina_id && <span>Pedido de venda: <a href={`/pedidos-maquinas?id=${scPayload.pedido_maquina_id}`} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: '#1d4ed8' }}>{scPayload.pedido_maquina_numero || `#${scPayload.pedido_maquina_id}`}</a></span>}
                {scPayload.pv_numero && <span>Pedido de venda{scPayload.pedido_maquina_id ? ' (nº informado)' : ''}: {scPayload.pv_numero}</span>}
                {scPayload.pedido_omie_numero && <span>Pedido de compra: <strong>{scPayload.pedido_omie_numero}</strong></span>}
                {scPayload.pedido_fabrica_id && <span>Pedido fábrica: <a href={`/propostas?fab=${scPayload.pedido_fabrica_id}`} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: '#1d4ed8' }}>#{scPayload.pedido_fabrica_id}</a></span>}
                {scPayload.prazo_compromisso && <span>Compromisso até {new Date(scPayload.prazo_compromisso + 'T12:00:00').toLocaleDateString('pt-BR')}</span>}
                {scPayload.bloqueio && (
                  <span style={{ display: 'flex', alignItems: 'flex-start', gap: 5, marginTop: 2, color: '#b45309', fontWeight: 600 }}>
                    <Package size={13} style={{ flexShrink: 0, marginTop: 2 }} /> Sinalizada: {scPayload.bloqueio.motivo}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Quem vê (antes "Bloco/Quadro" — o quadro saiu da tela em 24/11/2026; fica a privacidade).
              26/11/2026: a privacidade virou uma linha em Detalhes; este cartão só aparece com cronograma/quadro. */}
          {!ehSC && (MOSTRAR_QUADRO || etapa || projetoQuadro) && (
            <div style={cartao}>
              <div style={{ ...tituloCartao, marginBottom: 10 }}>{ticket.visibilidade === 'privado' ? <Lock size={13} /> : <Globe size={13} />} Quem vê</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--portal-text-secondary,#555)' }}>
                  {ticket.visibilidade === 'privado' ? 'Privado: só quem pediu, quem faz e quem está no ticket.' : 'Visível para todos da Central.'}
                </span>
                {MOSTRAR_QUADRO && (quadro ? (
                  <a href={`/tickets/quadros/${quadro.id}`} title="Abrir o quadro"
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 9, fontSize: 13.5, fontWeight: 800, textDecoration: 'none',
                      color: 'var(--portal-text,#111)', background: quadro.cor + '1f', border: `1px solid ${quadro.cor}55` }}>
                    <span style={{ width: 11, height: 11, borderRadius: 3, background: quadro.cor }} /> {quadro.nome}
                  </a>
                ) : <span style={{ fontSize: 13, color: '#b45309', fontWeight: 600 }}>Sem quadro</span>)}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {MOSTRAR_QUADRO && podeMoverQuadro && (
                    <button disabled={agindo} style={botaoMini} onClick={abrirModalQuadro}>
                      <LayoutGrid size={12} /> {quadro ? 'Trocar' : 'Escolher'}
                    </button>
                  )}
                  {podeVisibilidade && (
                    <button disabled={agindo} style={botaoMini}
                      onClick={() => acao({ acao: 'visibilidade', para: ticket.visibilidade === 'privado' ? 'publico' : 'privado' })}>
                      {ticket.visibilidade === 'privado' ? <><Globe size={12} /> Tornar visível</> : <><Lock size={12} /> Tornar privado</>}
                    </button>
                  )}
                </div>
                {/* Cronograma (Central de Trabalho): etapa ligada ou "Planejar" */}
                {(etapa || projetoQuadro) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 8, borderTop: '1px solid var(--portal-border,#f0f0f0)', fontSize: 12.5, color: 'var(--portal-text-secondary,#555)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}><GanttChart size={13} color="#0369a1" /> Cronograma</span>
                    {etapa ? (
                      <>
                        <span>
                          Etapa <strong>{etapa.nome}</strong> de <strong>{etapa.projeto_nome}</strong>
                          {etapa.inicio && etapa.fim && <> · {fmtData(etapa.inicio)} a {fmtData(etapa.fim)}</>}
                          {etapa.status === 'concluida' && <> · <span style={{ color: '#059669', fontWeight: 700 }}>concluída</span></>}
                          {etapa.critica && etapa.status !== 'concluida' && <> · <span style={{ color: '#dc2626', fontWeight: 700 }}>caminho crítico</span></>}
                          {etapa.fim && ticket.prazo && etapa.status !== 'concluida' && etapa.fim > ticket.prazo && <> · <span style={{ color: '#d97706', fontWeight: 700 }}>previsão passou do prazo</span></>}
                        </span>
                        <a href={`/cronograma/${etapa.projeto_id}`} style={{ fontWeight: 700, color: '#0369a1', textDecoration: 'none' }}>Ver no cronograma</a>
                      </>
                    ) : planejando ? (
                      <>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>duração
                          <input type="number" min={1} max={365} value={planDur} onChange={(e) => setPlanDur(Number(e.target.value) || 1)} style={{ width: 56, padding: '4px 7px', borderRadius: 7, border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-bg,#fff)', color: 'var(--portal-text,#111)' }} /> dias
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>a partir de
                          <input type="date" value={planIni} onChange={(e) => setPlanIni(e.target.value)} style={{ padding: '4px 7px', borderRadius: 7, border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-bg,#fff)', color: 'var(--portal-text,#111)' }} />
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button disabled={agindo} style={{ ...botaoMini, border: 'none', background: '#059669', color: '#fff' }} onClick={() => acaoTrabalho({ acao: 'planejar', ticket_id: ticket.id, duracao: planDur, inicio: planIni || null }, () => setPlanejando(false))}>Planejar</button>
                          <button disabled={agindo} style={botaoMini} onClick={() => setPlanejando(false)}>Cancelar</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span>Ainda não está em <strong>{projetoQuadro!.nome}</strong>.</span>
                        {(souSolicitante || souResponsavel || isAdmin) && (
                          <button disabled={agindo} style={{ ...botaoMini, alignSelf: 'flex-start' }} onClick={() => setPlanejando(true)}>
                            <GanttChart size={12} /> Planejar
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Detalhes */}
          <div style={cartao}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={tituloCartao}>Detalhes</span>
              {podeEditar && !editando && (
                <button onClick={() => {
                  setEditPrazo(ticket.prazo || ''); setEditCategoria(ticket.categoria); setEditTerceiro(ticket.terceiro_envolvido)
                  setEditTitulo(ticket.titulo); setEditInicio(plano.inicio || '')
                  setEditDias(plano.dias ? String(plano.dias) : ''); setEditHoras(plano.horas_dia ? String(plano.horas_dia) : '')
                  setEditando(true)
                }} style={botaoMini} title="Editar título, datas, tempo, categoria e terceiro">
                  <PenLine size={12} /> Editar
                </button>
              )}
            </div>
            {!editando ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, color: 'var(--portal-text,#0f172a)' }}>
                {/* Prazo e "começa" já estão no topo (quadrinhos); aqui fica só o que não aparece lá. */}
                {!ehSC && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    {ticket.visibilidade === 'privado' ? <Lock size={13} style={{ opacity: .6 }} /> : <Globe size={13} style={{ opacity: .6 }} />}
                    {ticket.visibilidade === 'privado' ? 'Privado (só os envolvidos)' : 'Visível para todos'}
                    {podeVisibilidade && (
                      <button disabled={agindo} style={botaoMini}
                        onClick={() => acao({ acao: 'visibilidade', para: ticket.visibilidade === 'privado' ? 'publico' : 'privado' })}>
                        {ticket.visibilidade === 'privado' ? 'tornar visível' : 'tornar privado'}
                      </button>
                    )}
                  </span>
                )}
                {/* Tempo do trabalho (24/11/2026): total em horas, fácil de ler, e "mudar"/"Estimar" abre o escolhedor */}
                {ticket.prazo && (() => {
                  const total = plano.horas_dia ? (plano.dias || 1) * plano.horas_dia : 0
                  return (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <Clock size={13} style={{ opacity: .6 }} />
                      {total
                        ? <span>Leva {String(total).replace('.', ',')} h{total > 4.5 ? ` · uns ${Math.ceil(total / 4.5)} dias` : ''}</span>
                        : <span style={{ color: '#b45309' }}>Sem tempo estimado</span>}
                      {podeEditar && <button onClick={() => setEstimarTempo((v) => !v)} style={botaoMini}>{total ? 'mudar' : 'Estimar'}</button>}
                    </span>
                  )
                })()}
                {estimarTempo && (
                  <>
                    <style>{ESTILO_FILA}</style>
                    <EstimarTempo ticketId={id} titulo={ticket.titulo} onFechar={() => setEstimarTempo(false)} onSalvo={() => { setEstimarTempo(false); carregar(true) }} />
                  </>
                )}
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Tag size={13} style={{ opacity: .6 }} /> {ticket.categoria || 'Sem categoria'}
                </span>
                {ticket.terceiro_envolvido && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Building2 size={13} style={{ opacity: .6 }} /> {ticket.terceiro_envolvido}
                  </span>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label style={rotuloCampo}>Título
                  <input value={editTitulo} onChange={(e) => setEditTitulo(e.target.value)} style={campoEdit} />
                </label>
                <SeletorDataAgenda diasUteis rotulo="Começa em (opcional)" value={editInicio} onChange={setEditInicio}
                  userId={ticket.responsavel_id} permitirVazio textoVazio="Sem data de início" ignorar={ticket.titulo} />
                <SeletorDataAgenda diasUteis rotulo="Prazo (vazio = contínuo)" value={editPrazo} onChange={setEditPrazo}
                  userId={ticket.responsavel_id} min={editInicio || undefined} permitirVazio textoVazio="Contínuo (sem prazo)" ignorar={ticket.titulo} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <label style={{ ...rotuloCampo, flex: 1 }}>Quantos dias leva
                    <input type="number" min={1} max={120} value={editDias} onChange={(e) => setEditDias(e.target.value)} placeholder="—" style={campoEdit} />
                  </label>
                  <label style={{ ...rotuloCampo, flex: 1 }}>Horas por dia
                    <input type="number" min={0.5} max={12} step={0.5} value={editHoras} onChange={(e) => setEditHoras(e.target.value)} placeholder="—" style={campoEdit} />
                  </label>
                </div>
                <label style={rotuloCampo}>Categoria
                  <input value={editCategoria} onChange={(e) => setEditCategoria(e.target.value)} style={campoEdit} />
                </label>
                <label style={rotuloCampo}>Terceiro envolvido
                  <input value={editTerceiro} onChange={(e) => setEditTerceiro(e.target.value)} style={campoEdit} />
                </label>
                {editInicio && editPrazo && editInicio > editPrazo && (
                  <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 600 }}>O início está depois do prazo.</div>
                )}
                <div style={{ fontSize: 11.5, color: 'var(--portal-text-muted,#999)' }}>Quem participa do ticket é avisado do que mudar.</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button disabled={agindo || !editTitulo.trim() || (!!editInicio && !!editPrazo && editInicio > editPrazo) || (editPrazo !== (ticket.prazo || '') && !!editPrazo && fimDeSemana(editPrazo)) || (editInicio !== (plano.inicio || '') && !!editInicio && fimDeSemana(editInicio))}
                    onClick={() => {
                      const corpo: Record<string, unknown> = {
                        acao: 'editar', titulo: editTitulo, prazo: editPrazo || null, categoria: editCategoria,
                        terceiro_envolvido: editTerceiro, inicio: editInicio || null,
                      }
                      if (editDias) corpo.dias = Number(editDias)
                      if (editHoras) corpo.horas_dia = Number(editHoras.replace(',', '.'))
                      acao(corpo, () => setEditando(false))
                    }}
                    style={{ flex: 1, padding: '7px 0', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                    Salvar
                  </button>
                  <button onClick={() => setEditando(false)}
                    style={{ flex: 1, padding: '7px 0', borderRadius: 8, border: '1px solid var(--portal-border,#e5e7eb)', background: 'transparent', fontSize: 12.5, cursor: 'pointer', color: 'var(--portal-text-secondary,#555)' }}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pessoas */}
          <div style={cartao}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={tituloCartao}><Users size={13} /> Pessoas</span>
              {podeMexerPessoas && (
                <button onClick={() => setAddParticipante((v) => !v)} style={botaoMini} title="Adicionar alguém para acompanhar">
                  <Plus size={12} /> Adicionar
                </button>
              )}
            </div>
            {addParticipante && (
              <div style={{ marginBottom: 10 }}>
                <UserSelect
                  value={novoParticipante}
                  onChange={(userId) => {
                    setNovoParticipante('')
                    setAddParticipante(false)
                    acao({ acao: 'participante_add', user_id: userId })
                  }}
                  excluir={[ticket.solicitante_id, ticket.responsavel_id, ...participantesAtivos.map((p) => p.user_id)]}
                  placeholder="Adicionar pessoa..."
                />
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {[...participantesAtivos].sort((a, b) => {
                const peso = (p: TicketParticipante) => p.user_id === ticket.responsavel_id ? 0 : p.user_id === ticket.solicitante_id ? 1 : 2
                return peso(a) - peso(b)
              }).map((p) => {
                const papel = p.user_id === ticket.responsavel_id ? 'faz' : p.user_id === ticket.solicitante_id ? 'pediu' : ''
                const podeRemover = !papel && (p.user_id === uid || souSolicitante || isAdmin)
                return (
                  <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--portal-text,#111)' }}>
                    <Avatar u={usuarios[p.user_id]} tamanho={24} />
                    <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {nome(p.user_id)}
                      {papel && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: papel === 'faz' ? '#2563eb' : 'var(--portal-text-muted,#999)' }}>{papel}</span>}
                    </span>
                    {podeRemover && (
                      <button
                        onClick={() => {
                          const proprio = p.user_id === uid
                          if (window.confirm(proprio ? 'Sair deste ticket? Você deixará de acompanhar as atualizações.' : `Remover ${nome(p.user_id)} do ticket?`)) {
                            acao({ acao: 'participante_remover', user_id: p.user_id })
                          }
                        }}
                        title={p.user_id === uid ? 'Sair do ticket' : 'Remover'}
                        aria-label={p.user_id === uid ? 'Sair do ticket' : `Remover ${nome(p.user_id)}`}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--portal-text-muted,#bbb)', display: 'flex' }}>
                        <X size={13} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            {(podeTransferir || verAgenda) && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--portal-border,#f0f0f0)' }}>
                {podeTransferir && (
                  <button disabled={agindo} style={botaoMini} onClick={() => { setNovoResponsavel(''); setModalTransferir(true) }}>
                    <ArrowRightLeft size={12} /> Passar para outra pessoa
                  </button>
                )}
                {verAgenda && (
                  <a href={`/cronograma?fila=${ticket.responsavel_id}`} style={{ ...botaoMini, textDecoration: 'none' }}
                    title="Ver a fila dessa pessoa e a previsão do seu pedido">
                    <CalendarDays size={12} /> Agenda de {nome(ticket.responsavel_id).split(' ')[0]}
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Requisições vinculadas (+ mapa de cotações) */}
          <CardVinculos
            vinculos={vinculos}
            cartao={cartao}
            agindo={agindo}
            podeEditar={!encerrado && (souResponsavel || souSolicitante || souParticipante || isAdmin)}
            onVincular={(r) => acao({ acao: 'vincular', vinculo_tipo: 'requisicao', vinculo_ref: String(r.id) })}
            onDesvincular={(v) => {
              if (window.confirm(`Desvincular a requisição ${v.vinculo_label || '#' + v.vinculo_ref} deste ticket?`)) {
                acao({ acao: 'desvincular', vinculo_id: v.id })
              }
            }}
          />
        </div>
      </div>
      </div>{/* fim td-grade */}

      {/* Modal transferência (ADR-003: direta, sem aceite, com evento visível) */}
      {modalTransferir && (
        <div data-janela-interna style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setModalTransferir(false)}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 420, background: 'var(--portal-surface,#fff)', borderRadius: 14, padding: 22, boxShadow: '0 20px 60px rgba(0,0,0,.3)' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 800, margin: '0 0 6px', color: 'var(--portal-text,#111)' }}>
              <ArrowRightLeft size={16} color="#2563eb" /> Passar para outra pessoa
            </h3>
            <p style={{ fontSize: 13, color: 'var(--portal-text-muted,#888)', margin: '0 0 14px' }}>
              Passa na hora (sem aceite). {nome(ticket.responsavel_id)} continua acompanhando o ticket.
            </p>
            <UserSelect value={novoResponsavel} onChange={setNovoResponsavel}
              excluir={[ticket.responsavel_id]} placeholder="Quem vai fazer..." />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button onClick={() => setModalTransferir(false)}
                style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid var(--portal-border,#e5e7eb)', background: 'transparent', cursor: 'pointer', fontSize: 13, color: 'var(--portal-text-secondary,#555)' }}>
                Cancelar
              </button>
              <button disabled={!novoResponsavel || agindo}
                onClick={() => acao({ acao: 'transferir', para: novoResponsavel }, () => setModalTransferir(false))}
                style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: !novoResponsavel || agindo ? .5 : 1 }}>
                Passar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Escolher quadro (sql/tickets-quadros.sql) */}
      {modalQuadro && (
        <div data-janela-interna style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setModalQuadro(false)}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 420, maxHeight: '80vh', overflowY: 'auto', background: 'var(--portal-surface,#fff)', borderRadius: 14, padding: 22, boxShadow: '0 20px 60px rgba(0,0,0,.3)' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 800, margin: '0 0 6px', color: 'var(--portal-text,#111)' }}>
              <LayoutGrid size={16} color="#2563eb" /> {quadro ? 'Trocar de quadro' : 'Pôr num quadro'}
            </h3>
            <p style={{ fontSize: 13, color: 'var(--portal-text-muted,#888)', margin: '0 0 14px' }}>
              A situação do ticket não muda.
            </p>
            {opcoesQuadro === null ? (
              <div style={{ fontSize: 13, color: 'var(--portal-text-muted,#888)' }}>Carregando quadros...</div>
            ) : opcoesQuadro.filter((q) => q.id !== quadro?.id).length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--portal-text-muted,#888)' }}>Você não tem outro quadro. Crie um na página Quadros.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {opcoesQuadro.filter((q) => q.id !== quadro?.id).map((q) => (
                  <button key={q.id} disabled={agindo}
                    onClick={() => acao({ acao: 'quadro', quadro_id: q.id }, () => setModalQuadro(false))}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600, textAlign: 'left', border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', color: 'var(--portal-text,#111)' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: q.cor, flexShrink: 0 }} /> {q.nome}
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 16 }}>
              {/* Todo ticket fica num bloco: dá para trocar, não para tirar. */}
              <span style={{ fontSize: 12, color: 'var(--portal-text-muted,#888)', alignSelf: 'center' }}>Todo ticket fica num quadro.</span>
              <button onClick={() => setModalQuadro(false)}
                style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid var(--portal-border,#e5e7eb)', background: 'transparent', cursor: 'pointer', fontSize: 13, color: 'var(--portal-text-secondary,#555)' }}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Enquanto carrega pela 1ª vez: o formato da janela, sem texto solto.
function Esqueleto({ janela, onFechar }: { janela: boolean; onFechar?: () => void }) {
  const barra = (w: string | number, h = 12): React.CSSProperties => ({ width: w, height: h, borderRadius: 6, background: 'var(--portal-border,#e5e7eb)', opacity: .7 })
  const cartao: React.CSSProperties = { background: 'var(--portal-surface,#fff)', border: '1px solid var(--portal-border,#e5e7eb)', borderRadius: 12, padding: 16 }
  return (
    <div style={{ padding: janela ? 0 : 20, maxWidth: 1100, margin: '0 auto' }} aria-busy="true" aria-label="Carregando ticket">
      <div style={{ ...cartao, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <div style={barra(60)} /><div style={barra(90)} />
          {onFechar && (
            <button onClick={onFechar} aria-label="Fechar" style={{ marginLeft: 'auto', display: 'flex', padding: 6, borderRadius: 8, cursor: 'pointer', border: '1px solid var(--portal-border,#e5e7eb)', background: 'var(--portal-surface,#fff)', color: 'var(--portal-text-secondary,#555)' }}><X size={15} /></button>
          )}
        </div>
        <div style={{ ...barra('55%', 20), marginBottom: 14 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
          {[0, 1, 2, 3].map((i) => <div key={i} style={{ height: 52, borderRadius: 10, background: 'var(--portal-bg,#f3f4f6)' }} />)}
        </div>
      </div>
      <div style={{ ...cartao, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={barra('30%')} /><div style={barra('90%')} /><div style={barra('70%')} />
      </div>
    </div>
  )
}

function LinhaEvento({ e, uid, nome, usuarios }: {
  e: TicketEvento; uid?: string; nome: (id: string | null | undefined) => string; usuarios: Record<string, UsuarioMin>
}) {
  const ehComentario = e.tipo === 'comentario'
  const ehCobranca = e.tipo === 'pedido_atualizacao'
  const pendente = String(e.id).startsWith('tmp-')
  let texto: React.ReactNode = null
  if (e.tipo === 'criacao') texto = <>abriu o ticket para <strong>{nome(String(e.payload.responsavel_id || ''))}</strong></>
  else if (e.tipo === 'status') {
    const de = STATUS_INFO[e.payload.de as TicketStatus]?.label || String(e.payload.de)
    const para = STATUS_INFO[e.payload.para as TicketStatus]?.label || String(e.payload.para)
    texto = <>mudou a situação: {de} → <strong>{para}</strong>{e.payload.motivo ? <> — {String(e.payload.motivo)}</> : null}</>
  }
  else if (e.tipo === 'transferencia') texto = <>passou de <strong>{nome(String(e.payload.de || ''))}</strong> para <strong>{nome(String(e.payload.para || ''))}</strong></>
  else if (e.tipo === 'participante_adicionado') texto = e.payload.auto
    ? <>entrou na conversa</>
    : <>adicionou <strong>{nome(String(e.payload.user_id || ''))}</strong></>
  else if (e.tipo === 'participante_removido') texto = <>removeu <strong>{nome(String(e.payload.user_id || ''))}</strong></>
  else if (e.tipo === 'pedido_atualizacao') texto = <>{e.payload.cutucada ? 'cutucou' : 'pediu atualização'}{e.payload.texto ? <>: {String(e.payload.texto)}</> : null}</>
  else if (e.tipo === 'edicao') {
    if (e.payload.campo === 'fila') texto = <>pôs no topo da fila{e.payload.origem === 'faxina' ? ' (faxina)' : ''}</>
    else if (e.payload.campo === 'prioridade') texto = e.payload.para === 'pedida' ? <>pediu prioridade{e.payload.motivo ? <>: {String(e.payload.motivo)}</> : null}</> : e.payload.para === 'aceita' ? <>aceitou a prioridade (foi para o topo da fila)</> : <>recusou o pedido de prioridade</>
    else if (e.payload.campo === 'visibilidade') texto = <>tornou o ticket <strong>{e.payload.para === 'publico' ? 'compartilhado' : 'privado'}</strong></>
    else if (e.payload.campo === 'quadro') texto = e.payload.para
      ? <>colocou no quadro <strong>{String(e.payload.para)}</strong></>
      : <>tirou do quadro{e.payload.de ? <> <strong>{String(e.payload.de)}</strong></> : null}</>
    else if (e.payload.campo === 'tarefa' && e.payload.acao === 'editada') texto = <>editou o passo <strong>{String(e.payload.titulo || '')}</strong>{Array.isArray(e.payload.mudou) && e.payload.mudou.length ? <> ({(e.payload.mudou as string[]).join(', ')})</> : null}</>
    else if (e.payload.campo === 'tarefa') texto = <>{e.payload.acao === 'criada' ? 'adicionou ao checklist' : e.payload.acao === 'feita' ? 'concluiu o passo' : e.payload.acao === 'removida' ? 'removeu do checklist' : 'reabriu o passo'} <strong>{String(e.payload.titulo || '')}</strong></>
    else if (e.payload.campo === 'cronograma') texto = <>colocou o ticket no <strong>cronograma</strong></>
    else if (e.payload.campo === 'coluna') texto = <>moveu o cartão{e.payload.de ? <> de {String(e.payload.de)}</> : null} para <strong>{String(e.payload.para)}</strong></>
    else {
      const campos = Object.keys((e.payload.mudancas as Record<string, unknown>) || {})
      texto = <>editou {campos.map((c) => c === 'terceiro_envolvido' ? 'terceiro' : c).join(', ')}</>
    }
  }
  else if (e.tipo === 'vinculo_adicionado' || e.tipo === 'vinculo_removido') {
    const ref = String(e.payload.vinculo_ref || '')
    const label = String(e.payload.label || `#${ref}`)
    texto = (
      <>
        {e.tipo === 'vinculo_adicionado' ? 'vinculou' : 'desvinculou'} a requisição{' '}
        <a href={`/requisicoes?req=${encodeURIComponent(ref)}`} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: 'inherit' }}>{label}</a>
      </>
    )
  }
  // --- eventos da SC (o livro de decisões) ---
  else if (e.tipo === 'sc_criada') texto = e.payload.reenvio
    ? <>reenviou a solicitação à Diretoria</>
    : <>abriu a solicitação de compras — <strong>{String(e.payload.quantidade_solicitada ?? '')}× {String(e.payload.produto || '')}</strong>{e.payload.cliente_destino ? <> p/ {String(e.payload.cliente_destino)}</> : e.payload.destino === 'estoque' ? <> p/ estoque</> : null}</>
  else if (e.tipo === 'qtd_alterada') texto = e.payload.devolvido
    ? <>devolveu ao vendedor{e.payload.justificativa ? <> — {String(e.payload.justificativa)}</> : null}</>
    : <>definiu a quantidade: {String(e.payload.de ?? '?')} → <strong>{String(e.payload.para ?? '')}</strong>{e.payload.justificativa ? <> — {String(e.payload.justificativa)}</> : null}</>
  else if (e.tipo === 'parecer_financeiro') {
    if (e.payload.devolucao) texto = <>devolveu ao Financeiro{e.payload.texto ? <> — {String(e.payload.texto)}</> : null}</>
    else {
      const d = String(e.payload.decisao || '')
      const rot = d === 'reprovado' ? 'reprovou' : d === 'ressalva' ? 'aprovou com ressalva' : 'aprovou'
      texto = <>{rot} (parecer){e.payload.texto ? <>: {String(e.payload.texto)}</> : null}{e.payload.prazo_compromisso ? <> · compromisso até {new Date(String(e.payload.prazo_compromisso) + 'T12:00:00').toLocaleDateString('pt-BR')}</> : null}</>
    }
  }
  else if (e.tipo === 'pc_emitido') texto = <>emitiu o Pedido de Compra <strong>{String(e.payload.pedido_omie_numero || '')}</strong>{e.payload.condicoes ? <> — {String(e.payload.condicoes)}</> : null}</>
  else if (e.tipo === 'pop_resposta') {
    const v = (e.payload.valor || {}) as Record<string, unknown>
    const mostra = typeof v.sim === 'boolean' ? (v.sim ? 'Sim' : 'Não')
      : v.numero !== undefined ? String(v.numero) : v.opcao ? String(v.opcao) : v.texto ? String(v.texto).slice(0, 80)
      : v.nome ? `assinado por ${String(v.nome)}` : Number(e.payload.fotos) ? `${String(e.payload.fotos)} foto(s)` : ''
    texto = <>{e.payload.refeito ? 'refez' : 'respondeu'} o passo {String(e.payload.ordem || '')} <strong>{String(e.payload.titulo || '')}</strong>{mostra ? <>: {mostra}</> : null}</>
  }
  else if (e.tipo === 'pop_alerta') texto = <span style={{ color: '#b45309' }}>⚠ valor fora da faixa no passo {String(e.payload.ordem || '')} <strong>{String(e.payload.titulo || '')}</strong>: {String(e.payload.numero)}{e.payload.unidade ? ` ${String(e.payload.unidade)}` : ''} (faixa {String(e.payload.min ?? '—')} a {String(e.payload.max ?? '—')})</span>
  else if (e.tipo === 'pop_revisao_submetida') texto = <>enviou a <strong>v{String(e.payload.numero || '')}</strong> para aprovação: {String(e.payload.changelog || '')}</>
  else if (e.tipo === 'pop_revisao_aprovada') texto = <>aprovou e publicou a <strong>v{String(e.payload.numero || '')}</strong>{e.payload.parecer ? <> — {String(e.payload.parecer)}</> : null}</>
  else if (e.tipo === 'pop_revisao_reprovada') texto = <>devolveu a <strong>v{String(e.payload.numero || '')}</strong> para ajustes: {String(e.payload.parecer || '')}</>
  else if (e.tipo === 'anexo') {
    const urlAnexo = typeof e.payload.url === 'string' ? e.payload.url : ''
    const ehImagem = /\.(png|jpe?g|gif|webp)(\?|$)/i.test(urlAnexo)
    const nomeAnexo = String(e.payload.nome || 'um arquivo')
    texto = (
      <>
        anexou{' '}
        {urlAnexo
          ? (
            <a href={urlAnexo} target="_blank" rel="noopener noreferrer" className="ticket-anexo-link"
              title={`Abrir "${nomeAnexo}" em nova aba`}>
              <Paperclip size={12} />
              <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{nomeAnexo}</span>
              <ExternalLink size={11} style={{ opacity: .75 }} />
            </a>
          )
          : <strong>{nomeAnexo}</strong>}
        {urlAnexo && ehImagem && (
          <a href={urlAnexo} target="_blank" rel="noopener noreferrer" className="ticket-anexo-img"
            title={`Abrir "${nomeAnexo}" em nova aba`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urlAnexo} alt={nomeAnexo} style={{ maxWidth: 'min(240px, 100%)', maxHeight: 150, borderRadius: 8, display: 'block' }} />
            <span className="ticket-anexo-img-rotulo"><ExternalLink size={11} /> Abrir</span>
          </a>
        )}
      </>
    )
  }

  if (ehComentario) {
    const meu = e.autor_id === uid
    return (
      <div style={{ display: 'flex', gap: 10, padding: '7px 0', opacity: pendente ? .6 : 1 }}>
        <Avatar u={e.autor_id ? usuarios[e.autor_id] : undefined} tamanho={28} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 12, color: 'var(--portal-text-muted,#999)', marginBottom: 3 }}>
            <strong style={{ color: 'var(--portal-text-secondary,#555)' }}>{nome(e.autor_id)}</strong> · {pendente ? 'enviando…' : fmtQuando(e.created_at)}
          </div>
          <div style={{
            padding: '9px 12px', borderRadius: 10, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            background: meu ? 'rgba(37,99,235,.06)' : 'var(--portal-bg,#f9fafb)',
            border: '1px solid var(--portal-border,#eee)', color: 'var(--portal-text,#111)',
          }}>
            {String(e.payload.texto || '')}
          </div>
        </div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', gap: 10, padding: '5px 0', alignItems: 'flex-start' }}>
      <span style={{
        width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: ehCobranca ? 'rgba(217,119,6,.14)' : 'var(--portal-bg,#f3f4f6)',
        color: ehCobranca ? '#d97706' : 'var(--portal-text-muted,#888)',
      }}>
        {EVENTO_ICONE[e.tipo] || <CircleDot size={14} />}
      </span>
      <div style={{ minWidth: 0, flex: 1, fontSize: 13, color: 'var(--portal-text-secondary,#555)', paddingTop: 5 }}>
        <strong>{nome(e.autor_id)}</strong> {texto}
        <span style={{ color: 'var(--portal-text-muted,#aaa)', fontSize: 12 }}> · {fmtQuando(e.created_at)}</span>
      </div>
    </div>
  )
}
