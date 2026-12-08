// Regras PURAS das horas trabalhadas pelo técnico (Dashboard de Vendas →
// histórico de Serviços → "Horas: trabalhadas × faturadas").
//
// Fonte: relatório do app do técnico (Ordem_Servico_Tecnicos), até 3 dias por
// OS, cada um com data + hora de início e fim. As horas ficam com QUEM FEZ O
// RELATÓRIO (TecResp1) — decisão do usuário: o relatório não registra horas do
// 2º técnico, e dividir seria chute.
//   horas do dia = fim − início; sem os horários, o total do relatório
//   (TotalHora, "2h40m") é dividido igualmente entre os dias informados.

/** Total de horas como vem no relatório ("2h40m", "2h", "40m", "2:40" ou número) → horas decimais. */
export function parseHoras(v: unknown): number {
  const s = String(v ?? '').trim();
  if (!s) return 0;
  const hm = s.match(/(\d+)\s*h(?:\s*(\d+)\s*m?)?/i);
  if (hm) return Math.round((Number(hm[1]) + Number(hm[2] || 0) / 60) * 100) / 100;
  const soM = s.match(/^(\d+)\s*m(?:in)?$/i);
  if (soM) return Math.round((Number(soM[1]) / 60) * 100) / 100;
  const hhmm = s.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) return Math.round((Number(hhmm[1]) + Number(hhmm[2]) / 60) * 100) / 100;
  const n = parseFloat(s.replace(',', '.'));
  return isFinite(n) ? n : 0;
}

/** 'HH:MM' → minutos; null se inválido. */
function minutos(h: unknown): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(h ?? '').trim());
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return v >= 0 && v <= 24 * 60 ? v : null;
}

/** 'YYYY-MM-DD…' ou 'DD/MM/YYYY' → 'YYYY-MM-DD'; null se inválido. */
export function dataIso(v: unknown): string | null {
  const s = String(v ?? '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

/** Une grafias do mesmo técnico ("DANILO DE SOUZA", " Danilo  de souza") → "Danilo de Souza". */
export function normalizarTecnico(nome: unknown): string {
  const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
  const s = String(nome ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!s) return '';
  return s.split(' ').map((p, i) => (i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ');
}

export interface RelatorioTecnico {
  Ordem_Servico?: string | null;
  TecResp1?: string | null;
  DataInicio?: string | null; InicioHora?: string | null; FinalHora?: string | null;
  DataInicio2?: string | null; InicioHora2?: string | null; FinalHora2?: string | null;
  DataInicio3?: string | null; InicioHora3?: string | null; FinaHora3?: string | null; // "FinaHora3" é o nome real da coluna
  TotalHora?: string | number | null;
  /** json com todos os dias; desde 08/12/2026 traz a pausa do almoço (pausaInicio/pausaFim) de cada dia */
  DiasExecucao?: unknown;
}

export interface DiaTrabalhado { os: string; data: string; tecnico: string; horas: number }

/** minutos de almoço do dia `i` (mesma ordem das colunas), lidos do DiasExecucao; 0 se não tem */
export function pausaMinutosDoDia(diasExecucao: unknown, i: number, ini: number, fim: number): number {
  let json = diasExecucao;
  if (typeof json === 'string') { try { json = JSON.parse(json); } catch { return 0; } }
  if (!Array.isArray(json)) return 0;
  const d = json[i] as { pausaInicio?: unknown; pausaFim?: unknown; semPausa?: unknown } | undefined;
  if (!d || d.semPausa) return 0;
  return almocoDentroDoServico(ini, fim, minutos(d.pausaInicio), minutos(d.pausaFim));
}

/** Minutos do almoço que caíram DENTRO do serviço (José, 08/12/2026: às vezes almoça depois do serviço;
 *  a parte fora não desconta). `ini`/`fim` em minutos do dia (`fim` passa de 1440 quando vira a meia-noite).
 *  Volta antes da saída só vale no dia que passa da meia-noite. Mesma conta do app (NT_Mecanicos
 *  src/lib/diasRelatorio.ts → pausaDoDia): mudar os dois juntos. */
export function almocoDentroDoServico(ini: number, fim: number, pi: number | null, pf: number | null): number {
  if (pi == null || pf == null) return 0;
  const DIA = 24 * 60;
  const dur = (pf - pi + DIA) % DIA;
  if (dur === 0 || (pf < pi && fim <= DIA)) return 0;
  const total = fim - ini;
  const s = (pi - ini + DIA) % DIA; // saída contada a partir do início
  const dentro = (a: number) => Math.max(0, Math.min(a + dur, total) - Math.max(a, 0));
  return Math.max(dentro(s), dentro(s - DIA));
}

/** Minutos trabalhados num dia do relatório (fim − início − almoço). null sem horário válido.
 *  Fim antes do início = passou da meia-noite (o app só deixa enviar assim com confirmação). */
export function minutosTrabalhadosDia(d: { horaInicio?: string; horaFim?: string; pausaInicio?: string; pausaFim?: string; semPausa?: boolean }): number | null {
  const ini = minutos(d.horaInicio), fimBruto = minutos(d.horaFim);
  if (ini == null || fimBruto == null) return null;
  const fim = fimBruto <= ini ? fimBruto + 24 * 60 : fimBruto;
  const pausa = d.semPausa ? 0 : almocoDentroDoServico(ini, fim, minutos(d.pausaInicio), minutos(d.pausaFim));
  return fim - ini - pausa;
}

/** Dias trabalhados de um relatório (até 3), com as horas de cada um. */
export function diasDoRelatorio(r: RelatorioTecnico): DiaTrabalhado[] {
  const slots = [
    [r.DataInicio, r.InicioHora, r.FinalHora],
    [r.DataInicio2, r.InicioHora2, r.FinalHora2],
    [r.DataInicio3, r.InicioHora3, r.FinaHora3],
  ] as const;
  const tecnico = normalizarTecnico(r.TecResp1) || 'Sem técnico';
  const os = String(r.Ordem_Servico || '');
  const dias = slots
    .map(([d, i, f], idx) => {
      const data = dataIso(d);
      if (!data) return null;
      const ini = minutos(i), fim = minutos(f);
      const horas = ini != null && fim != null && fim > ini ? (fim - ini - pausaMinutosDoDia(r.DiasExecucao, idx, ini, fim)) / 60 : null;
      return { data, horas };
    })
    .filter((x): x is { data: string; horas: number | null } => x != null);
  if (dias.length === 0) return [];
  // Dia sem horário válido: reparte o que sobrar do total do relatório.
  const total = parseHoras(r.TotalHora);
  const comHora = dias.reduce((s, d) => s + (d.horas ?? 0), 0);
  const semHora = dias.filter((d) => d.horas == null).length;
  const resto = semHora > 0 ? Math.max(0, total - comHora) / semHora : 0;
  return dias.map((d) => ({ os, data: d.data, tecnico, horas: Math.round((d.horas ?? resto) * 100) / 100 }));
}

/** Colunas do relatório do técnico SEM fotos e assinaturas. As assinaturas antigas estão em base64 dentro da
 *  linha (até 7 MB cada): `select('*')` em Ordem_Servico_Tecnicos baixa tudo isso sem usar (10/11/2026). */
export const COLUNAS_RELATORIO_LEVE =
  'IdOs, Ordem_Servico, Status, TecResp1, TecResp2, Modelo, TipoServico, Motivo, ServicoRealizado, TotalHora, TotalKm, ' +
  'DataInicio, InicioHora, FinalHora, InicioKm, FinalKm, DataInicio2, InicioHora2, FinalHora2, InicioKm2, FinalKm2, ' +
  'DataInicio3, InicioHora3, FinaHora3, InicioKm3, FinalKm3, DiasExecucao';
