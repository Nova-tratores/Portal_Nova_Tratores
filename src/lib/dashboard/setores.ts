// Dashboard por setor (José, 10/11/2026 — escolhida a "Opção 6" da página de teste).
// Cada módulo mora em UM setor.
// Reorganização 01/12/2026: a gaveta "Adicionais" virou Administrativo, Dia a dia e Ajuda e sistema.
// "Painéis" (Planta Viva, Painel Omie) fica COMO ESTAVA até o José montar o setor da Diretoria — não mexer nele
// nem na Visão da empresa (segue só no botão da entrada). Análise completa: docs/reorganizacao-modulos.md
//
// ⚠️ FONTE ÚNICA: o menu lateral (PortalLayout) agrupa por aqui (pelo href). Mudou o setor aqui =
//    muda no dashboard, no menu, na faixa do PPV (PecasNav) e na tela de Atividades.
// ⚠️ Permissão: módulo SEM `modulo` aparece para TODO usuário logado (Agenda, Sala, POP…).
//    Módulo novo no portal = entrada nova aqui, com o `modulo` de permissão certo.
// `nome` = o MESMO nome que o módulo mostra lá dentro (José, 16/11: nome diferente confunde). `nomeAntigo` guarda o nome novo sugerido em 10/11 — a busca acha pelos dois.
import {
  Settings, ClipboardList, ListChecks, Wrench, FileText, DollarSign, Activity,
  BarChart3, Users, Package, ClipboardCheck, Map, Calculator, Eye, Camera, Wheat, Megaphone,
  TrendingUp, Server, MapPin, ShieldCheck, Building, LayoutGrid, AlertCircle, Headset,
  Truck, UserPlus, Tractor, BookOpen, CalendarClock, CalendarDays, Radar, GraduationCap, SlidersHorizontal,
  Landmark, Sun, LifeBuoy, Warehouse, PackageX, Armchair, UserSearch, Gauge, AlertOctagon, Fingerprint,
  type LucideIcon,
} from 'lucide-react'

export type SetorKey = 'comercial' | 'posvendas' | 'pecas' | 'financeiro' | 'administrativo' | 'diadia' | 'ajuda' | 'paineis'

export interface Setor { key: SetorKey; nome: string; cor: string; icon: LucideIcon; resumo: string }

export interface ModuloDash {
  id: string            // mesmo id dos cards antigos (auditoria, favoritos e TELAS.sistema usam)
  nome: string
  nomeAntigo?: string
  frase: string         // o que se FAZ na tela (não repetir o nome)
  href: string
  icon: LucideIcon
  setor: SetorKey
  /** Aparece TAMBÉM nesses setores (módulo compartilhado: ex. Orçamentos mora no Pós-Vendas e aparece em Peças). */
  tambem?: SetorKey[]
  modulo?: string      // permissão; sem = todo logado
  /** Outras permissões que TAMBÉM abrem (a mesma regra da tela: ex. Central = tickets OU tarefas OU cronograma). */
  alternativas?: string[]
  acao?: string         // permissão granular: pode(modulo, acao)
  externo?: boolean
}

export const SETORES: Setor[] = [
  { key: 'comercial',      nome: 'Comercial',       cor: '#DC2626', icon: Building,   resumo: 'Vender trator e implemento' },
  { key: 'posvendas',      nome: 'Pós-Vendas',      cor: '#0EA5E9', icon: Settings,   resumo: 'OS, revisão, garantia e técnicos' },
  { key: 'pecas',          nome: 'Peças',           cor: '#F97316', icon: Package,    resumo: 'Venda de peças e estoque' },
  { key: 'financeiro',     nome: 'Financeiro',      cor: '#10B981', icon: DollarSign, resumo: 'Contas, notas e resultado' },
  { key: 'administrativo', nome: 'Administrativo',  cor: '#1E40AF', icon: Landmark,   resumo: 'Frota, patrimônio e RH' },
  { key: 'diadia',         nome: 'Dia a dia',       cor: '#0D9488', icon: Sun,        resumo: 'Tarefas, agenda, avisos e clientes' },
  { key: 'ajuda',          nome: 'Ajuda e sistema', cor: '#64748B', icon: LifeBuoy,   resumo: 'Procedimentos, manuais e acessos' },
  // como estava em Adicionais › Painéis; vira o setor da Diretoria quando o José montar
  { key: 'paineis',        nome: 'Painéis',         cor: '#7C3AED', icon: Gauge,      resumo: 'A empresa vista de cima' },
]

export const MODULOS: ModuloDash[] = [
  // ── Comercial
  { id: 'proposta-comercial', nome: 'Proposta Comercial', nomeAntigo: 'Propostas', frase: 'Montar a proposta em PDF para o cliente', href: '/propostas', icon: FileText, setor: 'comercial', modulo: 'propostas' },
  { id: 'pedidos-maquinas', nome: 'Pedidos de Máquinas', frase: 'Pedido de venda da máquina, com as parcelas da proposta', href: '/propostas?aba=pedidos', icon: Tractor, setor: 'comercial', modulo: 'pedidos-maquinas' },
  { id: 'feedbacks', nome: 'Feedbacks & CRM', nomeAntigo: 'CRM e Retornos', frase: 'Oportunidades e follow-up', href: '/feedbacks', icon: Megaphone, setor: 'comercial', modulo: 'feedbacks' },
  { id: 'inteligencia-vendas', nome: 'Inteligência de Vendas', frase: 'Quem renovar, onde focar', href: '/inteligencia-vendas', icon: Radar, setor: 'comercial', modulo: 'inteligencia-vendas' },
  { id: 'supervisor-vendas', nome: 'Supervisor Vendas', nomeAntigo: 'Equipe de Vendas', frase: 'Vendedores, visitas e mapa', href: '/supervisor-vendas', icon: TrendingUp, setor: 'comercial', modulo: 'supervisor-vendas', alternativas: ['crm-vendas'] }, // CRM Vendas é aba daqui (Fase 4, 01/12/2026)
  { id: 'gestao-vendas', nome: 'Gestão de Vendas', nomeAntigo: 'Margem e Comissão', frase: 'Resultado do mês por vendedor', href: '/gestao-vendas', icon: BarChart3, setor: 'comercial', modulo: 'gestao-vendas', alternativas: ['vendas-modelo'] }, // Vendas por Modelo é aba daqui (Fase 4)
  // máquina parada no pátio é estoque do Comercial (a tela ainda mora no Visual Estoque — Fase 4)
  { id: 'patio-maquinas', nome: 'Pátio', nomeAntigo: 'Pátio de Máquinas', frase: 'Máquinas no pátio e no showroom', href: '/visual-estoque/patio', icon: Warehouse, setor: 'comercial', modulo: 'consulta-estoque', acao: 'patio' },
  { id: 'marketing', nome: 'Controle Marketing', nomeAntigo: 'Marketing & Eventos', frase: 'Site, redes sociais, campanhas e eventos: investimento, leads e retorno', href: '/marketing', icon: Megaphone, setor: 'comercial', modulo: 'marketing' },
  { id: 'anuncios', nome: 'Meus anúncios', nomeAntigo: 'Anúncios das máquinas', frase: 'Remover, renovar e registrar anúncios das máquinas, pelo celular', href: '/anuncios', icon: Megaphone, setor: 'comercial', modulo: 'anuncios' },
  { id: 'lead', nome: 'Captura de Leads', nomeAntigo: 'Anotar Lead', frase: 'Anotar o contato no estande, pelo celular', href: '/lead', icon: UserPlus, setor: 'comercial', modulo: 'lead' },
  // prospecção por CAR = Comercial (antes em Adicionais › Painéis)
  { id: 'dashboard-agro', nome: 'Dashboard Agro', frase: 'Prospecção no campo: imóveis rurais (CAR) e culturas', href: '/dashboard-agro', icon: Wheat, setor: 'comercial', modulo: 'dashboard-agro' },

  // ── Pós-Vendas
  { id: 'pos', nome: 'Pós-Vendas (OS)', nomeAntigo: 'Ordens de Serviço', frase: 'Abrir, acompanhar e faturar as OS', href: '/pos', icon: Settings, setor: 'posvendas', modulo: 'pos' },
  { id: 'lousa', nome: 'Lousa Virtual', nomeAntigo: 'Quadro da Oficina', frase: 'Quem faz o quê em cada dia da semana', href: '/lousa', icon: ClipboardCheck, setor: 'posvendas', modulo: 'lousa' },
  // COMPARTILHADO (José, 01/12/2026): mora no Pós-Vendas (aprovado vira OS) e aparece também em Peças,
  // com a faixa de cada setor (/pecas/orcamentos = faixa do PPV) — os dois setores veem a mesma lista.
  { id: 'orcamentos', nome: 'Orçamentos', frase: 'Peças, mão de obra e deslocamento. Aprovado, vira OS', href: '/orcamentos', icon: Calculator, setor: 'posvendas', tambem: ['pecas'], modulo: 'orcamentos' },
  { id: 'garantias', nome: 'Garantias', frase: 'Pedido à fábrica e cobrança ao cliente', href: '/garantias', icon: ShieldCheck, setor: 'posvendas', modulo: 'garantias' },
  { id: 'controle-revisao', nome: 'Controle de Revisões', nomeAntigo: 'Revisões', frase: 'Quais tratores estão com revisão vencendo', href: '/revisoes', icon: Wrench, setor: 'posvendas', modulo: 'revisoes' },
  { id: 'mecanicos', nome: 'Gestão Pós Vendas', nomeAntigo: 'Painel dos Técnicos', frase: 'Jornada, resultado e comissão dos técnicos', href: '/mecanicos', icon: Users, setor: 'posvendas', modulo: 'mecanicos' },
  { id: 'sat', nome: 'SAT Digital', nomeAntigo: 'Chamados (SAT)', frase: 'Pedidos de atendimento que chegam dos clientes', href: '/sat', icon: Headset, setor: 'posvendas' },
  { id: 'mapa-geral', nome: 'Mapa Técnico', nomeAntigo: 'Mapa dos Técnicos', frase: 'Onde está cada técnico agora', href: '/mapa-geral', icon: Map, setor: 'posvendas', modulo: 'mapa', alternativas: ['frota'] },
  { id: 'boletins', nome: 'Boletins das fábricas', frase: 'Boletins da Mahindra e das outras marcas, e os tratores de cada campanha', href: '/boletins', icon: FileText, setor: 'posvendas', modulo: 'boletins', alternativas: ['pos', 'garantias', 'revisoes', 'ppv', 'mecanicos'] }, // ver = lib/boletins/acesso.ts
  { id: 'fotos-tecnicos', nome: 'Fotos dos Técnicos', nomeAntigo: 'Fotos das OS', frase: 'O que os técnicos fotografaram em campo', href: '/fotos-tecnicos', icon: Camera, setor: 'posvendas', modulo: 'fotos-tecnicos' },

  // ── Peças
  { id: 'ppv', nome: 'Peças (Pedido de Venda)', nomeAntigo: 'Pedidos de Peças', frase: 'Vender peça e acompanhar o pedido', href: '/ppv', icon: Package, setor: 'pecas', modulo: 'ppv' },
  { id: 'consulta-omie', nome: 'Consulta Estoque', nomeAntigo: 'Estoque', frase: 'Saldo, custo e curva ABC', href: '/estoque', icon: Eye, setor: 'pecas', modulo: 'estoque' },
  { id: 'consulta-estoque', nome: 'Visual Estoque', nomeAntigo: 'Vitrine do Estoque', frase: 'Ver as peças com foto, como numa loja', href: '/visual-estoque', icon: BarChart3, setor: 'pecas', modulo: 'consulta-estoque' },
  { id: 'remessas', nome: 'Remessas', frase: 'Remessas de peças: garantia, OS e conserto (demonstração de máquina fica em Proposta Comercial)', href: '/remessas', icon: Truck, setor: 'pecas', modulo: 'remessas' },
  { id: 'estoque-recebimentos', nome: 'Entrada de mercadoria', nomeAntigo: 'Recebimentos', frase: 'Conferir a nota do fornecedor e dar entrada no estoque', href: '/estoque/recebimentos', icon: Package, setor: 'pecas', modulo: 'estoque', acao: 'recebimentos' },
  { id: 'estoque-notas-entrada', nome: 'Notas de Entrada', nomeAntigo: 'Notas de Compra', frase: 'Notas de entrada, DANFE e custo', href: '/estoque/notas-entrada', icon: FileText, setor: 'pecas', modulo: 'estoque', acao: 'notas-entrada' },
  { id: 'estoque-movimentacao', nome: 'Movimentação de Produto', nomeAntigo: 'Entradas e Saídas', frase: 'Tudo que entrou e saiu de um item', href: '/estoque/movimentacao-produto', icon: Activity, setor: 'pecas', modulo: 'estoque', acao: 'movimentacao-produto' },
  // ferramenta do estoque (custo, inventário, cadastro) — antes em Adicionais
  { id: 'ajustes', nome: 'Ajustes Estoque', nomeAntigo: 'Ajustes de Estoque', frase: 'Custo, inventário, cadastro e famílias', href: '/ajustes', icon: SlidersHorizontal, setor: 'pecas', modulo: 'ajustes' },
  // estava escondido dentro do Opa (01/12/2026)
  { id: 'opa-pecas', nome: 'Peças S/Estoque', nomeAntigo: 'Peças não identificadas', frase: 'Peça sem cadastro: captar, verificar e separar', href: '/opa/pecas', icon: PackageX, setor: 'pecas', modulo: 'opa-pecas' },

  // ── Financeiro
  { id: 'sistema-financeiro', nome: 'Financeiro', nomeAntigo: 'Contas a Pagar e Receber', frase: 'Boletos, notas e chamados do financeiro', href: '/financeiro', icon: DollarSign, setor: 'financeiro', modulo: 'financeiro' },
  { id: 'financeiro-contas-cliente', nome: 'Contas do Cliente', frase: 'O que cada cliente ou fornecedor deve, e a calculadora de dívida', href: '/financeiro/contas-cliente', icon: Calculator, setor: 'financeiro', modulo: 'financeiro', acao: 'contas-cliente' },
  { id: 'financeiro-notas', nome: 'Notas Fiscais', nomeAntigo: 'Notas Fiscais (todas)', frase: 'PDF e XML guardados no portal', href: '/financeiro/notas', icon: FileText, setor: 'financeiro', modulo: 'financeiro', acao: 'notas' },
  { id: 'dre', nome: 'DRE Financeiro', nomeAntigo: 'Resultado (DRE)', frase: 'Quanto a empresa ganhou ou perdeu no mês', href: '/dre-financeiro', icon: TrendingUp, setor: 'financeiro', modulo: 'dre' },

  // ── Administrativo (novo, 01/12/2026)
  { id: 'frota', nome: 'Frota', frase: 'Carros, abastecimento, multas e documentos', href: '/frota', icon: Truck, setor: 'administrativo', modulo: 'frota' },
  { id: 'pendencias', nome: 'Pendências da frota', nomeAntigo: 'Problemas nos Carros', frase: 'Avisar um problema no carro, com foto', href: '/pendencias', icon: Wrench, setor: 'administrativo', modulo: 'pendencias' },
  // estava escondido dentro do Opa
  { id: 'patrimonio', nome: 'Patrimônio Loja', nomeAntigo: 'Bens da loja', frase: 'Ferramentas e bens da loja: onde estão e com quem', href: '/opa/patrimonio', icon: Armchair, setor: 'administrativo', modulo: 'patrimonio' },
  // RH: candidatos do "Trabalhe conosco" (/vagas). Só admin (a tela fica dentro de /admin)
  { id: 'curriculos', nome: 'Currículos', nomeAntigo: 'Trabalhe conosco', frase: 'Candidatos que mandaram currículo pelo site', href: '/admin/curriculos', icon: UserSearch, setor: 'administrativo', modulo: 'curriculos' },
  // Ocorrências de todos os funcionários por mês/ano + liga de cada um (José, 08/12/2026)
  { id: 'ocorrencias-empresa', nome: 'Ocorrências', frase: 'Ocorrências de todos, por mês, e a liga de cada um', href: '/ocorrencias-empresa', icon: AlertOctagon, setor: 'administrativo', modulo: 'ocorrencias-empresa' },
  // Ponto (Pontotel → portal, 08/12/2026): por enquanto o RH envia o AFD; as telas do dia/semana vêm nas Etapas 1.4/1.5
  { id: 'ponto', nome: 'Ponto', frase: 'Quem bateu, atrasos, trocas de almoço e o mês de cada um', href: '/ponto', icon: Fingerprint, setor: 'administrativo', modulo: 'ponto' },

  // ── Dia a dia (servem a todos os setores)
  { id: 'tarefas', nome: 'Central de Trabalho', frase: 'Tarefas e tickets de todos', href: '/fila', icon: ClipboardCheck, setor: 'diadia', modulo: 'tickets', alternativas: ['tarefas', 'cronograma'] },
  { id: 'agenda', nome: 'Agenda', frase: 'Compromissos de todos, por setor', href: '/agenda', icon: CalendarDays, setor: 'diadia' },
  { id: 'reunioes', nome: 'Reuniões', frase: 'Pauta antes, ata depois', href: '/reunioes', icon: CalendarClock, setor: 'diadia', modulo: 'tickets', alternativas: ['tarefas', 'cronograma'] },
  { id: 'salas', nome: 'Sala de reunião', nomeAntigo: 'Reservar Sala', frase: 'Ver se a sala está livre e marcar horário', href: '/salas', icon: MapPin, setor: 'diadia' },
  { id: 'app-requisicoes', nome: 'Requisições', frase: 'Pedir material ou serviço', href: '/requisicoes', icon: ClipboardList, setor: 'diadia', modulo: 'requisicoes' },
  { id: 'avisos', nome: 'Avisos', frase: 'Comunicados para a equipe', href: '/avisos', icon: Megaphone, setor: 'diadia', modulo: 'avisos' },
  { id: 'opa', nome: 'Opa', nomeAntigo: 'Opa! Ocorrências', frase: 'Avisar algo fora do lugar', href: '/opa', icon: AlertCircle, setor: 'diadia' },
  // a pasta do cliente serve a todos (antes: Pós-Vendas no dashboard, Comercial na busca)
  { id: 'clientes', nome: 'Clientes', nomeAntigo: 'Pasta do Cliente', frase: 'Tudo de cada cliente: OS, pedidos e notas', href: '/clientes', icon: Building, setor: 'diadia', modulo: 'clientes' },

  // ── Ajuda e sistema
  { id: 'pops', nome: 'Procedimentos (POP)', frase: 'Passo a passo de cada área', href: '/pops', icon: ListChecks, setor: 'ajuda' },
  { id: 'conhecimento', nome: 'Base de conhecimento', nomeAntigo: 'Como Usar o Portal', frase: 'Explicação de cada tela, passo a passo', href: '/conhecimento', icon: BookOpen, setor: 'ajuda' },
  { id: 'treinamento', nome: 'Treinamento', frase: 'Trilhas da sua área: ler, fazer a prova e ficar em dia', href: '/treinamento', icon: GraduationCap, setor: 'ajuda' },
  { id: 'configuracoes', nome: 'Configurações admin', nomeAntigo: 'Usuários e Permissões', frase: 'Quem entra no portal e o que cada um vê', href: '/admin', icon: Settings, setor: 'ajuda', modulo: 'admin' },
  // estava só no menu lateral
  { id: 'atividades', nome: 'Atividades', nomeAntigo: 'Histórico do portal', frase: 'Quem fez o quê, e quando', href: '/atividades', icon: Activity, setor: 'ajuda', modulo: 'atividades' },
  { id: 'back-nova', nome: 'Back Nova', frase: 'Sistema backend', href: 'https://back.novatratores.com', icon: Server, setor: 'ajuda', modulo: 'back-nova', externo: true },

  // ── Painéis: COMO ESTAVA (José, 01/12/2026 — ele vai montar o setor da Diretoria; não mexer)
  { id: 'planta', nome: 'Planta Viva', frase: 'A empresa vista de cima', href: '/planta', icon: LayoutGrid, setor: 'paineis', modulo: 'planta' },
  { id: 'painel-omie', nome: 'Painel Omie', nomeAntigo: 'Relatórios Omie', frase: 'Oficina, peças, comercial e comissões', href: '/painel-omie', icon: BarChart3, setor: 'paineis', modulo: 'painel-omie' },
]

/** Quem vê o card (dashboard, menu lateral e faixa do PPV usam esta MESMA regra — 01/12/2026). */
export function podeVerModulo(m: ModuloDash, temAcesso: (mod: string) => boolean, pode: (mod: string, acao?: string) => boolean): boolean {
  if (!m.modulo) return true
  if (m.acao ? pode(m.modulo, m.acao) : temAcesso(m.modulo)) return true
  return !!m.alternativas?.some((a) => temAcesso(a))
}

/** O módulo aparece no setor `k`? (o setor dele ou um dos `tambem`) */
export const estaNoSetor = (m: ModuloDash, k: SetorKey) => m.setor === k || !!m.tambem?.includes(k)

export const corDoSetor =(k: SetorKey) => SETORES.find(s => s.key === k)?.cor ?? '#64748B'
