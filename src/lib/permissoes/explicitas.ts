// Ações EXPLÍCITAS: o "acesso total" ao módulo (módulo puro em modulos_permitidos)
// NÃO as concede — só quem recebe a ação marcada no Admin (ou admin/dev).
// São atos que saem da empresa e não se desfazem (ex.: emitir nota fiscal).
//
// Arquivo pequeno e sem dependências de propósito: é lido pelo usePermissoes
// (navegador), pelas rotas (servidor) e pelo catálogo do Admin.
export const ACOES_EXPLICITAS: ReadonlySet<string> = new Set([
  // preço anunciado da máquina nos Anúncios (10/12/2026): o módulo Marketing inteiro não dá
  'marketing:anuncios:preco',
  'pos:faturar', // faturar a OS (emite NFS-e) — decisão do José, 10/10/2026
  // vender peça abaixo do custo (desconto ou preço) no PPV e na OS — chefes de departamento,
  // Larissa, Zezo e Dougras (11/12/2026). O acesso total ao PPV/POS não dá.
  'ppv:preco_abaixo_custo',
  'pedidos-maquinas:faturar', // faturar o pedido de máquina (emite NF-e) — 13/11/2026
  // Remessas (18/11/2026): emitem NF-e na Omie
  'remessas:emitir',
  'remessas:renovar',
  'remessas:devolver',
  'pos:cancelar_faturamento', // cancelar NFS-e/NF-e pelo portal (13/10/2026)
  'pos:substituir_omie', // trocar a OS/pedido do Omie (cancela o antigo) (13/10/2026)
  'pos:modelos_fiscais', // criar/editar modelos fiscais da NFS-e e vincular a clientes
  // editar os cards dos kanbans do Financeiro (nome, condição, valor, datas) em
  // qualquer fase — antes só admin; o "acesso total" ao Financeiro NÃO dá (13/10/2026)
  'financeiro:editar_cards',
  // tirar o carro da frota (vender, arquivar, marcar sem uso) — só Dev concede (22/10/2026)
  'frota:veiculos:inativar',
  // ver os números sensíveis da Planta Viva (financeiro, R$) — o módulo Planta não dá (29/10/2026)
  'planta:sensivel',
  // desenhar o mapa do Opa (andares, blocos, lugares) — o módulo Opa não dá (05/11/2026)
  'opa:mapa',
  // confirmar requisição de R$ 200 ou mais na Visão da empresa (17/11/2026): o módulo inteiro não dá
  'empresa:autorizar-requisicoes',
  // abas do Financeiro novo, uma chave por aba (10/11/2026): o "acesso total" ao Financeiro NÃO dá — Pós-Vendas e
  // Peças têm o módulo para os kanbans deles e não podem passar a ver Folha, Banco etc. Lista conferida contra
  // areasFinanceiro.ts (permissoes/__tests__/financeiro-abas.test.ts).
  'financeiro:recebimentos',
  'financeiro:hoje',
  'financeiro:calendario',
  'financeiro:vencidos',
  'financeiro:contas-cliente',
  'financeiro:baixa-contas',
  'financeiro:lancar-conta',
  'financeiro:correcao-contas',
  'financeiro:boletos-fornecedor',
  'financeiro:devolucoes',
  'financeiro:compras-mercadoria',
  'financeiro:compras-tratores',
  'financeiro:compras-uso-e-consumo',
  'financeiro:compras-frete',
  'financeiro:compras-servicos',
  'financeiro:compras-devolucoes',
  'financeiro:pessoas-folha',
  'financeiro:pessoas-beneficios',
  'financeiro:pessoas-comissoes',
  'financeiro:pessoas-viagens',
  'financeiro:contas-fixas',
  'financeiro:contas-impostos',
  'financeiro:contas-bens',
  'financeiro:contas-marketing',
  'financeiro:banco-emprestimos',
  'financeiro:banco-antecipacoes',
  'financeiro:banco-tarifas',
  'financeiro:banco-contas-correntes',
  'financeiro:relatorio-pagar',
  'financeiro:contas-cliente-regra',
  // exportar relatórios das notas fiscais (todas as notas do filtro numa planilha/PDF) —
  // permissão especial, cada exportação fica no audit_log (José, 10/11/2026)
  'financeiro:notas-relatorios',
  // quadro "Total dos filtros" (soma em R$ por tipo) de /financeiro/notas — 04/12/2026
  'financeiro:notas-total',
  // abas Problemas e Envios ao Omie de /financeiro/notas (notas rejeitadas/presas + falhas de gravação na Omie) — 19/11/2026
  'financeiro:notas-problemas',
  // aprovar a compra de uma requisição (grava quem aprovou) — o módulo Requisições não dá (12/11/2026)
  'requisicoes:aprovar_compra',
]);

// Ações FISCAIS de Dev (José, 13/10/2026): no começo só os Devs fazem; admin comum
// NÃO ganha automaticamente, e só um Dev concede a outra pessoa (Admin + rota).
export const ACOES_SO_DEV: ReadonlySet<string> = new Set([
  'pos:faturar',
  'pos:cancelar_faturamento',
  'pos:substituir_omie',
  'frota:veiculos:inativar',
]);

export function acaoSoDev(modulo: string, acao?: string): boolean {
  return !!acao && ACOES_SO_DEV.has(`${modulo}:${acao}`);
}

export function acaoExplicita(modulo: string, acao?: string): boolean {
  return !!acao && ACOES_EXPLICITAS.has(`${modulo}:${acao}`);
}

/** Mesma regra do pode() do usePermissoes, respeitando as ações explícitas. */
export function permite(
  perms: string[], isAdmin: boolean, modulo: string, acao?: string, isDev = false,
): boolean {
  // fiscal de Dev: Dev sempre; os demais (inclusive admin) só com a ação marcada
  if (acaoSoDev(modulo, acao)) return isDev || perms.includes(`${modulo}:${acao}`);
  if (isAdmin) return true;
  if (acaoExplicita(modulo, acao)) return perms.includes(`${modulo}:${acao}`);
  if (perms.includes(modulo)) return true;
  if (!acao) return perms.some((p) => p.startsWith(modulo + ':'));
  return perms.includes(`${modulo}:${acao}`);
}
