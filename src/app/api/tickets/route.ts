// Tickets — listagem por visão + criação.
// GET  /api/tickets?visao=fila|pedidos|acompanhando|gerencial[&encerrados=1]
// POST /api/tickets  { titulo, descricao, responsavel_id, categoria?, prazo?, terceiro_envolvido?, visibilidade?, anexos? }
import { NextRequest, NextResponse, after } from 'next/server'
import { autenticar } from '@/lib/auth/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import {
  temModuloTickets, registrarEvento, notificarTicket, garantirParticipante,
} from '@/lib/tickets/server'
import { STATUS_FINAIS, type Ticket, type TicketPlanoItem, type TicketVisibilidade } from '@/lib/tickets/constantes'
import { validarNovaSC, pessoasDoPapel, pessoasComPapel } from '@/lib/tickets/compras'
import { carregarConfigCompras, avaliarBloqueio } from '@/lib/tickets/compras-server'
import { avisarAutorizacao } from '@/lib/autorizacoes/avisar'
import type { Autenticado } from '@/lib/auth/server'
import { carregarQuadro, papeis } from '@/lib/tickets/quadros-server'
import { colunaDoTicket } from '@/lib/tickets/quadros'
import { planejarTicket, ErroTrabalho, etapasDosTickets, hojeSP } from '@/lib/trabalho/cronograma-server'
import { dataMinima, erroFimDeSemana } from '@/lib/trabalho/agenda'
import { contagemPassos } from '@/lib/trabalho/tarefas-server'
import { planoDeHoras } from '@/lib/trabalho/estimativa'
import { CAPACIDADE_PADRAO } from '@/lib/trabalho/fila'
import { colocarNoFimDaFila, avisarEmpurrados } from '@/lib/trabalho/fila-server'
import { quadroPadraoDe } from '@/lib/tickets/quadro-padrao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Mapa id → {nome, avatar_url} dos usuários citados nos tickets.
async function mapaUsuarios(ids: string[]) {
  const unicos = [...new Set(ids)].filter(Boolean)
  if (unicos.length === 0) return {}
  const { data } = await supabaseAdmin.from('financeiro_usu').select('id, nome, avatar_url').in('id', unicos)
  const mapa: Record<string, { id: string; nome: string; avatar_url: string | null }> = {}
  for (const u of data || []) mapa[u.id] = u
  return mapa
}

export async function GET(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  if (!temModuloTickets(auth)) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  const visao = req.nextUrl.searchParams.get('visao') || 'fila'
  const incluirEncerrados = req.nextUrl.searchParams.get('encerrados') === '1'
  const finais = `(${STATUS_FINAIS.join(',')})`

  // Tickets em que o usuário é participante ativo (visão + contador "acompanhando")
  const { data: parts } = await supabaseAdmin
    .from('tickets_participantes')
    .select('ticket_id')
    .eq('user_id', auth.userId)
    .is('removido_em', null)
    .limit(500)
  const idsParticipa = (parts || []).map((p) => p.ticket_id)

  // Contadores por aba (só tickets ativos), para os badges das visões.
  const contar = async (montar: () => PromiseLike<{ count: number | null }>) => (await montar()).count || 0
  // Reunião é evento, não pedido (melhorias 1.1, 24/11/2026): não conta nem aparece aqui; fica em /reunioes.
  const base = () => supabaseAdmin.from('tickets').select('id', { count: 'exact', head: true }).not('status', 'in', finais).neq('tipo', 'reuniao')
  const [cFila, cPedidos, cAcompanhando, cGerencial] = await Promise.all([
    contar(() => base().eq('responsavel_id', auth.userId)),
    contar(() => base().eq('solicitante_id', auth.userId)),
    idsParticipa.length
      ? contar(() => base().in('id', idsParticipa).neq('responsavel_id', auth.userId).neq('solicitante_id', auth.userId))
      : Promise.resolve(0),
    auth.isAdmin ? contar(() => base()) : Promise.resolve(0),
  ])
  const contadores = { fila: cFila, pedidos: cPedidos, acompanhando: cAcompanhando, gerencial: cGerencial }

  let query = supabaseAdmin.from('tickets').select('*').order('ultima_atividade_em', { ascending: false }).limit(500)

  if (visao === 'fila') {
    query = query.eq('responsavel_id', auth.userId)
  } else if (visao === 'pedidos') {
    query = query.eq('solicitante_id', auth.userId)
  } else if (visao === 'acompanhando') {
    if (idsParticipa.length === 0) return NextResponse.json({ tickets: [], usuarios: {}, contadores })
    query = query.in('id', idsParticipa).neq('responsavel_id', auth.userId).neq('solicitante_id', auth.userId)
  } else if (visao === 'gerencial') {
    if (!auth.isAdmin) return NextResponse.json({ error: 'Visão gerencial é restrita a administradores' }, { status: 403 })
  } else if (visao === 'compras') {
    // Pipeline da SC: todas as SCs que o usuário pode acompanhar. Papéis fixos
    // (diretoria/financeiro/comprador) e admin veem o trilho inteiro; os demais,
    // só as SCs onde são solicitante, responsável (a bola) ou participante.
    query = query.eq('tipo', 'compras')
    if (!auth.isAdmin) {
      const config = await carregarConfigCompras()
      if (!pessoasComPapel(config).includes(auth.userId)) {
        const orParts = [`solicitante_id.eq.${auth.userId}`, `responsavel_id.eq.${auth.userId}`]
        if (idsParticipa.length) orParts.push(`id.in.(${idsParticipa.join(',')})`)
        query = query.or(orParts.join(','))
      }
    }
  } else {
    return NextResponse.json({ error: 'Visão inválida' }, { status: 400 })
  }

  // A SC mostra também as etapas terminais (concluída/cancelada) no kanban.
  if (!incluirEncerrados && visao !== 'compras') query = query.not('status', 'in', finais)
  if (visao !== 'compras') query = query.neq('tipo', 'reuniao')

  const { data: tickets, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const lista = (tickets || []) as Ticket[]
  const usuarios = await mapaUsuarios(lista.flatMap((t) => [t.solicitante_id, t.responsavel_id]))

  // Fila: devolve também o plano pessoal (ordem planejada + "mexendo agora").
  if (visao === 'fila') {
    const { data: planoRows } = await supabaseAdmin
      .from('tickets_plano')
      .select('ticket_id, posicao, atual')
      .eq('user_id', auth.userId)
      .order('posicao')
    let plano = (planoRows || []) as TicketPlanoItem[]

    // Limpeza lazy de órfãos (ticket transferido/encerrado fora daqui).
    // Só quando a lista é o conjunto elegível completo: sem encerrados e
    // sem truncamento pelo limit (lista cortada apagaria entradas válidas).
    if (!incluirEncerrados && lista.length < 500) {
      const idsFila = new Set(lista.map((t) => t.id))
      const orfaos = plano.filter((p) => !idsFila.has(p.ticket_id)).map((p) => p.ticket_id)
      if (orfaos.length > 0) {
        await supabaseAdmin
          .from('tickets_plano')
          .delete()
          .eq('user_id', auth.userId)
          .in('ticket_id', orfaos)
        plano = plano.filter((p) => idsFila.has(p.ticket_id))
      }
    }
    return NextResponse.json({ tickets: lista, usuarios, contadores, plano })
  }

  // Meus pedidos: quem pediu acompanha fase (coluna do quadro), previsão do
  // cronograma e o andamento das tarefas do ticket.
  if (visao === 'pedidos' && lista.length) {
    const ids = lista.map((t) => t.id)
    const colIds = [...new Set(lista.map((t) => (t as Ticket & { quadro_coluna_id?: string | null }).quadro_coluna_id).filter(Boolean))] as string[]
    const qIds = [...new Set(lista.map((t) => (t as Ticket & { quadro_id?: string | null }).quadro_id).filter(Boolean))] as string[]
    const [etapas, passos, cols, qs] = await Promise.all([
      etapasDosTickets(ids), contagemPassos(ids),
      colIds.length ? supabaseAdmin.from('tickets_quadro_colunas').select('id, nome').in('id', colIds).then((r) => r.data || []) : Promise.resolve([] as { id: string; nome: string }[]),
      qIds.length ? supabaseAdmin.from('tickets_quadros').select('id, nome').in('id', qIds).then((r) => r.data || []) : Promise.resolve([] as { id: string; nome: string }[]),
    ])
    const nomeCol = new Map(cols.map((c) => [c.id, c.nome]))
    const nomeQ = new Map(qs.map((q) => [q.id, q.nome]))
    const acompanhamento: Record<string, { quadro: string | null; coluna: string | null; etapa: { inicio: string | null; fim: string | null } | null; passos: { feitas: number; total: number } | null }> = {}
    for (const t of lista as (Ticket & { quadro_id?: string | null; quadro_coluna_id?: string | null })[]) {
      const e = etapas[t.id]
      acompanhamento[t.id] = {
        quadro: t.quadro_id ? nomeQ.get(t.quadro_id) || null : null,
        coluna: t.quadro_coluna_id ? nomeCol.get(t.quadro_coluna_id) || null : null,
        etapa: e ? { inicio: e.inicio, fim: e.fim } : null,
        passos: passos[t.id] || null,
      }
    }
    return NextResponse.json({ tickets: lista, usuarios, contadores, acompanhamento })
  }

  return NextResponse.json({ tickets: lista, usuarios, contadores })
}

export async function POST(req: NextRequest) {
  const auth = await autenticar(req)
  if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  if (!temModuloTickets(auth)) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }) }

  // Solicitação de Compras (tipo='compras') tem trilho e campos próprios.
  if (body.tipo === 'compras') return criarSC(auth, body)

  // Título sempre em MAIÚSCULAS, para padronizar (José, 30/11/2026).
  const titulo = String(body.titulo || '').trim().toLocaleUpperCase('pt-BR')
  const descricao = String(body.descricao || '').trim()
  const responsavelId = String(body.responsavel_id || '').trim()
  const categoria = String(body.categoria || '').trim()
  const terceiro = String(body.terceiro_envolvido || '').trim()
  const prazo = body.prazo ? String(body.prazo) : null
  const visibilidade: TicketVisibilidade = body.visibilidade === 'publico' ? 'publico' : 'privado'
  // Anexos da criação (ex.: print do clique direito) — viram eventos 'anexo'
  const anexos = (Array.isArray(body.anexos) ? (body.anexos as { url?: unknown; nome?: unknown }[]) : [])
    .map((a) => ({ url: String(a?.url || ''), nome: String(a?.nome || 'arquivo').slice(0, 120) }))
    .filter((a) => /^https?:\/\//.test(a.url))
    .slice(0, 5)

  if (!titulo) return NextResponse.json({ error: 'Informe o título do ticket' }, { status: 400 })
  if (!descricao) return NextResponse.json({ error: 'Descreva o pedido (quem pediu e por quê fica registrado)' }, { status: 400 })
  if (!responsavelId) return NextResponse.json({ error: 'Escolha o responsável' }, { status: 400 })
  // Prazo: no mínimo 1 dia de folga. Só "muito urgente" fura a fila (hoje).
  const urgente = body.urgente === true
  const semEspaco = body.sem_espaco === true && !urgente && responsavelId !== auth.userId
  if (prazo && prazo < dataMinima(hojeSP(), urgente)) {
    return NextResponse.json({ error: urgente ? 'O prazo não pode ser no passado.' : 'Deixe pelo menos 1 dia de prazo. Se for para hoje, marque "Muito urgente".' }, { status: 400 })
  }
  // Ticket não fica no fim de semana (só o "muito urgente" para hoje passa).
  const erroFds = erroFimDeSemana({ prazo, inicio: body.inicio }, urgente ? hojeSP() : null)
  if (erroFds) return NextResponse.json({ error: erroFds }, { status: 400 })
  const inicioTrabalho = /^\d{4}-\d{2}-\d{2}$/.test(String(body.inicio || '')) && (!prazo || String(body.inicio) <= prazo) ? String(body.inicio) : null

  // Tempo escolhido no pedido (bloquinho de tamanho, 24/11/2026): vira dias × horas_dia, como a Fila lê.
  const horasPedido = Number(body.horas)
  const tempo = horasPedido >= 0.25 && horasPedido <= 600 ? planoDeHoras(horasPedido, CAPACIDADE_PADRAO) : null

  // O responsável precisa ser um usuário ativo do portal.
  const { data: resp } = await supabaseAdmin
    .from('financeiro_usu').select('id, nome, ativo').eq('id', responsavelId).maybeSingle()
  if (!resp || resp.ativo === false) return NextResponse.json({ error: 'Responsável inválido ou inativo' }, { status: 400 })

  // Criado dentro de um quadro (sql/tickets-quadros.sql): precisa poder
  // trabalhar nele; coluna inválida cai na primeira.
  const noQuadro: { quadro_id?: string; quadro_coluna_id?: string | null } = {}
  if (body.quadro_id) {
    const c = await carregarQuadro(String(body.quadro_id))
    if (!c || c.quadro.arquivado) return NextResponse.json({ error: 'Quadro não encontrado' }, { status: 404 })
    if (!papeis(c, auth).trabalhar) return NextResponse.json({ error: 'Você não é integrante deste quadro.' }, { status: 403 })
    noQuadro.quadro_id = c.quadro.id
    noQuadro.quadro_coluna_id = colunaDoTicket(body.quadro_coluna_id ? String(body.quadro_coluna_id) : null, c.colunas)
  }

  const linha = {
    titulo, descricao, categoria, prazo,
    terceiro_envolvido: terceiro,
    visibilidade,
    solicitante_id: auth.userId,
    responsavel_id: responsavelId,
    // payload.inicio = 1º dia do trabalho (o Cronograma mostra do início ao prazo)
    // sem_espaco (José, 26/11/2026): quem pediu escolheu um prazo em que a pessoa já está ocupada
    // todos os dias. Vai marcado "urgente · você decide": NÃO fura a fila sozinho; quem recebe decide.
    ...(urgente || inicioTrabalho || tempo || semEspaco ? { payload: { ...(urgente ? { urgente: true } : {}), ...(semEspaco ? { sem_espaco: true } : {}), ...(inicioTrabalho ? { inicio: inicioTrabalho } : {}), ...(tempo ? { dias: tempo.dias, horas_dia: tempo.horasDia } : {}) } } : {}),
    ...noQuadro,
  }
  // Rapidez (José, 26/11/2026: "na hora de criar tá demorando muito"): antes eram ~10 idas ao banco,
  // uma depois da outra, antes de responder. Agora só o essencial vai antes da resposta (gravar o
  // pedido, participantes, histórico e a posição na fila, tudo JUNTO); o quadro padrão, os anexos,
  // os avisos e o "furou a fila" rodam DEPOIS da resposta (after, do Next).
  let { data: criado, error } = await supabaseAdmin.from('tickets')
    .insert({ ...linha, ...noQuadro, aceite: 'ok', aceite_em: new Date().toISOString() }).select('*').single()
  if (error?.code === '42703') ({ data: criado, error } = await supabaseAdmin.from('tickets').insert(linha).select('*').single())
  if (error || !criado) return NextResponse.json({ error: error?.message || 'Falha ao criar' }, { status: 500 })

  const ticket = criado as Ticket
  await Promise.all([
    garantirParticipante(ticket.id, auth.userId, null),
    garantirParticipante(ticket.id, responsavelId, auth.userId),
    registrarEvento(ticket.id, auth.userId, 'criacao', { titulo, responsavel_id: responsavelId }),
    // Pedido vai para o FIM da fila de quem faz (24/11/2026) — não fura a fila pelo prazo.
    colocarNoFimDaFila(responsavelId, ticket.id).catch(() => { /* segue: fica na ordem por prazo */ }),
  ])

  after(async () => {
    // Sem quadro escolhido: vai para o quadro padrão de quem faz (a regra que o "Aceitar" usava).
    if (!noQuadro.quadro_id && responsavelId !== auth.userId) {
      try {
        const qid = await quadroPadraoDe({ ...auth, userId: responsavelId })
        const qc = await carregarQuadro(qid)
        if (qc) await supabaseAdmin.from('tickets').update({ quadro_id: qid, quadro_coluna_id: colunaDoTicket(null, qc.colunas) }).eq('id', ticket.id)
      } catch { /* fica sem quadro */ }
    }
    for (const a of anexos) await registrarEvento(ticket.id, auth.userId, 'anexo', a)
    await notificarTicket(
      ticket, [responsavelId], auth.userId,
      `Novo ticket #${ticket.numero}: ${titulo}`,
      responsavelId === auth.userId ? 'Você é o responsável por este ticket.'
        : semEspaco ? `URGENTE: você já tem tarefas todos os dias até o prazo (${prazo ? prazo.split('-').reverse().join('/') : ''}). Decida na sua fila se põe na frente de alguma.`
        : 'Já está na sua fila. Se não der para fazer, conteste com o motivo.',
    ).catch(() => { /* aviso é melhor-esforço */ })
    // Urgente fura a fila (melhorias 3.1): quem pediu os pedidos que ficaram para depois é avisado.
    if (urgente && responsavelId !== auth.userId) {
      try { await avisarEmpurrados(responsavelId, ticket.id, auth.userId, resp.nome || '') } catch { /* segue */ }
    }
  })

  // Já entra no cronograma do quadro, na data escolhida (agenda do responsável).
  let avisoCronograma = ''
  if (body.cronograma === true && ticket.quadro_id) {
    try { await planejarTicket(ticket, { duracao: Number(body.duracao) || 1, inicio: body.inicio ? String(body.inicio) : null }) }
    catch (e) { avisoCronograma = e instanceof ErroTrabalho ? e.message : 'Não foi possível pôr no cronograma.' }
  }

  return NextResponse.json({ ticket, avisoCronograma })
}
// --------------------------------------------------------------------------
// Criação de uma Solicitação de Compras. O vendedor (chamador) abre a SC; a
// bola vai direto para a pessoa fixa da Diretoria (config). Emite o evento
// imutável `sc_criada` e sinaliza (flag suave) se já nasce em bloqueio.
// --------------------------------------------------------------------------
async function criarSC(auth: Autenticado, body: Record<string, unknown>) {
  const validado = validarNovaSC(body)
  if ('erro' in validado) return NextResponse.json({ error: validado.erro }, { status: 400 })
  const { payload, descricao, titulo } = validado.dados

  const config = await carregarConfigCompras()
  if (!config.diretoria_id) {
    return NextResponse.json({ error: 'A Diretoria de Compras ainda não foi designada. Peça a um administrador para configurar os responsáveis das etapas.' }, { status: 400 })
  }

  const bloqueio = await avaliarBloqueio(payload, config)
  if (bloqueio) payload.bloqueio = bloqueio

  // Aberta a partir de um pedido fábrica: ele precisa existir e não pode já ter
  // outra SC em andamento (uma SC por pedido; a cancelada libera o pedido).
  if (payload.pedido_fabrica_id) {
    const { data: fab } = await supabaseAdmin.from('Proposta_Fabrica')
      .select('id').eq('id', payload.pedido_fabrica_id).is('deleted_at', null).maybeSingle()
    if (!fab) return NextResponse.json({ error: `Pedido fábrica #${payload.pedido_fabrica_id} não encontrado` }, { status: 400 })
    const { data: outra } = await supabaseAdmin.from('tickets')
      .select('numero').eq('tipo', 'compras').eq('payload->>pedido_fabrica_id', String(payload.pedido_fabrica_id))
      .neq('sc_etapa', 'cancelada').limit(1).maybeSingle()
    if (outra) return NextResponse.json({ error: `O pedido fábrica #${payload.pedido_fabrica_id} já tem a Solicitação de Compras #${outra.numero}.` }, { status: 409 })
  }

  // Pedido de venda da máquina (PVM): precisa existir e não estar cancelado.
  // O número gravado é o do banco, nunca o que veio do navegador.
  if (payload.pedido_maquina_id) {
    const { data: pvm } = await supabaseAdmin.from('pedidos_maquinas')
      .select('id, id_pedido, status').eq('id', payload.pedido_maquina_id).maybeSingle()
    if (!pvm) return NextResponse.json({ error: `Pedido de máquina #${payload.pedido_maquina_id} não encontrado` }, { status: 400 })
    if (pvm.status === 'cancelado') return NextResponse.json({ error: `O pedido ${pvm.id_pedido} está cancelado` }, { status: 400 })
    payload.pedido_maquina_numero = pvm.id_pedido
  }

  const { data: criado, error } = await supabaseAdmin
    .from('tickets')
    .insert({
      tipo: 'compras',
      sc_etapa: 'diretoria',
      status: 'aguardando_interno',
      categoria: 'Compras',
      titulo,
      descricao,
      solicitante_id: auth.userId,
      responsavel_id: config.diretoria_id,
      payload,
    })
    .select('*')
    .single()
  if (error || !criado) return NextResponse.json({ error: error?.message || 'Falha ao criar' }, { status: 500 })

  const ticket = criado as Ticket
  // A bola fica com a 1ª pessoa da Diretoria; a 2ª (se houver) entra como
  // participante e é avisada igual — as duas decidem.
  const diretoria = pessoasDoPapel(config, 'diretoria')
  await garantirParticipante(ticket.id, auth.userId, null)
  for (const d of diretoria) await garantirParticipante(ticket.id, d, auth.userId)
  // Snapshot do pedido na timeline imutável (sem o aviso de bloqueio, que é derivado).
  const { bloqueio: _b, ...snapshot } = payload
  void _b
  await registrarEvento(ticket.id, auth.userId, 'sc_criada', snapshot)
  await notificarTicket(
    ticket, diretoria, auth.userId,
    `Nova Solicitação de Compras #${ticket.numero}: ${payload.produto}`,
    'Você é a Diretoria responsável por avaliar esta SC.',
  )
  // e-mail + WhatsApp (Chatwoot) para a Diretoria (24/11/2026)
  const { data: eu } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', auth.userId).maybeSingle()
  await avisarAutorizacao({
    chave: `sc:${ticket.id}`, para: diretoria, autorId: auth.userId, quemPediu: eu?.nome || 'Alguém',
    oque: 'uma solicitação de compra', titulo: `SC #${ticket.numero}: ${payload.produto || titulo}`,
    valor: payload.valor_total != null ? Number(payload.valor_total) : null,
    linhas: [payload.quantidade_solicitada ? `Quantidade: ${payload.quantidade_solicitada}` : ''], linkPedido: `/tickets/${ticket.id}`,
  })

  return NextResponse.json({ ticket })
}
