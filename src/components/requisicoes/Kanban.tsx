'use client';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import CardCapaReq from './CardCapaReq';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/useIsMobile';
import { normalizarNomePessoa, paraBusca } from '@/lib/texto';
import { Search, Calendar, Building2, X, Layout, UserCircle, Layers, SlidersHorizontal, FolderOpen, Car, ArrowLeft, Check, Tag, ArrowLeftRight, LayoutGrid, ArrowDownUp } from 'lucide-react';
import CamadaFechar from './CamadaFechar';
import CompararReqs from './CompararReqs';
import PainelGrupos from './grupos/PainelGrupos';
import dynamic from 'next/dynamic';
import { fetchAuth } from '@/lib/auth/client';
import { brl, COR_FASE, diasAberta, normalizarTipo, valorReq, visualTipo } from '@/lib/requisicoes/inteligencia';
import { IconeQuadrado } from './visualReq';

// CardReq completo — usado pelo modo lista pra abrir a requisição da linha clicada
const CardReq = dynamic(() => import('./CardReq'), { ssr: false });

const LISTA_FORNECEDORES_CADASTRADOS = ["Rodrigo Torneiro (Panda)"];

export default function Kanban({ requisicoes, onUpdate, onPrint, onCardFechado, idDestaque = null, podeEditar = true, podeMoverFase = true, podeImprimir = true, podeExcluir = true, extraControles = null, inicioBarra = null, fimBarra = null, filtroEspecial = null, onLimparEspecial, notasAchadas = null, onVerNotaAchada, visao = 'kanban' }: any) {
  // filtroEspecial: { ids, titulo } vindo do "Precisa da sua atenção" ou do Painel
  const idsEspecial = useMemo(() => (filtroEspecial ? new Set((filtroEspecial.ids || []).map((x: any) => Number(x))) : null), [filtroEspecial]);
  const isMobile = useIsMobile();
  // No celular mostramos UMA fase por vez, escolhida por botão (o kanban de colunas não cabe).
  const [faseMobile, setFaseMobile] = useState('pedido');
  // Visão kanban (colunas) × lista (tabela com todas as fases): vem do menu "Visão" da página (07/12/2026)
  const [reqAbertaLista, setReqAbertaLista] = useState<any>(null);
  // Painel único de filtros (07/12/2026): Data, Ordenar, Solicitante, Tipo, Veículo, Fornecedor, Fase, Grupo
  const [painelFiltros, setPainelFiltros] = useState(false);
  const fecharPainelFiltros = useCallback(() => { setPainelFiltros(false); setFiltroCampo(null); setFiltroValorBusca(''); }, []);
  type Ordem = 'recentes' | 'antigas' | 'maior' | 'menor';
  const [ordem, setOrdem] = useState<Ordem>('recentes');
  // "Enviado ao financeiro" é o fim da fila: por padrão só os últimos 30 dias (07/12/2026)
  const [verConcluidas, setVerConcluidas] = useState(false);
  // Dados compartilhados - buscados UMA vez, passados para todos os cards
  const [dadosCompartilhados, setDadosCompartilhados] = useState<{ fornecedores: any[], usuarios: any[], veiculos: any[] }>({ fornecedores: [], usuarios: [], veiculos: [] });

  // Deep-link (?req=<id>): garante que o card destacado esteja MONTADO — a
  // coluna pagina com slice, então sem isto um card antigo nem renderizaria.
  const priorizarDestaque = (lista: any[]) => {
    if (idDestaque == null) return lista;
    const i = lista.findIndex((r: any) => String(r.id) === String(idDestaque));
    if (i <= 0) return lista;
    return [lista[i], ...lista.slice(0, i), ...lista.slice(i + 1)];
  };

  useEffect(() => {
    const fetchDados = async () => {
      const [{ data: f }, { data: u }, { data: v }] = await Promise.all([
        supabase.from('Fornecedores').select('nome').order('nome'),
        supabase.from('financeiro_usu').select('nome, funcao, email, avatar_url').eq('ativo', true).order('nome'),
        supabase.from('SupaPlacas').select('IdPlaca, NumPlaca').order('NumPlaca'),
      ]);
      setDadosCompartilhados({ fornecedores: f || [], usuarios: u || [], veiculos: v || [] });
    };
    fetchDados();
  }, []);
  const [filtroBusca, setFiltroBusca] = useState('');
  const [filtroData, setFiltroData] = useState('');
  // Filtro único faceteado: cada critério é { campo, valor, label }.
  // Mesmo campo com vários valores = OU; campos diferentes = E.
  const [filtros, setFiltros] = useState<{ campo: string; valor: string; label: string }[]>([]);
  const [filtroCampo, setFiltroCampo] = useState<string | null>(null);
  const [filtroValorBusca, setFiltroValorBusca] = useState('');

  // ── Grupos (coletivos) de requisições ──
  const { userProfile } = useAuth();
  const usuarioAtual = userProfile?.nome || '';
  const [grupos, setGrupos] = useState<any[]>([]);
  const [grupoFiltro, setGrupoFiltro] = useState<number | null>(null);
  // painel dos grupos em tela cheia: 'ver' = todos, 'criar' = já abre o "Novo grupo"
  const [painelGrupos, setPainelGrupos] = useState<null | 'ver' | 'criar'>(null);

  // Deep-link: /requisicoes?grupo=<id> abre o kanban já filtrado por esse grupo.
  // 100% aditivo: só age uma vez, e apenas se o parâmetro existir na URL.
  const aplicouGrupoUrl = useRef(false);
  useEffect(() => {
    if (aplicouGrupoUrl.current || grupos.length === 0) return;
    const g = new URLSearchParams(window.location.search).get('grupo');
    if (g && grupos.some((x: any) => x.id === Number(g))) setGrupoFiltro(Number(g));
    aplicouGrupoUrl.current = true;
  }, [grupos]);
  const [grupoHist, setGrupoHist] = useState<any>(null);

  const recarregarGrupos = useCallback(async () => {
    try {
      const res = await fetchAuth('/api/pos/requisicoes/grupos');
      if (res.ok) setGrupos(await res.json());
    } catch { /* ignore */ }
  }, []);
  useEffect(() => { recarregarGrupos(); }, [recarregarGrupos]);

  const gruposAbertos = useMemo(() => grupos.filter((g: any) => g.status === 'aberto'), [grupos]);
  const grupoAtivo = useMemo(() => grupos.find((g: any) => g.id === grupoFiltro) || null, [grupos, grupoFiltro]);

  const mudarStatusGrupo = useCallback(async (id: number, status: string) => {
    let motivo: string | undefined;
    if (status === 'cancelado') {
      motivo = (window.prompt('Por que este grupo está sendo cancelado?') || '').trim();
      if (motivo.length < 3) { if (motivo) alert('Escreva o motivo do cancelamento.'); return; }
    }
    try {
      const r = await fetchAuth('/api/pos/requisicoes/grupos', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, motivo, usuario: usuarioAtual }),
      });
      if (!r.ok) { alert((await r.json().catch(() => ({}))).error || 'Não deu para mudar o grupo.'); return; }
      if (grupoFiltro === id && status !== 'aberto') setGrupoFiltro(null);
      await recarregarGrupos();
    } catch { /* ignore */ }
  }, [usuarioAtual, recarregarGrupos, grupoFiltro]);

  const [colunaArrastando, setColunaArrastando] = useState<string | null>(null);
  const [limitesPorColuna, setLimitesPorColuna] = useState<Record<string, number>>({});
  const CARDS_POR_VEZ = 20;

  const colunas = [
    { id: 'pedido', titulo: 'Pedido realizado', cor: 'bg-orange-600', icone: 'fa-inbox' },
    { id: 'completa', titulo: 'Aguardando autorização', cor: 'bg-red-600', icone: 'fa-stamp' },
    { id: 'aguardando', titulo: 'Aguardando nota do fornecedor', cor: 'bg-orange-400', icone: 'fa-hourglass-half' },
    { id: 'financeiro', titulo: 'Enviado ao financeiro', cor: 'bg-indigo-600', icone: 'fa-building-columns' },
  ];

  // Fase oculta "Não autorizadas" (o Diretor recusou): só aparece quando a pessoa pede (José, 17/11/2026)
  const [verRecusadas, setVerRecusadas] = useState(false);
  const nRecusadas = useMemo(() => (requisicoes || []).filter((r: any) => r.status === 'recusada').length, [requisicoes]);
  const colunasVisiveis = verRecusadas
    ? [...colunas, { id: 'recusada', titulo: 'Não autorizadas', cor: 'bg-red-900', icone: 'fa-ban' }]
    : colunas;

  const handleDragOver = (e: React.DragEvent, idColuna: string) => {
    e.preventDefault();
    // arquivo do computador (vai para um cartão, que pergunta nota/boleto/recibo): a coluna não acende
    if (Array.from(e.dataTransfer?.types || []).includes('Files')) return;
    setColunaArrastando(idColuna);
  };

  const handleDrop = (e: React.DragEvent, novoStatus: string) => {
    e.preventDefault();
    setColunaArrastando(null);
    if (!podeMoverFase) return; // sem permissão de mover de fase
    const idRequisicao = e.dataTransfer.getData("idRequisicao");
    // autorização do Diretor: as fases dela são do sistema, e a travada não sai do lugar (o banco também barra)
    const alvo = (requisicoes || []).find((r: any) => String(r.id) === String(idRequisicao));
    if (alvo && alvo.status !== novoStatus) {
      if (novoStatus === 'completa' || novoStatus === 'recusada') { alert('Essa fase é automática: a requisição entra nela sozinha quando passa do limite e precisa da autorização do Diretor.'); return; }
      if (alvo.autorizacao_status === 'falta_pedir') { alert(`A requisição #${alvo.id} precisa da autorização do Diretor: abra o cartão e clique "Pedir autorização" — depois de autorizada ela segue.`); return; }
      if (alvo.autorizacao_status === 'aguardando') { alert(`A requisição #${alvo.id} está esperando a autorização do Diretor e não pode mudar de fase.`); return; }
      if (alvo.autorizacao_status === 'recusada') { alert(`A requisição #${alvo.id} não foi autorizada. Abra o cartão para ver o motivo e pedir de novo.`); return; }
    }
    if (idRequisicao) {
      const updates: any = { status: novoStatus };
      if (novoStatus === 'financeiro') {
        updates.enviado_financeiro_data = new Date().toISOString().slice(0, 10);
      }
      onUpdate(Number(idRequisicao), updates);
    }
    setColunaArrastando(null);
  };

  // Mapa email -> nome (para pesquisar técnico pelo nome, mesmo que guardado como email)
  const nomePorEmail = useMemo(() => {
    const m: Record<string, string> = {};
    (dadosCompartilhados?.usuarios || []).forEach((u: any) => { if (u.email) m[u.email.trim().toLowerCase()] = u.nome; });
    return m;
  }, [dadosCompartilhados?.usuarios]);
  const nomeSolicitante = useCallback((s: string) => {
    if (s && s.includes('@')) return nomePorEmail[s.trim().toLowerCase()] || s;
    return s || '';
  }, [nomePorEmail]);

  // ── Filtro único faceteado ──
  // Mapa IdPlaca -> NumPlaca (o campo veiculo guarda o Id)
  const placaPorId = useMemo(() => {
    const m: Record<string, string> = {};
    (dadosCompartilhados?.veiculos || []).forEach((v: any) => { m[String(v.IdPlaca)] = v.NumPlaca; });
    return m;
  }, [dadosCompartilhados?.veiculos]);
  const veiculoLabel = useCallback((val: string) => placaPorId[String(val)] || val, [placaPorId]);

  const STATUS_LABEL: Record<string, string> = {
    pedido: 'Pedido Realizado', completa: 'Aguardando autorização',
    aguardando: 'Aguardando nota do fornecedor', recusada: 'Não autorizada', financeiro: 'Enviado Financeiro',
  };

  const CAMPOS_FILTRO = useMemo(() => ([
    { key: 'solicitante', label: 'Solicitante', Icon: UserCircle },
    { key: 'tipo', label: 'Tipo', Icon: Tag },
    { key: 'veiculo', label: 'Veículo', Icon: Car },
    { key: 'fornecedor', label: 'Fornecedor', Icon: Building2 },
    { key: 'status', label: 'Fase', Icon: Layout },
  ]), []);

  // Valor "bruto" de cada campo numa requisição (o que é comparado no filtro).
  // Solicitante é NORMALIZADO (Title Case): "NICOLAS DARIO" e "Nicolas Dario"
  // são a mesma pessoa — sem isso o facet mostrava o nome duplicado, um pra
  // cada caixa em que foi digitado.
  const valorCampo = useCallback((r: any, campo: string): string => {
    if (campo === 'solicitante') return normalizarNomePessoa(nomeSolicitante(r.solicitante)) || '';
    if (campo === 'veiculo') return String(r.veiculo ?? '').trim();
    return String(r[campo] ?? '').trim();
  }, [nomeSolicitante]);
  // Rótulo exibível de um valor
  const rotuloValor = useCallback((campo: string, valor: string): string => {
    if (campo === 'veiculo') return veiculoLabel(valor);
    if (campo === 'status') return STATUS_LABEL[valor] || valor;
    return valor;
  }, [veiculoLabel]);

  // Opções distintas (com contagem) por campo, a partir das requisições ativas
  const opcoesPorCampo = useMemo(() => {
    const base = requisicoes.filter((r: any) => r.status !== 'lixeira');
    const out: Record<string, { valor: string; label: string; qtd: number }[]> = {};
    for (const c of CAMPOS_FILTRO) {
      const cont: Record<string, number> = {};
      for (const r of base) {
        const v = valorCampo(r, c.key);
        if (!v) continue;
        cont[v] = (cont[v] || 0) + 1;
      }
      out[c.key] = Object.entries(cont)
        .map(([valor, qtd]) => ({ valor, label: rotuloValor(c.key, valor), qtd }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    }
    return out;
  }, [requisicoes, CAMPOS_FILTRO, valorCampo, rotuloValor]);

  const temFiltroCampo = useCallback((campo: string, valor: string) => filtros.some(f => f.campo === campo && f.valor === valor), [filtros]);
  const alternarFiltro = useCallback((campo: string, valor: string, label: string) => {
    setFiltros(prev => prev.some(f => f.campo === campo && f.valor === valor)
      ? prev.filter(f => !(f.campo === campo && f.valor === valor))
      : [...prev, { campo, valor, label }]);
  }, []);
  const removerFiltro = useCallback((campo: string, valor: string) => {
    setFiltros(prev => prev.filter(f => !(f.campo === campo && f.valor === valor)));
  }, []);

  const filtradas = useMemo(() => {
    const q = paraBusca(filtroBusca).trim();
    const idsGrupo = grupoAtivo ? new Set((grupoAtivo.membros || []).map((x: any) => Number(x))) : null;
    // Agrupa os critérios por campo: mesmo campo = OU; campos diferentes = E.
    const porCampo: Record<string, Set<string>> = {};
    for (const f of filtros) { (porCampo[f.campo] ||= new Set()).add(f.valor); }
    const campos = Object.keys(porCampo);
    // 25/11/2026 (José): grupo de campanha PRIVADA e eu não sou responsável → das requisições dos outros
    // fica só o título (sem valor, fornecedor, nota…; o card não abre). As minhas continuam completas.
    const soTitulo = !!grupoAtivo?.so_titulo;
    // UserProfile não declara email (vem do banco em algumas contas): o cast evita quebrar o build (25/11/2026)
    const eu = [(userProfile as { email?: string } | null)?.email, userProfile?.nome].map((s) => String(s || '').trim().toLowerCase()).filter(Boolean);
    const minha = (r: any) => eu.includes(String(r.solicitante || '').trim().toLowerCase()) || eu.includes(String(nomeSolicitante(r.solicitante) || '').trim().toLowerCase());
    const mascarar = (r: any) => (soTitulo && !minha(r) ? { id: r.id, titulo: r.titulo, status: r.status, data: r.data, _so_titulo: true } : r);
    return requisicoes.filter((r: any) => {
      if (idsEspecial && !idsEspecial.has(Number(r.id))) return false;
      if (idsGrupo && !idsGrupo.has(Number(r.id))) return false;
      // Filtro faceteado
      for (const campo of campos) {
        if (!porCampo[campo].has(valorCampo(r, campo))) return false;
      }
      const matchData = filtroData ? (r.data || '').startsWith(filtroData) : true;
      if (!q) return matchData;
      const alvo = [
        String(r.id || ''),
        r.titulo || '',
        r.fornecedor || '',
        r.numero_nota || '',
        r.solicitante || '',
        nomeSolicitante(r.solicitante),
        r.tipo || '',
      ].join(' ');
      return matchData && paraBusca(alvo).includes(q);
    }).map(mascarar);
  }, [requisicoes, filtroBusca, filtroData, nomeSolicitante, grupoAtivo, filtros, valorCampo, idsEspecial, userProfile]);

  const temFiltroAtivo = filtroBusca || filtroData || filtros.length > 0;
  const limparFiltros = () => { setFiltroBusca(''); setFiltroData(''); setFiltros([]); setGrupoFiltro(null); };
  const resultCount = filtradas.filter((r: any) => r.status !== 'lixeira').length;
  const nFiltrosAtivos = filtros.length + (filtroData ? 1 : 0) + (grupoFiltro != null ? 1 : 0);

  // Financeiro antigo (> 30 dias) fica fora da fila — volta com "mostrar concluídas" ou com
  // qualquer busca/filtro ligado (quem procura uma requisição velha precisa achá-la).
  const limiteFin = useMemo(() => new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10), []);
  const mostrarTodasFin = verConcluidas || !!temFiltroAtivo || !!filtroEspecial || grupoFiltro != null;
  const finAntiga = useCallback((r: any) => r.status === 'financeiro' && String(r.enviado_financeiro_data || r.data || '').slice(0, 10) < limiteFin, [limiteFin]);
  const nFinAntigas = useMemo(() => filtradas.filter(finAntiga).length, [filtradas, finAntiga]);

  // Ordem dos cartões: "recentes" mantém o jeito de sempre de cada coluna
  const ordenar = useCallback((lista: any[], colId: string) => {
    const dataDe = (r: any) => String((colId === 'financeiro' ? (r.enviado_financeiro_data || r.data) : r.data) || '');
    const arr = [...lista];
    if (ordem === 'maior') return arr.sort((a, b) => valorReq(b) - valorReq(a));
    if (ordem === 'menor') return arr.sort((a, b) => valorReq(a) - valorReq(b));
    if (ordem === 'antigas') return arr.sort((a, b) => dataDe(a).localeCompare(dataDe(b)) || Number(a.id) - Number(b.id));
    if (colId === 'financeiro' || colId === 'aguardando') return arr.sort((a, b) => dataDe(b).localeCompare(dataDe(a)));
    return arr;
  }, [ordem]);
  const itensDaColuna = useCallback((colId: string) => {
    let items = filtradas.filter((r: any) => r.status === colId);
    if (colId === 'financeiro' && !mostrarTodasFin) items = items.filter((r: any) => !finAntiga(r));
    return ordenar(items, colId);
  }, [filtradas, mostrarTodasFin, finAntiga, ordenar]);

  const gerarPdfCobranca = async (fornecedor?: string) => {
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth();

    // Filtrar requisições da coluna aguardando
    let aguardando = filtradas.filter((r: any) => r.status === 'aguardando');
    if (fornecedor) aguardando = aguardando.filter((r: any) => r.fornecedor === fornecedor);

    // Agrupar por fornecedor
    const porFornecedor: Record<string, any[]> = {};
    for (const r of aguardando) {
      const f = r.fornecedor || 'Sem fornecedor';
      if (!porFornecedor[f]) porFornecedor[f] = [];
      porFornecedor[f].push(r);
    }

    const hora = new Date().getHours();
    const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const dataHoje = new Date().toLocaleDateString('pt-BR');
    let firstPage = true;

    for (const [nomeForn, reqs] of Object.entries(porFornecedor)) {
      if (!firstPage) doc.addPage();
      firstPage = false;

      let y = margin;

      // Header
      doc.setFillColor(220, 38, 38);
      doc.rect(0, 0, pageWidth, 22, 'F');
      doc.setTextColor(255);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('NOVA TRATORES MAQUINAS AGRICOLAS LTDA', margin, 14);

      y = 32;
      doc.setTextColor(0);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Data: ${dataHoje}`, margin, y);
      doc.text(`Fornecedor: ${nomeForn}`, margin, y + 5);
      y += 16;

      // Saudação
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      const texto = `${saudacao},`;
      doc.text(texto, margin, y);
      y += 8;

      const intro = `Gostaríamos de solicitar o envio das Notas Fiscais e respectivos boletos referentes às requisições abaixo listadas. Pedimos a gentileza de providenciar o mais breve possível para que possamos dar andamento ao processo financeiro.`;
      const splitIntro = doc.splitTextToSize(intro, pageWidth - margin * 2);
      doc.setFontSize(10);
      doc.text(splitIntro, margin, y);
      y += splitIntro.length * 5 + 8;

      // Tabela de requisições
      doc.setFillColor(245, 245, 245);
      doc.rect(margin, y, pageWidth - margin * 2, 8, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(80);
      doc.text('ID', margin + 3, y + 5.5);
      doc.text('TITULO', margin + 25, y + 5.5);
      doc.text('VALOR', pageWidth - margin - 3, y + 5.5, { align: 'right' });
      y += 10;

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30);
      for (const r of reqs) {
        if (y > 260) { doc.addPage(); y = margin; }
        doc.setFontSize(9);
        doc.text(`#${r.id}`, margin + 3, y + 4);
        const tituloTrunc = (r.titulo || '').substring(0, 60) + ((r.titulo || '').length > 60 ? '...' : '');
        doc.text(tituloTrunc, margin + 25, y + 4);
        doc.text(`R$ ${r.valor_despeza || '0,00'}`, pageWidth - margin - 3, y + 4, { align: 'right' });
        doc.setDrawColor(230);
        doc.line(margin, y + 7, pageWidth - margin, y + 7);
        y += 9;
      }

      y += 10;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const encerramento = 'Desde já agradecemos a atenção e ficamos no aguardo do retorno.';
      doc.text(encerramento, margin, y);
      y += 12;

      doc.setFont('helvetica', 'bold');
      doc.text('Atenciosamente,', margin, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.text('Nova Tratores Máquinas Agrícolas Ltda.', margin, y);
      y += 5;
      doc.setFontSize(9);
      doc.setTextColor(120);
      doc.text('Departamento de Compras / Pós-Vendas', margin, y);
    }

    const nomeArquivo = fornecedor
      ? `Cobranca_NF_${fornecedor.replace(/\s/g, '_')}_${dataHoje.replace(/\//g, '-')}.pdf`
      : `Cobranca_NF_Fornecedores_${dataHoje.replace(/\//g, '-')}.pdf`;
    doc.save(nomeArquivo);
  };

  // ── Comparar duas requisições ──
  // No modo comparação o clique no card SELECIONA em vez de abrir; ao juntar
  // duas, a tela lado a lado abre sozinha.
  const [modoComparar, setModoComparar] = useState(false);
  const [escolhidas, setEscolhidas] = useState<any[]>([]);
  const [comparando, setComparando] = useState<[any, any] | null>(null);

  const escolherParaComparar = useCallback((req: any) => {
    setEscolhidas(prev => {
      if (prev.some(r => String(r.id) === String(req.id))) return prev.filter(r => String(r.id) !== String(req.id));
      const nova = [...prev, req].slice(-2);
      if (nova.length === 2) setComparando([nova[0], nova[1]]);
      return nova;
    });
  }, []);

  const sairDaComparacao = () => { setModoComparar(false); setEscolhidas([]); setComparando(null); };

  // Visual novo: cantos 11, altura 38, sem negrito; escolhido = fundo laranja clarinho com texto laranja
  const pillBase = "h-[38px] px-3.5 rounded-[11px] text-[14px] font-normal border transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap";
  const pillActive = "bg-orange-50 text-orange-700 border-orange-300";
  const pillInactive = "bg-white text-zinc-800 border-zinc-200 hover:border-orange-300";
  const inputInline = "h-[38px] bg-white text-black text-[14px] rounded-[11px] px-4 outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 transition-all placeholder:text-zinc-400 border border-zinc-200";
  const selectInline = `${inputInline} appearance-none cursor-pointer pr-7`;

  // Barra e títulos das colunas FIXOS ao rolar; as colunas rolam juntas com a página (José, 17/11/2026).
  // topo = altura do cabeçalho do portal (0 dentro da tela dividida); alturaBarra = barra de filtros medida ao vivo.
  const barraRef = useRef<HTMLDivElement>(null);
  const [fixo, setFixo] = useState({ topo: 84, barra: 64 });
  useEffect(() => {
    const medir = () => {
      const h = (document.querySelector(".portal-header") as HTMLElement | null)?.offsetHeight ?? 0;
      const b = barraRef.current?.offsetHeight ?? 64;
      setFixo((v) => (v.topo === h && v.barra === b ? v : { topo: h, barra: b }));
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (barraRef.current) ro.observe(barraRef.current);
    window.addEventListener("resize", medir);
    return () => { ro.disconnect(); window.removeEventListener("resize", medir); };
  }, []);

  return (
    <div className="w-full transition-all duration-700 pb-20">

      {/* BARRA — uma linha só (07/12/2026): [atenção] [busca] [Filtros (N)] [Visão] */}
      <div ref={barraRef} className="w-full px-3 md:px-6 pt-2 pb-2 md:sticky z-30" style={{ top: fixo.topo, background: "var(--portal-bg)" }}>
        <div className="flex items-center gap-2">

          {inicioBarra}

          {/* BUSCA UNIFICADA (pesquisa em vários campos) */}
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-500 pointer-events-none"/>
            <input
              type="text"
              placeholder={isMobile ? 'Buscar…' : 'Buscar nº, título, fornecedor, nota…'}
              title="Pesquisa por: Nº ID · Título · Fornecedor · Nº da Nota · Solicitante · Tipo"
              value={filtroBusca}
              onChange={e => setFiltroBusca(e.target.value)}
              className={`${inputInline} pl-9 pr-8 w-full ${filtroBusca ? '!border-orange-400 !bg-orange-50' : ''}`}
            />
            {filtroBusca
              ? <button onClick={() => setFiltroBusca('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-black hover:text-orange-500"><X size={13}/></button>
              : null
            }
          </div>

          {/* FILTROS — um painel só */}
          <div className="relative shrink-0">
            <button
              onClick={() => (painelFiltros ? fecharPainelFiltros() : setPainelFiltros(true))}
              className={`${pillBase} ${nFiltrosAtivos > 0 || painelFiltros ? pillActive : pillInactive}`}
              title="Data, ordem, solicitante, tipo, veículo, fornecedor, fase e grupo"
              aria-expanded={painelFiltros}
            >
              <SlidersHorizontal size={14} /> <span className="hidden sm:inline">Filtros</span>
              {nFiltrosAtivos > 0 && (
                <span className="text-[11px] px-1.5 rounded-full bg-orange-600 text-white">{nFiltrosAtivos}</span>
              )}
            </button>

            {painelFiltros && <CamadaFechar onFechar={fecharPainelFiltros} />}
            {painelFiltros && (
              <div className="absolute right-0 top-full mt-1.5 z-[60] w-[min(360px,calc(100vw-24px))] bg-white rounded-xl shadow-2xl border border-zinc-200 overflow-hidden">
                {!filtroCampo ? (
                  <div className="max-h-[75vh] overflow-y-auto">
                    <div className="p-3 flex flex-col gap-2.5 border-b border-zinc-100">
                      <label className="flex items-center gap-3 text-[13px] text-black">
                        <Calendar size={14} className="shrink-0" /> <span className="w-16 shrink-0">Data</span>
                        <input type="date" value={filtroData} onChange={e => setFiltroData(e.target.value)}
                          className={`${inputInline} flex-1 min-w-0 px-2 ${filtroData ? '!border-orange-400 !bg-orange-50 !text-orange-700' : ''}`} />
                        {filtroData && <button onClick={() => setFiltroData('')} title="Tirar a data" className="text-black hover:text-orange-500"><X size={13}/></button>}
                      </label>
                      <label className="flex items-center gap-3 text-[13px] text-black">
                        <ArrowDownUp size={14} className="shrink-0" /> <span className="w-16 shrink-0">Ordenar</span>
                        <select value={ordem} onChange={e => setOrdem(e.target.value as Ordem)} className={`${selectInline} flex-1 min-w-0`}>
                          <option value="recentes">Mais recentes</option>
                          <option value="antigas">Mais antigas</option>
                          <option value="maior">Maior valor</option>
                          <option value="menor">Menor valor</option>
                        </select>
                      </label>
                    </div>
                    <div className="py-1.5">
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-black">Filtrar por</div>
                      {[...CAMPOS_FILTRO, { key: 'grupo', label: 'Grupo', Icon: Layers }].map(c => {
                        const nAtivos = c.key === 'grupo' ? (grupoFiltro != null ? 1 : 0) : filtros.filter(f => f.campo === c.key).length;
                        const resumo = c.key === 'grupo' ? (grupoAtivo?.nome || '') : filtros.filter(f => f.campo === c.key).map(f => f.label).join(', ');
                        return (
                          <button key={c.key} onClick={() => { setFiltroCampo(c.key); setFiltroValorBusca(''); }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] text-black hover:bg-orange-50 hover:text-orange-600 transition-colors">
                            <c.Icon size={14} className="text-black shrink-0" />
                            <span className="font-medium shrink-0">{c.label}</span>
                            <span className="flex-1 min-w-0 text-left truncate text-[12px] text-orange-600">{resumo}</span>
                            {nAtivos > 0 && <span className="text-[10px] font-bold bg-orange-100 text-orange-600 px-1.5 rounded-full">{nAtivos}</span>}
                            <span className="text-zinc-300">›</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-2 p-2 border-t border-zinc-100 bg-zinc-50/60">
                      <button onClick={() => { fecharPainelFiltros(); if (!modoComparar) setModoComparar(true); }}
                        title="Escolher duas requisições e ver lado a lado"
                        className="flex-1 whitespace-nowrap text-[13px] px-3 h-10 rounded-lg border border-zinc-300 bg-white text-black hover:border-orange-300 flex items-center justify-center gap-1.5">
                        <ArrowLeftRight size={13} /> Comparar duas
                      </button>
                      <button onClick={limparFiltros} disabled={!temFiltroAtivo && grupoFiltro == null}
                        className="flex-1 whitespace-nowrap text-[13px] px-3 h-10 rounded-lg border border-zinc-300 bg-white text-black hover:border-orange-300 disabled:opacity-40 flex items-center justify-center gap-1.5">
                        <X size={13} /> Limpar tudo
                      </button>
                    </div>
                  </div>
                ) : filtroCampo === 'grupo' ? (
                  <div className="flex flex-col max-h-[60vh]">
                    <div className="flex items-center gap-2 px-2 py-2 border-b border-zinc-100">
                      <button onClick={() => setFiltroCampo(null)} className="p-1 text-black hover:text-orange-500"><ArrowLeft size={15} /></button>
                      <span className="text-[13px] font-bold text-black">Grupo</span>
                    </div>
                    <div className="overflow-y-auto py-1">
                      {gruposAbertos.length === 0 ? (
                        <div className="px-3 py-6 text-center text-[12px] text-black">Nenhum grupo aberto</div>
                      ) : gruposAbertos.map((g: any) => {
                        const ativo = grupoFiltro === g.id;
                        return (
                          <button key={g.id} onClick={() => { setGrupoFiltro(ativo ? null : g.id); setFiltroCampo(null); }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors ${ativo ? 'bg-orange-50 text-orange-600 font-semibold' : 'text-black hover:bg-zinc-50'}`}>
                            <FolderOpen size={14} className={ativo ? 'text-orange-500' : 'text-black'} />
                            <span className="flex-1 text-left truncate">{g.nome}</span>
                            <span className="text-[10px] font-bold text-black">{(g.membros || []).length}</span>
                            {ativo && <Check size={13} />}
                          </button>
                        );
                      })}
                    </div>
                    {/* "+ Novo grupo" saiu do filtro (07/12/2026): criar/gerenciar fica no painel dos grupos */}
                    <button onClick={() => { fecharPainelFiltros(); setPainelGrupos('ver'); }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 h-10 text-[13px] text-black border-t border-zinc-100 hover:bg-zinc-50"
                      title="Todos os grupos, inclusive concluídos e cancelados">
                      <LayoutGrid size={13} /> Gerenciar grupos{grupos.length > 0 ? ` (${grupos.length})` : ''}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col max-h-[60vh]">
                    <div className="flex items-center gap-2 px-2 py-2 border-b border-zinc-100">
                      <button onClick={() => { setFiltroCampo(null); setFiltroValorBusca(''); }} className="p-1 text-black hover:text-orange-500"><ArrowLeft size={15} /></button>
                      <span className="text-[13px] font-bold text-black">{CAMPOS_FILTRO.find(c => c.key === filtroCampo)?.label}</span>
                    </div>
                    <div className="p-2 border-b border-zinc-100">
                      <input autoFocus={!isMobile} value={filtroValorBusca} onChange={e => setFiltroValorBusca(e.target.value)}
                        placeholder="Buscar..." className="w-full text-[13px] bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-orange-400" />
                    </div>
                    <div className="overflow-y-auto py-1">
                      {(() => {
                        const opcoes = (opcoesPorCampo[filtroCampo] || []).filter(o => o.label.toLowerCase().includes(filtroValorBusca.trim().toLowerCase()));
                        if (opcoes.length === 0) return <div className="px-3 py-6 text-center text-[12px] text-black">Nada encontrado</div>;
                        return opcoes.map(o => {
                          const ativo = temFiltroCampo(filtroCampo!, o.valor);
                          return (
                            <button key={o.valor} onClick={() => alternarFiltro(filtroCampo!, o.valor, o.label)}
                              className={`w-full flex items-center gap-2 px-3 py-2 text-[13px] transition-colors ${ativo ? 'bg-orange-50 text-orange-600 font-semibold' : 'text-black hover:bg-zinc-50'}`}>
                              <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${ativo ? 'bg-orange-600 border-orange-600' : 'border-zinc-300'}`}>
                                {ativo && <Check size={11} className="text-white" />}
                              </span>
                              <span className="flex-1 text-left truncate">{o.label}</span>
                              <span className="text-[10px] font-bold text-black">{o.qtd}</span>
                            </button>
                          );
                        });
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {fimBarra && <div className="shrink-0">{fimBarra}</div>}
        </div>

        {/* Filtros ligados: chips + quantas sobraram + limpar (só aparece quando tem filtro) */}
        {(filtros.length > 0 || filtroData) && (
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            {filtroData && (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 rounded-full pl-2.5 pr-1.5 py-1">
                <span className="text-orange-400 font-bold text-[10px] uppercase">Data</span>
                {new Date(filtroData + 'T12:00:00').toLocaleDateString('pt-BR')}
                <button onClick={() => setFiltroData('')} className="text-orange-400 hover:text-orange-600"><X size={12} /></button>
              </span>
            )}
            {filtros.map(f => {
              const campoLabel = CAMPOS_FILTRO.find(c => c.key === f.campo)?.label || f.campo;
              return (
                <span key={`${f.campo}:${f.valor}`} className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 rounded-full pl-2.5 pr-1.5 py-1">
                  <span className="text-orange-400 font-bold text-[10px] uppercase">{campoLabel}</span>
                  {f.label}
                  <button onClick={() => removerFiltro(f.campo, f.valor)} className="text-orange-400 hover:text-orange-600"><X size={12} /></button>
                </span>
              );
            })}
            <span className="text-[12px] text-zinc-600 ml-1">{resultCount} requisição(ões)</span>
            <button onClick={limparFiltros} className="text-[12px] text-orange-600 hover:underline ml-1">Limpar</button>
          </div>
        )}

        {/* Barra do modo comparação */}
        {modoComparar && (
          <div className="mt-2 flex items-center gap-3 flex-wrap bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
            <span className="text-[13px] font-bold text-amber-800 flex items-center gap-1.5"><ArrowLeftRight size={14} /> Modo comparação</span>
            <span className="text-[12px] text-amber-700">
              {escolhidas.length === 0 ? 'Clique em duas requisições, em qualquer coluna.'
                : escolhidas.length === 1 ? `#${escolhidas[0].id} escolhida — falta a segunda.`
                : `#${escolhidas[0].id} × #${escolhidas[1].id}`}
            </span>
            <div className="ml-auto flex items-center gap-2">
              {escolhidas.length === 2 && (
                <button onClick={() => setComparando([escolhidas[0], escolhidas[1]])} className="text-[11px] font-semibold text-white bg-amber-600 px-2.5 py-1 rounded-full hover:bg-amber-700">Ver lado a lado</button>
              )}
              {escolhidas.length > 0 && (
                <button onClick={() => setEscolhidas([])} className="text-[11px] font-semibold text-black bg-white border border-zinc-200 px-2.5 py-1 rounded-full hover:border-zinc-400">Limpar escolha</button>
              )}
              <button onClick={sairDaComparacao} className="text-black hover:text-orange-500"><X size={14} /></button>
            </div>
          </div>
        )}

        {/* Banner do filtro vindo da atenção/painel */}
        {filtroEspecial && (
          <div className="mt-2 flex items-center gap-3 flex-wrap rq-card" style={{ padding: '10px 14px', ['--c' as any]: '#EA580C' }}>
            <i className="fa-solid fa-filter" style={{ color: '#EA580C' }} />
            <span style={{ fontSize: 14, fontWeight: 500 }}>{filtroEspecial.titulo}</span>
            <span className="rq-rot">{resultCount} requisição(ões) · {brl(filtradas.filter((r: any) => r.status !== 'lixeira').reduce((s: number, r: any) => s + valorReq(r), 0))}</span>
            <button onClick={() => onLimparEspecial?.()} className="rq-btn" style={{ marginLeft: 'auto', height: 32 }}><X size={13} /> Tirar filtro</button>
          </div>
        )}

        {/* Banner do grupo ativo */}
        {grupoAtivo && (
          <div className="mt-2 flex items-center gap-3 flex-wrap bg-orange-50 border border-orange-200 rounded-xl px-4 py-2">
            <span className="text-[13px] font-bold text-orange-700 flex items-center gap-1.5"><FolderOpen size={14} /> {grupoAtivo.nome}</span>
            <span className="text-[11px] text-orange-500">{(grupoAtivo.membros || []).length} requisição(ões) neste grupo</span>
            <div className="ml-auto flex items-center gap-2">
              <button onClick={() => setGrupoHist(grupoAtivo)} className="text-[11px] font-semibold text-black bg-white border border-zinc-200 px-2.5 py-1 rounded-full hover:border-zinc-400">Histórico</button>
              <button onClick={() => mudarStatusGrupo(grupoAtivo.id, 'concluido')} className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full hover:bg-emerald-100">Concluir grupo</button>
              <button onClick={() => mudarStatusGrupo(grupoAtivo.id, 'cancelado')} className="text-[11px] font-semibold text-black bg-white border border-zinc-200 px-2.5 py-1 rounded-full hover:border-orange-300 hover:text-orange-600">Cancelar grupo</button>
              <button onClick={() => setGrupoFiltro(null)} className="text-black hover:text-orange-500"><X size={14} /></button>
            </div>
          </div>
        )}
      </div>

      {/* Painel dos grupos (opção B escolhida pelo José em 16/11/2026): ver, montar, juntar e concluir */}
      {painelGrupos && (
        <div className="fixed inset-0 z-[9200] bg-zinc-50 flex flex-col">
          <div className="bg-orange-600 text-white px-3 sm:px-5 min-h-[56px] flex items-center gap-3">
            <Layers size={18} />
            <span className="text-[16px] font-medium flex-1">Grupos de requisições</span>
            <button type="button" onClick={() => setPainelGrupos(null)} title="Fechar" className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/15"><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4">
            <PainelGrupos layout="cartoes" criarAoAbrir={painelGrupos === 'criar'} onMudou={recarregarGrupos}
              onVerNoQuadro={(id) => { setGrupoFiltro(id); setPainelGrupos(null); }} />
          </div>
        </div>
      )}

      {/* Modal de histórico do grupo */}
      {grupoHist && (
        <div className="fixed inset-0 z-[9100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setGrupoHist(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100">
              <div>
                <h3 className="text-base font-bold text-black flex items-center gap-2"><Layers size={17} /> {grupoHist.nome}</h3>
                <p className="text-[11px] text-black">Histórico do grupo</p>
              </div>
              <button onClick={() => setGrupoHist(null)} className="text-black hover:text-orange-500"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto p-4 flex flex-col gap-2">
              {(!Array.isArray(grupoHist.historico) || grupoHist.historico.length === 0) ? (
                <p className="text-sm text-black text-center py-8">Sem histórico.</p>
              ) : [...grupoHist.historico].reverse().map((h: any, i: number) => (
                <div key={i} className="flex items-start gap-2 border border-zinc-100 rounded-lg px-3 py-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] text-black">
                      <span className="font-semibold">{h.usuario || '—'}</span>{' '}
                      <span className="text-black">{h.acao}</span>
                      {h.req_id ? <span className="text-black"> a requisição <span className="font-semibold text-orange-600">#{h.req_id}</span></span> : null}
                      {h.detalhe ? <span className="text-black"> — {h.detalhe}</span> : null}
                    </div>
                    <div className="text-[10px] text-black">{h.em ? new Date(h.em).toLocaleString('pt-BR') : ''}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* GRADE KANBAN - COLUNAS COM DESIGNER SLIM */}
      {visao === 'kanban' ? (
      <div className="px-3 md:px-6 mt-2">
        {/* CELULAR: seletor de fase por botão (mostra uma fase por vez) */}
        {isMobile && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-3 -mx-3 px-3">
            {colunasVisiveis.map((col) => {
              const doCol = itensDaColuna(col.id);
              const n = doCol.length;
              const totalCol = doCol.reduce((s2: number, r: any) => s2 + valorReq(r), 0);
              const ativo = faseMobile === col.id;
              return (
                <button key={col.id} onClick={() => setFaseMobile(col.id)}
                  className="shrink-0 flex items-center gap-2 h-[38px] px-3.5 rounded-[11px] text-sm border transition-all"
                  style={ativo ? { borderColor: COR_FASE[col.id], background: `color-mix(in srgb, ${COR_FASE[col.id]} 9%, var(--portal-bg-card, #fefefe))`, color: 'var(--portal-text, #0f172a)' } : { borderColor: 'var(--portal-border, #e2e8f0)', background: 'var(--portal-bg-card, #fefefe)', color: 'var(--portal-text, #0f172a)' }}>
                  <span className="w-2 h-2 rounded-full" style={{ background: COR_FASE[col.id] }}></span>
                  {col.titulo}
                  <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: ativo ? COR_FASE[col.id] : '#f1f5f9', color: ativo ? '#fefefe' : '#475569' }}>{n}</span>
                  {ativo && <span className="text-xs text-zinc-600" style={{ fontVariantNumeric: 'tabular-nums' }}>{brl(totalCol)}</span>}
                </button>
              );
            })}
          </div>
        )}
        {(nRecusadas > 0 || verRecusadas) && (
          <div className="flex justify-end -mt-1 mb-2">
            <button onClick={() => { setVerRecusadas((v) => { if (v && faseMobile === 'recusada') setFaseMobile('pedido'); return !v; }); }}
              className={`h-[36px] px-3 rounded-[11px] border text-[13px] flex items-center gap-1.5 ${verRecusadas ? 'border-red-300 bg-red-50 text-red-800' : 'border-zinc-200 bg-white text-zinc-700 hover:border-red-300'}`}>
              <i className={`fa-solid ${verRecusadas ? 'fa-eye-slash' : 'fa-ban'} text-[12px]`} />
              {verRecusadas ? 'Esconder as não autorizadas' : `Não autorizadas (${nRecusadas})`}
            </button>
          </div>
        )}
        {/* No PC as colunas ficam lado a lado; no celular renderiza só a fase escolhida */}
        {/* Colunas esticam pra ocupar a tela inteira (sem teto de largura) */}
        <div className="flex flex-col md:flex-row gap-4 md:overflow-x-auto xl:overflow-x-visible md:snap-x pb-8 scrollbar-hide justify-start">
          {(isMobile ? colunasVisiveis.filter((c) => c.id === faseMobile) : colunasVisiveis).map((col) => {
            const items = itensDaColuna(col.id);
            const finCortado = col.id === 'financeiro' && !mostrarTodasFin;
            const isOver = colunaArrastando === col.id;

            return (
              <div 
                key={col.id} 
                onDragOver={(e) => handleDragOver(e, col.id)}
                onDragLeave={() => setColunaArrastando(null)}
                onDrop={(e) => handleDrop(e, col.id)}
                className={`w-full md:flex-1 md:min-w-[260px] 2xl:min-w-[300px] md:snap-start flex flex-col rounded-2xl transition-all duration-300 border ${
                  isOver ? 'bg-orange-50/50 border-orange-200' : 'bg-transparent border-transparent'
                }`}
              >
                {/* TÍTULO DA FASE: ícone na cor da fase, quantidade e valor.
                    No celular some: a pílula da fase já mostra nome, quantidade e total (07/12/2026). */}
                {!isMobile && <div className="rq-col-cab xl:sticky z-20" style={{ ['--c' as any]: COR_FASE[col.id], flexDirection: 'column', alignItems: 'stretch', top: fixo.topo + fixo.barra, boxShadow: '0 6px 10px -6px rgba(0,0,0,.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <IconeQuadrado icone={col.icone} cor={COR_FASE[col.id]} tamanho={34} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="rq-col-nome">{col.titulo}</div>
                      <div className="rq-col-sub">{items.length} · {brl(items.reduce((s2: number, r: any) => s2 + valorReq(r), 0))}{finCortado ? ' · últimos 30 dias' : ''}</div>
                    </div>
                  </div>
                  {/* "Cobrar NF/Boleto" saiu da coluna (José, 17/11/2026) */}
                </div>}

                {/* ÁREA DOS CARDS — no celular SEM scroll próprio (rola a página inteira);
                    no PC cada coluna tem seu scroll de até 72vh. */}
                <div className="px-1 pb-4 flex-1 md:max-xl:max-h-[72vh] md:max-xl:overflow-y-auto scrollbar-hide">
                  {items.length > 0 ? (
                    <>
                      {priorizarDestaque(items).slice(0, limitesPorColuna[col.id] || CARDS_POR_VEZ).map((req: any) => req._so_titulo ? (
                        <div key={req.id} className="mb-3 rounded-[14px] border border-dashed border-zinc-300 bg-white/70 px-3 py-2.5" title="Campanha privada: só os responsáveis veem os detalhes">
                          <div className="text-[11px] text-zinc-500">#{req.id} · campanha privada</div>
                          <div className="text-[13.5px] font-semibold text-zinc-800">{req.titulo || 'Requisição'}</div>
                        </div>
                      ) : (
                        <CardCapaReq
                          key={req.id}
                          req={req}
                          onUpdate={onUpdate}
                          onPrint={onPrint}
                          dadosCompartilhados={dadosCompartilhados}
                          onCardFechado={onCardFechado}
                          abrirAoMontar={idDestaque != null && String(req.id) === String(idDestaque)}
                          podeEditar={podeEditar}
                          podeMoverFase={podeMoverFase}
                          podeImprimir={podeImprimir}
                          podeExcluir={podeExcluir}
                          grupos={grupos}
                          usuarioAtual={usuarioAtual}
                          onGruposChange={recarregarGrupos}
                          onExpandirGrupo={(id: number) => setGrupoFiltro(id)}
                          modoComparar={modoComparar}
                          escolhidoParaComparar={escolhidas.some((r: any) => String(r.id) === String(req.id))}
                          onEscolherComparar={escolherParaComparar}
                          notaAchada={!!notasAchadas?.has(Number(req.id))}
                          onVerNotaAchada={onVerNotaAchada}
                        />
                      ))}
                      {items.length > (limitesPorColuna[col.id] || CARDS_POR_VEZ) && (
                        <button
                          onClick={() => setLimitesPorColuna(prev => ({ ...prev, [col.id]: (prev[col.id] || CARDS_POR_VEZ) + CARDS_POR_VEZ }))}
                          className="w-full h-[40px] rounded-[11px] border border-dashed border-zinc-300 text-[13px] text-zinc-600 hover:bg-white transition-all"
                        >
                          Carregar mais ({items.length - (limitesPorColuna[col.id] || CARDS_POR_VEZ)} restantes)
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="py-10 border border-dashed border-zinc-300 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-zinc-400">
                      <i className="fa-regular fa-circle-check" style={{ fontSize: 18 }} />
                      <span className="text-[13px]">Nada nesta fase</span>
                    </div>
                  )}
                  {col.id === 'financeiro' && nFinAntigas > 0 && (verConcluidas || finCortado) && (
                    <button onClick={() => setVerConcluidas(v => !v)}
                      className="mt-2 w-full h-[40px] rounded-[11px] border border-zinc-200 bg-white text-[13px] text-zinc-700 hover:border-indigo-300 transition-all">
                      {verConcluidas ? 'Esconder as concluídas antigas' : `Mostrar concluídas antigas (${nFinAntigas})`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      ) : (
      /* MODO LISTA — todas as fases numa tabela só, respeitando os filtros */
      <div className="px-3 md:px-6 mt-2 pb-10">
        <div className="rq-card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="w-full min-w-[920px] text-[13.5px]" style={{ color: 'var(--rq-txt)' }}>
            <thead>
              <tr className="text-left" style={{ background: 'var(--portal-bg-secondary, #f8fafc)', color: 'var(--rq-sec)', fontSize: 12.5 }}>
                <th className="px-3 py-2.5 font-normal">Nº</th>
                <th className="px-3 py-2.5 font-normal">Tipo</th>
                <th className="px-3 py-2.5 font-normal">Título</th>
                <th className="px-3 py-2.5 font-normal">Quem pediu</th>
                <th className="px-3 py-2.5 font-normal">Fornecedor</th>
                <th className="px-3 py-2.5 font-normal">Data</th>
                <th className="px-3 py-2.5 font-normal text-right">Valor</th>
                <th className="px-3 py-2.5 font-normal">Fase</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const idsFase = colunas.map(c => c.id);
                const base = filtradas.filter((r: any) => idsFase.includes(r.status) && (mostrarTodasFin || !finAntiga(r)));
                const linhas = ordem === 'maior' ? base.sort((a: any, b: any) => valorReq(b) - valorReq(a))
                  : ordem === 'menor' ? base.sort((a: any, b: any) => valorReq(a) - valorReq(b))
                  : ordem === 'antigas' ? base.sort((a: any, b: any) => Number(a.id) - Number(b.id))
                  : base.sort((a: any, b: any) => Number(b.id) - Number(a.id));
                if (linhas.length === 0) return (
                  <tr><td colSpan={8} className="px-3 py-12 text-center" style={{ color: 'var(--rq-apag)' }}>Nenhuma requisição no filtro.</td></tr>
                );
                const hoje = new Date();
                return linhas.map((r: any) => {
                  const col = colunas.find(c => c.id === r.status);
                  const v = visualTipo(r.tipo);
                  const dias = diasAberta(r, hoje);
                  return (
                    <tr key={r.id} onClick={() => { if (!r._so_titulo) setReqAbertaLista(r); }} title={r._so_titulo ? 'Campanha privada: só os responsáveis veem os detalhes' : undefined} className={`${r._so_titulo ? 'cursor-default' : 'cursor-pointer'} transition-colors hover:bg-orange-50/50`} style={{ borderTop: '1px solid var(--rq-borda)' }}>
                      <td className="px-3 py-2.5" style={{ fontVariantNumeric: 'tabular-nums', color: v.cor }}>{r.id}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap"><i className={`fa-solid ${v.icone}`} style={{ color: v.cor, marginRight: 7, fontSize: 12 }} />{normalizarTipo(r.tipo)}</td>
                      <td className="px-3 py-2.5 max-w-[360px] truncate">{r.titulo}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{nomeSolicitante(r.solicitante) || r.criado_por || '—'}</td>
                      <td className="px-3 py-2.5 max-w-[200px] truncate">{r.fornecedor || <span style={{ color: 'var(--rq-apag)' }}>—</span>}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {r.data ? new Date(r.data + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                        {dias != null && dias > 7 && <span style={{ marginLeft: 6, fontSize: 11.5, color: dias > 30 ? '#DC2626' : '#D97706' }}>· {dias} dias</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>{brl(valorReq(r))}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="rq-pilula" style={{ ['--c' as any]: COR_FASE[r.status] || '#64748B' }}>{col?.titulo || r.status}</span>
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        </div>
        {nFinAntigas > 0 && (verConcluidas || !mostrarTodasFin) && (
          <button onClick={() => setVerConcluidas(v => !v)}
            className="mt-2 w-full h-[40px] rounded-[11px] border border-zinc-200 bg-white text-[13px] text-zinc-700 hover:border-indigo-300 transition-all">
            {verConcluidas ? 'Esconder as concluídas antigas (financeiro há mais de 30 dias)' : `Mostrar concluídas antigas (${nFinAntigas} no financeiro há mais de 30 dias)`}
          </button>
        )}
      </div>
      )}

      {/* Requisição aberta a partir do modo lista */}
      {reqAbertaLista && (
        <CardReq
          req={reqAbertaLista}
          onUpdate={podeEditar ? onUpdate : () => {}}
          onPrint={onPrint}
          dadosCompartilhados={dadosCompartilhados}
          aberto={true}
          onFechar={() => { const id = reqAbertaLista.id; setReqAbertaLista(null); onCardFechado?.(id); }}
          podeEditar={podeEditar}
          podeExcluir={podeExcluir}
          podeMoverFase={podeMoverFase}
          grupos={grupos}
          usuarioAtual={usuarioAtual}
          onGruposChange={recarregarGrupos}
          onExpandirGrupo={(id: number) => setGrupoFiltro(id)}
        />
      )}

      {comparando && (
        <CompararReqs
          a={comparando[0]}
          b={comparando[1]}
          dadosCompartilhados={dadosCompartilhados}
          onFechar={() => setComparando(null)}
          onTrocar={() => { setComparando(null); setEscolhidas([]); }}
        />
      )}
    </div>
  );
}