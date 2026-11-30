// Inspetor do Portal (José, 30/11/2026): "um robô que analisa o portal 4 vezes por dia e diz o que precisa melhorar:
// bugs, fluxos mal feitos, design quebrado ou diferente do resto. Desde quando um trator chega e vendemos, prestamos
// manutenção e revisão, até venda de peças ou serviços isolados" + "inclui os OPAs também, POP… tudo".
// Regras PURAS (sem banco, sem disco): as etapas da jornada da empresa que o robô visita, uma por rodada,
// em ordem; qual é a próxima; e como medir "coisa parada" numa tabela de fases.

export interface Medicao {
  /** tabela no Supabase */
  tabela: string
  /** nome que a IA e a tela leem */
  rotulo: string
  /** coluna da fase/status */
  fase: string
  /** coluna da data em que entrou na fase (ou criou); sem ela, só conta por fase */
  data?: string
  /** só linhas com esta coluna nula (ex.: deleted_at) */
  semExcluir?: string
}

export interface Frente {
  id: string
  /** curto, aparece na faixa da jornada */
  nome: string
  /** o que esta etapa é na empresa (vai para a IA) */
  descricao: string
  /** nomes de pastas: app/(portal)/X, app/(portal)/(servicos)/X, app/X, components/X, lib/X, app/api/X */
  modulos: string[]
  /** arquivos/pastas avulsos (ex.: o layout do portal na etapa do visual) */
  extras?: string[]
  /** documentos de docs/ que ajudam nesta etapa */
  docs?: string[]
  medicoes?: Medicao[]
  /** rotas do portal (prefixo) para ler o uso */
  rotas: string[]
}

// Ordem = a vida de um trator na Nova Tratores (docs/mapa-da-empresa/levantamento.md).
export const FRENTES: Frente[] = [
  {
    id: 'chegada', nome: 'Máquina chega', rotas: ['/estoque', '/visual-estoque', '/remessas', '/ajustes'],
    descricao: 'A máquina ou a peça chega da fábrica/fornecedor: recebimento (sync da Omie), entrada no estoque, preço de venda sugerido, locação, etiquetas, remessas (demonstração, garantia, conserto) e os ajustes de cadastro com a Omie.',
    modulos: ['estoque', 'visual-estoque', 'remessas', 'ajustes', 'etiquetas'],
    medicoes: [{ tabela: 'remessas', rotulo: 'Remessas (notas de saída)', fase: 'status', data: 'atualizado_em' }],
  },
  {
    id: 'venda', nome: 'Venda da máquina', rotas: ['/propostas', '/crm-vendas', '/lead', '/gestao-vendas', '/inteligencia-vendas', '/pedidos-maquinas', '/supervisor-vendas', '/vendas-modelo'],
    descricao: 'Lead (feira, app do vendedor, prospecção, recompra) → proposta → crédito/banco → vendido ou não vendido (motivo) → pedido de máquina → Omie → faturamento → comissão e margem. Consórcio também.',
    modulos: ['propostas', 'crm-vendas', 'lead', 'gestao-vendas', 'inteligencia-vendas', 'pedidos-maquinas', 'supervisor-vendas', 'supervisor', 'vendas-modelo', 'vendas-app', 'consorcio'],
    medicoes: [
      { tabela: 'Formulario', rotulo: 'Propostas', fase: 'status', data: 'status_desde', semExcluir: 'deleted_at' },
      { tabela: 'pedidos_maquinas', rotulo: 'Pedidos de máquina', fase: 'status', data: 'status_desde' },
    ],
  },
  {
    id: 'oficina', nome: 'Oficina (OS)', rotas: ['/pos', '/mecanicos', '/agenda-tecnicos', '/painel-mecanicos', '/sat', '/lousa', '/cronograma', '/agenda', '/fila'],
    descricao: 'Entrega técnica, manutenção e serviço avulso: pedido de atendimento (SAT, WhatsApp, telefone) → OS (orçamento) → aprovação → agendamento → execução pelo técnico (app NT_Mecanicos) → relatório → Tratorilson preenche → Enviar Omie → cobrando cliente → faturada → concluída.',
    modulos: ['pos', 'mecanicos', 'agenda-tecnicos', 'painel-mecanicos', 'sat', 'lousa', 'cronograma', 'agenda', 'fila', 'servicos', 'fases', 'faturamento', 'nfse'],
    medicoes: [{ tabela: 'Ordem_Servico', rotulo: 'Ordens de serviço', fase: 'Status', data: 'Data' }],
  },
  {
    id: 'revisao', nome: 'Revisão, garantia e satisfação', rotas: ['/revisoes', '/garantias', '/feedbacks', '/crm'],
    descricao: 'Depois da venda e do serviço: régua de revisões por chassi (50h, 300h…), garantia com a fábrica (Mahindra/Kuhn, peças devolvidas, ressarcimento, cobrança do cliente), ligação de satisfação (CRM automático), oportunidades de nova venda.',
    modulos: ['revisoes', 'garantias', 'feedbacks', 'crm', 'garantia-cliente', 'inspecoes', 'mahindra'],
    medicoes: [{ tabela: 'garantias', rotulo: 'Garantias', fase: 'status', data: 'updated_at' }],
  },
  {
    id: 'pecas', nome: 'Peças e compras', rotas: ['/ppv', '/orcamentos', '/requisicoes'],
    descricao: 'Venda de peças no balcão e para a oficina (PPV: pedido → reserva → retirada por QR → Omie → faturado), orçamentos, catálogos, e as compras: requisição (cotação, alçada do diretor ≥ R$ 200), sugestão de compra, solicitação de compras.',
    modulos: ['ppv', 'orcamentos', 'requisicoes', 'pecas', 'catalogo', 'carrinhos', 'produtos', 'opa-pecas', 'fornecedores', 'autorizacoes'],
    medicoes: [
      { tabela: 'pedidos', rotulo: 'Pedidos de peças (PPV)', fase: 'status', data: 'status_desde' },
      { tabela: 'Requisicao', rotulo: 'Requisições de compra', fase: 'status', data: 'created_at' },
    ],
  },
  {
    id: 'financeiro', nome: 'Financeiro', rotas: ['/financeiro', '/dre-financeiro', '/conferencia-custos', '/war-room', '/painel-omie', '/consulta-omie'],
    descricao: 'Cobrar (card de cobrança: gerar boleto → enviar ao cliente → aguardando → pago/vencido → recobrança) e pagar (contas a pagar com checklist → Omie), DRE, conferência de custos, War Room (meta R$ 2 mi até 31/12/2026), comissões.',
    modulos: ['financeiro', 'dre-financeiro', 'conferencia-custos', 'war-room', 'painel-omie', 'consulta-omie', 'recibos', 'pagamento', 'omie', 'omie-massa'],
    medicoes: [{ tabela: 'finan_pagar', rotulo: 'Contas a pagar', fase: 'status', data: 'criado_em' }],
  },
  {
    id: 'equipe', nome: 'Equipe: OPA, POP, tickets', rotas: ['/opa', '/pops', '/tickets', '/reunioes', '/salas', '/treinamento', '/tarefas', '/atividades', '/conhecimento', '/ideias', '/avisos'],
    descricao: 'Como a equipe se organiza: OPA (qualquer um aponta algo fora do lugar), POPs (procedimentos com revisão periódica), tickets e a Central de Trabalho, reuniões, salas, treinamento, conhecimento, avisos.',
    modulos: ['opa', 'pops', 'tickets', 'trabalho', 'reunioes', 'salas', 'treinamento', 'tarefas', 'atividades', 'conhecimento', 'ideias', 'avisos', 'processos', 'organograma', 'ocorrencias'],
    medicoes: [
      { tabela: 'portal_opas', rotulo: 'OPAs', fase: 'status', data: 'created_at' },
      { tabela: 'tickets', rotulo: 'Tickets', fase: 'status', data: 'ultima_atividade_em' },
    ],
  },
  {
    id: 'apoio', nome: 'Frota, clientes e administração', rotas: ['/frota', '/abastecimento', '/pendencias', '/clientes', '/admin', '/empresa', '/planta', '/dashboard', '/meu-painel'],
    descricao: 'O que sustenta o resto: frota (carros dos técnicos e vendedores, abastecimento, pendências), pasta de clientes, administração (permissões, usuários), tela do diretor, dashboard de cada pessoa, Tratorilson.',
    modulos: ['frota', 'abastecimento', 'pendencias', 'clientes', 'admin', 'permissoes', 'empresa', 'planta', 'dashboard', 'meu-painel', 'tratorilson', 'assistente', 'dashboard-agro', 'agro', 'patrimonio', 'rh'],
  },
  {
    id: 'visual', nome: 'Visual do portal', rotas: [],
    descricao: 'O portal inteiro como uma coisa só: o layout comum, as abas, cores, fontes, botões e tabelas. Procurar telas com cara diferente do resto, texto cinza difícil de ler, coisa que quebra no celular, botão sem retorno.',
    modulos: ['comum', 'tabela'],
    extras: ['src/components/PortalLayout.tsx', 'src/components/abas-modulo.css', 'src/app/globals.css', 'src/app/(portal)/layout.tsx', 'src/lib/tema'],
    docs: ['docs/padrao-telas.md', 'docs/design-marketing.md', 'docs/estilo-pos-newportal.md'],
  },
]

/** Pastas do (portal) que não são módulo (grupos, testes). */
const IGNORAR = /^(layout\.tsx|\(servicos\)|teste-.*|split|dev)$/i

/**
 * Etapa extra "Outros módulos" com toda pasta de tela que nenhuma etapa cobre — José: "tudo".
 * Módulo novo amanhã entra sozinho na ronda. `pastas` = nomes das pastas de src/app/(portal) e (servicos).
 */
export function frentesComOutros(pastas: string[]): Frente[] {
  const cobertos = new Set(FRENTES.flatMap((f) => f.modulos))
  const sobra = [...new Set(pastas)].filter((p) => !IGNORAR.test(p) && !cobertos.has(p)).sort()
  if (!sobra.length) return FRENTES
  return [...FRENTES, {
    id: 'outros', nome: 'Outros módulos', modulos: sobra, rotas: sobra.map((p) => `/${p}`),
    descricao: `Telas do portal que não entram nas outras etapas: ${sobra.join(', ')}.`,
  }]
}

/** Próxima etapa da ronda: a que vem depois da última visitada (dá a volta). */
export function proximaFrente(frentes: Frente[], ultima: string | null | undefined): Frente {
  const i = frentes.findIndex((f) => f.id === ultima)
  return frentes[(i + 1) % frentes.length]
}

// ---------------------------------------------------------------- medir coisa parada
/** Fases que significam "acabou" (não contam como parada). */
const FIM = /^(conclu|cancel|fechad|resolvid|faturad|pag[oa]|exclu|lixeira|financeiro$|aprovad|rejeitad|vendid|n[aã]o vendid|perdid|arquivad|entregue|devolvid)/i
export const ehFim = (fase: string) => FIM.test(fase.trim())

export interface ResumoFase { fase: string; total: number; parados15: number; maisAntigoDias: number | null }

/** Agrupa as linhas por fase (só as que não acabaram), com quantas estão paradas há mais de 15 dias. */
export function resumirFases(linhas: { fase: unknown; data?: unknown }[], agora = Date.now()): ResumoFase[] {
  const m = new Map<string, ResumoFase>()
  for (const l of linhas) {
    const fase = String(l.fase ?? '(sem fase)').trim() || '(sem fase)'
    if (ehFim(fase)) continue
    const r = m.get(fase) || { fase, total: 0, parados15: 0, maisAntigoDias: null }
    r.total++
    const t = l.data ? new Date(String(l.data)).getTime() : NaN
    if (Number.isFinite(t)) {
      const dias = Math.floor((agora - t) / 86_400_000)
      if (dias > 15) r.parados15++
      if (r.maisAntigoDias == null || dias > r.maisAntigoDias) r.maisAntigoDias = dias
    }
    m.set(fase, r)
  }
  return [...m.values()].sort((a, b) => b.total - a.total)
}

export function textoFases(rotulo: string, fases: ResumoFase[]): string {
  if (!fases.length) return `${rotulo}: nada em aberto.`
  return `${rotulo} em aberto, por fase:\n` + fases.map((f) =>
    `  - "${f.fase}": ${f.total}${f.parados15 ? ` (${f.parados15} há mais de 15 dias)` : ''}${f.maisAntigoDias != null ? `, o mais antigo há ${f.maisAntigoDias} dias` : ''}`).join('\n')
}

// ---------------------------------------------------------------- achados
export const TIPOS = ['bug', 'fluxo', 'design', 'ideia'] as const
export const GRAVIDADES = ['alta', 'media', 'baixa'] as const
export const ESFORCOS = ['pequeno', 'medio', 'grande'] as const
export type Tipo = typeof TIPOS[number]
export type Gravidade = typeof GRAVIDADES[number]

export interface AchadoIA {
  tipo: Tipo; gravidade: Gravidade; titulo: string; onde: string; o_que_acontece: string
  por_que_importa: string; sugestao: string; evidencia: string; esforco: typeof ESFORCOS[number]; repete_de: string
}

const corta = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const um = <T extends string>(v: unknown, lista: readonly T[], padrao: T): T => (lista.includes(v as T) ? (v as T) : padrao)

/** Limpa o que a IA devolveu (nunca confia no formato): sem título = descarta; máx. 8 por rodada. */
export function limparAchados(bruto: unknown): AchadoIA[] {
  const lista = (bruto && typeof bruto === 'object' && Array.isArray((bruto as { achados?: unknown }).achados))
    ? (bruto as { achados: unknown[] }).achados : []
  return lista.map((x) => {
    const a = (x || {}) as Record<string, unknown>
    return {
      tipo: um(a.tipo, TIPOS, 'ideia'), gravidade: um(a.gravidade, GRAVIDADES, 'media'), esforco: um(a.esforco, ESFORCOS, 'medio'),
      titulo: corta(a.titulo, 140), onde: corta(a.onde, 300), o_que_acontece: corta(a.o_que_acontece, 1200),
      por_que_importa: corta(a.por_que_importa, 800), sugestao: corta(a.sugestao, 1200), evidencia: corta(a.evidencia, 800),
      repete_de: corta(a.repete_de, 20).replace(/\D/g, ''),
    }
  }).filter((a) => a.titulo.length >= 4).slice(0, 8)
}
