// Catálogo de permissões — fonte única pra organizar a tela de Admin e os checks.
//
// Modelo (compatível com o sistema atual, sem quebrar ninguém):
//  - módulo "puro" em modulos_permitidos (ex: 'requisicoes') = ACESSO TOTAL ao módulo.
//  - 'modulo:acao' (ex: 'requisicoes:mover_fase') = permissão GRANULAR de uma ação.
//  Quem já tem o módulo puro continua podendo tudo; para restringir, troca-se o
//  acesso total por ações específicas.

import { PAGINAS_AJUSTES } from '@/app/(portal)/ajustes/paginas';
import { CHAVES_ABAS_FINANCEIRO } from '@/components/financeiro/areasFinanceiro';
import { SETORES_EMPRESA, ACAO_AUTORIZAR_REQUISICOES } from './empresa';
import { PAGINAS_FROTA } from '@/app/(portal)/frota/paginas';
import { PAGINAS_MARKETING } from '@/app/(portal)/marketing/paginas';
import { PAGINAS_IV } from '@/app/(portal)/inteligencia-vendas/paginas';
import { ACOES_EXPLICITAS } from './explicitas';

export interface AcaoPermissao {
  id: string;
  label: string;
}

// Ordem dos grupos na tela de Admin.
export const GRUPOS_ORDEM = ['Administração', 'Serviços', 'Peças', 'Financeiro', 'Comercial', 'Estoque', 'Frota', 'Ajustes', 'Outros'] as const;

// módulo id → grupo (organiza os módulos na tela). Ids que não estão aqui caem em 'Outros'.
const GRUPO_POR_MODULO: Record<string, string> = {
  administracao: 'Administração', 'ficha-cadastral': 'Administração', empresa: 'Administração',
  // Serviços
  pos: 'Serviços', garantias: 'Serviços', revisoes: 'Serviços', mecanicos: 'Serviços',
  'painel-mecanicos': 'Serviços', sat: 'Serviços', mapa: 'Serviços', 'fotos-tecnicos': 'Serviços', lousa: 'Serviços',
  // Boletins das fábricas (/boletins, 01/12/2026): ver = este módulo ou POS/Garantias/Revisões/Peças/Gestão PV.
  boletins: 'Serviços',
  // Peças
  ppv: 'Peças', orcamentos: 'Peças', requisicoes: 'Peças',
  // Financeiro
  financeiro: 'Financeiro', dre: 'Financeiro',
  // Comercial
  propostas: 'Comercial', feedbacks: 'Comercial', clientes: 'Comercial', 'supervisor-vendas': 'Comercial', 'crm-vendas': 'Comercial',
  'gestao-vendas': 'Comercial', marketing: 'Comercial', lead: 'Comercial', anuncios: 'Comercial', 'inteligencia-vendas': 'Comercial',
  // Mesma tela de /dre-financeiro/vendas-modelo, liberável sem o DRE.
  'vendas-modelo': 'Comercial',
  // Pedidos de Máquinas (/pedidos-maquinas): o "PPV" do Comercial (13/11/2026).
  'pedidos-maquinas': 'Comercial',
  // Estoque
  'consulta-estoque': 'Estoque', estoque: 'Estoque',
  // Remessas (/remessas, 18/11/2026): lista, histórico e demonstração de máquina com prazo e renovação.
  remessas: 'Estoque',
  frota: 'Frota', pendencias: 'Frota',
  // Outros
  // Opa Peças fica colado no Opa (antes estava em "Peças" e ninguém achava): cadastrar é de todos;
  // este módulo dá editar qualquer informação, verificar, separar e excluir.
  opa: 'Outros', 'opa-pecas': 'Outros', patrimonio: 'Outros', 'ocorrencias-empresa': 'Outros', ponto: 'Outros', 'ponto-rh': 'Outros', avisos: 'Outros', tarefas: 'Outros', 'dashboard-agro': 'Outros', tratorilson: 'Outros',
  tickets: 'Outros', 'war-room': 'Financeiro',
  // Planta Viva: a empresa vista de cima; o financeiro dentro dela é só admin (corte na rota).
  planta: 'Outros',
  // Base de conhecimento: LER é de todo mundo logado (sem módulo); as ações aqui são de quem escreve/aprova.
  conhecimento: 'Outros',
  // Treinamento: FAZER trilha é de todo logado; o módulo dá o direito de criar/ativar trilhas e ver a equipe.
  treinamento: 'Outros',
  // POPs: ler publicado e dar ciência é de todo logado; o escopo de dono/aprovador é por ÁREA (pops_area_papeis).
  pops: 'Outros',
};

export function grupoDoModulo(id: string): string {
  if (id.startsWith('ajustes')) return 'Ajustes';
  return GRUPO_POR_MODULO[id] || 'Outros';
}

// Ações granulares por módulo. Módulo sem entrada aqui = só liga/desliga (acesso total).
// (Fase 1: só Requisições. Os demais entram aqui conforme forem enforçados.)
export const ACOES_POR_MODULO: Record<string, AcaoPermissao[]> = {
  // Planta Viva: os números sensíveis (financeiro, R$, propostas, requisições…) ficam lacrados
  // para quem não é admin; esta ação libera ver o valor e o detalhe (29/10/2026, Larissa).
  // Visão da empresa: um por setor + quem confirma requisições (lib/permissoes/empresa.ts; 17/11/2026)
  empresa: [
    ...SETORES_EMPRESA.map((s) => ({ id: s.id, label: `Setor › ${s.label}` })),
    { id: ACAO_AUTORIZAR_REQUISICOES, label: 'Autorizações › Autorizar requisições acima do limite (junto com o Diretor)' },
  ],
  planta: [
    { id: 'sensivel', label: 'Ver os números sensíveis (financeiro, valores em R$) e o detalhe deles' },
  ],
  // Opa → Mapa: desenhar a planta (andares, blocos, lugares). Ação explícita (05/11/2026).
  opa: [
    { id: 'mapa', label: 'Desenhar o mapa do Opa (andares, blocos e lugares)' },
  ],
  pops: [
    { id: 'admin', label: 'Administrar POPs (áreas, papéis, modelos, aprovar qualquer área)' },
    { id: 'executar', label: 'Executar POPs' },
  ],
  // Painel Omie: app separado (Railway). Cada ação libera UMA aba lá dentro;
  // quem tem o módulo puro (ou é admin/dev) continua vendo o painel inteiro.
  'painel-omie': [
    { id: 'oficina', label: 'Oficina (OS, comissão dos técnicos)' },
    { id: 'pecas', label: 'Peças (pedidos de venda, entradas)' },
    { id: 'comercial', label: 'Comercial (vendas de máquinas)' },
    { id: 'geral', label: 'Relatório geral da empresa' },
    { id: 'frota', label: 'Frota' },
    { id: 'config', label: 'Configurações e sincronizações' },
  ],
  treinamento: [
    { id: 'gerir', label: 'Criar e ativar trilhas, perguntas e painel da equipe (qualquer módulo)' },
  ],
  conhecimento: [
    { id: 'editar', label: 'Escrever e editar artigos (qualquer módulo)' },
    { id: 'publicar', label: 'Publicar, arquivar e aprovar artigos (qualquer módulo)' },
  ],
  requisicoes: [
    { id: 'criar', label: 'Criar requisição' },
    { id: 'editar', label: 'Editar requisição' },
    { id: 'mover_fase', label: 'Mover de fase' },
    { id: 'criar_fornecedor', label: 'Criar/editar fornecedor' },
    // 'criar_veiculo' morreu na Fase 5 do Frota: veículo agora se cadastra SÓ
    // no módulo Frota (frota:veiculos:editar). A chave antiga gravada em quem
    // a tinha é inofensiva (a aba não existe mais).
    { id: 'excluir', label: 'Excluir / lixeira' },
    { id: 'imprimir', label: 'Imprimir' },
    { id: 'aprovar_compra', label: 'Aprovar compra (grava quem aprovou)' },
  ],
  orcamentos: [
    { id: 'criar', label: 'Criar orçamento' },
    { id: 'editar', label: 'Editar orçamento' },
    { id: 'status', label: 'Mudar status' },
    { id: 'gerar', label: 'Gerar OS / PPV' },
    { id: 'excluir', label: 'Excluir orçamento' },
  ],
  ppv: [
    { id: 'criar', label: 'Criar lançamento' },
    { id: 'editar', label: 'Editar pedido' },
    { id: 'mover_fase', label: 'Mover de fase' },
    { id: 'adicionar_item', label: 'Adicionar/editar itens' },
    { id: 'enviar_omie', label: 'Enviar ao Omie' },
    { id: 'faturar', label: 'Faturar (NF-e)' },
    { id: 'preco_abaixo_custo', label: 'Vender peça abaixo do custo (desconto/preço)' },
    { id: 'cancelar', label: 'Cancelar pedido' },
    { id: 'catalogo', label: 'Gerir catálogo de produtos' },
    { id: 'etiquetas', label: 'Etiquetas de identificação' },
    { id: 'rastreio_liberar', label: 'Rastreio de unidades: liberar/recusar/receber devolução' },
  ],
  pos: [
    { id: 'criar', label: 'Criar OS' },
    { id: 'editar', label: 'Editar OS' },
    { id: 'mover_fase', label: 'Mover de fase' },
    { id: 'enviar_omie', label: 'Enviar ao Omie' },
    // explícita: o acesso total ao POS NÃO concede (lib/permissoes/explicitas.ts)
    { id: 'faturar', label: 'Faturar OS (emite NFS-e) — só Dev concede' },
    { id: 'cancelar_faturamento', label: 'Cancelar faturamento (NFS-e / NF-e) — só Dev concede' },
    { id: 'substituir_omie', label: 'Substituir OS / pedido no Omie (cancela o antigo) — só Dev concede' },
    { id: 'modelos_fiscais', label: 'Modelos fiscais da NFS-e (impostos dos serviços) — só marcando aqui' },
    { id: 'tipos_atendimento', label: 'Cadastrar tipos de atendimento da OS' },
    { id: 'concluir', label: 'Concluir OS' },
    { id: 'cancelar', label: 'Cancelar OS' },
  ],
  garantias: [
    { id: 'criar', label: 'Criar garantia (manual)' },
    { id: 'analisar', label: 'Analisar / editar' },
    { id: 'enviar_fabrica', label: 'Enviar à fábrica' },
    { id: 'finalizar', label: 'Finalizar (aprovar/recusar)' },
    { id: 'montadoras', label: 'Configurar montadoras' },
  ],
  tarefas: [
    { id: 'criar', label: 'Criar/atribuir tarefa' },
    { id: 'concluir', label: 'Concluir/reabrir tarefa' },
  ],
  'supervisor-vendas': [
    { id: 'resolver_pos_vendas', label: 'Resolver pós-venda' },
    { id: 'gerenciar_carros', label: 'Vincular/remover carros' },
  ],
  clientes: [
    { id: 'criar_cliente', label: 'Criar cliente' },
    { id: 'criar_projeto', label: 'Criar projeto' },
    { id: 'anexos', label: 'Anexar OS/PV/NF' },
    { id: 'etiquetas', label: 'Gerir etiquetas' },
  ],
  // Boletins: ver é de quem tem o módulo OU pós-vendas/peças (lib/boletins/acesso.ts).
  boletins: [
    { id: 'publicar', label: 'Subir, conferir e publicar boletins' },
    { id: 'campanhas', label: 'Marcar tratores das campanhas (feito / não se aplica)' },
  ],
  revisoes: [
    { id: 'tratores', label: 'Criar/editar trator' },
    { id: 'enviar', label: 'Enviar revisão/inspeção' },
    { id: 'observacoes', label: 'Observações (criar/resolver/excluir)' },
    { id: 'lembretes', label: 'Lembretes' },
    { id: 'destinatarios', label: 'Gerir destinatários' },
  ],
  // Remessas: ver = o módulo (ou as chaves das telas antigas). emitir/renovar/devolver escrevem
  // na Omie (emitem NF-e) e são EXPLÍCITAS; acompanhar = prazo, observação, responsável, virou venda.
  remessas: [
    { id: 'acompanhar', label: 'Acompanhar (prazo, observação, responsável, virou venda)' },
    { id: 'emitir', label: 'Emitir remessa de demonstração (NF-e)' },
    { id: 'renovar', label: 'Renovar demonstração (volta + remessa nova)' },
    { id: 'devolver', label: 'Registrar a volta (nota de entrada 1.913/2.913)' },
  ],
  'pedidos-maquinas': [
    { id: 'criar', label: 'Criar pedido' },
    { id: 'editar', label: 'Editar (itens, pagamento, proposta)' },
    { id: 'mover_fase', label: 'Mudar a fase' },
    { id: 'enviar_omie', label: 'Enviar para a Omie' },
    { id: 'faturar', label: 'Faturar (emite NF-e)' },
    { id: 'cancelar', label: 'Cancelar pedido' },
  ],
  propostas: [
    { id: 'criar', label: 'Cadastrar (cliente/trator/implemento/proposta)' },
    { id: 'editar', label: 'Editar cadastros' },
    { id: 'excluir', label: 'Lixeira' },
    { id: 'sincronizar', label: 'Sincronizar Omie' },
  ],
  avisos: [
    { id: 'criar', label: 'Criar aviso' },
    { id: 'editar_status', label: 'Ativar/desativar' },
    { id: 'excluir', label: 'Excluir aviso' },
  ],
  mecanicos: [
    { id: 'criar_ocorrencia', label: 'Criar ocorrência' },
    { id: 'justificar_alerta', label: 'Justificar alerta' },
    { id: 'converter_alerta', label: 'Converter alerta em ocorrência' },
    { id: 'atualizar_ocorrencia', label: 'Atualizar status da ocorrência' },
  ],
  'painel-mecanicos': [
    { id: 'criar_ocorrencia', label: 'Registrar ocorrência' },
    { id: 'aprovar_requisicao', label: 'Aprovar requisição' },
    { id: 'recusar_requisicao', label: 'Recusar requisição' },
    { id: 'converter_alerta', label: 'Converter alerta em ocorrência' },
    { id: 'avaliar_justificativa', label: 'Avaliar justificativa' },
  ],
  // Financeiro: só as ações de CRIAÇÃO são granulares. O gerenciamento do
  // kanban segue restrito a admin (isAdmin), por decisão do usuário — exceto
  // "editar_cards" (13/10/2026): ação EXPLÍCITA (explicitas.ts), só quem for marcado.
  financeiro: [
    { id: 'criar_lancamento', label: 'Criar conta a pagar/receber' },
    { id: 'criar_chamado', label: 'Abrir chamado (NF/RH)' },
    { id: 'rastreio', label: 'Rastreio de notas (busca nota/boleto/requisição)' },
    { id: 'notas', label: 'Notas fiscais (cache PDF + XML)' },
    { id: 'notas-xml', label: 'Notas fiscais — baixar XML' },
    // EXPLÍCITA (explicitas.ts): o acesso total ao Financeiro não dá; cada exportação vai pro audit_log
    { id: 'notas-relatorios', label: 'Notas fiscais — exportar relatórios (fica registrado)' },
    // EXPLÍCITA: quadro "Total dos filtros" (soma em R$ por tipo) da tela de notas
    { id: 'notas-total', label: 'Notas fiscais — ver o Total dos filtros (soma em R$)' },
    // EXPLÍCITA: abas Problemas (notas rejeitadas/presas) e Envios ao Omie (falhas de gravação)
    { id: 'notas-problemas', label: 'Notas fiscais — Problemas e Envios ao Omie' },
    // Só CONSULTA das notas de entrada no arquivo (quem dá entrada já vê pelo Recebimentos).
    // Herdeira da consulta-estoque:notas-entrada (tela aposentada 29/10/2026).
    { id: 'notas-entrada', label: 'Notas fiscais — ver também as de entrada (só consulta)' },
    { id: 'editar_cards', label: 'Editar cards do kanban a qualquer momento (nome, condição, valor, datas)' },
    { id: 'contas-cliente-regra', label: 'Contas do cliente — editar a regra de juros da empresa' },
    // uma ação por aba das áreas do Financeiro novo (10/11/2026; explícitas: o módulo inteiro não dá)
    ...CHAVES_ABAS_FINANCEIRO.filter((c) => c.chave !== 'rastreio' && c.chave !== 'notas')
      .map((c) => ({ id: c.chave, label: `${c.area} › ${c.aba}` })),
  ],
  // DRE Financeiro: granular POR TELA (cada ação = uma tela analítica). O id da
  // ação é o slug da rota (/dre-financeiro/<id>). Quem tem 'financeiro' ou é
  // admin vê todas; senão, vê só as telas liberadas. 'dre' puro = todas.
  dre: [
    { id: 'calendario', label: 'Calendário' },
    { id: 'vencidos', label: 'Vencidos' },
    { id: 'curva-saldo', label: 'Curva de Saldo' },
    { id: 'fluxo', label: 'Fluxo' },
    { id: 'movimentos', label: 'Movimentações CC' },
    { id: 'ciclo-caixa', label: 'Ciclo de Caixa' },
    { id: 'aderencia', label: 'Pontualidade' },
    { id: 'dre', label: 'DRE' },
    { id: 'analise-dre', label: 'Análise DRE' },
    { id: 'composicao', label: 'Composição' },
    { id: 'patrimonio', label: 'Patrimônio' },
    { id: 'rentabilidade', label: 'Rentabilidade' },
    { id: 'lucratividade', label: 'Lucratividade' },
    { id: 'margens', label: 'Margens' },
    { id: 'vendas-modelo', label: 'Vendas/Modelo' },
    { id: 'clientes', label: 'Clientes' },
    { id: 'monitor', label: 'Monitor' },
  ],
  // Visual Estoque (Consulta Omie): granular POR TELA. A chave do módulo é
  // 'consulta-estoque' (o que as páginas e o menu lateral realmente checam).
  // A Home (/visual-estoque) é o landing e fica liberada pra quem tem o módulo.
  'consulta-estoque': [
    { id: 'showroom', label: 'Showroom' },
    { id: 'patio', label: 'Pátio' },
    // 'frota' foi absorvida pelo módulo Frota (compat removida em 16/07 —
    // ninguém mais tinha a chave legada consulta-estoque:frota)
    { id: 'remessas', label: 'Remessas' },
    // 'notas-entrada' aposentada em 29/10/2026 → financeiro:notas + financeiro:notas-entrada
    // (sql/notas-telas-aposentadas.sql converte quem tinha)
    { id: 'margens', label: 'Margens' },
    { id: 'alertas', label: 'Alertas' },
  ],
  // Ajustes: módulo único que expande nas suas páginas (derivadas de
  // PAGINAS_AJUSTES — fonte única). id da ação = chave sem o prefixo 'ajustes:'.
  // 'pedidos:encerrar' é uma AÇÃO dentro da página Pedidos (encerrar informal).
  ajustes: [
    ...PAGINAS_AJUSTES.map((p) => ({ id: p.key.replace('ajustes:', ''), label: p.label })),
    { id: 'pedidos:encerrar', label: 'Pedidos — Encerrar informal' },
    { id: 'remessas:fechar', label: 'Remessas — Devolver/fechar em massa' },
  ],
  // Feedbacks & CRM: granular POR TELA. Desde 23/10/2026 as telas são Hoje · Clientes · Painel · Robô
  // e cada uma aceita as chaves das telas antigas que juntou (lib/feedbacks/telas.ts, fonte única do
  // layout e da faixa): Hoje = crm|rfm|atendimento|agenda; Clientes = clientes|atendimento;
  // Painel = relatorios; Robô = oportunidades; o cockpit do cliente segue = atendimento.
  // Os ids NÃO mudaram (quem já tinha acesso continua tendo).
  feedbacks: [
    { id: 'atendimento', label: 'Hoje + Clientes + cockpit de ligação' },
    { id: 'crm', label: 'Hoje (pós-serviço, antigo CRM)' },
    { id: 'rfm', label: 'Hoje (reativação, antigo RFM)' },
    { id: 'agenda', label: 'Hoje (retornos combinados, antiga Agenda)' },
    { id: 'clientes', label: 'Clientes (histórico de atendimentos)' },
    { id: 'relatorios', label: 'Painel do gerente (antigo Relatórios)' },
    { id: 'oportunidades', label: 'Robô de oportunidades' },
  ],
  // FROTA — granular POR TELA. As telas vêm de PAGINAS_FROTA (fonte única:
  // adicionar tela lá já cria a permissão aqui). Abaixo delas, as ações que
  // NÃO são telas.
  frota: [
    // Hoje e Veículos dividem a chave frota:dashboard (e Pendências e Oficina a
    // frota:pendencias) → uma permissão só
    ...[...new Map(PAGINAS_FROTA.map((p) => [p.key, p])).values()].map((p) => ({
      id: p.key.replace('frota:', ''),
      label: p.key === 'frota:dashboard' ? 'Hoje e Veículos' : p.key === 'frota:pendencias' ? 'Pendências e Oficina' : p.label,
    })),
    { id: 'veiculos:editar', label: 'Veículos — editar a ficha' },
    { id: 'veiculos:responsavel', label: 'Veículos — trocar o responsável' },
    { id: 'veiculos:inativar', label: 'Veículos — vender, arquivar ou marcar sem uso (só Dev concede)' },
    { id: 'motoristas:editar', label: 'Motoristas — editar CNH / flag motorista' },
    { id: 'multas:editar', label: 'Multas — mudar status / desconto' },
    { id: 'avarias:editar', label: 'Avarias — registrar / mudar status' },
    { id: 'paradas:justificar', label: 'Paradas — justificar / ignorar atípicas' },
    // 'patio:editar' morreu com a tela de pátio (13/07) — as APIs que restaram
    // (valor FIPE, imagem do veículo) passaram a exigir veiculos:editar.
    { id: 'documentos:editar', label: 'Documentos — enviar / excluir' },
    { id: 'abastecimento:upload', label: 'Abastecimento — importar CSV / gerir lotes' },
  ],
  // Estoque (Visual Estoque / Consulta Omie): granular POR TELA. Chave 'estoque'
  // (id da rota = slug). A Home (/estoque, busca de produto) é o landing.
  estoque: [
    { id: 'dashboard', label: 'Dashboard de Vendas' },
    // Visão "Máquinas" do Dashboard de Vendas (cards, gráfico, vendas e histórico
    // de máquinas). Só 'dashboard' não basta; o módulo Estoque inteiro e admin veem.
    { id: 'dashboard-maquinas', label: 'Dashboard de Vendas — ver Máquinas' },
    { id: 'notas-entrada', label: 'Notas de Entrada' },
    { id: 'recebimentos', label: 'Entrada de mercadoria (Recebimentos)' },
    { id: 'recebimentos-omie', label: 'Recebimentos (acesso antigo — mesma tela de Recebimentos)' },
    { id: 'movimentacao-produto', label: 'Movimentação de Produto' },
    { id: 'cadastro-produto', label: 'Cadastro de Produto' },
    { id: 'curva-abc', label: 'Curva ABC' },
    { id: 'giro-estoque', label: 'Giro de Estoque' },
    { id: 'cruzamento-familia', label: 'Cruzamento por Família' },
    { id: 'inteligencia-comercial', label: 'Inteligência Comercial' },
    { id: 'sugestao-compra', label: 'Sugestão de Compra' },
    { id: 'comissao', label: 'Comissão' },
    { id: 'admin', label: 'Admin' },
    { id: 'admin-cmc', label: 'Admin CMC' },
    { id: 'config-compras', label: 'Config. de Compras' },
    { id: 'ignorar-clientes', label: 'Ignorar Clientes' },
  ],
  // INTELIGÊNCIA DE VENDAS — por tela (PAGINAS_IV) + as escritas.
  'inteligencia-vendas': [
    ...PAGINAS_IV.map((p) => ({ id: p.key.replace('inteligencia-vendas:', ''), label: p.label })),
    { id: 'indicacoes:editar', label: 'Indicações — registrar / editar' },
    { id: 'concorrencia:editar', label: 'Concorrência — registrar / apagar' },
  ],
  // CONTROLE MARKETING (Site + Marketing & Eventos juntos em 18/11/2026) — granular
  // POR TELA (as telas vêm de PAGINAS_MARKETING, fonte única) e, abaixo delas, as
  // ações que não são telas.
  //
  // 'relatorio:enviar' é separado de propósito: é a ÚNICA ação do portal que
  // manda e-mail pra fora da empresa (o relatório de contrapartida vai pra
  // fábrica). Não deve vir de brinde na cabeça de ninguém.
  marketing: [
    ...PAGINAS_MARKETING.map((p) => ({ id: p.key.replace('marketing:', ''), label: p.label })),
    // Redes sociais (era o módulo Site)
    { id: 'pedidos:editar', label: 'Pedidos do site — assumir / mudar status / anotar' },
    { id: 'catalogo:editar', label: 'Catálogo do site — incluir, alterar e tirar máquinas; preço, selo, pronta entrega' },
    { id: 'promocoes:editar', label: 'Promoções do site — criar, mudar e apagar' },
    { id: 'conteudo:editar', label: 'Conteúdo do site — editar telefones, horário, textos e aviso' },
    { id: 'conteudo:publicar', label: 'Conteúdo do site — publicar o site' },
    { id: 'conteudo:aprovar', label: 'Conteúdo das redes — aprovar post de preço/condição antes de sair' },
    { id: 'anuncios:preco', label: 'Anúncios — definir o preço anunciado da máquina (explícita: o módulo inteiro não dá)' },
    { id: 'anuncios:config', label: 'Anúncios — configurar canais, meta e pessoas avisadas' },
    { id: 'campanhas:editar', label: 'Campanhas — dar baixa no prêmio, escolher a foto vencedora e mudar os prêmios da roleta' },
    // Eventos
    { id: 'acoes:criar', label: 'Ações — criar' },
    { id: 'acoes:editar', label: 'Ações — editar' },
    { id: 'acoes:excluir', label: 'Ações — excluir / lixeira' },
    { id: 'apoios:editar', label: 'Apoio de fábrica — criar / mudar status (NF/ND/OC)' },
    { id: 'custos:editar', label: 'Investimento — lançar / editar custo' },
    { id: 'custos:vincular', label: 'Investimento — apontar pra Requisição / Conta / Nota' },
    { id: 'leads:editar', label: 'Leads — qualificar / editar' },
    { id: 'leads:vincular_cliente', label: 'Leads — vincular a cliente do cadastro' },
    { id: 'propostas:vincular', label: 'Propostas — vincular / desvincular da ação' },
    { id: 'midias:enviar', label: 'Mídia — enviar fotos e evidências' },
    { id: 'avaliacao:responder', label: 'Avaliação pós-evento — responder' },
    { id: 'relatorio:enviar', label: 'Relatório de contrapartida — ENVIAR À FÁBRICA' },
  ],
};

export function acoesDoModulo(id: string): AcaoPermissao[] {
  return ACOES_POR_MODULO[id] || [];
}

// =====================================================================
// Helpers puros pra editar o array modulos_permitidos na UI do Admin.
// =====================================================================

export type EstadoModulo = 'total' | 'parcial' | 'off';

// Estado de um módulo no array: total (módulo puro), parcial (só ações), off.
export function estadoModulo(perms: string[], mod: string): EstadoModulo {
  if (perms.includes(mod)) return 'total';
  if (perms.some((p) => p.startsWith(mod + ':'))) return 'parcial';
  return 'off';
}

// Ações marcadas de um módulo (ids sem o prefixo).
export function acoesMarcadas(perms: string[], mod: string): Set<string> {
  const pref = mod + ':';
  return new Set(perms.filter((p) => p.startsWith(pref)).map((p) => p.slice(pref.length)));
}

// remove o módulo puro e todas as ações dele
function limpar(perms: string[], mod: string): string[] {
  return perms.filter((p) => p !== mod && !p.startsWith(mod + ':'));
}

// Acesso total: módulo puro, sem ações específicas — mas as ações EXPLÍCITAS
// já marcadas ficam (o módulo puro não as concede; ver lib/permissoes/explicitas).
export function setTotal(perms: string[], mod: string): string[] {
  const explicitas = perms.filter((p) => p.startsWith(mod + ':') && ACOES_EXPLICITAS.has(p));
  return [...limpar(perms, mod), mod, ...explicitas];
}

// Sem acesso ao módulo.
export function setOff(perms: string[], mod: string): string[] {
  return limpar(perms, mod);
}

// Liga/desliga uma ação específica. Ao usar granular, sai do "acesso total"
// (remove o módulo puro). Se ficar sem nenhuma ação, o módulo fica off.
export function toggleAcao(perms: string[], mod: string, acao: string): string[] {
  const key = `${mod}:${acao}`;
  // ação explícita liga/desliga sozinha, sem mexer no acesso total
  if (ACOES_EXPLICITAS.has(key)) return perms.includes(key) ? perms.filter((p) => p !== key) : [...perms, key];
  let arr = perms.filter((p) => p !== mod); // sai do acesso total
  arr = arr.includes(key) ? arr.filter((p) => p !== key) : [...arr, key];
  return arr;
}
