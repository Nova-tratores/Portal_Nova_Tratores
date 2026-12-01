'use client'
import { useState, useCallback, useRef, useEffect, Suspense } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import SemPermissao from '@/components/SemPermissao'
import { useAuditLog } from '@/hooks/useAuditLog'
import { supabase } from '@/lib/supabase'
import { fetchAuth } from '@/lib/auth/client'
import { Plus, Trash2, RefreshCw, Factory, Users, FileDown, Menu, ChevronDown, List, LayoutGrid, Check, BarChart3, Tag, Tractor, ShoppingCart, Truck, Send, Inbox } from 'lucide-react'
import { MSG_SEM_PERMISSAO } from '@/lib/permissoes/ui'
import dynamic from 'next/dynamic'

const Kanban = dynamic(() => import('@/components/propostas/Kanban'), { ssr: false })
const PipelineCompras = dynamic(() => import('@/components/tickets/compras/PipelineCompras'), { ssr: false })
const TelaPedidosMaquinas = dynamic(() => import('@/components/pedidos-maquinas/TelaPedidosMaquinas'), { ssr: false })
const FactoryKanban = dynamic(() => import('@/components/propostas/FactoryKanban'), { ssr: false })
const FormModal = dynamic(() => import('@/components/propostas/FormModal'), { ssr: false })
const EditModal = dynamic(() => import('@/components/propostas/EditModal'), { ssr: false })
const FactoryFormModal = dynamic(() => import('@/components/propostas/FactoryFormModal'), { ssr: false })
const FactoryEditModal = dynamic(() => import('@/components/propostas/FactoryEditModal'), { ssr: false })
const ClientModal = dynamic(() => import('@/components/propostas/ClientModal'), { ssr: false })
const ClientEditModal = dynamic(() => import('@/components/propostas/ClientEditModal'), { ssr: false })
const EquipamentoModal = dynamic(() => import('@/components/propostas/EquipamentoModal'), { ssr: false })
const EquipamentoEditModal = dynamic(() => import('@/components/propostas/EquipamentoEditModal'), { ssr: false })
const TratorModal = dynamic(() => import('@/components/propostas/TratorModal'), { ssr: false })
const TratorEditModal = dynamic(() => import('@/components/propostas/TratorEditModal'), { ssr: false })
const AutopropelidoModal = dynamic(() => import('@/components/propostas/AutopropelidoModal'), { ssr: false })
const AutopropelidoEditModal = dynamic(() => import('@/components/propostas/AutopropelidoEditModal'), { ssr: false })
const Lixeira = dynamic(() => import('@/components/propostas/Lixeira'), { ssr: false })
const ResumoPropostas = dynamic(() => import('@/components/propostas/ResumoPropostas'), { ssr: false })
const ModalTags = dynamic(() => import('@/components/propostas/ModalTags'), { ssr: false })
const PedidosVendedores = dynamic(() => import('@/components/propostas/PedidosVendedores'), { ssr: false })

// Parse seguro de valor monetário
function parseValor(val) {
  if (val == null || val === '') return 0
  if (typeof val === 'number') return val
  let str = String(val).replace(/[R$\s]/g, '').trim()
  if (str.includes(',') && str.includes('.')) str = str.replace(/\./g, '').replace(',', '.')
  else if (str.includes(',')) str = str.replace(',', '.')
  const n = parseFloat(str)
  return isNaN(n) ? 0 : n
}

function formatBRL(val) {
  return parseValor(val).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Abas que vão no ?aba= da URL (a de propostas cliente é a padrão, sem parâmetro).
const ABAS_NA_URL = ['pedidos', 'compras', 'demos', 'remessas', 'pedidos-vendedores']
const TelaRemessas = dynamic(() => import('@/components/propostas/remessas/TelaRemessas'), { ssr: false })

const STATUS_ABERTO_CLI =['Enviar Proposta', 'AGUARDANDO RESPOSTA CLIENTE', 'AGUARDANDO RESPOSTA BANCO']
const STATUS_ABERTO_FAB = ['Proposta solicitada', 'Proposta Recebida', 'Pedido Feito / Aguardando Maq']

function PropostaComercialPageInner() {
  const { userProfile } = useAuth()
  const { pode, temAcesso } = usePermissoes(userProfile?.id)
  // Pedidos de Máquinas é uma aba daqui (13/11/2026); quem só tem esse módulo vê só ela.
  const vePropostas = temAcesso('propostas')
  const vePedidos = temAcesso('pedidos-maquinas')
  // Solicitação de Compras virou aba daqui (30/11/2026); a permissão continua a da Central (tickets).
  const veCompras = temAcesso('tickets')
  // Remessas (com as Demonstrações) mora aqui desde 01/12/2026; a permissão continua a do módulo Remessas.
  const veRemessas = temAcesso('remessas') || pode('consulta-estoque', 'remessas') || pode('ajustes', 'remessas')
  const podeCriar = pode('propostas', 'criar')
  const podeEditar = pode('propostas', 'editar')
  const podeExcluir = pode('propostas', 'excluir')
  const podeSincronizar = pode('propostas', 'sincronizar')
  const { log } = useAuditLog()
  const [view, setViewEstado] = useState(() => {
    if (typeof window === 'undefined') return 'clientes'
    const aba = new URLSearchParams(window.location.search).get('aba')
    return ABAS_NA_URL.includes(aba) ? aba : 'clientes'
  })
  // a aba vai na URL (?aba=pedidos | compras | demos | remessas) para os links abrirem direto nela
  const setView = (v) => {
    setViewEstado(v)
    const u = new URLSearchParams(window.location.search)
    for (const k of ['pvm', 'vista', 'proposta', 'fab', 'rm', 'ficha']) u.delete(k)
    if (ABAS_NA_URL.includes(v)) u.set('aba', v)
    else u.delete('aba')
    window.history.replaceState(null, '', `${window.location.pathname}${u.toString() ? `?${u}` : ''}`)
  }
  // quem não vê as propostas cai na primeira aba que pode ver
  useEffect(() => {
    if (vePropostas) return
    if (view === 'pedidos' && vePedidos) return
    if (view === 'compras' && veCompras) return
    if ((view === 'demos' || view === 'remessas') && veRemessas) return
    if (vePedidos) setViewEstado('pedidos')
    else if (veCompras) setViewEstado('compras')
    else if (veRemessas) setViewEstado('remessas')
  }, [vePropostas, vePedidos, veCompras, veRemessas, view])
  const [modals, setModals] = useState({
    newFab: false, editFab: false, newCli: false, editCli: false,
    client: false, equip: false, trator: false, autopropelido: false,
    searchEditClient: false, searchEditEquip: false, searchEditTrator: false, searchEditAuto: false,
    trash: false
  })
  const [selected, setSelected] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [gerando, setGerando] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuEnt, setMenuEnt] = useState(null) // entidade expandida no menu (cliente/trator/implemento)
  const [modoVisao, setModoVisao] = useState('tabela') // 'tabela' | 'kanban' (só na aba de propostas cliente)
  const [showTags, setShowTags] = useState(false)
  const [versao, setVersao] = useState(0) // muda -> a lista recarrega (sem recarregar a página)
  const recarregarLista = () => setVersao(v => v + 1)
  const [pedidoMontar, setPedidoMontar] = useState(null) // pedido do vendedor virando proposta
  const menuRef = useRef(null)
  const fecharMenu = () => { setMenuOpen(false); setMenuEnt(null) }
  useEffect(() => {
    if (!menuOpen) return
    const onDoc = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) fecharMenu() }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [menuOpen])

  const convertToCli = (data) => {
    if (!podeEditar) return
    setSelected(data)
    setModals({ ...modals, editFab: false, newCli: true })
    log({ sistema: 'Proposta Comercial', acao: 'converter', entidade: 'proposta_fabrica', entidade_id: String(data.id), entidade_label: data.cliente, detalhes: { acao: 'converter_para_cliente' } })
  }

  const handleCardClick = (p, type) => {
    setSelected(p)
    if (type === 'fab') setModals({ ...modals, editFab: true })
    else setModals({ ...modals, editCli: true })
    log({ sistema: 'Proposta Comercial', acao: 'visualizar', entidade: type === 'fab' ? 'proposta_fabrica' : 'proposta', entidade_id: String(p.id), entidade_label: p.Cliente || p.cliente })
  }

  // Abre outra proposta (ex.: "outras propostas deste cliente" dentro da edição).
  const abrirProposta = async (id) => {
    const { data } = await supabase.from('v_formulario').select('*').eq('id', id).maybeSingle()
    if (data) { setSelected(data); setModals(m => ({ ...m, editCli: true })) }
  }

  // Deep-link /propostas?id=<id> (ex.: "Abrir" no Pedido de Máquinas) abre a proposta do cliente.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('id'))
    if (!id) return
    supabase.from('v_formulario').select('*').eq('id', id).is('deleted_at', null).maybeSingle()
      .then(({ data }) => {
        if (!data) return
        setView('clientes')
        setSelected(data)
        setModals(m => ({ ...m, editCli: true }))
      })
  }, [])

  // Deep-link /propostas?fab=<id> (ex.: link do pedido fábrica na Solicitação de Compras).
  useEffect(() => {
    const fab = Number(new URLSearchParams(window.location.search).get('fab'))
    if (!fab) return
    supabase.from('Proposta_Fabrica').select('*').eq('id', fab).is('deleted_at', null).maybeSingle()
      .then(({ data }) => {
        if (!data) return
        setView('fabrica')
        setSelected(data)
        setModals(m => ({ ...m, editFab: true }))
      })
  }, [])

  const handleSyncOmie = async () => {
    if (!podeSincronizar) return
    setSyncing(true)
    try {
      const res = await fetchAuth('/api/omie/sync', { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        alert(`Sincronizacao concluida! ${data.count} clientes atualizados.`)
        log({ sistema: 'Proposta Comercial', acao: 'sincronizar', entidade: 'clientes_omie', detalhes: { count: data.count } })
      } else { alert("Erro: " + data.error) }
    } catch (err) { alert("Erro na sincronizacao: " + err.message) }
    finally { setSyncing(false) }
  }

  // ====== RELATÓRIO PDF - PEDIDOS EM ABERTO ======
  const handleRelatorio = useCallback(async () => {
    setGerando(true)
    try {
      const jsPDF = (await import('jspdf')).default
      const { applyPlugin } = await import('jspdf-autotable')
      applyPlugin(jsPDF)

      let dados = []
      let titulo = ''

      if (view === 'clientes') {
        // v_formulario traz vendedor_nome e dias_na_fase; ordena pelo mais parado.
        const { data } = await supabase.from('v_formulario').select('*').is('deleted_at', null).in('status', STATUS_ABERTO_CLI).order('dias_na_fase', { ascending: false })
        dados = (data || []).map(d => [
          `#${d.id}`,
          d.Cliente || '---',
          d.vendedor_nome || '---',
          `${d.Marca || ''} ${d.Modelo || ''}`.trim() || '---',
          d.Cidade || '---',
          `R$ ${formatBRL(d.Valor_Total)}`,
          d.status || '---'
        ])
        titulo = 'PROPOSTAS COMERCIAIS EM ABERTO'
      } else {
        const { data } = await supabase.from('Proposta_Fabrica').select('*').is('deleted_at', null).in('status', STATUS_ABERTO_FAB).order('id', { ascending: false })
        dados = (data || []).map(d => [
          `#${d.id}`,
          d.cliente || '---',
          d.vendedor_fab || '---',
          `${d.marca || ''} ${d.modelo || ''}`.trim() || '---',
          d.status || '---'
        ])
        titulo = 'PEDIDOS FABRICA EM ABERTO'
      }

      if (dados.length === 0) {
        alert('Nenhum pedido em aberto encontrado.')
        setGerando(false)
        return
      }

      const doc = new jsPDF({ orientation: 'landscape' })
      const pageWidth = doc.internal.pageSize.getWidth()

      // Cabeçalho
      doc.setFillColor(220, 38, 38)
      doc.rect(0, 0, pageWidth, 18, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text('NOVA TRATORES MAQUINAS AGRICOLAS LTDA.', 14, 12)
      doc.setFontSize(8)
      doc.text(titulo, pageWidth - 14, 12, { align: 'right' })

      // Sub-header
      doc.setTextColor(100, 100, 100)
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} as ${new Date().toLocaleTimeString('pt-BR')}`, 14, 26)
      doc.text(`Total: ${dados.length} registro${dados.length !== 1 ? 's' : ''}`, pageWidth - 14, 26, { align: 'right' })

      // Tabela
      const columns = view === 'clientes'
        ? ['ID', 'Cliente', 'Vendedor', 'Marca / Modelo', 'Cidade', 'Valor', 'Status']
        : ['ID', 'Cliente', 'Vendedor', 'Marca / Modelo', 'Status']

      doc.autoTable({
        startY: 32,
        head: [columns],
        body: dados,
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 4, font: 'helvetica' },
        headStyles: { fillColor: [39, 39, 42], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        alternateRowStyles: { fillColor: [250, 250, 250] },
        columnStyles: view === 'clientes' ? {
          0: { cellWidth: 20 },
          5: { halign: 'right', fontStyle: 'bold', textColor: [220, 38, 38] },
          6: { cellWidth: 48 }
        } : {
          0: { cellWidth: 22 },
          4: { cellWidth: 60 }
        }
      })

      // Se for propostas cliente, adiciona totalização (bruto + previsão ponderada)
      if (view === 'clientes') {
        const { data: raw } = await supabase.from('Formulario').select('Valor_Total').is('deleted_at', null).in('status', STATUS_ABERTO_CLI)
        const somaTotal = (raw || []).reduce((acc, r) => acc + parseValor(r.Valor_Total), 0)
        // v_forecast já pondera por probabilidade da fase (banco 60%, cliente 30%, enviar 10%).
        const { data: fc } = await supabase.from('v_forecast').select('valor_ponderado')
        const somaPond = (fc || []).reduce((acc, r) => acc + (Number(r.valor_ponderado) || 0), 0)
        const finalY = doc.lastAutoTable.finalY + 8
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(220, 38, 38)
        doc.text(`VALOR TOTAL EM ABERTO: R$ ${formatBRL(somaTotal)}`, pageWidth - 14, finalY, { align: 'right' })
        doc.setFontSize(9)
        doc.setTextColor(100, 100, 100)
        doc.text(`Previsão ponderada (por probabilidade da fase): R$ ${formatBRL(somaPond)}`, pageWidth - 14, finalY + 6, { align: 'right' })
      }

      doc.save(`${titulo.replace(/ /g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`)

      log({ sistema: 'Proposta Comercial', acao: 'relatorio', entidade: view === 'clientes' ? 'propostas_abertas' : 'pedidos_fabrica_abertos', detalhes: { total: dados.length } })
    } catch (err) {
      console.error(err)
      alert('Erro ao gerar relatorio: ' + err.message)
    } finally { setGerando(false) }
  }, [view, log])

  const tabs = [
    ...(vePropostas ? [
      { id: 'clientes', label: 'Propostas Cliente', icon: <Users size={14} /> },
      { id: 'fabrica', label: 'Pedidos Fabrica', icon: <Factory size={14} /> },
      { id: 'pedidos-vendedores', label: 'Pedidos dos vendedores', icon: <Inbox size={14} /> },
    ] : []),
    ...(veCompras ? [{ id: 'compras', label: 'Solicitação de Compras', icon: <ShoppingCart size={14} /> }] : []),
    ...(vePedidos ? [{ id: 'pedidos', label: 'Pedidos de Máquinas', icon: <Tractor size={10} /> }] : []),
    ...(veRemessas ? [
      { id: 'demos', label: 'Demonstrações', icon: <Truck size={14} /> },
      { id: 'remessas', label: 'Remessas', icon: <Send size={14} /> },
    ] : []),
    ...(vePropostas ? [{ id: 'resumo', label: 'Resumo', icon: <BarChart3 size={10} /> }] : []),
    ...(vePropostas && podeExcluir ? [{ id: 'lixeira', label: 'Lixeira', icon: <Trash2 size={14} /> }] : []),
  ]

  return (
    <div className="prop-pagina w-full bg-zinc-50 min-h-screen pb-20">
      {/* celular: nas janelas (proposta, trator, implemento…) os campos ficam lado a lado
          com flex-1 e cortavam nome, CPF/CNPJ e I.E. — a linha quebra e cada campo tem largura mínima */}
      <style>{`
        @media (max-width: 640px) {
          .prop-pagina .flex:has(> .flex-1.p-3) { flex-wrap: wrap; }
          .prop-pagina .flex:has(> .flex-1.p-3) > .p-3 { min-width: 140px; }
        }
      `}</style>
      <style jsx>{`
        .chrome-tabs { display: flex; align-items: flex-end; gap: 4px; padding: 0 10px; }
        .chrome-tab {
          position: relative; padding: 11px 24px 12px; border: none; cursor: pointer;
          background: #e9ecef; color: #5f6368; font-family: inherit; font-size: 14.5px; font-weight: 600;
          border-radius: 12px 12px 0 0; display: flex; align-items: center; gap: 8px; line-height: 1;
          transition: background .15s, color .15s;
        }
        .chrome-tab:hover:not(.chrome-tab-active) { background: #dfe3e8; color: #202124; }
        .chrome-tab-active { background: #ffffff; color: #dc2626; z-index: 3; }
        .chrome-tab-active::before, .chrome-tab-active::after {
          content: ""; position: absolute; bottom: 0; width: 12px; height: 12px; background: transparent; pointer-events: none;
        }
        .chrome-tab-active::before { left: -12px; border-bottom-right-radius: 12px; box-shadow: 6px 6px 0 6px #ffffff; }
        .chrome-tab-active::after  { right: -12px; border-bottom-left-radius: 12px; box-shadow: -6px 6px 0 6px #ffffff; }
        .chrome-tabs-base { height: 10px; background: #ffffff; border-radius: 10px 10px 0 0; position: relative; z-index: 2; }
        /* modo escuro: a faixa e a aba ativa viram cinza-escuro, as outras abas um tom abaixo */
        :global([data-theme="dark"]) .chrome-tab { background: var(--portal-bg-card, #1a1a1a); color: var(--portal-text-secondary, #a3a3a3); }
        :global([data-theme="dark"]) .chrome-tab:hover:not(.chrome-tab-active) { background: #202020; color: var(--portal-text, #f5f5f5); }
        :global([data-theme="dark"]) .chrome-tab-active { background: var(--portal-bg-secondary, #262626); color: var(--portal-red-fg, #f87171); }
        :global([data-theme="dark"]) .chrome-tab-active::before { box-shadow: 6px 6px 0 6px var(--portal-bg-secondary, #262626); }
        :global([data-theme="dark"]) .chrome-tab-active::after { box-shadow: -6px 6px 0 6px var(--portal-bg-secondary, #262626); }
        :global([data-theme="dark"]) .chrome-tabs-base { background: var(--portal-bg-secondary, #262626); }
        /* Responsivo: abaixo de 900px as guias rolam na horizontal dentro da faixa */
        @media (max-width: 900px) {
          .chrome-tabs { overflow-x: auto; overflow-y: hidden; flex-shrink: 0; padding: 0 12px; scrollbar-width: none; }
          .chrome-tabs::-webkit-scrollbar { display: none; }
          .chrome-tab { flex-shrink: 0; padding: 10px 14px 11px; font-size: 13.5px; white-space: nowrap; }
        }
      `}</style>
      {/* HEADER */}
      <div className="w-full px-3 pt-3 pb-2 md:px-6 md:pt-6">
        <div className="w-full">
          {/* TABS — estilo Chrome (folder tabs) */}
          <div className="mb-4">
            <div className="chrome-tabs">
              {tabs.map(tab => (
                <button key={tab.id} onClick={() => setView(tab.id)}
                  className={`chrome-tab ${view === tab.id ? 'chrome-tab-active' : ''}`}>
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>
            <div className="chrome-tabs-base" />
          </div>

          {/* BARRA DE ACOES */}
          {(view === 'clientes' || view === 'fabrica') && (
          <div className="bg-white border border-zinc-200 p-3 rounded-xl">
            <div className="flex items-center gap-2 flex-wrap">
              {/* MENU (Cadastrar/Editar + utilitários) */}
              <div className="relative" ref={menuRef}>
                <button onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-50 text-zinc-700 text-sm font-semibold border border-zinc-200 hover:bg-zinc-100 cursor-pointer transition-all">
                  <Menu size={18} /> Menu
                </button>
                {menuOpen && (
                  <div className="absolute left-0 top-full mt-2 z-50 w-[300px] bg-white border border-zinc-200 rounded-xl shadow-xl p-2">
                    {[
                      { key: 'cliente', label: 'Cadastrar / editar Cliente', novo: 'client', editar: 'searchEditClient' },
                      { key: 'trator', label: 'Cadastrar / editar Trator', novo: 'trator', editar: 'searchEditTrator' },
                      { key: 'implemento', label: 'Cadastrar / editar Implemento', novo: 'equip', editar: 'searchEditEquip' },
                      { key: 'autopropelido', label: 'Cadastrar / editar Autopropelido', novo: 'autopropelido', editar: 'searchEditAuto' },
                    ].map((ent) => (
                      <div key={ent.key}>
                        <button onClick={() => setMenuEnt(menuEnt === ent.key ? null : ent.key)}
                          className="w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-lg text-[15px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer transition-all whitespace-nowrap">
                          {ent.label}
                          <ChevronDown size={16} className={`shrink-0 text-zinc-400 transition-transform ${menuEnt === ent.key ? 'rotate-180' : ''}`} />
                        </button>
                        {menuEnt === ent.key && (
                          <div className="ml-3 pl-2 border-l border-zinc-200 flex flex-col mb-1">
                            <button onClick={() => { setModals({ ...modals, [ent.novo]: true }); fecharMenu() }} disabled={!podeCriar} title={!podeCriar ? MSG_SEM_PERMISSAO : undefined}
                              className="w-full text-left px-3 py-2 rounded-lg text-[14px] text-zinc-600 hover:bg-zinc-100 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed">Cadastrar</button>
                            <button onClick={() => { setModals({ ...modals, [ent.editar]: true }); fecharMenu() }} disabled={!podeEditar} title={!podeEditar ? MSG_SEM_PERMISSAO : undefined}
                              className="w-full text-left px-3 py-2 rounded-lg text-[14px] text-zinc-600 hover:bg-zinc-100 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed">Editar</button>
                          </div>
                        )}
                      </div>
                    ))}
                    <div className="my-1.5 border-t border-zinc-100" />
                    <button onClick={() => { handleSyncOmie(); fecharMenu() }} disabled={syncing || !podeSincronizar} title={!podeSincronizar ? MSG_SEM_PERMISSAO : undefined}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[15px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                      <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Sincronizando...' : 'Sync Omie'}
                    </button>
                    <button onClick={() => { handleRelatorio(); fecharMenu() }} disabled={gerando}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[15px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer transition-all disabled:opacity-50">
                      <FileDown size={15} className={gerando ? 'animate-bounce' : ''} /> {gerando ? 'Gerando...' : 'Relatório em aberto (PDF)'}
                    </button>
                    <button onClick={() => { setShowTags(true); fecharMenu() }} disabled={!podeEditar} title={!podeEditar ? MSG_SEM_PERMISSAO : undefined}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[15px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                      <Tag size={15} /> Gerenciar Tags
                    </button>
                    {view === 'clientes' && (
                      <>
                        <div className="my-1.5 border-t border-zinc-100" />
                        <div className="px-3 py-1 text-[11px] font-bold text-zinc-400 tracking-wider">Visualização</div>
                        <button onClick={() => { setModoVisao('tabela'); fecharMenu() }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[15px] font-medium hover:bg-zinc-100 cursor-pointer transition-all ${modoVisao === 'tabela' ? 'text-red-600' : 'text-zinc-700'}`}>
                          <List size={15} /> Em lista {modoVisao === 'tabela' && <Check size={15} className="ml-auto text-red-600" />}
                        </button>
                        <button onClick={() => { setModoVisao('kanban'); fecharMenu() }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[15px] font-medium hover:bg-zinc-100 cursor-pointer transition-all ${modoVisao === 'kanban' ? 'text-red-600' : 'text-zinc-700'}`}>
                          <LayoutGrid size={15} /> Em kanban {modoVisao === 'kanban' && <Check size={15} className="ml-auto text-red-600" />}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* BOTAO PRINCIPAL */}
              <button onClick={() => view === 'fabrica' ? setModals({ ...modals, newFab: true }) : setModals({ ...modals, newCli: true })}
                disabled={!podeCriar} title={!podeCriar ? MSG_SEM_PERMISSAO : undefined}
                className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold border-none hover:bg-red-700 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                <Plus size={14} /> {view === 'fabrica' ? 'Novo Pedido' : 'Nova Proposta'}
              </button>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* CONTEUDO */}
      <div className="px-3 md:px-6 mt-4 w-full">
        {view === 'pedidos-vendedores' ? (
          <PedidosVendedores versao={versao} podeCriar={podeCriar} onMontar={setPedidoMontar} onAbrirProposta={abrirProposta} />
        ) : view === 'demos' || view === 'remessas' ? (
          <Suspense fallback={<div className="p-6 text-zinc-400">Carregando…</div>}><TelaRemessas key={view} soDemos={view === 'demos'} /></Suspense>
        ) : view === 'compras' ? (
          <PipelineCompras embutida />
        ) : view === 'pedidos' ? (
          <Suspense fallback={null}><TelaPedidosMaquinas embutida /></Suspense>
        ) : view === 'lixeira' ? (
          <Lixeira embed />
        ) : view === 'resumo' ? (
          <ResumoPropostas />
        ) : view === 'fabrica' ? (
          <FactoryKanban onCardClick={(p) => handleCardClick(p, 'fab')} />
        ) : (
          <Kanban onCardClick={(p) => handleCardClick(p, 'cli')} modo={modoVisao} versao={versao} />
        )}
      </div>

      {/* MODAIS */}
      {showTags && <ModalTags open={showTags} onClose={() => setShowTags(false)} />}
      {modals.newFab && <FactoryFormModal onClose={() => setModals({ ...modals, newFab: false })} />}
      {modals.editFab && <FactoryEditModal order={selected} onClose={() => setModals({ ...modals, editFab: false })} onConvert={convertToCli} />}
      {pedidoMontar && <FormModal pedido={pedidoMontar} onSaved={recarregarLista} onClose={() => setPedidoMontar(null)} />}
      {modals.newCli && <FormModal initialData={selected} onSaved={recarregarLista} onClose={() => { setModals(m => ({ ...m, newCli: false })); setSelected(null) }} />}
      {modals.editCli && <EditModal key={selected?.id} proposal={selected} onSaved={recarregarLista} onAbrir={(p) => abrirProposta(p.id)} onClose={() => setModals(m => ({ ...m, editCli: false }))} />}
      {modals.client && <ClientModal onClose={() => setModals({ ...modals, client: false })} />}
      {modals.trator && <TratorModal onClose={() => setModals({ ...modals, trator: false })} />}
      {modals.equip && <EquipamentoModal onClose={() => setModals({ ...modals, equip: false })} />}
      {modals.autopropelido && <AutopropelidoModal onClose={() => setModals({ ...modals, autopropelido: false })} />}
      {modals.searchEditClient && <ClientEditModal onClose={() => setModals({ ...modals, searchEditClient: false })} />}
      {modals.searchEditEquip && <EquipamentoEditModal onClose={() => setModals({ ...modals, searchEditEquip: false })} />}
      {modals.searchEditTrator && <TratorEditModal onClose={() => setModals({ ...modals, searchEditTrator: false })} />}
      {modals.searchEditAuto && <AutopropelidoEditModal onClose={() => setModals({ ...modals, searchEditAuto: false })} />}
    </div>
  )
}

export default function PropostaComercialPage() {
  const { userProfile } = useAuth();
  const { temAcesso, pode, loading: loadingPerm } = usePermissoes(userProfile?.id);
  const veRemessas = temAcesso('remessas') || pode('consulta-estoque', 'remessas') || pode('ajustes', 'remessas');
  if (!loadingPerm && userProfile && !temAcesso('propostas') && !temAcesso('pedidos-maquinas') && !temAcesso('tickets') && !veRemessas) return <SemPermissao />;
  return <PropostaComercialPageInner />;
}
