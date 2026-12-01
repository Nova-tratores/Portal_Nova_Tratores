// Boletins das fábricas — regras PURAS (sem banco, usadas no navegador, no servidor e nos testes).
//
// A Mahindra manda boletins com cabeçalho fixo:
//   Data: 02 de junho de 2022            BPV 009/22
//   Referência: …   Área afetada: …   MODELO: …   DESCRIÇÃO: …
// O texto extraído do PDF vem com espaços no meio das palavras ("202 4", "BPV 00 9/2 2",
// "Pós -Venda"), por isso as regex toleram espaço. Tudo o que sai daqui é RASCUNHO:
// quem confere (José Ortiz, 01/12/2026) corrige antes de publicar.

export type SerieBoletim = 'BPV' | 'BG' | 'BS' | 'OUTRO';
export type TipoBoletim =
  | 'campanha_campo' | 'procedimento' | 'garantia' | 'peca' | 'comercial' | 'treinamento' | 'comunicado';
export type StatusBoletim = 'rascunho' | 'publicado' | 'arquivado';
export type StatusTrator = 'pendente' | 'feito' | 'nao_se_aplica';

export const TIPOS_BOLETIM: { id: TipoBoletim; nome: string; frase: string }[] = [
  { id: 'campanha_campo', nome: 'Campanha de campo', frase: 'Serviço que precisa ser feito nos tratores já vendidos' },
  { id: 'procedimento', nome: 'Procedimento técnico', frase: 'Como fazer um serviço, regulagem ou diagnóstico' },
  { id: 'garantia', nome: 'Regra de garantia', frase: 'Política, prazos, valores e processo de garantia' },
  { id: 'peca', nome: 'Mudança de peça', frase: 'Código novo, intercambialidade, peça alterada' },
  { id: 'comercial', nome: 'Campanha comercial', frase: 'Preço ou desconto de peças com prazo' },
  { id: 'treinamento', nome: 'Treinamento', frase: 'Convite para treinamento da fábrica' },
  { id: 'comunicado', nome: 'Comunicado', frase: 'Aviso geral (inventário, equipe, orientações)' },
];
export const nomeTipo = (t: string) => TIPOS_BOLETIM.find((x) => x.id === t)?.nome || t;

export const SERIES: { id: SerieBoletim; nome: string }[] = [
  { id: 'BPV', nome: 'BPV · Pós-Vendas' },
  { id: 'BG', nome: 'BG · Garantia' },
  { id: 'BS', nome: 'BS · Serviço' },
  { id: 'OUTRO', nome: 'Outro' },
];

export const AREAS = ['Pós-Vendas', 'Serviços', 'Garantias', 'Peças', 'Vendas', 'Marketing', 'Administrativo', 'Compras', 'Rede'] as const;

export const STATUS_TRATOR: { id: StatusTrator; nome: string }[] = [
  { id: 'pendente', nome: 'Pendente' },
  { id: 'feito', nome: 'Feito' },
  { id: 'nao_se_aplica', nome: 'Não se aplica' },
];

// ── utilidades ───────────────────────────────────────────────────────────────

export function semAcento(s: string): string {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** texto guardado para busca: minúsculo, sem acento, espaço único */
export function textoBusca(...partes: (string | null | undefined)[]): string {
  return semAcento(partes.filter(Boolean).join(' ')).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** junta espaços e cola o hífen quebrado ("Pós -Venda" → "Pós-Venda") */
export function limparTexto(s: string): string {
  return String(s || '')
    .replace(/ /g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(\p{L})\s+-\s*(\p{L})/gu, '$1-$2')
    .trim();
}

const MESES: Record<string, number> = {
  jan: 1, janeiro: 1, fev: 2, fevereiro: 2, mar: 3, marco: 3, abr: 4, abril: 4, mai: 5, maio: 5,
  jun: 6, junho: 6, jul: 7, julho: 7, ago: 8, agosto: 8, set: 9, setembro: 9, out: 10, outubro: 10,
  nov: 11, novembro: 11, dez: 12, dezembro: 12,
};

function iso(a: number, m: number, d: number): string | null {
  if (!a || !m || !d || m > 12 || d > 31) return null;
  if (a < 100) a += 2000;
  if (a < 2000 || a > 2100) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "26/dez/22", "23/01/2023", "5/3/24" → ISO */
export function dataCurta(s: string): string | null {
  const m = semAcento(s).toLowerCase().match(/(\d{1,2})\s*\/\s*([a-z]{3,9}|\d{1,2})\s*\/\s*(\d{2,4})/);
  if (!m) return null;
  const mes = /\d/.test(m[2]) ? Number(m[2]) : MESES[m[2]] || MESES[m[2].slice(0, 3)];
  return iso(Number(m[3]), mes, Number(m[1]));
}

// ── número do boletim ────────────────────────────────────────────────────────

export interface NumeroBoletim { serie: SerieBoletim; seq: number; ano: number }

export function formatarNumero(n: NumeroBoletim | null): string | null {
  if (!n) return null;
  return `${n.serie} ${String(n.seq).padStart(3, '0')}/${String(n.ano).slice(-2)}`;
}

function anoCompleto(a: string): number {
  const n = Number(a);
  return n < 100 ? 2000 + n : n;
}

/** número no TEXTO: "BPV 00 9/2 2" · "BG 001 / 2020" · "BPV 001 /2 4" */
export function numeroDoTexto(texto: string): NumeroBoletim | null {
  const re = /\b(BPV|BG|BS)((?:\s*\d){1,4}\s*\/(?:\s*\d){2,4})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const compacto = m[2].replace(/\s+/g, '');
    const p = compacto.match(/^0*(\d{1,3})\/(\d{2}|\d{4})$/);
    if (p && Number(p[1]) > 0) return { serie: m[1] as SerieBoletim, seq: Number(p[1]), ano: anoCompleto(p[2]) };
  }
  return null;
}

/** número no NOME do arquivo: "BPV 001_24 - …" · "BPV0018_21" · "BPV 019 2023 - …" · "BG 001 2020 - …" */
export function numeroDoNome(nome: string): NumeroBoletim | null {
  const m = nome.match(/\b(BPV|BG|BS)\s*0*(\d{1,3})\s*[_\s/-]+\s*(\d{4}|\d{2})(?!\d)/i);
  if (!m || Number(m[2]) === 0) return null;
  return { serie: m[1].toUpperCase() as SerieBoletim, seq: Number(m[2]), ano: anoCompleto(m[3]) };
}

// ── campos do cabeçalho ──────────────────────────────────────────────────────

/** "Data: 02 de janeiro de 202 4" → 2024-01-02 */
export function dataDoTexto(texto: string): string | null {
  const t = semAcento(texto);
  const m = t.match(/Data\s*:\s*(\d{1,2})\s*de\s*([A-Za-z]+)\s*de\s*((?:\s*\d){4})/i);
  if (!m) return null;
  return iso(Number(m[3].replace(/\s+/g, '')), MESES[m[2].toLowerCase()] || 0, Number(m[1]));
}

function campo(texto: string, rotulo: RegExp, ate: RegExp, max = 400): string {
  const ini = texto.search(rotulo);
  if (ini < 0) return '';
  const resto = texto.slice(ini).replace(rotulo, '');
  const fim = resto.search(ate);
  return limparTexto((fim >= 0 ? resto.slice(0, fim) : resto).slice(0, max)).replace(/^[\s:.-]+|[\s.;-]+$/g, '');
}

const R_REF = /Refer[êe]ncia\s*:/i;
const R_AREA = /(?:[ÁA]rea\s*afetada|P[úu]blico\s*Alvo)\s*:/i;
const R_MODELO = /MODELO\s*:/i;
const R_DESC = /DESCRI[ÇC][ÃA]O\s*:/i;

export function areasDoTexto(s: string): string[] {
  const t = semAcento(s).toLowerCase();
  const out = new Set<string>();
  if (/pos[\s-]*vendas?/.test(t)) out.add('Pós-Vendas');
  if (/servi[cç]o/.test(t)) out.add('Serviços');
  if (/garantia/.test(t)) out.add('Garantias');
  if (/pe[cç]as|pecista/.test(t)) out.add('Peças');
  if (/(^|[^s-])\bvendas?\b|comercial/.test(t.replace(/pos[\s-]*vendas?/g, ''))) out.add('Vendas');
  if (/marketing/.test(t)) out.add('Marketing');
  if (/administrativ/.test(t)) out.add('Administrativo');
  if (/compras/.test(t)) out.add('Compras');
  if (/concession|rede\b|demais areas/.test(t)) out.add('Rede');
  return AREAS.filter((a) => out.has(a));
}

// ── modelos ──────────────────────────────────────────────────────────────────

/** Modelos Mahindra que aparecem nos boletins e no controle de revisões (forma única). */
const LINHA_S = ['8000S', '9500S'];
const LINHA_6000 = ['6060', '6065', '6075', '6075E'];

/** "TODOS", "8000 S e 9500 S", "Tratores da linha S", "6060, 6075 IMPORTADOS" → lista única ('*' = todos) */
export function modelosDoTexto(s: string): string[] {
  const t = semAcento(s).toUpperCase();
  if (/\bTODOS\b/.test(t)) return ['*'];
  const out = new Set<string>();
  if (/LINHA\s*["“”']?\s*S\b/.test(t)) LINHA_S.forEach((m) => out.add(m));
  if (/LINHA\s*6000/.test(t)) LINHA_6000.forEach((m) => out.add(m));
  const re = /\b(JIVO\s*2025|JIVO|2025|4530|5050|6060|(?:6065|6075)(?:\s?E\b(?!\s*\d))?|6675\s*F|7095|8000\s*S|9500\s*S|86\s*[-.]?\s*110\s*P?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) out.add(normalizarModelo(m[1]));
  return [...out].filter(Boolean);
}

/** Modelo do controle de revisões (`tratores.Modelo`) na forma única: "6075.0"→6075, "9500 S CAB"→9500S,
 *  "JIVO 2025"→2025, "86.110P CAB"→86-110P, "6075BR"/"60750BR"→6075, "6075 E"→6075E. */
export function normalizarModelo(s: string | number | null | undefined): string {
  let t = semAcento(String(s ?? '')).toUpperCase().trim().replace(/\.0+$/, '');
  t = t.replace(/\b(CAB(INADO)?|PLAT(AFORMADO)?)\b/g, '').replace(/[\s.]+/g, '');
  if (/^(JIVO|JVO)?2025$|^JIVO$/.test(t)) return '2025';
  if (/^86-?110P?$/.test(t)) return '86-110P';
  const br = t.match(/^(\d{4})0?BR$/);
  if (br) return br[1];
  return t;
}

/** o trator (modelo já normalizado) está entre os modelos do boletim? */
export function modeloCasa(modeloTrator: string, modelosBoletim: string[]): boolean {
  if (!modelosBoletim.length) return false;
  if (modelosBoletim.includes('*')) return true;
  const m = normalizarModelo(modeloTrator);
  return modelosBoletim.some((b) => normalizarModelo(b) === m);
}

// ── chassi de corte ──────────────────────────────────────────────────────────

export interface CorteChassi {
  chassi: string;
  /** quais tratores PRECISAM do boletim: os de antes do corte (quase sempre) ou os de depois */
  afetados: 'antes' | 'depois';
  /** o próprio chassi do corte entra? ("até X" = sim; "inferiores a X" = não) */
  inclusivo: boolean;
  trecho: string;
}

/** Acha o chassi de corte no texto: "até o número de série MDI09553EL0001069",
 *  "Chassi/monoblocos inferiores a MDI07502TM0001744", "Monobloco final ...N0001992". */
export function corteDoTexto(texto: string): CorteChassi | null {
  const t = limparTexto(texto);
  const achados: { chassi: string; pos: number }[] = [];
  const re = /\b(MDI\s?[A-Z0-9]{14})\b|final\s*(?:\.{2,}|…)?\s*([A-Z]\d{6,7})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const chassi = (m[1] || m[2]).replace(/\s+/g, '').toUpperCase();
    // chassi de EXEMPLO em formulário ("MDI09524XX0009999") não é corte
    if (/XX|9999$/.test(chassi)) continue;
    achados.push({ chassi, pos: m.index });
  }
  if (!achados.length) return null;
  const freq = new Map<string, number>();
  for (const a of achados) freq.set(a.chassi, (freq.get(a.chassi) || 0) + 1);
  const chassi = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const primeiro = achados.find((a) => a.chassi === chassi)!;
  const antes = semAcento(t.slice(Math.max(0, primeiro.pos - 90), primeiro.pos)).toLowerCase();
  const inclusivo = !/inferior|anterior|antes d/.test(antes);
  return { chassi, afetados: 'antes', inclusivo, trecho: t.slice(Math.max(0, primeiro.pos - 120), primeiro.pos + chassi.length + 40) };
}

/** número de série do fim do chassi (últimos dígitos, até 7) */
function seqDoChassi(c: string): number | null {
  const m = c.match(/(\d{4,7})$/);
  return m ? Number(m[1]) : null;
}

export type SituacaoChassi = 'afetado' | 'fora' | 'conferir';

/** Compara o chassi do trator com o corte. "conferir" = não dá para decidir sozinho
 *  (chassi incompleto, outra linha de numeração). Prefixo de 3 letras diferente = outra origem → fora. */
export function compararChassi(chassiTrator: string, corte: Pick<CorteChassi, 'chassi' | 'afetados' | 'inclusivo'>): { situacao: SituacaoChassi; motivo: string } {
  const t = String(chassiTrator || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const c = String(corte.chassi || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const seqT = seqDoChassi(t), seqC = seqDoChassi(c);
  if (!t || seqT == null || seqC == null) return { situacao: 'conferir', motivo: 'chassi sem número de série legível' };
  if (c.length >= 10) {
    if (t.length < 10) return { situacao: 'conferir', motivo: 'chassi do cadastro incompleto' };
    if (t.slice(0, 3) !== c.slice(0, 3)) return { situacao: 'fora', motivo: `outra origem (${t.slice(0, 3)})` };
    if (t.slice(0, 6) !== c.slice(0, 6)) return { situacao: 'conferir', motivo: `outra linha de numeração (${t.slice(0, 6)})` };
  }
  const afetado = corte.afetados === 'antes'
    ? (corte.inclusivo ? seqT <= seqC : seqT < seqC)
    : (corte.inclusivo ? seqT >= seqC : seqT > seqC);
  return { situacao: afetado ? 'afetado' : 'fora', motivo: afetado ? '' : `${corte.afetados === 'antes' ? 'depois' : 'antes'} do corte` };
}

// ── peças, validade, tipo ────────────────────────────────────────────────────

export function pecasDoTexto(texto: string): string[] {
  const re = /\b((?:RP-)?(?:[A-Z]{1,2}0\d{7,}[A-Z0-9]*(?:-\d)?|0\d{8,}[A-Z0-9]*))\b/g;
  const out = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const c = m[1].toUpperCase();
    if (!c.startsWith('MDI')) out.add(c);
  }
  return [...out].slice(0, 40);
}

/** "Validade da Campanha de 26/dez/22 à 23/jan/23" → 2023-01-23 (a última data do trecho) */
export function validadeDoTexto(texto: string): string | null {
  const t = semAcento(texto);
  const m = t.match(/validade[\s\S]{0,60}/i);
  if (!m) return null;
  const datas = [...m[0].matchAll(/\d{1,2}\s*\/\s*(?:[a-z]{3,9}|\d{1,2})\s*\/\s*\d{2,4}/gi)].map((x) => dataCurta(x[0])).filter(Boolean) as string[];
  return datas.length ? datas[datas.length - 1] : null;
}

export function tipoProvavel(referencia: string, descricao: string, temCorte: boolean): TipoBoletim {
  const r = semAcento(referencia).toLowerCase();
  const d = semAcento(`${referencia} ${descricao}`).toLowerCase();
  if (/campanha de venda|desconto na aquisi|desconto itens/.test(d)) return 'comercial';
  if (/treinamento|rise academy/.test(d)) return 'treinamento';
  if (/inventario|colaborador|quadro informativo/.test(r)) return 'comunicado';
  if (temCorte && /(realizad|instalad|substitu|campo|todos os tratores|mais breve)/.test(d)) return 'campanha_campo';
  if (/garantia|certificado|remessa/.test(r)) return 'garantia';
  if (/codigo|intercambialidade|filtro|novas? (rodas|pesos)|pesos|altera[cç][aã]o do conjunto/.test(r)) return 'peca';
  if (/aplica[cç][aã]o a campo|parte da obriga/.test(d)) return 'campanha_campo';
  return 'procedimento';
}

export function exigeAcao(tipo: TipoBoletim, descricao: string): boolean {
  if (tipo === 'campanha_campo') return true;
  return /obrigat|dever[aá] ser realizad|o mais breve poss|parte da obriga/i.test(semAcento(descricao));
}

// ── leitura completa ─────────────────────────────────────────────────────────

export interface CamposBoletim {
  serie: SerieBoletim;
  numero: string | null;
  data_emissao: string | null;
  referencia: string;
  areas: string[];
  modelos: string[];
  modelos_texto: string;
  descricao: string;
  tipo: TipoBoletim;
  exige_acao: boolean;
  validade_ate: string | null;
  chassi_corte: string | null;
  chassi_afetados: 'antes' | 'depois';
  chassi_inclusivo: boolean;
  chassi_trecho: string | null;
  pecas: string[];
}

/** Lê o boletim pelo texto do PDF (e o nome do arquivo como reserva). */
export function lerBoletim(textoBruto: string, nomeArquivo = ''): CamposBoletim {
  const texto = limparTexto(textoBruto);
  const doTexto = numeroDoTexto(texto), doNome = numeroDoNome(nomeArquivo);
  const data_emissao = dataDoTexto(texto);
  const anoData = data_emissao ? Number(data_emissao.slice(0, 4)) : 0;
  // o PDF às vezes traz o ano errado no número (BPV 002/22 impresso "002/21"): vale o nome se ele bate com a data
  const num = doTexto && doNome && doTexto.ano !== doNome.ano && doNome.ano === anoData ? doNome : doTexto || doNome;
  const referencia = campo(texto, R_REF, new RegExp(`${R_AREA.source}|${R_MODELO.source}|${R_DESC.source}`, 'i'), 300)
    || limparTexto(nomeArquivo.replace(/\.[a-z0-9]+$/i, '').replace(/^.*?\b(?:BPV|BG|BS)\s*0*\d{1,3}\s*[_\s/-]+\s*\d{2,4}\s*[-_]*\s*/i, ''));
  const areaTxt = campo(texto, R_AREA, new RegExp(`${R_MODELO.source}|${R_DESC.source}`, 'i'), 200);
  const modelos_texto = campo(texto, R_MODELO, R_DESC, 250);
  const descricao = campo(texto, R_DESC, /P[óo]s\s*[-–]?\s*vendas?\s*Mahindra do Brasil/i, 1500);
  const corte = corteDoTexto(texto);
  const tipo = tipoProvavel(referencia, descricao || texto.slice(0, 1500), !!corte);
  return {
    serie: num?.serie || 'OUTRO',
    numero: formatarNumero(num),
    data_emissao,
    referencia: referencia.slice(0, 300),
    areas: areasDoTexto(areaTxt),
    modelos: modelosDoTexto(modelos_texto),
    modelos_texto,
    descricao,
    tipo,
    exige_acao: exigeAcao(tipo, descricao),
    validade_ate: validadeDoTexto(texto),
    chassi_corte: corte?.chassi || null,
    chassi_afetados: corte?.afetados || 'antes',
    chassi_inclusivo: corte?.inclusivo ?? true,
    chassi_trecho: corte?.trecho || null,
    pecas: pecasDoTexto(texto),
  };
}

// ── tratores afetados ────────────────────────────────────────────────────────

/** A lista de tratores é só para CAMPANHA DE CAMPO com modelo específico (não "todos").
 *  Procedimento de rotina que "exige ação" (lubrificação, preventiva) não vira campanha trator a trator. */
export const temListaDeTratores = (b: { tipo: string; exige_acao: boolean; modelos: string[] | null }) =>
  b.tipo === 'campanha_campo' && !!b.exige_acao && !!b.modelos?.length && !b.modelos.includes('*');


export interface TratorBase { chassi: string; modelo: string; cliente: string; cidade: string; entrega: string }
export interface TratorAfetado extends TratorBase {
  situacao: SituacaoChassi;
  motivo: string;
}

/** Tratores do controle de revisões que entram no boletim (modelo + corte de chassi). Os "fora" não voltam. */
export function tratoresDoBoletim(
  tratores: TratorBase[],
  b: { modelos: string[]; chassi_corte: string | null; chassi_afetados: 'antes' | 'depois'; chassi_inclusivo: boolean },
): TratorAfetado[] {
  const out: TratorAfetado[] = [];
  const vistos = new Set<string>();
  for (const t of tratores) {
    const chave = t.chassi.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!chave || vistos.has(chave) || !modeloCasa(t.modelo, b.modelos)) continue;
    vistos.add(chave);
    if (!b.chassi_corte) { out.push({ ...t, situacao: 'afetado', motivo: '' }); continue; }
    const r = compararChassi(t.chassi, { chassi: b.chassi_corte, afetados: b.chassi_afetados, inclusivo: b.chassi_inclusivo });
    if (r.situacao !== 'fora') out.push({ ...t, situacao: r.situacao, motivo: r.motivo });
  }
  return out.sort((a, b2) => (a.situacao === b2.situacao ? a.chassi.localeCompare(b2.chassi) : a.situacao === 'afetado' ? -1 : 1));
}

/** "2022-06-02" → "02/06/2022" */
export function dataBR(iso: string | null | undefined): string {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** "DD/MM/YYYY" ou ISO → ISO (datas do `tratores` vêm misturadas) */
export function dataISO(s: string | null | undefined): string {
  const t = String(s || '').trim();
  const br = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  const i = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return i ? i[0] : '';
}
