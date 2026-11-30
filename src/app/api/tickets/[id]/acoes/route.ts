// Tickets — TODAS as mutações do ticket passam por aqui (service role).
// POST /api/tickets/:id/acoes  { acao, ...campos }
//
// Ações: comentar | anexar | transferir | status | pedir_atualizacao |
//        participante_add | participante_remover | visibilidade | editar |
//        vincular | desvincular (requisições — sql/tickets-vinculos.sql)
//
// Regras (conceito seções 3–4): responsável único; transferência direta sem
// aceite (responsável atual ou solicitante); timeline append-only; participante
// nunca sai como efeito colateral; cobrança ("pedir atualização") é pública.
import { NextRequest, NextResponse } from 'next/server'
import { autenticar, type Autenticado } from '@/lib/auth/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import {
  temModuloTickets, carregarTicket, podeVerTicket, ehParticipanteAtivo, envolvidos,
  garantirParticipante, registrarEvento, notificarTicket, validarTransicao, camposDoStatus,
  buscarRequisicaoResumo,
} from '@/lib/tickets/server'
import { STATUS_FINAIS, STATUS_INFO, type Ticket, type TicketParticipante, type TicketStatus } from '@/lib/tickets/constantes'
import { labelRequisicao } from '@/lib/tickets/vinculos'
import { carregarQuadro, papeis } from '@/lib/tickets/quadros-server'
import { colunaDoTicket, colunaDoStatus } from '@/lib/tickets/quadros'
import { sincronizarEtapaDoTicket, moverEtapaDoTicket, hojeSP } from '@/lib/trabalho/cronograma-server'
import { erroFimDeSemana } from '@/lib/trabalho/agenda'
import { contaReprogramacao } from '@/lib/reunioes/regras'
import { aoConcluirExecucao } from '@/lib/pops/roteiros-server'
import { quadroPadraoDe } from '@/lib/tickets/quadro-padrao'
import { colocarNoTopoDaFila } from '@/lib/trabalho/fila-server'
import { LIMITE_FAZENDO, LIMITE_FAZENDO_POR_SETOR } from '@/lib/trabalho/capacidade'
import { setorDe } from '@/lib/agenda/regras'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function erro(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status })
}

function ehEnvolvido(t: Ticket, participantes: TicketParticipante[], auth: Autenticado): boolean {
  return t.solicitante_id === auth.userId
    || t.responsavel_id === auth.userId
    || ehParticipanteAtivo(participantes, auth.userId)
}

// "Prazo: 08/10 → 13/10 · Título: A → B" — vai na notificação de edição.
const ROTULO_CAMPO: Record<string, string> = {
  titulo: 'Título', categoria: 'Categoria', terceiro_envolvido: 'Terceiro', prazo: 'Prazo',
  inicio: 'Início', dias: 'Dias de trabalho', horas_dia: 'Horas/dia',
}
function resumoMudancas(m: Record<string, { de: unknown; para: unknown }>): string {
  const fmt = (v: unknown) => {
    if (v === null || v === undefined || v === '') return '—'
    const s = String(v)
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s
  }
  return Object.entries(m).map(([k, v]) => `${ROTULO_CAMPO[k] || k}: ${fmt(v.de)} → ${fmt(v.para)}`).join(' · ').slice(0, 300)
}

async function nomeDe(userId: string): Promise<string> {
  const { data } = await supabaseAdmin.from('financeiro_usu').select('nome').eq('id', userId).maybeSingle()
  return data?.nome || 'alguém'
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(req)
  if (!auth) return erro('Não autenticado', 401)
  if (!temModuloTickets(auth)) return erro('Sem permissão', 403)

  const { id } = await params
  let body: Record<string, unknown>
  try { body = await req.json() } catch { return erro('JSON inválido') }
  const acao = String(body.acao || '')

  const carregado = await carregarTicket(id)
  if (!carregado) return erro('Ticket não encontrado', 404)
  const { ticket, participantes } = carregado
  if (!(await podeVerTicket(ticket, participantes, auth))) return erro('Ticket não encontrado', 404)

  const encerrado = STATUS_FINAIS.includes(ticket.status)
  const souResponsavel = ticket.responsavel_id === auth.userId
  const souSolicitante = ticket.solicitante_id === auth.userId
  const todos = envolvidos(ticket, participantes)

  // Bloco (quadro) de quem RECEBEU + privacidade, escolhidos ao confirmar ou
  // depois em "Pra organizar". Devolve mensagem de erro ou null.
  // quadro_id: undefined = não mexe · null = tira do bloco · uuid = põe no bloco.
  const organizar = async (quadroId: string | null | undefined, vis: unknown): Promise<string | null> => {
    const patch: Record<string, unknown> = {}
    const evento: Record<string, unknown> = {}
    if (quadroId !== undefined && quadroId !== (ticket.quadro_id || null)) {
      const nomeAntes = ticket.quadro_id ? (await carregarQuadro(ticket.quadro_id))?.quadro.nome ?? null : null
      if (quadroId === null) {
        // Todo ticket fica num bloco (Central de Trabalho): não dá para tirar.
        return 'Todo ticket precisa ficar num quadro — escolha outro quadro em vez de tirar.'
      } else {
        const destino = await carregarQuadro(quadroId)
        if (!destino || destino.quadro.arquivado) return 'Quadro não encontrado.'
        if (!papeis(destino, auth).trabalhar) return 'Você não participa deste quadro.'
        patch.quadro_id = quadroId
        patch.quadro_coluna_id = colunaDoTicket(null, destino.colunas)
        evento.quadro = { de: nomeAntes, para: destino.quadro.nome }
      }
    }
    if (vis === 'publico' || vis === 'privado') {
      if (vis !== ticket.visibilidade) { patch.visibilidade = vis; evento.visibilidade = { de: ticket.visibilidade, para: vis } }
    }
    if (Object.keys(patch).length === 0) return null
    const { error } = await supabaseAdmin.from('tickets').update(patch).eq('id', id)
    if (error) return error.message
    const q = evento.quadro as { de: unknown; para: unknown } | undefined
    if (q) await registrarEvento(id, auth.userId, 'edicao', { campo: 'quadro', de: q.de, para: q.para })
    const v = evento.visibilidade as { de: unknown; para: unknown } | undefined
    if (v) await registrarEvento(id, auth.userId, 'edicao', { campo: 'visibilidade', de: v.de, para: v.para })
    return null
  }
  const quadroDoCorpo = (): string | null | undefined =>
    !('quadro_id' in body) ? undefined : body.quadro_id ? String(body.quadro_id) : null

  // ------------------------------------------------------------- comentar
  if (acao === 'comentar') {
    if (encerrado) return erro('Ticket encerrado — não aceita novos comentários.')
    const texto = String(body.texto || '').trim()
    if (!texto) return erro('Escreva o comentário')
    // Em ticket público, comentar te torna participante (entrar é fácil).
    if (!ehEnvolvido(ticket, participantes, auth)) {
      await garantirParticipante(id, auth.userId, auth.userId)
      await registrarEvento(id, auth.userId, 'participante_adicionado', { user_id: auth.userId, auto: true })
    }
    const err = await registrarEvento(id, auth.userId, 'comentario', { texto })
    if (err) return erro(err, 500)
    const autor = await nomeDe(auth.userId)
    await notificarTicket(ticket, todos, auth.userId,
      `${autor} comentou no ticket #${ticket.numero}`,
      texto.length > 120 ? texto.slice(0, 117) + '...' : texto, 'ticket_resposta')
    return NextResponse.json({ ok: true })
  }

  // -------------------------------------------------------------- anexar
  // Imagem/print na timeline (o upload é do cliente pro bucket `anexos`;
  // aqui só registramos o evento — mesmas regras do comentar).
  if (acao === 'anexar') {
    if (encerrado) return erro('Ticket encerrado — não aceita novos anexos.')
    const url = String(body.url || '').trim()
    const nome = String(body.nome || 'arquivo').trim().slice(0, 120) || 'arquivo'
    if (!/^https?:\/\//.test(url)) return erro('Anexo inválido.')
    if (!ehEnvolvido(ticket, participantes, auth)) {
      await garantirParticipante(id, auth.userId, auth.userId)
      await registrarEvento(id, auth.userId, 'participante_adicionado', { user_id: auth.userId, auto: true })
    }
    const err = await registrarEvento(id, auth.userId, 'anexo', { url, nome })
    if (err) return erro(err, 500)
    const autor = await nomeDe(auth.userId)
    await notificarTicket(ticket, todos, auth.userId,
      `${autor} anexou uma imagem no ticket #${ticket.numero}`, nome, 'ticket_resposta')
    return NextResponse.json({ ok: true })
  }

  // ----------------------------------------------------------- transferir
  if (acao === 'transferir') {
    if (ticket.tipo === 'compras') return erro('Solicitação de Compras segue o trilho de aprovação — use as ações da SC.')
    if (ticket.tipo === 'reuniao') return erro('Reunião tem condutor e etapas próprias — use as ações da reunião.')
    if (ticket.tipo === 'pop_revisao') return erro('Revisão de POP: o aprovador aprova ou reprova no módulo de POPs.')
    if (encerrado) return erro('Ticket encerrado — não pode ser transferido.')
    if (!souResponsavel && !souSolicitante && !auth.isAdmin) {
      return erro('Só o responsável atual ou o solicitante podem transferir.', 403)
    }
    const para = String(body.para || '').trim()
    if (!para) return erro('Escolha o novo responsável')
    if (para === ticket.responsavel_id) return erro('Este usuário já é o responsável.')
    const { data: novo } = await supabaseAdmin
      .from('financeiro_usu').select('id, nome, ativo').eq('id', para).maybeSingle()
    if (!novo || novo.ativo === false) return erro('Novo responsável inválido ou inativo')

    const anterior = ticket.responsavel_id
    // Novo responsável confirma (Central de Trabalho); sem a coluna, segue sem.
    let { error } = await supabaseAdmin.from('tickets').update({ responsavel_id: para, aceite: para === auth.userId ? 'ok' : 'pendente', aceite_motivo: null }).eq('id', id)
    if (error?.code === '42703') ({ error } = await supabaseAdmin.from('tickets').update({ responsavel_id: para }).eq('id', id))
    if (error) return erro(error.message, 500)

    // O ticket sai da fila pessoal do responsável anterior.
    await supabaseAdmin.from('tickets_plano').delete().eq('ticket_id', id).eq('user_id', anterior)

    // ADR-002/003: o anterior permanece participante; o novo entra.
    await garantirParticipante(id, anterior, auth.userId)
    await garantirParticipante(id, para, auth.userId)
    await registrarEvento(id, auth.userId, 'transferencia', { de: anterior, para })
    await notificarTicket({ ...ticket, responsavel_id: para }, [...todos, para], auth.userId,
      `Ticket #${ticket.numero} transferido para ${novo.nome}`,
      ticket.titulo)
    return NextResponse.json({ ok: true })
  }

  // --------------------------------------------------------------- aceite
  // { acao:'aceite', decisao:'confirmar'|'nova_data'|'recusar', data?, motivo? }
  // Quem recebeu o ticket (responsável) confirma, propõe outra data ou recusa.
  // Quem pediu é avisado. sql/central-trabalho.sql (tickets.aceite).
  if (acao === 'aceite') {
    if (!souResponsavel) return erro('Só quem recebeu o ticket confirma.', 403)
    if (encerrado) return erro('Ticket encerrado.')
    const decisao = String(body.decisao || '')
    const agora = new Date().toISOString()
    const autor = await nomeDe(auth.userId)
    if (decisao === 'confirmar' || decisao === 'nova_data') {
      const patch: Record<string, unknown> = { aceite: 'ok', aceite_em: agora, aceite_motivo: null }
      let novaData: string | null = null
      if (decisao === 'nova_data') {
        novaData = /^\d{4}-\d{2}-\d{2}$/.test(String(body.data || '')) ? String(body.data) : null
        if (!novaData) return erro('Escolha a nova data')
        if (novaData < hojeSP()) return erro('A nova data não pode ser no passado.')
        const erroFds = erroFimDeSemana({ prazo: novaData })
        if (erroFds) return erro(erroFds)
        patch.prazo = novaData
      }
      // Quem recebeu já escolhe o bloco e se fica privado (antes de gravar o
      // aceite: bloco inválido não pode deixar o ticket confirmado pela metade).
      // Todo ticket precisa estar num bloco: sem bloco não confirma.
      // Sem quadro escolhido: vai sozinho para o quadro de quem recebeu (24/11/2026, sem
      // a etapa "escolha o quadro"). Quem não é o responsável continua tendo que escolher.
      let qAceite = quadroDoCorpo()
      if (!ticket.quadro_id && !qAceite) {
        if (!souResponsavel) return erro('Escolha em qual quadro este ticket vai ficar.')
        qAceite = await quadroPadraoDe(auth)
      }
      const errOrg = await organizar(qAceite, body.visibilidade)
      if (errOrg) return erro(errOrg)
      const { error } = await supabaseAdmin.from('tickets').update(patch).eq('id', id)
      if (error) return erro(error.code === '42703' ? 'A confirmação ainda não foi ativada no banco (rode sql/central-trabalho.sql).' : error.message, error.code === '42703' ? 503 : 500)
      if (novaData) await moverEtapaDoTicket(id, novaData)
      await registrarEvento(id, auth.userId, 'edicao', { campo: 'aceite', para: 'ok', ...(novaData ? { data: novaData } : {}) })
      await notificarTicket(ticket, [ticket.solicitante_id], auth.userId,
        `${autor} confirmou o ticket #${ticket.numero}`, novaData ? `Com nova data: ${novaData.split('-').reverse().join('/')}` : ticket.titulo)
      return NextResponse.json({ ok: true })
    }
    if (decisao === 'recusar') {
      const motivo = String(body.motivo || '').trim()
      if (!motivo) return erro('Diga por que não consegue — vai para quem pediu.')
      const { error } = await supabaseAdmin.from('tickets').update({ aceite: 'recusado', aceite_em: agora, aceite_motivo: motivo.slice(0, 500) }).eq('id', id)
      if (error) return erro(error.code === '42703' ? 'A confirmação ainda não foi ativada no banco (rode sql/central-trabalho.sql).' : error.message, error.code === '42703' ? 503 : 500)
      await registrarEvento(id, auth.userId, 'edicao', { campo: 'aceite', para: 'recusado', motivo })
      await notificarTicket(ticket, [ticket.solicitante_id], auth.userId,
        `${autor} recusou o ticket #${ticket.numero}`, motivo)
      return NextResponse.json({ ok: true })
    }
    return erro('Decisão inválida')
  }

  // ----------------------------------------------------------- contestar
  // José, 26/11/2026: o pedido cai direto na fila; quem recebeu CONTESTA com um motivo pronto e
  // quem pediu recebe no WhatsApp (NovaZap/Chatwoot). A tarefa FICA na fila, marcada "contestada"
  // (payload.contestacao), até alguém tirar a marca.
  //   { acao:'contestar', motivo, detalhe? }                 → marca + avisa
  //   { acao:'contestar_whats', celular }                    → cadastra o celular de quem pediu (se não tinha) e manda de novo
  //   { acao:'contestacao_limpar' }                          → tira a marca (quem faz ou quem pediu)
  if (acao === 'contestar' || acao === 'contestar_whats') {
    if (!souResponsavel) return erro('Só quem recebeu a tarefa pode contestar.', 403)
    if (encerrado) return erro('Ticket encerrado.')
    const atual = ((ticket.payload || {}) as Record<string, unknown>).contestacao as { motivo: string; detalhe?: string } | undefined
    let motivo = String(body.motivo || '').trim().slice(0, 120)
    let detalhe = String(body.detalhe || '').trim().slice(0, 500)
    if (acao === 'contestar') {
      if (!motivo) return erro('Escolha o motivo.')
      const contestacao = { motivo, ...(detalhe ? { detalhe } : {}), em: new Date().toISOString(), por: auth.userId }
      const { error } = await supabaseAdmin.from('tickets').update({ payload: { ...((ticket.payload || {}) as Record<string, unknown>), contestacao } }).eq('id', id)
      if (error) return erro(error.message, 500)
      await registrarEvento(id, auth.userId, 'comentario', { texto: `Contestou a tarefa: ${motivo}${detalhe ? ` — ${detalhe}` : ''}` })
      await notificarTicket(ticket, [ticket.solicitante_id], auth.userId,
        `${await nomeDe(auth.userId)} contestou o ticket #${ticket.numero}`, `${motivo}${detalhe ? ` — ${detalhe}` : ''}`)
    } else {
      if (!atual) return erro('Esta tarefa não está contestada.')
      motivo = atual.motivo; detalhe = atual.detalhe || ''
      const { normalizarCelular } = await import('@/lib/reunioes/convite')
      const cel = normalizarCelular(body.celular)
      if (!cel) return erro('Celular inválido. Use DDD + número, ex.: 14 99999-9999.')
      // Só grava se a pessoa ainda não tem celular (não sobrescreve o cadastro de ninguém).
      const { data: s } = await supabaseAdmin.from('financeiro_usu').select('celular').eq('id', ticket.solicitante_id).maybeSingle()
      if (!s?.celular) {
        const { error } = await supabaseAdmin.from('financeiro_usu').update({ celular: cel }).eq('id', ticket.solicitante_id)
        if (error) return erro('Não deu para guardar o celular: ' + error.message, 500)
      }
    }
    // WhatsApp para quem pediu.
    const { data: sol } = await supabaseAdmin.from('financeiro_usu').select('nome, celular').eq('id', ticket.solicitante_id).maybeSingle()
    const quem = await nomeDe(auth.userId)
    const texto = `*Contestação de tarefa*\n\n${quem} contestou o pedido *#${ticket.numero} ${ticket.titulo}*.\n\nMotivo: *${motivo}*${detalhe ? `\n${detalhe}` : ''}\n\nResponda pelo Portal, na conversa do pedido.`
    const { avisarPeloChatwoot, motivoTxt } = await import('@/lib/chatwoot/avisar-pessoa')
    const r = await avisarPeloChatwoot(sol?.celular, sol?.nome || '', texto)
    return NextResponse.json({
      ok: true,
      whats: r.ok ? 'enviado' : r.motivo === 'sem_celular' ? 'sem_celular' : 'falhou',
      ...(r.ok ? {} : { aviso: motivoTxt(r) }),
      pediu: sol?.nome || null,
    })
  }
  // ------------------------------------------------- sem espaço: decidir
  // Pedido que chegou com prazo em que quem faz já está ocupado todos os dias (payload.sem_espaco).
  // Quem faz decide: { acao:'sem_espaco_decidir', frente: true } → topo da fila; false → fica onde está.
  if (acao === 'sem_espaco_decidir') {
    if (!souResponsavel) return erro('Só quem faz decide.', 403)
    const p = { ...((ticket.payload || {}) as Record<string, unknown>) }
    delete p.sem_espaco
    const { error } = await supabaseAdmin.from('tickets').update({ payload: p }).eq('id', id)
    if (error) return erro(error.message, 500)
    const frente = body.frente === true
    if (frente) await colocarNoTopoDaFila(auth.userId, id)
    const autor = await nomeDe(auth.userId)
    await registrarEvento(id, auth.userId, 'comentario', { texto: frente ? 'Pôs este pedido na frente da fila.' : 'Manteve este pedido na ordem da fila (não cabe antes do prazo).' })
    await notificarTicket(ticket, [ticket.solicitante_id], auth.userId,
      `${autor} ${frente ? 'pôs na frente' : 'manteve na ordem'} o ticket #${ticket.numero}`,
      frente ? 'Vai ser o próximo da fila.' : 'Não dá para antecipar: a entrega deve passar do prazo.')
    return NextResponse.json({ ok: true })
  }
  if (acao === 'contestacao_limpar') {
    if (!souResponsavel && !souSolicitante) return erro('Só quem faz ou quem pediu.', 403)
    const p = { ...((ticket.payload || {}) as Record<string, unknown>) }
    if (!p.contestacao) return NextResponse.json({ ok: true })
    delete p.contestacao
    const { error } = await supabaseAdmin.from('tickets').update({ payload: p }).eq('id', id)
    if (error) return erro(error.message, 500)
    await registrarEvento(id, auth.userId, 'comentario', { texto: 'Contestação resolvida.' })
    return NextResponse.json({ ok: true })
  }

  // --------------------------------------------------------------- status
  if (acao === 'status') {
    if (ticket.tipo === 'compras') return erro('Solicitação de Compras segue o trilho de aprovação — use as ações da SC.')
    if (ticket.tipo === 'reuniao') return erro('Reunião tem etapas próprias (pauta → condução → ata) — use as ações da reunião.')
    if (ticket.tipo === 'pop_revisao') return erro('Revisão de POP: o aprovador aprova ou reprova no módulo de POPs.')
    const para = String(body.para || '') as TicketStatus
    if (!STATUS_INFO[para]) return erro('Status inválido')
    const invalida = validarTransicao(ticket, para, auth)
    if (invalida) return erro(invalida, 403)
    // Limite de "fazendo" (melhorias 2.3): o 3º pede para pausar um. Devolve os atuais para a
    // tela perguntar "Pausar qual?".
    if (para === 'em_andamento' && ticket.tipo !== 'pop') {
      const { data: fazendo } = await supabaseAdmin.from('tickets').select('id, numero, titulo')
        .eq('responsavel_id', ticket.responsavel_id).eq('status', 'em_andamento').neq('id', id).not('tipo', 'in', '(compras,reuniao,pop)')
      const { data: dono } = await supabaseAdmin.from('financeiro_usu').select('funcao').eq('id', ticket.responsavel_id).maybeSingle()
      const limite = LIMITE_FAZENDO_POR_SETOR[setorDe((dono?.funcao as string) || '', false) || ''] ?? LIMITE_FAZENDO
      if ((fazendo || []).length >= limite) {
        return NextResponse.json({
          error: `Já tem ${(fazendo || []).length} pedidos em andamento (o limite é ${limite}). Pause um para começar este.`,
          limite, emAndamento: fazendo,
        }, { status: 409 })
      }
    }
    // Execução de POP: obrigatórios completos antes de resolver (o trigger do banco também barra).
    if (ticket.tipo === 'pop' && para === 'resolvido') {
      const { data: falta, error: errFalta } = await supabaseAdmin.rpc('pops_execucao_pendentes', { p_ticket: id })
      if (errFalta) return erro(errFalta.message, 500)
      if (Number(falta) > 0) return erro(`Faltam ${falta} passo(s) obrigatório(s) do POP.`)
    }
    // Quem FAZ precisa do ticket num bloco para trabalhar nele. Quem pediu
    // confirma/contesta/cancela sempre (ticket antigo sem bloco não trava).
    const andamento = !['cancelado', 'fechado'].includes(para) && !(souSolicitante && ticket.status === 'resolvido')
    // Execução de POP não pede bloco (nasce confirmada; o lugar dela é o módulo de POPs).
    if (!ticket.quadro_id && andamento && ticket.tipo !== 'pop') {
      // Quem faz começa a trabalhar sem escolher quadro: entra no quadro dele sozinho (24/11/2026).
      if (!souResponsavel) return erro('Ponha este ticket num quadro antes de trabalhar nele.')
      const qid = await quadroPadraoDe(auth)
      const errQ = await organizar(qid, undefined)
      if (errQ) return erro(errQ)
      ticket.quadro_id = qid
    }
    const motivo = String(body.motivo || '').trim()

    // Coluna do bloco acompanha a fase (resolvido → "Feito", voltou → volta).
    const patchStatus: Record<string, unknown> = { ...camposDoStatus(para) }
    if (ticket.quadro_id) {
      const q = await carregarQuadro(ticket.quadro_id)
      const col = q ? colunaDoStatus(para, q.colunas) : null
      if (col) patchStatus.quadro_coluna_id = col
    }
    // Condicional no status lido: duas pessoas mudando ao mesmo tempo não
    // gravam por cima uma da outra.
    const { data: gravou, error } = await supabaseAdmin.from('tickets').update(patchStatus)
      .eq('id', id).eq('status', ticket.status).select('id')
    if (error) return erro(error.message, 500)
    if (!gravou?.length) return erro('Alguém mudou este ticket agora — recarregue e tente de novo.', 409)
    // Quem faz mexeu na fase = já aceitou (some o "Confirmar · Outra data").
    if (souResponsavel && para !== 'cancelado' && (ticket as Ticket & { aceite?: string }).aceite !== 'ok') {
      await supabaseAdmin.from('tickets').update({ aceite: 'ok', aceite_em: new Date().toISOString() }).eq('id', id)
    }
    // Encerrou: sai da fila pessoal de todo mundo.
    if (STATUS_FINAIS.includes(para)) {
      await supabaseAdmin.from('tickets_plano').delete().eq('ticket_id', id)
    }
    await registrarEvento(id, auth.userId, 'status', { de: ticket.status, para, ...(motivo ? { motivo } : {}) })
    // Observação ao concluir (José, 30/11/2026): entra também na CONVERSA, para quem pediu ler junto das mensagens.
    if (motivo && para === 'resolvido') await registrarEvento(id, auth.userId, 'comentario', { texto: `Concluído: ${motivo.slice(0, 1000)}` })

    const autor = await nomeDe(auth.userId)
    const rotulo = STATUS_INFO[para].label
    if (para === 'resolvido') {
      // Concluída (José, 30/11/2026): abre um modal na cara de quem pediu e dos envolvidos, com a observação.
      await notificarTicket(ticket, todos, auth.userId,
        `#${ticket.numero} ${ticket.titulo}`.slice(0, 200),
        `Concluída por ${autor}.${motivo ? `\n\n${motivo.slice(0, 1000)}` : ''}`,
        'ticket_entregue')
    } else {
      await notificarTicket(ticket, todos, auth.userId,
        `Ticket #${ticket.numero}: ${rotulo}`,
        `${autor} mudou o status para "${rotulo}"${motivo ? ` — ${motivo}` : ''}`,
        para === 'fechado' ? 'ticket_concluido' : undefined)
    }
    // Etapa do cronograma ligada acompanha (andamento / concluída / volta).
    await sincronizarEtapaDoTicket({ id, status: para })
    // Execução de POP que é etapa de roteiro numa OS: terminou → libera a próxima.
    if (ticket.tipo === 'pop' && (para === 'resolvido' || para === 'fechado')) await aoConcluirExecucao(id, auth.userId)
    return NextResponse.json({ ok: true })
  }

  // --------------------------------------------------- pedir atualização = CUTUCAR (melhorias 3.2)
  // Limite: 1 por pessoa a cada 24 h em cada pedido (vale para o botão da janela e para o
  // "Cutucar" da Minha fila). Evento continua 'pedido_atualizacao' (o CHECK do banco não tem
  // 'cutucada'); payload.cutucada marca quando veio da Minha fila.
  if (acao === 'pedir_atualizacao') {
    if (encerrado) return erro('Ticket encerrado.')
    if (souResponsavel) return erro('Você já é o responsável — a bola está com você.')
    if (!ehEnvolvido(ticket, participantes, auth) && !auth.isAdmin) {
      return erro('Só envolvidos podem pedir atualização.', 403)
    }
    const { data: ultima } = await supabaseAdmin.from('tickets_eventos').select('created_at')
      .eq('ticket_id', id).eq('autor_id', auth.userId).eq('tipo', 'pedido_atualizacao')
      .gte('created_at', new Date(Date.now() - 86400000).toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (ultima?.created_at) {
      const proxima = new Date(Date.parse(ultima.created_at as string) + 86400000)
      const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(proxima)
      const amanha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(proxima) !== new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
      return NextResponse.json({ error: `Você já cutucou hoje — próxima ${amanha ? 'amanhã ' : ''}às ${hora}.`, proxima: proxima.toISOString() }, { status: 429 })
    }
    const texto = String(body.texto || '').trim()
    const err = await registrarEvento(id, auth.userId, 'pedido_atualizacao', { ...(texto ? { texto } : {}), ...(body.cutucada === true ? { cutucada: true } : {}) })
    if (err) return erro(err, 500)
    const autor = await nomeDe(auth.userId)
    await notificarTicket(ticket, [ticket.responsavel_id], auth.userId,
      body.cutucada === true ? `${autor} cutucou: como está o pedido #${ticket.numero}?` : `${autor} pediu atualização no ticket #${ticket.numero}`,
      texto || ticket.titulo)
    return NextResponse.json({ ok: true })
  }

  // ------------------------------------------------------ prioridade (melhorias 2.2)
  // { acao:'prioridade', decisao:'pedir', motivo? }  — quem pediu, quando o prazo ficou impossível
  // { acao:'prioridade', decisao:'aceitar'|'recusar' } — quem faz; aceitar = topo da fila dele.
  // Pedir NÃO reordena sozinho. Fica em payload.prioridade e cai na timeline (edicao/prioridade).
  if (acao === 'prioridade') {
    if (encerrado) return erro('Pedido encerrado.')
    const decisao = String(body.decisao || '')
    const pAtual = (ticket.payload || {}) as Record<string, unknown>
    const prio = (pAtual.prioridade || {}) as { estado?: string; por?: string }
    const autor = await nomeDe(auth.userId)
    if (decisao === 'pedir') {
      if (!souSolicitante && !auth.isAdmin) return erro('Só quem pediu pode pedir prioridade.', 403)
      if (souResponsavel) return erro('O pedido é seu: mude a ordem na sua fila.')
      if (prio.estado === 'pedida') return erro('Já existe um pedido de prioridade esperando resposta.')
      const motivo = String(body.motivo || '').trim().slice(0, 300)
      const { error } = await supabaseAdmin.from('tickets').update({ payload: { ...pAtual, prioridade: { estado: 'pedida', por: auth.userId, em: new Date().toISOString(), ...(motivo ? { motivo } : {}) } } }).eq('id', id)
      if (error) return erro(error.message, 500)
      await registrarEvento(id, auth.userId, 'edicao', { campo: 'prioridade', para: 'pedida', ...(motivo ? { motivo } : {}) })
      await notificarTicket(ticket, [ticket.responsavel_id], auth.userId, `${autor} pede prioridade no pedido #${ticket.numero}`, motivo || ticket.titulo)
      return NextResponse.json({ ok: true })
    }
    if (decisao === 'aceitar' || decisao === 'recusar') {
      if (!souResponsavel && !auth.isAdmin) return erro('Só quem faz decide a prioridade.', 403)
      if (prio.estado !== 'pedida') return erro('Não há pedido de prioridade esperando resposta.')
      const estado = decisao === 'aceitar' ? 'aceita' : 'recusada'
      const { error } = await supabaseAdmin.from('tickets').update({ payload: { ...pAtual, prioridade: { ...prio, estado, decidido_em: new Date().toISOString() } } }).eq('id', id)
      if (error) return erro(error.message, 500)
      if (decisao === 'aceitar') await colocarNoTopoDaFila(ticket.responsavel_id, id)
      await registrarEvento(id, auth.userId, 'edicao', { campo: 'prioridade', para: estado })
      if (prio.por) await notificarTicket(ticket, [prio.por], auth.userId,
        decisao === 'aceitar' ? `${autor} aceitou a prioridade do #${ticket.numero}` : `${autor} recusou a prioridade do #${ticket.numero}`,
        decisao === 'aceitar' ? 'Foi para o topo da fila.' : ticket.titulo)
      return NextResponse.json({ ok: true })
    }
    return erro('Decisão inválida')
  }

  // ------------------------------------------------------ participantes
  if (acao === 'participante_add') {
    if (encerrado) return erro('Ticket encerrado.')
    if (!ehEnvolvido(ticket, participantes, auth) && !auth.isAdmin) return erro('Sem permissão', 403)
    const userId = String(body.user_id || '').trim()
    if (!userId) return erro('Escolha o usuário')
    if (envolvidos(ticket, participantes).includes(userId)) return erro('Este usuário já participa do ticket.')
    const { data: u } = await supabaseAdmin
      .from('financeiro_usu').select('id, nome, ativo').eq('id', userId).maybeSingle()
    if (!u || u.ativo === false) return erro('Usuário inválido ou inativo')

    await garantirParticipante(id, userId, auth.userId)
    await registrarEvento(id, auth.userId, 'participante_adicionado', { user_id: userId })
    await notificarTicket(ticket, [userId], auth.userId,
      `Você foi adicionado ao ticket #${ticket.numero}`, ticket.titulo)
    return NextResponse.json({ ok: true })
  }

  if (acao === 'participante_remover') {
    const userId = String(body.user_id || '').trim()
    if (!userId) return erro('Usuário não informado')
    // Saída explícita: o próprio, o solicitante ou um admin (ADR-002).
    if (userId !== auth.userId && !souSolicitante && !auth.isAdmin) return erro('Sem permissão', 403)
    if (userId === ticket.solicitante_id) return erro('O solicitante não sai do próprio ticket.')
    if (userId === ticket.responsavel_id) return erro('O responsável atual não pode ser removido — transfira primeiro.')
    if (!ehParticipanteAtivo(participantes, userId)) return erro('Este usuário não é participante ativo.')

    await supabaseAdmin
      .from('tickets_participantes')
      .update({ removido_em: new Date().toISOString() })
      .eq('ticket_id', id).eq('user_id', userId)
    await registrarEvento(id, auth.userId, 'participante_removido', { user_id: userId })
    return NextResponse.json({ ok: true })
  }

  // ------------------------------------------------------------- organizar
  // { acao:'organizar', quadro_id?: uuid|null, visibilidade?: 'privado'|'publico' }
  // Quem recebeu põe o ticket num bloco seu e decide se fica privado.
  if (acao === 'organizar') {
    if (!souResponsavel && !souSolicitante && !auth.isAdmin) return erro('Só quem recebeu ou quem pediu organiza o ticket.', 403)
    const errOrg = await organizar(quadroDoCorpo(), body.visibilidade)
    if (errOrg) return erro(errOrg)
    return NextResponse.json({ ok: true })
  }

  // --------------------------------------------------------- visibilidade
  if (acao === 'visibilidade') {
    if (!souSolicitante && !souResponsavel && !auth.isAdmin) return erro('Só quem pediu ou quem recebeu altera a visibilidade.', 403)
    const para = body.para === 'publico' ? 'publico' : 'privado'
    if (para === ticket.visibilidade) return erro('O ticket já está assim.')
    const { error } = await supabaseAdmin.from('tickets').update({ visibilidade: para }).eq('id', id)
    if (error) return erro(error.message, 500)
    await registrarEvento(id, auth.userId, 'edicao', { campo: 'visibilidade', de: ticket.visibilidade, para })
    return NextResponse.json({ ok: true })
  }

  // --------------------------------------------------------------- editar
  // Título, categoria, prazo e terceiro podem ser ajustados pelo responsável
  // ou solicitante. A DESCRIÇÃO de origem é imutável (pergunta 7 do conceito).
  if (acao === 'editar') {
    if (encerrado) return erro('Ticket encerrado.')
    if (!souResponsavel && !souSolicitante && !auth.isAdmin) return erro('Sem permissão', 403)
    const patch: Record<string, unknown> = {}
    const mudancas: Record<string, { de: unknown; para: unknown }> = {}
    for (const campo of ['titulo', 'categoria', 'terceiro_envolvido'] as const) {
      if (typeof body[campo] === 'string' && String(body[campo]).trim() !== ticket[campo]) {
        let valor = String(body[campo]).trim()
        if (campo === 'titulo' && !valor) return erro('O título não pode ficar vazio')
        // Título em MAIÚSCULAS (30/11/2026) só quando o texto muda de verdade: editar o prazo de um
        // pedido antigo não pode reescrever o título dele.
        if (campo === 'titulo') {
          if (valor.toLocaleLowerCase('pt-BR') === String(ticket.titulo || '').toLocaleLowerCase('pt-BR')) continue
          valor = valor.toLocaleUpperCase('pt-BR')
        }
        patch[campo] = valor
        mudancas[campo] = { de: ticket[campo], para: valor }
      }
    }
    const dataOk = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))
    if ('prazo' in body) {
      const novoPrazo = body.prazo ? String(body.prazo) : null
      if (novoPrazo && !dataOk(novoPrazo)) return erro('Prazo inválido')
      if (novoPrazo !== ticket.prazo) {
        patch.prazo = novoPrazo
        mudancas.prazo = { de: ticket.prazo, para: novoPrazo }
        // Ação nascida em reunião: qualquer troca de prazo conta como
        // reprogramação (R4 — a 3ª vira item de pauta). sql/reunioes.sql
        if (contaReprogramacao(ticket, false)) patch.prazo_reprogramacoes = (ticket.prazo_reprogramacoes || 0) + 1
      }
    }
    // Planejamento (moram no payload): 1º dia do trabalho (Cronograma: do
    // início ao prazo), dias de trabalho e horas por dia (Fila).
    const payloadAtual = (ticket.payload || {}) as Record<string, unknown>
    const novoPayload: Record<string, unknown> = { ...payloadAtual }
    if ('inicio' in body) {
      const novo = /^\d{4}-\d{2}-\d{2}$/.test(String(body.inicio || '')) ? String(body.inicio) : null
      if (novo !== (payloadAtual.inicio ?? null)) { novoPayload.inicio = novo; mudancas.inicio = { de: payloadAtual.inicio ?? null, para: novo } }
    }
    if ('dias' in body) {
      const n = Math.round(Number(body.dias))
      if (!(n >= 1 && n <= 120)) return erro('Dias de trabalho: de 1 a 120')
      if (n !== payloadAtual.dias) { novoPayload.dias = n; mudancas.dias = { de: payloadAtual.dias ?? null, para: n } }
    }
    if ('horas_dia' in body) {
      // de 15 em 15 min (melhorias 2.1: chip "15 min")
      const h = Math.round(Number(body.horas_dia) * 4) / 4
      if (!(h >= 0.25 && h <= 12)) return erro('Horas por dia: de 15 min a 12 h')
      if (h !== payloadAtual.horas_dia) { novoPayload.horas_dia = h; mudancas.horas_dia = { de: payloadAtual.horas_dia ?? null, para: h } }
    }
    if (['inicio', 'dias', 'horas_dia'].some((k) => k in mudancas)) patch.payload = novoPayload
    if (Object.keys(patch).length === 0) return erro('Nada para alterar')
    const prazoFinal = 'prazo' in patch ? (patch.prazo as string | null) : ticket.prazo
    const inicioFinal = (novoPayload.inicio ?? null) as string | null
    // Só as datas que MUDARAM (ticket antigo num sábado não trava os outros campos).
    const erroFds = erroFimDeSemana({ prazo: mudancas.prazo?.para, inicio: mudancas.inicio?.para })
    if (erroFds) return erro(erroFds)
    if (prazoFinal && inicioFinal && inicioFinal > prazoFinal) return erro('O início não pode ser depois do prazo.')
    const { error } = await supabaseAdmin.from('tickets').update(patch).eq('id', id)
    if (error) return erro(error.message, 500)
    await registrarEvento(id, auth.userId, 'edicao', { mudancas })
    // Etapa do cronograma ligada segue o prazo novo.
    if (mudancas.prazo && prazoFinal) await moverEtapaDoTicket(id, prazoFinal)
    // Todos os envolvidos ficam sabendo o que mudou.
    const autor = await nomeDe(auth.userId)
    await notificarTicket(ticket, todos, auth.userId,
      `${autor} alterou o ticket #${ticket.numero}`, resumoMudancas(mudancas) || ticket.titulo)
    return NextResponse.json({ ok: true })
  }

  // ------------------------------------------------------------- vincular
  // { acao:'vincular', vinculo_tipo?:'requisicao', vinculo_ref:'6423' }
  // Liga uma requisição ao ticket (o mapa de cotações vem junto — é 1:1).
  // Qualquer envolvido (ou admin) pode; ticket encerrado não aceita.
  if (acao === 'vincular') {
    if (encerrado) return erro('Ticket encerrado — não aceita novos vínculos.')
    if (!ehEnvolvido(ticket, participantes, auth) && !auth.isAdmin) return erro('Sem permissão', 403)
    const tipo = String(body.vinculo_tipo || 'requisicao')
    if (tipo !== 'requisicao') return erro('Tipo de vínculo inválido')
    const ref = String(body.vinculo_ref || '').trim().replace(/^#/, '')
    if (!/^\d+$/.test(ref)) return erro('Informe o número da requisição')
    const r = await buscarRequisicaoResumo(Number(ref))
    if (!r) return erro('Requisição não encontrada', 404)
    if (r.status === 'lixeira') return erro('Esta requisição está na lixeira.')
    const label = labelRequisicao(r)
    // INSERT antes do evento: se o UNIQUE barrar, não fica evento órfão.
    const { error } = await supabaseAdmin.from('tickets_vinculos').insert({
      ticket_id: id, vinculo_tipo: tipo, vinculo_ref: ref, vinculo_label: label, criado_por: auth.userId,
    })
    if (error) {
      if (error.code === '23505') return erro('Esta requisição já está vinculada a este ticket.')
      return erro(error.message, 500)
    }
    const err = await registrarEvento(id, auth.userId, 'vinculo_adicionado', { vinculo_tipo: tipo, vinculo_ref: ref, label })
    if (err) return erro(err, 500)
    const autor = await nomeDe(auth.userId)
    await notificarTicket(ticket, todos, auth.userId,
      `${autor} vinculou a requisição #${ref} ao ticket #${ticket.numero}`, label)
    return NextResponse.json({ ok: true })
  }

  // ---------------------------------------------------------- desvincular
  // { acao:'desvincular', vinculo_id:'uuid' } — DELETE físico + evento com o
  // snapshot (o rastro fica na timeline). Sem notificação, como participante_remover.
  if (acao === 'desvincular') {
    if (encerrado) return erro('Ticket encerrado.')
    if (!ehEnvolvido(ticket, participantes, auth) && !auth.isAdmin) return erro('Sem permissão', 403)
    const vinculoId = String(body.vinculo_id || '').trim()
    if (!vinculoId) return erro('Vínculo não informado')
    const { data: v } = await supabaseAdmin
      .from('tickets_vinculos').select('*').eq('id', vinculoId).eq('ticket_id', id).maybeSingle()
    if (!v) return erro('Vínculo não encontrado', 404)
    const { error } = await supabaseAdmin.from('tickets_vinculos').delete().eq('id', v.id)
    if (error) return erro(error.message, 500)
    await registrarEvento(id, auth.userId, 'vinculo_removido', {
      vinculo_tipo: v.vinculo_tipo, vinculo_ref: v.vinculo_ref, label: v.vinculo_label,
    })
    return NextResponse.json({ ok: true })
  }

  // ---------------------------------------------------------------- quadro
  // { acao:'quadro', quadro_id: uuid | null } — coloca o ticket num quadro (na
  // 1ª coluna) ou tira dele. Solicitante, responsável ou admin; para entrar,
  // precisa poder trabalhar no quadro de destino (sql/tickets-quadros.sql).
  if (acao === 'quadro') {
    if (!souSolicitante && !souResponsavel && !auth.isAdmin) return erro('Só o solicitante ou o responsável muda o quadro.', 403)
    const destinoId = body.quadro_id ? String(body.quadro_id) : null
    if (destinoId === (ticket.quadro_id || null)) return erro('O ticket já está neste quadro.')
    const nomeAntes = ticket.quadro_id ? (await carregarQuadro(ticket.quadro_id))?.quadro.nome ?? null : null
    // Todo ticket fica num bloco: dá para trocar, não para tirar.
    if (!destinoId) return erro('Todo ticket precisa ficar num quadro — escolha outro quadro.')
    const destino = await carregarQuadro(destinoId)
    if (!destino || destino.quadro.arquivado) return erro('Quadro não encontrado', 404)
    if (!papeis(destino, auth).trabalhar) return erro('Você não é integrante deste quadro.', 403)
    const coluna = colunaDoTicket(null, destino.colunas)
    const { error } = await supabaseAdmin.from('tickets').update({ quadro_id: destinoId, quadro_coluna_id: coluna }).eq('id', id)
    if (error) return erro(error.message, 500)
    await registrarEvento(id, auth.userId, 'edicao', { campo: 'quadro', de: nomeAntes, para: destino.quadro.nome })
    return NextResponse.json({ ok: true })
  }

  // ---------------------------------------------------------------- coluna
  // { acao:'coluna', coluna_id } — move o cartão dentro do quadro. Integrante
  // do quadro ou envolvido no ticket. Não mexe no status (ciclo de vida).
  if (acao === 'coluna') {
    if (!ticket.quadro_id) return erro('Este ticket não está em um quadro.')
    const c = await carregarQuadro(ticket.quadro_id)
    if (!c) return erro('Quadro não encontrado', 404)
    if (!papeis(c, auth).trabalhar && !ehEnvolvido(ticket, participantes, auth)) return erro('Você não pode mover cartões neste quadro.', 403)
    const colunaId = String(body.coluna_id || '')
    const destino = c.colunas.find((x) => x.id === colunaId)
    if (!destino) return erro('Coluna inválida')
    const atual = colunaDoTicket(ticket.quadro_coluna_id, c.colunas)
    // Ordem dos cartões na coluna de destino (arrastar para cima/baixo).
    const ordem = Array.isArray(body.ordem) ? (body.ordem as unknown[]).map(String).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 500) : []
    // Reordenar o quadro inteiro é só de quem trabalha nele.
    if (ordem.length && papeis(c, auth).trabalhar) {
      const res = await Promise.all(ordem.map((tid, i) =>
        supabaseAdmin.from('tickets').update({ quadro_posicao: i }).eq('id', tid).eq('quadro_id', ticket.quadro_id!)))
      const falha = res.find((r) => r.error && r.error.code !== '42703') // 42703 = migration pendente: sem ordem
      if (falha?.error) return erro(falha.error.message, 500)
    }
    if (atual === colunaId) return NextResponse.json({ ok: true })
    const { error } = await supabaseAdmin.from('tickets').update({ quadro_coluna_id: colunaId }).eq('id', id)
    if (error) return erro(error.message, 500)
    const de = c.colunas.find((x) => x.id === atual)?.nome ?? null
    await registrarEvento(id, auth.userId, 'edicao', { campo: 'coluna', de, para: destino.nome })
    return NextResponse.json({ ok: true })
  }

  return erro('Ação desconhecida')
}
