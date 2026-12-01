// ============================================================================
// POPs — "Fora do POP" (José, 01/12/2026: "temos como vigiar as coisas que saem fora do POP?").
// SERVER-ONLY. Só LÊ. Junta, num lugar só, tudo o que desviou do procedimento, em 3 níveis:
//
//   Nível 1 — dentro da execução: número fora da faixa, passo obrigatório sem resposta,
//             checklist terminado depois do prazo.
//   Nível 2 — devia ter sido feito e não foi: checklist vencido em aberto, cancelado,
//             etapa de roteiro pulada, checklist da OS que não pôde ser criado.
//   Nível 3 — trabalho feito na tela sem passar pelo POP. Hoje a vigia automática é a da OS
//             (regra "OS do tipo X na fase Y → checklist", pops_gatilhos_os): OS que seguiu
//             em frente com o checklist aberto, OS que pulou a fase do checklist e OS concluída
//             com roteiro pela metade. Outras telas precisam de uma regra própria cada uma.
//
// Sem migration nova: usa tickets (tipo 'pop'), pops_execucoes/respostas, pops_gatilhos_os(_disparos),
// pops_os_roteiros/etapas e Ordem_Servico. Tabela que ainda não existe só deixa aquele item de fora.
// ============================================================================
import { supabaseAdmin as sb } from '@/lib/server/supabase-admin'
import { PHASES } from '@/lib/pos/constants'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export type Nivel = 1 | 2 | 3
export interface Desvio {
  id: string
  nivel: Nivel
  tipo: string
  rotulo: string        // o que aconteceu, curto ("Número fora da faixa")
  detalhe: string       // a frase com os dados
  quando: string | null // ISO (data ou data/hora)
  pop: { id: string; codigo: string; titulo: string } | null
  pessoa_id: string | null
  link: string | null
}
export interface ResultadoFora {
  periodo: { de: string; ate: string; dias: number; mes: string | null }
  itens: Desvio[]
  vigia_os: { regras: number; processos_com_tela: number }
  avisos: string[]
}

const FECHADOS = ['resolvido', 'fechado', 'cancelado']
const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const numeroOS = (id: string) => Number(String(id).replace(/\D/g, '')) || 0
const diaSP = (ts: string | null) => (ts ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(ts)) : null)
const br = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—')
const faltou = (e: { code?: string } | null) => !!e && (e.code === 'PGRST205' || e.code === '42P01' || e.code === '42703')

// Posição da fase no caminho da OS; Concluída/Cancelada contam como "depois de tudo".
function posicaoFase(status: unknown): number {
  const s = norm(status)
  if (s === 'concluida') return 999
  return PHASES.findIndex((f) => norm(f) === s)
}

export async function foraDoPop(opts: { de: string; ate: string; dias: number; area?: string | null; mes?: string | null }): Promise<ResultadoFora> {
  const { de, ate } = opts
  // Período fechado (ex.: o mês de novembro): tudo que é datado precisa cair entre de e ate.
  const ateTs = `${ate}T23:59:59.999-03:00`
  const noPeriodo = (dia: string | null) => !!dia && dia >= de && dia <= ate
  const itens: Desvio[] = []
  const avisos: string[] = []

  // POPs (para nome/código e para o filtro de área)
  let qp = sb.from('pops').select('id, codigo, titulo, area_id').limit(3000)
  if (opts.area) qp = qp.eq('area_id', opts.area)
  const { data: popsRows, error: ep } = await qp
  if (ep) throw ep
  const popPor = new Map((popsRows || []).map((p: Row) => [p.id as string, { id: p.id as string, codigo: p.codigo as string, titulo: p.titulo as string }]))
  const popDe = (id: string | null | undefined) => (id ? popPor.get(id) || null : null)
  const naArea = (popId: string | null | undefined) => !opts.area || (!!popId && popPor.has(popId))

  // Execuções do período + as em aberto (para ligar ticket → POP)
  const [abertas, doPeriodo] = await Promise.all([
    sb.from('tickets').select('id, numero, status, prazo, responsavel_id, created_at, resolvido_em, fechado_em, updated_at')
      .eq('tipo', 'pop').not('status', 'in', `(${FECHADOS.join(',')})`).limit(1000),
    sb.from('tickets').select('id, numero, status, prazo, responsavel_id, created_at, resolvido_em, fechado_em, updated_at')
      .eq('tipo', 'pop').in('status', FECHADOS).gte('updated_at', `${de}T00:00:00-03:00`).limit(1000),
  ])
  if (abertas.error) throw abertas.error
  if (doPeriodo.error) throw doPeriodo.error
  const tickets = [...(abertas.data || []), ...(doPeriodo.data || [])] as Row[]
  const ticketPor = new Map(tickets.map((t) => [t.id as string, t]))
  const tids = tickets.map((t) => t.id as string)
  const execs: Row[] = []
  for (let i = 0; i < tids.length; i += 300) {
    const { data } = await sb.from('pops_execucoes').select('ticket_id, pop_id, versao_id, ref_externa').in('ticket_id', tids.slice(i, i + 300))
    execs.push(...(data || []))
  }
  const execPor = new Map(execs.map((e) => [e.ticket_id as string, e]))
  const titulo = (t: Row) => {
    const e = execPor.get(t.id); const p = popDe(e?.pop_id)
    return `${p ? `${p.codigo} · ${p.titulo}` : 'Checklist'} #${t.numero}${e?.ref_externa ? ` · ${e.ref_externa}` : ''}`
  }

  // ── NÍVEL 1 ────────────────────────────────────────────────────────────────
  // 1a. Número fora da faixa
  const ff = await sb.from('pops_execucao_respostas').select('ticket_id, passo_id, valor, respondido_por, respondido_em')
    .eq('fora_faixa', true).gte('respondido_em', `${de}T00:00:00-03:00`).lte('respondido_em', ateTs).limit(500)
  if (ff.error) throw ff.error
  const passoIds = [...new Set((ff.data || []).map((r: Row) => r.passo_id as string))]
  const passos = passoIds.length ? (await sb.from('pops_passos').select('id, titulo, config').in('id', passoIds)).data || [] : []
  const passoPor = new Map(passos.map((p: Row) => [p.id as string, p]))
  const semExec = (ff.data || []).filter((r: Row) => !execPor.has(r.ticket_id)).map((r: Row) => r.ticket_id as string)
  if (semExec.length) {
    const { data } = await sb.from('pops_execucoes').select('ticket_id, pop_id, versao_id, ref_externa').in('ticket_id', [...new Set(semExec)])
    for (const e of data || []) execPor.set(e.ticket_id as string, e)
  }
  for (const r of (ff.data || []) as Row[]) {
    const e = execPor.get(r.ticket_id); if (!naArea(e?.pop_id)) continue
    const p = passoPor.get(r.passo_id); const cfg = (p?.config || {}) as Row
    const faixa = cfg.min !== undefined || cfg.max !== undefined ? ` (faixa ${cfg.min ?? '…'} a ${cfg.max ?? '…'}${cfg.unidade ? ` ${cfg.unidade}` : ''})` : ''
    itens.push({
      id: `ff-${r.ticket_id}-${r.passo_id}`, nivel: 1, tipo: 'fora_faixa', rotulo: 'Número fora da faixa',
      detalhe: `"${p?.titulo || 'Passo'}": anotou ${String((r.valor as Row)?.numero ?? '?')}${cfg.unidade ? ` ${cfg.unidade}` : ''}${faixa}${e?.ref_externa ? ` · ${e.ref_externa}` : ''}`,
      quando: r.respondido_em, pop: popDe(e?.pop_id), pessoa_id: r.respondido_por, link: `/pops/executar/${r.ticket_id}`,
    })
  }

  // 1b. Terminado depois do prazo / 1c. obrigatório sem resposta (só os concluídos no período)
  const concluidos = ((doPeriodo.data || []) as Row[])
    .filter((t) => t.status !== 'cancelado' && noPeriodo(diaSP(t.resolvido_em || t.fechado_em || t.updated_at)))
  for (const t of concluidos) {
    const e = execPor.get(t.id); if (!naArea(e?.pop_id)) continue
    const fim = diaSP(t.resolvido_em || t.fechado_em)
    if (t.prazo && fim && fim > t.prazo && noPeriodo(fim)) {
      itens.push({
        id: `tarde-${t.id}`, nivel: 1, tipo: 'concluido_atrasado', rotulo: 'Feito depois do prazo',
        detalhe: `${titulo(t)}: prazo ${br(t.prazo)}, terminado em ${br(fim)}`,
        quando: t.resolvido_em || t.fechado_em, pop: popDe(e?.pop_id), pessoa_id: t.responsavel_id, link: `/pops/executar/${t.id}`,
      })
    }
  }
  const versoes = [...new Set(concluidos.map((t) => execPor.get(t.id)?.versao_id).filter(Boolean))] as string[]
  if (versoes.length) {
    const [obr, resp] = await Promise.all([
      sb.from('pops_passos').select('id, versao_id, titulo').in('versao_id', versoes).eq('obrigatorio', true).neq('tipo', 'instrucao').limit(5000),
      sb.from('pops_execucao_respostas').select('ticket_id, passo_id').in('ticket_id', concluidos.map((t) => t.id)).limit(10000),
    ])
    const respondido = new Set((resp.data || []).map((r: Row) => `${r.ticket_id}|${r.passo_id}`))
    for (const t of concluidos) {
      const e = execPor.get(t.id); if (!e || !naArea(e.pop_id)) continue
      const faltam = (obr.data || []).filter((p: Row) => p.versao_id === e.versao_id && !respondido.has(`${t.id}|${p.id}`))
      if (!faltam.length) continue
      itens.push({
        id: `obr-${t.id}`, nivel: 1, tipo: 'obrigatorio_sem_resposta', rotulo: 'Passo obrigatório sem resposta',
        detalhe: `${titulo(t)}: ${faltam.length} sem resposta (${faltam.slice(0, 3).map((p: Row) => `"${p.titulo}"`).join(', ')}${faltam.length > 3 ? '…' : ''})`,
        quando: t.resolvido_em || t.fechado_em, pop: popDe(e.pop_id), pessoa_id: t.responsavel_id, link: `/pops/executar/${t.id}`,
      })
    }
  }

  // ── NÍVEL 2 ────────────────────────────────────────────────────────────────
  for (const t of (abertas.data || []) as Row[]) {
    const e = execPor.get(t.id); if (!naArea(e?.pop_id)) continue
    // vencido: prazo já passou; num período fechado, só os que venceram dentro dele
    if (t.prazo && t.prazo < ate && (opts.mes ? t.prazo >= de : true)) {
      itens.push({
        id: `venc-${t.id}`, nivel: 2, tipo: 'vencido_aberto', rotulo: 'Vencido e não feito',
        detalhe: `${titulo(t)}: prazo era ${br(t.prazo)}`,
        quando: t.prazo, pop: popDe(e?.pop_id), pessoa_id: t.responsavel_id, link: `/pops/executar/${t.id}`,
      })
    }
  }
  for (const t of ((doPeriodo.data || []) as Row[]).filter((x) => x.status === 'cancelado' && noPeriodo(diaSP(x.updated_at)))) {
    const e = execPor.get(t.id); if (!naArea(e?.pop_id)) continue
    itens.push({
      id: `canc-${t.id}`, nivel: 2, tipo: 'cancelado', rotulo: 'Checklist cancelado',
      detalhe: `${titulo(t)} foi cancelado sem ser feito`,
      quando: t.updated_at, pop: popDe(e?.pop_id), pessoa_id: t.responsavel_id, link: `/pops/executar/${t.id}`,
    })
  }
  const pul = await sb.from('pops_os_etapas').select('id, nome, pop_id, motivo_pulo, pulada_por, os_roteiro_id, pops_os_roteiros(os_id, nome)')
    .eq('status', 'pulada').limit(300)
  if (faltou(pul.error)) avisos.push('Roteiros na OS ainda não estão no banco (sql/pops-05-roteiros.sql).')
  else if (pul.error) throw pul.error
  for (const r of (pul.data || []) as Row[]) {
    if (!naArea(r.pop_id)) continue
    const ro = r.pops_os_roteiros as Row | null
    itens.push({
      id: `pulo-${r.id}`, nivel: 2, tipo: 'etapa_pulada', rotulo: 'Etapa de roteiro pulada',
      detalhe: `${ro?.os_id || 'OS'} · ${ro?.nome || 'roteiro'} · "${r.nome}": ${r.motivo_pulo}`,
      quando: null, pop: popDe(r.pop_id), pessoa_id: r.pulada_por, link: ro?.os_id ? `/pos?id=${encodeURIComponent(ro.os_id)}` : null,
    })
  }

  // ── NÍVEL 3 (vigia da OS) e NÍVEL 2 "não pôde ser criado" ──────────────────
  const gs = await sb.from('pops_gatilhos_os').select('id, pop_id, tipo_servico, fase, ativo').eq('ativo', true).limit(500)
  const gatilhos = faltou(gs.error) ? [] : ((gs.data || []) as Row[]).filter((g) => naArea(g.pop_id))
  if (faltou(gs.error)) avisos.push('A vigia da OS ainda não está no banco (sql/pops-04-gatilhos-os-etiquetas.sql).')
  else if (gs.error) throw gs.error

  if (gatilhos.length) {
    const { data: disp } = await sb.from('pops_gatilhos_os_disparos').select('gatilho_id, os_id, ticket_id, erro, criado_em')
      .in('gatilho_id', gatilhos.map((g) => g.id)).limit(5000)
    const disparos = (disp || []) as Row[]
    const gPor = new Map(gatilhos.map((g) => [g.id as string, g]))

    // 2d. checklist da OS que não pôde ser criado
    for (const d of disparos.filter((x) => x.erro && noPeriodo(diaSP(x.criado_em)))) {
      const g = gPor.get(d.gatilho_id)
      itens.push({
        id: `err-${d.gatilho_id}-${d.os_id}`, nivel: 2, tipo: 'nao_criado', rotulo: 'Checklist da OS não foi criado',
        detalhe: `${d.os_id}: ${d.erro}`, quando: d.criado_em, pop: popDe(g?.pop_id), pessoa_id: null, link: `/pos?id=${encodeURIComponent(d.os_id)}`,
      })
    }

    // OS envolvidas: as que dispararam + as do mesmo tipo que já passaram da fase
    const fasesDepois = [...new Set(gatilhos.flatMap((g) => {
      const i = posicaoFase(g.fase)
      return i < 0 ? [] : [...PHASES.filter((_, j) => j > i), 'Concluída']
    }))]
    const idsDisparo = [...new Set(disparos.map((d) => d.os_id as string))]
    const [osDisp, osDepois] = await Promise.all([
      idsDisparo.length ? sb.from('Ordem_Servico').select('Id_Ordem, Status, Tipo_Servico, Os_Tecnico').in('Id_Ordem', idsDisparo.slice(0, 1000)) : Promise.resolve({ data: [] as Row[] }),
      fasesDepois.length ? sb.from('Ordem_Servico').select('Id_Ordem, Status, Tipo_Servico, Os_Tecnico').in('Status', fasesDepois).order('Id_Ordem', { ascending: false }).limit(2000) : Promise.resolve({ data: [] as Row[] }),
    ])
    const osPor = new Map<string, Row>()
    for (const o of [...(osDisp.data || []), ...(osDepois.data || [])] as Row[]) osPor.set(o.Id_Ordem, o)

    // tickets dos disparos que não estão no recorte de cima
    const faltamT = disparos.map((d) => d.ticket_id as string).filter((t) => t && !ticketPor.has(t))
    for (let i = 0; i < faltamT.length; i += 300) {
      const { data } = await sb.from('tickets').select('id, numero, status, prazo, responsavel_id').in('id', faltamT.slice(i, i + 300))
      for (const t of data || []) ticketPor.set(t.id as string, t)
    }

    for (const g of gatilhos) {
      const iFase = posicaoFase(g.fase)
      const dg = disparos.filter((d) => d.gatilho_id === g.id)
      // 3a. OS seguiu em frente com o checklist aberto
      for (const d of dg) {
        const os = osPor.get(d.os_id); const t = d.ticket_id ? ticketPor.get(d.ticket_id) : null
        if (!os || !t || FECHADOS.includes(t.status)) continue
        const iAgora = posicaoFase(os.Status)
        if (iFase < 0 || iAgora <= iFase) continue
        itens.push({
          id: `seguiu-${g.id}-${d.os_id}`, nivel: 3, tipo: 'os_seguiu_sem_checklist', rotulo: 'OS seguiu sem o checklist',
          detalhe: `${d.os_id} está em "${os.Status}", mas o checklist #${t.numero} ainda não foi feito`,
          quando: null, pop: popDe(g.pop_id), pessoa_id: t.responsavel_id, link: `/pos?id=${encodeURIComponent(d.os_id)}`,
        })
      }
      // 3b. OS pulou a fase do checklist (nem foi criado). Só conta OS a partir da primeira que a regra
      // pegou — as antigas, de antes da regra existir, ficam de fora.
      if (iFase < 0 || !dg.length) continue
      const base = Math.min(...dg.map((d) => numeroOS(d.os_id)))
      const comDisparo = new Set(dg.map((d) => d.os_id as string))
      for (const os of (osDepois.data || []) as Row[]) {
        if (comDisparo.has(os.Id_Ordem) || numeroOS(os.Id_Ordem) < base) continue
        if (norm(os.Tipo_Servico) !== norm(g.tipo_servico)) continue
        if (posicaoFase(os.Status) <= iFase) continue
        itens.push({
          id: `pulou-${g.id}-${os.Id_Ordem}`, nivel: 3, tipo: 'os_pulou_checklist', rotulo: 'OS pulou a fase do checklist',
          detalhe: `${os.Id_Ordem} (${os.Tipo_Servico}) passou de "${g.fase}" para "${os.Status}" sem gerar o checklist${os.Os_Tecnico ? ` · técnico ${os.Os_Tecnico}` : ''}`,
          quando: null, pop: popDe(g.pop_id), pessoa_id: null, link: `/pos?id=${encodeURIComponent(os.Id_Ordem)}`,
        })
      }
    }
  }

  // 3c. OS concluída com roteiro pela metade
  const ros = await sb.from('pops_os_roteiros').select('id, os_id, nome, pops_os_etapas(id, nome, status, pop_id)').eq('status', 'ativo').limit(500)
  if (!ros.error && ros.data?.length) {
    const ids = [...new Set(ros.data.map((r: Row) => r.os_id as string))]
    const { data: oss } = await sb.from('Ordem_Servico').select('Id_Ordem, Status').in('Id_Ordem', ids)
    const concluida = new Set((oss || []).filter((o: Row) => norm(o.Status) === 'concluida').map((o: Row) => o.Id_Ordem as string))
    for (const r of ros.data as Row[]) {
      if (!concluida.has(r.os_id)) continue
      const pend = ((r.pops_os_etapas || []) as Row[]).filter((e) => e.status === 'pendente' || e.status === 'liberada')
      if (!pend.length || (opts.area && !pend.some((e) => naArea(e.pop_id)))) continue
      itens.push({
        id: `rot-${r.id}`, nivel: 3, tipo: 'os_concluida_roteiro', rotulo: 'OS concluída com roteiro pela metade',
        detalhe: `${r.os_id} · ${r.nome}: falta ${pend.map((e) => `"${e.nome}"`).join(', ')}`,
        quando: null, pop: popDe(pend[0].pop_id), pessoa_id: null, link: `/pos?id=${encodeURIComponent(r.os_id)}`,
      })
    }
  }

  // quantos processos têm tela (onde a vigia de nível 3 poderia existir) x regras de OS ativas
  const { count } = await sb.from('pops_processos').select('id', { count: 'exact', head: true }).eq('arquivado', false).not('tela', 'is', null)

  itens.sort((a, b) => a.nivel - b.nivel || String(b.quando || '').localeCompare(String(a.quando || '')))
  return { periodo: { de, ate, dias: opts.dias, mes: opts.mes || null }, itens, vigia_os: { regras: gatilhos.length, processos_com_tela: count || 0 }, avisos }
}
