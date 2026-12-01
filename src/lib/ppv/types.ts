// =============================================
// TIPOS DO SISTEMA PPV
// =============================================

export interface KanbanItem {
  id: string;
  cliente: string;
  tecnico: string;
  tipo: string;
  status: string;
  valor: number;
  desconto: number;
  data: string;
  observacao: string;
  criadoPor?: string;
  // Extras do modo "Relação" (vêm na listagem do kanban; opcionais).
  pedidoOmie?: string;
  osId?: string;
  /** fase atual da OS ligada — o quadro mostra o PPV nesta coluna (lib/fases/fases.ts) */
  faseOS?: string;
  /** NF-e emitida (faturado no Omie) — selo no cartão quando a OS ainda não concluiu */
  faturadoEm?: string;
  nfNumero?: string;
  projeto?: string;
  previsaoFaturamento?: string;   // "YYYY-MM-DD" (espelho Omie)
  statusDesde?: string;           // ISO: quando entrou na fase atual (trigger); vazio = desconhecido
  ultimaAcao: string;
  ultimoUsuario: string;
  ultimaData: string;
}

export interface ProdutoSelecionado {
  codigo: string;
  descricao: string;
  preco: number;
  quantidade: number;
  subtotal: number;
  empresa?: string;
}

export interface ProdutoBusca {
  id_manual?: number;
  codigo: string;
  descricao: string;
  preco: number;
  origem: "completos" | "manuais";
  empresa?: string;
  /** Quantidade em estoque na empresa da peça (null = sem informação). */
  estoque?: number | null;
}

export interface ClienteBusca {
  nome: string;
  razao?: string;
  fantasia?: string;
  documento: string;
  endereco: string;
  cidade: string;
  origem: "OMIE" | "MANUAL";
}

export interface OSBusca {
  id: string;
  cliente: string;
  status: string;
  servSolicitado: string;
}

export interface ProdutoDetalhe {
  codigo: string;
  descricao: string;
  quantidade: number;
  preco: number;
  empresa?: string;
  /** Empresa escolhida à mão (botão "mudar de empresa") — não veio do cadastro. */
  empresaFixa?: boolean;
  /** Tentaram mudar para esta empresa e a peça não está cadastrada lá (marca na tela). */
  semCadastroEm?: string | null;
  /** Marcada "não gerar cobrança": preco já vem 0; aqui o motivo e o preço de antes. */
  semCobranca?: { motivo: string; precoOriginal: number; por?: string; em?: string } | null;
}

export interface Devolucao {
  codigo: string;
  descricao: string;
  quantidade: number;
  preco: number;
}

import type { RemessaOmie } from "./remessa-omie";
export type { RemessaOmie };

export interface PPVDetalhes {
  id: string;
  cliente: string;
  clienteDocumento?: string; // CNPJ/CPF — é o que identifica o cliente (o nome tem homônimos)
  tecnico: string;
  status: string;
  data: string;
  valor: number;
  desconto: number;
  observacao: string;
  motivoCancelamento: string;
  substitutoTipo: string | null;
  substitutoId: string | null;
  motivoSaida: string;
  pedidoOmie: string;
  faturadoOmieEm?: string;   // carimbo do faturamento (NF-e) — vazio = não faturado
  statusDesde?: string;      // ISO: quando entrou na fase atual (trigger tg_ppv_status_hist); vazio = desconhecido
  nfNumero?: string;
  omieEmpresa?: string;      // conta Omie usada (Nova Tratores | Castro Peças)
  usuEmail: string;
  osId: string;
  tipoPedido: string;
  projeto: string;
  // Campos do "espelho Omie" persistidos no pedido (Informações Adicionais + distribuição)
  categoriaPedido?: string;
  contaCorrente?: string;
  cenarioFiscal?: string;
  previsaoFaturamento?: string;
  numParcelas?: string;
  /** NF-e canceladas pelo portal (a última com pendenteDuplicar = falta duplicar o pedido) */
  faturamentoAnterior?: Array<{ nf?: string | null; pedidoOmie?: string; canceladaEm?: string; motivo?: string; pendenteDuplicar?: boolean; novoPedido?: string }>;
  numContrato?: string;
  contato?: string;
  dadosNF?: string;
  consumoFinal?: boolean;
  departamentos?: { codigo: string; perc: number }[];
  /** Só da REMESSA: CFOP escolhido e dados do frete que vão pro Omie (coluna remessa_omie) */
  remessaOmie?: RemessaOmie | null;
  produtos: ProdutoDetalhe[];
  devolucoes: Devolucao[];
  kits?: KitImportado[];
}

// Kit importado num PPV (agrupa os itens que entraram juntos), para remover o kit inteiro.
export interface KitImportado {
  tag: string;      // "rótulo§batchId" — identifica esta importação
  rotulo: string;   // ex.: "Revisão 300H · 6075"
  itens: { codigo: string; descricao: string; quantidade: number; preco: number }[];
  total: number;
}

export interface DadosIniciais {
  tecnicos: string[];
  opcoesRevisao: Record<string, string[]>;
}

export interface ItemRevisao {
  codigo: string;
  descricao: string;
  quantidade: number;
  preco: number;
}

export interface LogEntry {
  data_hora: string;
  acao: string;
  usuario_email: string;
}

export interface DadosFormulario {
  tipoPedido: string;
  motivoSaida: string;
  osId: string;
  projeto: string;
  tecnico: string;
  cliente: string;
  observacao: string;
  valorTotal: number;
  produtosSelecionados: ProdutoSelecionado[];
}

export interface DadosEdicao {
  id: string;
  status: string;
  observacao: string;
  tecnico: string;
  cliente: string;
  motivoCancelamento: string;
  pedidoOmie: string;
  osId: string;
  tipoPedido: string;
  motivoSaida: string;
  projeto: string;
}

export interface DadosMovimentacao {
  id: string;
  codigo: string;
  descricao: string;
  quantidade: number;
  preco: number;
  tecnico: string;
  cliente?: string;
}

export interface DadosProdutoManual {
  id?: string;
  codigo: string;
  descricao: string;
  preco: number;
}

export interface DadosImpressao {
  id: string;
  tipo: string;
  data: string;
  cliente: string;
  tecnico: string;
  motivo: string;
  os: string;
  pedidoOmie: string;
  obs: string;
  itens: ItemImpressao[];
  totalDev: string;
  totalFinal: string;
}

export interface ItemImpressao {
  codigo: string;
  descricao: string;
  saida: number;
  devStr: string;
  ficou: number;
  unit: string;
  total: string;
}
