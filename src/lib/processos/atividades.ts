// Atividades = tudo o que os logs registram ALÉM das trocas de fase (editar, imprimir, anexar,
// enviar à Omie, erro…). PURO: dá nome legível a cada registro, descobre em que fase o caso estava
// quando a ação aconteceu e resume por ação, pessoa, fase e caso (os que deram mais trabalho e o
// que foi mexido depois de encerrado = retrabalho).
import { atorDe, unificarGrafias, type EventoProcesso, type TipoAtor } from './mineracao';
import { paraISO } from './adaptadores';

export interface Atividade { caso: string; em: string; quem: string; tipo: TipoAtor; acao: string }

export interface ResumoAtividades {
  total: number;
  casos: number;
  porAcao: Array<[string, number]>;
  porPessoa: Array<[string, number, TipoAtor]>;
  porFase: Record<string, { n: number; acoes: Array<[string, number]>; pessoas: Array<[string, number]> }>;
  /** Ações feitas depois que o caso chegou a uma fase final (correção depois de pronto). */
  depoisDeEncerrado: { n: number; casos: number; acoes: Array<[string, number]> };
  /** Casos com mais ações (os que deram mais trabalho). */
  maisTrabalhosos: Array<{ caso: string; n: number; fase: string; rotulo?: string }>;
}

const ROTULO_AUDIT: Record<string, string> = {
  editar: 'Editou', criar: 'Criou', anexar: 'Anexou arquivo', upload: 'Anexou arquivo', remover_anexo: 'Removeu anexo',
  visualizar: 'Abriu para ver', enviar_omie: 'Enviou à Omie', faturar: 'Faturou', erro_envio: 'Erro ao enviar',
  erro_envio_omie: 'Erro ao enviar à Omie', excluir: 'Excluiu', adicionar_item: 'Incluiu item', devolver: 'Devolveu item',
  vincular_nota: 'Ligou nota fiscal', pendencia_detectada: 'Pendência apontada pelo vigia', lixeira: 'Mandou para a lixeira',
  pagamento: 'Editou o pagamento', imprimir: 'Imprimiu', enviar_email: 'Enviou e-mail', baixar: 'Baixou o título',
};

const bonito = (s: string) => { const t = s.replace(/_/g, ' ').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : '—'; };

/** Texto livre do log → nome da ação ("Horas alterado: de "2" para "3"" → "Horas alterado"). */
export function categoriaTexto(acao: string | null | undefined): string {
  let t = String(acao || '').trim();
  if (!t) return 'Sem descrição';
  t = t.replace(/\b(OS|PPV|PVM|REM|SC|GAR)-\d+\b/gi, '').replace(/"[^"]*"/g, '').replace(/R\$\s*[\d.,]+/g, '');
  t = t.split(/[:(—–\n]| -> | → /)[0];
  t = t.replace(/\b(nº|n\.?º)\s*\S+/gi, '').replace(/[#\d][\d./-]*/g, '').replace(/\s{2,}/g, ' ').replace(/[\s,.;-]+$/g, '').trim();
  if (/^(e-?mail|email) de/i.test(t)) t = t.split(/ enviado| pro /i)[0];
  return bonito(t.length > 60 ? t.slice(0, 57).trimEnd() + '…' : t) || 'Sem descrição';
}

/** Ação do registro de atividades (código + detalhes) → nome legível; edição vira uma ação por campo. */
export function acoesAudit(acao: string | null | undefined, detalhes: unknown): string[] {
  const a = String(acao || '');
  const d = (detalhes || {}) as { mudancas?: Array<{ rotulo?: string; campo?: string }>; alteracoes?: Array<{ campo?: string }> };
  const campos = [...(d.mudancas || []).map((m) => m.rotulo || m.campo), ...(d.alteracoes || []).map((m) => m.campo)].filter(Boolean) as string[];
  if (a === 'editar' && campos.length) return [...new Set(campos)].map((c) => `Editou: ${bonito(String(c))}`);
  return [ROTULO_AUDIT[a] || bonito(a)];
}

export interface LinhaAuditAtividade { entidade_id: string | null; user_nome: string | null; acao: string | null; detalhes: unknown; created_at: string }

export function atividadesDeAudit(linhas: LinhaAuditAtividade[], nomes: Record<string, string>, ignorar: string[] = ['mover_status', 'acesso']): Atividade[] {
  const out: Atividade[] = [];
  for (const l of linhas) {
    if (!l.entidade_id || ignorar.includes(String(l.acao))) continue;
    const em = paraISO(l.created_at);
    if (!em) continue;
    const ator = atorDe(l.user_nome, nomes);
    for (const acao of acoesAudit(l.acao, l.detalhes)) out.push({ caso: String(l.entidade_id), em, ...ator, acao });
  }
  return out;
}

/** Linhas de log em texto (log da OS, do pedido de máquina…) → atividades. */
export function atividadesDeTexto(linhas: Array<{ caso: string | number | null; acao: string | null; usuario: string | null; em: string | null }>, nomes: Record<string, string>): Atividade[] {
  const out: Atividade[] = [];
  for (const l of linhas) {
    const em = paraISO(l.em);
    if (l.caso == null || l.caso === '' || !em) continue;
    out.push({ caso: String(l.caso), em, ...atorDe(l.usuario, nomes, { acao: l.acao }), acao: categoriaTexto(l.acao) });
  }
  return out;
}

const top = <K,>(m: Map<K, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const soma = <K,>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) || 0) + 1);

/**
 * Resumo das atividades de um processo. A fase de cada ação = a última fase em que o caso entrou
 * até aquela hora (pelas trocas de fase já mineradas); antes da 1ª troca, a fase de origem.
 */
export function resumirAtividades(atividadesBrutas: Atividade[], eventos: EventoProcesso[], finais: string[]): ResumoAtividades {
  const atividades = unificarGrafias(atividadesBrutas.map((a) => ({ caso: a.caso, de: '', para: a.acao, em: a.em, quem: a.quem, tipo: a.tipo })))
    .map((e) => ({ caso: e.caso, em: e.em, quem: e.quem, tipo: e.tipo, acao: e.para }));
  const linha = new Map<string, Array<{ t: number; fase: string; de: string }>>();
  for (const e of eventos) {
    const l = linha.get(e.caso) || [];
    l.push({ t: Date.parse(e.em), fase: e.para, de: e.de });
    linha.set(e.caso, l);
  }
  for (const l of linha.values()) l.sort((a, b) => a.t - b.t);
  const faseEm = (caso: string, t: number): string => {
    const l = linha.get(caso);
    if (!l?.length) return '';
    let f = l[0].de || l[0].fase;
    for (const x of l) { if (x.t <= t) f = x.fase; else break; }
    return f;
  };
  const finaisSet = new Set(finais);
  const porAcao = new Map<string, number>(), porPessoa = new Map<string, number>(), tipoDe = new Map<string, TipoAtor>();
  const fases = new Map<string, { n: number; acoes: Map<string, number>; pessoas: Map<string, number> }>();
  const porCaso = new Map<string, number>();
  const depois = { n: 0, casos: new Set<string>(), acoes: new Map<string, number>() };
  for (const a of atividades) {
    soma(porAcao, a.acao); soma(porPessoa, a.quem); tipoDe.set(a.quem, a.tipo); soma(porCaso, a.caso);
    const f = faseEm(a.caso, Date.parse(a.em));
    if (f) {
      const x = fases.get(f) || { n: 0, acoes: new Map(), pessoas: new Map() };
      x.n++; soma(x.acoes, a.acao); soma(x.pessoas, a.quem); fases.set(f, x);
      if (finaisSet.has(f)) { depois.n++; depois.casos.add(a.caso); soma(depois.acoes, a.acao); }
    }
  }
  const ultimaFase = (caso: string) => { const l = linha.get(caso); return l?.length ? l[l.length - 1].fase : ''; };
  return {
    total: atividades.length,
    casos: porCaso.size,
    porAcao: top(porAcao, 12),
    porPessoa: top(porPessoa, 10).map(([q, n]) => [q, n, tipoDe.get(q) || 'pessoa']),
    porFase: Object.fromEntries([...fases.entries()].map(([f, x]) => [f, { n: x.n, acoes: top(x.acoes, 5), pessoas: top(x.pessoas, 4) }])),
    depoisDeEncerrado: { n: depois.n, casos: depois.casos.size, acoes: top(depois.acoes, 5) },
    maisTrabalhosos: top(porCaso, 8).map(([caso, n]) => ({ caso, n, fase: ultimaFase(caso) })),
  };
}
