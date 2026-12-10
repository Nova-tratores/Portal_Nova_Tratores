// Busca do dashboard — índice das TELAS do portal (não só dos módulos).
// Quem procura "etiquetas" quer a tela de Etiquetas, não o card do PPV.
// Módulos com lista própria de páginas (Estoque, Ajustes, Frota, Marketing)
// entram daqui direto; o resto foi copiado das barras de cada módulo.
// Tela nova num módulo sem lista própria = linha nova aqui.
import { PAGINAS_ESTOQUE } from '@/app/(portal)/estoque/paginas'
import { PAGINAS_AJUSTES } from '@/app/(portal)/ajustes/paginas'
import { CHAVES_ABAS_FINANCEIRO } from '@/components/financeiro/areasFinanceiro'
import { PAGINAS_FROTA } from '@/app/(portal)/frota/paginas'
import { PAGINAS_MARKETING, ABAS_MARKETING } from '@/app/(portal)/marketing/paginas'
import { PAGINAS_IV } from '@/app/(portal)/inteligencia-vendas/paginas'

export interface Tela {
  nome: string
  href: string
  /** Nome do módulo, mostrado ao lado ("Peças › Etiquetas"). */
  area: string
  /** id do card do dashboard (cor e ícone). */
  sistema?: string
  /** Permissão: módulo e, se houver, a ação/sub-tela (pode(modulo, acao)). Sem módulo = todos. */
  modulo?: string
  acao?: string
  /** Outras palavras que levam a esta tela. */
  sinonimos?: string[]
  /** Só na busca: não aparece como aba do módulo no dashboard (ex.: tela que abre de dentro de outra). */
  oculta?: boolean
}

// [nome, href, sinônimos?, ação?] — a ação é a sub-permissão (pode(modulo, acao)).
const t = (area: string, sistema: string | undefined, modulo: string | undefined, linhas: [string, string, string[]?, string?][]): Tela[] =>
  linhas.map(([nome, href, sinonimos, acao]) => ({ nome, href, area, sistema, modulo, sinonimos, acao }))

export const TELAS: Tela[] = [
  // ── Serviços
  ...t('Pós-Vendas','pos', 'pos', [['Pós-Vendas (OS)', '/pos', ['ordem de serviço', 'os', 'ordens']]]),
  ...t('Pós-Vendas','lousa', 'lousa', [['Lousa Virtual', '/lousa', ['agenda semanal']]]),
  ...t('Pós-Vendas','garantias', 'garantias', [
    ['Garantias', '/garantias'],
    ['Garantias finalizadas', '/garantias?aba=finalizadas'],
    ['Faturar reembolso (garantias)', '/garantias?aba=faturar', ['reembolso', 'nf de retorno'], 'finalizar'],
    ['Relatório de garantias', '/garantias?aba=relatorio'],
    ['Montadoras (garantias)', '/garantias?aba=montadoras', ['montadora'], 'montadoras'],
    ['Página do cliente (QR da garantia)', '/garantias?aba=cliente', ['qr code', 'adesivo']],
  ]),
  ...t('Pós-Vendas','controle-revisao', 'revisoes', [
    ['Controle de Revisões', '/revisoes', ['cheque de revisão', 'envio revisão']],
    ['Revisões Mahindra', '/revisoes/mahindra'],
    // Fase 4 (01/12/2026): o Radar saiu do Feedbacks e mora aqui
    ['Radar Tratores (vendidos e ligações 30/60/90)', '/revisoes/radar', ['trator novo', 'tratores vendidos', 'previsão de revisão', 'entrega técnica', 'radar']],
  ]),
  ...t('Pós-Vendas','mecanicos', 'mecanicos', [
    ['Gestão Pós Vendas', '/mecanicos', ['técnicos', 'gps', 'mecânicos', 'janela mecânicos', 'resultados']],
    ['Equipe: metas, comissões e ocorrências', '/mecanicos?aba=ocorrencias', ['comissão dos técnicos', 'metas', 'tribunal', 'fantasmas', 'liga']],
    ['Pódio dos técnicos', '/mecanicos?aba=podio', ['pódio', 'vencedor do mês']],
  ]),
  ...t('Pós-Vendas','sat', 'sat', [['SAT Digital', '/sat']]),
  // painel do técnico (agenda do dia, viagens, OS) — só chegava por notificação até 01/12/2026
  ...t('Pós-Vendas', 'mecanicos', undefined, [['Meu painel (técnico)', '/meu-painel', ['meu dia', 'minha agenda', 'painel do técnico']]]),
  ...t('Pós-Vendas','mapa-geral', 'mapa', [['Mapeamento Técnico', '/mapa-geral', ['mapa']]]),
  ...t('Pós-Vendas','fotos-tecnicos', 'fotos-tecnicos', [['Fotos Técnicos', '/fotos-tecnicos']]),
  ...t('Pós-Vendas','boletins', 'boletins', [['Boletins das fábricas', '/boletins', ['boletim', 'bpv', 'boletim de garantia', 'campanha de campo', 'boletim mahindra']]]),
  // ── Peças
  ...t('Peças', 'ppv', 'ppv', [
    ['Pré-Pedido de Venda', '/ppv', ['ppv', 'pedido de venda']],
    ['Catálogo de peças', '/ppv/catalogo', ['catálogo', 'vista explodida']],
    ['Etiquetas', '/ppv?tab=etiquetas', ['etiqueta', 'imprimir etiqueta'], 'etiquetas'],
    ['Retiradas', '/ppv/unidades', ['unidades', 'retirada']],
    ['Dashboard do PPV', '/ppv?tab=dashboard'],
  ]),
  ...t('Pós-Vendas', 'orcamentos', 'orcamentos', [['Orçamentos', '/orcamentos', ['orçamento']]]),
  ...t('Dia a dia', 'app-requisicoes', 'requisicoes', [['Requisições', '/requisicoes', ['requisição', 'mapa de cotações', 'cotação']]]),
  // ── Financeiro
  ...t('Financeiro', 'sistema-financeiro', 'financeiro', [
    ['Painel do Financeiro', '/financeiro/home-financeiro'],
    ['Recebimentos do Financeiro', '/financeiro/kanban-financeiro', ['kanban']],
    ['Painel Pós-Vendas (financeiro)', '/financeiro/home-posvendas'],
    ['Recebimentos Pós-Vendas (financeiro)', '/financeiro/kanban', ['kanban']],
    ['Painel Peças (financeiro)', '/financeiro/home-pecas'],
    ['Recebimentos Peças (financeiro)', '/financeiro/kanban-pecas', ['kanban']],
    ['Despesas', '/financeiro/historico-pagar', ['contas a pagar', 'histórico pagar']],
    ['Rastreio', '/financeiro/rastreio'],
    ['Vencidos (financeiro)', '/financeiro/vencidos', ['boletos vencidos', 'inadimplência']],
    ['Relatório de contas a pagar', '/financeiro/relatorio-pagar'],
    ['Novo chamado de NF', '/financeiro/novo-chamado-nf', ['nota fiscal']],
    ['Novo chamado de RH', '/financeiro/novo-chamado-rh'],
    ['Novo pagar/receber', '/financeiro/novo-pagar-receber'],
  ]),
  ...t('DRE Financeiro', 'dre', 'dre', [
    ['DRE', '/dre-financeiro/dre', ['demonstrativo de resultado']],
    ['Calendário financeiro', '/dre-financeiro/calendario'],
    ['Vencidos (DRE)', '/dre-financeiro/vencidos'],
    ['Curva de Saldo', '/dre-financeiro/curva-saldo'],
    ['Fluxo de caixa', '/dre-financeiro/fluxo', ['fluxo']],
    ['Ciclo de Caixa', '/dre-financeiro/ciclo-caixa'],
    ['Pontualidade', '/dre-financeiro/aderencia', ['aderência']],
    ['Análise DRE', '/dre-financeiro/analise-dre'],
    ['Composição', '/dre-financeiro/composicao'],
    ['Patrimônio', '/dre-financeiro/patrimonio'],
    ['Rentabilidade', '/dre-financeiro/rentabilidade'],
    ['Lucratividade', '/dre-financeiro/lucratividade'],
    ['Margens', '/dre-financeiro/margens'],
    ['Clientes (DRE)', '/dre-financeiro/clientes'],
    ['Monitor financeiro', '/dre-financeiro/monitor'],
  ]),
  // ── Comercial
  ...t('Comercial', 'proposta-comercial', 'propostas', [
    ['Proposta Comercial', '/propostas', ['proposta']],
    ['Propostas Cliente', '/propostas?aba=clientes', ['proposta do cliente']],
    ['Pedidos Fábrica', '/propostas?aba=fabrica', ['pedido à fábrica', 'mahindra']],
    ['Pedidos dos vendedores', '/propostas?aba=pedidos-vendedores', ['app de vendas', 'pedido do vendedor']],
  ]),
  ...t('Comercial', 'proposta-comercial', 'remessas', [['Demonstrações de máquina', '/propostas?aba=demos', ['demonstração', 'nota de demonstração', 'renovar demonstração']]]),
  // Inteligência de Vendas: as telas da faixa (paginas.ts), cada uma com a sua chave
  ...PAGINAS_IV.map((p) => ({ nome: `${p.label} (Inteligência de Vendas)`, href: p.href, area: 'Comercial', sistema: 'inteligencia-vendas', modulo: 'inteligencia-vendas', acao: p.key.slice('inteligencia-vendas:'.length) })),
  ...t('Feedbacks & CRM', 'feedbacks', 'feedbacks', [
    ['Ligações do dia (feedbacks)', '/feedbacks', ['ligar', 'fila', 'atendimento', 'crm', 'rfm', 'pós-serviço', 'reativação']],
    ['Retornos combinados', '/feedbacks?motivo=retorno', ['agenda de retornos']],
    ['Painel do atendimento', '/feedbacks/painel', ['relatórios', 'performance dos atendentes'], 'relatorios'],
    ['Robô de oportunidades', '/feedbacks/robo', ['oportunidades'], 'oportunidades'],
  ]),
  ...t('Clientes', 'clientes', 'clientes', [
    ['Pastas Clientes', '/clientes', ['cliente', 'pasta']],
    ['Projetos dos clientes', '/clientes/projetos', ['projeto']],
    ['Relatórios (faturamento por técnico, sem nota)', '/clientes/relatorios', ['faturamento semanal', 'sem nota fiscal']],
  ]),
  ...t('Comercial', 'supervisor-vendas', 'supervisor-vendas', [['Supervisor Vendas', '/supervisor-vendas', ['visitas']]]),
  // CRM Vendas é aba do Supervisor Vendas (Fase 4, 01/12/2026)
  ...t('Comercial', 'supervisor-vendas', 'crm-vendas', [['CRM Vendas (app completo)', '/crm-vendas', ['crm', 'app de vendas', 'vendedores']]]),
  ...t('Gestão de Vendas', 'gestao-vendas', 'gestao-vendas', [
    ['Dashboard de Gestão de Vendas', '/gestao-vendas'],
    ['Vendas do Mês', '/gestao-vendas/vendas'],
    ['Ajustes por Venda', '/gestao-vendas/ajustes-venda', ['carimbo']],
    ['Custos Mensais', '/gestao-vendas/custos'],
    ['Relatórios de vendas', '/gestao-vendas/relatorios'],
  ]),
  ...t('Gestão de Vendas', 'gestao-vendas', 'vendas-modelo', [['Vendas por Modelo', '/vendas-modelo', ['modelo', 'vendas por modelo']]]), // aba da Gestão de Vendas (Fase 4)
  ...t('Comercial', 'pedidos-maquinas', 'pedidos-maquinas', [['Pedidos de Máquinas', '/propostas?aba=pedidos', ['pedido de venda', 'trator', 'faturar máquina', 'pvm']]]),
  ...t('Comercial', 'lead', 'lead', [['Captura de Leads', '/lead', ['lead']]]),
  ...t('Comercial', 'anuncios', 'anuncios', [['Meus anúncios de máquinas', '/anuncios', ['anúncio', 'olx', 'mercado livre', 'marketplace']]]),
  // Marketing: as GUIAS da faixa do módulo (ABAS_MARKETING), na mesma ordem. Mudou a guia lá = muda aqui sozinho (30/11/2026).
  // As telas que não são a 1ª de uma guia (Leads, Consórcio, Roleta, Catálogo…) ficam só na busca.
  ...ABAS_MARKETING.map((a) => ({ nome: a.label, href: a.abre || PAGINAS_MARKETING.find((p) => p.key === a.telas[0])?.href || '/marketing', area: 'Marketing', sistema: 'marketing', modulo: 'marketing', sinonimos: a.label === 'Campanhas' ? ['campanhas de marketing'] : undefined })),
  ...PAGINAS_MARKETING.filter((p) => !ABAS_MARKETING.some((a) => a.telas[0] === p.key))
    .map((p) => ({ nome: p.label, href: p.href, area: 'Marketing', sistema: 'marketing', modulo: 'marketing', oculta: true })),
  // ── Estoque
  ...t('Visual Estoque', 'consulta-estoque', 'consulta-estoque', [
    ['Visual Estoque', '/visual-estoque'],
    ['Margens (Visual Estoque)', '/visual-estoque/margens'],
    ['Alertas (Visual Estoque)', '/visual-estoque/alertas'],
  ]),
  // máquinas = Comercial (card "Pátio", 01/12/2026); as telas ainda moram no Visual Estoque
  ...t('Comercial', 'patio-maquinas', 'consulta-estoque', [
    ['Pátio', '/visual-estoque/patio', ['máquinas no pátio', 'tratores parados'], 'patio'],
    ['Showroom', '/visual-estoque/showroom', ['vitrine de máquinas'], 'showroom'],
  ]),
  ...t('Estoque', 'remessas', 'remessas', [['Remessas', '/remessas', ['remessa', 'demonstração', 'demonstracao', 'nota de demonstração', 'renovar demonstração', '5.912', 'retorno']]]),
  { nome: 'Consulta de produto', href: '/estoque', area: 'Estoque', sistema: 'consulta-omie', modulo: 'estoque', sinonimos: ['consulta estoque', 'produto', 'saldo'] },
  ...PAGINAS_ESTOQUE.map((p) => ({ nome: p.label, href: p.href, area: 'Estoque', sistema: 'consulta-omie', modulo: 'estoque', acao: p.key })),
  ...PAGINAS_AJUSTES.map((p) => ({ nome: p.label, href: p.href, area: p.foraDoNav ? 'Remessas' : 'Ajustes', sistema: p.href.startsWith('/remessas') ? 'remessas' : 'ajustes', modulo: 'ajustes', acao: p.key.split(':')[1] })),
  // abas das áreas do Financeiro novo (10/11/2026), cada uma pela sua chave
  ...CHAVES_ABAS_FINANCEIRO.filter((c) => !/^\/financeiro\/(notas|rastreio|contas-cliente|kanban-financeiro)$/.test(c.href))
    .map((c) => ({ nome: `${c.aba} (Financeiro › ${c.area})`, href: c.href, area: 'Financeiro', modulo: 'financeiro', acao: c.chave })),
  // ── Frota
  ...PAGINAS_FROTA.map((p) => ({ nome: p.href === '/frota' ? 'Frota — Hoje' : p.href === '/frota/veiculos' ? 'Frota — Veículos' : p.label, href: p.href, area: 'Frota', sistema: 'frota', modulo: 'frota', acao: p.key.slice('frota:'.length) })),
  ...t('Frota', 'pendencias', 'pendencias', [['Pendências da frota', '/pendencias', ['pendência do carro', 'pendências frota']]]),
  // ── Outros
  // abas da Central (CentralNav) — faltavam na busca até 01/12/2026 (José: "cadê a fila da central?")
  ...t('Central de Trabalho', 'tarefas', 'tickets', [
    ['Minha fila', '/fila', ['fila', 'central de trabalho', 'meus tickets', 'minhas tarefas']],
    ['Esperando (o que pedi a outros)', '/fila/esperando', ['esperando', 'pedi', 'cobrar']],
    ['Minha equipe (carga de cada um)', '/fila/equipe', ['equipe', 'carga']],
    ['Todos (lista, quadro, Gantt e calendário)', '/cronograma', ['todos', 'gantt', 'cronograma']],
    ['Visão geral da Central', '/tickets', ['visão geral', 'gerencial']],
    ['Quadros (Central de Trabalho)', '/tickets/quadros', ['tickets', 'blocos', 'ticket']],
    ['Cronograma', '/cronograma', ['agenda', 'gantt']],
    ['Pendências (tarefas)', '/tarefas', ['tarefas']],
    ['Solicitações de Compras', '/propostas?aba=compras', ['sc', 'compra']],
  ]),
  ...t('Central de Trabalho', 'reunioes', 'tickets', [
    ['Reuniões', '/reunioes', ['reunião', 'pauta', 'ata']],
  ]),
  ...t('Outros', 'agenda', undefined, [['Agenda coletiva', '/agenda', ['agenda', 'calendário', 'compromisso', 'google agenda', 'setor', 'técnicos']]]),
  ...t('Outros', 'salas', undefined, [['Sala de reunião (agenda)', '/salas', ['sala', 'reservar sala', 'agenda da sala', 'reserva']]]),
  // Opa é de todo logado (o card não tem trava) — antes pedia 'opa', que não é permissão de ninguém
  ...t('Outros', 'opa', undefined, [
    ['Opa', '/opa', ['ocorrência', 'algo fora do lugar']],
    ['Mapa da loja (Opa)', '/opa/mapa', ['planta da loja', 'andar', 'território']],
  ]),
  ...t('Peças', 'opa', 'ajustes', [['Guardar peças (Opa)', '/opa/guardar', ['guardar', 'prateleira', 'alocar'], 'caracteristicas']]),
  // ganharam card próprio (Peças e Administrativo) em 01/12/2026; as telas seguem dentro do Opa
  ...t('Peças', 'opa-pecas', undefined, [['Peças S/Estoque', '/opa/pecas', ['peça não identificada', 'pni']]]),
  ...t('Administrativo', 'patrimonio', 'patrimonio', [['Patrimônio Loja', '/opa/patrimonio', ['patrimônio', 'bens da loja', 'ferramentas', 'inventário de bens']]]),
  ...t('Outros', 'avisos', 'avisos', [['Avisos', '/avisos']]),
  ...t('Outros', 'dashboard-agro', 'dashboard-agro', [
    ['Dashboard Agro', '/dashboard-agro'],
    ['Prospecção por CAR', '/dashboard-agro?tab=prospeccao', ['car', 'imóvel rural']],
    ['Mapa dos imóveis (CAR)', '/dashboard-agro?tab=mapa'],
  ]),
  ...t('Outros', 'conhecimento', undefined, [
    ['Base de conhecimento', '/conhecimento', ['ajuda', 'manual']],
    ['Novidades do portal', '/conhecimento/novidades', ['novidades', 'o que mudou']],
  ]),
  ...t('Treinamento', 'treinamento', undefined, [
    ['Minhas trilhas', '/treinamento', ['treinamento', 'prova', 'curso']],
    ['Trilhas (montar e editar)', '/treinamento/trilhas', ['trilha']],
    ['Equipe no treinamento', '/treinamento/equipe', ['quem está atrasado']],
  ]),
  ...t('Procedimentos (POP)', 'pops', undefined, [
    ['Mapa de processos (POP)', '/pops', ['pop', 'procedimento', 'processo']],
    ['Minha fila de POPs', '/pops/minhas', ['checklist', 'aprovar pop', 'ciência']],
    ['Fora do POP', '/pops/fora', ['fora do pop']],
    ['Roteiros na OS (POP)', '/pops/roteiros', ['roteiro', 'checklist da os']],
    ['Painel dos POPs', '/pops/painel', ['painel pop']],
  ]),
  ...t('Outros', 'configuracoes', 'admin', [
    ['Administração', '/admin', ['usuários', 'permissões']],
    ['Permissões (departamentos e pacotes)', '/admin/permissoes', ['permissão', 'pacote', 'departamento']],
  ]),
  // abas do Configurações admin (Fase 4) — só admin (as chaves não são de ninguém; admin passa sempre)
  ...t('Configurações admin', 'configuracoes', 'agendamentos', [['Robôs (agendamentos)', '/agendamentos', ['robô', 'cron', 'agendador', 'casa de máquinas']]]),
  ...t('Configurações admin', 'configuracoes', 'tratorilson', [['Tratorilson (assistente)', '/tratorilson', ['ia', 'assistente', 'ensinar']]]),
  ...t('Administrativo', 'curriculos', 'curriculos', [['Currículos', '/admin/curriculos', ['currículo', 'candidatos', 'vagas', 'rh', 'contratação']]]),
]

/** Sem acento e minúsculo — "orcamento" acha "Orçamentos". */
export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * Nota de quanto `alvo` casa com a busca `q` (já normalizada). Menor = melhor;
 * null = não casa. Exato < começa com < palavra começa com < contém.
 */
export function relevancia(alvo: string, q: string): number | null {
  const a = normalizar(alvo)
  if (!q) return null
  if (a === q) return 0
  if (a.startsWith(q)) return 1
  if (a.split(/[\s/(),—-]+/).some((p) => p.startsWith(q))) return 2
  if (a.includes(q)) return 3
  return null
}

/** Telas que casam com a busca, da mais exata para a menos. */
export function buscarTelas(telas: Tela[], busca: string, limite = 12): Tela[] {
  const q = normalizar(busca)
  if (!q) return []
  const notas: { tela: Tela; nota: number }[] = []
  for (const tela of telas) {
    const pelonome = relevancia(tela.nome, q)
    // Sinônimo conta um pouco menos que o nome; o módulo ("área") menos ainda.
    const pelosin = Math.min(...(tela.sinonimos || []).map((s) => relevancia(s, q)).filter((n): n is number => n !== null).map((n) => n + 1), Infinity)
    const pelaarea = relevancia(tela.area, q)
    const nota = Math.min(pelonome ?? Infinity, pelosin, pelaarea !== null ? pelaarea + 4 : Infinity)
    if (nota !== Infinity) notas.push({ tela, nota })
  }
  return notas
    .sort((x, y) => x.nota - y.nota || x.tela.nome.length - y.tela.nome.length)
    .slice(0, limite)
    .map((n) => n.tela)
}
