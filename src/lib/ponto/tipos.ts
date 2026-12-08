// ============================================================================
// Ponto: formato dos dados que as telas recebem de GET /api/ponto/dados?tela=…
// (espelho do jsonb devolvido pelas funções ponto_rpc_* de sql/ponto-06-telas.sql).
// Horários: timestamps ISO (com fuso). Minutos: inteiros. Datas: 'YYYY-MM-DD'.
// ============================================================================

export type StatusDia = 'ok' | 'atencao' | 'critico' | 'incompleto' | 'em_andamento' | 'folga' | 'ausencia'
export type Severidade = 'info' | 'atencao' | 'critica'

export interface Acesso {
  rh: boolean
  diretoria: boolean
  lider: string[]
  todos: boolean
}

export interface Divergencia { empresa: string; modelo: string; escala_min: number; contrato_min: number; delta_min: number }

/** Vem em todas as telas (carimbo "dados de" + faixa 43h20 × 42h). */
export interface Contexto {
  hoje: string
  dados_de: string | null       // última importação de AFD
  ultima_batida: string | null
  divergencia: Divergencia[]
}

export interface Escala {
  modelo: string
  entrada: string | null; saida_intervalo: string | null; volta_intervalo: string | null; saida: string | null  // 'HH:MM'
  folga: boolean
  feriado: string | null
  previsto_min: number
  escala_semanal_min: number
  contrato_semanal_min: number
}

export interface Par { ini: string; fim: string; min: number; aberto?: boolean }
export interface Slot { esperado: string; real?: string; desvio?: number }
export interface Slots { E1?: Slot; S1?: Slot; E2?: Slot; S2?: Slot; faltante_sugerido?: string; hora_sugerida?: string }

export interface PessoaHoje {
  id: string; nome: string; setor: string | null; empresa: string
  escala: Escala | null
  status: StatusDia | null
  marcacoes: string[]; pares: Par[]; slots: Slots | null
  saldo_min: number | null; trabalhado_min: number | null; flags: string[]
  troca_min: number | null; ocorrencia: string | null
  semana_trabalhado_min: number | null
}
export interface TelaHoje extends Contexto { data: string; agora: string; pessoas: PessoaHoje[] }

export interface DiaResumo {
  data: string; status: StatusDia; saldo_min: number | null; trabalhado_min: number | null
  previsto_min: number; feriado?: boolean; flags: string[]
}
export interface PessoaSemana {
  id: string; nome: string; setor: string | null; empresa: string
  dias: DiaResumo[]
  trabalhado_min: number | null; previsto_min: number | null; saldo_min: number | null; dias_pendentes: number | null
  contrato_proporcional_min: number | null; acima_contrato_min: number | null
  projecao_min: number | null; texto_projecao: string | null
  escala_semanal_min: number | null; contrato_semanal_min: number | null
}
export interface TelaSemana extends Contexto { semana: string; pessoas: PessoaSemana[] }

export interface Batida {
  id: number; hora: string; fonte: 'afd' | 'api'; coletor: string | null; offline: boolean | null
  ajustada: boolean; justificativa: string | null; versao: number; desconsiderada: boolean; motivo: string | null
}
export interface ExcecaoDia {
  id: string; tipo: string; severidade: Severidade; dono: 'lider' | 'rh'; status: 'aberta' | 'resolvida' | 'ignorada'
  acao: string | null; resolucao: string | null; prazo: string | null; detalhe: Record<string, unknown> | null; auto: boolean
}
export interface PedidoDia {
  id: string; tipo: 'incluir' | 'corrigir' | 'desconsiderar'; hora: string | null; motivo: string
  status: 'aguardando' | 'feito' | 'recusado' | 'cancelado'; resolucao: string | null; pedido_em: string; pedido_por: string | null
}
export interface DiaCompleto {
  funcionario_id: string; data: string; status: StatusDia; previsto_min: number
  marcacoes: string[]; descartadas: { hora: string; motivo: string }[]; pares: Par[]; slots: Slots | null
  primeira_entrada: string | null; ultima_saida: string | null; intervalo_min: number | null
  trabalhado_bruto_min: number | null; trabalhado_min: number | null; abonado_min: number; saldo_min: number | null
  atraso_min: number; saida_antecipada_min: number; extra_min: number; tolerado: boolean; troca_detectada: boolean
  flags: string[]; explicacao: string[]; congelado: boolean; calculado_em: string
}
export interface TelaDia {
  pessoa: { id: string; nome: string; setor: string | null; empresa: string }
  data: string
  escala: Escala | null
  dia: DiaCompleto | null
  batidas: Batida[]
  excecoes: ExcecaoDia[]
  pedidos: PedidoDia[]
  troca: { id: string; minutos: number; tipo: string; origem: string; motivo: string } | null
  ocorrencia: { id: string; tipo: string; minutos_abonados: number | null; observacao: string | null; registrada_no_pontotel: boolean } | null
  competencia_fechada: boolean
}

/** Célula do mês: [saldo, status, crítico?]. */
export type CelulaMes = [number | null, StatusDia, boolean]
export interface PessoaMes {
  id: string; nome: string; setor: string | null; empresa: string
  cel: Record<string, CelulaMes>
  saldo_min: number | null; trabalhado_min: number | null; previsto_min: number | null; pendentes: number; criticos: number
}
export interface TelaMes extends Contexto { de: string; ate: string; feriados: string[]; pessoas: PessoaMes[] }

export interface SetorChegadas { setor: string; chegadas: number[]; esperado: number; tolerancia: number; mediana: number; n: number; dentro: number }
export interface RankingPontualidade { id: string; nome: string; setor: string; dias: number; pontuais: number; atraso_min: number | null; mediana: number }
export interface TelaSetores { de: string; ate: string; setores: SetorChegadas[]; ranking: RankingPontualidade[] }

export interface PessoaDiretoria {
  funcionario_id: string; nome: string; setor: string | null; empresa_ponto: string
  acima_contrato_min: number | null; dias_extra: number; intervalos_reduzidos: number
  atraso_min: number; dias_atraso: number; dias_criticos: number
}
export interface TelaDiretoria extends Contexto {
  mes: string
  flags: Record<string, { atual: number; anterior: number }>
  pessoas: PessoaDiretoria[]
  empresas: { empresa: string; acima_contrato_min: number }[]
  trocas: { aprovadas: number; retroativas: number; nao_autorizadas: number }
}

export interface TelaFuncionario extends Contexto {
  pessoa: { id: string; nome: string; setor: string | null; empresa: string; empresa_contrato: string; admissao: string | null }
  mes: string
  escala: Escala | null
  semana: { trabalhado_min: number | null; previsto_min: number | null; saldo_min: number | null; projecao_min: number | null
            texto_projecao: string | null; contrato_proporcional_min: number | null; acima_contrato_min: number | null } | null
  dias: (DiaResumo & { pares: Par[]; marcacoes: string[] })[]
  trocas: { id: string; tipo: string; vigencia: string; isodows: number[] | null; minutos: number; status: string; origem: string; motivo: string }[]
  ocorrencias: { id: string; tipo: string; periodo: string; minutos_abonados: number | null; observacao: string | null }[]
  excecoes: { id: string; data: string; tipo: string; severidade: Severidade; status: string; acao: string | null }[]
  termo: { versao: string; assinado_em: string } | null
}

export interface ExcecaoPendente {
  id: string; tipo: string; severidade: Severidade; dono: 'lider' | 'rh'; data: string; prazo: string | null
  detalhe: Record<string, unknown> | null; setor: string | null
  pessoa: { id: string; nome: string } | null
  escala: Escala | null
  dia: { status: StatusDia; marcacoes: string[]; pares: Par[]; slots: Slots | null; saldo_min: number | null
         troca_detectada: boolean; flags: string[] } | null
}
export interface PedidoPendente {
  id: string; data: string; tipo: 'incluir' | 'corrigir' | 'desconsiderar'; hora: string | null; motivo: string
  pedido_em: string; setor: string | null; pessoa: { id: string; nome: string }; pedido_por: string | null
}
export interface TelaPendencias extends Contexto {
  excecoes: ExcecaoPendente[]
  pedidos: PedidoPendente[]
  orfas: { data: string; empresa: string; id: string }[]
}

export interface Troca {
  id: string; pessoa: { id: string; nome: string }; setor: string | null
  tipo: 'pontual' | 'recorrente' | 'periodo'; de: string; ate: string | null; isodows: number[] | null; minutos: number
  status: 'aprovada' | 'revogada' | 'cancelada'; origem: 'pedido' | 'retroativa' | 'rh'; motivo: string
  revogada_a_partir: string | null; concedida_em: string; concedida_por: string | null
}
export interface TelaTrocas extends Contexto {
  trocas: Troca[]
  pessoas: { id: string; nome: string; setor: string | null; portal_user_id: string | null; termo: { versao: string; assinado_em: string } | null }[]
}

export interface TelaCompetencia extends Contexto {
  empresa: string; mes: string; fim: string
  competencia: { status: 'aberta' | 'fechada'; fechada_em: string | null; fechada_por: string | null } | null
  pessoas: { id: string; nome: string; setor: string | null; trabalhado_min: number | null; previsto_min: number | null
             saldo_min: number | null; pendentes: number; criticos: number
             pontotel_trabalhado_min: number | null; pontotel_saldo_min: number | null; observacao: string | null }[]
  excecoes_abertas: number
}

export interface ModeloDia { isodow: number; folga: boolean; entrada: string | null; saida_intervalo: string | null
                             volta_intervalo: string | null; saida: string | null; carga_min: number }
export interface Regra {
  id: string; empresa_ponto: string; de: string; ate: string | null
  tolerancia_marcacao_min: number; tolerancia_diaria_min: number; intervalo_minimo_min: number
  intervalo_tolerancia_min: number; intervalo_maximo_min: number; interjornada_minima_min: number
  jornada_maxima_min: number; dedup_seg: number; excecao_atraso_min: number; conferido_pontotel_em: string | null
}
export interface TelaConfig extends Contexto {
  pessoas: { id: string; nome: string; setor: string | null; empresa_contrato: string; empresa_ponto: string; status: string
             admissao: string | null; demissao: string | null; tem_cpf: boolean; tem_login: boolean
             modelo: { id: string; nome: string; desde: string } | null; termo: boolean; batidas_30d: number }[]
  modelos: { id: string; nome: string; empresa: string; contrato_min: number; ativo: boolean; pessoas: number; dias: ModeloDia[] }[]
  regras: Regra[]
  feriados: { empresa_ponto: string; data: string; descricao: string; tipo: string }[]
  ocorrencias: { id: string; pessoa: { id: string; nome: string }; tipo: string; de: string; ate: string
                 minutos_abonados: number | null; observacao: string | null; registrada_no_pontotel: boolean; criado_em: string }[]
  saude: { orfas: number; dias_orfas: number; dias_sujos: number; pedidos_aguardando: number; excecoes_abertas: number
           dias_calculados: number; ultimo_calculo: string | null; sem_cpf: number; sem_setor: number; sem_jornada: number }
}
