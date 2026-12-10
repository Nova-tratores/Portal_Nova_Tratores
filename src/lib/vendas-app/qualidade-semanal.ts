// Relatório semanal de QUALIDADE DAS VISITAS para o supervisor (José, 10/12/2026:
// "o relatório do Matheus passa a sair toda segunda por e-mail"). Regras puras:
// indicadores por vendedor, negócios parados/vencidos e o HTML do e-mail.
// Mesma régua do app (regras-visita.ts = cópia de vendas-pwa/src/lib/regrasVisita.js).
import {
  semRetornoJustificado, semOportunidadeJustificada, passosConcretos, implementoGenerico, indicaInteresse, citaOutraPessoa,
} from './regras-visita';

export const STATUS_ABERTOS = ['prospeccao', 'andamento', 'solicitacao_proposta', 'apresentacao_proposta', 'contorno_objecoes'];
export const DIAS_PARADO = 15;
const ROTULO: Record<string, string> = {
  prospeccao: 'Prospecção', andamento: 'Andamento', solicitacao_proposta: 'Solicitação da Proposta',
  apresentacao_proposta: 'Apresentação da Proposta', contorno_objecoes: 'Contorno de Objeções',
};

export interface VisitaQ {
  id: number; vendedor_id: number | null; propriedade_id: number | null; data_visita: string; tipo?: string | null;
  resumo?: string | null; proximos_passos?: string | null; data_proximo_contato?: string | null; negocio_id?: number | null;
  pessoa_ids?: number[] | null; maquina_ids?: number[] | null; local_tipo?: string | null;
}
export interface NegocioQ {
  id: number; vendedor_id: number | null; propriedade_id: number | null; status: string; valor?: number | null;
  data_fechamento_prevista?: string | null; updated_at?: string | null; created_at?: string | null;
  maquina_familia?: string | null; maquina_marca?: string | null; maquina_modelo?: string | null;
}
export interface MissoesQ { abertas: number; concluidasNaSemana: number }

export interface NegocioParado { negocio: NegocioQ; vencido: boolean; diasParado: number; motivo: string }

const diasEntre = (iso: string, hoje: string) => Math.floor((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(iso)) / 86400000);
const dataBR = (d: string) => d.slice(0, 10).split('-').reverse().join('/');

/** Negócio aberto com o fechamento vencido ou sem mexer há 15+ dias (mesma regra da cobrança do app). */
export function negociosParados(negocios: NegocioQ[], hoje: string): NegocioParado[] {
  return negocios
    .filter((n) => STATUS_ABERTOS.includes(n.status))
    .map((n) => {
      const fech = String(n.data_fechamento_prevista || '').slice(0, 10);
      const vencido = !!fech && fech < hoje;
      const base = n.updated_at || n.created_at;
      const diasParado = base ? diasEntre(base, hoje) : 0;
      const motivos = [];
      if (vencido) motivos.push(`fechamento previsto para ${dataBR(fech)} já passou`);
      if (diasParado >= DIAS_PARADO) motivos.push(`sem atualização há ${diasParado} dias`);
      return { negocio: n, vencido, diasParado, motivo: motivos.join(' · ') };
    })
    .filter((x) => x.motivo)
    .sort((a, b) => Number(b.vencido) - Number(a.vencido) || b.diasParado - a.diasParado);
}

export interface Indicadores {
  visitas: number; presenciais: number;
  comMaquina: number; comData: number; semRetornoVago: number; passoVago: number;
  interesseSemNegocio: number; implementoGenerico: number; pessoaCitadaFaltando: number;
}
export interface Oportunidade { id: number; data: string; propriedadeId: number | null; trecho: string }

const fora = (v: VisitaQ) => !!v.local_tipo && v.local_tipo !== 'propriedade';

/** Trecho do resumo em volta do sinal de interesse (para a lista do e-mail). */
function trecho(resumo: string, max = 160) {
  const r = resumo.replace(/\s+/g, ' ').trim();
  return r.length > max ? `${r.slice(0, max)}…` : r;
}

export function indicadores(visitas: VisitaQ[]): { ind: Indicadores; oportunidades: Oportunidade[] } {
  const ind: Indicadores = { visitas: visitas.length, presenciais: 0, comMaquina: 0, comData: 0, semRetornoVago: 0, passoVago: 0, interesseSemNegocio: 0, implementoGenerico: 0, pessoaCitadaFaltando: 0 };
  const oportunidades: Oportunidade[] = [];
  for (const v of visitas) {
    const passos = v.proximos_passos || '';
    const resumo = v.resumo || '';
    if (v.tipo === 'presencial') ind.presenciais++;
    if ((v.maquina_ids || []).length || fora(v)) ind.comMaquina++;
    if (v.data_proximo_contato) ind.comData++;
    if (/^\s*sem retorno:/im.test(passos) && !semRetornoJustificado(passos)) ind.semRetornoVago++;
    if (!passosConcretos(passos)) ind.passoVago++;
    if (implementoGenerico(resumo)) ind.implementoGenerico++;
    if (citaOutraPessoa(resumo) && (v.pessoa_ids || []).length < 2) ind.pessoaCitadaFaltando++;
    if (indicaInteresse(resumo, passos) && !v.negocio_id && !semOportunidadeJustificada(passos)) {
      ind.interesseSemNegocio++;
      oportunidades.push({ id: v.id, data: v.data_visita.slice(0, 10), propriedadeId: v.propriedade_id, trecho: trecho(resumo) });
    }
  }
  oportunidades.sort((a, b) => b.data.localeCompare(a.data));
  return { ind, oportunidades };
}

/** Metas do relatório: o que fica marcado em amarelo quando não é atingido. */
export function foraDaMeta(ind: Indicadores) {
  const pct = (n: number) => (ind.visitas ? (100 * n) / ind.visitas : 100);
  return {
    comMaquina: pct(ind.comMaquina) < 80,
    comData: pct(ind.comData) < 80,
    semRetornoVago: ind.semRetornoVago > 0,
    passoVago: ind.passoVago > 0,
    interesseSemNegocio: ind.interesseSemNegocio > 0,
    implementoGenerico: ind.implementoGenerico > 0,
    pessoaCitadaFaltando: ind.pessoaCitadaFaltando > 0,
  };
}

// ─── E-mail ────────────────────────────────────────────────────────────────────
export interface BlocoVendedor {
  nome: string;
  ind: Indicadores;
  oportunidades: Oportunidade[];
  parados: NegocioParado[];
  negociosAbertos: number;
  missoes: MissoesQ;
}

// Estilos do HTML do E-MAIL: programa de e-mail não lê as variáveis do portal (var(--c-*), rem),
// por isso cor e tamanho fixos aqui, num lugar só.
const E = {
  grifoRuim: 'background:#fde047;color:#991b1b;font-weight:bold;padding:0 4px', // estilo-ok: HTML de e-mail não lê var()
  grifoBom: 'color:#15803d;font-weight:bold', // estilo-ok: HTML de e-mail não lê var()
  td: 'padding:6px 8px;border-bottom:1px solid #e5e7eb', // estilo-ok: HTML de e-mail não lê var()
  tabela: 'border-collapse:collapse;width:100%;font-size:13px;margin:6px 0 10px', // estilo-ok: HTML de e-mail não lê var()
  cabec: 'background:#f3f4f6', // estilo-ok: HTML de e-mail não lê var()
  meta: 'text-align:center;color:#6b7280', // estilo-ok: HTML de e-mail não lê var()
  cartao: 'border:1px solid #e5e7eb;border-left:4px solid #b91c1c;border-radius:8px;padding:10px 14px;margin:14px 0', // estilo-ok: HTML de e-mail não lê var()
  nome: 'margin:0 0 4px;font-size:16px', // estilo-ok: HTML de e-mail não lê var()
  corpo: 'font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111827;max-width:760px', // estilo-ok: HTML de e-mail não lê var()
  titulo: 'margin:0 0 2px;color:#b91c1c', // estilo-ok: HTML de e-mail não lê var()
  sub: 'margin:0 0 8px;color:#4b5563', // estilo-ok: HTML de e-mail não lê var()
  rodape: 'font-size:12px;color:#6b7280', // estilo-ok: HTML de e-mail não lê var()
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const grifo = (t: string, ruim: boolean) => (ruim
  ? `<span style="${E.grifoRuim}">${t}</span>`
  : `<span style="${E.grifoBom}">${t}</span>`);
const reais = (v: number | null | undefined) => (v ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '');

export function htmlRelatorio(blocos: BlocoVendedor[], periodo: { de: string; ate: string }, nomeProp: (id: number | null) => string, link: string): string {
  const tdl = E.td;
  const partes = blocos.map((b) => {
    const m = foraDaMeta(b.ind);
    const n = b.ind.visitas;
    const pct = (x: number) => (n ? `${Math.round((100 * x) / n)}%` : '—');
    const linhas: [string, string, string, boolean][] = [
      ['Visitas registradas', `${n} (${b.ind.presenciais} presenciais)`, '—', false],
      ['Com a frota do cliente marcada', pct(b.ind.comMaquina), '≥ 80%', m.comMaquina],
      ['Com data de retorno', pct(b.ind.comData), '≥ 80%', m.comData],
      ['"Sem retorno" com motivo vago', String(b.ind.semRetornoVago), '0', m.semRetornoVago],
      ['Próximo passo vago ("vamos conversar")', String(b.ind.passoVago), '0', m.passoVago],
      ['Interesse no resumo sem negócio', String(b.ind.interesseSemNegocio), '0', m.interesseSemNegocio],
      ['"Implemento" sem dizer qual', String(b.ind.implementoGenerico), '0', m.implementoGenerico],
      ['Cita outra pessoa e só marcou 1', String(b.ind.pessoaCitadaFaltando), '0', m.pessoaCitadaFaltando],
      ['Negócios abertos / parados ou vencidos', `${b.negociosAbertos} / ${b.parados.length}`, '0 parados', b.parados.length > 0],
      ['Missões abertas / concluídas na semana', `${b.missoes.abertas} / ${b.missoes.concluidasNaSemana}`, '10 por semana', b.missoes.concluidasNaSemana < 10 && b.missoes.abertas > 0],
    ];
    const tabela = `<table style="${E.tabela}">
      <tr style="${E.cabec}"><th style="${tdl};text-align:left">Indicador</th><th style="${tdl}">Semana</th><th style="${tdl}">Meta</th></tr>
      ${linhas.map(([r, v, meta, ruim]) => `<tr><td style="${tdl}">${esc(r)}</td><td style="${tdl};text-align:center">${meta === '—' ? esc(v) : grifo(esc(v), ruim)}</td><td style="${tdl};${E.meta}">${esc(meta)}</td></tr>`).join('')}
    </table>`;
    const parados = b.parados.length ? `<p style="margin:8px 0 4px"><b>Negócios parados ou vencidos</b></p><ul style="margin:0 0 8px;padding-left:18px">${b.parados.map((p) => `<li>${esc(nomeProp(p.negocio.propriedade_id))} — ${esc([p.negocio.maquina_familia, p.negocio.maquina_marca, p.negocio.maquina_modelo].filter(Boolean).join(' ') || 'sem máquina')}${p.negocio.valor ? ` · ${reais(p.negocio.valor)}` : ''} · ${esc(ROTULO[p.negocio.status] || p.negocio.status)}: ${grifo(esc(p.motivo), true)}</li>`).join('')}</ul>` : '';
    const ops = b.oportunidades.length ? `<p style="margin:8px 0 4px"><b>Interesse sem negócio (${b.oportunidades.length})</b></p><ul style="margin:0 0 8px;padding-left:18px">${b.oportunidades.slice(0, 12).map((o) => `<li><b>${dataBR(o.data)}</b> · ${esc(nomeProp(o.propriedadeId))}: <i>“${esc(o.trecho)}”</i></li>`).join('')}${b.oportunidades.length > 12 ? `<li>… e mais ${b.oportunidades.length - 12}</li>` : ''}</ul>` : '';
    return `<div style="${E.cartao}">
      <h3 style="${E.nome}">${esc(b.nome)}</h3>${tabela}${parados}${ops}</div>`;
  });
  return `<div style="${E.corpo}">
    <h2 style="${E.titulo}">Qualidade das visitas — ${dataBR(periodo.de)} a ${dataBR(periodo.ate)}</h2>
    <p style="${E.sub}">Visitas registradas no app de vendas. Os valores <span style="${E.grifoRuim}">grifados</span> estão fora da meta.</p>
    ${partes.join('') || '<p>Nenhum vendedor registrou visita nesta semana.</p>'}
    <p style="${E.rodape}">"Vago" = "vamos conversar", "evento", "aguardando" e parecidos. "Interesse" = o resumo diz que o cliente gostou de uma máquina, pediu preço, quer negociar ou comprar.
    Ver no portal: <a href="${esc(link)}">${esc(link)}</a></p></div>`;
}

// ─── Avisos ao supervisor (sino do portal) ─────────────────────────────────────
export interface AlertaFunil { chave: string; vendedorId: number | null; negocio: NegocioQ; motivo: string }

/** Um aviso por negócio vencido (por data prevista) e por negócio parado (a cada 15 dias parado). */
export function alertasFunil(negocios: NegocioQ[], hoje: string): AlertaFunil[] {
  return negociosParados(negocios, hoje).map((p) => {
    const fech = String(p.negocio.data_fechamento_prevista || '').slice(0, 10);
    const chave = p.vencido ? `funil:${p.negocio.id}:vencido:${fech}` : `funil:${p.negocio.id}:parado:${Math.floor(p.diasParado / DIAS_PARADO)}`;
    return { chave, vendedorId: p.negocio.vendedor_id, negocio: p.negocio, motivo: p.motivo };
  });
}
