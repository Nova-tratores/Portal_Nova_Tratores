// Processos montados por MARCOS (PURO): módulos que não guardam cada troca de fase, só datas soltas
// (aberta em, resolvida em…) ou a situação atual. Cada data vira um marco na ordem do tempo; a
// situação atual sem data confiável entra como "marco de entrada" (mostra onde o caso está, sem
// inventar tempo nem seta). Quando o histórico por trigger existe (processos_status_hist), ele
// é somado por fontes-server com juntarSemRepetir.
import { atorDe, unificarGrafias, SEM_REGISTRO, type EventoProcesso, type TipoAtor } from './mineracao';
import { paraISO } from './adaptadores';

type Ator = { quem: string; tipo: TipoAtor };
const DESCONHECIDO: Ator = { quem: SEM_REGISTRO, tipo: 'desconhecido' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Autor gravado como uuid, e-mail ou nome. */
export function autorQualquer(v: string | null | undefined, nomes: Record<string, string>, nomesPorId: Record<string, string>): Ator {
  const s = String(v || '').trim();
  if (!s) return DESCONHECIDO;
  if (UUID.test(s)) return nomesPorId[s] ? { quem: nomesPorId[s], tipo: 'pessoa' } : { quem: 'Usuário sem cadastro', tipo: 'pessoa' };
  return atorDe(s, nomes);
}

export interface Marco {
  caso: string;
  fase: string;
  em: string | null | undefined;
  ator?: Ator | null;
  /** Só mostra que o caso está nesta fase (sem seta nem tempo): data não confiável. */
  soEntrada?: boolean;
}

/** Marcos → eventos: em ordem de tempo; cada marco sai do anterior (o 1º e os "só entrada" são marcos de entrada). */
export function eventosDeMarcos(marcos: Marco[]): EventoProcesso[] {
  const porCaso = new Map<string, Array<Marco & { iso: string }>>();
  for (const m of marcos) {
    const iso = paraISO(m.em);
    const caso = String(m.caso ?? '');
    if (!caso || !m.fase || !iso) continue;
    const l = porCaso.get(caso) || [];
    l.push({ ...m, caso, iso });
    porCaso.set(caso, l);
  }
  const out: EventoProcesso[] = [];
  for (const [caso, l] of porCaso) {
    l.sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso));
    let anterior = '';
    for (const m of l) {
      const ator = m.ator || DESCONHECIDO;
      out.push({ caso, de: m.soEntrada ? '' : anterior, para: m.fase, em: m.iso, quem: ator.quem, tipo: ator.tipo });
      anterior = m.fase;
    }
  }
  return unificarGrafias(out);
}

// ---------------- um mapeador por módulo ----------------

/** Recebimentos: nota emitida pelo fornecedor → entrada dada (recebido_em). Cancelada não tem data: só entrada. */
export function marcosRecebimentos(linhas: Array<{ id_receb: number | string; emissao_nfe: string | null; recebido_em: string | null; status: string | null; criado_em: string | null }>): Marco[] {
  const out: Marco[] = [];
  for (const l of linhas) {
    const caso = String(l.id_receb);
    out.push({ caso, fase: 'emitida', em: l.emissao_nfe || l.criado_em });
    if (l.status === 'Recebida' && l.recebido_em) out.push({ caso, fase: 'recebida', em: l.recebido_em });
    else if (l.status === 'Cancelada') out.push({ caso, fase: 'cancelada', em: l.criado_em || l.emissao_nfe, soEntrada: true });
  }
  return out;
}

/** Peças S/Estoque (Opa): captada → verificada → separada → encerrada, cada uma com quem fez. */
export function marcosPecas(linhas: Array<{ id: string; criado_em: string | null; criado_por: string | null; verificado_em: string | null; verificado_por: string | null; decidido_em: string | null; decidido_por: string | null; encerrado_em: string | null; encerrado_por: string | null }>, nomes: Record<string, string>, nomesPorId: Record<string, string>): Marco[] {
  const out: Marco[] = [];
  for (const l of linhas) {
    const a = (v: string | null) => autorQualquer(v, nomes, nomesPorId);
    out.push({ caso: l.id, fase: 'captada', em: l.criado_em, ator: a(l.criado_por) });
    if (l.verificado_em) out.push({ caso: l.id, fase: 'verificada', em: l.verificado_em, ator: a(l.verificado_por) });
    if (l.decidido_em) out.push({ caso: l.id, fase: 'separada', em: l.decidido_em, ator: a(l.decidido_por) });
    if (l.encerrado_em) out.push({ caso: l.id, fase: 'encerrada', em: l.encerrado_em, ator: a(l.encerrado_por) });
  }
  return out;
}

/** Remessas: emitida (Aberta) na emissão; a situação atual só como entrada (a data do espelho não é a da mudança). */
export function marcosRemessas(linhas: Array<{ id_remessa: number | string; conta_omie: string | null; emissao: string | null; status: string | null; atualizado_em: string | null }>): Marco[] {
  const out: Marco[] = [];
  for (const l of linhas) {
    const caso = String(l.id_remessa);
    if (!l.emissao) continue;
    out.push({ caso, fase: 'Aberta', em: l.emissao });
    if (l.status && l.status !== 'Aberta') out.push({ caso, fase: l.status, em: l.atualizado_em || l.emissao, soEntrada: true });
  }
  return out;
}

/** Pendências da frota: aberta → resolvida. */
export function marcosFrota(linhas: Array<{ id: string; aberta_em: string | null; criado_em: string | null; aberta_por: string | null; status: string | null; resolvida_em: string | null; resolvida_por: string | null }>, nomes: Record<string, string>, nomesPorId: Record<string, string>): Marco[] {
  const out: Marco[] = [];
  for (const l of linhas) {
    out.push({ caso: l.id, fase: 'aberta', em: l.aberta_em || l.criado_em, ator: autorQualquer(l.aberta_por, nomes, nomesPorId) });
    if (l.status === 'resolvida' && l.resolvida_em) out.push({ caso: l.id, fase: 'resolvida', em: l.resolvida_em, ator: autorQualquer(l.resolvida_por, nomes, nomesPorId) });
  }
  return out;
}

/** Atendimentos do pós-venda: aberto → em atendimento (1ª ligação do cockpit) → concluído/arquivado. */
export function marcosFeedbacks(
  linhas: Array<{ id: string; aberto_em: string | null; criado_em: string | null; status_atendimento: string | null; concluido_em: string | null; atualizado_em: string | null; atendente_nome: string | null }>,
  chamadas: Array<{ feedback_id: string | null; iniciada_em: string | null; atendente_nome: string | null }>,
  nomes: Record<string, string>,
): Marco[] {
  const primeira = new Map<string, { em: string; quem: string | null }>();
  for (const c of chamadas) {
    if (!c.feedback_id || !c.iniciada_em) continue;
    const p = primeira.get(c.feedback_id);
    if (!p || Date.parse(c.iniciada_em) < Date.parse(p.em)) primeira.set(c.feedback_id, { em: c.iniciada_em, quem: c.atendente_nome });
  }
  const out: Marco[] = [];
  for (const l of linhas) {
    out.push({ caso: l.id, fase: 'aberto', em: l.aberto_em || l.criado_em, ator: { quem: 'Automático do portal', tipo: 'robo' } });
    const p = primeira.get(l.id);
    if (p) out.push({ caso: l.id, fase: 'em_atendimento', em: p.em, ator: atorDe(p.quem, nomes) });
    if (l.status_atendimento === 'concluido') out.push({ caso: l.id, fase: 'concluido', em: l.concluido_em || l.atualizado_em, ator: l.atendente_nome ? atorDe(l.atendente_nome, nomes) : null });
    else if (l.status_atendimento === 'arquivado') out.push({ caso: l.id, fase: 'arquivado', em: l.atualizado_em, ator: l.atendente_nome ? atorDe(l.atendente_nome, nomes) : null });
  }
  return out;
}

/** Situação atual + criação, para os quadros que passam a ter histórico por trigger (orçamentos, negócios do CRM). */
export function marcosCriacaoESituacao(
  linhas: Array<{ id: string | number; created_at: string | null; updated_at: string | null; status: string | null; criado_por?: string | null }>,
  faseInicial: string, nomes: Record<string, string>, nomesPorId: Record<string, string>,
): Marco[] {
  const out: Marco[] = [];
  for (const l of linhas) {
    const caso = String(l.id);
    out.push({ caso, fase: faseInicial, em: l.created_at, ator: autorQualquer(l.criado_por || null, nomes, nomesPorId) });
    if (l.status && l.status !== faseInicial) out.push({ caso, fase: l.status, em: l.updated_at || l.created_at });
  }
  return out;
}

/** Ocorrências do Opa: aberta → resolvida (com quem resolveu). */
export function marcosOpas(linhas: Array<{ id: string; created_at: string | null; criado_por_nome: string | null; status: string | null; resolvido_at: string | null; resolvido_por_nome: string | null }>, nomes: Record<string, string>): Marco[] {
  const out: Marco[] = [];
  for (const l of linhas) {
    out.push({ caso: l.id, fase: 'aberto', em: l.created_at, ator: atorDe(l.criado_por_nome, nomes, { vazioEhDesconhecido: true }) });
    if (l.resolvido_at) out.push({ caso: l.id, fase: 'resolvido', em: l.resolvido_at, ator: atorDe(l.resolvido_por_nome, nomes, { vazioEhDesconhecido: true }) });
    else if (l.status && l.status !== 'aberto') out.push({ caso: l.id, fase: l.status, em: l.created_at, soEntrada: true });
  }
  return out;
}

/**
 * Soma os marcos com o histórico gravado por trigger: caso que tem histórico fica com a CRIAÇÃO
 * (1º marco) + o histórico real; caso sem histórico fica só com os marcos.
 */
export function combinarComHistorico(dosMarcos: EventoProcesso[], historico: EventoProcesso[]): EventoProcesso[] {
  const comHist = new Set(historico.map((e) => e.caso));
  const primeiro = new Map<string, EventoProcesso>();
  for (const e of dosMarcos) {
    const p = primeiro.get(e.caso);
    if (!p || Date.parse(e.em) < Date.parse(p.em)) primeiro.set(e.caso, e);
  }
  const base = dosMarcos.filter((e) => !comHist.has(e.caso) || primeiro.get(e.caso) === e);
  // o histórico conta a criação também (status_de nulo); fica a do marco, que tem a data original
  const hist = historico.filter((e) => !(e.de === '' && primeiro.has(e.caso)));
  return [...base, ...hist];
}
