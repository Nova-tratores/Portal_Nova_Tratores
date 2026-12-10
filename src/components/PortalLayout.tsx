'use client'
import { useRotaInterna, rotaInterna, rotaNova } from '@/lib/rotas/useRotaInterna'
import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react'
import { useAuth, revalidarSessao } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { cargoExibicao } from '@/lib/permissoes/funcoes-setor'
import { useChat } from '@/hooks/useChat'
import { useNotificacoes } from '@/hooks/useNotificacoes'
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus'
import AcessoBloqueado from '@/components/AcessoBloqueado'
import { useRouter, usePathname } from 'next/navigation';
import TratorinoChat from '@/components/TratorinoChat'
import PainelDoDia from '@/components/trabalho/PainelDoDia'
import CentralNav from '@/components/trabalho/CentralNav'
import PerguntaTratorilson from '@/components/trabalho/PerguntaTratorilson'
import AvisoComissoesDiretor from '@/components/mecanicos/AvisoComissoesDiretor'
import CaixaEmail from '@/components/CaixaEmail'
import EmailConectadoPerfil from '@/components/perfil/EmailConectadoPerfil'
import MinhasOcorrencias from '@/components/perfil/MinhasOcorrencias'
import { useIsMobile } from '@/hooks/useIsMobile'
import {
  LogOut, Settings, ClipboardList, Wrench, FileText,
  DollarSign, Package, Menu, X, User as UserIcon,
  LayoutDashboard, Bell, ChevronRight, ChevronDown, Activity, Lock, MessageCircle, Columns,
  CheckCheck, Trash2, ExternalLink, Calendar, Users, Calculator, BarChart3, Eye, Camera, Wheat, Megaphone,
  Sun, Moon, Volume2, AlertOctagon, Check, MapPin, ShieldCheck, Building, SlidersHorizontal, AlertCircle, Headset,
  LayoutGrid, List, CircleDot, Clock, Truck, Bot, Ticket, Cctv, GraduationCap, UserPlus, Tractor,
  ListPlus, CircleCheckBig, MessageSquarePlus, BadgeCheck
} from 'lucide-react'
import { MailCheck as IconEnviosEmail, BookOpen, Lightbulb as IconIdeias, CalendarClock, CalendarDays, Radar, Search, EyeOff, Mail, Copy, Globe, Armchair, PackageX, UserSearch, Star } from 'lucide-react'
import BotaoAjuda from '@/components/conhecimento/BotaoAjuda'
import IlhaNotificacao, { AjustesIlha, type AvisoIlha } from '@/components/notif/IlhaNotificacao'
import { AvisosAparelho } from '@/components/notif/AvisosAparelho'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { fetchAuth } from '@/lib/auth/client'
import { podeVerAviso } from '@/lib/avisos/destino'
import LembreteAlerta from './lembretes/LembreteAlerta'
import AvisoTarefaConcluida from './trabalho/AvisoTarefaConcluida'
import OrcamentoVencidoAlerta from './orcamentos/OrcamentoVencidoAlerta'
import AtalhosTopo, { type ItemAtalho, type TelaAtalho } from './topo/AtalhosTopo'
import { TELAS } from '@/lib/dashboard/telas'
import { favDaUrl, hrefDoFav, navDoCaminho, podeAbrirUrl, PREFIXO_URL } from '@/lib/topo/atalhos'
import OpaLembrete from './opa/OpaLembrete'
import SatLembrete from './sat/SatLembrete'
import JornadaQuery from './uso/JornadaQuery'
import dynamic from 'next/dynamic'
import MontaAoAbrir from './comum/MontaAoAbrir'
import PopNaTela from './pops/PopNaTela'
import PopsDoLider from './pops/PopsDoLider'
import { MODULOS as MODULOS_DASH, SETORES as SETORES_DASH, podeVerModulo, type ModuloDash } from '@/lib/dashboard/setores'
import ControleFonte from './fonte/ControleFonte'
import AtalhosFonte from './fonte/AtalhosFonte'
import { definirFonteDoPerfil } from '@/hooks/useFontScale'
// 03/11/2026 (memória): painéis que só aparecem quando alguém abre (chat, lembretes, solicitações, preferências)
// ou só para alguns (câmeras, dev) são baixados sob demanda, não em toda página do portal
const VigiaCameras = dynamic(() => import('@/components/VigiaCameras'), { ssr: false })
const SolicitacoesTratorilson = dynamic(() => import('@/components/SolicitacoesTratorilson'), { ssr: false })
const ChatPanel = dynamic(() => import('./chat/ChatPanel'), { ssr: false })
const LembretesPanel = dynamic(() => import('./lembretes/LembretesPanel'), { ssr: false })
const NotifPrefsModal = dynamic(() => import('./notif/NotifPrefsModal'), { ssr: false })
// a própria pessoa preenche a ficha cadastral (José, 09/11/2026)
const FichaCadastral = dynamic(() => import('./admin/FichaCadastral'), { ssr: false })
const AvisoFichasDiretor = dynamic(() => import('./admin/AvisoFichasDiretor'), { ssr: false })
const QuemAcessa = dynamic(() => import('./permissoes/QuemAcessa'), { ssr: false })

interface NavItem {
  id: string
  name: string
  href: string
  icon: React.ReactNode
  tag: string
  gradient: string
  group: string
  external?: boolean
  /** cor própria do módulo (Site = amarelo, 12/11/2026); sem ela, usa a do grupo */
  cor?: { label?: string; color: string; gradient: string }
}

// Grupos do menu = os SETORES do dashboard (lib/dashboard/setores.ts), mesma ordem, nome e cor (01/12/2026).
// Antes o menu tinha grupos próprios (Serviços, Estoque, Frota, Outros) e discordava do dashboard.
// 'geral' = só o item Dashboard, no topo, sem rótulo.
const GROUP_CONFIG: Record<string, { label: string; color: string; gradient: string }> = {
  geral: { label: '', color: '#dc2626', gradient: 'linear-gradient(135deg, #dc2626, #b91c1c)' },
  ...Object.fromEntries(SETORES_DASH.map(s => [s.key, { label: s.nome.toUpperCase(), color: s.cor, gradient: `linear-gradient(135deg, ${s.cor}, ${s.cor}cc)` }])),
}

// ⚠️ Um grupo que não esteja AQUI não renderiza (o groupedNav itera esta lista).
const GROUP_ORDER = ['geral', ...SETORES_DASH.map(s => s.key)]

const navItems: NavItem[] = [
  // Geral
  { id: 'dashboard', name: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard size={18} />, tag: 'INÍCIO', gradient: '', group: 'geral' },
  { id: 'tickets', name: 'Central de Trabalho', href: '/central', icon: <Ticket size={18} />, tag: 'TAREFAS · TICKETS · CRONOGRAMA', gradient: '', group: 'geral' },
  // Reuniões moram na Central de Trabalho: mesma permissão dela (filtro abaixo).
  { id: 'reunioes', name: 'Reuniões', href: '/central/reunioes', icon: <CalendarClock size={18} />, tag: 'PAUTA · ATA', gradient: '', group: 'geral' },
  // Agenda da sala física: todo logado reserva (o filtro abaixo libera o id).
  { id: 'salas', name: 'Sala de reunião', href: '/central/salas', icon: <MapPin size={18} />, tag: 'RESERVAR', gradient: '', group: 'geral' },
  { id: 'agenda', name: 'Agenda', href: '/central/agenda', icon: <CalendarDays size={18} />, tag: 'TODOS', gradient: '', group: 'geral' },
  // Base de conhecimento: aparece para todo mundo logado (o filtro abaixo libera o id).
  { id: 'conhecimento', name: 'Base de conhecimento', href: '/conhecimento', icon: <BookOpen size={18} />, tag: 'AJUDA', gradient: '', group: 'geral' },
  // Treinamento: todo logado faz as trilhas da sua área (o filtro abaixo libera o id).
  { id: 'treinamento', name: 'Treinamento', href: '/treinamento', icon: <GraduationCap size={18} />, tag: 'TRILHAS', gradient: '', group: 'geral' },
  // POPs: ler procedimento publicado é de todo logado (criar/aprovar é por área, dentro do módulo).
  { id: 'pops', name: 'Procedimentos (POP)', href: '/pops', icon: <ClipboardList size={18} />, tag: 'POP', gradient: '', group: 'geral' },

  // Serviços (azul claro)
  { id: 'pos', name: 'Pós-Vendas (OS)', href: '/pos', icon: <Settings size={18} />, tag: 'OS', gradient: '', group: 'servicos' },
  { id: 'garantias', name: 'Garantias', href: '/garantias', icon: <ShieldCheck size={18} />, tag: 'GARANTIAS', gradient: '', group: 'servicos' },
  { id: 'revisoes', name: 'Controle de Revisões', href: '/revisoes', icon: <Wrench size={18} />, tag: 'MANUTENÇÃO', gradient: '', group: 'servicos' },
  { id: 'mecanicos', name: 'Gestão Pós Vendas', href: '/mecanicos', icon: <Users size={18} />, tag: 'TÉCNICOS', gradient: '', group: 'servicos' },
  { id: 'sat', name: 'SAT Digital', href: '/sat', icon: <Headset size={18} />, tag: 'ATENDIMENTO', gradient: '', group: 'servicos' },
  { id: 'mapa-geral', name: 'Mapeamento Técnico', href: '/mapa-geral', icon: <MapPin size={18} />, tag: 'MAPA', gradient: '', group: 'servicos' },
  { id: 'fotos-tecnicos', name: 'Fotos Técnicos', href: '/fotos-tecnicos', icon: <Camera size={18} />, tag: 'FOTOS', gradient: '', group: 'servicos' },
  { id: 'boletins', name: 'Boletins das fábricas', href: '/boletins', icon: <FileText size={18} />, tag: 'BOLETINS', gradient: '', group: 'servicos' },
  { id: 'lousa', name: 'Lousa Virtual', href: '/lousa', icon: <Calendar size={18} />, tag: 'AGENDA', gradient: '', group: 'servicos' },

  // Peças (laranja)
  { id: 'ppv', name: 'Peças (Pedido de Venda)', href: '/ppv', icon: <Package size={18} />, tag: 'PEÇAS', gradient: '', group: 'pecas' },
  { id: 'orcamentos', name: 'Orçamentos', href: '/orcamentos', icon: <Calculator size={18} />, tag: 'ORÇAMENTOS', gradient: '', group: 'pecas' },
  { id: 'requisicoes', name: 'Requisições', href: '/requisicoes', icon: <ClipboardList size={18} />, tag: 'COMPRAS', gradient: '', group: 'pecas' },

  // Financeiro (verde)
  { id: 'financeiro', name: 'Financeiro', href: '/financeiro', icon: <DollarSign size={18} />, tag: 'FINANÇAS', gradient: '', group: 'financeiro' },
  { id: 'dre', name: 'DRE Financeiro', href: '/dre-financeiro', icon: <DollarSign size={18} />, tag: 'DRE', gradient: '', group: 'financeiro' },
  { id: 'painel-omie', name: 'Painel Omie', href: '/painel-omie', icon: <BarChart3 size={18} />, tag: 'RELATORIOS', gradient: '', group: 'financeiro' },

  // Comercial (roxo)
  { id: 'propostas', name: 'Proposta Comercial', href: '/propostas', icon: <FileText size={18} />, tag: 'VENDAS', gradient: '', group: 'comercial' },
  { id: 'feedbacks', name: 'Feedbacks & CRM', href: '/feedbacks', icon: <Megaphone size={18} />, tag: 'CRM', gradient: '', group: 'comercial' },
  { id: 'clientes', name: 'Clientes', href: '/clientes', icon: <Building size={18} />, tag: 'CLIENTES', gradient: '', group: 'servicos' },
  { id: 'supervisor-vendas', name: 'Supervisor Vendas', href: '/supervisor-vendas', icon: <SlidersHorizontal size={18} />, tag: 'VENDAS', gradient: '', group: 'comercial' },
  // CRM Vendas (app dos vendedores em iframe) virou aba do Supervisor Vendas (Fase 4, 01/12/2026) — sem item próprio
  // Vendas por Modelo virou aba da Gestão de Vendas (Fase 4, 01/12/2026) — sem item próprio
  // o "PPV" das máquinas: pedido de venda montado no portal e mandado para a Omie (13/11/2026)
  { id: 'pedidos-maquinas', name: 'Pedidos de Máquinas', href: '/propostas?aba=pedidos', icon: <Tractor size={18} />, tag: 'PEDIDOS', gradient: '', group: 'comercial' },
  { id: 'marketing', name: 'Controle Marketing', href: '/marketing', icon: <Megaphone size={18} />, tag: 'MARKETING', gradient: '', group: 'comercial' },
  { id: 'inteligencia-vendas', name: 'Inteligência de Vendas', href: '/inteligencia-vendas', icon: <Radar size={18} />, tag: 'RADAR', gradient: '', group: 'comercial' },
  // Site (10/11/2026): pedidos do site, catálogo, promoções, acessos e redes sociais. Cor própria amarela (José, 12/11).
  // Tela mobile do estande: quem só captura lead não precisa do módulo inteiro.
  { id: 'lead', name: 'Captura de Leads', href: '/lead', icon: <UserPlus size={18} />, tag: 'FEIRA', gradient: '', group: 'comercial' },
  // Anúncios das máquinas (10/12/2026): o vendedor vê as tarefas dele (remover, renovar, registrar) sem o Marketing inteiro.
  { id: 'anuncios', name: 'Meus anúncios', href: '/anuncios', icon: <Megaphone size={18} />, tag: 'CELULAR', gradient: '', group: 'comercial' },

  // Estoque (vermelho)
  { id: 'consulta-estoque', name: 'Visual Estoque', href: '/visual-estoque', icon: <BarChart3 size={18} />, tag: 'VISUAL', gradient: '', group: 'estoque' },
  { id: 'remessas', name: 'Remessas', href: '/remessas', icon: <Truck size={18} />, tag: 'REMESSAS', gradient: '', group: 'estoque' },
  { id: 'estoque', name: 'Consulta Estoque', href: '/estoque', icon: <Eye size={18} />, tag: 'CONSULTA', gradient: '', group: 'estoque' },
  { id: 'ajustes', name: 'Ajustes Estoque', href: '/ajustes', icon: <SlidersHorizontal size={18} />, tag: 'AJUSTES', gradient: '', group: 'estoque' },
  // Frota: o Abastecimento virou submódulo (/frota/abastecimento), então o item
  // solto dele saiu daqui — quem tem a permissão antiga entra pelo Frota
  // (compat de chaves legadas removida em 16/07).
  { id: 'frota', name: 'Frota', href: '/frota', icon: <Truck size={18} />, tag: 'VEÍCULOS', gradient: '', group: 'frota' },
  { id: 'pendencias', name: 'Pendências da frota', href: '/pendencias', icon: <Wrench size={18} />, tag: 'PENDÊNCIAS', gradient: '', group: 'frota' },

  // Outros (cinza)
  { id: 'opa', name: 'Opa', href: '/opa', icon: <AlertCircle size={18} />, tag: 'OCORRÊNCIAS', gradient: '', group: 'outros' },
  { id: 'atividades', name: 'Atividades', href: '/atividades', icon: <Activity size={18} />, tag: 'LOGS', gradient: '', group: 'outros' },
  { id: 'planta', name: 'Planta Viva', href: '/planta', icon: <LayoutGrid size={18} />, tag: 'PLANTA', gradient: '', group: 'outros' },
  { id: 'dashboard-agro', name: 'Dashboard Agro', href: '/dashboard-agro', icon: <Wheat size={18} />, tag: 'AGRO', gradient: '', group: 'outros' },

  // Ganharam card no dashboard na reorganização de 01/12/2026 (o id é a permissão: o filtro usa temAcesso(id))
  { id: 'opa-pecas', name: 'Peças S/Estoque', href: '/opa/pecas', icon: <PackageX size={18} />, tag: 'SEM CADASTRO', gradient: '', group: 'outros' },
  { id: 'patrimonio', name: 'Patrimônio Loja', href: '/opa/patrimonio', icon: <Armchair size={18} />, tag: 'BENS', gradient: '', group: 'outros' },
  { id: 'curriculos', name: 'Currículos', href: '/admin/curriculos', icon: <UserSearch size={18} />, tag: 'RH', gradient: '', group: 'outros' },
]

// O grupo de cada item vem do setor do card no dashboard (fonte única: lib/dashboard/setores.ts).
// Acha o card pelo endereço; senão pelo id; 'tickets' (menu) = 'tarefas' (card da Central de Trabalho).
// Item sem card cai em "Ajuda e sistema" — então, módulo novo: crie o card em setores.ts.
const ID_DO_CARD: Record<string, string> = { tickets: 'tarefas' }
// Card do dashboard de cada item: dá o GRUPO e também a PERMISSÃO (podeVerModulo, a mesma regra dos cards).
const CARD_DO_ITEM: Record<string, ModuloDash | undefined> = {}
for (const item of navItems) {
  if (item.id === 'dashboard') { item.group = 'geral'; continue }
  const card = MODULOS_DASH.find(m => m.href === item.href) ?? MODULOS_DASH.find(m => m.id === (ID_DO_CARD[item.id] ?? item.id))
  CARD_DO_ITEM[item.id] = card
  item.group = card?.setor ?? 'ajuda'
}

/** id do menu → rota: a dashboard usa para transformar a contagem de uso (portal-uso-<id>) em atalhos. */
export const NAV_HREF_POR_ID: Record<string, string> = Object.fromEntries(navItems.map(i => [i.id, i.href]))
// Menu com endereço INTERNO (/reunioes em vez de /central/reunioes): os favoritos de tela comparam assim.
const hrefInterno = (href: string) => { const i = href.search(/[?#]/); return i < 0 ? rotaInterna(href) : rotaInterna(href.slice(0, i)) + href.slice(i) }
const NAV_INTERNO = navItems.filter(i => !i.external && i.id !== 'dashboard').map(i => ({ ...i, href: hrefInterno(i.href) }))
/** Nome automático de uma tela fora do catálogo: "Financeiro › caixa › vencidos". */
function nomeDoCaminho(href: string, nav?: { id: string; name: string; href: string }): string {
  const cam = href.split(/[?#]/)[0]
  const resto = (nav ? cam.slice(nav.href.length) : cam).split('/').filter(Boolean).map(p => decodeURIComponent(p).replace(/-/g, ' '))
  const base = nav ? (NOME_NOVO_POR_HREF[NAV_HREF_POR_ID[nav.id]] || nav.name) : ''
  return [base, ...resto].filter(Boolean).join(' › ').slice(0, 60) || 'Tela'
}
// Nomes novos dos módulos (os mesmos da dashboard), por rota — o atalho do topo fala a mesma língua.
const NOME_NOVO_POR_HREF: Record<string, string> = Object.fromEntries(MODULOS_DASH.map(m => [m.href, m.nome]))

// Ícone por tipo de notificação (lucide — sem emojis)
const NOTIF_ICONS: Record<string, import('react').ReactNode> = {
  chat: <MessageCircle size={18} />,
  financeiro: <DollarSign size={18} />,
  requisicao: <ClipboardList size={18} />,
  revisao: <Wrench size={18} />,
  pos: <Settings size={18} />,
  ppv: <Package size={18} />,
  garantia: <ShieldCheck size={18} />,
  proposta: <FileText size={18} />,
  admin: <Lock size={18} />,
  sistema: <Bell size={18} />,
  tickets: <Ticket size={18} />,
  frota: <Truck size={18} />,
  site: <Globe size={18} />,
}

// Nome do módulo no aviso da ilha
const NOME_MODULO_NOTIF: Record<string, string> = {
  chat: 'Chat', financeiro: 'Financeiro', requisicao: 'Requisições', revisao: 'Revisões', pos: 'Pós-Vendas', ppv: 'Peças',
  garantia: 'Garantias', proposta: 'Propostas', tickets: 'Central de Trabalho', frota: 'Frota', novazap: 'NovaZap', agenda: 'Agenda', avisos: 'Aviso', site: 'Site',
}

// Cor de acento por tipo de notificação
const NOTIF_COLORS: Record<string, string> = {
  chat: '#3b82f6', financeiro: '#10b981', requisicao: '#f97316', revisao: '#0ea5e9',
  pos: '#0ea5e9', ppv: '#f97316', garantia: '#0ea5e9', proposta: '#8b5cf6',
  admin: '#dc2626', sistema: '#6b7280', tickets: '#0891b2', frota: '#0d9488', site: '#dc2626',
}

// Variantes (coluna `icone`) — avisos de ticket com cara própria no sino.
// Gravadas por notificarTicket (lib/tickets/server.ts).
const NOTIF_VARIANTES: Record<string, { icone: import('react').ReactNode; cor: string; rotulo: string }> = {
  tarefa_nova: { icone: <ListPlus size={18} />, cor: '#7c3aed', rotulo: 'Nova tarefa' },
  tarefa_feita: { icone: <CircleCheckBig size={18} />, cor: '#16a34a', rotulo: 'Tarefa concluída' },
  ticket_resposta: { icone: <MessageSquarePlus size={18} />, cor: '#d97706', rotulo: 'Novidade no ticket' },
  ticket_concluido: { icone: <BadgeCheck size={18} />, cor: '#059669', rotulo: 'Ticket concluído' },
  ticket_entregue: { icone: <BadgeCheck size={18} />, cor: '#059669', rotulo: 'Tarefa concluída' },
}
const variante = (icone: string | null | undefined) => (icone && NOTIF_VARIANTES[icone]) || null

const timeAgo = (date: string) => {
  const diff = Date.now() - new Date(date).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `${min}min`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.floor(hrs / 24)
  return `${days}d`
}

// Sons de notificação gerados via AudioContext
const SONS_NOTIFICACAO = [
  { id: 'classico', label: 'Clássico', play: (ctx: AudioContext) => {
    const o1 = ctx.createOscillator(); const g1 = ctx.createGain()
    o1.connect(g1); g1.connect(ctx.destination)
    o1.frequency.value = 880; g1.gain.value = 0.15
    o1.start(ctx.currentTime); g1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15); o1.stop(ctx.currentTime + 0.15)
    const o2 = ctx.createOscillator(); const g2 = ctx.createGain()
    o2.connect(g2); g2.connect(ctx.destination)
    o2.frequency.value = 1200; g2.gain.value = 0.12
    o2.start(ctx.currentTime + 0.18); g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35); o2.stop(ctx.currentTime + 0.35)
  }},
  { id: 'suave', label: 'Suave', play: (ctx: AudioContext) => {
    const o = ctx.createOscillator(); const g = ctx.createGain()
    o.type = 'sine'; o.connect(g); g.connect(ctx.destination)
    o.frequency.value = 523; g.gain.value = 0.12
    o.start(ctx.currentTime); o.frequency.linearRampToValueAtTime(659, ctx.currentTime + 0.3)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5); o.stop(ctx.currentTime + 0.5)
  }},
  { id: 'alerta', label: 'Alerta', play: (ctx: AudioContext) => {
    [0, 0.15, 0.30].forEach(delay => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = 'square'; o.connect(g); g.connect(ctx.destination)
      o.frequency.value = 1000; g.gain.value = 0.08
      o.start(ctx.currentTime + delay); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.1); o.stop(ctx.currentTime + delay + 0.1)
    })
  }},
  { id: 'melodia', label: 'Melodia', play: (ctx: AudioContext) => {
    const notas = [659, 784, 880]
    notas.forEach((freq, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = 'sine'; o.connect(g); g.connect(ctx.destination)
      o.frequency.value = freq; g.gain.value = 0.1
      const t = ctx.currentTime + i * 0.15
      o.start(t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.stop(t + 0.2)
    })
  }},
  { id: 'ping', label: 'Ping', play: (ctx: AudioContext) => {
    const o = ctx.createOscillator(); const g = ctx.createGain()
    o.type = 'sine'; o.connect(g); g.connect(ctx.destination)
    o.frequency.value = 1400; g.gain.value = 0.15
    o.start(ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25); o.stop(ctx.currentTime + 0.25)
  }},
]

/** Guarda os avisos de notificação já mostrados na ilha (últimos 200) — devolve true se este já foi mostrado. */
function jaMostrouAviso(id: string): boolean {
  try {
    const CHAVE = 'portal-ilha-vistos'
    const vistos: string[] = JSON.parse(localStorage.getItem(CHAVE) || '[]')
    if (vistos.includes(id)) return true
    localStorage.setItem(CHAVE, JSON.stringify([id, ...vistos].slice(0, 200)))
  } catch { /* sem localStorage: mostra como antes */ }
  return false
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const { userProfile, setUserProfile, loading, handleLogout, bloqueio } = useAuth()
  const { permissoes, isAdmin, isDev, temAcesso, pode, loading: loadingPerm } = usePermissoes(userProfile?.id)
  // texto embaixo do nome: setor + cargo; Diretor ganha ("Diretor Comercial") — José, 16/11/2026
  const cargoTopo = cargoExibicao({ setor: userProfile?.funcao || permissoes?.categoria, modulos: permissoes?.modulos_permitidos, isDiretor: !!permissoes?.is_diretor })
  // Vigia das câmeras: SÓ dev ou quem recebeu o módulo `cameras` no Admin
  // (admin comum NÃO ganha de brinde — pedido do usuário, 26/08)
  // Vigia das câmeras DESLIGADO (José, 30/11/2026: custo da IA). Para religar, volte a linha comentada.
  // const temVigia = isDev || (permissoes?.modulos_permitidos ?? []).includes('cameras')
  const temVigia = false
  const chatData = useChat(userProfile?.id)
  const notifData = useNotificacoes(userProfile?.id)

  // Aba parada horas (ou máquina que dormiu): ao voltar o foco, confirmar no servidor
  // que a sessão continua de pé em vez de seguir a mostrar o portal como se estivesse.
  useRefreshOnFocus(revalidarSessao, 60_000)

  // Onde o Tratorilson aparece: 'flutuante' (ícone móvel) ou 'chat' (conversa fixa no painel de Mensagens)
  const [tratorilsonLocal, setTratorilsonLocal] = useState<'flutuante' | 'chat'>('flutuante')
  useEffect(() => {
    try { const v = localStorage.getItem('tratorilson_local'); if (v === 'chat' || v === 'flutuante') setTratorilsonLocal(v) } catch {}
  }, [])
  const mudarTratorilsonLocal = useCallback((v: 'flutuante' | 'chat') => {
    setTratorilsonLocal(v)
    try { localStorage.setItem('tratorilson_local', v) } catch {}
  }, [])
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [lembretesOpen, setLembretesOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  // Solicitações do Tratorilson (NovaZap) — kanban no ícone do zap.
  // SÓ pra quem é do pós-vendas (tem o módulo POS) — pedido do José, 03/09.
  const temSolicitacoes = temAcesso('pos')
  const [zapPanelOpen, setZapPanelOpen] = useState(false)
  const [zapAba, setZapAba] = useState<'atendimento' | 'solicitacoes' | 'dispensadas' | undefined>(undefined)
  const [solNovas, setSolNovas] = useState(0)
  // Os ALERTAS CENTRAIS do Tratorilson (abaixo) abrem em JANELA só pra quem
  // está na lista de avisos (Devs + escolhidos no Admin) E é do pós-vendas —
  // o servidor decide (alertaCentral). Os demais da lista recebem no sino
  // (notificarTratorilson). O painel/badge do zap segue do pós-vendas.
  const [souNotificadoBot, setSouNotificadoBot] = useState(false)
  // Alerta CENTRAL: o Tratorilson pediu ajuda (não entendeu foto/vídeo ou o assunto)
  const [alertaHumano, setAlertaHumano] = useState<any[] | null>(null)
  // Tratorilson desligado no NovaZap: a janela não pede para atualizar a memória
  const [roboZapLigado, setRoboZapLigado] = useState(true)
  useEffect(() => {
    if (!temSolicitacoes && !souNotificadoBot) return
    let vivo = true
    const carregar = async () => {
      try {
        const { authHeaders } = await import('@/lib/auth/client')
        const r = await fetch('/api/tratorilson/solicitacoes', { headers: await authHeaders(), cache: 'no-store' })
        const d = await r.json()
        if (!vivo) return
        setSolNovas(d.novas || 0)
        if (typeof d.roboLigado === 'boolean') setRoboZapLigado(d.roboLigado)
        if (!d.alertaCentral) { setAlertaHumano(null); return }
        // solicitações tipo 'humano' ainda não vistas → alerta no meio da tela
        const lista = Array.isArray(d.solicitacoes) ? d.solicitacoes : []
        const humanas = lista.filter((s: any) => s.tipo === 'humano' && (s.fase || 'nova') !== 'concluida')
        let vistos: number[] = []
        try { vistos = JSON.parse(localStorage.getItem('zap-humano-vistos') || '[]') } catch { /* vazio */ }
        const novasHumanas = humanas.filter((s: any) => !vistos.includes(s.id))
        if (novasHumanas.length) setAlertaHumano(novasHumanas)
      } catch { /* badge fica quieto */ }
    }
    carregar()
    const t = setInterval(carregar, 60000)
    return () => { vivo = false; clearInterval(t) }
  }, [zapPanelOpen, temSolicitacoes, souNotificadoBot])
  // Alerta CENTRAL 2: o Tratorilson NÃO SABE lidar com uma situação nova e
  // PERGUNTA pros usuários escolhidos — quem responder primeiro ensina ele
  // (a resposta vira regra na memória). Dispensar só esconde pra este usuário;
  // a pergunta segue aberta na página do Tratorilson até alguém responder.
  const [perguntasBot, setPerguntasBot] = useState<any[] | null>(null)
  const [respostaBot, setRespostaBot] = useState<Record<number, string>>({})
  const [enviandoResposta, setEnviandoResposta] = useState<number | null>(null)
  useEffect(() => {
    if (!userProfile?.id) return
    let vivo = true
    const carregar = async () => {
      try {
        const { authHeaders } = await import('@/lib/auth/client')
        const r = await fetch('/api/tratorilson/perguntas', { headers: await authHeaders(), cache: 'no-store' })
        const d = await r.json()
        if (!vivo) return
        setSouNotificadoBot(!!d.souNotificado)
        if (!d.alertaCentral) { setPerguntasBot(null); return }
        const abertas = (Array.isArray(d.perguntas) ? d.perguntas : []).filter((p: any) => p.status === 'aberta')
        let vistos: number[] = []
        try { vistos = JSON.parse(localStorage.getItem('bot-pergunta-vistos') || '[]') } catch { /* vazio */ }
        const novas = abertas.filter((p: any) => !vistos.includes(p.id))
        setPerguntasBot(novas.length ? novas : null)
      } catch { /* fica quieto */ }
    }
    carregar()
    const t = setInterval(carregar, 60000)
    return () => { vivo = false; clearInterval(t) }
  }, [userProfile?.id])
  const dispensarPerguntaBot = (id: number) => {
    try {
      const vistos: number[] = JSON.parse(localStorage.getItem('bot-pergunta-vistos') || '[]')
      localStorage.setItem('bot-pergunta-vistos', JSON.stringify([...new Set([...vistos, id])].slice(-200)))
    } catch { /* sem storage */ }
    setPerguntasBot((prev) => {
      const resto = (prev || []).filter((p) => p.id !== id)
      return resto.length ? resto : null
    })
  }
  const responderPerguntaBot = async (id: number) => {
    const resposta = (respostaBot[id] || '').trim()
    if (!resposta || enviandoResposta) return
    setEnviandoResposta(id)
    try {
      const { authHeaders } = await import('@/lib/auth/client')
      const r = await fetch('/api/tratorilson/perguntas', {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ id, resposta }),
      })
      const j = await r.json()
      if (r.status === 409) alert(`Alguém respondeu primeiro${j.por ? ` (${j.por})` : ''} — valeu mesmo assim!`)
      else if (!r.ok) { alert('Não deu para responder: ' + (j.error || r.status)); setEnviandoResposta(null); return }
      else if (j.retorno && !j.retorno.enviado) alert(`Valeu! A regra ficou salva, mas não consegui mandar a resposta ao cliente no WhatsApp (${j.retorno.motivo || 'sem motivo'}) — responda pela conversa.`)
      dispensarPerguntaBot(id)
    } catch { alert('Falha de conexão — tenta de novo.') }
    setEnviandoResposta(null)
  }

  const dispensarAlertaHumano = (abrirPainel: boolean) => {
    try {
      const vistos: number[] = JSON.parse(localStorage.getItem('zap-humano-vistos') || '[]')
      const ids = (alertaHumano || []).map((s: any) => s.id)
      localStorage.setItem('zap-humano-vistos', JSON.stringify([...new Set([...vistos, ...ids])].slice(-200)))
    } catch { /* sem storage */ }
    setAlertaHumano(null)
    if (abrirPainel) { setZapAba('atendimento'); setZapPanelOpen(true) }
  }
  // Rodando dentro de um painel da tela dividida (/split)? Esconde o botão de dividir.
  const [emIframe, setEmIframe] = useState(false)
  useEffect(() => { try { setEmIframe(window.self !== window.top) } catch { setEmIframe(true) } }, [])
  // Tooltip da notificação (mostra o conteúdo completo ao passar o mouse)
  const [notifHover, setNotifHover] = useState<{ titulo: string; descricao: string; tempo: any; tipo: string; varianteId?: string | null; top: number; left: number } | null>(null)
  const [topMenuOpen, setTopMenuOpen] = useState(false)
  const isMobile = useIsMobile()
  // Abaixo de 1024px o menu lateral abre POR CIMA do conteúdo (não empurra a
  // página — senão sobrava uma faixa estreita e a tela estourava na lateral).
  const sidebarSobrepoe = useIsMobile(1023)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)  // menuzinho da foto (celular)
  const [notifPrefsOpen, setNotifPrefsOpen] = useState(false)
  const [toasts, setToasts] = useState<{ id: string; chatId?: string; titulo: string; avatar: string | null; preview: string; tipo: string; varianteId?: string | null; link?: string; timestamp: number }[]>([])
  const lastChatNotifIdRef = useRef<string | null>(null)
  const lastSysNotifIdRef = useRef<string | null>(null)
  const bellRef = useRef<HTMLDivElement>(null)
  const notifBtnRef = useRef<HTMLButtonElement>(null)
  // pathname = a pasta real (/ppv), para as regras do portal; caminhoNavegador = o que está na barra (/pecas/ppv),
  // para acender o item do menu e os atalhos do topo, cujos links já saem no endereço novo (01/12/2026).
  const pathname = useRotaInterna()
  const caminhoNavegador = usePathname() ?? ''
  // Telas da Central de Trabalho: a barra dela fica no layout (não pisca ao trocar de aba).
  // /central/... = endereços novos da Central (27/11/2026); os antigos continuam na lista (redirecionam).
  const naCentral = /^\/(central|fila|tickets|cronograma|agenda|salas|reunioes|ideias|tarefas)(\/|$)/.test(pathname || '')
  const temCentral = temAcesso('tickets') || temAcesso('tarefas') || temAcesso('cronograma')
  const [avisosPendentes, setAvisosPendentes] = useState<{ id: string; codigo?: string | null; titulo: string; conteudo: string; prioridade: string; criado_por_nome: string }[]>([])
  const [confirmando, setConfirmando] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)
  const [tema, setTema] = useState<'light' | 'dark'>('light')
  const [somId, setSomId] = useState('classico')

  // Aplicar tema ao carregar
  useEffect(() => {
    const saved = localStorage.getItem('portal-tema')
    if (saved === 'dark' || saved === 'light') {
      setTema(saved)
      document.documentElement.setAttribute('data-theme', saved)
    }
  }, [])

  // Sincronizar tema do banco quando userProfile carrega
  useEffect(() => {
    if (!userProfile) return
    if (userProfile.tema === 'dark' || userProfile.tema === 'light') {
      setTema(userProfile.tema as 'light' | 'dark')
      document.documentElement.setAttribute('data-theme', userProfile.tema)
      localStorage.setItem('portal-tema', userProfile.tema)
    }
    if (userProfile.som_notificacao) {
      setSomId(userProfile.som_notificacao)
    }
    // Tamanho da fonte: o valor do perfil vence o do navegador (vale em qualquer aparelho)
    definirFonteDoPerfil(userProfile.id, userProfile.font_scale)
  }, [userProfile])

  const alterarTema = async (novoTema: 'light' | 'dark') => {
    setTema(novoTema)
    document.documentElement.setAttribute('data-theme', novoTema)
    localStorage.setItem('portal-tema', novoTema)
    if (userProfile?.id) {
      await supabase.from('financeiro_usu').update({ tema: novoTema }).eq('id', userProfile.id)
    }
  }

  const alterarSom = async (novoSom: string) => {
    setSomId(novoSom)
    localStorage.setItem('portal-som', novoSom)
    // Tocar preview
    try {
      const ctx = new AudioContext()
      SONS_NOTIFICACAO.find(s => s.id === novoSom)?.play(ctx)
      setTimeout(() => ctx.close(), 1000)
    } catch { /* */ }
    if (userProfile?.id) {
      await supabase.from('financeiro_usu').update({ som_notificacao: novoSom }).eq('id', userProfile.id)
    }
  }

  // ===== Perfil (dentro das Configurações) =====
  const [configTab, setConfigTab] = useState<'perfil' | 'ficha' | 'ocorrencias' | 'aparencia' | 'som'>('perfil')
  const [perfilNome, setPerfilNome] = useState('')
  // Modelo de exibição do dashboard (sincroniza com a chave que o Dashboard lê)
  const [dashView, setDashView] = useState<string>('grade')
  useEffect(() => {
    if (!userProfile?.id) return
    const v = localStorage.getItem(`portal-viewmode-${userProfile.id}`)
    if (v) setDashView(v)
  }, [userProfile?.id])
  const alterarDashView = (modo: string) => {
    setDashView(modo)
    if (userProfile?.id) localStorage.setItem(`portal-viewmode-${userProfile.id}`, modo)
  }
  const [novaSenha, setNovaSenha] = useState('')
  const [novaSenha2, setNovaSenha2] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [emailCopiado, setEmailCopiado] = useState(false)
  // e-mail do login, para a aba Perfil mostrar com qual conta a pessoa entra
  const [emailLogin, setEmailLogin] = useState<string | null>(null)
  useEffect(() => { if (configOpen && configTab === 'perfil' && !emailLogin) supabase.auth.getUser().then(({ data }) => setEmailLogin(data.user?.email || null)).catch(() => {}) }, [configOpen, configTab, emailLogin])
  const [perfilBusy, setPerfilBusy] = useState(false)
  const [perfilMsg, setPerfilMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (userProfile?.nome) setPerfilNome(userProfile.nome) }, [userProfile?.nome])

  const salvarNome = async () => {
    if (!userProfile?.id || !perfilNome.trim()) return
    setPerfilBusy(true); setPerfilMsg(null)
    const { error } = await supabase.from('financeiro_usu').update({ nome: perfilNome.trim() }).eq('id', userProfile.id)
    if (error) setPerfilMsg({ tipo: 'err', texto: 'Erro ao salvar o nome.' })
    else { setUserProfile(p => p ? { ...p, nome: perfilNome.trim() } : p); setPerfilMsg({ tipo: 'ok', texto: 'Nome atualizado!' }) }
    setPerfilBusy(false)
  }

  const uploadAvatar = async (file: File) => {
    if (!userProfile?.id) return
    setPerfilBusy(true); setPerfilMsg(null)
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `avatares/${userProfile.id}-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('anexos').upload(path, file, { upsert: true })
      if (upErr) throw upErr
      const url = supabase.storage.from('anexos').getPublicUrl(path).data.publicUrl
      await supabase.from('financeiro_usu').update({ avatar_url: url }).eq('id', userProfile.id)
      setUserProfile(p => p ? { ...p, avatar_url: url } : p)
      setPerfilMsg({ tipo: 'ok', texto: 'Foto atualizada!' })
    } catch { setPerfilMsg({ tipo: 'err', texto: 'Erro ao enviar a foto.' }) }
    setPerfilBusy(false)
  }

  const trocarSenha = async () => {
    if (novaSenha.length < 6) { setPerfilMsg({ tipo: 'err', texto: 'A senha precisa de ao menos 6 caracteres.' }); return }
    if (novaSenha !== novaSenha2) { setPerfilMsg({ tipo: 'err', texto: 'As senhas não coincidem.' }); return }
    setPerfilBusy(true); setPerfilMsg(null)
    const { error } = await supabase.auth.updateUser({ password: novaSenha })
    if (error) setPerfilMsg({ tipo: 'err', texto: 'Erro ao alterar senha: ' + error.message })
    else { setNovaSenha(''); setNovaSenha2(''); setPerfilMsg({ tipo: 'ok', texto: 'Senha alterada com sucesso!' }) }
    setPerfilBusy(false)
  }

  // Carregar avisos não confirmados + realtime
  useEffect(() => {
    if (!userProfile?.id) return
    const carregarPendentes = async () => {
      const { data: avisos } = await supabase
        .from('portal_avisos')
        .select('*') // '*' p/ não quebrar sem a coluna codigo (sql/avisos-categoria-codigo.sql)
        .eq('ativo', true)
        .order('created_at', { ascending: true })
      if (!avisos || avisos.length === 0) { setAvisosPendentes([]); return }
      // 23/11/2026: o pop-up respeita o destino do aviso (setor, técnicos ou só o
      // gestor — lib/avisos/destino) e não mostra agendado que ainda não saiu.
      // Aqui admin NÃO vê tudo: o pop-up pede confirmação, e aviso de outro setor
      // não é para ele confirmar.
      let setoresQueGere: string[] = []
      if (avisos.some((a: any) => String(a.destino || '').startsWith('gestores'))) {
        try {
          const r = await fetchAuth('/api/avisos/gestores')
          if (r.ok) { const j = await r.json(); setoresQueGere = Array.isArray(j.meusSetores) ? j.meusSetores : [] }
        } catch { /* sem a lista, aviso "só gestor" não aparece */ }
      }
      const quem = {
        userId: userProfile.id, isAdmin: false,
        categoria: permissoes?.categoria ?? null, mecanicoRole: permissoes?.mecanico_role ?? null,
        setoresQueGere,
      }
      const paraMim = avisos.filter((a: any) => a.publicado !== false && podeVerAviso(a, quem))
      // 09/11/2026: usuário novo não recebe avisos publicados antes de ele ter conta
      // (data de criação do login no Supabase Auth; 1 dia de folga p/ quem foi cadastrado pouco antes do aviso)
      const { data: authData } = await supabase.auth.getUser()
      const criadoEm = authData?.user?.created_at ? new Date(authData.user.created_at).getTime() - 86400000 : 0
      const avisosValidos = criadoEm ? paraMim.filter((a: any) => !a.created_at || new Date(a.created_at).getTime() >= criadoEm) : paraMim
      const { data: lidos } = await supabase
        .from('portal_avisos_lidos')
        .select('aviso_id')
        .eq('user_id', userProfile.id)
      const lidosSet = new Set((lidos || []).map((l: any) => l.aviso_id))
      setAvisosPendentes(avisosValidos.filter(a => !lidosSet.has(a.id)))
    }
    carregarPendentes()
    const ch = supabase.channel('portal_aviso_popup')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_avisos' }, () => carregarPendentes())
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [userProfile?.id, permissoes?.categoria, permissoes?.mecanico_role])

  const confirmarAviso = async () => {
    if (!userProfile?.id || avisosPendentes.length === 0) return
    setConfirmando(true)
    const aviso = avisosPendentes[0]
    const { error } = await supabase.from('portal_avisos_lidos').upsert({
      aviso_id: aviso.id,
      user_id: userProfile.id,
      lido_at: new Date().toISOString(),
    }, { onConflict: 'aviso_id,user_id' })
    if (!error) {
      setAvisosPendentes(prev => prev.filter(a => a.id !== aviso.id))
    }
    setConfirmando(false)
  }

  // Refs estáveis
  const setChatAtivoRef = useRef(chatData.setChatAtivo)
  setChatAtivoRef.current = chatData.setChatAtivo
  const limparNotifRef = useRef(chatData.limparNotificacao)
  limparNotifRef.current = chatData.limparNotificacao

  // Fechar dropdown do sino + menu cascata ao clicar fora
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      const t = e.target as Node
      const inMenu = bellRef.current && bellRef.current.contains(t)
      const inNotifBtn = notifBtnRef.current && notifBtnRef.current.contains(t)
      if (!inMenu && !inNotifBtn) { setBellOpen(false); setTopMenuOpen(false) }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  // === SOM ===
  const playSound = useCallback(() => {
    try {
      const ctx = new AudioContext()
      const som = SONS_NOTIFICACAO.find(s => s.id === somId) || SONS_NOTIFICACAO[0]
      som.play(ctx)
      setTimeout(() => ctx.close(), 1000)
    } catch { /* */ }
  }, [somId])

  // === PERMISSÃO NAVEGADOR ===
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission()
  }, [])

  // === TOAST DE CHAT ===
  const chatNotif = chatData.ultimaNotificacao
  useEffect(() => {
    if (!chatNotif || chatNotif.id === lastChatNotifIdRef.current) return
    lastChatNotifIdRef.current = chatNotif.id

    const toastId = 'chat-' + chatNotif.id
    setToasts(prev => [{
      id: toastId,
      chatId: chatNotif.chatId,
      titulo: chatNotif.chatTipo === 'grupo' ? chatNotif.chatNome : chatNotif.remetenteNome,
      avatar: chatNotif.remetenteAvatar,
      preview: chatNotif.chatTipo === 'grupo'
        ? `${chatNotif.remetenteNome.split(' ')[0]}: ${chatNotif.preview}`
        : chatNotif.preview,
      tipo: 'chat',
      timestamp: Date.now()
    }, ...prev].slice(0, 4))

    playSound()

    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      const n = new Notification(
        chatNotif.chatTipo === 'grupo' ? chatNotif.chatNome : chatNotif.remetenteNome,
        { body: chatNotif.preview, icon: chatNotif.remetenteAvatar || '/Logo_Nova.png', tag: 'chat-' + chatNotif.chatId, silent: true }
      )
      n.onclick = () => { window.focus(); setChatOpen(true); setChatAtivoRef.current(chatNotif.chatId); n.close() }
    }

    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 6000)
    limparNotifRef.current()
  }, [chatNotif, playSound])

  // === TOAST DE SISTEMA (notificações gerais) ===
  const lastSysNotif = notifData.notificacoes[0]
  useEffect(() => {
    if (!lastSysNotif || lastSysNotif.lida || lastSysNotif.id === lastSysNotifIdRef.current) return
    lastSysNotifIdRef.current = lastSysNotif.id
    // tarefa concluída já abre o modal grande (AvisoTarefaConcluida) — sem toast repetido
    if (lastSysNotif.icone === 'ticket_entregue') { playSound(); return }
    // cada aviso aparece UMA vez neste navegador (auditoria 06/11/2026: a mesma notificação não lida voltava a
    // cada tela aberta e cobria o topo no celular); continua no sino
    if (jaMostrouAviso(String(lastSysNotif.id))) return

    const toastId = 'sys-' + lastSysNotif.id
    setToasts(prev => [{
      id: toastId,
      titulo: lastSysNotif.titulo,
      avatar: null,
      preview: lastSysNotif.descricao || '',
      tipo: lastSysNotif.tipo,
      varianteId: lastSysNotif.icone,
      link: lastSysNotif.link || undefined,
      timestamp: Date.now()
    }, ...prev].slice(0, 4))

    playSound()

    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      new Notification(lastSysNotif.titulo, { body: lastSysNotif.descricao || '', icon: '/Logo_Nova.png', silent: true })
    }

    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 6000)
  }, [lastSysNotif, playSound])

  const handleToastClick = (t: typeof toasts[0]) => {
    if (t.chatId) {
      setChatOpen(true)
      chatData.setChatAtivo(t.chatId)
    } else if (t.link) {
      // link de fora (ex.: conversa no NovaZap) abre em outra aba
      if (/^https?:\/\//.test(t.link)) window.open(t.link, '_blank', 'noopener')
      else router.push(t.link)
    }
    setToasts(prev => prev.filter(x => x.id !== t.id))
  }

  // o aviso saiu da tela: o sino dá um pulinho (é onde ele ficou)
  const [sinoPulo, setSinoPulo] = useState(0)
  const avisoFoiProSino = useCallback(() => setSinoPulo((n) => n + 1), [])

  // Total de notificações do sino (sistema + chat não lidas)
  const totalBell = notifData.naoLidas + chatData.totalNaoLidas

  const filteredNavItems = useMemo(() => navItems.filter(item => {
    if (item.id === 'dashboard') return true
    // Item com card no dashboard: a MESMA regra do card (01/12/2026). Card sem `modulo` = todo logado.
    const card = CARD_DO_ITEM[item.id]
    if (card) return podeVerModulo(card, temAcesso, pode)
    if (temAcesso(item.id)) return true
    // Visibilidade quando o usuário tem permissão por sub-página (ex.: 'ajustes:inventario')
    return (permissoes?.modulos_permitidos || []).some(m => m.startsWith(item.id + ':'))
  }), [temAcesso, pode, permissoes])

  // ══ Atalhos dos apps mais usados (ao lado da logo) ══
  // Contamos a VISITA da rota, não o clique no card do dashboard: assim entra na
  // conta quem chegou pelo menu lateral, por notificação ou por link direto.
  const usoKey = userProfile?.id ? `portal-uso-${userProfile.id}` : ''
  const [uso, setUso] = useState<Record<string, number>>({})
  const ultimaRotaUsoRef = useRef<{ rota: string; em: number }>({ rota: '', em: 0 })

  // Só depende da ROTA — nada de identidade de função aqui. `filteredNavItems`
  // muda de identidade a cada render (o temAcesso do usePermissoes não é
  // memoizado); usá-lo como dependência de um efeito que faz setState vira
  // laço infinito. Por isso a lista sai de um useMemo, e não de um estado.
  useEffect(() => {
    if (!usoKey || !pathname) { setUso({}); return }
    let atual: Record<string, number> = {}
    try { atual = JSON.parse(localStorage.getItem(usoKey) || '{}') } catch { }
    const item = navItems
      .filter(i => !i.external && i.href !== '/dashboard' && (pathname === rotaInterna(i.href) || pathname.startsWith(rotaInterna(i.href) + '/')))
      .sort((a, b) => rotaInterna(b.href).length - rotaInterna(a.href).length)[0]   // rota mais específica vence
    if (item) {
      atual = { ...atual, [item.id]: (atual[item.id] || 0) + 1 }
      localStorage.setItem(usoKey, JSON.stringify(atual))
    }
    setUso(atual)

    // Monitor de uso: 1 beacon por troca de rota pro servidor contar (usuário × rota × dia).
    // Fora de iframe (a /split abre dois painéis) e com trava de 15 s contra contagem
    // dupla (Strict Mode / refresh). keepalive = sobrevive à navegação, como sendBeacon.
    try {
      if (typeof window !== 'undefined' && window.self === window.top) {
        const agora = Date.now()
        const u = ultimaRotaUsoRef.current
        if (u.rota !== pathname || agora - u.em > 15000) {
          ultimaRotaUsoRef.current = { rota: pathname, em: agora }
          const search = window.location.search
          import('@/lib/uso/caso').then(async (caso) => {
            // Jornada por ABA (sessionStorage): de → para, tempo, mesmo caso, ida-e-volta.
            // Os hashes do caso ficam no navegador; ao servidor só vão os booleanos.
            try { caso.entrarNaRota(pathname, search, agora) } catch { /* segue só com a contagem */ }
            const h = await caso.cabecalhos()
            if (!h.Authorization) return
            await fetch('/api/uso/pagina', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify({ rota: pathname }) })
          }).catch(() => {})
        }
      }
    } catch { /* best-effort */ }
  }, [pathname, usoKey])

  // Itens que podem virar atalho no topo (mais usados ou favoritos — AtalhosTopo decide)
  const itensAtalho = useMemo<ItemAtalho[]>(() => filteredNavItems
    .filter(i => !i.external && i.id !== 'dashboard')
    .map(i => ({
      id: i.id, name: i.name, href: rotaNova(i.href), icon: i.icon,
      cor: i.cor?.color || GROUP_CONFIG[i.group]?.color || '#dc2626',
      curto: NOME_NOVO_POR_HREF[i.href] || i.name.replace(/\s*\(.*?\)\s*/g, '').trim(),
    })), [filteredNavItems])

  // Favorito de QUALQUER tela (10/12/2026): catálogo da busca do dashboard (lib/dashboard/telas.ts) com a
  // mesma regra de permissão dela, e "Favoritar esta tela" (endereço exato, com ?query). Tudo em endereço interno.
  const telasAtalho = useMemo(() => TELAS.map(t => ({
    ...t, href: hrefInterno(t.href),
    permitida: !t.modulo || (t.acao ? pode(t.modulo, t.acao) : temAcesso(t.modulo)),
  })), [temAcesso, pode])
  const navPermitidos = useMemo(() => new Set(filteredNavItems.map(i => i.id)), [filteredNavItems])
  const itemDaUrl = useCallback((id: string, nome?: string): ItemAtalho | null => {
    const href = hrefDoFav(id)
    if (!podeAbrirUrl(href, NAV_INTERNO, navPermitidos, telasAtalho)) return null
    const tela = telasAtalho.find(t => favDaUrl(t.href) === id)
    const nav = navDoCaminho(href, NAV_INTERNO)
    const automatico = tela?.nome || nomeDoCaminho(href, nav)
    return {
      id, name: nome || automatico, curto: nome || automatico, href: rotaNova(href),
      icon: nav?.icon ?? <Star size={18} />,
      cor: nav ? (nav.cor?.color || GROUP_CONFIG[nav.group]?.color || '#dc2626') : 'var(--c-warning)', // estilo-ok: mesma cor de grupo do itensAtalho
    }
  }, [navPermitidos, telasAtalho])
  const telasCandidatas = useMemo(() => {
    const lista: TelaAtalho[] = []
    for (const t of telasAtalho) {
      if (!t.permitida || NAV_INTERNO.some(n => n.href === t.href)) continue // a tela inicial do módulo já é o próprio módulo
      const it = itemDaUrl(favDaUrl(t.href))
      if (it && !lista.some(x => x.id === it.id)) lista.push({ ...it, area: t.area, sinonimos: t.sinonimos })
    }
    return lista
  }, [telasAtalho, itemDaUrl])
  // Tela aberta agora → id do favorito (o módulo, se for a tela inicial dele sem ?query)
  const paginaAtual = useCallback((): { id: string; nome: string } => {
    const href = hrefInterno(window.location.pathname + window.location.search)
    const id = favDaUrl(href)
    const modulo = NAV_INTERNO.find(n => PREFIXO_URL + n.href === id)
    if (modulo && navPermitidos.has(modulo.id)) return { id: modulo.id, nome: modulo.name }
    return { id, nome: itemDaUrl(id)?.curto || nomeDoCaminho(hrefDoFav(id), navDoCaminho(hrefDoFav(id), NAV_INTERNO)) }
  }, [navPermitidos, itemDaUrl])

  const [navBusca, setNavBusca] = useState('')
  const groupedNav = useMemo(() => {
    const groups: { key: string; config: typeof GROUP_CONFIG[string]; items: NavItem[] }[] = []
    const semAc = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const q = semAc(navBusca.trim())
    for (const gk of GROUP_ORDER) {
      // ordem alfabética dentro de cada setor; a busca acha pelo nome ou pela etiqueta
      const items = filteredNavItems.filter(i => i.group === gk && (!q || semAc(`${i.name} ${i.tag || ''}`).includes(q)))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      if (items.length > 0) groups.push({ key: gk, config: GROUP_CONFIG[gk], items })
    }
    return groups
  }, [filteredNavItems, navBusca])
  const extraVisivel = (nome: string) => { const sa = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return !navBusca.trim() || sa(nome).includes(sa(navBusca.trim())) }

  // Items mesclados para o dropdown do sino
  const bellItems = useMemo(() => [
    // Chats não lidos
    ...chatData.chats.filter(c => c.nao_lidas > 0).map(c => {
      const outro = c.membros.find(m => m.user_id !== userProfile?.id)
      return {
        id: 'chat-' + c.id,
        chatId: c.id,
        icone: 'chat',
        titulo: c.tipo === 'grupo' ? (c.nome || 'Grupo') : (outro?.nome || 'Chat'),
        descricao: c.nao_lidas + (c.nao_lidas === 1 ? ' mensagem nova' : ' mensagens novas'),
        tempo: c.ultima_mensagem?.created_at || c.updated_at,
        lida: false,
        link: null as string | null,
        tipo: 'chat',
        varianteId: null as string | null
      }
    }),
    // Notificações do sistema
    ...notifData.notificacoes.slice(0, 20).map(n => ({
      id: n.id,
      chatId: null as string | null,
      icone: variante(n.icone)?.icone || NOTIF_ICONS[n.tipo] || <Bell size={18} />,
      titulo: n.titulo,
      descricao: n.descricao || '',
      tempo: n.created_at,
      lida: n.lida,
      link: n.link,
      tipo: n.tipo,
      varianteId: n.icone
    }))
  ].sort((a, b) => new Date(b.tempo).getTime() - new Date(a.tempo).getTime()), [chatData.chats, notifData.notificacoes, userProfile?.id])

  if (loading) {
    return (
      <div style={{
        height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--portal-bg)'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '14px', margin: '0 auto 20px',
            background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
            animation: 'pulse-glow 2s infinite'
          }} />
          <p style={{ color: 'var(--portal-text-muted)', fontSize: 'var(--fs-sm)', letterSpacing: '3px', fontWeight: '500' }}>
            CARREGANDO...
          </p>
        </div>
      </div>
    )
  }

  // Sem perfil não se renderiza portal nenhum: era daqui que saía o utilizador
  // genérico "Usuário / Colaborador", com o menu encolhido, a fingir um login.
  if (bloqueio || !userProfile) {
    return <AcessoBloqueado motivo={bloqueio ?? 'erro'} />
  }

  return (
    <div className={`${tema === 'dark' ? 'portal-dark' : ''}${emIframe ? ' em-iframe' : ''}`} style={{ minHeight: '100vh', background: 'var(--portal-bg)', position: 'relative' }}>
      {/* Atalho Alt+Shift+(+/−/0) do tamanho da fonte — também dentro da /split, onde o topo some */}
      <AtalhosFonte />
      {/* ===== TOP BAR (maior) — some dentro dos painéis da tela dividida ===== */}
      {!emIframe && (
      <header className="portal-header" style={{
        position: 'sticky', top: 0, zIndex: 50,
        padding: '0 32px', height: '84px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: 'var(--portal-header-bg)',
        borderBottom: '1px solid var(--portal-border)',
        boxShadow: `0 1px 3px var(--portal-shadow)`
      }}>
        {/* Left: menu + logo + atalhos (ocupa o que sobrar; minWidth 0 deixa encolher) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: 0 }}>
          <button
            className="portal-hamburger"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{
              background: 'none', border: 'none', color: 'var(--portal-text-secondary)',
              cursor: 'pointer', display: 'flex', padding: '8px',
              borderRadius: '8px', transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--portal-bg-secondary)' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'none' }}
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
          <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none', flex: '0 1 auto', minWidth: 0 }}>
            <img
              src="/Logo_Nova.png"
              alt="Nova Tratores"
              className="portal-logo"
              style={{ height: '50px', width: 'auto', maxWidth: '100%', objectFit: 'contain', objectPosition: 'left center' }}
            />
          </Link>

          {/* Atalhos ao lado da logo: a pessoa escolhe no ★ entre os mais usados e os favoritos
              dela (salvo no Supabase, components/topo/AtalhosTopo.tsx). Na dashboard não aparecem
              (José, 01/12/2026: tirou os atalhos da dashboard). */}
          {pathname !== '/dashboard' && userProfile?.id && (
            <AtalhosTopo
              itens={itensAtalho}
              telas={telasCandidatas}
              itemDaUrl={itemDaUrl}
              paginaAtual={paginaAtual}
              pathname={caminhoNavegador}
              userId={userProfile.id}
              usoLocal={uso}
              mostrarFaixa
            />
          )}
        </div>

        {/* Right: chat + sino + user (nunca encolhe) */}
        <div className="portal-header-right" style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 'none' }}>

          {/* POP onde o trabalho acontece: só aparece nas telas que têm processo no Mapa de POPs (01/12/2026) */}
          {userProfile?.id && <PopNaTela pathname={pathname} />}
          {userProfile?.id && <PopsDoLider />}

          {/* Vigia das câmeras — o botão saiu do header (abre pelo Menu),
              mas o componente fica montado pro modal + som em tempo real.
              Só pra quem tem o módulo `cameras` (admins sempre veem). */}
          {temVigia && <VigiaCameras />}

          {/* Alerta CENTRAL: o Tratorilson NÃO SABE e pergunta — responder ensina ele */}
          {perguntasBot && perguntasBot.length > 0 && (
            <div style={{ position: 'fixed', inset: 0, zIndex: 11001, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div style={{ background: 'var(--portal-bg-card)', border: '2px solid #7c3aed', borderRadius: 16, width: 560, maxWidth: '94vw', maxHeight: '84vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
                <div style={{ padding: '16px 20px', background: '#7c3aed', color: 'var(--c-primary-contrast)', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Bot size={22} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 'var(--fs-md)' }}>O Tratorilson não sabe responder</div>
                    <div style={{ fontSize: 'var(--fs-xs)', opacity: 0.9 }}>Situação nova no WhatsApp — explica pra ele o que fazer e isso fica gravado na memória dele. O primeiro que responder ensina.</div>
                  </div>
                </div>
                <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {perguntasBot.map((p: any) => (
                    <div key={p.id} style={{ border: '1px solid var(--portal-border)', borderLeft: '4px solid #7c3aed', borderRadius: 10, padding: '12px 14px' }}>
                      <div style={{ fontWeight: 700, fontSize: 'var(--fs-sm)', color: 'var(--portal-text)' }}>
                        {p.contato_nome || 'Contato'} {p.contato_telefone ? <span style={{ fontWeight: 500, color: 'var(--portal-text-secondary)' }}>· {p.contato_telefone}</span> : null}
                      </div>
                      {p.contexto ? <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-muted)', marginTop: 3 }}>Cliente disse: “{String(p.contexto).slice(0, 180)}”</div> : null}
                      <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text)', marginTop: 7, lineHeight: 1.5 }}>🤖 {String(p.pergunta || '').slice(0, 400)}</div>
                      <textarea
                        value={respostaBot[p.id] || ''}
                        onChange={(e) => setRespostaBot((m) => ({ ...m, [p.id]: e.target.value }))}
                        placeholder="Explica aqui o que ele deve fazer/responder…"
                        rows={3}
                        style={{ width: '100%', boxSizing: 'border-box', marginTop: 9, padding: '8px 11px', fontSize: 'var(--fs-sm)', border: '1px solid var(--portal-border)', borderRadius: 9, background: 'var(--portal-bg-secondary)', color: 'var(--portal-text)', resize: 'vertical' }}
                      />
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
                        <button onClick={() => dispensarPerguntaBot(p.id)} style={{ background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', color: 'var(--portal-text-secondary)', fontSize: 'var(--fs-xs)', fontWeight: 600 }}>Dispensar</button>
                        <button onClick={() => responderPerguntaBot(p.id)} disabled={enviandoResposta === p.id || !(respostaBot[p.id] || '').trim()}
                          style={{ background: '#7c3aed', border: 'none', borderRadius: 8, padding: '7px 16px', cursor: 'pointer', color: 'var(--c-primary-contrast)', fontSize: 'var(--fs-xs)', fontWeight: 700, opacity: (respostaBot[p.id] || '').trim() ? 1 : 0.5 }}>
                          {enviandoResposta === p.id ? 'Ensinando…' : 'Responder e ensinar'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Alerta CENTRAL: Tratorilson pediu ajuda numa conversa do WhatsApp */}
          {alertaHumano && alertaHumano.length > 0 && (
            <div style={{ position: 'fixed', inset: 0, zIndex: 11000, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div style={{ background: 'var(--portal-bg-card)', border: '2px solid var(--c-primary)', borderRadius: 16, width: 520, maxWidth: '94vw', maxHeight: '80vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
                <div style={{ padding: '16px 20px', background: 'var(--c-primary)', color: 'var(--c-primary-contrast)', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Bot size={22} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 'var(--fs-md)' }}>Cliente precisando de atendimento</div>
                    <div style={{ fontSize: 'var(--fs-xs)', opacity: 0.9 }}>{roboZapLigado
                      ? 'Alguém do pós-vendas precisa assumir a conversa no NovaZap. Depois, atualize a memória do Tratorilson para ele saber responder da próxima vez.'
                      : 'Alguém do pós-vendas precisa assumir a conversa no NovaZap.'}</div>
                  </div>
                </div>
                <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {alertaHumano.map((s: any) => (
                    <div key={s.id} style={{ border: '1px solid var(--portal-border)', borderLeft: '4px solid var(--c-primary)', borderRadius: 10, padding: '10px 14px' }}>
                      <div style={{ fontWeight: 700, fontSize: 'var(--fs-sm)', color: 'var(--portal-text)' }}>
                        {s.contato_nome || 'Contato'} {s.contato_telefone ? <span style={{ fontWeight: 500, color: 'var(--portal-text-secondary)' }}>· {s.contato_telefone}</span> : null}
                      </div>
                      <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-secondary)', marginTop: 4, lineHeight: 1.5 }}>{String(s.resumo || '').slice(0, 220)}</div>
                      {s.link && <a href={s.link} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 6, fontSize: 'var(--fs-xs)', fontWeight: 700, color: '#16a34a' }}>Abrir conversa no NovaZap</a>}
                    </div>
                  ))}
                </div>
                <div style={{ padding: '12px 16px', borderTop: '1px solid var(--portal-border)', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button onClick={() => dispensarAlertaHumano(false)} style={{ background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)', borderRadius: 9, padding: '9px 16px', cursor: 'pointer', color: 'var(--portal-text-secondary)', fontSize: 'var(--fs-sm)', fontWeight: 600 }}>Dispensar</button>
                  <button onClick={() => dispensarAlertaHumano(true)} style={{ background: 'var(--c-primary)', border: 'none', borderRadius: 9, padding: '9px 18px', cursor: 'pointer', color: 'var(--c-primary-contrast)', fontSize: 'var(--fs-sm)', fontWeight: 700 }}>{roboZapLigado ? 'Atender e atualizar memória' : 'Atender'}</button>
                </div>
              </div>
            </div>
          )}

          {/* Caixa de e-mail do usuário (só aparece pra quem configurou o e-mail de envio) */}
          <CaixaEmail />

          {/* Ícone do zap — kanban de SOLICITAÇÕES do Tratorilson.
              Só aparece pra quem tem o módulo POS (pós-vendas). */}
          {temSolicitacoes && (
          <div style={{ position: 'relative' }}>
          <button
            className="portal-chat-btn"
            onClick={() => setZapPanelOpen(o => !o)}
            title="Solicitações do Tratorilson / Chat"
            style={{
              position: 'relative', background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)',
              color: 'var(--portal-text-secondary)', cursor: 'pointer', padding: '11px', borderRadius: '12px',
              display: 'flex', alignItems: 'center', transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--portal-bg-hover)' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--portal-bg-secondary)' }}
          >
            <svg width={20} height={20} viewBox="8 8 48 48" style={{ display: 'block' }}>
              {/* balão vermelho com o fone vazado (aparece o fundo do botão) */}
              <path fill="#D6212B" fillRule="evenodd" clipRule="evenodd" d="M32 11.5c-11.4 0-20.7 8.9-20.7 19.9 0 4 1.3 7.8 3.5 11L11.5 52.5l10.4-3.1c2.9 1.6 6.3 2.5 10.1 2.5 11.4 0 20.7-8.9 20.7-19.9S43.4 11.5 32 11.5zM26.1 22.9c.6-.1 1.2.2 1.5.7l2.2 3.8c.3.6.2 1.3-.3 1.8l-1.8 1.8c1.2 2.7 3.6 5.1 6.3 6.3l1.8-1.8c.5-.5 1.2-.6 1.8-.3l3.8 2.2c.5.3.8.9.7 1.5-.4 2.3-2.5 3.9-4.8 3.6-7.9-.9-14.1-7.1-15-15-.3-2.3 1.3-4.4 3.6-4.8z" />
            </svg>
            {/* um contador só: solicitações novas (o chat do portal mostra o dele no Menu) */}
            {solNovas > 0 && (
              <span style={{
                position: 'absolute', top: '-5px', right: '-5px', minWidth: '1.125rem', minHeight: '1.125rem', borderRadius: 999,
                background: '#f59e0b', color: '#111', fontSize: 'var(--fs-xs)', fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px', border: '2px solid var(--portal-header-bg)'
              }}>{solNovas > 99 ? '99+' : solNovas}</span>
            )}
          </button>

          <MontaAoAbrir open={zapPanelOpen}><SolicitacoesTratorilson open={zapPanelOpen} onClose={() => setZapPanelOpen(false)} abaInicial={zapAba} /></MontaAoAbrir>
          </div>
          )}

          {/* Ajuda desta tela (base de conhecimento) — só aparece se a tela tem artigo publicado */}
          <BotaoAjuda estilo={{
            background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)',
            color: 'var(--portal-text-secondary)', cursor: 'pointer', padding: '11px', borderRadius: '12px',
            display: 'flex', alignItems: 'center',
          }} />

          {/* Ícone Notificações */}
          <button
            ref={notifBtnRef}
            onClick={() => { setBellOpen((o) => !o); setTopMenuOpen(false) }}
            title="Notificações"
            style={{
              position: 'relative', background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)',
              color: 'var(--portal-text-secondary)', cursor: 'pointer', padding: '11px', borderRadius: '12px',
              display: 'flex', alignItems: 'center', transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--portal-bg-hover)'; e.currentTarget.style.color = '#dc2626' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--portal-bg-secondary)'; e.currentTarget.style.color = 'var(--portal-text-secondary)' }}
          >
            <span key={sinoPulo} className={sinoPulo ? 'sino-pulo' : ''} style={{ display: 'flex' }}><Bell size={20} className={notifData.naoLidas > 0 ? 'bell-ring' : ''} /></span>
            {notifData.naoLidas > 0 && (
              <span className="notif-badge-pulse" style={{
                position: 'absolute', top: '-5px', right: '-5px', minWidth: '1.125rem', minHeight: '1.125rem', borderRadius: 999,
                background: 'var(--c-primary)', color: 'var(--c-primary-contrast)', fontSize: 'var(--fs-xs)', fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px', border: '2px solid var(--portal-header-bg)'
              }}>{notifData.naoLidas > 99 ? '99+' : notifData.naoLidas}</span>
            )}
          </button>

          {/* ===== MENU CASCATA (Lembretes, Configurações) + dropdown do sino ===== */}
          <div ref={bellRef} style={{ position: 'relative' }}
            onMouseEnter={() => { if (!bellOpen) setTopMenuOpen(true) }}
            onMouseLeave={() => setTopMenuOpen(false)}
          >
            <button
              className="portal-menu-btn"
              onClick={() => { if (!bellOpen) setTopMenuOpen(true) }}
              style={{
                position: 'relative',
                background: 'linear-gradient(135deg, #ef4444, #dc2626)', border: 'none', color: 'var(--c-primary-contrast)',
                cursor: 'pointer', padding: '12px 18px', borderRadius: '12px', transition: 'all 0.2s',
                display: 'flex', alignItems: 'center', gap: '9px', fontSize: 'var(--fs-sm)', fontWeight: 600,
                boxShadow: '0 4px 12px rgba(220,38,38,0.25)'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 6px 18px rgba(220,38,38,0.35)' }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 4px 12px rgba(220,38,38,0.25)' }}
            >
              <Menu size={20} />
              <span className="portal-menu-label">Menu</span>
              <ChevronDown size={14} className="portal-menu-chevron" style={{ transform: topMenuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
              {chatData.totalNaoLidas > 0 && (
                <span title="Mensagens não lidas no chat do portal" style={{
                  position: 'absolute', top: '-5px', right: '-5px', minWidth: '1.125rem', minHeight: '1.125rem', borderRadius: 999,
                  background: '#22c55e', color: 'var(--c-primary-contrast)', fontSize: 'var(--fs-xs)', fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px', border: '2px solid var(--portal-header-bg)'
                }}>{chatData.totalNaoLidas > 99 ? '99+' : chatData.totalNaoLidas}</span>
              )}
            </button>

            {/* Dropdown do menu cascata */}
            {topMenuOpen && (() => {
              const item = (icone: React.ReactNode, label: string, onClick: () => void, badge?: number) => (
                <button
                  onClick={() => { onClick(); setTopMenuOpen(false) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '12px', padding: '11px 14px', width: '100%',
                    border: 'none', borderRadius: '10px', cursor: 'pointer', background: 'transparent',
                    color: 'var(--portal-text)', fontSize: 'var(--fs-sm)', fontWeight: 600, textAlign: 'left', transition: 'background 0.12s'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--portal-bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ width: 20, display: 'flex', justifyContent: 'center', color: 'var(--c-danger)' }}>{icone}</span>
                  <span style={{ flex: 1 }}>{label}</span>
                  {!!badge && badge > 0 && (
                    <span style={{ minWidth: '1.25rem', minHeight: '1.25rem', borderRadius: 999, background: 'var(--c-primary)', color: 'var(--c-primary-contrast)', fontSize: 'var(--fs-xs)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 6px' }}>{badge > 99 ? '99+' : badge}</span>
                  )}
                </button>
              )
              return (
                <div style={{
                  position: 'absolute', right: 0, top: '100%', paddingTop: 8, zIndex: 10001,
                  minWidth: 260,
                }}>
                 <div style={{
                  background: 'var(--portal-bg-card)', borderRadius: 14,
                  border: '1px solid var(--portal-border)', boxShadow: '0 16px 40px rgba(0,0,0,0.18)',
                  padding: 6, display: 'flex', flexDirection: 'column', gap: 2
                 }}>
                  {item(<MessageCircle size={18} />, 'Chat do portal', () => setChatOpen(true), chatData.totalNaoLidas)}
                  {item(<Calendar size={18} />, 'Lembretes', () => setLembretesOpen(true))}
                  {!emIframe && item(
                    <Columns size={18} />,
                    pathname === '/split' ? 'Voltar pra uma tela só' : 'Tela dividida',
                    () => {
                      if (pathname === '/split') {
                        let volta = '/dashboard'
                        try { const s = JSON.parse(localStorage.getItem('portal-split') || '{}'); if (s.esq) volta = s.esq } catch { /* dashboard */ }
                        window.location.href = volta
                      } else {
                        window.location.href = '/split'
                      }
                    }
                  )}
                  {temVigia && item(<Cctv size={18} />, 'Vigia das câmeras', () => window.dispatchEvent(new Event('vigia-abrir')))}
                  {isDev && item(<GraduationCap size={18} />, 'Ensinar o Tratorilson', () => { window.location.href = '/tratorilson' })}
                  {item(<Settings size={18} />, 'Configurações', () => { setConfigTab('perfil'); setConfigOpen(true) })}
                  <ControleFonte noMenu />
                 </div>
                </div>
              )
            })()}

            {/* Dropdown do sino — no celular fica colado às margens (quase tela cheia);
                antes o right:120px + largura fixa jogava a borda esquerda pra fora da tela. */}
            {bellOpen && (
              <div style={isMobile ? {
                position: 'fixed', top: '72px', left: 8, right: 8,
                maxHeight: 'calc(100vh - 90px)', zIndex: 10000,
                background: 'var(--portal-bg-card)', borderRadius: '16px',
                boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
                border: `1px solid var(--portal-border)`,
                overflow: 'hidden', display: 'flex', flexDirection: 'column',
                animation: 'bellDropIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
              } : {
                position: 'fixed', top: '92px', right: '120px',
                width: '420px', maxWidth: 'calc(100vw - 32px)',
                maxHeight: '520px', zIndex: 10000,
                background: 'var(--portal-bg-card)', borderRadius: '20px',
                boxShadow: '0 20px 60px rgba(0,0,0,0.15), 0 4px 16px rgba(0,0,0,0.06)',
                border: `1px solid var(--portal-border)`,
                overflow: 'hidden', display: 'flex', flexDirection: 'column',
                animation: 'bellDropIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
              }}>
                {/* Header */}
                <div style={{
                  padding: isMobile ? '14px 14px' : '20px 24px', borderBottom: `1px solid var(--portal-border)`,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap',
                  background: 'var(--portal-bg-hover)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{
                      width: '36px', height: '36px', borderRadius: '10px',
                      background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(220,38,38,0.25)'
                    }}>
                      <Bell size={16} color="var(--c-primary-contrast)" />
                    </div>
                    <div>
                      <span style={{ fontSize: 'var(--fs-md)', fontWeight: '700', color: 'var(--portal-text)', display: 'block' }}>
                        Notificações
                      </span>
                      <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-muted)' }}>
                        {totalBell > 0 ? `${totalBell} não ${totalBell === 1 ? 'lida' : 'lidas'}` : 'Tudo em dia'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      onClick={() => { setBellOpen(false); setNotifPrefsOpen(true) }}
                      title="Preferências de notificação — escolha o que receber"
                      style={{
                        background: 'var(--portal-bg-hover)', border: `1px solid var(--portal-border-hover)`,
                        color: 'var(--portal-text-secondary)',
                        fontSize: 'var(--fs-xs)', fontWeight: '600', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '4px',
                        padding: '6px 10px', borderRadius: '8px', transition: 'all 0.2s'
                      }}
                    >
                      <SlidersHorizontal size={13} /> Preferências
                    </button>
                    {totalBell > 0 && (
                      <button
                        onClick={() => { notifData.marcarTodasComoLidas() }}
                        style={{
                          background: 'var(--portal-bg-hover)', border: `1px solid var(--portal-border-hover)`, color: 'var(--c-danger)',
                          fontSize: 'var(--fs-xs)', fontWeight: '600', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '4px',
                          padding: '6px 12px', borderRadius: '8px', transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = tema === 'dark' ? '#3a1518' : '#fee2e2' }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--portal-bg-hover)' }}
                      >
                        <CheckCheck size={13} /> Marcar lidas
                      </button>
                    )}
                  </div>
                </div>

                {/* aviso na tela (ilha): modo e posição — cada usuário escolhe */}
                <AjustesIlha />
                {/* push: aviso chega com o portal fechado (celular) */}
                <AvisosAparelho />

                {/* Lista */}
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  {bellItems.length === 0 ? (
                    <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                      <div style={{
                        width: '56px', height: '56px', borderRadius: '16px',
                        background: 'var(--portal-bg-secondary)', margin: '0 auto 16px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        <Bell size={24} color="var(--portal-text-faint)" />
                      </div>
                      <p style={{ color: 'var(--portal-text-muted)', fontSize: 'var(--fs-sm)', fontWeight: '500' }}>Nenhuma notificação</p>
                      <p style={{ color: 'var(--portal-text-faint)', fontSize: 'var(--fs-xs)', marginTop: '4px' }}>Você está em dia!</p>
                    </div>
                  ) : (
                    bellItems.map(item => {
                      const vari = variante(item.varianteId)
                      const cor = vari?.cor || NOTIF_COLORS[item.tipo] || '#dc2626'
                      return (
                      <div
                        key={item.id}
                        className="notif-item"
                        onClick={() => {
                          if (item.tipo === 'chat' && item.chatId) {
                            setChatOpen(true)
                            chatData.setChatAtivo(item.chatId)
                          } else if (item.link) {
                            if (/^https?:\/\//.test(item.link)) window.open(item.link, '_blank', 'noopener')
                            else router.push(item.link)
                            if (!item.lida && item.tipo !== 'chat') notifData.marcarComoLida(item.id)
                          }
                          setBellOpen(false)
                        }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '14px',
                          padding: '14px 22px 14px 24px', cursor: 'pointer',
                          background: 'transparent', position: 'relative',
                          borderBottom: `1px solid var(--portal-border)`,
                          transition: 'background 0.18s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'var(--portal-bg-secondary)'
                          const r = e.currentTarget.getBoundingClientRect()
                          const TW = 360
                          const left = r.left - TW - 12 >= 12 ? r.left - TW - 12 : Math.min(r.right + 12, window.innerWidth - TW - 12)
                          setNotifHover({ titulo: item.titulo, descricao: item.descricao, tempo: item.tempo, tipo: item.tipo, varianteId: item.varianteId, top: r.top, left: Math.max(12, left) })
                        }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; setNotifHover(null) }}
                      >
                        {/* Acento lateral (não lida) */}
                        {!item.lida && <div style={{ position: 'absolute', left: 0, top: 8, bottom: 8, width: 3, background: cor, borderRadius: '0 3px 3px 0' }} />}
                        {/* Ícone */}
                        <div className="notif-ava" style={{
                          width: '42px', height: '42px', borderRadius: '12px',
                          background: item.tipo === 'chat' && !item.lida ? 'linear-gradient(135deg, #3b82f6, #2563eb)' : `${cor}1a`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                          boxShadow: !item.lida && item.tipo === 'chat' ? '0 4px 12px rgba(59,130,246,0.25)' : 'none'
                        }}>
                          {item.tipo === 'chat' ? (
                            <MessageCircle size={18} color={!item.lida ? '#fff' : cor} />
                          ) : (
                            <span style={{ display: 'flex', color: cor }}>{item.icone}</span>
                          )}
                        </div>

                        {/* Conteúdo */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                            <p style={{
                              fontSize: 'var(--fs-sm)', fontWeight: item.lida ? '500' : '600',
                              color: 'var(--portal-text)', margin: 0,
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                            }}>
                              {item.titulo}
                            </p>
                            {!item.lida && (
                              <div style={{
                                width: '7px', height: '7px', borderRadius: '50%',
                                background: item.tipo === 'chat' ? '#3b82f6' : vari ? cor : '#dc2626', flexShrink: 0
                              }} />
                            )}
                          </div>
                          <p style={{
                            fontSize: 'var(--fs-xs)', color: 'var(--portal-text-secondary)', margin: 0,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                          }}>
                            {vari && (
                              <span style={{
                                display: 'inline-block', marginRight: 6, padding: '1px 7px', borderRadius: 999,
                                fontSize: 'var(--fs-xs)', fontWeight: 700, color: cor, background: `${cor}1f`, verticalAlign: 1
                              }}>{vari.rotulo}</span>
                            )}
                            {item.descricao}
                          </p>
                        </div>

                        {/* Tempo */}
                        <span style={{
                          fontSize: 'var(--fs-xs)', color: item.lida ? 'var(--portal-text-faint)' : 'var(--portal-text-muted)',
                          fontWeight: '500', flexShrink: 0
                        }}>
                          {timeAgo(item.tempo)}
                        </span>
                      </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User — no PC abre o Perfil; no celular abre o menuzinho (chat/menu/config) */}
          <div
            className="portal-user-chip"
            onClick={() => { if (isMobile) { setMobileMenuOpen(o => !o); setBellOpen(false) } else { setConfigTab('perfil'); setConfigOpen(true) } }}
            title={isMobile ? 'Menu' : 'Meu perfil'}
            style={{
            position: 'relative',
            display: 'flex', alignItems: 'center', gap: '12px',
            padding: '8px 18px 8px 8px', borderRadius: '14px',
            background: 'linear-gradient(135deg, #b91c1c, #991b1b)',
            boxShadow: '0 4px 12px rgba(153,27,27,0.2)', cursor: 'pointer'
          }}>
            <div style={{
              width: '42px', height: '42px', borderRadius: '12px', overflow: 'hidden',
              background: 'rgba(255,255,255,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0
            }}>
              {userProfile.avatar_url ? (
                <img src={userProfile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <UserIcon size={20} color="var(--c-primary-contrast)" />
              )}
            </div>
            <div className="portal-user-name">
              <p style={{ fontSize: 'var(--fs-sm)', fontWeight: '600', color: 'var(--c-primary-contrast)', lineHeight: '1.2', margin: 0 }}>
                {userProfile.nome}
              </p>
              <p style={{ fontSize: 'var(--fs-xs)', color: 'rgba(255,255,255,0.7)', fontWeight: '400', margin: 0, marginTop: '2px' }}>
                {cargoTopo}
              </p>
            </div>

            {/* Menuzinho do celular (abre ao tocar na foto): chat, menu e config */}
            {isMobile && mobileMenuOpen && (
              <>
                <div onClick={(e) => { e.stopPropagation(); setMobileMenuOpen(false) }} style={{ position: 'fixed', inset: 0, zIndex: 10000 }} />
                <div onClick={(e) => e.stopPropagation()} style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 10001, minWidth: 220, maxWidth: 'calc(100vw - 24px)', background: 'var(--portal-bg-card)', borderRadius: 14, border: '1px solid var(--portal-border)', boxShadow: '0 16px 40px rgba(0,0,0,0.22)', padding: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {([
                    [<MessageCircle size={18} key="c" />, 'Chat', () => setChatOpen(true), chatData.totalNaoLidas],
                    [<Calendar size={18} key="l" />, 'Lembretes', () => setLembretesOpen(true), 0],
                    [<UserIcon size={18} key="p" />, 'Meu perfil', () => { setConfigTab('perfil'); setConfigOpen(true) }, 0],
                    [<Settings size={18} key="s" />, 'Configurações', () => { setConfigTab('perfil'); setConfigOpen(true) }, 0],
                    [<LogOut size={18} key="x" />, 'Sair', () => handleLogout(), 0],
                  ] as [React.ReactNode, string, () => void, number][]).map(([ic, lab, fn, badge]) => (
                    <button key={lab} onClick={() => { fn(); setMobileMenuOpen(false) }}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px', width: '100%', border: 'none', borderRadius: 10, cursor: 'pointer', background: 'transparent', color: 'var(--portal-text)', fontSize: 'var(--fs-md)', fontWeight: 600, textAlign: 'left' }}>
                      <span style={{ width: 20, display: 'flex', justifyContent: 'center', color: 'var(--c-danger)' }}>{ic}</span>
                      <span style={{ flex: 1 }}>{lab}</span>
                      {badge > 0 && <span style={{ minWidth: '1.25rem', minHeight: '1.25rem', borderRadius: 999, background: 'var(--c-primary)', color: 'var(--c-primary-contrast)', fontSize: 'var(--fs-xs)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 6px' }}>{badge > 99 ? '99+' : badge}</span>}
                    </button>
                  ))}
                  <ControleFonte noMenu />
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      )}

      {/* ===== SIDEBAR ===== */}
      <div style={{
        position: 'fixed', top: '84px', left: 0, bottom: 0,
        width: sidebarOpen ? 'min(340px, 90vw)' : '0px', overflow: 'hidden',
        transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        zIndex: 40, background: 'var(--portal-sidebar-bg)',
        borderRight: sidebarOpen ? '1px solid var(--portal-border)' : 'none',
        boxShadow: sidebarOpen ? `4px 0 20px var(--portal-shadow)` : 'none'
      }}>
        <div style={{ width: 'min(340px, 90vw)', height: '100%', display: 'flex', flexDirection: 'column' }}>
          {/* User card */}
          <div style={{ padding: '20px 16px 0 16px', flexShrink: 0 }}>
          <div style={{ position: 'relative', padding: '14px', borderRadius: '14px', background: 'var(--portal-bg-hover)', border: '1px solid var(--portal-border-hover)', marginBottom: '12px' }}>
            <button onClick={() => handleLogout()} title="Sair do portal"
              style={{ position: 'absolute', top: 10, right: 10, display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 9, border: '1px solid #fecaca', background: 'var(--c-danger-bg)', color: 'var(--c-danger)', fontSize: 'var(--fs-xs)', fontWeight: 600, fontFamily: 'Inter', cursor: 'pointer' }}>
              <LogOut size={13} /> Sair
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingRight: 64 }}>
              <div style={{ width: '46px', height: '46px', borderRadius: '12px', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--portal-bg-card)' }}>
                {userProfile.avatar_url ? (
                  <img src={userProfile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><UserIcon size={20} color="var(--c-primary-contrast)" /></div>
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--portal-text)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{userProfile.nome}</p>
                <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-danger)', fontWeight: 600, letterSpacing: '0.5px', margin: '2px 0 0' }}>{cargoTopo}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              {([
                [<UserIcon size={14} key="p" />, 'Meu perfil', () => { setConfigTab('perfil'); setConfigOpen(true); setSidebarOpen(false) }],
                [<ClipboardList size={14} key="f" />, 'Minha ficha', () => { setConfigTab('ficha'); setConfigOpen(true); setSidebarOpen(false) }],
              ] as [React.ReactNode, string, () => void][]).map(([ic, lab, fn]) => (
                <button key={lab} onClick={fn}
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '8px 10px', borderRadius: 9, cursor: 'pointer', fontFamily: 'Inter', fontSize: 'var(--fs-xs)', fontWeight: 600, whiteSpace: 'nowrap',
                    border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)', color: 'var(--portal-text-secondary)' }}>
                  {ic}{lab}
                </button>
              ))}
            </div>
          </div>
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--portal-text-muted)' }} />
            <input value={navBusca} onChange={(e) => setNavBusca(e.target.value)} placeholder="Buscar no menu…"
              style={{ width: '100%', padding: '9px 30px 9px 32px', borderRadius: 10, border: '1px solid var(--portal-border)', background: 'var(--portal-bg-input, var(--portal-bg-card))', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)', fontFamily: 'Inter', outline: 'none' }} />
            {navBusca && <button onClick={() => setNavBusca('')} title="Limpar" style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--portal-text-muted)', display: 'flex', padding: 3 }}><X size={14} /></button>}
          </div>
          </div>

          {/* Navigation - scrollável */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px', minHeight: 0 }}>
          {groupedNav.map((group) => (
            <div key={group.key} style={{ marginBottom: group.key === 'geral' ? 4 : 8 }}>
              {group.config.label && (
                <p style={{
                  fontSize: 'var(--fs-xs)', fontWeight: '800', color: group.config.color,
                  letterSpacing: '1.2px', margin: '14px 0 6px', paddingLeft: '4px',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}>
                  <span style={{ width: 12, height: 2, borderRadius: 1, background: group.config.color, opacity: 0.4 }} />
                  {group.config.label}
                </p>
              )}
              {group.items.map((item) => {
                const link = rotaNova(item.href)
                const isActive = caminhoNavegador === link || (item.href !== '/dashboard' && caminhoNavegador.startsWith(link + '/'))
                const gc = item.cor || group.config
                return (
                  <Link
                    key={item.id}
                    href={item.external ? '#' : link}
                    onClick={(e) => {
                      setSidebarOpen(false)
                      if (item.external) {
                        e.preventDefault()
                        window.open(item.href, '_blank')
                      }
                    }}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                      padding: '10px 12px', borderRadius: '10px', border: 'none',
                      background: isActive ? `${gc.color}12` : 'transparent',
                      color: isActive ? gc.color : 'var(--portal-text-secondary)',
                      cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: isActive ? '600' : '500',
                      fontFamily: 'Inter', transition: 'all 0.2s', textAlign: 'left' as const,
                      marginBottom: '2px', textDecoration: 'none'
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) { e.currentTarget.style.background = `${gc.color}0A`; e.currentTarget.style.color = gc.color }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--portal-text-secondary)' }
                    }}
                  >
                    <div style={{
                      width: '30px', height: '30px', borderRadius: '8px',
                      background: isActive ? gc.gradient : 'var(--portal-bg-secondary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, transition: 'all 0.2s'
                    }}>
                      <span style={{ color: isActive ? '#fff' : 'var(--portal-text-muted)', display: 'flex' }}>{item.icon}</span>
                    </div>
                    <span style={{ flex: 1 }}>{item.name}</span>
                    {item.external && <ExternalLink size={11} style={{ color: 'var(--portal-text-muted)', opacity: 0.5 }} />}
                    {isActive && !item.external && <ChevronRight size={14} style={{ color: gc.color }} />}
                  </Link>
                )
              })}
            </div>
          ))}

          {navBusca && !groupedNav.length && <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-muted)', padding: '12px 4px' }}>Nada no menu com “{navBusca}”.</p>}

          {/* atalhos fixos do fim do menu, em ordem alfabética e obedecendo a busca (José, 12/11) */}

          {/* Admin (ou quem tem o módulo Administração: só dar/tirar acessos — 10/11/2026) */}
          {extraVisivel('Administração') && (isAdmin || temAcesso('administracao') || temAcesso('ficha-cadastral')) && (
            <Link
              href="/admin"
              onClick={() => setSidebarOpen(false)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 12px', borderRadius: '10px', border: 'none',
                background: pathname === '/admin' ? 'var(--portal-bg-hover)' : 'transparent',
                color: pathname === '/admin' ? '#dc2626' : 'var(--portal-text-secondary)',
                cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: pathname === '/admin' ? '600' : '500',
                fontFamily: 'Inter', transition: 'all 0.2s', textAlign: 'left' as const,
                marginBottom: '2px', textDecoration: 'none', marginTop: '8px'
              }}
              onMouseEnter={(e) => {
                if (pathname !== '/admin') { e.currentTarget.style.background = 'var(--portal-bg-hover)'; e.currentTarget.style.color = '#dc2626' }
              }}
              onMouseLeave={(e) => {
                if (pathname !== '/admin') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--portal-text-secondary)' }
              }}
            >
              <div style={{
                width: '30px', height: '30px', borderRadius: '8px',
                background: pathname === '/admin' ? 'linear-gradient(135deg, #dc2626, #b91c1c)' : 'var(--portal-bg-secondary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, transition: 'all 0.2s'
              }}>
                <Lock size={14} style={{ color: pathname === '/admin' ? '#fff' : 'var(--portal-text-muted)' }} />
              </div>
              <span style={{ flex: 1 }}>Administração</span>
              {pathname === '/admin' && <ChevronRight size={14} style={{ color: 'var(--c-danger)' }} />}
            </Link>
          )}

          {/* Dev: envios de e-mail (config dos relatórios por e-mail no banco) */}
          {extraVisivel('Envios de e-mail') && isDev && (
            <Link href="/dev/envios-email" onClick={() => setSidebarOpen(false)}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: 'none', background: pathname === '/dev/envios-email' ? 'var(--portal-bg-hover)' : 'transparent', color: pathname === '/dev/envios-email' ? '#dc2626' : 'var(--portal-text-secondary)', cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: pathname === '/dev/envios-email' ? '600' : '500', fontFamily: 'Inter', transition: 'all 0.2s', textAlign: 'left' as const, marginBottom: '2px', textDecoration: 'none' }}
              onMouseEnter={(e) => { if (pathname !== '/dev/envios-email') { e.currentTarget.style.background = 'var(--portal-bg-hover)'; e.currentTarget.style.color = '#dc2626' } }}
              onMouseLeave={(e) => { if (pathname !== '/dev/envios-email') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--portal-text-secondary)' } }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: pathname === '/dev/envios-email' ? 'linear-gradient(135deg, #dc2626, #b91c1c)' : 'var(--portal-bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.2s' }}>
                <IconEnviosEmail size={14} style={{ color: pathname === '/dev/envios-email' ? '#fff' : 'var(--portal-text-muted)' }} />
              </div>
              <span style={{ flex: 1 }}>Envios de e-mail</span>
              <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 800, background: '#111111', color: 'var(--c-primary-contrast)', padding: '1px 6px', borderRadius: '999px' }}>DEV</span>
              {pathname === '/dev/envios-email' && <ChevronRight size={14} style={{ color: 'var(--c-danger)' }} />}
            </Link>
          )}

          {/* Dev: ideias (bloco de notas: captar → agrupar → planejar vira ticket) */}
          {extraVisivel('Ideias') && isDev && (
            <Link href="/central/ideias" onClick={() => setSidebarOpen(false)}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: 'none', background: pathname === '/central/ideias' ? 'var(--portal-bg-hover)' : 'transparent', color: pathname === '/central/ideias' ? '#dc2626' : 'var(--portal-text-secondary)', cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: pathname === '/central/ideias' ? '600' : '500', fontFamily: 'Inter', transition: 'all 0.2s', textAlign: 'left' as const, marginBottom: '2px', textDecoration: 'none' }}
              onMouseEnter={(e) => { if (pathname !== '/central/ideias') { e.currentTarget.style.background = 'var(--portal-bg-hover)'; e.currentTarget.style.color = '#dc2626' } }}
              onMouseLeave={(e) => { if (pathname !== '/central/ideias') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--portal-text-secondary)' } }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: pathname === '/central/ideias' ? 'linear-gradient(135deg, #dc2626, #b91c1c)' : 'var(--portal-bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.2s' }}>
                <IconIdeias size={14} style={{ color: pathname === '/central/ideias' ? '#fff' : 'var(--portal-text-muted)' }} />
              </div>
              <span style={{ flex: 1 }}>Ideias</span>
              <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 800, background: '#111111', color: 'var(--c-primary-contrast)', padding: '1px 6px', borderRadius: '999px' }}>DEV</span>
              {pathname === '/central/ideias' && <ChevronRight size={14} style={{ color: 'var(--c-danger)' }} />}
            </Link>
          )}

          {/* Sincronizações (catálogo de crons) */}
          {extraVisivel('Sincronizações') && isAdmin && (
            <Link
              href="/agendamentos"
              onClick={() => setSidebarOpen(false)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 12px', borderRadius: '10px', border: 'none',
                background: pathname === '/agendamentos' ? 'var(--portal-bg-hover)' : 'transparent',
                color: pathname === '/agendamentos' ? '#dc2626' : 'var(--portal-text-secondary)',
                cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: pathname === '/agendamentos' ? '600' : '500',
                fontFamily: 'Inter', transition: 'all 0.2s', textAlign: 'left' as const,
                marginBottom: '2px', textDecoration: 'none', marginTop: '8px'
              }}
              onMouseEnter={(e) => {
                if (pathname !== '/agendamentos') { e.currentTarget.style.background = 'var(--portal-bg-hover)'; e.currentTarget.style.color = '#dc2626' }
              }}
              onMouseLeave={(e) => {
                if (pathname !== '/agendamentos') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--portal-text-secondary)' }
              }}
            >
              <div style={{
                width: '30px', height: '30px', borderRadius: '8px',
                background: pathname === '/agendamentos' ? 'linear-gradient(135deg, #dc2626, #b91c1c)' : 'var(--portal-bg-secondary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, transition: 'all 0.2s'
              }}>
                <Clock size={14} style={{ color: pathname === '/agendamentos' ? '#fff' : 'var(--portal-text-muted)' }} />
              </div>
              <span style={{ flex: 1 }}>Sincronizações</span>
              {pathname === '/agendamentos' && <ChevronRight size={14} style={{ color: 'var(--c-danger)' }} />}
            </Link>
          )}

          {/* Tratorilson */}
          {extraVisivel('Tratorilson') && isAdmin && (
            <Link
              href="/tratorilson"
              onClick={() => setSidebarOpen(false)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 12px', borderRadius: '10px', border: 'none',
                background: pathname === '/tratorilson' ? 'var(--portal-bg-hover)' : 'transparent',
                color: pathname === '/tratorilson' ? '#dc2626' : 'var(--portal-text-secondary)',
                cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: pathname === '/tratorilson' ? '600' : '500',
                fontFamily: 'Inter', transition: 'all 0.2s', textAlign: 'left' as const,
                marginBottom: '2px', textDecoration: 'none'
              }}
              onMouseEnter={(e) => {
                if (pathname !== '/tratorilson') { e.currentTarget.style.background = 'var(--portal-bg-hover)'; e.currentTarget.style.color = '#dc2626' }
              }}
              onMouseLeave={(e) => {
                if (pathname !== '/tratorilson') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--portal-text-secondary)' }
              }}
            >
              <div style={{
                width: '30px', height: '30px', borderRadius: '8px',
                background: pathname === '/tratorilson' ? 'linear-gradient(135deg, #dc2626, #b91c1c)' : 'var(--portal-bg-secondary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, transition: 'all 0.2s'
              }}>
                <Bot size={14} style={{ color: pathname === '/tratorilson' ? '#fff' : 'var(--portal-text-muted)' }} />
              </div>
              <span style={{ flex: 1 }}>Tratorilson</span>
              {pathname === '/tratorilson' && <ChevronRight size={14} style={{ color: 'var(--c-danger)' }} />}
            </Link>
          )}

          </div>

          {/* Logout - fixo no fundo */}
          <div style={{
            flexShrink: 0, padding: '0 16px 20px 16px',
            borderTop: '1px solid var(--portal-border)',
            paddingTop: '16px'
          }}>
            <button
              onClick={handleLogout}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 12px', borderRadius: '10px', border: 'none',
                background: 'var(--c-danger-bg)', color: 'var(--c-danger)',
                cursor: 'pointer', fontSize: 'var(--fs-sm)', fontWeight: '600',
                fontFamily: 'Inter', transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#fee2e2' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fef2f2' }}
            >
              <LogOut size={16} />
              Sair do Portal
            </button>
          </div>
        </div>
      </div>

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed', inset: 0, top: '84px',
            background: 'rgba(0,0,0,0.2)', zIndex: 35,
            transition: 'opacity 0.3s'
          }}
        />
      )}

      {/* ===== MAIN CONTENT ===== */}
      <main style={{
        marginLeft: sidebarOpen && !sidebarSobrepoe ? '340px' : '0px',
        transition: 'margin-left 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        minHeight: 'calc(100vh - 84px)',
        background: 'var(--portal-bg)'
      }}>
        {/* Barra da Central de Trabalho (melhorias 1.4, 24/11/2026): montada aqui, UMA vez, para não
            piscar nem pular ao trocar de aba (antes cada tela montava a sua). Enquanto as permissões
            carregam, reserva a altura dela. */}
        {naCentral && (loadingPerm
          ? <div style={{ height: 49, background: 'color-mix(in srgb, #dc2626 4%, var(--portal-bg, #f6f6f6))', borderBottom: '1px solid var(--portal-border, #e5e7eb)' }} />
          : temCentral && <div className="ct-vn"><Suspense fallback={<div style={{ height: 49 }} />}><CentralNav /></Suspense></div>)}
        {children}
      </main>

      {/* Central de Trabalho: confirmar ticket recebido, "Seu dia" e atalho na dashboard */}
      {!emIframe && userProfile?.id && <PainelDoDia nome={userProfile?.nome || ''} />}
      {/* Tratorilson em dúvida de prioridade ao organizar a semana de tickets: pergunta num popup */}
      {!emIframe && userProfile?.id && <PerguntaTratorilson />}
      {/* Diretor: comissões esperando autorização caem na cara dele (e atalho na dashboard) */}
      {!emIframe && userProfile?.id && <AvisoComissoesDiretor />}
      {/* mudanças na ficha cadastral esperando o Diretor (09/11/2026) */}
      {!emIframe && userProfile?.id && <AvisoFichasDiretor />}
      {!emIframe && userProfile?.id && <Suspense fallback={null}><JornadaQuery /></Suspense>}

      {/* Dev: quem tem acesso à página atual (permissões v2 × regra de hoje) */}
      {!emIframe && isDev && <QuemAcessa />}

      {/* Assistente Tratorilson (flutuante, global) — só no modo flutuante e pra quem tem acesso */}
      {/* No celular o Tratorilson NÃO flutua na lateral — fica só dentro do painel
          de Mensagens (Chat). O ícone flutuante é exclusivo do desktop. */}
      {temAcesso('tratorilson') && !isMobile && tratorilsonLocal === 'flutuante' && (
        <TratorinoChat
          userName={userProfile?.nome || ''}
          userId={userProfile?.id || ''}
          isAdmin={isAdmin}
          modulos={permissoes?.modulos_permitidos || []}
        />
      )}

      {/* Tooltip da notificação — conteúdo completo ao passar o mouse (fora do dropdown por causa do transform) */}
      {bellOpen && notifHover && (
        <div style={{
          position: 'fixed', top: Math.max(12, Math.min(notifHover.top, window.innerHeight - 240)), left: notifHover.left,
          width: 'min(360px, calc(100vw - 24px))', maxHeight: '60vh', overflowY: 'auto', zIndex: 100000, pointerEvents: 'none',
          background: 'var(--portal-bg-card)', border: '1px solid var(--portal-border)', borderRadius: 14,
          boxShadow: '0 16px 48px rgba(0,0,0,0.22)', padding: '16px 18px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ color: variante(notifHover.varianteId)?.cor || NOTIF_COLORS[notifHover.tipo] || '#dc2626', display: 'flex' }}>{variante(notifHover.varianteId)?.icone || NOTIF_ICONS[notifHover.tipo] || <Bell size={16} />}</span>
            <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--portal-text-muted)' }}>{timeAgo(notifHover.tempo)}</span>
          </div>
          <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--portal-text)', marginBottom: 8, lineHeight: 1.35, wordBreak: 'break-word' }}>{notifHover.titulo}</div>
          {notifHover.descricao && (
            <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-secondary)', lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{notifHover.descricao}</div>
          )}
        </div>
      )}

      {/* ===== CHAT PANEL ===== */}
      <MontaAoAbrir open={chatOpen}>
      <ChatPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        chat={chatData}
        userId={userProfile?.id}
        userProfile={userProfile}
        isAdmin={isAdmin}
        modulos={permissoes?.modulos_permitidos || []}
        tratorilsonHabilitado={temAcesso('tratorilson')}
        tratorilsonLocal={isMobile ? 'chat' : tratorilsonLocal}
        onChangeTratorilsonLocal={mudarTratorilsonLocal}
      />
      </MontaAoAbrir>

      {userProfile?.id && (
        <MontaAoAbrir open={lembretesOpen}>
        <LembretesPanel
          open={lembretesOpen}
          onClose={() => setLembretesOpen(false)}
          userId={userProfile.id}
          userName={userProfile.nome || ''}
        />
        </MontaAoAbrir>
      )}

      {/* ===== PAINEL LATERAL CONFIGURAÇÕES ===== */}
      {configOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setConfigOpen(false) }}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            backdropFilter: 'blur(6px)', zIndex: 55000,
            display: 'flex', justifyContent: 'flex-end'
          }}
        >
          <style>{`@keyframes cfgSlideIn{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
          <div style={{
            background: 'var(--portal-bg-card)', width: configTab === 'ficha' ? '860px' : '440px', maxWidth: isMobile ? '100vw' : '96vw', height: '100%', transition: 'width .25s',
            boxShadow: '-8px 0 40px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column',
            animation: 'cfgSlideIn 0.25s ease-out'
          }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: isMobile ? '16px 18px' : '22px 26px', borderBottom: '1px solid var(--portal-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '44px', height: '44px', borderRadius: '12px',
                  background: 'linear-gradient(135deg, #525252, #1a1a1a)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Settings size={22} color="var(--c-primary-contrast)" />
                </div>
                <div>
                  <h3 style={{ fontSize: 'var(--fs-lg)', fontWeight: '700', color: 'var(--portal-text)', margin: 0 }}>Configurações</h3>
                  <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-muted)', margin: 0 }}>Personalize sua experiência</p>
                </div>
              </div>
              <button onClick={() => setConfigOpen(false)} style={{
                background: 'var(--portal-bg-secondary)', border: 'none', borderRadius: '10px',
                width: '36px', height: '36px', display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: 'var(--portal-text-secondary)'
              }}>
                <X size={18} />
              </button>
            </div>

            {/* Abas */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '14px 20px', borderBottom: '1px solid var(--portal-border)' }}>
              {([
                { id: 'perfil', label: 'Perfil', icon: <UserIcon size={15} /> },
                { id: 'ficha', label: 'Minha ficha', icon: <ClipboardList size={15} /> },
                { id: 'ocorrencias', label: 'Ocorrências', icon: <AlertOctagon size={15} /> },
                { id: 'aparencia', label: 'Aparência', icon: <Sun size={15} /> },
                { id: 'som', label: 'Som', icon: <Volume2 size={15} /> },
              ] as const).map(t => {
                const active = configTab === t.id
                return (
                  <button key={t.id} onClick={() => { setConfigTab(t.id); setPerfilMsg(null) }} style={{
                    display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 16px', borderRadius: '10px',
                    border: active ? '1.5px solid var(--c-primary)' : '1.5px solid var(--portal-border)',
                    background: active ? 'var(--portal-bg-hover)' : 'transparent',
                    color: active ? '#dc2626' : 'var(--portal-text-secondary)',
                    fontSize: 'var(--fs-sm)', fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s'
                  }}>
                    {t.icon} {t.label}
                  </button>
                )
              })}
            </div>

            {/* Conteúdo */}
            <div style={{ flex: 1, overflow: 'auto', padding: isMobile ? '18px 18px' : '24px 26px' }}>

            {perfilMsg && (
              <div style={{
                marginBottom: '16px', padding: '10px 14px', borderRadius: '10px', fontSize: 'var(--fs-sm)', fontWeight: 600,
                background: perfilMsg.tipo === 'ok' ? '#ECFDF5' : '#FEF2F2',
                color: perfilMsg.tipo === 'ok' ? '#059669' : '#DC2626',
                border: `1px solid ${perfilMsg.tipo === 'ok' ? '#A7F3D0' : '#FECACA'}`
              }}>{perfilMsg.texto}</div>
            )}

            {/* ===== ABA MINHA FICHA (cadastro que vai ao RH) ===== */}
            {configTab === 'ficha' && userProfile && (
              <FichaCadastral eu nome={userProfile.nome} cargo={userProfile.funcao} />
            )}

            {/* ===== ABA OCORRÊNCIAS (as minhas + defesa, 08/12/2026) ===== */}
            {configTab === 'ocorrencias' && <MinhasOcorrencias />}

            {/* ===== ABA PERFIL ===== */}
            {configTab === 'perfil' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Quem é: foto grande com a câmera em cima, nome, função e o e-mail de login */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '18px', padding: '18px', borderRadius: 16, background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)' }}>
                  <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAvatar(f) }} />
                  <button onClick={() => avatarInputRef.current?.click()} disabled={perfilBusy} title="Trocar foto"
                    style={{ position: 'relative', width: '84px', height: '84px', borderRadius: '50%', flexShrink: 0, padding: 0, border: '3px solid var(--portal-bg-card)', boxShadow: '0 6px 16px -8px rgba(0,0,0,.4)', cursor: 'pointer', background: 'linear-gradient(135deg, #b91c1c, #991b1b)', overflow: 'visible' }}>
                    <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {userProfile?.avatar_url ? <img src={userProfile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <UserIcon size={34} color="var(--c-primary-contrast)" />}
                    </span>
                    <span style={{ position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: '50%', background: 'var(--c-primary)', color: 'var(--c-primary-contrast)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--portal-bg-card)' }}><Camera size={14} /></span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, color: 'var(--portal-text)' }}>{userProfile?.nome}</div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--c-danger)', fontWeight: 600, letterSpacing: '.4px', marginTop: 2 }}>{cargoTopo}</div>
                    {emailLogin && <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--portal-text-secondary)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', wordBreak: 'break-all' }}><Mail size={13} /> {emailLogin}<button type="button" onClick={() => { void navigator.clipboard?.writeText(emailLogin).then(() => { setEmailCopiado(true); setTimeout(() => setEmailCopiado(false), 1800) }).catch(() => {}) }} title="Copiar o e-mail" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 8, border: '1px solid var(--portal-border)', background: emailCopiado ? '#f0fdf4' : 'var(--portal-bg-card)', color: emailCopiado ? '#16a34a' : 'var(--portal-text-secondary)', fontSize: 'var(--fs-xs)', fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter' }}>{emailCopiado ? <><Check size={12} /> copiado</> : <><Copy size={12} /> copiar</>}</button></div>}
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-muted)', marginTop: 4 }}>clique na foto para trocar</div>
                  </div>
                </div>

                {/* Nome */}
                <div style={{ padding: '16px 18px', borderRadius: 16, border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)' }}>
                  <label style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--portal-text)', display: 'block', marginBottom: '8px' }}>Seu nome no portal</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input value={perfilNome} onChange={(e) => setPerfilNome(e.target.value)} style={{
                      flex: 1, minWidth: 0, padding: '12px 14px', borderRadius: '10px', border: '1.5px solid var(--portal-border)',
                      background: 'var(--portal-bg-input)', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)', outline: 'none'
                    }} />
                    <button onClick={salvarNome} disabled={perfilBusy || !perfilNome.trim() || perfilNome.trim() === userProfile?.nome} style={{
                      padding: '0 20px', borderRadius: '10px', border: 'none', background: 'var(--c-primary)', color: 'var(--c-primary-contrast)',
                      fontSize: 'var(--fs-sm)', fontWeight: 700, cursor: 'pointer', opacity: (perfilBusy || !perfilNome.trim() || perfilNome.trim() === userProfile?.nome) ? 0.5 : 1
                    }}>Salvar</button>
                  </div>
                </div>

                {/* Senha */}
                <div style={{ padding: '16px 18px', borderRadius: 16, border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)' }}>
                  <label style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--portal-text)', display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '4px' }}><Lock size={14} /> Trocar a senha</label>
                  <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-muted)', margin: '0 0 12px', lineHeight: 1.45 }}>Por segurança, a senha atual não fica guardada de um jeito que dê para ver: se esqueceu, crie uma nova aqui. No olho dá para ver o que está digitando.</p>
                  <div style={{ position: 'relative', marginBottom: 8 }}>
                    <input type={verSenha ? 'text' : 'password'} value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} placeholder="Nova senha" autoComplete="new-password" style={{ width: '100%', padding: '12px 44px 12px 14px', borderRadius: '10px', border: '1.5px solid var(--portal-border)', background: 'var(--portal-bg-input)', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)', outline: 'none' }} />
                    <button type="button" onClick={() => setVerSenha((x) => !x)} title={verSenha ? 'Esconder' : 'Mostrar o que estou digitando'} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--portal-text-muted)', padding: 6, display: 'flex' }}>{verSenha ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </div>
                  <div style={{ position: 'relative', marginBottom: 10 }}>
                    <input type={verSenha ? 'text' : 'password'} value={novaSenha2} onChange={(e) => setNovaSenha2(e.target.value)} placeholder="Repita a nova senha" autoComplete="new-password" style={{ width: '100%', padding: '12px 44px 12px 14px', borderRadius: '10px', border: '1.5px solid var(--portal-border)', background: 'var(--portal-bg-input)', color: 'var(--portal-text)', fontSize: 'var(--fs-sm)', outline: 'none' }} />
                    <button type="button" onClick={() => setVerSenha((x) => !x)} title={verSenha ? 'Esconder' : 'Mostrar o que estou digitando'} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--portal-text-muted)', padding: 6, display: 'flex' }}>{verSenha ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12, fontSize: 'var(--fs-xs)' }}>
                    <span style={{ color: novaSenha.length >= 6 ? '#16a34a' : 'var(--portal-text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>{novaSenha.length >= 6 ? <Check size={13} /> : <span style={{ width: 13, textAlign: 'center' }}>·</span>} pelo menos 6 caracteres</span>
                    <span style={{ color: novaSenha && novaSenha === novaSenha2 ? '#16a34a' : novaSenha2 ? '#dc2626' : 'var(--portal-text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>{novaSenha && novaSenha === novaSenha2 ? <Check size={13} /> : <span style={{ width: 13, textAlign: 'center' }}>·</span>} {novaSenha2 && novaSenha !== novaSenha2 ? 'as duas estão diferentes' : 'as duas iguais'}</span>
                  </div>
                  <button onClick={trocarSenha} disabled={perfilBusy || novaSenha.length < 6 || novaSenha !== novaSenha2} style={{
                    width: '100%', padding: '12px', borderRadius: '10px', border: 'none', background: 'var(--c-primary)', color: 'var(--c-primary-contrast)',
                    fontSize: 'var(--fs-sm)', fontWeight: 700, cursor: 'pointer', opacity: (perfilBusy || novaSenha.length < 6 || novaSenha !== novaSenha2) ? 0.45 : 1
                  }}>Trocar a senha</button>
                </div>

                {/* E-mail de envio: desconectar mora aqui, não na caixa do topo */}
                <EmailConectadoPerfil />
              </div>
            )}

            {/* ===== ABA APARÊNCIA (TEMA) ===== */}
            {configTab === 'aparencia' && (
            <div>
              <label style={{ fontSize: 'var(--fs-xs)', fontWeight: '700', color: 'var(--portal-text-secondary)', letterSpacing: '1px', display: 'block', marginBottom: '12px' }}>
                TEMA DO PORTAL
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button
                  onClick={() => alterarTema('light')}
                  style={{
                    padding: '16px', borderRadius: '14px', border: tema === 'light' ? '2px solid #dc2626' : '2px solid var(--portal-border)',
                    background: '#ffffff', cursor: 'pointer', transition: 'all 0.2s',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px',
                    position: 'relative'
                  }}
                >
                  {tema === 'light' && (
                    <div style={{ position: 'absolute', top: '8px', right: '8px', width: '20px', height: '20px', borderRadius: '10px', background: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={12} color="#fff" strokeWidth={3} />
                    </div>
                  )}
                  <Sun size={28} color="#f59e0b" />
                  <span style={{ fontSize: 'var(--fs-sm)', fontWeight: '700', color: '#1a1a1a' }}>Claro</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <div style={{ width: '20px', height: '14px', borderRadius: '3px', background: '#fafafa', border: '1px solid #e5e5e5' }} />
                    <div style={{ width: '20px', height: '14px', borderRadius: '3px', background: '#ffffff', border: '1px solid #e5e5e5' }} />
                    <div style={{ width: '20px', height: '14px', borderRadius: '3px', background: '#f5f5f5', border: '1px solid #e5e5e5' }} />
                  </div>
                </button>
                <button
                  onClick={() => alterarTema('dark')}
                  style={{
                    padding: '16px', borderRadius: '14px', border: tema === 'dark' ? '2px solid #dc2626' : '2px solid var(--portal-border)',
                    background: '#1a1a1a', cursor: 'pointer', transition: 'all 0.2s',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px',
                    position: 'relative'
                  }}
                >
                  {tema === 'dark' && (
                    <div style={{ position: 'absolute', top: '8px', right: '8px', width: '20px', height: '20px', borderRadius: '10px', background: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={12} color="#fff" strokeWidth={3} />
                    </div>
                  )}
                  <Moon size={28} color="#818cf8" />
                  <span style={{ fontSize: 'var(--fs-sm)', fontWeight: '700', color: '#f5f5f5' }}>Escuro</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <div style={{ width: '20px', height: '14px', borderRadius: '3px', background: '#0f0f0f', border: '1px solid #333' }} />
                    <div style={{ width: '20px', height: '14px', borderRadius: '3px', background: '#1a1a1a', border: '1px solid #333' }} />
                    <div style={{ width: '20px', height: '14px', borderRadius: '3px', background: '#262626', border: '1px solid #333' }} />
                  </div>
                </button>
              </div>

              {/* TAMANHO DA FONTE (vale no portal inteiro; salvo no perfil) */}
              <label style={{ fontSize: 'var(--fs-xs)', fontWeight: '700', color: 'var(--portal-text-secondary)', letterSpacing: '1px', display: 'block', margin: '26px 0 12px' }}>
                TAMANHO DA FONTE
              </label>
              <ControleFonte />

              {/* MODELO DE EXIBIÇÃO DO DASHBOARD */}
              <label style={{ fontSize: 'var(--fs-xs)', fontWeight: '700', color: 'var(--portal-text-secondary)', letterSpacing: '1px', display: 'block', margin: '26px 0 12px' }}>
                MODELO DO DASHBOARD
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                {[
                  { id: 'omie', label: 'Estilo Omie', icon: <LayoutDashboard size={18} />, desc: 'Tiles coloridos por categoria' },
                  { id: 'grade', label: 'Grade', icon: <LayoutGrid size={18} />, desc: 'Grupos com cards' },
                  { id: 'lista', label: 'Lista', icon: <List size={18} />, desc: 'Lista compacta' },
                ].map(m => {
                  const ativo = dashView === m.id
                  return (
                    <button key={m.id} onClick={() => alterarDashView(m.id)} style={{
                      padding: '14px', borderRadius: '12px', border: ativo ? '2px solid var(--c-primary)' : '2px solid var(--portal-border)',
                      background: 'var(--portal-bg-card)', cursor: 'pointer', textAlign: 'left',
                      display: 'flex', alignItems: 'center', gap: '12px', transition: 'all .2s',
                    }}>
                      <div style={{ width: 36, height: 36, borderRadius: 9, background: ativo ? '#fef2f2' : 'var(--portal-bg-secondary)', color: ativo ? '#dc2626' : 'var(--portal-text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{m.icon}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 'var(--fs-sm)', fontWeight: '700', color: 'var(--portal-text)' }}>{m.label}</div>
                        <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-secondary)' }}>{m.desc}</div>
                      </div>
                      {ativo && <Check size={16} color="var(--c-danger)" strokeWidth={3} />}
                    </button>
                  )
                })}
              </div>
              <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-faint)', marginTop: '10px' }}>Aplica ao abrir o Dashboard.</p>
            </div>
            )}

            {/* ===== ABA SOM ===== */}
            {configTab === 'som' && (
            <div>
              <label style={{ fontSize: 'var(--fs-xs)', fontWeight: '700', color: 'var(--portal-text-secondary)', letterSpacing: '1px', display: 'block', marginBottom: '12px' }}>
                SOM DE NOTIFICAÇÃO
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {SONS_NOTIFICACAO.map(som => {
                  const isActive = somId === som.id
                  return (
                    <button
                      key={som.id}
                      onClick={() => alterarSom(som.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '14px',
                        padding: '14px 18px', borderRadius: '12px',
                        border: isActive ? '2px solid var(--c-primary)' : '2px solid var(--portal-border)',
                        background: isActive ? 'var(--portal-bg-hover)' : 'var(--portal-bg-card)',
                        cursor: 'pointer', transition: 'all 0.2s', width: '100%'
                      }}
                    >
                      <div style={{
                        width: '36px', height: '36px', borderRadius: '10px',
                        background: isActive ? '#dc2626' : 'var(--portal-bg-secondary)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.2s', flexShrink: 0
                      }}>
                        <Volume2 size={18} color={isActive ? '#fff' : 'var(--portal-text-muted)'} />
                      </div>
                      <span style={{
                        fontSize: 'var(--fs-sm)', fontWeight: isActive ? '700' : '500',
                        color: isActive ? '#dc2626' : 'var(--portal-text)',
                        flex: 1, textAlign: 'left'
                      }}>
                        {som.label}
                      </span>
                      {isActive && (
                        <div style={{
                          width: '22px', height: '22px', borderRadius: '11px',
                          background: 'var(--c-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          <Check size={13} color="var(--c-primary-contrast)" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
            )}

            </div>{/* fim conteúdo */}
          </div>
        </div>
      )}

      {userProfile?.id && <LembreteAlerta userId={userProfile.id} />}

      {/* tarefa concluída por outra pessoa → modal no meio da tela com a observação */}
      {userProfile?.id && <AvisoTarefaConcluida notificacoes={notifData.notificacoes} marcarComoLida={notifData.marcarComoLida} />}

      {userProfile?.nome && <OrcamentoVencidoAlerta userName={userProfile.nome} />}

      {/* ===== CARDS FLUTUANTES "OPA" ===== */}
      {userProfile?.id && (
        <OpaLembrete userId={userProfile.id} userName={userProfile.nome || ''} isAdmin={isAdmin} />
      )}

      {/* ===== CARDS FLUTUANTES "SAT" (só Pós-Vendas) ===== */}
      {userProfile?.id && (permissoes?.categoria === 'Pós Vendas' || isAdmin) && (
        <SatLembrete userId={userProfile.id} userName={userProfile.nome || ''} />
      )}

      {/* ===== POPUP AVISO BLOQUEANTE ===== */}
      {avisosPendentes.length > 0 && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60000, padding: 16,
          animation: 'avisoFadeIn 0.3s ease-out',
        }}>
          <div style={{
            background: 'var(--portal-bg-card)', borderRadius: 20, width: '100%', maxWidth: 500,
            maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
            animation: 'avisoScaleIn 0.3s ease-out',
          }}>
            {(() => {
              const aviso = avisosPendentes[0]
              const prioColor = aviso.prioridade === 'urgente' ? '#DC2626' : aviso.prioridade === 'alta' ? '#D97706' : '#3B82F6'
              return (
                <>
                  <div style={{ height: 5, background: prioColor }} />
                  <div style={{ padding: isMobile ? '20px 18px' : '28px 32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
                      <div style={{
                        width: 52, height: 52, borderRadius: 14,
                        background: aviso.prioridade === 'urgente' ? '#FEE2E2' : '#DBEAFE',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        <Megaphone size={26} color={prioColor} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--c-text-muted)', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>
                          Aviso Importante{aviso.codigo ? ` · ${aviso.codigo}` : ''} {avisosPendentes.length > 1 ? `(1 de ${avisosPendentes.length})` : ''}
                        </div>
                        <div style={{ fontSize: isMobile ? 18 : 20, fontWeight: 800, color: 'var(--portal-text)', overflowWrap: 'anywhere' }}>{aviso.titulo}</div>
                      </div>
                    </div>
                    <div style={{
                      fontSize: 'var(--fs-md)', color: 'var(--portal-text-secondary)', lineHeight: 1.7, whiteSpace: 'pre-wrap',
                      maxHeight: 300, overflow: 'auto',
                      background: 'var(--portal-bg-secondary)', borderRadius: 12, padding: '16px 18px',
                      border: `1px solid var(--portal-border)`,
                    }}>
                      {aviso.conteudo}
                    </div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--portal-text-muted)', marginTop: 12 }}>
                      Publicado por {aviso.criado_por_nome}
                    </div>
                    <button onClick={confirmarAviso} disabled={confirmando} style={{
                      width: '100%', marginTop: 20, padding: 16, borderRadius: 14,
                      background: 'linear-gradient(135deg, #dc2626, #b91c1c)', color: 'var(--c-primary-contrast)', border: 'none',
                      fontSize: 'var(--fs-md)', fontWeight: 800, cursor: confirmando ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      opacity: confirmando ? 0.7 : 1,
                      boxShadow: '0 4px 14px rgba(220,38,38,0.3)',
                    }}>
                      {confirmando ? 'Confirmando...' : 'Confirmado'}
                    </button>
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}

      {/* ===== AVISO NA TELA = ILHA (José, 19/10/2026) — aparece só quando chega, some e fica no sino ===== */}
      <IlhaNotificacao
        avisos={toasts.map((t): AvisoIlha => {
          const isChat = t.tipo === 'chat'
          const v = variante(t.varianteId)
          return {
            id: t.id, titulo: t.titulo, texto: t.preview,
            icone: t.avatar ? <img src={t.avatar} alt="" /> : isChat ? <MessageCircle size={18} /> : (v?.icone || NOTIF_ICONS[t.tipo] || <Bell size={18} />),
            cor: v?.cor || NOTIF_COLORS[t.tipo] || '#64748b',
            modulo: v?.rotulo || NOME_MODULO_NOTIF[t.tipo] || '',
            urgente: t.tipo === 'novazap',
          }
        })}
        naoLidas={totalBell}
        onAbrir={(id) => { const t = toasts.find((x) => x.id === id); if (t) handleToastClick(t) }}
        onFechar={(id) => setToasts((prev) => prev.filter((x) => x.id !== id))}
        onAbrirSino={() => { setBellOpen(true); setTopMenuOpen(false) }}
        onFoiProSino={avisoFoiProSino}
      />

      {/* ===== CSS ===== */}
      <style>{`
        /* Atalhos da top bar: cabem quantos der (ver .topbar-atalhos); no
           celular a barra é só logo + sino + foto. */
        @media (max-width: 640px) { .topbar-atalhos, .topbar-atalhos-wrap { display: none !important; } }
        /* Tablet / notebook estreito: nome do usuário e rótulo "Menu" saem do
           topo pra caber tudo numa linha (acima de 900px nada muda). */
        @media (max-width: 900px) {
          .portal-header { padding: 0 16px !important; }
          .portal-user-name, .portal-menu-label, .portal-menu-chevron { display: none !important; }
          .portal-menu-btn { padding: 11px !important; }
          .portal-user-chip { padding: 6px !important; }
        }
        /* Barra de cima no CELULAR: encolhe pra tudo caber (o avatar sumia cortado).
           Só afeta <= 640px; no PC nada muda. */
        @media (max-width: 640px) {
          .portal-header { padding: 0 12px !important; gap: 8px; }
          .portal-logo { height: 34px !important; }
          .portal-hamburger { padding: 6px !important; }
          .portal-header-right { gap: 6px !important; }
          .portal-header-right > button { padding: 9px !important; }
          .portal-user-chip { padding: 4px !important; }
          /* Só logo + sino + foto. Chat e Menu entram no menuzinho da foto. */
          .portal-chat-btn, .portal-menu-btn { display: none !important; }
          .portal-user-name { display: none !important; }
          .portal-user-chip { padding: 6px !important; }
          /* Notificações menores/discretas no celular: faixa fininha no topo */
          .notif-toast-wrap { top: 72px !important; right: 8px !important; left: 8px !important; gap: 8px !important; }
          .notif-toast { width: auto !important; max-width: 100% !important; font-size: var(--fs-sm); }
          .notif-toast .notif-toast-title { font-size: var(--fs-sm) !important; }
          .notif-toast .notif-toast-body { font-size: var(--fs-xs) !important; }
        }
        @keyframes toastSlideIn {
          from { opacity: 0; transform: translateX(120%); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes toastProgress {
          from { width: 100%; }
          to { width: 0%; }
        }
        @keyframes toastBarShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes notifPulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.15); }
          100% { transform: scale(1); }
        }
        @keyframes bellDropIn {
          from { opacity: 0; transform: translateY(-8px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes bellRing {
          0% { transform: rotate(0); }
          10% { transform: rotate(14deg); }
          20% { transform: rotate(-14deg); }
          30% { transform: rotate(10deg); }
          40% { transform: rotate(-6deg); }
          50% { transform: rotate(0); }
          100% { transform: rotate(0); }
        }
        .notif-badge-pulse {
          animation: notifPulse 2s ease-in-out infinite;
        }
        .bell-ring {
          animation: bellRing 1s ease-in-out infinite;
          transform-origin: top center;
        }
        .notif-toast {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .notif-toast:hover {
          box-shadow: 0 12px 44px rgba(0,0,0,0.22), 0 4px 12px rgba(0,0,0,0.12) !important;
          transform: translateY(-2px) scale(1.01) !important;
        }
        @keyframes avisoFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes avisoScaleIn {
          from { opacity: 0; transform: scale(0.9) translateY(20px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @media print {
          .print-hidden { display: none !important; }
        }
      `}</style>
      {notifPrefsOpen && userProfile?.id && (
        <NotifPrefsModal userId={userProfile.id} onClose={() => setNotifPrefsOpen(false)} />
      )}
    </div>
  )
}
