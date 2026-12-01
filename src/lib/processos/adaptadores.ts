// Adaptadores PUROS (sem banco): cada fonte de histórico do portal vira a mesma lista de
// EventoProcesso ("o caso X saiu da fase A para a B, por fulano, em tal hora") que o
// minerarProcesso desenha. Quem lê o banco é fontes-server.ts.
import { atorDe, unificarGrafias, SEM_REGISTRO, type EventoProcesso, type TipoAtor } from './mineracao';
import { MARCOS_VENDA, PROPOSTA_PERDIDA, PROPOSTA_VENDIDA } from './catalogo';

type Ator = { quem: string; tipo: TipoAtor };
const DESCONHECIDO: Ator = { quem: SEM_REGISTRO, tipo: 'desconhecido' };
const ROBO_PORTAL: Ator = { quem: 'Automático do portal', tipo: 'robo' };

/** Data gravada (ISO ou "DD/MM/AAAA HH:MM[:SS]" no horário de Brasília) → ISO; inválida = ''. */
export function paraISO(s: string | null | undefined): string {
  const t = String(s || '').trim();
  const br = /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(t);
  if (br) {
    const [, d, m, a, h = '12', mi = '00', se = '00'] = br;
    const iso = `${a}-${m}-${d}T${h.padStart(2, '0')}:${mi}:${se}-03:00`;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
  }
  // só a data (AAAA-MM-DD): meio-dia em Brasília, para não cair no dia anterior
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return new Date(Date.parse(`${t}T12:00:00-03:00`)).toISOString();
  const ms = Date.parse(t);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
}

/** Um registro de "quem fez" solto (log do pedido, registro de atividades) para casar pela hora. */
export interface MarcaAutor { caso: string; em: string; quem: string; tipo: TipoAtor }

/** Índice caso → marcas ordenadas pela hora. */
export function indexarMarcas(marcas: MarcaAutor[]): Map<string, Array<{ t: number; ator: Ator }>> {
  const m = new Map<string, Array<{ t: number; ator: Ator }>>();
  for (const x of marcas) {
    const t = Date.parse(x.em);
    if (!x.caso || !Number.isFinite(t)) continue;
    const l = m.get(x.caso) || [];
    l.push({ t, ator: { quem: x.quem, tipo: x.tipo } });
    m.set(x.caso, l);
  }
  for (const l of m.values()) l.sort((a, b) => a.t - b.t);
  return m;
}

/** Quem fez a troca: a marca do mesmo caso mais perto da hora, dentro da janela. */
export function casarAutor(caso: string, em: string, indice: Map<string, Array<{ t: number; ator: Ator }>>, janelaMs = 3 * 60000): Ator | null {
  const l = indice.get(caso);
  const t = Date.parse(em);
  if (!l || !Number.isFinite(t)) return null;
  let melhor: { d: number; ator: Ator } | null = null;
  for (const x of l) {
    const d = Math.abs(x.t - t);
    if (d <= janelaMs && (!melhor || d < melhor.d)) melhor = { d, ator: x.ator };
  }
  return melhor?.ator || null;
}

// ---------------- Histórico de fase gravado por trigger (sem autor) ----------------

export interface LinhaHist { caso: string; de: string | null; para: string; em: string; ator?: Ator | null }

/**
 * Linhas de um histórico de fase (PPV, PVM, propostas, trigger genérico). `de` nulo = criação
 * (marco). Sem autor na linha, procura nas `marcas` (log do módulo) pela hora.
 */
export function eventosDeHistorico(linhas: LinhaHist[], marcas: MarcaAutor[] = [], janelaMs = 3 * 60000, marcasCriacao: MarcaAutor[] = []): EventoProcesso[] {
  const indice = indexarMarcas(marcas);
  // criação: quem mexeu no registro naquele minuto (o log de criação nem sempre fala em status)
  const indiceCriacao = indexarMarcas(marcasCriacao);
  return unificarGrafias(linhas.filter((l) => l.caso && l.para).map((l) => {
    const em = paraISO(l.em);
    const ator = l.ator || casarAutor(l.caso, em, indice, janelaMs) || (!l.de ? casarAutor(l.caso, em, indiceCriacao, janelaMs) : null) || DESCONHECIDO;
    return { caso: String(l.caso), de: String(l.de || '').trim(), para: String(l.para).trim(), em, ...ator };
  }));
}

/** Log do PPV (logs_ppv) → marcas de quem mudou o status. Sync com a OS = automático. */
export function marcasLogPPV(linhas: Array<{ id_ppv: string | null; acao: string | null; usuario_email: string | null; data_hora: string | null }>, nomes: Record<string, string>, todas = false): MarcaAutor[] {
  const out: MarcaAutor[] = [];
  for (const l of linhas) {
    const acao = String(l.acao || '');
    if (!todas && !/status|fase|faturad|cancelad|enviado|fechad|pedido de venda omie|criad/i.test(acao)) continue;
    const em = paraISO(l.data_hora);
    if (!l.id_ppv || !em) continue;
    const ator = /sync com os|auto-sync/i.test(acao) ? ROBO_PORTAL : atorDe(l.usuario_email, nomes, { acao });
    out.push({ caso: l.id_ppv, em, ...ator });
  }
  return out;
}

/** Log do Pedido de Máquinas → marcas de quem mudou a fase (criou, enviou, faturou, cancelou). */
export function marcasLogPVM(linhas: Array<{ pedido_id: number | string; acao: string | null; usuario: string | null; criado_em: string }>, nomes: Record<string, string>): MarcaAutor[] {
  return linhas
    .filter((l) => /fase|criad|enviad|faturad|cancelad|nf-e/i.test(String(l.acao || '')))
    .map((l) => ({ caso: String(l.pedido_id), em: paraISO(l.criado_em), ...atorDe(l.usuario, nomes, { acao: l.acao }) }));
}

// ---------------- Registro de atividades (audit_log) ----------------

export interface LinhaAudit { entidade_id: string | null; user_nome: string | null; acao?: string | null; detalhes: unknown; created_at: string }

/** Movimentos do quadro gravados no audit_log ({ de, para } nos detalhes). */
export function eventosDeAudit(linhas: LinhaAudit[], nomes: Record<string, string>): EventoProcesso[] {
  const out: EventoProcesso[] = [];
  for (const l of linhas) {
    const d = (l.detalhes || {}) as { de?: unknown; para?: unknown };
    if (!l.entidade_id || d.para == null || d.para === '') continue;
    out.push({ caso: String(l.entidade_id), de: String(d.de ?? '').trim(), para: String(d.para).trim(), em: paraISO(l.created_at), ...atorDe(l.user_nome, nomes) });
  }
  return unificarGrafias(out);
}

/** Marcas de autoria tiradas do audit_log (qualquer ação da entidade). */
export function marcasDeAudit(linhas: LinhaAudit[], nomes: Record<string, string>): MarcaAutor[] {
  return linhas.filter((l) => l.entidade_id).map((l) => ({ caso: String(l.entidade_id), em: paraISO(l.created_at), ...atorDe(l.user_nome, nomes) }));
}

/**
 * Junta duas fontes da mesma troca sem contar duas vezes: o extra só entra se a base não tem a
 * mesma chegada (`caso` + `para`) a menos de `janelaMs`. Extra repetido herda o autor? Não — a
 * base vence; mas quando a base não sabe quem fez, usa o autor do extra.
 */
export function juntarSemRepetir(base: EventoProcesso[], extras: EventoProcesso[], janelaMs = 3 * 60000): EventoProcesso[] {
  const porCaso = new Map<string, EventoProcesso[]>();
  for (const e of base) { const l = porCaso.get(e.caso) || []; l.push(e); porCaso.set(e.caso, l); }
  const saida = [...base];
  for (const x of extras) {
    const t = Date.parse(x.em);
    const igual = (porCaso.get(x.caso) || []).find((b) => b.para === x.para && Math.abs(Date.parse(b.em) - t) <= janelaMs);
    if (!igual) { saida.push(x); continue; }
    if (igual.tipo === 'desconhecido' && x.tipo !== 'desconhecido') { igual.quem = x.quem; igual.tipo = x.tipo; }
  }
  return saida;
}

/** Linha do histórico genérico (processos_status_hist, gravada por trigger com o usuário do login). */
export function ladoHistGenerico(
  linhas: Array<{ caso: string; status_de: string | null; status_para: string; usuario_id: string | null; usuario_email: string | null; criado_em: string }>,
  nomesPorId: Record<string, string>, nomes: Record<string, string>,
): EventoProcesso[] {
  return eventosDeHistorico(linhas.map((l) => {
    const nome = l.usuario_id ? nomesPorId[l.usuario_id] : '';
    const ator: Ator = nome ? { quem: nome, tipo: 'pessoa' } : l.usuario_email ? atorDe(l.usuario_email, nomes) : ROBO_PORTAL;
    return { caso: l.caso, de: l.status_de, para: l.status_para, em: l.criado_em, ator };
  }));
}

// ---------------- Linha do tempo dos tickets ----------------

export interface LinhaEventoTicket { ticket_id: string; autor_id: string | null; tipo: string; payload: Record<string, unknown> | null; created_at: string }

const ordenarTicket = (a: LinhaEventoTicket, b: LinhaEventoTicket) => a.ticket_id.localeCompare(b.ticket_id) || Date.parse(a.created_at) - Date.parse(b.created_at);
const atorTicket = (id: string | null, nomesPorId: Record<string, string>): Ator => (!id ? ROBO_PORTAL : { quem: nomesPorId[id] || 'Usuário sem cadastro', tipo: 'pessoa' });

/**
 * Solicitação de Compras: a timeline grava a AÇÃO (parecer, quantidade, PC), não a etapa;
 * a etapa é refeita aplicando cada ação na ordem (mesmo trilho de SC_TRANSICOES).
 */
export function eventosSC(linhas: LinhaEventoTicket[], nomesPorId: Record<string, string>): EventoProcesso[] {
  const out: EventoProcesso[] = [];
  let atual = '', etapa = '';
  for (const l of [...linhas].sort(ordenarTicket)) {
    if (l.ticket_id !== atual) { atual = l.ticket_id; etapa = ''; }
    const p = (l.payload || {}) as Record<string, unknown>;
    let de: string | null = null, para = '';
    switch (l.tipo) {
      case 'criacao': if (!etapa) { de = ''; para = 'diretoria'; } break;
      case 'sc_criada':
        if (p.reenvio) { de = etapa || 'vendedor'; para = 'diretoria'; } else if (!etapa) { de = ''; para = 'diretoria'; }
        break;
      case 'qtd_alterada': de = etapa || 'diretoria'; para = p.devolvido ? 'vendedor' : 'financeiro'; break;
      case 'parecer_financeiro':
        if (p.devolucao) { de = etapa || 'comprador'; para = 'financeiro'; }
        else if (p.decisao === 'reprovado') { de = etapa || 'financeiro'; para = 'diretoria'; }
        else if (p.decisao) { de = etapa || 'financeiro'; para = 'comprador'; }
        break;
      case 'pc_emitido': de = etapa || 'comprador'; para = 'concluida'; break;
      case 'status': if (p.para === 'cancelado') { de = etapa || 'diretoria'; para = 'cancelada'; } break;
    }
    if (!para || de === null) continue;
    out.push({ caso: l.ticket_id, de, para, em: paraISO(l.created_at), ...atorTicket(l.autor_id, nomesPorId) });
    etapa = para;
  }
  return out;
}

/** Tickets comuns: criação = marco em "aberto"; troca de status = { de, para } da timeline. */
export function eventosTickets(linhas: LinhaEventoTicket[], nomesPorId: Record<string, string>): EventoProcesso[] {
  const out: EventoProcesso[] = [];
  for (const l of [...linhas].sort(ordenarTicket)) {
    const p = (l.payload || {}) as Record<string, unknown>;
    if (l.tipo === 'criacao') out.push({ caso: l.ticket_id, de: '', para: 'aberto', em: paraISO(l.created_at), ...atorTicket(l.autor_id, nomesPorId) });
    else if (l.tipo === 'status' && p.para) out.push({ caso: l.ticket_id, de: String(p.de || ''), para: String(p.para), em: paraISO(l.created_at), ...atorTicket(l.autor_id, nomesPorId) });
  }
  return out;
}

// ---------------- Venda de máquina (marcos de vários módulos) ----------------

export interface EntradaVenda {
  propostas: Array<{ id: number; criado_em: string | null; id_fabrica_ref: string | null }>;
  /** Eventos de fase das propostas já montados (caso = id da proposta), com autor quando houver. */
  eventosProposta: EventoProcesso[];
  fabricas: Array<{ id: number; criado_em: string | null; criado_por?: string | null }>;
  pvms: Array<{ id: number; proposta_id: number | null; status: string; criado_em: string | null; criado_por: string | null; enviado_omie_em: string | null; faturado_omie_em: string | null; faturado_por: string | null; status_desde: string | null }>;
  scs: Array<{ id: string; criado_em: string; criado_por: Ator; pedido_fabrica_id: number | null; pedido_maquina_id: number | null; pc_em: string | null; pc_por: Ator | null }>;
  /** Propostas criadas antes disso têm data de backfill (não confiável) e ficam fora. */
  desde: string;
}

/**
 * Venda de máquina de ponta a ponta: um CASO por proposta, cada marco (pedido fábrica, proposta
 * enviada/vendida, PVM, SC, PC, Omie, faturado) na hora em que aconteceu, em ordem de tempo.
 * Andar "para trás" na ordem esperada = marco fora de ordem (ex.: PVM antes de vender).
 */
export function eventosVendaMaquina(e: EntradaVenda, nomes: Record<string, string>): EventoProcesso[] {
  const out: EventoProcesso[] = [];
  const corte = Date.parse(e.desde);
  const fabPorId = new Map(e.fabricas.map((f) => [String(f.id), f]));
  const propEv = new Map<string, EventoProcesso[]>();
  for (const ev of e.eventosProposta) { const l = propEv.get(ev.caso) || []; l.push(ev); propEv.set(ev.caso, l); }

  for (const p of e.propostas) {
    const criada = Date.parse(p.criado_em || '');
    if (!Number.isFinite(criada) || criada < corte) continue;
    const caso = String(p.id);
    const marcos: Array<{ marco: string; em: string; ator: Ator }> = [];
    const add = (marco: string, em: string | null | undefined, ator: Ator = DESCONHECIDO) => {
      const iso = paraISO(em);
      if (iso && !marcos.some((m) => m.marco === marco)) marcos.push({ marco, em: iso, ator });
    };
    const evs = (propEv.get(caso) || []).slice().sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
    const criacao = evs.find((x) => !x.de);
    add(MARCOS_VENDA.proposta, p.criado_em, criacao && criacao.tipo !== 'desconhecido' ? { quem: criacao.quem, tipo: criacao.tipo } : DESCONHECIDO);
    for (const x of evs) {
      const ator = { quem: x.quem, tipo: x.tipo };
      if (x.para === 'AGUARDANDO RESPOSTA CLIENTE') add(MARCOS_VENDA.enviada, x.em, ator);
      else if (x.para === 'AGUARDANDO RESPOSTA BANCO') add(MARCOS_VENDA.banco, x.em, ator);
      else if (x.para === PROPOSTA_VENDIDA) add(MARCOS_VENDA.vendida, x.em, ator);
      else if (x.para === PROPOSTA_PERDIDA) add(MARCOS_VENDA.perdida, x.em, ator);
    }
    const fab = p.id_fabrica_ref ? fabPorId.get(String(p.id_fabrica_ref).trim()) : undefined;
    if (fab) add(MARCOS_VENDA.fabrica, fab.criado_em, fab.criado_por ? atorDe(fab.criado_por, nomes) : DESCONHECIDO);

    const pvms = e.pvms.filter((v) => v.proposta_id === p.id).sort((a, b) => Date.parse(a.criado_em || '') - Date.parse(b.criado_em || ''));
    const pvm = pvms.find((v) => v.status !== 'cancelado') || pvms[0];
    if (pvm) {
      add(MARCOS_VENDA.pvm, pvm.criado_em, pvm.criado_por ? atorDe(pvm.criado_por, nomes) : DESCONHECIDO);
      add(MARCOS_VENDA.omie, pvm.enviado_omie_em);
      add(MARCOS_VENDA.faturado, pvm.faturado_omie_em, pvm.faturado_por ? atorDe(pvm.faturado_por, nomes) : DESCONHECIDO);
      if (pvm.status === 'cancelado') add(MARCOS_VENDA.cancelado, pvm.status_desde);
    }
    const idsPvm = new Set(pvms.map((v) => v.id));
    const scs = e.scs
      .filter((s) => (s.pedido_maquina_id != null && idsPvm.has(s.pedido_maquina_id)) || (fab && s.pedido_fabrica_id != null && String(s.pedido_fabrica_id) === String(fab.id)))
      .sort((a, b) => Date.parse(a.criado_em) - Date.parse(b.criado_em));
    if (scs[0]) add(MARCOS_VENDA.sc, scs[0].criado_em, scs[0].criado_por);
    const comPc = scs.filter((s) => s.pc_em).sort((a, b) => Date.parse(a.pc_em!) - Date.parse(b.pc_em!))[0];
    if (comPc) add(MARCOS_VENDA.pc, comPc.pc_em, comPc.pc_por || DESCONHECIDO);

    marcos.sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
    let anterior = '';
    for (const m of marcos) {
      out.push({ caso, de: anterior, para: m.marco, em: m.em, ...m.ator });
      anterior = m.marco;
    }
  }
  return unificarGrafias(out);
}

/** Recorte por período (dias no horário de Brasília). */
export function noPeriodo(eventos: EventoProcesso[], de: string | null, ate: string | null): EventoProcesso[] {
  const ini = de ? Date.parse(`${de}T00:00:00-03:00`) : -Infinity;
  const fim = ate ? Date.parse(`${ate}T23:59:59.999-03:00`) : Infinity;
  return eventos.filter((e) => { const t = Date.parse(e.em); return t >= ini && t <= fim; });
}
