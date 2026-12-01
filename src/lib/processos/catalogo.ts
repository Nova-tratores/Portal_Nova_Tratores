// Catálogo dos processos que a aba "Processos" de /atividades sabe desenhar.
// CLIENT-SAFE (sem banco): nome, unidade, ordem das fases (define o que é "volta"), fases finais
// e o visual de cada fase. Quem lê as fontes é lib/processos/fontes-server.ts.
import { faseOS } from '@/lib/pos/relacao';
import { STATUS_OPTIONS, STATUS_COLORS } from '@/lib/ppv/constants';
import { STATUS_ORDEM as GAR_ORDEM, STATUS_LABEL as GAR_LABEL, STATUS_COR as GAR_COR } from '@/lib/garantias/constants';
import { SC_ETAPA_INFO } from '@/lib/tickets/compras';
import { FASES_PEDIDO_MAQUINA } from '@/lib/pedidos-maquinas/regras';

export type ProcessoId =
  | 'os' | 'ppv' | 'garantias' | 'sc' | 'tickets' | 'pedidos-maquinas' | 'propostas'
  | 'venda-maquina' | 'financeiro-receber' | 'financeiro-pagar' | 'requisicoes'
  | 'recebimentos' | 'pecas-sem-estoque' | 'remessas' | 'frota-pendencias' | 'feedbacks' | 'orcamentos' | 'opas' | 'crm-negocios';

export interface FaseVisual { label: string; text: string; bg: string }

export interface ProcessoInfo {
  id: ProcessoId;
  rotulo: string;
  grupo: string;
  /** "OS", "garantias"… — usado nos números ("120 OS"). */
  unidade: string;
  /** De onde vem o histórico (aparece em "Como ler"). */
  fonte: string;
  /** Ordem canônica (vazia na OS: o servidor monta pela lista do quadro). */
  ordem: string[];
  finais: string[];
  /** "volta" (retrabalho) ou "fora de ordem" (processo de marcos, onde andar para trás não é retrabalho). */
  rotuloVolta: string;
  visual: (fase: string) => FaseVisual;
}

/** Endereço que abre o registro de um caso (OS, PPV, garantia…), quando a tela aceita. */
export function linkDoCaso(id: ProcessoId, caso: string): string | null {
  const c = encodeURIComponent(caso);
  switch (id) {
    case 'os': return `/pos?id=${c}`;
    case 'ppv': return `/ppv?id=${c}`;
    case 'garantias': return `/garantias?id=${c}`;
    case 'pedidos-maquinas': return `/pedidos-maquinas?id=${c}`;
    case 'requisicoes': return `/requisicoes?req=${c}`;
    case 'propostas': return `/propostas?id=${c}`;
    case 'financeiro-receber': return `/financeiro/kanban-financeiro?id=${c}`;
    case 'financeiro-pagar': return `/financeiro/kanban-financeiro?id=${c}&tipo=pagar`;
    case 'sc': case 'tickets': return `/tickets/${c}`;
    default: return null;
  }
}

const PALETA = ['#0369A1', '#B45309', '#047857', '#7C3AED', '#BE185D', '#0891B2', '#C2410C', '#4D7C0F', '#475569', '#6D28D9'];
const claro = (hex: string) => `${hex}1f`;
const bonito = (s: string) => {
  const t = String(s || '—').replace(/_/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Visual por mapa; fase fora do mapa ganha cor pela posição na ordem (ou cinza). */
function porMapa(mapa: Record<string, Partial<FaseVisual>>, ordem: string[]) {
  return (fase: string): FaseVisual => {
    const m = mapa[fase];
    const i = ordem.indexOf(fase);
    const text = m?.text || (i >= 0 ? PALETA[i % PALETA.length] : '#334155');
    return { label: m?.label || bonito(fase), text, bg: m?.bg || (i >= 0 ? claro(text) : '#F1F5F9') };
  };
}

// ---------- PPV ----------
const PPV_ORDEM = STATUS_OPTIONS.map((s) => s.value);
const PPV_MAPA = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.value, { label: s.label, ...(STATUS_COLORS[s.value] || {}) }]));

// ---------- Garantias ----------
const GAR_MAPA = Object.fromEntries(GAR_ORDEM.map((s) => [s, { label: GAR_LABEL[s], text: GAR_COR[s], bg: claro(GAR_COR[s]) }]));

// ---------- SC ----------
const SC_ORDEM = ['vendedor', 'diretoria', 'financeiro', 'comprador', 'concluida', 'cancelada'];
const SC_MAPA = Object.fromEntries(Object.entries(SC_ETAPA_INFO).map(([k, v]) => [k, { label: v.label, text: v.cor, bg: v.fundo }]));

// ---------- Tickets ----------
const TK_ORDEM = ['aberto', 'em_andamento', 'aguardando_interno', 'aguardando_terceiro', 'resolvido', 'fechado', 'cancelado'];
const TK_MAPA: Record<string, Partial<FaseVisual>> = {
  aberto: { label: 'Aberto' }, em_andamento: { label: 'Em andamento' }, aguardando_interno: { label: 'Aguardando interno' },
  aguardando_terceiro: { label: 'Aguardando terceiro' }, resolvido: { label: 'Resolvido', text: '#047857' },
  fechado: { label: 'Fechado', text: '#15803d' }, cancelado: { label: 'Cancelado', text: '#b91c1c' },
};

// ---------- Pedidos de Máquinas ----------
const PVM_ORDEM = FASES_PEDIDO_MAQUINA.map((f) => f.id);
const PVM_MAPA = Object.fromEntries(FASES_PEDIDO_MAQUINA.map((f) => [f.id, { label: f.rotulo, text: f.cor, bg: claro(f.cor) }]));

// ---------- Propostas ----------
export const PROPOSTA_VENDIDA = 'Concluida-Vendido';
export const PROPOSTA_PERDIDA = 'Concluida- Não vendido.';
const PROP_ORDEM = ['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO', PROPOSTA_VENDIDA, PROPOSTA_PERDIDA];
const PROP_MAPA: Record<string, Partial<FaseVisual>> = {
  'Enviar Proposta': { label: 'Enviar proposta', text: '#b91c1c', bg: '#fee2e2' },
  'AGUARDANDO RESPOSTA CLIENTE': { label: 'Aguardando resposta cliente', text: '#b45309', bg: '#fef3c7' },
  'AGUARDANDO RESPOSTA BANCO': { label: 'Aguardando resposta banco', text: '#6d28d9', bg: '#ede9fe' },
  [PROPOSTA_VENDIDA]: { label: 'Concluída - vendido', text: '#047857', bg: '#d1fae5' },
  [PROPOSTA_PERDIDA]: { label: 'Concluída - não vendido', text: '#52525b', bg: '#f4f4f5' },
};

// ---------- Venda de máquina (marcos de vários módulos) ----------
export const MARCOS_VENDA = {
  fabrica: 'Pedido fábrica aberto',
  proposta: 'Proposta criada',
  enviada: 'Proposta enviada ao cliente',
  banco: 'Aguardando banco',
  vendida: 'Proposta vendida',
  pvm: 'Pedido de venda criado (PVM)',
  sc: 'Solicitação de compra aberta',
  pc: 'Pedido de compra emitido',
  omie: 'Pedido enviado à Omie',
  faturado: 'Máquina faturada',
  perdida: 'Proposta perdida',
  cancelado: 'Pedido cancelado',
} as const;
const VENDA_ORDEM: string[] = [
  MARCOS_VENDA.fabrica, MARCOS_VENDA.proposta, MARCOS_VENDA.enviada, MARCOS_VENDA.banco, MARCOS_VENDA.vendida,
  MARCOS_VENDA.pvm, MARCOS_VENDA.sc, MARCOS_VENDA.pc, MARCOS_VENDA.omie, MARCOS_VENDA.faturado,
  MARCOS_VENDA.perdida, MARCOS_VENDA.cancelado,
];
const VENDA_MAPA: Record<string, Partial<FaseVisual>> = {
  [MARCOS_VENDA.fabrica]: { text: '#0f766e' }, [MARCOS_VENDA.proposta]: { text: '#b91c1c' }, [MARCOS_VENDA.enviada]: { text: '#b45309' },
  [MARCOS_VENDA.banco]: { text: '#6d28d9' }, [MARCOS_VENDA.vendida]: { text: '#047857' }, [MARCOS_VENDA.pvm]: { text: '#475569' },
  [MARCOS_VENDA.sc]: { text: '#2563eb' }, [MARCOS_VENDA.pc]: { text: '#7c3aed' }, [MARCOS_VENDA.omie]: { text: '#0284c7' },
  [MARCOS_VENDA.faturado]: { text: '#16a34a' }, [MARCOS_VENDA.perdida]: { text: '#52525b' }, [MARCOS_VENDA.cancelado]: { text: '#dc2626' },
};

// ---------- Financeiro ----------
const REC_ORDEM = ['gerar_boleto', 'validar_pix', 'enviar_cliente', 'aguardando_vencimento', 'vencido', 'pago', 'concluido'];
const REC_MAPA: Record<string, Partial<FaseVisual>> = {
  gerar_boleto: { label: 'Gerar boleto', text: '#3b82f6', bg: '#eff6ff' }, validar_pix: { label: 'Validar Pix', text: '#7c3aed', bg: '#f5f3ff' },
  enviar_cliente: { label: 'Enviar para cliente', text: '#16a34a', bg: '#f0fdf4' }, aguardando_vencimento: { label: 'Aguardando cliente', text: '#d97706', bg: '#fffbeb' },
  pago: { label: 'Pago', text: '#16a34a', bg: '#f0fdf4' }, vencido: { label: 'Vencido', text: '#dc2626', bg: '#fff1f2' },
  concluido: { label: 'Concluído', text: '#15803d', bg: '#f0fdf4' },
};
const PAG_ORDEM = ['financeiro', 'aguardando_omie', 'concluido'];
const PAG_MAPA: Record<string, Partial<FaseVisual>> = {
  financeiro: { label: 'No financeiro' }, aguardando_omie: { label: 'Aguardando envio à Omie' }, concluido: { label: 'Concluído', text: '#15803d' },
};

// ---------- Requisições ----------
const REQ_ORDEM = ['pedido', 'completa', 'aguardando', 'financeiro', 'recusada', 'lixeira'];
const REQ_MAPA: Record<string, Partial<FaseVisual>> = {
  pedido: { label: 'Pedido realizado', text: '#ea580c' }, completa: { label: 'Aguardando autorização', text: '#dc2626' },
  aguardando: { label: 'Aguardando nota do fornecedor', text: '#fb923c' }, financeiro: { label: 'Enviado ao financeiro', text: '#4f46e5' },
  recusada: { label: 'Não autorizada', text: '#7f1d1d' }, lixeira: { label: 'Lixeira', text: '#52525b' },
};

// ---------- Módulos por marcos (datas soltas) e com histórico novo por trigger ----------
const REC_NF_ORDEM = ['emitida', 'recebida', 'cancelada'];
const REC_NF_MAPA: Record<string, Partial<FaseVisual>> = {
  emitida: { label: 'Nota emitida (aguardando entrada)', text: '#b45309' }, recebida: { label: 'Entrada dada', text: '#15803d' },
  cancelada: { label: 'Cancelada', text: '#b91c1c' },
};
const PNI_ORDEM = ['captada', 'verificada', 'separada', 'encerrada'];
const PNI_MAPA: Record<string, Partial<FaseVisual>> = {
  captada: { label: 'Captada (aguardando verificação)', text: '#b45309' }, verificada: { label: 'Verificada (aguardando separação)', text: '#0369a1' },
  separada: { label: 'Separada', text: '#6d28d9' }, encerrada: { label: 'Concluída', text: '#15803d' },
};
const REM_ORDEM = ['Aberta', 'Faturada', 'Retorno', 'Suspeita', 'Devolvida', 'Cancelada'];
const REM_MAPA: Record<string, Partial<FaseVisual>> = {
  Aberta: { label: 'Emitida' }, Faturada: { label: 'Faturada', text: '#0369a1' }, Retorno: { label: 'Retorno' },
  Suspeita: { label: 'Conferir', text: '#b45309' }, Devolvida: { label: 'Devolvida', text: '#15803d' }, Cancelada: { label: 'Cancelada', text: '#b91c1c' },
};
const FP_ORDEM = ['aberta', 'resolvida'];
const FP_MAPA: Record<string, Partial<FaseVisual>> = { aberta: { label: 'Aberta', text: '#b45309' }, resolvida: { label: 'Resolvida', text: '#15803d' } };
const FB_ORDEM = ['aberto', 'em_atendimento', 'concluido', 'arquivado'];
const FB_MAPA: Record<string, Partial<FaseVisual>> = {
  aberto: { label: 'Na fila para ligar', text: '#b45309' }, em_atendimento: { label: 'Em atendimento (ligação feita)', text: '#0369a1' },
  concluido: { label: 'Concluído', text: '#15803d' }, arquivado: { label: 'Arquivado', text: '#52525b' },
};
const ORC_ORDEM = ['em_aberto', 'enviado', 'aprovado', 'rejeitado', 'expirado'];
const ORC_MAPA: Record<string, Partial<FaseVisual>> = {
  em_aberto: { label: 'Criado', text: '#b45309' }, enviado: { label: 'Enviado ao cliente' }, aprovado: { label: 'Aprovado', text: '#15803d' },
  rejeitado: { label: 'Rejeitado', text: '#b91c1c' }, expirado: { label: 'Expirado', text: '#52525b' },
};
const OPA_ORDEM = ['aberto', 'em_andamento', 'resolvido'];
const OPA_MAPA: Record<string, Partial<FaseVisual>> = { aberto: { label: 'Aberta', text: '#b45309' }, em_andamento: { label: 'Em andamento' }, resolvido: { label: 'Resolvida', text: '#15803d' } };
const NEG_ORDEM = ['prospeccao', 'apresentacao_proposta', 'andamento', 'fechamento_positivo', 'fechamento_negativo'];
const NEG_MAPA: Record<string, Partial<FaseVisual>> = {
  prospeccao: { label: 'Prospecção' }, apresentacao_proposta: { label: 'Apresentação de proposta' }, andamento: { label: 'Em negociação' },
  fechamento_positivo: { label: 'Fechou (venda)', text: '#15803d' }, fechamento_negativo: { label: 'Perdido', text: '#52525b' },
};
const AVISO_TRIGGER = 'a partir da ligação do histórico (sql/processos-status-hist.sql) cada troca de fase é gravada; antes disso só a criação e a situação atual';

export const PROCESSOS: ProcessoInfo[] = [
  { id: 'os', rotulo: 'OS do Pós-venda', grupo: 'Pós-venda', unidade: 'OS', fonte: 'trocas de fase gravadas nas OS (logs_ppo)', ordem: [], finais: ['Concluída', 'Cancelada'], rotuloVolta: 'volta', visual: (f) => faseOS(f) },
  { id: 'ppv', rotulo: 'Pedidos de peças (PPV)', grupo: 'Pós-venda', unidade: 'pedidos', fonte: 'histórico de fase dos pedidos (gravado desde 09/2026); quem fez vem do log do pedido', ordem: PPV_ORDEM, finais: ['Concluída', 'Cancelada'], rotuloVolta: 'volta', visual: porMapa(PPV_MAPA, PPV_ORDEM) },
  { id: 'garantias', rotulo: 'Garantias', grupo: 'Pós-venda', unidade: 'garantias', fonte: 'linha do tempo de cada garantia', ordem: GAR_ORDEM, finais: ['aprovada', 'rejeitada', 'cancelada'], rotuloVolta: 'volta', visual: porMapa(GAR_MAPA, GAR_ORDEM) },
  { id: 'venda-maquina', rotulo: 'Venda de máquina (ponta a ponta)', grupo: 'Comercial', unidade: 'propostas', fonte: 'marcos de Propostas, Pedido fábrica, Solicitação de Compras e Pedido de Máquinas, ligados pela proposta (só propostas criadas a partir de 22/08/2026, quando as datas passaram a ser gravadas)', ordem: VENDA_ORDEM, finais: [MARCOS_VENDA.perdida, MARCOS_VENDA.cancelado], rotuloVolta: 'fora de ordem', visual: porMapa(VENDA_MAPA, VENDA_ORDEM) },
  { id: 'propostas', rotulo: 'Propostas', grupo: 'Comercial', unidade: 'propostas', fonte: 'histórico de fase das propostas; quem fez vem do registro de atividades', ordem: PROP_ORDEM, finais: [PROPOSTA_VENDIDA, PROPOSTA_PERDIDA], rotuloVolta: 'volta', visual: porMapa(PROP_MAPA, PROP_ORDEM) },
  { id: 'pedidos-maquinas', rotulo: 'Pedidos de Máquinas (PVM)', grupo: 'Comercial', unidade: 'pedidos', fonte: 'histórico de fase dos pedidos; quem fez vem do log do pedido', ordem: PVM_ORDEM, finais: ['faturado', 'cancelado'], rotuloVolta: 'volta', visual: porMapa(PVM_MAPA, PVM_ORDEM) },
  { id: 'sc', rotulo: 'Solicitação de Compras', grupo: 'Comercial', unidade: 'SCs', fonte: 'linha do tempo de cada SC (aprovações e pareceres)', ordem: SC_ORDEM, finais: ['concluida', 'cancelada'], rotuloVolta: 'volta', visual: porMapa(SC_MAPA, SC_ORDEM) },
  { id: 'financeiro-receber', rotulo: 'Financeiro: cobranças (a receber)', grupo: 'Financeiro', unidade: 'cobranças', fonte: 'movimentos do quadro gravados no registro de atividades (e, depois do histórico ligado, toda troca de fase)', ordem: REC_ORDEM, finais: ['concluido'], rotuloVolta: 'volta', visual: porMapa(REC_MAPA, REC_ORDEM) },
  { id: 'financeiro-pagar', rotulo: 'Financeiro: contas a pagar', grupo: 'Financeiro', unidade: 'contas', fonte: 'movimentos do quadro gravados no registro de atividades (e, depois do histórico ligado, toda troca de fase)', ordem: PAG_ORDEM, finais: ['concluido'], rotuloVolta: 'volta', visual: porMapa(PAG_MAPA, PAG_ORDEM) },
  { id: 'requisicoes', rotulo: 'Requisições', grupo: 'Financeiro', unidade: 'requisições', fonte: 'histórico de fase das requisições (gravado a partir da ligação do histórico) + voltas da lixeira do registro de atividades', ordem: REQ_ORDEM, finais: ['financeiro', 'recusada', 'lixeira'], rotuloVolta: 'volta', visual: porMapa(REQ_MAPA, REQ_ORDEM) },
  { id: 'feedbacks', rotulo: 'Atendimentos do pós-venda (CRM)', grupo: 'Pós-venda', unidade: 'atendimentos', fonte: 'datas de abertura e conclusão dos atendimentos + a 1ª ligação feita pelo cockpit', ordem: FB_ORDEM, finais: ['concluido', 'arquivado'], rotuloVolta: 'volta', visual: porMapa(FB_MAPA, FB_ORDEM) },
  { id: 'orcamentos', rotulo: 'Orçamentos', grupo: 'Pós-venda', unidade: 'orçamentos', fonte: `criação e situação atual dos orçamentos; ${AVISO_TRIGGER}`, ordem: ORC_ORDEM, finais: ['aprovado', 'rejeitado', 'expirado'], rotuloVolta: 'volta', visual: porMapa(ORC_MAPA, ORC_ORDEM) },
  { id: 'crm-negocios', rotulo: 'Negócios do CRM de vendas', grupo: 'Comercial', unidade: 'negócios', fonte: `negócios do app dos vendedores; ${AVISO_TRIGGER}`, ordem: NEG_ORDEM, finais: ['fechamento_positivo', 'fechamento_negativo'], rotuloVolta: 'volta', visual: porMapa(NEG_MAPA, NEG_ORDEM) },
  { id: 'recebimentos', rotulo: 'Recebimentos de notas (entrada)', grupo: 'Estoque', unidade: 'notas', fonte: 'emissão da nota pelo fornecedor e data em que a entrada foi dada (espelho dos recebimentos da Omie)', ordem: REC_NF_ORDEM, finais: ['recebida', 'cancelada'], rotuloVolta: 'volta', visual: porMapa(REC_NF_MAPA, REC_NF_ORDEM) },
  { id: 'pecas-sem-estoque', rotulo: 'Peças S/Estoque (Opa)', grupo: 'Estoque', unidade: 'peças', fonte: 'datas de captação, verificação, separação e conclusão de cada peça', ordem: PNI_ORDEM, finais: ['encerrada'], rotuloVolta: 'volta', visual: porMapa(PNI_MAPA, PNI_ORDEM) },
  { id: 'remessas', rotulo: 'Remessas', grupo: 'Estoque', unidade: 'remessas', fonte: `emissão e situação atual das remessas da Omie; ${AVISO_TRIGGER}`, ordem: REM_ORDEM, finais: ['Faturada', 'Devolvida', 'Cancelada'], rotuloVolta: 'volta', visual: porMapa(REM_MAPA, REM_ORDEM) },
  { id: 'frota-pendencias', rotulo: 'Pendências da Frota', grupo: 'Frota', unidade: 'pendências', fonte: 'datas de abertura e resolução das pendências dos carros', ordem: FP_ORDEM, finais: ['resolvida'], rotuloVolta: 'volta', visual: porMapa(FP_MAPA, FP_ORDEM) },
  { id: 'opas', rotulo: 'Ocorrências (Opa)', grupo: 'Geral', unidade: 'ocorrências', fonte: `abertura e resolução das ocorrências; ${AVISO_TRIGGER}`, ordem: OPA_ORDEM, finais: ['resolvido'], rotuloVolta: 'volta', visual: porMapa(OPA_MAPA, OPA_ORDEM) },
  { id: 'tickets', rotulo: 'Tickets (Central de Trabalho)', grupo: 'Geral', unidade: 'tickets', fonte: 'linha do tempo dos tickets comuns (sem SC, reuniões e POPs)', ordem: TK_ORDEM, finais: ['fechado', 'cancelado'], rotuloVolta: 'volta', visual: porMapa(TK_MAPA, TK_ORDEM) },
];

export function processoInfo(id: string | null | undefined): ProcessoInfo {
  return PROCESSOS.find((p) => p.id === id) || PROCESSOS[0];
}

export function ehProcessoId(id: string | null | undefined): id is ProcessoId {
  return PROCESSOS.some((p) => p.id === id);
}
