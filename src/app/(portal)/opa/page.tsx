'use client'
// Opa — Ocorrências: qualquer um sinaliza algo fora do lugar (título, descrição,
// fotos/vídeos); fica aberto para todos até alguém marcar como resolvido
// (1º vence, RPC resolver_opa). Opa sobre um veículo da frota abre/fecha a
// pendência do carro pelo motor da frota (sql/opa-vinculo-veiculo.sql).
// A aba "Peças" do mesmo módulo fica em /opa/pecas.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, Building2, Camera, Car, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, Eye, Film, Image as ImageIcon,
  MapPin, Paperclip, Plus, Send, Trash2, User, X,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { useAuditLog } from '@/hooks/useAuditLog'
import { useIsMobile } from '@/hooks/useIsMobile'
import { supabase } from '@/lib/supabase'
import { authHeaders } from '@/lib/auth/client'
import Link from 'next/link'
import { avisarMudanca, BotaoPrincipal, BTN_FAIXA, OpaBarra } from '@/components/opa/pecas/comum'
import { Janela } from '@/components/opa/pecas/Moldura'
import TabelaFiltravel, { SeletorVisao, useListaFiltrada, useModoVisao, type ColunaTabela } from '@/components/opa/pecas/TabelaFiltravel'
import { SeletorLocal } from '@/components/opa/pecas/Campos'
import EscolherNoMapa from '@/components/opa/mapa/EscolherNoMapa'
import { agruparLocais, mapaNomesLocais, textoLocal } from '@/lib/opa-pecas/regras'
import type { Local } from '@/lib/opa-pecas/tipos'
import { SETORES, rotuloSetor } from '@/lib/avisos/destino'
import OpaDoLider from '@/components/opa/OpaDoLider'

/** Opa privado (de departamento): só quem abriu, o líder, o indicado, quem o líder compartilhou e o admin veem. */
const podeVerOpa = (o: Pick<Opa, 'privado' | 'criado_por' | 'lider_id' | 'executor_id' | 'compartilhado_com'>, userId: string | undefined, isAdmin: boolean) =>
  !o.privado || isAdmin || (!!userId && (o.criado_por === userId || o.lider_id === userId || o.executor_id === userId || !!o.compartilhado_com?.includes(userId)))

const VERMELHO = '#dc2626'

interface OpaAnexo {
  id: string
  opa_id: string
  nome_arquivo: string
  url: string
  tipo: string | null
  tamanho: number | null
  momento?: string | null   // 'problema' | 'solucao' (sql/opa-lider-tarefa.sql)
}

interface OpaView { nome: string; quando: string }

interface Opa {
  id: string
  titulo: string
  descricao: string | null
  criado_por: string | null
  criado_por_nome: string | null
  origem: string
  status: 'aberto' | 'resolvido'
  resolvido_por_nome: string | null
  resolvido_por_tipo: string | null
  resolvido_at: string | null
  responsavel: string | null
  solucao: string | null
  // vínculo com a frota (migração opa-vinculo-veiculo; ausente = Opa geral)
  vinculo_tipo?: string | null
  vinculo_ref?: string | null
  // para quem é (migração opa-publico; ausente = todos)
  publico?: Publico | null
  // território = id de pni_locais (os mesmos locais de Peças S/Estoque e Patrimônio) + técnico do
  // Box Técnico (sql/opa-local-departamento.sql, opa-local-tecnico.sql). O departamento é OCULTO:
  // vem do território e quem grava é /api/opa/notificar (sql/opa-departamentos.sql)
  local?: string | null
  local_tecnico?: string | null
  departamento?: string | null
  // Opa por departamento → tarefa do líder (sql/opa-lider-tarefa.sql). setor nulo = Opa antigo
  setor?: string | null
  lider_id?: string | null
  lider_nome?: string | null
  o_que_fazer?: string | null
  privado?: boolean | null
  executor_id?: string | null
  executor_nome?: string | null
  compartilhado_com?: string[] | null   // o líder compartilhou com essas pessoas (sql/opa-compartilhar.sql)
  created_at: string
  anexos: OpaAnexo[]
  views: OpaView[]
}

interface Veiculo { placa: string; modelo: string | null }

// Para quem é o Opa. 'escritorio' não aparece no app dos mecânicos (nem gera a
// penalidade de "OPA não resolvida" para eles) — sql/opa-publico.sql.
type Publico = 'todos' | 'escritorio' | 'oficina'
const PUBLICOS: { v: Publico; rotulo: string; dica: string }[] = [
  { v: 'todos', rotulo: 'Todos', dica: 'Portal e app dos mecânicos' },
  { v: 'escritorio', rotulo: 'Escritório', dica: 'Só o portal — os mecânicos não veem' },
  { v: 'oficina', rotulo: 'Oficina', dica: 'Para os mecânicos (o portal também lista)' },
]
const SELO_PUBLICO: Record<Exclude<Publico, 'todos'>, { txt: string; bg: string; cor: string }> = {
  escritorio: { txt: 'ESCRITÓRIO', bg: '#EDE9FE', cor: '#5B21B6' },
  oficina: { txt: 'OFICINA', bg: '#FEF3C7', cor: '#92400E' },
}

// Território (lugar físico onde está o problema) e departamento responsável.
// Só organizam e filtram — todos continuam vendo.
// Território = a tabela pni_locais, a MESMA de Peças S/Estoque e Patrimônio (quem cria um local
// novo aqui cria para os três). Departamento = lista no código (a coluna é texto).
let cacheLocais: Local[] | null = null
let carregandoLocais: Promise<Local[]> | null = null
const ouvintesLocais = new Set<(l: Local[]) => void>()
function buscarLocais(forcar = false): Promise<Local[]> {
  if (cacheLocais && !forcar) return Promise.resolve(cacheLocais)
  if (carregandoLocais && !forcar) return carregandoLocais
  carregandoLocais = Promise.resolve(
    supabase.from('pni_locais').select('*').order('ordem'),
  ).then(({ data }) => {
    cacheLocais = (data || []) as Local[]
    carregandoLocais = null
    ouvintesLocais.forEach((f) => f(cacheLocais!))
    return cacheLocais
  })
  return carregandoLocais
}
/** locais compartilhados por todos os cards/formulários da página (uma consulta só) */
function useLocais(): [Local[], () => void] {
  const [locais, setLocais] = useState<Local[]>(() => cacheLocais || [])
  useEffect(() => {
    ouvintesLocais.add(setLocais)
    buscarLocais().then(setLocais)
    return () => { ouvintesLocais.delete(setLocais) }
  }, [])
  return [locais, () => { buscarLocais(true) }]
}
const nomesLocais = (locais: Local[]) => mapaNomesLocais(locais)
/** "Oficina · Box Técnico (Gabriel)" — id desconhecido aparece como veio */
const textoTerritorio = (o: Pick<Opa, 'local' | 'local_tecnico'>, locais: Local[]) =>
  o.local ? textoLocal({ local_id: o.local, local_tecnico: o.local_tecnico || null }, nomesLocais(locais)) : ''
/** a falta de local_tecnico (migração opa-local-tecnico) não pode travar o salvar: tira o campo e tenta de novo */
const faltaLocalTecnico = (msg?: string) => /local_tecnico/i.test(msg || '')

const SEM_INFO = '__sem__'   // valor do filtro "não informado"

/** erro do banco por falta da coluna local (migração não rodou) */
const faltaColunaLocalDep = (msg?: string) => /\blocal\b/i.test(msg || '') && /column|coluna|schema/i.test(msg || '')
const MSG_FALTA_LOCAL_DEP = 'O banco ainda não tem o território (sql/opa-local-departamento.sql). Peça para aplicar a migração.'

/** Avisa e encaminha o Opa: o servidor acha o departamento pelo território, põe o gestor
 *  como Responsável e avisa só ele (sem configuração: avisa todos, como antes). */
async function rotearOpa(opaId: string, evento: 'novo' | 'local') {
  try {
    await fetch('/api/opa/notificar', {
      method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ opa_id: opaId, evento }),
    })
  } catch { /* sem rede: o Opa fica salvo, só sem o aviso */ }
}

type Aba = 'abertos' | 'concluidos'

const fmtData = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function fmtBytes(bytes: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

// dispara o motor de pendências da frota: a pendência do Opa nasce/fecha NA HORA
async function dispararSyncFrota() {
  try {
    await fetch('/api/frota/pendencias/sync', { method: 'POST', headers: await authHeaders() })
  } catch { /* best-effort: o sync roda de novo quando a tela da frota abrir */ }
}

function useEstilos() {
  const isMobile = useIsMobile()
  const inp: React.CSSProperties = {
    width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--portal-border)', fontSize: isMobile ? 16 : 14,
    boxSizing: 'border-box', background: 'var(--portal-bg-card)', outline: 'none', color: 'var(--portal-text)', fontFamily: 'inherit',
  }
  const rotulo: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--portal-text-secondary)', display: 'block', marginBottom: 6 }
  return { isMobile, inp, rotulo }
}

export default function OpaPage() {
  const { isMobile } = useEstilos()
  const { userProfile } = useAuth()
  const { isAdmin } = usePermissoes(userProfile?.id)
  const { log: auditLog } = useAuditLog()
  const [opas, setOpas] = useState<Opa[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState<Aba>('abertos')
  const [novo, setNovo] = useState(false)
  const [expandido, setExpandido] = useState<string | null>(null)
  const [usuarios, setUsuarios] = useState<string[]>([])
  const [janela, setJanela] = useState<string | null>(null)   // Opa aberto na janela (modo Lista ou /opa?id=)

  // UM pedido só ao banco: os anexos e quem viu vêm junto (as tabelas têm chave para portal_opas).
  // Antes eram 3 pedidos, repetidos a cada mudança (velocidade, 01/12/2026).
  const carregar = useCallback(async () => {
    const { data: lista } = await supabase.from('portal_opas')
      .select('*, portal_opas_anexos(*), portal_opas_views(user_nome, visto_at)')
      .order('created_at', { ascending: false })
    if (!lista) { setCarregando(false); return }
    type Linha = Omit<Opa, 'anexos' | 'views'> & {
      portal_opas_anexos: OpaAnexo[] | null
      portal_opas_views: { user_nome: string | null; visto_at: string }[] | null
    }
    setOpas((lista as Linha[]).map(({ portal_opas_anexos, portal_opas_views, ...o }) => ({
      ...o,
      anexos: portal_opas_anexos || [],
      views: (portal_opas_views || []).map((v) => ({ nome: v.user_nome || 'Usuário', quando: v.visto_at }))
        .sort((a, b) => a.quando.localeCompare(b.quando)),
    })))
    setCarregando(false)
  }, [])
  // várias mudanças seguidas (criar + anexos + aviso) viram UMA recarga
  const esperaRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const recarregarLogo = useCallback(() => {
    if (esperaRef.current) clearTimeout(esperaRef.current)
    esperaRef.current = setTimeout(() => { esperaRef.current = null; carregar() }, 400)
  }, [carregar])
  const mudou = useCallback(() => { carregar(); avisarMudanca() }, [carregar])

  useEffect(() => { Promise.resolve().then(carregar) }, [carregar])

  // usuários para o seletor de responsável
  useEffect(() => {
    supabase.from('financeiro_usu').select('nome').eq('ativo', true).order('nome')
      .then(({ data }) => setUsuarios(((data || []) as { nome: string | null }[]).map((u) => u.nome).filter((n): n is string => !!n)))
  }, [])

  // realtime: cards atualizam sozinhos ao criar/resolver
  useEffect(() => {
    const canal = supabase.channel('opas_rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_opas' }, () => recarregarLogo())
      .subscribe()
    return () => { supabase.removeChannel(canal) }
  }, [recarregarLogo])

  // abrir um cartão: marca "vi" no banco e só neste Opa na tela (não recarrega a lista toda)
  const registrarView = (opa: Opa) => {
    if (!userProfile || opa.views.some((v) => v.nome === userProfile.nome)) return
    const nome = userProfile.nome || 'Usuário'
    const quando = new Date().toISOString()
    setOpas((l) => l.map((o) => (o.id === opa.id ? { ...o, views: [...o.views, { nome, quando }] } : o)))
    supabase.from('portal_opas_views').upsert({ opa_id: opa.id, user_id: userProfile.id, user_nome: nome, visto_at: quando }, { onConflict: 'opa_id,user_id' })
      .then(() => null)
  }

  const alternar = (opa: Opa) => {
    if (expandido === opa.id) { setExpandido(null); return }
    setExpandido(opa.id)
    registrarView(opa)
  }

  // filtro de território (vale nos Cards e na Lista; vazio = todos). O departamento é oculto.
  const [filtroLocal, setFiltroLocal] = useState('')
  // vindo do Mapa ("Ver em Ocorrências"): /opa?local=<id> já abre filtrado
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const l = q.get('local')
    if (l) Promise.resolve().then(() => setFiltroLocal(l))
    // vindo do aviso do sino ("Novo Opa para você"): /opa?id=<opa> já abre a janela
    const id = q.get('id')
    if (id) Promise.resolve().then(() => setJanela(id))
  }, [])
  const casa =(valor: string | null | undefined, filtro: string) =>
    !filtro || (filtro === SEM_INFO ? !valor : valor === filtro)
  const filtrados = opas.filter((o) => podeVerOpa(o, userProfile?.id, isAdmin) && casa(o.local, filtroLocal))
  // território: os locais do Opa agrupados por área ("Oficina · Box Técnico"); inativos só se algum Opa usa
  const [locais] = useLocais()
  const usados = new Set(opas.map((o) => o.local).filter(Boolean))
  const opcoesTerritorio = [
    ...agruparLocais(locais.filter((l) => l.ativo || usados.has(l.id))).flatMap((g) =>
      g.itens.map(({ local: l, rotulo }) => ({ v: l.id, r: g.titulo === rotulo ? rotulo : `${g.titulo} · ${rotulo}` }))),
    ...[...usados].filter((id): id is string => !!id && !locais.some((l) => l.id === id)).map((id) => ({ v: id, r: id })),
  ]

  const abertos = filtrados.filter((o) => o.status === 'aberto')
  const concluidos = filtrados.filter((o) => o.status === 'resolvido')
  const lista = aba === 'abertos' ? abertos : concluidos

  // Cards (como sempre foi) × Lista (tabela com filtro e A→Z/Z→A no cabeçalho)
  const [modoSalvo, setModo] = useModoVisao('opa-ocorrencias-visao')
  const modo = modoSalvo ?? 'cards'
  const colunas = useColunasOpa(isAdmin, locais)
  const tabela = useListaFiltrada('opa-ocorrencias-lista', lista, colunas)
  const opaJanela = janela ? opas.find((o) => o.id === janela && podeVerOpa(o, userProfile?.id, isAdmin)) || null : null
  const abrirNaJanela = (opa: Opa) => { setJanela(opa.id); registrarView(opa) }

  return (
    <div style={{ padding: isMobile ? '12px 12px 24px' : '16px 20px 28px', width: '100%', boxSizing: 'border-box' }}>
      <OpaBarra acao={<>
        {isAdmin && (
          <Link href="/opa/departamentos" title="De qual departamento é cada lugar e quem é o gestor (quem recebe o Opa)" style={{ ...BTN_FAIXA, padding: '0 12px' }}>
            <Building2 size={16} /> Departamentos
          </Link>
        )}
        <BotaoPrincipal cor={VERMELHO} claro onClick={() => setNovo(true)}><Plus size={16} strokeWidth={2.5} /> Novo Opa</BotaoPrincipal>
      </>} />

      <div role="tablist" style={{ display: 'flex', gap: 4, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        {([['abertos', 'Abertos', abertos.length], ['concluidos', 'Concluídos', concluidos.length]] as const).map(([k, rotulo, n]) => (
          <button key={k} role="tab" aria-selected={aba === k} type="button" onClick={() => setAba(k)} style={{
            display: 'flex', alignItems: 'center', gap: 7, padding: '7px 14px', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
            border: `1.5px solid ${aba === k ? VERMELHO : 'var(--portal-border)'}`, fontSize: 13.5, fontWeight: 700,
            background: aba === k ? '#FEF2F2' : 'var(--portal-bg-card)', color: aba === k ? '#991B1B' : 'var(--portal-text-secondary)',
          }}>
            {rotulo} <span style={{ fontSize: 11.5, fontWeight: 800, opacity: 0.8 }}>{n}</span>
          </button>
        ))}
        <FiltroSelect rotulo="Território" valor={filtroLocal} onMudar={setFiltroLocal} opcoes={opcoesTerritorio} />
        {filtroLocal && (
          <button type="button" onClick={() => setFiltroLocal('')} title="Limpar território"
            style={{ display: 'inline-flex', alignItems: 'center', height: 32, padding: '0 8px', borderRadius: 8, border: 'none', background: 'transparent', color: VERMELHO, cursor: 'pointer' }}>
            <X size={15} />
          </button>
        )}
        <div style={{ flex: 1 }} />
        {modo === 'lista' && tabela.ativos > 0 && (
          <button type="button" onClick={tabela.limpar} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 11px', borderRadius: 8, border: `1px solid ${VERMELHO}`, background: 'transparent', color: VERMELHO, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            <X size={13} /> Limpar filtros das colunas ({tabela.ativos})
          </button>
        )}
        <SeletorVisao modo={modo} onChange={setModo} cor={VERMELHO} />
      </div>

      {carregando && opas.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60, color: 'var(--portal-text-muted)', gap: 10 }}>
          <Clock size={16} style={{ animation: 'spin 1s linear infinite' }} /> Carregando…
        </div>
      ) : modo === 'lista' && lista.length > 0 ? (
        <TabelaFiltravel colunas={colunas} todas={lista} lista={tabela} chaveLinha={(o) => o.id} onAbrir={abrirNaJanela} cor={VERMELHO} />
      ) : lista.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', borderRadius: 12, background: 'var(--portal-bg-card)', border: '1px solid var(--portal-border)', color: 'var(--portal-text-muted)', fontWeight: 600 }}>
          {filtroLocal
            ? 'Nenhum Opa nesse território'
            : aba === 'abertos' ? <><CheckCircle2 size={28} color="#10B981" style={{ display: 'block', margin: '0 auto 8px' }} />Nenhum Opa aberto — tudo em ordem!</> : 'Nenhum Opa concluído ainda'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {lista.map((opa) => (
            <CartaoOpa key={opa.id} opa={opa} aberto={expandido === opa.id} onAlternar={() => alternar(opa)}
              isAdmin={isAdmin} usuarioId={userProfile?.id} usuarioNome={userProfile?.nome} usuarios={usuarios}
              onMudou={mudou} auditLog={auditLog} />
          ))}
        </div>
      )}

      {opaJanela && (
        <Janela titulo={opaJanela.titulo} onFechar={() => setJanela(null)} largura={760}>
          <CartaoOpa opa={opaJanela} aberto onAlternar={() => setJanela(null)}
            isAdmin={isAdmin} usuarioId={userProfile?.id} usuarioNome={userProfile?.nome} usuarios={usuarios}
            onMudou={mudou} auditLog={auditLog} />
        </Janela>
      )}

      {novo && userProfile && (
        <NovoOpa usuarioId={userProfile.id} usuarioNome={userProfile.nome || 'Usuário'} onFechar={() => setNovo(false)}
          onCriado={(id, titulo) => { auditLog({ sistema: 'opa', acao: 'criar', entidade: 'opa', entidade_id: id, entidade_label: `Opa: ${titulo}` }); setNovo(false); mudou() }} />
      )}
    </div>
  )
}

// ── Colunas do modo Lista ──────────────────────────────────────────

const fmtDia = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '')
const vazio = (s: string | null | undefined) => s || <span style={{ color: 'var(--portal-text-muted)' }}>—</span>

function useColunasOpa(isAdmin: boolean, locais: Local[]): ColunaTabela<Opa>[] {
  return useMemo(() => {
    const cols: (ColunaTabela<Opa> | false)[] = [
      { chave: 'titulo', titulo: 'Ocorrência', maxLargura: 340, ordem: (o) => o.titulo,
        render: (o) => (
          <div style={{ minWidth: 180 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.titulo}</div>
            {o.descricao && <div style={{ fontSize: 12, color: 'var(--portal-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.descricao}</div>}
          </div>
        ) },
      { chave: 'status', titulo: 'Situação', ordem: (o) => (o.status === 'aberto' ? 'Aberto' : 'Resolvido'),
        render: (o) => (
          <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap', background: o.status === 'aberto' ? '#FEF2F2' : '#ECFDF5', color: o.status === 'aberto' ? '#991B1B' : '#047857' }}>
            {o.status === 'aberto' ? 'Aberto' : 'Resolvido'}
          </span>
        ) },
      { chave: 'sobre', titulo: 'Sobre', ordem: (o) => (o.vinculo_tipo === 'veiculo' && o.vinculo_ref ? o.vinculo_ref : 'Geral'),
        render: (o) => (o.vinculo_tipo === 'veiculo' && o.vinculo_ref
          ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#1E40AF', whiteSpace: 'nowrap' }}><Car size={12} /> {o.vinculo_ref}</span>
          : <span style={{ color: 'var(--portal-text-muted)' }}>Geral</span>) },
      { chave: 'setor', titulo: 'Departamento', ordem: (o) => (o.setor ? rotuloSetor(o.setor) : o.departamento || ''),
        render: (o) => <span style={{ whiteSpace: 'nowrap', fontWeight: o.setor ? 700 : 400 }}>{vazio(o.setor ? rotuloSetor(o.setor) : o.departamento)}</span> },
      { chave: 'local', titulo: 'Território', ordem: (o) => textoTerritorio(o, locais), valores: (o) => [textoTerritorio(o, locais)],
        render: (o) => <span style={{ whiteSpace: 'nowrap' }}>{vazio(textoTerritorio(o, locais))}</span> },
      { chave: 'origem', titulo: 'Origem', ordem: (o) => (o.origem === 'mecanico' ? 'Mecânico' : 'Portal'),
        render: (o) => <span style={{ fontSize: 12.5 }}>{o.origem === 'mecanico' ? 'Mecânico' : 'Portal'}</span> },
      isAdmin && { chave: 'criador', titulo: 'Aberto por', ordem: (o) => o.criado_por_nome || '', render: (o) => <span style={{ whiteSpace: 'nowrap' }}>{vazio(o.criado_por_nome)}</span> },
      { chave: 'data', titulo: 'Aberto em', ordem: (o) => o.created_at, valores: (o) => [fmtDia(o.created_at)],
        render: (o) => <span style={{ fontSize: 12.5, whiteSpace: 'nowrap', color: 'var(--portal-text-secondary)' }}>{fmtData(o.created_at)}</span> },
      { chave: 'responsavel', titulo: 'Responsável', ordem: (o) => o.responsavel || '', render: (o) => <span style={{ whiteSpace: 'nowrap', fontWeight: o.responsavel ? 600 : 400 }}>{vazio(o.responsavel)}</span> },
      { chave: 'resolvido_por', titulo: 'Resolvido por', ordem: (o) => o.resolvido_por_nome || '',
        render: (o) => <span style={{ whiteSpace: 'nowrap' }}>{vazio(o.resolvido_por_nome ? `${o.resolvido_por_nome}${o.resolvido_por_tipo === 'tecnico' ? ' (técnico)' : ''}` : '')}</span> },
      { chave: 'resolvido_em', titulo: 'Resolvido em', ordem: (o) => o.resolvido_at || '', valores: (o) => [fmtDia(o.resolvido_at)],
        render: (o) => <span style={{ fontSize: 12.5, whiteSpace: 'nowrap', color: 'var(--portal-text-secondary)' }}>{o.resolvido_at ? fmtData(o.resolvido_at) : vazio('')}</span> },
      { chave: 'anexos', titulo: 'Anexos', direita: true, ordem: (o) => o.anexos.length, valores: (o) => [String(o.anexos.length)],
        render: (o) => (o.anexos.length ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Paperclip size={12} /> {o.anexos.length}</span> : vazio('')) },
      { chave: 'vistos', titulo: 'Viram', direita: true, ordem: (o) => o.views.length, valores: (o) => o.views.map((v) => v.nome),
        render: (o) => <span title={o.views.map((v) => v.nome).join(', ')} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--portal-text-secondary)' }}><Eye size={12} /> {o.views.length}</span> },
    ]
    return cols.filter((c): c is ColunaTabela<Opa> => !!c)
  }, [isAdmin, locais])
}

// ── Cartão de um Opa ────────────────────────────────────────────────

type AuditLog = ReturnType<typeof useAuditLog>['log']

function CartaoOpa({ opa, aberto, onAlternar, isAdmin, usuarioId, usuarioNome, usuarios, onMudou, auditLog }: {
  opa: Opa
  aberto: boolean
  onAlternar: () => void
  isAdmin: boolean
  usuarioId?: string
  usuarioNome?: string
  usuarios: string[]
  onMudou: () => void
  auditLog: AuditLog
}) {
  const { isMobile, inp, rotulo } = useEstilos()
  const [resolvendo, setResolvendo] = useState(false)
  const [editando, setEditando] = useState(false)
  const [resp, setResp] = useState('')
  const [sol, setSol] = useState('')
  const [pub, setPub] = useState<Publico>('todos')
  const [loc, setLoc] = useState('')
  const [tec, setTec] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erroEdicao, setErroEdicao] = useState<string | null>(null)
  const [locais] = useLocais()
  const resolvido = opa.status === 'resolvido'
  // Opa de departamento: andamento/resolver ficam no painel do líder (OpaDoLider)
  const deDepto = !!opa.setor
  const podeEditar = !deDepto && (isAdmin || (!!usuarioId && opa.criado_por === usuarioId))
  const fotosProblema = opa.anexos.filter((a) => a.momento !== 'solucao')

  const resolver = async () => {
    if (!usuarioId) return
    setResolvendo(true)
    await supabase.rpc('resolver_opa', { p_opa_id: opa.id, p_user_id: usuarioId, p_user_nome: usuarioNome || 'Usuário', p_user_tipo: 'portal' })
    auditLog({ sistema: 'opa', acao: 'resolver', entidade: 'opa', entidade_id: opa.id, entidade_label: `Opa: ${opa.titulo}` })
    if (opa.vinculo_tipo === 'veiculo') dispararSyncFrota()   // pendência do carro fecha na hora
    setResolvendo(false)
    onMudou()
  }

  const pubAtual: Publico = opa.publico || 'todos'
  const abrirEdicao = () => {
    setResp(opa.responsavel || ''); setSol(opa.solucao || ''); setPub(pubAtual)
    setLoc(opa.local || ''); setTec(opa.local_tecnico || '')
    setErroEdicao(null); setEditando(true)
  }

  const salvarEdicao = async () => {
    // território é obrigatório: quem já tinha não pode ficar sem (Opa antigo sem território pode salvar o resto)
    if (opa.local && !loc) { setErroEdicao('Escolha onde está o problema (território).'); return }
    setSalvando(true)
    setErroEdicao(null)
    const campos: Record<string, unknown> = { responsavel: resp.trim() || null, solucao: sol.trim() || null }
    // colunas novas só vão quando mudaram (banco sem a migração não quebra o resto)
    const detalhes: Record<string, { de: string | null; para: string | null }> = {}
    if (pub !== pubAtual) { campos.publico = pub; detalhes.publico = { de: pubAtual, para: pub } }
    if ((loc || null) !== (opa.local || null)) { campos.local = loc || null; detalhes.local = { de: opa.local || null, para: loc || null } }
    if ((tec || null) !== (opa.local_tecnico || null)) { campos.local_tecnico = tec || null; detalhes.local_tecnico = { de: opa.local_tecnico || null, para: tec || null } }
    const mudouLocal = 'local' in campos
    let { error } = await supabase.from('portal_opas').update(campos).eq('id', opa.id)
    if (error && faltaLocalTecnico(error.message)) {   // sem sql/opa-local-tecnico: salva o resto sem o técnico
      delete campos.local_tecnico; delete detalhes.local_tecnico
      ;({ error } = await supabase.from('portal_opas').update(campos).eq('id', opa.id))
    }
    if (error) {
      setErroEdicao(/publico/i.test(error.message || '')
        ? 'O banco ainda não tem a opção "para quem" (sql/opa-publico.sql).'
        : faltaColunaLocalDep(error.message) ? MSG_FALTA_LOCAL_DEP
        : 'Não foi possível salvar. Tente de novo.')
      setSalvando(false)
      return
    }
    auditLog({
      sistema: 'opa', acao: 'editar', entidade: 'opa', entidade_id: opa.id, entidade_label: `Opa: ${opa.titulo}`,
      ...(Object.keys(detalhes).length ? { detalhes } : {}),
    })
    // mudou o território: o Opa vai para o gestor do novo departamento (o servidor decide e avisa)
    if (mudouLocal && loc) await rotearOpa(opa.id, 'local')
    setSalvando(false)
    setEditando(false)
    onMudou()
  }

  const excluir = async () => {
    if (!confirm('Excluir este Opa?')) return
    await supabase.from('portal_opas').delete().eq('id', opa.id)
    onMudou()
  }

  const meta: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4 }
  const btnSec: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, border: '1px solid var(--portal-border)',
    background: 'var(--portal-bg-card)', color: 'var(--portal-text-secondary)', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
  }

  return (
    <div style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--portal-bg-card)', border: '1px solid var(--portal-border)', borderLeft: `4px solid ${resolvido ? '#10B981' : VERMELHO}` }}>
      <button type="button" onClick={onAlternar} aria-expanded={aberto} style={{
        width: '100%', textAlign: 'left', padding: isMobile ? '12px 12px' : '13px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
        background: 'none', border: 'none', fontFamily: 'inherit', color: 'inherit',
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--portal-text)', marginRight: 2 }}>{opa.titulo}</span>
            {opa.origem === 'mecanico' && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#FEF3C7', color: '#92400E' }}>MECÂNICO</span>}
            {deDepto && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#FEE2E2', color: '#991B1B', textTransform: 'uppercase' }}>{rotuloSetor(opa.setor!)}</span>}
            {opa.privado && <span title="Só quem abriu, o líder, o indicado e o admin veem" style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#F3F4F6', color: '#374151' }}>PRIVADO</span>}
            {opa.publico && opa.publico !== 'todos' && SELO_PUBLICO[opa.publico] && (
              <span title={PUBLICOS.find((p) => p.v === opa.publico)?.dica} style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: SELO_PUBLICO[opa.publico].bg, color: SELO_PUBLICO[opa.publico].cor }}>
                SÓ {SELO_PUBLICO[opa.publico].txt}
              </span>
            )}
            {opa.vinculo_tipo === 'veiculo' && opa.vinculo_ref && (
              <span title="Vinculado a um veículo da frota — vira pendência no carro" style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#DBEAFE', color: '#1E40AF', ...meta }}>
                <Car size={11} /> {opa.vinculo_ref}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: 'var(--portal-text-muted)', flexWrap: 'wrap', marginTop: 3 }}>
            {opa.local && <span title="Território" style={{ ...meta, color: 'var(--portal-text-secondary)', fontWeight: 600 }}><MapPin size={11} /> {textoTerritorio(opa, locais)}</span>}
            {isAdmin && opa.criado_por_nome && <span style={meta}><User size={11} /> {opa.criado_por_nome}</span>}
            <span style={meta}><Clock size={11} /> {fmtData(opa.created_at)}</span>
            {opa.anexos.length > 0 && <span style={meta}><Paperclip size={11} /> {opa.anexos.length}</span>}
            <span style={meta}><Eye size={11} /> {opa.views.length}</span>
            {opa.responsavel && <span style={{ ...meta, color: VERMELHO, fontWeight: 600 }}><User size={11} /> {opa.responsavel}</span>}
            {resolvido && opa.resolvido_por_nome && (
              <span style={{ ...meta, color: '#059669', fontWeight: 600 }}>
                <CheckCircle2 size={11} /> {opa.resolvido_por_nome}{opa.resolvido_por_tipo === 'tecnico' ? ' (técnico)' : ''}
              </span>
            )}
          </div>
        </div>
        {aberto ? <ChevronUp size={18} color="#999" /> : <ChevronDown size={18} color="#999" />}
      </button>

      {aberto && (
        <div style={{ padding: isMobile ? '0 12px 14px' : '0 16px 16px', borderTop: '1px solid var(--portal-border)' }}>
          {opa.descricao && <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.65, color: 'var(--portal-text-secondary)', whiteSpace: 'pre-wrap' }}>{opa.descricao}</p>}

          {fotosProblema.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isMobile ? 90 : 110}px, 1fr))`, gap: 8, marginTop: 12 }}>
              {fotosProblema.map((a) => {
                const video = a.tipo?.startsWith('video')
                return (
                  <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--portal-border)', position: 'relative', background: '#000' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {video ? <video src={a.url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={a.url} alt={a.nome_arquivo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    <span style={{ position: 'absolute', top: 5, right: 5, background: 'rgba(0,0,0,0.6)', borderRadius: 5, padding: 3, display: 'flex' }}>
                      {video ? <Film size={12} color="#fff" /> : <ImageIcon size={12} color="#fff" />}
                    </span>
                  </a>
                )
              })}
            </div>
          )}

          {deDepto && <OpaDoLider key={`${opa.id}-${opa.status}`} opaId={opa.id} usuarioId={usuarioId} isAdmin={isAdmin} onMudou={onMudou} />}

          {/* Responsável + solução (criador ou admin) — só nos Opas antigos, sem departamento */}
          {deDepto ? null : editando ? (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'var(--portal-bg-secondary)' }}>
              {erroEdicao && <div role="alert" style={{ padding: 8, borderRadius: 8, background: '#FEF2F2', color: '#991B1B', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>{erroEdicao}</div>}
              <label style={rotulo}>Para quem?</label>
              <div style={{ marginBottom: 10 }}><SeletorPublico valor={pub} onMudar={setPub} /></div>
              <CampoTerritorio local={loc} tecnico={tec} obrigatorio={!!opa.local} onLocal={(l, t) => { setLoc(l); setTec(t) }} />
              <label style={rotulo}>Responsável</label>
              <input list={`usuarios-${opa.id}`} value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Quem vai resolver?" style={{ ...inp, marginBottom: 10 }} />
              <datalist id={`usuarios-${opa.id}`}>{usuarios.map((u) => <option key={u} value={u} />)}</datalist>
              <label style={rotulo}>Solução</label>
              <textarea value={sol} onChange={(e) => setSol(e.target.value)} rows={3} placeholder="Descreva a solução…" style={{ ...inp, resize: 'vertical', lineHeight: 1.6 }} />
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="button" disabled={salvando} onClick={salvarEdicao} style={{ ...btnSec, background: VERMELHO, color: '#fff', border: 'none', opacity: salvando ? 0.6 : 1 }}>
                  <Check size={14} /> {salvando ? 'Salvando…' : 'Salvar'}
                </button>
                <button type="button" onClick={() => setEditando(false)} style={btnSec}>Cancelar</button>
              </div>
            </div>
          ) : (opa.responsavel || opa.solucao) ? (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'var(--portal-bg-secondary)', fontSize: 14, color: 'var(--portal-text)' }}>
              {opa.responsavel && <div style={{ marginBottom: opa.solucao ? 8 : 0 }}><b>Responsável:</b> {opa.responsavel}</div>}
              {opa.solucao && <div style={{ whiteSpace: 'pre-wrap', color: 'var(--portal-text-secondary)' }}><b style={{ color: '#059669' }}>Solução:</b> {opa.solucao}</div>}
            </div>
          ) : null}

          {opa.views.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', marginTop: 12, fontSize: 12, color: 'var(--portal-text-muted)' }}>
              <Eye size={12} /> Viram:
              {opa.views.map((v) => (
                <span key={v.nome + v.quando} style={{ fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: 'var(--portal-bg-secondary)', color: 'var(--portal-text-secondary)' }}>
                  {v.nome.split(' ').slice(0, 2).join(' ')}
                </span>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--portal-border)' }}>
            {!resolvido && !deDepto && (
              <button type="button" disabled={resolvendo} onClick={resolver} style={{ ...btnSec, background: '#10B981', color: '#fff', border: 'none', fontWeight: 700, opacity: resolvendo ? 0.6 : 1 }}>
                <Check size={15} /> {resolvendo ? 'Resolvendo…' : 'Marcar como resolvido'}
              </button>
            )}
            {resolvido && !deDepto && opa.resolvido_at && <span style={{ fontSize: 12, color: '#059669', fontWeight: 600, ...meta }}><CheckCircle2 size={14} /> Resolvido em {fmtData(opa.resolvido_at)}</span>}
            {podeEditar && !editando && (
              <button type="button" onClick={abrirEdicao} style={btnSec}><User size={14} /> Editar (para quem, responsável, solução)</button>
            )}
            {isAdmin && (
              <button type="button" onClick={excluir} style={{ ...btnSec, marginLeft: 'auto', color: VERMELHO, borderColor: '#FECACA' }}><Trash2 size={13} /> Excluir</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Novo Opa ────────────────────────────────────────────────────────

function NovoOpa({ usuarioId, usuarioNome, onFechar, onCriado }: {
  usuarioId: string
  usuarioNome: string
  onFechar: () => void
  onCriado: (id: string, titulo: string) => void
}) {
  const { isMobile, inp, rotulo } = useEstilos()
  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [arquivos, setArquivos] = useState<File[]>([])
  const [setor, setSetor] = useState('')
  const [oQueFazer, setOQueFazer] = useState('')
  const [lideres, setLideres] = useState<Record<string, string[]>>({})
  const [local, setLocal] = useState('')
  const [localTecnico, setLocalTecnico] = useState('')
  const [vincTipo, setVincTipo] = useState<'' | 'veiculo'>('')
  const [placa, setPlaca] = useState('')
  const [veiculos, setVeiculos] = useState<Veiculo[]>([])
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const arqRef = useRef<HTMLInputElement>(null)

  // líder de cada departamento (o mesmo dos Avisos, vindo do Organograma)
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch('/api/avisos/gestores', { headers: await authHeaders() })
        const j = await r.json()
        const mapa: Record<string, string[]> = {}
        for (const g of (j?.gestores || []) as { setor: string; nomes: string[] }[]) mapa[g.setor] = g.nomes
        setLideres(mapa)
      } catch { /* sem rede: a lista aparece sem o nome do líder */ }
    })()
  }, [])

  useEffect(() => {
    if (vincTipo !== 'veiculo' || veiculos.length > 0) return
    supabase.from('frota_veiculos').select('placa, modelo, ativo, tipo_registro').order('placa').then(({ data }) => {
      const lista = (data || []) as { placa: string | null; modelo: string | null; ativo: boolean | null; tipo_registro: string | null }[]
      setVeiculos(lista.filter((v) => v.placa && v.tipo_registro === 'veiculo' && v.ativo !== false)
        .map((v) => ({ placa: String(v.placa).toUpperCase(), modelo: v.modelo })))
    })
  }, [vincTipo, veiculos.length])

  const publicar = async () => {
    const t = titulo.trim()
    if (!t) return
    if (!setor) { setErro('Escolha o departamento.'); return }
    if (!local) { setErro('Escolha onde está o problema (território).'); return }
    setEnviando(true)
    setErro(null)
    const comVinculo = vincTipo === 'veiculo' && !!placa
    const registro: Record<string, unknown> = {
      titulo: t, descricao: descricao.trim() || null, criado_por: usuarioId, criado_por_nome: usuarioNome, origem: 'portal',
      // vai para o líder do departamento como tarefa; ninguém mais vê (sql/opa-lider-tarefa.sql)
      setor, o_que_fazer: oQueFazer.trim() || null, privado: true,
      ...(local ? { local } : {}),
      ...(local && localTecnico ? { local_tecnico: localTecnico } : {}),
      ...(comVinculo ? { vinculo_tipo: 'veiculo', vinculo_ref: placa } : {}),
    }
    let { data: opa, error } = await supabase.from('portal_opas').insert(registro).select().single()
    // sem sql/opa-local-tecnico: cria com o local, só sem o técnico do box
    if (error && faltaLocalTecnico(error.message)) {
      delete registro.local_tecnico
      ;({ data: opa, error } = await supabase.from('portal_opas').insert(registro).select().single())
    }
    // banco sem sql/opa-lider-tarefa.sql: NÃO cria (sairia público, para todo mundo)
    if (error && /setor|privado|o_que_fazer/i.test(error.message || '')) {
      setErro('O banco ainda não tem o Opa por departamento (sql/opa-lider-tarefa.sql). Peça para aplicar a migração.')
      setEnviando(false)
      return
    }
    if (error && faltaColunaLocalDep(error.message)) {
      setErro(MSG_FALTA_LOCAL_DEP)
      setEnviando(false)
      return
    }
    // banco sem as colunas de vínculo (migração não rodou)? cria sem elas
    if (error && /vinculo/i.test(error.message || '')) {
      delete registro.vinculo_tipo
      delete registro.vinculo_ref
      ;({ data: opa, error } = await supabase.from('portal_opas').insert(registro).select().single())
    }
    if (error || !opa) { setErro('Não foi possível publicar. Confira a conexão e tente de novo.'); setEnviando(false); return }

    for (const file of arquivos) {
      const path = `opas/${opa.id}/${Date.now()}_${file.name}`
      const { error: upErr } = await supabase.storage.from('anexos').upload(path, file)
      if (upErr) continue
      const { data: url } = supabase.storage.from('anexos').getPublicUrl(path)
      await supabase.from('portal_opas_anexos').insert({
        opa_id: opa.id, nome_arquivo: file.name, url: url.publicUrl, tipo: file.type || `application/${file.name.split('.').pop()}`, tamanho: file.size,
      })
    }

    // encaminha ao gestor do departamento do território (Responsável + aviso só para ele);
    // sem departamentos configurados, avisa todos como antes
    await rotearOpa(opa.id, 'novo')
    // vínculo com veículo: a pendência nasce agora (depois dos anexos, para a foto ir junto)
    if (comVinculo && opa.vinculo_tipo === 'veiculo') dispararSyncFrota()

    setEnviando(false)
    onCriado(opa.id, t)
  }

  const liderEscolhido = setor ? (lideres[setor] || [])[0] || null : null
  const falta = !titulo.trim() ? 'Diga o que aconteceu' : !setor ? 'Escolha o departamento' : !local ? 'Diga onde está o problema' : null
  const detalhesPreenchidos = !!descricao.trim() || !!placa

  return (
    <div onClick={onFechar} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: isMobile ? 'stretch' : 'center', justifyContent: 'center', zIndex: 10000 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Novo Opa" style={{ background: 'var(--portal-bg-card)', borderRadius: isMobile ? 0 : 18, width: '100%', maxWidth: isMobile ? '100%' : 560, maxHeight: isMobile ? '100%' : '92vh', display: 'flex', flexDirection: 'column', boxSizing: 'border-box', boxShadow: '0 24px 60px -20px rgba(15,23,42,.5)' }}>
        {/* topo */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: isMobile ? '16px 16px 12px' : '20px 24px 14px', borderBottom: '1px solid var(--portal-border)' }}>
          <span style={{ width: 38, height: 38, borderRadius: 12, background: '#FEF2F2', color: VERMELHO, display: 'grid', placeItems: 'center', flex: 'none' }}><AlertTriangle size={19} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--portal-text)' }}>Novo Opa</div>
            <div style={{ fontSize: 12.5, color: 'var(--portal-text-muted)', marginTop: 2 }}>Vai como tarefa para o líder do setor, que tem 24h para dar andamento.</div>
          </div>
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ width: 34, height: 34, borderRadius: 10, border: 'none', background: 'var(--portal-bg-secondary)', cursor: 'pointer', display: 'grid', placeItems: 'center', color: 'var(--portal-text)', flex: 'none' }}><X size={17} /></button>
        </div>

        {/* perguntas */}
        <div style={{ flex: 1, overflowY: 'auto', padding: isMobile ? 16 : '18px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {erro && <div role="alert" style={{ padding: 10, borderRadius: 10, background: '#FEF2F2', color: '#991B1B', fontSize: 13.5, fontWeight: 600 }}>{erro}</div>}

          <Pergunta n={1} titulo="O que aconteceu?" feito={!!titulo.trim()}>
            <input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Lanterna traseira da Saveiro quebrada" style={{ ...inp, fontSize: isMobile ? 16 : 15, padding: '12px 14px' }} />
            <input ref={arqRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { setArquivos((a) => [...a, ...Array.from(e.target.files || [])]); e.target.value = '' }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {arquivos.map((f, i) => (
                <div key={`${f.name}-${i}`} style={{ width: 72 }}><MiniaturaArquivo arquivo={f} onRemover={() => setArquivos((a) => a.filter((_, j) => j !== i))} /></div>
              ))}
              <button type="button" onClick={() => arqRef.current?.click()} style={{ height: arquivos.length ? 72 : 44, minWidth: arquivos.length ? 72 : 0, padding: '0 14px', borderRadius: 10, border: '1.5px dashed var(--portal-border)', background: 'var(--portal-bg-secondary)', color: 'var(--portal-text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', flexDirection: arquivos.length ? 'column' : 'row' }}>
                <Camera size={17} /> {arquivos.length ? 'Mais' : 'Foto ou vídeo do problema'}
              </button>
            </div>
          </Pergunta>

          <Pergunta n={2} titulo="Para qual departamento?" feito={!!setor}>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3, 1fr)', gap: 8 }}>
              {SETORES.filter((s) => s.key !== 'todos').map((s) => {
                const ativo = setor === s.key
                const lider = (lideres[s.key] || [])[0]
                return (
                  <button key={s.key} type="button" aria-pressed={ativo} onClick={() => setSetor(s.key)} style={{
                    textAlign: 'left', padding: '9px 11px', borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit',
                    border: `1.5px solid ${ativo ? VERMELHO : 'var(--portal-border)'}`, background: ativo ? '#FEF2F2' : 'var(--portal-bg-card)',
                  }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: ativo ? '#991B1B' : 'var(--portal-text)' }}>{s.label}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--portal-text-muted)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {lider ? lider.split(' ').slice(0, 2).join(' ') : 'sem líder'}
                    </div>
                  </button>
                )
              })}
            </div>
            {setor && !liderEscolhido && (
              <p style={{ fontSize: 12, color: '#B45309', margin: '8px 0 0' }}>Esse departamento não tem líder no Organograma: a tarefa vai para o admin distribuir.</p>
            )}
          </Pergunta>

          <Pergunta n={3} titulo="Onde está o problema?" feito={!!local}>
            <CampoTerritorio local={local} tecnico={localTecnico} obrigatorio semTitulo onLocal={(l, t) => { setLocal(l); setLocalTecnico(t) }} />
          </Pergunta>

          <Pergunta n={4} titulo="O que precisa ser feito?" dica="vira o objetivo da tarefa" feito={!!oQueFazer.trim()}>
            <textarea value={oQueFazer} onChange={(e) => setOQueFazer(e.target.value)} rows={2} placeholder="Ex.: Trocar a lanterna antes da próxima viagem" style={{ ...inp, resize: 'vertical', lineHeight: 1.55 }} />
          </Pergunta>

          {/* o que é opcional fica recolhido */}
          <details open={detalhesPreenchidos} style={{ borderTop: '1px solid var(--portal-border)', paddingTop: 12 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 600, color: 'var(--portal-text-secondary)', listStyle: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Plus size={15} /> Mais detalhes <span style={{ fontWeight: 400, color: 'var(--portal-text-muted)' }}>(descrição, veículo da frota)</span>
            </summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              <div>
                <label style={rotulo}>Descrição</label>
                <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} placeholder="Conte mais, se ajudar" style={{ ...inp, resize: 'vertical', lineHeight: 1.55 }} />
              </div>
              <div>
                <label style={rotulo}>É sobre um veículo da frota?</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                  <select value={vincTipo} onChange={(e) => { setVincTipo(e.target.value as '' | 'veiculo'); if (e.target.value !== 'veiculo') setPlaca('') }} style={{ ...inp, flex: vincTipo === 'veiculo' && !isMobile ? '0 0 45%' : 1 }}>
                    <option value="">Não</option>
                    <option value="veiculo">Sim, veículo da frota</option>
                  </select>
                  {vincTipo === 'veiculo' && (
                    <select value={placa} onChange={(e) => setPlaca(e.target.value)} style={{ ...inp, flex: 1 }}>
                      <option value="">{veiculos.length ? 'Escolha o veículo…' : 'Carregando…'}</option>
                      {veiculos.map((v) => <option key={v.placa} value={v.placa}>{v.placa}{v.modelo ? ` — ${v.modelo}` : ''}</option>)}
                    </select>
                  )}
                </div>
                {vincTipo === 'veiculo' && placa && (
                  <p style={{ fontSize: 12, color: '#1E40AF', margin: '6px 0 0', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Car size={13} /> Abre uma pendência no {placa} (Frota → Pendências) até este Opa ser resolvido.
                  </p>
                )}
              </div>
            </div>
          </details>
        </div>

        {/* rodapé fixo: para quem vai + publicar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: isMobile ? 'wrap' : 'nowrap', padding: isMobile ? '12px 16px' : '14px 24px', borderTop: '1px solid var(--portal-border)', background: 'var(--portal-bg-secondary)', borderRadius: isMobile ? 0 : '0 0 18px 18px' }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: 'var(--portal-text-muted)', lineHeight: 1.4 }}>
            {falta
              ? <>Falta: <b style={{ color: 'var(--portal-text-secondary)', fontWeight: 600 }}>{falta.toLowerCase()}</b></>
              : <>Vai para <b style={{ color: 'var(--portal-text)', fontWeight: 600 }}>{liderEscolhido || 'o admin'}</b> · {rotuloSetor(setor)}<br />Só você, o líder e o admin veem.</>}
          </div>
          <button type="button" onClick={publicar} disabled={enviando || !!falta} style={{
            height: 44, padding: '0 22px', borderRadius: 12, fontSize: 14.5, fontWeight: 700, background: VERMELHO, color: '#fff', border: 'none', fontFamily: 'inherit',
            cursor: enviando || falta ? 'default' : 'pointer', opacity: enviando || falta ? 0.45 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            width: isMobile ? '100%' : 'auto',
          }}>
            <Send size={16} /> {enviando ? 'Publicando…' : 'Publicar Opa'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Uma pergunta do Novo Opa: número (vira ✓ quando respondida) + título + o campo. */
function Pergunta({ n, titulo, dica, feito, children }: { n: number; titulo: string; dica?: string; feito: boolean; children: React.ReactNode }) {
  return (
    <section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
        <span style={{ width: 22, height: 22, borderRadius: 11, display: 'grid', placeItems: 'center', fontSize: 11.5, fontWeight: 700, flex: 'none',
          background: feito ? '#10B981' : 'var(--portal-bg-secondary)', color: feito ? '#fff' : 'var(--portal-text-secondary)' }}>
          {feito ? <Check size={13} strokeWidth={3} /> : n}
        </span>
        <span style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--portal-text)' }}>{titulo}</span>
        {dica && <span style={{ fontSize: 12, color: 'var(--portal-text-muted)' }}>· {dica}</span>}
      </div>
      {children}
    </section>
  )
}

/** Território = os locais do Opa (pni_locais, com "+ Criar local novo" e técnico do Box Técnico).
 *  Obrigatório no Opa novo: é por ele que o Opa chega ao gestor do departamento (que fica oculto). */
function CampoTerritorio({ local, tecnico, obrigatorio, semTitulo, onLocal }: {
  local: string; tecnico: string; obrigatorio?: boolean
  /** no Novo Opa o título vem da pergunta numerada */
  semTitulo?: boolean
  onLocal: (local: string, tecnico: string) => void
}) {
  const { rotulo } = useEstilos()
  const [locais, recarregarLocais] = useLocais()
  const [noMapa, setNoMapa] = useState(false)
  const botaoMapa = (
    <button type="button" onClick={() => setNoMapa(true)} style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 10px', borderRadius: 8, fontFamily: 'inherit',
      fontSize: 12.5, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--portal-border)', background: 'var(--portal-bg-card)', color: 'var(--portal-text-secondary)',
    }}><MapPin size={13} color={VERMELHO} /> Escolher no mapa</button>
  )
  return (
    <div style={{ marginBottom: semTitulo ? 0 : 10 }}>
      {!semTitulo && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <label style={{ ...rotulo, marginBottom: 0, flex: 1 }}>
            Onde está o problema? {obrigatorio && !local && <span style={{ color: VERMELHO, fontWeight: 800 }}>*</span>}
          </label>
          {botaoMapa}
        </div>
      )}
      <SeletorLocal locais={locais} local={local} tecnico={tecnico} onChange={onLocal} onLocalCriado={recarregarLocais} />
      {semTitulo && <div style={{ marginTop: 8 }}>{botaoMapa}</div>}
      {noMapa && (
        <EscolherNoMapa atual={local} onFechar={() => setNoMapa(false)}
          onEscolher={(id) => { onLocal(id, id === local ? tecnico : ''); setNoMapa(false) }} />
      )}
    </div>
  )
}

/** Filtro compacto da faixa das abas: Todos · Não informado · cada opção. */
function FiltroSelect({ rotulo, valor, onMudar, opcoes }: { rotulo: string; valor: string; onMudar: (v: string) => void; opcoes: { v: string; r: string }[] }) {
  const ativo = !!valor
  return (
    <select aria-label={rotulo} value={valor} onChange={(e) => onMudar(e.target.value)} title={rotulo} style={{
      height: 32, padding: '0 8px', borderRadius: 8, fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', maxWidth: 190,
      border: `1.5px solid ${ativo ? VERMELHO : 'var(--portal-border)'}`,
      background: ativo ? '#FEF2F2' : 'var(--portal-bg-card)', color: ativo ? '#991B1B' : 'var(--portal-text-secondary)',
    }}>
      <option value="">{rotulo}: todos</option>
      <option value={SEM_INFO}>{rotulo}: não informado</option>
      {opcoes.map((o) => <option key={o.v} value={o.v}>{o.r}</option>)}
    </select>
  )
}

function SeletorPublico({ valor, onMudar, desabilitado }: { valor: Publico; onMudar: (p: Publico) => void; desabilitado?: boolean }) {
  const dica = PUBLICOS.find((p) => p.v === valor)?.dica
  return (
    <div>
      <div role="radiogroup" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {PUBLICOS.map((p) => {
          const ativo = valor === p.v
          return (
            <button key={p.v} type="button" role="radio" aria-checked={ativo} disabled={desabilitado} onClick={() => onMudar(p.v)} title={p.dica} style={{
              display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 14px', borderRadius: 8, fontSize: 13.5, fontWeight: 700,
              fontFamily: 'inherit', cursor: desabilitado ? 'default' : 'pointer', opacity: desabilitado ? 0.6 : 1,
              border: `1.5px solid ${ativo ? VERMELHO : 'var(--portal-border)'}`,
              background: ativo ? '#FEF2F2' : 'var(--portal-bg-card)', color: ativo ? '#991B1B' : 'var(--portal-text-secondary)',
            }}>{ativo && <Check size={13} />} {p.rotulo}</button>
          )
        })}
      </div>
      {dica && <p style={{ fontSize: 12, color: 'var(--portal-text-muted)', margin: '6px 0 0' }}>{dica}</p>}
    </div>
  )
}

function MiniaturaArquivo({ arquivo, onRemover }: { arquivo: File; onRemover: () => void }) {
  const [url] = useState(() => URL.createObjectURL(arquivo))
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  const video = arquivo.type.startsWith('video')
  return (
    <div style={{ position: 'relative', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--portal-border)', background: '#000' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {video ? <video src={url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={url} alt={arquivo.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      <button type="button" aria-label="Remover" onClick={onRemover} style={{ position: 'absolute', top: 3, right: 3, background: 'rgba(0,0,0,0.6)', border: 'none', cursor: 'pointer', width: 22, height: 22, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <X size={12} color="#fff" />
      </button>
      <span style={{ position: 'absolute', bottom: 0, left: 0, right: 0, fontSize: 9, color: '#fff', background: 'rgba(0,0,0,0.5)', padding: '1px 4px' }}>{fmtBytes(arquivo.size)}</span>
    </div>
  )
}

