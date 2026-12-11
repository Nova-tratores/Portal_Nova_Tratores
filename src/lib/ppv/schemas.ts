// =============================================
// SCHEMAS ZOD - VALIDAÇÃO DAS API ROUTES
// =============================================

import { z } from "zod";

export const produtoManualSchema = z.object({
  id: z.string().optional(),
  codigo: z.string().min(1, "Código obrigatório"),
  descricao: z.string().min(1, "Descrição obrigatória"),
  preco: z.number().min(0, "Preço inválido"),
});

export const criarPedidoSchema = z.object({
  tipoPedido: z.string().min(1),
  motivoSaida: z.string().min(1),
  tecnico: z.string().min(1, "Técnico obrigatório"),
  cliente: z.string().min(1, "Cliente obrigatório"),
  observacao: z.string().optional().default(""),
  osId: z.string().optional().default(""),
  projeto: z.string().optional().default(""),
  usarProjetoOS: z.boolean().optional().default(true), // false = não copiar o projeto da OS
  valorTotal: z.number().min(0).default(0),
  idExistente: z.string().optional(),
  userName: z.string().optional().default(""),
  produtosSelecionados: z.array(z.object({
    codigo: z.string().min(1),
    descricao: z.string().default(""),
    quantidade: z.number().min(0.5),
    preco: z.number().min(0),
  })).default([]),
});

export const editarPedidoSchema = z.object({
  id: z.string().min(1, "ID obrigatório"),
  status: z.string().min(1),
  observacao: z.string().optional().default(""),
  tecnico: z.string().optional().default(""),
  cliente: z.string().optional().default(""),
  // CNPJ/CPF do cliente: é o que IDENTIFICA (o nome tem homônimos)
  clienteDocumento: z.string().optional().default(""),
  motivoCancelamento: z.string().optional().default(""),
  pedidoOmie: z.string().optional().default(""),
  osId: z.string().optional().default(""),
  projeto: z.string().optional().default(""),
  usarProjetoOS: z.boolean().optional().default(true), // false = não copiar o projeto da OS
  tipoPedido: z.string().optional().default(""),
  motivoSaida: z.string().optional().default(""),
  userName: z.string().optional().default(""),
  substitutoTipo: z.string().nullable().optional().default(null),
  substitutoId: z.string().nullable().optional().default(null),
  desconto: z.number().min(0).max(100).optional(),
  // Campos do "espelho Omie" (Informações Adicionais + distribuição por departamento)
  categoriaPedido: z.string().optional(),
  contaCorrente: z.string().optional(),
  cenarioFiscal: z.string().optional(),
  previsaoFaturamento: z.string().optional(),
  numParcelas: z.string().optional(),
  numContrato: z.string().optional(),
  contato: z.string().optional(),
  dadosNF: z.string().optional(),
  consumoFinal: z.boolean().optional(),
  departamentos: z.array(z.object({ codigo: z.string(), perc: z.number() })).optional(),
  // só da Remessa: CFOP + frete (peso, volumes) — limpo por lerRemessaOmie na rota
  remessaOmie: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const movimentacaoSchema = z.object({
  id: z.string().min(1, "ID do pedido obrigatório"),
  codigo: z.string().min(1, "Código do produto obrigatório"),
  descricao: z.string().default(""),
  quantidade: z.number().min(0.5, "Quantidade mínima: 0.5"),
  preco: z.number().min(0),
  tecnico: z.string().default(""),
  tipoMovimento: z.enum(["Saída", "Devolução"]),
  userName: z.string().optional().default(""),
});

export const editarPrecoSchema = z.object({
  codigo: z.string().min(1, "Código obrigatório"),
  preco: z.number().min(0, "Preço inválido"),
  empresa: z.string().optional(),
});

export const editarPrecoItemSchema = z.object({
  id: z.string().min(1, "ID do pedido obrigatório"),
  codigo: z.string().min(1, "Código obrigatório"),
  preco: z.number().min(0, "Preço inválido"),
  userName: z.string().optional().default(""),
  /** obrigatório quando o preço fica abaixo da tabela/custo (docs/ppv-preco-motivo-plano.md) */
  motivo: z.string().optional().default(""),
});

export const buscaTermoSchema = z.object({
  termo: z.string().min(1, "Digite ao menos 1 caractere"),
});

export const buscaTermoOSSchema = z.object({
  termo: z.string().min(1, "Digite ao menos 1 caractere"),
});
