// Inventários programados — regras PURAS (client-safe, testadas em __tests__/regras.test.ts).
// Banco e Omie ficam em ./server.ts.
//
// Ideia central: a aprovação pode levar dias e o produto pode ter sido vendido
// nesse meio. Por isso o ajuste aplica a DIFERENÇA contada (contado − saldo na hora
// da contagem) sobre o saldo do dia da aplicação, nunca "saldo = contado".

export type Etapa = 'contando' | 'com_chefe' | 'com_sistema' | 'aplicando' | 'aplicada' | 'aplicada_parcial' | 'cancelada';
export type Decisao = 'aprovado' | 'recusado' | 'recontar';
export type Recorrencia = 'unica' | 'semanal' | 'quinzenal' | 'mensal' | 'trimestral' | 'semestral';
export type Papel = 'responsavel' | 'aprovador1' | 'aprovador2';

export const ETAPAS_ABERTAS: Etapa[] = ['contando', 'com_chefe', 'com_sistema', 'aplicando'];

export const ETAPA_INFO: Record<Etapa, { rotulo: string; curto: string; tom: 'info' | 'atencao' | 'ok' | 'erro' | 'neutro' }> = {
  contando: { rotulo: 'Em contagem', curto: 'Contagem', tom: 'info' },
  com_chefe: { rotulo: 'Com o chefe do setor', curto: 'Chefe', tom: 'atencao' },
  com_sistema: { rotulo: 'Com o responsável pelo sistema', curto: 'Sistema', tom: 'atencao' },
  aplicando: { rotulo: 'Corrigindo na Omie', curto: 'Omie', tom: 'info' },
  aplicada: { rotulo: 'Concluído', curto: 'Concluído', tom: 'ok' },
  aplicada_parcial: { rotulo: 'Omie com falha em parte', curto: 'Falha', tom: 'erro' },
  cancelada: { rotulo: 'Cancelado', curto: 'Cancelado', tom: 'neutro' },
};

export const RECORRENCIAS: { valor: Recorrencia; rotulo: string }[] = [
  { valor: 'unica', rotulo: 'Uma vez só' },
  { valor: 'semanal', rotulo: 'Toda semana' },
  { valor: 'quinzenal', rotulo: 'A cada 15 dias' },
  { valor: 'mensal', rotulo: 'Todo mês' },
  { valor: 'trimestral', rotulo: 'A cada 3 meses' },
  { valor: 'semestral', rotulo: 'A cada 6 meses' },
];

export function rotuloRecorrencia(r: string | null | undefined): string {
  return RECORRENCIAS.find((x) => x.valor === r)?.rotulo || 'Uma vez só';
}

export function numeroRodada(n: number | null | undefined): string {
  return `INV-${String(n || 0).padStart(4, '0')}`;
}

// ---------------------------------------------------------------------------
// Datas (YYYY-MM-DD, sem fuso)
// ---------------------------------------------------------------------------
function partes(iso: string): [number, number, number] {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) throw new Error(`data inválida: ${iso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
function iso(a: number, m: number, d: number): string {
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
export function somarDias(base: string, dias: number): string {
  const [a, m, d] = partes(base);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
export function somarMeses(base: string, meses: number): string {
  const [a, m, d] = partes(base);
  const total = (a * 12 + (m - 1)) + meses;
  const na = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(na, nm, 0)).getUTCDate(); // 31/01 + 1 mês = 28/02
  return iso(na, nm, Math.min(d, ultimo));
}

/** Próxima data depois de `base` pela recorrência (null para única). */
export function proximaData(rec: Recorrencia | string, base: string): string | null {
  switch (rec) {
    case 'semanal': return somarDias(base, 7);
    case 'quinzenal': return somarDias(base, 14);
    case 'mensal': return somarMeses(base, 1);
    case 'trimestral': return somarMeses(base, 3);
    case 'semestral': return somarMeses(base, 6);
    default: return null;
  }
}

/** Próxima data ESTRITAMENTE depois de `hoje` (pula as que ficaram para trás). */
export function proximaDataDepoisDe(rec: Recorrencia | string, base: string, hoje: string): string | null {
  let d = proximaData(rec, base);
  let voltas = 0;
  while (d && d <= hoje && voltas++ < 500) d = proximaData(rec, d);
  return d;
}

// ---------------------------------------------------------------------------
// Itens
// ---------------------------------------------------------------------------
export interface ItemRegra {
  id?: string;
  conta?: string;
  codigo_produto?: number | string;
  saldo_na_contagem: number | null;
  qtd_contada: number | null;
  cmc?: number | null;
  observacao?: string | null;
  decisao_chefe?: Decisao | null;
  decisao_sistema?: Decisao | null;
  ajuste_codigo?: string | null;
  /** 'demo' = máquina em demonstração no cliente (saldo esperado 1 = "está no cliente"); nunca vai à Omie. */
  origem?: string | null;
}

export function ehDemo(i: ItemRegra): boolean {
  return i.origem === 'demo';
}

function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function contado(i: ItemRegra): boolean {
  return num(i.qtd_contada) != null;
}

/** contado − saldo na hora da contagem (null se ainda não contou). */
export function diferenca(i: ItemRegra): number | null {
  const q = num(i.qtd_contada);
  if (q == null) return null;
  const s = num(i.saldo_na_contagem) ?? 0;
  return Math.round((q - s) * 1e6) / 1e6;
}

export function divergente(i: ItemRegra): boolean {
  const d = diferenca(i);
  return d != null && d !== 0;
}

export function valorDiferenca(i: ItemRegra): number {
  const d = diferenca(i);
  if (d == null) return 0;
  return d * (num(i.cmc) ?? 0);
}

/** Na aplicação: saldo do dia + diferença contada. */
export function novaQtd(saldoAtual: number, i: ItemRegra): number {
  const d = diferenca(i) ?? 0;
  return Math.round((saldoAtual + d) * 1e6) / 1e6;
}

export function obsPreenchida(i: ItemRegra): boolean {
  return String(i.observacao || '').trim().length >= 3;
}

/** Pode mandar para o chefe? Tudo contado e toda divergência explicada. */
/** Item que precisa de foto da plaqueta: contado com quantidade > 0 (o que não existe não tem plaqueta).
 *  Máquina em demonstração está no cliente: não tem como fotografar, nunca exige. */
export function precisaFoto(i: ItemRegra): boolean {
  return !ehDemo(i) && contado(i) && Number(i.qtd_contada) > 0;
}

export function validarEnvio(
  itens: ItemRegra[],
  opcoes: { fotoObrigatoria?: boolean; fotosPorItem?: Record<string, number> } = {},
): { ok: boolean; semContagem: number; semExplicacao: number; semFoto: number; mensagem: string } {
  const semContagem = itens.filter((i) => !contado(i)).length;
  const semExplicacao = itens.filter((i) => divergente(i) && !obsPreenchida(i)).length;
  const fotos = opcoes.fotosPorItem || {};
  const semFoto = opcoes.fotoObrigatoria
    ? itens.filter((i) => precisaFoto(i) && !(fotos[String(i.id)] > 0)).length : 0;
  const faltas: string[] = [];
  if (semContagem) faltas.push(`${semContagem} ${semContagem === 1 ? 'item sem contagem' : 'itens sem contagem'}`);
  if (semExplicacao) faltas.push(`${semExplicacao} ${semExplicacao === 1 ? 'diferença sem explicação' : 'diferenças sem explicação'}`);
  if (semFoto) faltas.push(`${semFoto} ${semFoto === 1 ? 'item sem foto da plaqueta' : 'itens sem foto da plaqueta'}`);
  return {
    ok: itens.length > 0 && !faltas.length,
    semContagem, semExplicacao, semFoto,
    mensagem: !itens.length ? 'O inventário não tem itens.' : faltas.length ? `Falta: ${faltas.join(' e ')}.` : '',
  };
}

/** Itens que a etapa atual ainda precisa decidir. Só diferença precisa de decisão. */
export function pendentesDeDecisao(itens: ItemRegra[], etapa: Etapa): ItemRegra[] {
  if (etapa === 'com_chefe') return itens.filter((i) => divergente(i) && !i.decisao_chefe);
  if (etapa === 'com_sistema') return itens.filter((i) => divergente(i) && i.decisao_chefe === 'aprovado' && !i.decisao_sistema);
  return [];
}

export function decisaoDaEtapa(i: ItemRegra, etapa: Etapa): Decisao | null {
  if (etapa === 'com_chefe') return i.decisao_chefe ?? null;
  if (etapa === 'com_sistema') return i.decisao_sistema ?? null;
  return null;
}

/** Itens que vão para a Omie: diferença aprovada pelos dois e ainda não aplicada. */
export function aplicaveis(itens: ItemRegra[]): ItemRegra[] {
  // máquina em demonstração nunca corrige a Omie (o saldo 0 lá está certo enquanto ela está fora)
  return itens.filter((i) => !ehDemo(i) && divergente(i) && i.decisao_chefe === 'aprovado' && i.decisao_sistema === 'aprovado' && !i.ajuste_codigo);
}

/**
 * Para onde vai a rodada quando a pessoa da vez conclui a etapa.
 * Algum item devolvido para recontar → volta para a contagem (só esses itens reabrem).
 */
export function destinoAoConcluir(itens: ItemRegra[], etapa: Etapa): { ok: boolean; proxima?: Etapa; recontar: number; mensagem?: string } {
  if (etapa !== 'com_chefe' && etapa !== 'com_sistema') return { ok: false, recontar: 0, mensagem: 'Esta etapa não tem aprovação.' };
  const pend = pendentesDeDecisao(itens, etapa).length;
  if (pend) return { ok: false, recontar: 0, mensagem: `Falta decidir ${pend} ${pend === 1 ? 'item' : 'itens'}.` };
  const recontar = itens.filter((i) => decisaoDaEtapa(i, etapa) === 'recontar').length;
  if (recontar) return { ok: true, proxima: 'contando', recontar };
  if (etapa === 'com_chefe') return { ok: true, proxima: 'com_sistema', recontar: 0 };
  return { ok: true, proxima: aplicaveis(itens).length ? 'aplicando' : 'aplicada', recontar: 0 };
}

/** Divide em lotes de até `tamanho` (o ajuste da Omie aceita 10 por vez). */
export function lotes<T>(itens: T[], tamanho = 10): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) out.push(itens.slice(i, i + tamanho));
  return out;
}

export interface Resumo {
  total: number; contados: number; divergentes: number;
  sobras: number; faltas: number;
  valorSobra: number; valorFalta: number; valorLiquido: number;
  aprovados: number; recusados: number; aplicados: number;
  /** máquinas em demonstração no inventário / quantas não estavam no cliente */
  demos: number; demosForaDoCliente: number;
}
export function resumo(itens: ItemRegra[]): Resumo {
  const r: Resumo = { total: itens.length, contados: 0, divergentes: 0, sobras: 0, faltas: 0, valorSobra: 0, valorFalta: 0, valorLiquido: 0, aprovados: 0, recusados: 0, aplicados: 0, demos: 0, demosForaDoCliente: 0 };
  for (const i of itens) {
    if (ehDemo(i)) r.demos++;
    if (contado(i)) r.contados++;
    const d = diferenca(i);
    if (d != null && d !== 0) {
      r.divergentes++;
      if (ehDemo(i)) { r.demosForaDoCliente++; continue; } // não é sobra/falta de estoque
      const v = valorDiferenca(i);
      if (d > 0) { r.sobras++; r.valorSobra += v; } else { r.faltas++; r.valorFalta += v; }
      r.valorLiquido += v;
      if (i.decisao_chefe === 'aprovado' && i.decisao_sistema === 'aprovado') r.aprovados++;
      if (i.decisao_chefe === 'recusado' || i.decisao_sistema === 'recusado') r.recusados++;
    }
    if (i.ajuste_codigo) r.aplicados++;
  }
  return r;
}

// ---------------------------------------------------------------------------
// Quem pode o quê
// ---------------------------------------------------------------------------
export interface RodadaPapeis {
  etapa: Etapa;
  responsavel_id: string;
  aprovador1_id: string;
  aprovador2_id: string;
}

export function papeisDe(r: RodadaPapeis, userId: string): Papel[] {
  const p: Papel[] = [];
  if (r.responsavel_id === userId) p.push('responsavel');
  if (r.aprovador1_id === userId) p.push('aprovador1');
  if (r.aprovador2_id === userId) p.push('aprovador2');
  return p;
}

/** Quem está com a "bola" agora. */
export function papelDaVez(etapa: Etapa): Papel | null {
  if (etapa === 'contando') return 'responsavel';
  if (etapa === 'com_chefe') return 'aprovador1';
  if (etapa === 'com_sistema' || etapa === 'aplicada_parcial') return 'aprovador2';
  return null;
}

export function idDaVez(r: RodadaPapeis): string | null {
  const p = papelDaVez(r.etapa);
  if (p === 'responsavel') return r.responsavel_id;
  if (p === 'aprovador1') return r.aprovador1_id;
  if (p === 'aprovador2') return r.aprovador2_id;
  return null;
}

export type AcaoRodada =
  | 'contar' | 'atualizar_saldos' | 'enviar' | 'decidir' | 'concluir_etapa'
  | 'previa_omie' | 'aplicar' | 'cancelar' | 'anexar' | 'locacao';

/**
 * Regra de quem faz cada ação. Admin só cancela e anexa por fora; contar e aprovar
 * são de quem foi designado (como na Solicitação de Compras), e corrigir a Omie
 * é só do aprovador 2 da rodada.
 */
export function podeAcao(acao: AcaoRodada, r: RodadaPapeis, userId: string, isAdmin = false): boolean {
  const papeis = papeisDe(r, userId);
  const vez = papelDaVez(r.etapa);
  switch (acao) {
    case 'contar':
    case 'atualizar_saldos':
    case 'enviar':
      return r.etapa === 'contando' && papeis.includes('responsavel');
    case 'decidir':
    case 'concluir_etapa':
      return (r.etapa === 'com_chefe' || r.etapa === 'com_sistema') && !!vez && papeis.includes(vez);
    case 'previa_omie':
      return (r.etapa === 'com_sistema' || r.etapa === 'aplicada_parcial') && papeis.includes('aprovador2');
    case 'aplicar':
      return (r.etapa === 'aplicando' || r.etapa === 'aplicada_parcial') && papeis.includes('aprovador2');
    case 'cancelar':
      return ['contando', 'com_chefe', 'com_sistema'].includes(r.etapa) && (isAdmin || papeis.includes('aprovador2') || papeis.includes('aprovador1'));
    case 'anexar':
      return ETAPAS_ABERTAS.includes(r.etapa) && (isAdmin || papeis.length > 0);
    case 'locacao': // gravar na Omie a locação achada pela dupla: quem corrige a Omie
      return ['com_sistema', 'aplicando', 'aplicada', 'aplicada_parcial'].includes(r.etapa) && papeis.includes('aprovador2');
    default:
      return false;
  }
}

/** Motivo pronto para o comentário do ajuste na Omie (o ajustarEstoque corta em 240). */
export function motivoOmie(numero: number, nome: string, chefe: string, sistema: string): string {
  return `Inventario ${numeroRodada(numero)} ${nome} - aprovado por ${chefe} e ${sistema}`.replace(/[<>&]/g, ' ');
}

/** Aviso na prévia: o saldo mudou desde a contagem (houve venda/entrada no meio). */
export function saldoMudou(i: ItemRegra, saldoAtual: number): boolean {
  const s = num(i.saldo_na_contagem) ?? 0;
  return Math.abs(saldoAtual - s) > 1e-9;
}

// ---------------------------------------------------------------------------
// Inventário em DUPLA (um conta na prateleira, outro digita no notebook)
// A dupla conta pelo depósito: diz "estou no local X", e a cada peça digita
// código + quantidade. O local achado fica gravado (a locação sai corrigida).
// ---------------------------------------------------------------------------

/** Limites de contagem cega: até aqui a diferença grava direto; acima, pede recontagem. */
export const LIMITE_RECONTAR_QTD = 2;
export const LIMITE_RECONTAR_VALOR = 200;

/** Limite de itens por rodada: o modo dupla conta pelo depósito e aceita o estoque todo das duas empresas. */
export function limiteItens(dupla: boolean): number {
  return dupla ? 6000 : 1500;
}

/** Forma comparável de um código: maiúsculo, sem espaços, sem "RP-" na frente, sem zeros à esquerda. */
export function chaveCodigo(c: string | null | undefined): string {
  let s = String(c ?? '').toUpperCase().replace(/\s+/g, '');
  s = s.replace(/^RP-?/, '');
  if (/^\d+$/.test(s)) s = s.replace(/^0+(?=\d)/, '');
  return s;
}

/** Acha os itens cujo código casa com o digitado (exato primeiro; depois sem RP-/zeros). */
export function acharPorCodigo<T extends { codigo?: string | null }>(itens: T[], digitado: string): T[] {
  const alvo = String(digitado || '').trim().toUpperCase();
  if (!alvo) return [];
  const exatos = itens.filter((i) => String(i.codigo || '').trim().toUpperCase() === alvo);
  if (exatos.length) return exatos;
  const k = chaveCodigo(alvo);
  return k ? itens.filter((i) => chaveCodigo(i.codigo) === k) : [];
}

export interface LocalPos { prat: string; andar: string; caixa: string }

export function textoLocal(l: Partial<LocalPos> | null | undefined): string {
  const p = [l?.prat, l?.andar, l?.caixa].map((x) => String(x ?? '').trim());
  if (!p.some(Boolean)) return '';
  return p.map((x) => x || '—').join(' · ');
}

/** Segmento vazio por último; o resto com números em ordem natural. */
function cmpSegmento(a: string, b: string): number {
  const ae = !a.trim(), be = !b.trim();
  if (ae && be) return 0;
  if (ae) return 1;
  if (be) return -1;
  return a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
}
/** Locação "XXX / 000 / ---" não vale (lixo do cadastro). */
function segValido(v: string): string {
  const s = String(v ?? '').trim();
  return /^0+$/.test(s) || /^x+$/i.test(s) || /^-+$/.test(s) ? '' : s;
}
export function locacaoValida(l: Partial<LocalPos> | null | undefined): LocalPos {
  return { prat: segValido(l?.prat || ''), andar: segValido(l?.andar || ''), caixa: segValido(l?.caixa || '') };
}

/** Ordem de andar pelo depósito: prateleira → andar → caixa → código; sem locação no fim. */
export function cmpLocacao(
  a: { locacao?: Partial<LocalPos> | null; codigo?: string | null },
  b: { locacao?: Partial<LocalPos> | null; codigo?: string | null },
): number {
  const la = locacaoValida(a.locacao), lb = locacaoValida(b.locacao);
  const sa = !textoLocal(la), sb = !textoLocal(lb);
  if (sa !== sb) return sa ? 1 : -1;
  return cmpSegmento(la.prat, lb.prat) || cmpSegmento(la.andar, lb.andar) || cmpSegmento(la.caixa, lb.caixa)
    || String(a.codigo || '').localeCompare(String(b.codigo || ''), 'pt-BR', { numeric: true });
}

export interface LocalAchado extends LocalPos { qtd: number; por?: string; em?: string }

/** Soma das quantidades achadas nos vários locais. */
export function totalAchado(locais: LocalAchado[] | null | undefined): number {
  return Math.round((locais || []).reduce((s, l) => s + (Number(l.qtd) || 0), 0) * 1e6) / 1e6;
}

/** Onde a peça deve ficar cadastrada: o local onde se achou mais (empate = o primeiro). */
export function localPrincipal(locais: LocalAchado[] | null | undefined): LocalPos | null {
  let melhor: LocalAchado | null = null;
  for (const l of locais || []) {
    if (!textoLocal(l) || !(Number(l.qtd) > 0)) continue;
    if (!melhor || Number(l.qtd) > Number(melhor.qtd)) melhor = l;
  }
  return melhor ? { prat: melhor.prat, andar: melhor.andar, caixa: melhor.caixa } : null;
}

/** A locação cadastrada é diferente da achada? (para oferecer atualizar na Omie) */
export function locacaoMudou(cadastro: Partial<LocalPos> | null | undefined, achado: LocalPos | null): boolean {
  if (!achado) return false;
  const a = locacaoValida(cadastro);
  const n = (s: string) => s.trim().toUpperCase().replace(/^0+(?=\d)/, '');
  return n(a.prat) !== n(achado.prat) || n(a.andar) !== n(achado.andar) || n(a.caixa) !== n(achado.caixa);
}

/**
 * Contagem cega: a diferença é alta o bastante para pedir que contem de novo antes de revelar o saldo?
 * Alta = passa do limite em quantidade OU em R$ (pelo custo médio).
 */
export function precisaRecontar(p: { contado: number; saldo: number; cmc?: number | null; limiteQtd?: number | null; limiteValor?: number | null }): boolean {
  const dif = Math.abs(Number(p.contado) - Number(p.saldo));
  if (!(dif > 1e-9)) return false;
  const lq = p.limiteQtd ?? LIMITE_RECONTAR_QTD;
  const lv = p.limiteValor ?? LIMITE_RECONTAR_VALOR;
  return dif > lq || dif * (Number(p.cmc) || 0) > lv;
}

// ---------------------------------------------------------------------------
// Contagem em PARTES: cada notebook tem a sua lista de leituras; no fim o
// responsável UNIFICA (soma por peça) e sai o relatório NOVA × CASTRO.
// ---------------------------------------------------------------------------

export interface LeituraRegra {
  id?: number; item_id: string; parte_id: string; prat?: string | null; andar?: string | null; caixa?: string | null;
  qtd: number; saldo_omie?: number | null; cmc?: number | null; em?: string | null; desfeita_em?: string | null;
}
export interface Unificado {
  qtd: number; locais: LocalAchado[]; saldo: number | null; cmc: number | null; partes: string[]; ultimaEm: string | null;
}

/** Soma as leituras válidas de cada peça (todas as partes). Saldo/CMC = os da leitura mais recente. */
export function unificarLeituras(leituras: LeituraRegra[], nomeParte: (id: string) => string = (id) => id): Map<string, Unificado> {
  const out = new Map<string, Unificado>();
  const ordenadas = leituras.filter((l) => !l.desfeita_em).sort((a, b) => String(a.em || '').localeCompare(String(b.em || '')) || (Number(a.id) || 0) - (Number(b.id) || 0));
  for (const l of ordenadas) {
    const u = out.get(l.item_id) || { qtd: 0, locais: [], saldo: null, cmc: null, partes: [], ultimaEm: null };
    const qtd = Number(l.qtd) || 0;
    u.qtd = Math.round((u.qtd + qtd) * 1e6) / 1e6;
    const parte = nomeParte(l.parte_id);
    const loc = { prat: String(l.prat || ''), andar: String(l.andar || ''), caixa: String(l.caixa || '') };
    const ja = u.locais.find((x) => textoLocal(x) === textoLocal(loc) && x.por === parte);
    if (ja) ja.qtd = Math.round((Number(ja.qtd) + qtd) * 1e6) / 1e6;
    else u.locais.push({ ...loc, qtd, por: parte, em: l.em || undefined });
    if (!u.partes.includes(parte)) u.partes.push(parte);
    if (l.saldo_omie != null) u.saldo = Number(l.saldo_omie);
    if (l.cmc != null && Number(l.cmc) > 0) u.cmc = Number(l.cmc);
    u.ultimaEm = l.em || u.ultimaEm;
    out.set(l.item_id, u);
  }
  return out;
}

/**
 * Possível contagem DOBRADA: a mesma peça lida no MESMO local por duas partes diferentes
 * (dois notebooks passaram na mesma prateleira). Local vazio não conta.
 */
export function contagemDobrada(leituras: LeituraRegra[]): { item_id: string; local: string; partes: string[]; qtds: number[] }[] {
  const grupos = new Map<string, { item_id: string; local: string; porParte: Map<string, number> }>();
  for (const l of leituras) {
    if (l.desfeita_em) continue;
    const local = textoLocal({ prat: l.prat || '', andar: l.andar || '', caixa: l.caixa || '' });
    if (!local) continue;
    const k = `${l.item_id}|${local.toUpperCase()}`;
    const g = grupos.get(k) || { item_id: l.item_id, local, porParte: new Map<string, number>() };
    g.porParte.set(l.parte_id, (g.porParte.get(l.parte_id) || 0) + (Number(l.qtd) || 0));
    grupos.set(k, g);
  }
  return [...grupos.values()].filter((g) => g.porParte.size > 1)
    .map((g) => ({ item_id: g.item_id, local: g.local, partes: [...g.porParte.keys()], qtds: [...g.porParte.values()] }));
}

/** Às cegas, depois de unificar: a peça tem diferença alta e ainda não foi recontada? */
export function pedeRecontagem(
  i: { qtd_contada: number | null; saldo_na_contagem: number | null; cmc?: number | null; qtd_contagem1?: number | null; origem?: string | null },
  o: { cego: boolean; unificada: boolean; limiteQtd?: number | null; limiteValor?: number | null },
): boolean {
  if (!o.cego || !o.unificada || i.origem === 'demo' || i.qtd_contada == null || i.qtd_contagem1 != null) return false;
  return precisaRecontar({ contado: Number(i.qtd_contada), saldo: Number(i.saldo_na_contagem ?? 0), cmc: i.cmc, limiteQtd: o.limiteQtd, limiteValor: o.limiteValor });
}

export type SituacaoCruzada = 'ok' | 'outra_empresa' | 'compensa_parte' | 'sobra' | 'falta' | 'nao_contada';
export const SITUACAO_CRUZADA: Record<SituacaoCruzada, string> = {
  ok: 'Bate',
  outra_empresa: 'Está na outra empresa',
  compensa_parte: 'Parte está na outra empresa',
  sobra: 'Sobra',
  falta: 'Falta',
  nao_contada: 'Não contada',
};
export interface LadoCruzado { itemId: string; codigo: string | null; sistema: number; contado: number | null; dif: number | null; cmc: number }
export interface LinhaCruzada {
  chave: string; codigo: string; descricao: string | null;
  nova: LadoCruzado | null; castro: LadoCruzado | null;
  sistema: number; contado: number | null; dif: number | null; valorDif: number; situacao: SituacaoCruzada;
  /** cadastrada nas duas empresas? */
  duas: boolean;
}

/**
 * Cruza as duas empresas pelo código (com/sem RP-, sem zeros): sistema e contagem de cada uma,
 * total físico × total do sistema. "Está na outra empresa" = falta numa e sobra na outra na
 * mesma quantidade (a peça é a mesma, foi lançada na empresa errada).
 */
export function cruzarEmpresas(itens: {
  id: string; conta: string; codigo?: string | null; descricao?: string | null; origem?: string | null;
  saldo_na_contagem: number | null; saldo_abertura?: number | null; qtd_contada: number | null; cmc?: number | null;
}[]): LinhaCruzada[] {
  const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
  const grupos = new Map<string, LinhaCruzada>();
  for (const i of itens) {
    if (i.origem === 'demo') continue;
    const chave = chaveCodigo(i.codigo) || `#${i.id}`;
    const g = grupos.get(chave) || { chave, codigo: String(i.codigo || ''), descricao: i.descricao ?? null, nova: null, castro: null, sistema: 0, contado: null, dif: null, valorDif: 0, situacao: 'ok' as SituacaoCruzada, duas: false };
    const sistema = Number((i.qtd_contada != null ? i.saldo_na_contagem : i.saldo_abertura) ?? i.saldo_abertura ?? 0) || 0;
    const contado = i.qtd_contada == null ? null : Number(i.qtd_contada);
    const lado: LadoCruzado = { itemId: i.id, codigo: i.codigo ?? null, sistema, contado, dif: contado == null ? null : r6(contado - sistema), cmc: Number(i.cmc) || 0 };
    if (String(i.conta).toUpperCase() === 'CASTRO') g.castro = lado; else g.nova = lado;
    if (!g.descricao && i.descricao) g.descricao = i.descricao;
    grupos.set(chave, g);
  }
  for (const g of grupos.values()) {
    const lados = [g.nova, g.castro].filter(Boolean) as LadoCruzado[];
    g.duas = lados.length === 2;
    g.sistema = r6(lados.reduce((s, l) => s + l.sistema, 0));
    const contados = lados.filter((l) => l.contado != null);
    g.contado = contados.length ? r6(contados.reduce((s, l) => s + (l.contado as number), 0)) : null;
    // lado sem contagem vale como "contado 0"? Não: total só compara quando os lados existentes foram contados
    const completo = contados.length === lados.length;
    g.dif = completo && g.contado != null ? r6(g.contado - g.sistema) : null;
    g.valorDif = r6(contados.reduce((s, l) => s + (l.dif || 0) * l.cmc, 0));
    if (!completo) g.situacao = 'nao_contada';
    else {
      const dn = g.nova?.dif || 0, dc = g.castro?.dif || 0;
      const opostas = g.duas && ((dn > 0 && dc < 0) || (dn < 0 && dc > 0));
      if (Math.abs(dn) < 1e-9 && Math.abs(dc) < 1e-9) g.situacao = 'ok';
      else if (opostas && Math.abs(g.dif as number) < 1e-9) g.situacao = 'outra_empresa';
      else if (opostas) g.situacao = 'compensa_parte';
      else g.situacao = (g.dif as number) > 0 ? 'sobra' : 'falta';
    }
  }
  return [...grupos.values()].sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }));
}

/** Totais do relatório cruzado (R$ pelo custo médio de cada empresa). */
export function totaisCruzados(linhas: LinhaCruzada[]) {
  const t = { codigos: linhas.length, duas: 0, porSituacao: {} as Record<SituacaoCruzada, number>, valorSobra: 0, valorFalta: 0,
    sistemaNova: 0, contadoNova: 0, sistemaCastro: 0, contadoCastro: 0 };
  for (const k of Object.keys(SITUACAO_CRUZADA) as SituacaoCruzada[]) t.porSituacao[k] = 0;
  for (const l of linhas) {
    t.porSituacao[l.situacao]++;
    if (l.duas) t.duas++;
    for (const lado of [l.nova, l.castro]) {
      if (!lado || lado.dif == null) continue;
      const v = lado.dif * lado.cmc;
      if (v > 0) t.valorSobra += v; else t.valorFalta += -v;
    }
    if (l.nova) { t.sistemaNova += l.nova.sistema * l.nova.cmc; t.contadoNova += (l.nova.contado ?? 0) * l.nova.cmc; }
    if (l.castro) { t.sistemaCastro += l.castro.sistema * l.castro.cmc; t.contadoCastro += (l.castro.contado ?? 0) * l.castro.cmc; }
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { ...t, valorSobra: r2(t.valorSobra), valorFalta: r2(t.valorFalta), sistemaNova: r2(t.sistemaNova), contadoNova: r2(t.contadoNova), sistemaCastro: r2(t.sistemaCastro), contadoCastro: r2(t.contadoCastro) };
}
