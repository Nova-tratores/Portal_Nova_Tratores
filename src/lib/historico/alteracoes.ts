// Histórico campo a campo do POS e do PPV (07/12/2026, sql/historico-pos-ppv.sql). PURO: sem banco.
//
// O gatilho grava cada coluna que mudou ("de → para"), venha a mudança de onde vier. Aqui isso vira
// frase e se junta ao log antigo do módulo (logs_ppo / logs_ppv):
//  - mudanças do MESMO instante = uma gravação (uma frase);
//  - quem fez: o servidor grava com a chave de serviço, então o banco não sabe a pessoa → usa o nome
//    do log do módulo mais perto no tempo (até 60 s; o logs_ppv só guarda até o minuto);
//  - a fase já é contada pelo log do módulo ("Mudança para X"): se houver log perto, não repete a fase;
//  - JSON grande vira "(atualizado)"; texto longo é cortado.

export interface LinhaAlteracao {
  em: string; operacao: string; campo: string | null; de: string | null; para: string | null;
  usuario_email: string | null; sistema: boolean;
}
export interface LogComTempo { t: number; usuario: string }
export interface EventoAlteracao { t: number; texto: string; usuario: string }

const JANELA_MS = 60_000;
const BR_OFFSET_H = 3; // America/Sao_Paulo (sem horário de verão)

/** "07/12/2026 13:15[:00]" (hora do Brasil) ou ISO → milissegundos. */
export function msDoLog(s: string | null | undefined): number | null {
  const v = String(s || '').trim();
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const [, d, mo, y, h = '0', mi = '0', se = '0'] = m;
    return Date.UTC(+y, +mo - 1, +d, +h + BR_OFFSET_H, +mi, +se);
  }
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

/** ms → "07/12/2026 13:15[:00]" na hora do Brasil. */
export function dataHoraBR(ms: number, comSegundos = true): string {
  const d = new Date(ms - BR_OFFSET_H * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  const base = `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  return comSegundos ? `${base}:${p(d.getUTCSeconds())}` : base;
}

const vazio = (v: unknown) => v == null || String(v).trim() === '' || String(v).trim() === 'null';
function mostrar(v: string | null): string {
  if (vazio(v)) return '(vazio)';
  const s = String(v).trim();
  if (s.startsWith('{') || s.startsWith('[')) return '(atualizado)';
  if (s === 'true') return 'sim';
  if (s === 'false') return 'não';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.split('-').reverse().join('/');
  return `"${s.length > 60 ? s.slice(0, 59) + '…' : s}"`;
}
const rotuloDe = (campo: string, rotulos: Record<string, string>) => rotulos[campo] || campo.replace(/_/g, ' ');

export function eventosAlteracoes(linhas: LinhaAlteracao[], opts: {
  rotulos: Record<string, string>;
  /** logs antigos do módulo, com o tempo já calculado (para achar o nome e não repetir a fase) */
  logs: LogComTempo[];
  /** coluna da fase ("Status" no POS, "status" no PPV) */
  campoFase: string;
  /** o que é: "a OS", "o pedido" */
  oQue: string;
}): EventoAlteracao[] {
  const grupos = new Map<string, LinhaAlteracao[]>();
  for (const l of linhas) {
    const k = `${l.em}|${l.operacao}`;
    (grupos.get(k) || grupos.set(k, []).get(k)!).push(l);
  }
  const out: EventoAlteracao[] = [];
  for (const g of grupos.values()) {
    const t = Date.parse(g[0].em);
    if (!Number.isFinite(t)) continue;
    let perto: LogComTempo | null = null;
    for (const lg of opts.logs) {
      const dist = Math.abs(lg.t - t);
      if (dist <= JANELA_MS && (!perto || dist < Math.abs(perto.t - t))) perto = lg;
    }
    const usuario = perto?.usuario || g[0].usuario_email || 'Sistema (automático)';
    if (g[0].operacao === 'criou') { if (!perto) out.push({ t, texto: `Criou ${opts.oQue}`, usuario }); continue; }
    if (g[0].operacao === 'apagou') { out.push({ t, texto: `Apagou ${opts.oQue}`, usuario }); continue; }
    const ms = g.filter((l) => l.campo && !(perto && l.campo === opts.campoFase) && String(l.de ?? '') !== String(l.para ?? ''));
    if (!ms.length) continue;
    if (ms.length === 1) {
      const m = ms[0];
      out.push({ t, usuario, texto: `${rotuloDe(m.campo!, opts.rotulos)}: ${mostrar(m.de)} → ${mostrar(m.para)}` });
    } else {
      out.push({ t, usuario, texto: `Alterou ${ms.map((m) => rotuloDe(m.campo!, opts.rotulos)).join(', ')} — ${ms.map((m) => `${rotuloDe(m.campo!, opts.rotulos)}: ${mostrar(m.de)} → ${mostrar(m.para)}`).join(' · ')}` });
    }
  }
  return out;
}

export const ROTULOS_POS: Record<string, string> = {
  Status: 'Fase', Os_Cliente: 'Cliente', Cnpj_Cliente: 'CPF/CNPJ', Endereco_Cliente: 'Endereço', Cidade_Cliente: 'Cidade',
  Os_Tecnico: 'Técnico', Os_Tecnico2: 'Técnico 2', Data: 'Data', Serv_Solicitado: 'Serviço solicitado', Causa: 'Causa',
  Serv_Realizado: 'Serviço realizado', Qtd_HR: 'Horas', Valor_HR: 'Valor da hora', Qtd_KM: 'KM', Valor_KM: 'Valor do KM',
  Valor_Total: 'Valor total', ID_PPV: 'PPV', Id_Req: 'Requisição', Projeto: 'Projeto/Chassi', Ordem_Omie: 'OS no Omie',
  Motivo_Cancelamento: 'Motivo do cancelamento', Revisao: 'Revisão', Tipo_Servico: 'Tipo de serviço', Desconto: 'Desconto',
  Desconto_Hora: 'Desconto na hora', Desconto_KM: 'Desconto no KM', Previsao_Execucao: 'Previsão de execução',
  Previsao_Faturamento: 'Previsão de faturamento', Servico_Oficina: 'Serviço na oficina', Data_Fim_Servico: 'Fim do serviço',
  Alimentacoes: 'Alimentações', Alimentacao_No_PDF: 'Alimentação no PDF', pendencia_mahindra: 'Pendência Mahindra',
  Observacoes: 'Observações', Veiculo_Placa: 'Veículo', Servico_Interno: 'Serviço interno', forma_pagamento: 'Forma de pagamento',
  faturamento_status: 'Faturamento', faturamento_erro: 'Erro no faturamento', faturado_omie_em: 'Faturado no Omie em',
  faturado_por: 'Faturado por', nfse_numero: 'NFS-e', recibo_numero: 'Recibo', Pedido_Venda: 'Pedido de venda',
  lousa_pendente: 'Lousa pendente', Hora_Inicio_Exec: 'Início', Hora_Fim_Exec: 'Fim', Hora_Chegada: 'Chegada',
};

export const ROTULOS_PPV: Record<string, string> = {
  status: 'Fase', cliente: 'Cliente', cliente_documento: 'CPF/CNPJ', tecnico: 'Técnico', valor_total: 'Valor total',
  observacao: 'Observação', Tipo_Pedido: 'Tipo do pedido', Motivo_Saida_Pedido: 'Motivo de saída', Tipo_Remessa: 'Tipo de remessa',
  Motivo_Saida_Remessa: 'Motivo da remessa', motivo_cancelamento: 'Motivo do cancelamento', pedido_omie: 'Pedido no Omie',
  Id_Os: 'OS', Projeto: 'Projeto/Chassi', desconto_percentual: 'Desconto (%)', faturado_omie_em: 'Faturado no Omie em',
  nf_numero: 'Nº da NF', categoria_faturamento: 'Categoria de faturamento', omie_empresa: 'Empresa no Omie',
  categoria_pedido: 'Categoria', conta_corrente: 'Conta corrente', etapa: 'Etapa no Omie', cenario_fiscal: 'Cenário fiscal',
  previsao_faturamento: 'Previsão de faturamento', num_parcelas: 'Parcelas', num_contrato: 'Contrato', contato: 'Contato',
  dados_nf: 'Dados adicionais da NF', consumo_final: 'Consumidor final', departamentos: 'Departamentos', parcelas: 'Parcelas',
  status_manual_override: 'Fase travada à mão', data: 'Data',
};
