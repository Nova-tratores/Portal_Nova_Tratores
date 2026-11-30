// Nomes dos sistemas na tela /atividades (aba Atividades = audit_log).
//
// O audit_log recebe o campo `sistema` de muitos lugares: o clique no card do
// dashboard grava o id do card ('proposta-comercial', 'app-requisicoes'…), e as
// rotas gravam o nome do código ('propostas', 'requisicoes'…). O mesmo módulo
// aparecia com 2 ou 3 nomes. Aqui cada nome cru vira UM sistema (a "chave"),
// com o nome e o setor do dashboard (lib/dashboard/setores.ts = fonte única).
// O banco não é reescrito: o filtro procura todas as grafias do sistema.
import { Activity, type LucideIcon, Wrench, Settings, Users, Lightbulb, MapPin, Shield, Building2, ShoppingCart } from 'lucide-react'
import { MODULOS, SETORES, type SetorKey } from '@/lib/dashboard/setores'

/** Grafia antiga/do código → chave do sistema (id do card do dashboard quando há). */
export const ALIAS_SISTEMA: Record<string, string> = {
  'Proposta Comercial': 'proposta-comercial',
  propostas: 'proposta-comercial',
  requisicoes: 'app-requisicoes',
  revisoes: 'controle-revisao',
  recebimentos: 'estoque-recebimentos',
  financeiro: 'sistema-financeiro',
  'estoque-notas': 'financeiro-notas',
  'Sugestão de Compra': 'sugestao-compra',
  tickets: 'tarefas', // Central de Trabalho (tickets, quadros, tarefas)
  'war-room': 'tarefas',
}

interface Extra { nome: string; setor: SetorKey; icon?: LucideIcon }

/** Sistemas que gravam no audit_log e não têm card próprio no dashboard. */
const EXTRAS: Record<string, Extra> = {
  'solicitacao-compras': { nome: 'Solicitação de Compras', setor: 'adicionais', icon: ShoppingCart },
  'sugestao-compra': { nome: 'Sugestão de Compra', setor: 'pecas', icon: ShoppingCart },
  caracteristicas: { nome: 'Características (Ajustes)', setor: 'pecas', icon: Wrench },
  localizacao: { nome: 'Localização física (Ajustes)', setor: 'pecas', icon: MapPin },
  alocacao: { nome: 'Alocação de peças', setor: 'pecas', icon: MapPin },
  inspecoes: { nome: 'Inspeções', setor: 'posvendas', icon: Wrench },
  observacoes: { nome: 'Observações', setor: 'posvendas' },
  'crm-vendas': { nome: 'CRM de Vendas', setor: 'comercial' },
  empresa: { nome: 'Empresa', setor: 'adicionais', icon: Building2 },
  organograma: { nome: 'Organograma', setor: 'adicionais', icon: Users },
  permissoes: { nome: 'Permissões (Admin)', setor: 'adicionais', icon: Shield },
  admin: { nome: 'Administração', setor: 'adicionais', icon: Shield },
  ideias: { nome: 'Ideias (Dev)', setor: 'adicionais', icon: Lightbulb },
  agendamentos: { nome: 'Agendamentos (robôs)', setor: 'adicionais', icon: Settings },
  atividades: { nome: 'Atividades', setor: 'adicionais' },
  dashboard: { nome: 'Dashboard (busca de telas)', setor: 'adicionais' },
  site: { nome: 'Site', setor: 'comercial' },
}

export interface SistemaInfo { chave: string; nome: string; setor: SetorKey; icon: LucideIcon }

const CATALOGO: Record<string, SistemaInfo> = {}
for (const m of MODULOS) CATALOGO[m.id] = { chave: m.id, nome: m.nome, setor: m.setor, icon: m.icon }
for (const [chave, e] of Object.entries(EXTRAS)) {
  if (!CATALOGO[chave]) CATALOGO[chave] = { chave, nome: e.nome, setor: e.setor, icon: e.icon ?? Activity }
}

/** Nome cru do audit_log → chave do sistema. Desconhecido fica como veio. */
export function chaveDoSistema(cru: string): string {
  const s = String(cru ?? '').trim()
  const semPrefixo = s.startsWith('sistema-') && !CATALOGO[s] ? s.slice('sistema-'.length) : s
  return ALIAS_SISTEMA[semPrefixo] ?? semPrefixo
}

/** Nome, setor e ícone para mostrar. Sistema desconhecido: o próprio nome, setor Adicionais. */
export function infoDoSistema(cru: string): SistemaInfo {
  const chave = chaveDoSistema(cru)
  return CATALOGO[chave] ?? { chave, nome: chave || '—', setor: 'adicionais', icon: Activity }
}

/** Todas as grafias que o filtro precisa procurar no banco para esta chave. */
export function grafiasDoSistema(chave: string): string[] {
  const lista = new Set([chave])
  for (const [alias, destino] of Object.entries(ALIAS_SISTEMA)) if (destino === chave) lista.add(alias)
  return [...lista]
}

/** Opções do filtro, agrupadas pelos setores do dashboard e em ordem alfabética. */
export function gruposDoFiltro(): { setor: string; opcoes: { chave: string; nome: string }[] }[] {
  return SETORES.map((st) => ({
    setor: st.nome,
    opcoes: Object.values(CATALOGO)
      .filter((i) => i.setor === st.key)
      .map((i) => ({ chave: i.chave, nome: i.nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  })).filter((g) => g.opcoes.length > 0)
}
