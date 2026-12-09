'use client';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useMarcarCaso } from '@/lib/uso/caso';
import { useRascunho } from '@/lib/rascunho/useRascunho';
import AvisoRascunho from '@/components/rascunho/AvisoRascunho';
import { supabase } from '@/lib/supabase';
import {
  FileText, Calendar, Layers, UserCircle,
  Truck, DollarSign, Tag, ClipboardList,
  Paperclip, X, Printer, Camera,
  Store, ArrowRight, Gauge,
  Receipt, Eye, ExternalLink, Car,
  Plus, CheckCheck, Building2, User, Cpu,
  Package, CreditCard, Upload, Check, Lock, ShieldCheck, ShieldAlert, Clock, FolderOpen, Link2, ChevronDown, Send, Star, ShoppingCart, Trash2, AlertOctagon
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import { useIsMobile } from '@/hooks/useIsMobile';
import { checklistReq, proximoPasso } from '@/lib/requisicoes/pendencia';
import { COR_FASE, ROTULO_FASE } from '@/lib/requisicoes/inteligencia';
import { isValorAlto, buscarAutorizacaoAtiva, criarPedidoPermissao, consumirAutorizacao, parseValorBR, LIMITE_BLOQUEIO, type Autorizacao } from '@/lib/requisicoes/autorizacao';
import HistoricoModal from './HistoricoModal';
import TicketsDaReq from './TicketsDaReq';
import CustoDeEventoReq from './CustoDeEventoReq';
import DescontoTecnicoReq from './DescontoTecnicoReq';
import RecorteAnexo from './RecorteAnexo';
import DialogoImprimirReq from './DialogoImprimirReq';
import OcorrenciaFuncionarioModal from '@/components/ocorrencias/OcorrenciaFuncionarioModal';
import LeituraNota from './LeituraNota';
import { anexosNoDrive as anexosNoDriveDe, getUrlAnexo, CAMPOS_NF } from '@/lib/requisicoes/anexos';
import { formatarLitros, formatarHodometro, mascaraDinheiro, SETORES_REQ, TIPOS_REQ } from '@/lib/requisicoes/campos';
import { prontaParaFinanceiro, presaNaAutorizacao, CAMPOS_COMPROVANTE } from '@/lib/requisicoes/lembretes';
import AutorizacaoReq from './AutorizacaoReq';
import { buscarContaDaReq, criarContaDaRequisicao, type ContaExistente } from '@/lib/financeiro/conta-da-requisicao';
import { notificarAdminsClient } from '@/hooks/useNotificarAdmins';
import { fetchAuth } from '@/lib/auth/client';
import CobrancaRequisicao from '@/components/pos/CobrancaRequisicao';
import EscolherCotacaoComprada from './EscolherCotacaoComprada';
import ReqsDoGrupo from './ReqsDoGrupo';
import FornecedorBusca from './FornecedorBusca';
import CampoLink, { LinkClicavel, linksDoTexto, linkComDominio } from './CampoLink';
import { useAuditLog } from '@/hooks/useAuditLog';
import { removerCotacaoShift, precisaMarcarComprada, linkSeguro, erroColunaFaltando, semColunasNovas, type Cotacao } from '@/lib/requisicoes/cotacoes';

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxyIatVqhjdeBeo4PYNWr992vCsPpvEEjOxabWB7mz5JRJ7BroxnvR8CRIcXIgTfLSm/exec';
// Tipo e Setor: mesma lista e ordem do criar (lib/requisicoes/campos, 07/12/2026)
const DEPARTAMENTOS = SETORES_REQ;

const formatarMoeda = mascaraDinheiro; // máscara de dinheiro enquanto digita (lib/requisicoes/campos.ts)

function parseMoeda(valorFmt: string): string {
  if (!valorFmt) return '';
  return valorFmt.replace(/\./g, '').replace(',', '.');
}

export default function CardReq({ req, onUpdate: onUpdateProp, onPrint, dadosCompartilhados, aberto = false, onFechar, podeEditar = true, podeExcluir = false, podeMoverFase = false, grupos = [], usuarioAtual = '', onGruposChange, onExpandirGrupo, arquivosSoltos = null, onArquivosRecebidos }: { req: any, onUpdate: any, onPrint: any, dadosCompartilhados?: any, aberto?: boolean, onFechar?: () => void, podeEditar?: boolean, podeExcluir?: boolean, podeMoverFase?: boolean, grupos?: any[], usuarioAtual?: string, onGruposChange?: () => void, onExpandirGrupo?: (id: number) => void, arquivosSoltos?: File[] | null, onArquivosRecebidos?: () => void }) {
  const [modalAberto, setModalAberto] = useState(aberto);
  // "Salvando… / Salvo / Não salvou" (07/12/2026): o detalhe grava sozinho ao sair de cada campo
  const [estadoSalvo, setEstadoSalvo] = useState<'idle' | 'salvando' | 'salvo' | 'erro'>('idle');
  const gravandoRef = useRef(0);
  const onUpdate = useCallback((id: any, dados: any, opcoes?: any) => {
    gravandoRef.current += 1; setEstadoSalvo('salvando');
    return Promise.resolve(onUpdateProp(id, dados, opcoes))
      .then((ok: unknown) => ok !== false, () => false)
      .then((ok: boolean) => { gravandoRef.current -= 1; if (!ok) setEstadoSalvo('erro'); else if (gravandoRef.current === 0) setEstadoSalvo((e) => (e === 'erro' ? e : 'salvo')); return ok; });
  }, [onUpdateProp]);
  // Monitor de uso: avisa a jornada qual requisição está aberta (só hashes ficam no navegador).
  useMarcarCaso(modalAberto ? { req: req.id, os: req.ordem_servico, doc: req.cliente_cnpj, chassi: req.chassis } : null);

  // Sinaliza pro resto da página que um card está aberto — os botões flutuantes
  // (Nova Requisição e Painel do Dev) somem pra não ficar por cima do modal.
  useEffect(() => {
    if (!modalAberto) return;
    document.body.setAttribute('data-req-modal', '1');
    return () => { document.body.removeAttribute('data-req-modal'); };
  }, [modalAberto]);
  const [modalCotacaoAberto, setModalCotacaoAberto] = useState(false);
  const [histAberto, setHistAberto] = useState(false);
  const [ocorrenciaAberta, setOcorrenciaAberta] = useState(false); // ocorrência para qualquer funcionário (08/12/2026)

  // ── Bloqueio de valor alto (precisa de permissão de Dev) ──
  const { userProfile } = useAuth();
  const { isDev, pode, temAcesso } = usePermissoes(userProfile?.id);
  const isMobile = useIsMobile();
  const [autoriz, setAutoriz] = useState<Autorizacao | null>(null);
  const [pedirOpen, setPedirOpen] = useState(false);
  const [motivoPedido, setMotivoPedido] = useState('');
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const valorAlto = isValorAlto(req);
  // Autorização do Diretor (R$ 200+, 17/11/2026 — sql/autorizacoes-requisicao.sql): esperando ou recusada = só ver e anexar.
  // Quem entra nesse fluxo sai da trava antiga de R$ 500 (uma alteração por vez).
  const autSt: string | null = req.autorizacao_status || null;
  const travadaAut = autSt === 'aguardando' || autSt === 'recusada';
  // Sem autorização não anexa NADA (José, 25/11/2026): nem nota, nem recibo, nem boleto.
  // "Falta pedir" ainda edita os campos (o pedido exige o cartão completo), mas não anexa.
  const semAutorizacao = autSt === 'falta_pedir' || travadaAut;
  const MSG_SEM_AUT = autSt === 'falta_pedir'
    ? 'Esta requisição precisa da autorização do Diretor. Peça a autorização primeiro: depois de autorizada dá para anexar.'
    : autSt === 'aguardando'
      ? 'Esperando a autorização do Diretor: enquanto isso não dá para anexar nem alterar.'
      : 'Requisição NÃO autorizada: não dá para anexar. Corrija o valor ou peça a autorização de novo.';
  const bloqueada = valorAlto && !isDev && !autoriz && !autSt;
  // Valor acabou de chegar ao limite (o banco virou para "falta_pedir") com o cartão aberto → abre a janela
  // "pedir já ou terminar de preencher antes" (José, 18/11/2026). Só na virada, não ao abrir um cartão que já estava assim.
  const [autVisto, setAutVisto] = useState(autSt);
  const [avisoAut, setAvisoAut] = useState(false);
  if (autSt !== autVisto) {
    setAutVisto(autSt);
    setAvisoAut(autSt === 'falta_pedir' && modalAberto);
  }

  useEffect(() => {
    if (!valorAlto || isDev) { setAutoriz(null); return; }
    let ativo = true;
    buscarAutorizacaoAtiva(req.id).then(a => { if (ativo) setAutoriz(a); });
    return () => { ativo = false; };
  }, [req.id, valorAlto, isDev]);
  const [localData, setLocalData] = useState(() => ({
    ...req,
    quem_ferramenta: req.quem_ferramenta || req.ferramenta_quem || ""
  }));
  const [cotacaoData, setCotacaoData] = useState<any>({});
  // Link da cotação → produto, preço e loja preenchidos sozinhos (só os campos vazios; José, 17/11/2026)
  const [avisoLink, setAvisoLink] = useState<Record<number, { txt: string; ok: boolean }>>({});
  const lidoLink = useRef<Record<number, string>>({});
  const timerLink = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const lerLinkCotacao = useCallback((idx: number, url: string) => {
    clearTimeout(timerLink.current[idx]);
    const ok = linkComDominio(url);
    if (!ok || lidoLink.current[idx] === ok) return;
    timerLink.current[idx] = setTimeout(async () => {
      lidoLink.current[idx] = ok;
      setAvisoLink((m) => ({ ...m, [idx]: { txt: 'Lendo o link…', ok: true } }));
      try {
        const r = await fetchAuth(`/api/requisicoes/ler-link?url=${encodeURIComponent(ok)}`);
        const d = await r.json().catch(() => ({}));
        if (!d.produto && !d.preco) { setAvisoLink((m) => ({ ...m, [idx]: { txt: d.error || 'Não achei produto nem preço nessa página — preencha à mão.', ok: false } })); return; }
        const preencheu: string[] = [];
        setCotacaoData((c: any) => {
          const n = { ...c };
          if (!String(c[`servico_material${idx}`] || '').trim() && d.produto) { n[`servico_material${idx}`] = String(d.produto).toUpperCase().slice(0, 200); preencheu.push('produto'); }
          if (!String(c[`valor${idx}`] || '').trim() && d.preco) { n[`valor${idx}`] = Number(d.preco).toFixed(2).replace('.', ','); preencheu.push('preço'); }
          if (!String(c[`fornecedor${idx}`] || '').trim() && d.fornecedor) { n[`fornecedor${idx}`] = String(d.fornecedor).slice(0, 120); preencheu.push('loja'); }
          return n;
        });
        setTimeout(() => setAvisoLink((m) => ({ ...m, [idx]: {
          txt: preencheu.length ? `Preenchi pelo link: ${preencheu.join(', ')}. Confira antes de salvar.` : `Achei no link: ${[d.produto, d.preco ? 'R$ ' + Number(d.preco).toFixed(2).replace('.', ',') : '', d.fornecedor].filter(Boolean).join(' · ')} (os campos já estavam preenchidos).`,
          ok: true,
        } })), 0);
      } catch { setAvisoLink((m) => ({ ...m, [idx]: { txt: 'Não consegui ler o link — preencha à mão.', ok: false } })); }
    }, 500);
  }, []);
  const [cotacaoCarregada, setCotacaoCarregada] = useState(false);
  const [fornecedoresVisiveis, setFornecedoresVisiveis] = useState(1);
  const [userEmail, setUserEmail] = useState('');
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadOk, setUploadOk] = useState<string | null>(null);
  // acabou de anexar uma nota: o bloco "Ler a nota" lê sozinho
  const [gatilhoNota, setGatilhoNota] = useState<{ campo: string; em: number } | null>(null);
  const [ordensAbertas, setOrdensAbertas] = useState<any[]>([]);
  const [osBusca, setOsBusca] = useState('');
  const [osDropdownOpen, setOsDropdownOpen] = useState(false);
  const osDropdownRef = useRef<HTMLDivElement>(null);
  const [fornBusca, setFornBusca] = useState('');
  const [fornDropdownOpen, setFornDropdownOpen] = useState(false);
  const fornDropdownRef = useRef<HTMLDivElement>(null);
  const [cliBusca, setCliBusca] = useState('');
  const [cliDropdownOpen, setCliDropdownOpen] = useState(false);
  const [cliResultados, setCliResultados] = useState<{ cnpj_cpf: string; nome_fantasia: string; razao_social: string; cidade: string }[]>([]);
  const cliDropdownRef = useRef<HTMLDivElement>(null);
  const [projBusca, setProjBusca] = useState('');
  const [projDropdownOpen, setProjDropdownOpen] = useState(false);
  const [projResultados, setProjResultados] = useState<{ codigo: number; nome: string; empresa: string }[]>([]);
  const projDropdownRef = useRef<HTMLDivElement>(null);
  const [solBusca, setSolBusca] = useState('');
  const [solDropdownOpen, setSolDropdownOpen] = useState(false);
  const solDropdownRef = useRef<HTMLDivElement>(null);

  // Campos monetários formatados
  const [valorDespesaFmt, setValorDespesaFmt] = useState(() => {
    const v = req.valor_despeza;
    if (!v) return '';
    const n = parseValorBR(v); // "1.550,00" e "1550.00" (antes o 1.550,00 virava 1,55)
    return isNaN(n) ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });
  const [valorCobradoFmt, setValorCobradoFmt] = useState(() => {
    const v = req.valor_cobrado_cliente;
    if (!v) return '';
    const n = parseValorBR(v);
    return isNaN(n) ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });

  const fornecedoresBanco = dadosCompartilhados?.fornecedores || [];
  const usuariosBanco = dadosCompartilhados?.usuarios || [];
  const veiculosBanco = dadosCompartilhados?.veiculos || [];

  const nomeExibicao = useMemo(() => {
    if (req.solicitante && req.solicitante.includes('@')) {
      const usuario = usuariosBanco.find((u: any) => u.email === req.solicitante.trim());
      return usuario?.nome || req.solicitante;
    }
    return req.solicitante;
  }, [req.solicitante, usuariosBanco]);

  const veiculoExibicao = useMemo(() => {
    if (req.veiculo && !isNaN(req.veiculo) && String(req.veiculo).length < 5) {
      const vei = veiculosBanco.find((v: any) => String(v.IdPlaca) === String(req.veiculo));
      return vei?.NumPlaca || req.veiculo;
    }
    return req.veiculo;
  }, [req.veiculo, veiculosBanco]);

  const veioDoApp = req.obs?.includes('[APPSHEET_ID:');

  useEffect(() => {
    if (!modalAberto || userEmail) return;
    supabase.auth.getUser().then(({ data: { user }, error }) => {
      if (!error && user?.email) setUserEmail(user.email);
    }).catch(() => {});
  }, [modalAberto, userEmail]);

  useEffect(() => {
    if (!modalAberto || ordensAbertas.length > 0) return;
    supabase.from('Ordem_Servico').select('Id_Ordem, Os_Cliente, Cnpj_Cliente, Os_Tecnico, Status, Projeto')
      .not('Status', 'in', '("Concluída","Cancelada")')
      .order('Id_Ordem', { ascending: false })
      .then(({ data }) => { if (data) setOrdensAbertas(data); });
  }, [modalAberto, ordensAbertas.length]);

  // Escolheu a O.S. → puxa da ordem o CHASSIS e o HORÍMETRO que o técnico já
  // registrou (Ordem_Servico_Tecnicos; fallback do chassis: campo Projeto da OS).
  const puxarDadosOS = async (o: any) => {
    try {
      const { data } = await supabase
        .from('Ordem_Servico_Tecnicos')
        .select('IdOs, Status, Chassis, Horimetro')
        .eq('Ordem_Servico', o.Id_Ordem);
      const lista = [...(data || [])].sort((a: any, b: any) => Number(b.IdOs || 0) - Number(a.IdOs || 0));
      const tec = lista.find((t: any) => String(t.Status || '').toLowerCase() === 'enviado') || lista[0] || null;
      const chassis = String(tec?.Chassis || o.Projeto || '').toUpperCase().trim();
      const horimetro = String(tec?.Horimetro || '').trim();
      if (chassis) persist('Chassis_Modelo', chassis);
      if (horimetro) persist('hodometro', formatarHodometro(horimetro));
    } catch { /* sem dados do técnico — segue manual */ }
  };

  useEffect(() => {
    if (req.fornecedor && !fornBusca) setFornBusca(req.fornecedor);
  }, [req.fornecedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (osDropdownRef.current && !osDropdownRef.current.contains(e.target as Node)) setOsDropdownOpen(false);
      if (fornDropdownRef.current && !fornDropdownRef.current.contains(e.target as Node)) setFornDropdownOpen(false);
      if (cliDropdownRef.current && !cliDropdownRef.current.contains(e.target as Node)) setCliDropdownOpen(false);
      if (projDropdownRef.current && !projDropdownRef.current.contains(e.target as Node)) setProjDropdownOpen(false);
      if (solDropdownRef.current && !solDropdownRef.current.contains(e.target as Node)) setSolDropdownOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (cliBusca.trim().length < 2) { setCliResultados([]); return; }
    const timer = setTimeout(async () => {
      const termo = cliBusca.trim();
      const { data } = await supabase
        .from('portal_nt_clientes_PRINCIPAL')
        .select('cnpj_cpf, nome_fantasia, razao_social, cidade')
        .or(`nome_fantasia.ilike.%${termo}%,razao_social.ilike.%${termo}%,cnpj_cpf.ilike.%${termo}%`)
        .limit(20);
      const seen = new Set<string>();
      setCliResultados((data || []).filter(c => {
        if (!c.cnpj_cpf || seen.has(c.cnpj_cpf)) return false;
        seen.add(c.cnpj_cpf);
        return true;
      }));
    }, 300);
    return () => clearTimeout(timer);
  }, [cliBusca]);

  useEffect(() => {
    if (projBusca.trim().length < 2) { setProjResultados([]); return; }
    const timer = setTimeout(async () => {
      const termo = projBusca.trim();
      const { data } = await supabase
        .from('portal_nt_projetos_PRINCIPAL')
        .select('codigo, nome, empresa')
        .ilike('nome', `%${termo}%`)
        .limit(15);
      setProjResultados(data || []);
    }, 300);
    return () => clearTimeout(timer);
  }, [projBusca]);

  useEffect(() => {
    setLocalData((prev: any) => ({
      ...prev,
      ...req,
      solicitante: nomeExibicao || req.solicitante,
      quem_ferramenta: req.quem_ferramenta || req.ferramenta_quem || prev.quem_ferramenta || ""
    }));
  }, [req.id, req.status, req.fornecedor, req.valor_despeza, req.numero_nota, req.foto_nf, req.boleto_fornecedor, req.recibo_fornecedor, nomeExibicao]);

  useEffect(() => {
    if (!modalAberto && !modalCotacaoAberto) return;
    if (cotacaoCarregada) return;
    supabase.from('req_cotacao').select('*').eq('id', req.id).maybeSingle().then(({ data }) => {
      if (data) {
        setCotacaoData(data);
        cotacaoSalvaRef.current = JSON.stringify(data);
        let count = 1;
        for (let i = 2; i <= 5; i++) {
          if (data[`fornecedor${i}`]) count = i;
        }
        setFornecedoresVisiveis(count);
      }
      if (!data) cotacaoSalvaRef.current = JSON.stringify({});
      setCotacaoCarregada(true);
    });
  }, [modalAberto, modalCotacaoAberto, cotacaoCarregada, req.id]);

  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  useEffect(() => {
    if (req.status === 'financeiro' && !req.enviado_financeiro_data) {
      const agora = new Date().toISOString();
      setLocalData((prev: any) => ({ ...prev, enviado_financeiro_data: agora }));
      onUpdateRef.current(req.id, { enviado_financeiro_data: agora });
    }
  }, [req.status, req.enviado_financeiro_data, req.id]);

  // ── Conta a pagar no financeiro (rascunho em finan_pagar, revisão no painel) ──
  const podeCriarConta = pode('financeiro', 'criar_lancamento');
  const [contaFin, setContaFin] = useState<ContaExistente | null>(null);
  const [criandoConta, setCriandoConta] = useState(false);
  const [erroConta, setErroConta] = useState('');

  useEffect(() => {
    if (!modalAberto || req.status !== 'financeiro' || !podeCriarConta) return;
    let ativo = true;
    buscarContaDaReq(req.id).then(c => { if (ativo) setContaFin(c); });
    return () => { ativo = false; };
  }, [modalAberto, req.status, req.id, podeCriarConta]);

  const enviarContaPagar = useCallback(async () => {
    setCriandoConta(true);
    setErroConta('');
    try {
      const r = await criarContaDaRequisicao({ reqId: req.id, criadoPor: userProfile?.nome });
      if (r.jaExiste) { setContaFin(r.jaExiste); return; }
      if (r.conta) {
        setContaFin({ id: r.conta.id, fornecedor: req.fornecedor || null, valor: null, status_envio: 'rascunho', omie_cod_lancamento: null });
        notificarAdminsClient(
          'financeiro',
          `${userProfile?.nome || 'Usuário'} enviou conta a pagar da Req #${req.id}`,
          `Rascunho criado${r.reqsIncluidas.length > 1 ? ` com ${r.reqsIncluidas.length} requisições da mesma nota` : ''} — revisar e enviar ao Omie`,
          `/financeiro/home-financeiro?id=${r.conta.id}&tipo=pagar`,
        );
        window.open(`/financeiro/home-financeiro?id=${r.conta.id}&tipo=pagar`, '_blank');
      }
    } catch (e: any) {
      setErroConta(e?.message || 'Erro ao criar a conta a pagar.');
    } finally {
      setCriandoConta(false);
    }
  }, [req.id, req.fornecedor, userProfile?.nome]);

  const persist = useCallback((name: string, value: any) => {
    // Requisição de valor alto bloqueada: abre o pedido de permissão em vez de gravar
    if (bloqueada) { setPedirOpen(true); return; }
    // anexo (pôr ou tirar) sem autorização: trancado
    const ehAnexo = (CAMPOS_COMPROVANTE as readonly string[]).includes(name) || name === 'boleto_fornecedor';
    if (semAutorizacao && ehAnexo) { alert(MSG_SEM_AUT); return; }
    if (travadaAut) {
      const livre = name === 'autorizacao_motivo' || (autSt === 'recusada' && name === 'valor_despeza');
      if (!livre) { alert(MSG_SEM_AUT); return; }
    }
    setLocalData((prev: any) => {
      if (prev[name] === value) return prev;
      return { ...prev, [name]: value };
    });
    if (req[name] === value) return;
    onUpdate(req.id, { [name]: value });
    // Permissão concedida vale para UMA alteração: consome e volta a bloquear
    if (autoriz && valorAlto && !isDev) {
      consumirAutorizacao(autoriz.id);
      setAutoriz(null);
    }
  }, [req.id, req, onUpdate, bloqueada, autoriz, valorAlto, isDev, travadaAut, autSt, semAutorizacao, MSG_SEM_AUT]);

  const enviarPedidoPermissao = useCallback(async () => {
    const motivo = motivoPedido.trim();
    if (!motivo) return;
    setEnviandoPedido(true);
    try {
      await criarPedidoPermissao({ requisicaoId: req.id, solicitanteId: userProfile?.id, solicitanteNome: userProfile?.nome, motivo });
      const { data: devs } = await supabase.from('portal_permissoes').select('user_id').eq('is_dev', true);
      if (devs && devs.length) {
        await supabase.from('portal_notificacoes').insert(devs.map((d: any) => ({
          user_id: d.user_id, tipo: 'requisicao',
          titulo: `${userProfile?.nome || 'Alguém'} pediu permissão p/ alterar a Req #${req.id}`,
          descricao: motivo, link: '/requisicoes',
        })));
      }
    } catch (e) { console.error('Erro ao pedir permissão', e); }
    setEnviandoPedido(false);
    setPedirOpen(false);
    setMotivoPedido('');
    alert('Pedido enviado! Um Dev vai analisar.');
  }, [motivoPedido, req.id, userProfile?.id, userProfile?.nome]);

  const setField = useCallback((name: string, value: any) => {
    setLocalData((prev: any) => ({ ...prev, [name]: value }));
  }, []);

  // Última versão do mapa — pro upload do anexo (assíncrono) não sobrescrever
  // o que a pessoa digitou na observação enquanto o arquivo subia.
  const cotacaoRef = useRef<any>({});
  cotacaoRef.current = cotacaoData;

  // Grava o mapa; sem a migration sql/req-cotacao-escolhas.sql (link/indicada/comprada)
  // tenta de novo sem as colunas novas e avisa uma vez.
  const avisouMigracaoCot = useRef(false);
  const gravarCotacao = async (dados: Cotacao) => {
    let { error } = await supabase.from('req_cotacao').upsert(dados);
    if (error && erroColunaFaltando(error)) {
      ({ error } = await supabase.from('req_cotacao').upsert(semColunasNovas(dados)));
      if (!error && !avisouMigracaoCot.current) {
        avisouMigracaoCot.current = true;
        alert('Salvo, mas link, indicada e comprada ainda não ficam gravados: falta aplicar a migration sql/req-cotacao-escolhas.sql.');
      }
    }
    return { error };
  };

  const removerCotacao = (idx: number) => {
    if (confirm(`Remover o Fornecedor ${idx} e reorganizar a lista?`)) {
      const newData = removerCotacaoShift(cotacaoData, idx);
      setCotacaoData(newData);
      setFornecedoresVisiveis(prev => Math.max(1, prev - 1));
      gravarCotacao({ ...newData, id: req.id });
    }
  };

  // Indicada (quem monta o mapa) e Comprada (quem lança a nota): grava na hora,
  // com quem marcou e quando. Clicar de novo na mesma desmarca. (12/11/2026)
  const { log: logAudit } = useAuditLog();
  const marcarCotacao = async (tipo: 'indicada' | 'comprada', idx: number | null) => {
    const atualCot = cotacaoRef.current || {};
    const numero = idx && Number(atualCot[tipo]) === idx ? null : idx;
    const novo = {
      ...atualCot, id: req.id,
      [tipo]: numero,
      [`${tipo}_por`]: numero ? (userProfile?.nome || userEmail || null) : null,
      [`${tipo}_em`]: numero ? new Date().toISOString() : null,
    };
    setCotacaoData(novo);
    const { error } = await gravarCotacao(novo);
    if (error) { alert('Erro ao marcar a cotação: ' + error.message); return; }
    if (cotacaoSalvaRef.current) {
      // a marca não deve aparecer como "rascunho não salvo"
      try {
        const salvo = JSON.parse(cotacaoSalvaRef.current);
        cotacaoSalvaRef.current = JSON.stringify({ ...salvo, [tipo]: novo[tipo], [`${tipo}_por`]: novo[`${tipo}_por`], [`${tipo}_em`]: novo[`${tipo}_em`] });
      } catch { /* ignore */ }
    }
    logAudit({
      sistema: 'requisicoes', acao: tipo === 'indicada' ? 'cotacao_indicada' : 'cotacao_comprada',
      entidade: 'requisicao', entidade_id: String(req.id), entidade_label: req.titulo || `Req #${req.id}`,
      detalhes: { numero, fornecedor: numero ? atualCot[`fornecedor${numero}`] || null : null },
    });
  };
  const [escolherComprada, setEscolherComprada] = useState(false);

  // "Aprovar compra": grava quem está logado (pela rota, nunca pelo navegador).
  const podeAprovarCompra = pode('requisicoes', 'aprovar_compra');
  const [aprovando, setAprovando] = useState(false);
  const aprovarCompra = async (acao: 'aprovar' | 'retirar') => {
    if (acao === 'retirar' && !confirm('Retirar a aprovação desta compra?')) return;
    setAprovando(true);
    try {
      const r = await fetchAuth(`/api/requisicoes/${req.id}/aprovar-compra`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { alert(j.error || j.erro || 'Não consegui gravar a aprovação.'); return; }
      const campos = { compra_aprovada_por: j.compra_aprovada_por ?? null, compra_aprovada_email: j.compra_aprovada_email ?? null, compra_aprovada_em: j.compra_aprovada_em ?? null };
      setLocalData((prev: typeof localData) => ({ ...prev, ...campos }));
      onUpdateRef.current?.(req.id, campos, { soLocal: true });
    } finally {
      setAprovando(false);
    }
  };

  // Rascunho do Mapa de Cotações: os valores só vão pro banco no "Salvar"; até
  // lá ficam guardados no navegador (fechar o mapa, recarregar ou o portal
  // atualizar não perde nada). (07/10/2026)
  const cotacaoSalvaRef = useRef<string | null>(null);
  const rascunhoCotacao = useRascunho<Record<string, unknown>>(`req-cotacao:${req.id}`, cotacaoData, {
    ativo: cotacaoCarregada,
    vazio: (d) => cotacaoSalvaRef.current === null || JSON.stringify(d) === cotacaoSalvaRef.current,
    restaurar: (d) => {
      setCotacaoData(d);
      let count = 1;
      for (let i = 2; i <= 5; i++) if (d[`fornecedor${i}`]) count = i;
      setFornecedoresVisiveis((v: number) => Math.max(v, count));
    },
  });

  const salvarCotacao = async () => {
    const { error } = await gravarCotacao({ ...cotacaoData, id: req.id });
    if (!error) { cotacaoSalvaRef.current = JSON.stringify(cotacaoData); rascunhoCotacao.limpar(); alert("Mapa de Cotação atualizado!"); }
    else alert('Erro ao salvar o mapa: ' + error.message);
  };

  // Anexo POR COTAÇÃO (print/PDF do orçamento do fornecedor N). Sobe pro mesmo
  // bucket `requisicoes` e PERSISTE na hora (como o checkbox "No PDF") — não
  // depende do "Salvar", pra não perder o arquivo se a pessoa fechar o modal.
  const enviarAnexoCotacao = async (file: File, idx: number) => {
    const chave = `cotacao${idx}`;
    setUploading(chave);
    setUploadOk(null);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${req.id}-${chave}-${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('requisicoes').upload(filePath, file);
      if (uploadError) throw uploadError;
      const novo = { ...cotacaoRef.current, id: req.id, [`anexo${idx}`]: filePath };
      setCotacaoData(novo);
      const { error } = await gravarCotacao(novo);
      if (error) throw error;
      setUploadOk(chave);
      setTimeout(() => setUploadOk(null), 2000);
    } catch (error: any) {
      alert('Erro ao anexar na cotação: ' + error.message);
    } finally {
      setUploading(null);
    }
  };

  const removerAnexoCotacao = async (idx: number) => {
    if (!confirm(`Remover o anexo do Fornecedor ${idx}?`)) return;
    const novo = { ...cotacaoRef.current, id: req.id, [`anexo${idx}`]: null };
    setCotacaoData(novo);
    const { error } = await gravarCotacao(novo);
    if (error) alert('Erro ao remover o anexo: ' + error.message);
  };

  const handleFileCotacao = (e: React.ChangeEvent<HTMLInputElement>, idx: number) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Imagem passa pelo mesmo recorte dos outros anexos; PDF sobe direto.
    if (file.type.startsWith('image/')) { setRecorte({ arquivo: file, label: `Cotação ${idx}`, aoConfirmar: (f) => enviarAnexoCotacao(f, idx) }); return; }
    enviarAnexoCotacao(file, idx);
  };

  const abrirArquivoDrive = (caminho: string) => {
    const nomeArquivo = caminho.replace('SupaAtualizarReq_Images/', '');
    const novaAba = window.open('about:blank', '_blank');
    const callbackName = `_driveCb${Date.now()}`;
    (window as any)[callbackName] = (data: any) => {
      if (data.url && novaAba) { novaAba.location.href = data.url; }
      else { novaAba?.close(); alert('Arquivo não encontrado no Google Drive'); }
      delete (window as any)[callbackName]; script.remove();
    };
    const script = document.createElement('script');
    script.src = `${APPS_SCRIPT_URL}?name=${encodeURIComponent(nomeArquivo)}&callback=${callbackName}`;
    script.onerror = () => { novaAba?.close(); alert('Erro ao buscar arquivo no Google Drive'); delete (window as any)[callbackName]; script.remove(); };
    document.body.appendChild(script);
  };

  // Anexo de imagem passa OBRIGATORIAMENTE pelo recorte antes de subir — as
  // fotos vinham com mesa e chão em volta do papel. PDF vai direto (não dá pra
  // recortar aqui, e quem manda PDF já manda o documento enquadrado).
  // `aoConfirmar` diz pra onde vai o arquivo cortado: anexo da requisição
  // (enviarAnexo) ou anexo de uma cotação (enviarAnexoCotacao).
  const [recorte, setRecorte] = useState<{ arquivo: File; label: string; aoConfirmar: (f: File) => void } | null>(null);

  // Várias fotos selecionadas de uma vez viram UM PDF (uma página por foto),
  // pra caber várias notas/boletos/recibos num anexo só.
  const juntarImagensEmPdf = async (files: File[]): Promise<File> => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    for (let i = 0; i < files.length; i++) {
      const dataUrl = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('falha ao ler ' + files[i].name));
        r.readAsDataURL(files[i]);
      });
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im); im.onerror = () => rej(new Error('imagem inválida: ' + files[i].name));
        im.src = dataUrl;
      });
      // redesenha em JPEG via canvas — aceita webp etc. e reduz o tamanho
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const jpeg = canvas.toDataURL('image/jpeg', 0.92);
      if (i > 0) doc.addPage();
      const margem = 8;
      const escala = Math.min((pw - margem * 2) / img.width, (ph - margem * 2) / img.height);
      const w = img.width * escala; const h = img.height * escala;
      doc.addImage(jpeg, 'JPEG', (pw - w) / 2, (ph - h) / 2, w, h);
    }
    return new File([doc.output('blob')], 'anexos-juntos.pdf', { type: 'application/pdf' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, fieldName: string, label: string) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';   // deixa reescolher o MESMO arquivo depois de cancelar
    receberArquivos(files, fieldName, label);
  };

  // ── Arrastar arquivo para a requisição (09/12/2026) ──
  // Soltou no cartão do quadro (chega por `arquivosSoltos`) ou aqui com o detalhe aberto:
  // pergunta se é nota, boleto ou recibo e segue o mesmo caminho do botão de enviar.
  const [soltos, setSoltos] = useState<File[] | null>(null);
  const [arrastandoArq, setArrastandoArq] = useState(false);
  const ehArquivo = (e: React.DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');
  const tratarSoltos = (todos: File[]) => {
    const files = todos.filter((f) => f.type.startsWith('image/') || f.type === 'application/pdf');
    if (!files.length) { alert('Só dá para anexar foto ou PDF.'); return; }
    if (files.length < todos.length) alert(`${todos.length - files.length} arquivo(s) ignorado(s): só foto ou PDF.`);
    if (!podeEditar) { alert('Modo somente leitura: você não tem permissão para anexar.'); return; }
    if (semAutorizacao) { alert(MSG_SEM_AUT); return; }
    if (files.length > 1 && files.some((f) => !f.type.startsWith('image/'))) {
      alert('Para juntar vários arquivos num anexo só, solte apenas FOTOS.\nPDF precisa ir um por vez.');
      return;
    }
    setSoltos(files);
  };
  useEffect(() => {
    if (!arquivosSoltos?.length) return;
    tratarSoltos(arquivosSoltos);
    onArquivosRecebidos?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arquivosSoltos]);
  const arrastarSobre = (e: React.DragEvent) => {
    if (!ehArquivo(e)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setArrastandoArq(true);
  };
  const arrastarSaiu = (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setArrastandoArq(false); };
  const soltarAqui = (e: React.DragEvent) => {
    if (!ehArquivo(e)) return;
    e.preventDefault(); setArrastandoArq(false);
    tratarSoltos(Array.from(e.dataTransfer.files || []));
  };
  // Nota vai no 1º espaço de nota vazio (até 5; 2..5 só se a coluna existe no banco)
  const notaLivre = CAMPOS_NF.find((f, i) => (i === 0 || f in localData) && !localData[f]) || null;
  const anexarSoltosComo = (campo: string, label: string) => {
    const files = soltos; setSoltos(null);
    if (!files?.length) return;
    if (localData[campo] && !confirm(`"${label}" já tem um anexo. Trocar pelo arquivo novo?`)) return;
    receberArquivos(files, campo, label);
  };

  const receberArquivos = (files: File[], fieldName: string, label: string) => {
    if (!files.length) return;
    if (semAutorizacao) { alert(MSG_SEM_AUT); return; }
    if (files.length === 1) {
      const file = files[0];
      if (file.type.startsWith('image/')) { setRecorte({ arquivo: file, label, aoConfirmar: (f) => enviarAnexo(f, fieldName) }); return; }
      enviarAnexo(file, fieldName);
      return;
    }
    // Vários de uma vez: só fotos (PDF não dá pra juntar aqui — vai um por vez)
    if (files.some((f) => !f.type.startsWith('image/'))) {
      alert('Para juntar vários arquivos num anexo só, selecione apenas FOTOS.\nPDF precisa ser enviado um por vez.');
      return;
    }
    setUploading(fieldName);
    juntarImagensEmPdf(files)
      .then((pdf) => enviarAnexo(pdf, fieldName))
      .catch((err) => { setUploading(null); alert('Erro ao juntar as fotos: ' + (err?.message || err)); });
  };

  const enviarAnexo = async (file: File, fieldName: string) => {
    // nem sobe o arquivo sem autorização (vale também para a troca de tipo p/ Remuneração)
    if (semAutorizacao) { alert(MSG_SEM_AUT); return false; }
    setUploading(fieldName);
    setUploadOk(null);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${req.id}-${fieldName}-${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('requisicoes').upload(filePath, file);
      if (uploadError) throw uploadError;
      persist(fieldName, filePath);
      if (fieldName.startsWith('foto_nf')) setGatilhoNota({ campo: fieldName, em: Date.now() });
      // Nota lançada e 2+ cotações sem a comprada marcada: pergunta qual foi (não trava nada).
      if (fieldName.startsWith('foto_nf') && precisaMarcarComprada(cotacaoRef.current, { ...localData, [fieldName]: filePath })) setEscolherComprada(true);
      // Com a NOTA FISCAL anexada (e valor + fornecedor preenchidos), a requisição
      // vai sozinha para "Enviado Financeiro". Recibo e boleto NÃO mandam (José,
      // 25/11/2026), e sem autorização ela não sai de "Aguardando autorização".
      // O robô das requisições faz o mesmo a cada 30 min (lib/requisicoes/lembretes).
      const depois = { ...localData, [fieldName]: filePath };
      // Alimentação segue como era: nota anexada = financeiro (inclusive a criada pela OS).
      const tipoReq = String(localData.tipo || localData.ReqTipo || '').toLowerCase();
      const ehNota = fieldName.startsWith('foto_nf');
      const vai = ehNota && !presaNaAutorizacao(depois as never) && (tipoReq.startsWith('alimenta')
        ? !['financeiro', 'lixeira'].includes(String(localData.status || ''))
        : prontaParaFinanceiro(depois as never));
      if (vai && !bloqueada && !travadaAut) {
        const hoje = new Date().toISOString().slice(0, 10);
        setLocalData((prev: any) => ({ ...prev, status: 'financeiro', enviado_financeiro_data: hoje }));
        onUpdate(req.id, { status: 'financeiro', enviado_financeiro_data: hoje }, { motivo: 'automático, ao anexar a nota fiscal' });
      }
      setUploadOk(fieldName);
      setTimeout(() => setUploadOk(null), 2000);
      return true;
    } catch (error: any) {
      alert('Erro ao realizar upload: ' + error.message);
      return false;
    } finally {
      setUploading(null);
    }
  };

  // Trocar o tipo para Remuneração (José, 19/11/2026): só com a nota ou o recibo que comprova o que vai ser
  // remunerado. Sem comprovante ainda → abre a janela pedindo o arquivo; o tipo só troca depois que ele sobe.
  const [remJanela, setRemJanela] = useState(false);
  const [remArq, setRemArq] = useState<File | null>(null);
  const [remCampo, setRemCampo] = useState<'foto_nf' | 'recibo_fornecedor'>('foto_nf');
  const [remEnviando, setRemEnviando] = useState(false);
  const virarRemuneracao = () => {
    // quem recebe de volta é a própria pessoa: entra como fornecedor (igual na criação)
    if (!String(localData.fornecedor || '').trim() && localData.solicitante) persist('fornecedor', localData.solicitante);
    persist('tipo', 'Remuneração');
  };
  const trocarTipo = (t: string) => {
    if (t !== 'Remuneração') { persist('tipo', t); return; }
    const temComprovante = (CAMPOS_COMPROVANTE as readonly string[]).some((c) => String(localData[c] || '').trim());
    if (temComprovante) { virarRemuneracao(); return; }
    setRemArq(null); setRemCampo('foto_nf'); setRemJanela(true);
  };
  const confirmarRemuneracao = async () => {
    if (!remArq) return;
    setRemEnviando(true);
    const ok = await enviarAnexo(remArq, remCampo);
    setRemEnviando(false);
    if (!ok) return;
    virarRemuneracao();
    setRemJanela(false);
  };

  // Impressão: o diálogo (DialogoImprimirReq) pergunta quais anexos entram e
  // devolve as folhas prontas; aqui só disparamos a impressão.
  const [dlgImprimir, setDlgImprimir] = useState(false);

  // comCotacao: escolhido na janela de Imprimir (undefined = segue a caixinha "No PDF")
  const imprimir = (folhas: { label: string; dataUrl: string }[] = [], comCotacao?: boolean) => {
    onPrint({ ...localData, solicitante: nomeExibicao, veiculo: veiculoExibicao, impresso_por: userEmail, ...(comCotacao === undefined ? {} : { mostrar_cotacao_pdf: comCotacao }) }, folhas);
  };

  const handlePrint = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    // No celular o window.print() da página falha (o navegador "fotografa" a tela em vez
    // do documento). Então abrimos a página dedicada /imprimir, que é limpa e imprime certo.
    if (isMobile) { window.open(`/requisicoes/imprimir/${req.id}`, '_blank'); return; }
    // Sempre abre a janela: ela pergunta os anexos e se vai o mapa de cotações (com valores).
    setDlgImprimir(true);
  };

  // Fechar sem ter pedido a autorização (José, 30/11/2026): antes de fechar, a janela explica o que fazer.
  const [saindo, setSaindo] = useState(false);
  const fecharDeVez = () => {
    setSaindo(false); setAvisoAut(false);
    setModalAberto(false);
    onFechar?.();
  };
  // Checklist e próximo passo do cabeçalho (regras em lib/requisicoes/pendencia)
  const checklist = checklistReq(localData);
  const passo = proximoPasso(req);
  // Mesmo efeito do arrastar no quadro (Kanban.handleDrop); o banco continua barrando o que não pode
  const avancarFase = () => {
    const para = passo.avancarPara;
    if (!para) return;
    const dados: Record<string, string> = { status: para };
    if (para === 'financeiro') dados.enviado_financeiro_data = new Date().toISOString().slice(0, 10);
    setLocalData((prev: any) => ({ ...prev, ...dados }));
    onUpdate(req.id, dados);
  };

  // A lixeira saiu do cartão do quadro (07/12/2026): só aqui, com confirmação
  const moverParaLixeira = () => {
    if (!confirm(`Mover a requisição #${req.id} para a lixeira? Dá para restaurar depois na aba Lixeira.`)) return;
    onUpdate(req.id, { status: 'lixeira' });
    fecharDeVez();
  };

  const fecharModal = () => {
    if (autSt === 'falta_pedir' && !saindo) { setSaindo(true); setAvisoAut(true); return; }
    fecharDeVez();
  };

  // Link direto pra esta requisição (o Kanban já abre o card com ?req=<id>).
  const [linkCopiado, setLinkCopiado] = useState(false);
  const linkDaReq = typeof window !== 'undefined' ? `${window.location.origin}/requisicoes?req=${req.id}` : '';
  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(linkDaReq);
    } catch {
      // clipboard bloqueado (http/permissão): cai no seletor manual
      const el = document.createElement('textarea');
      el.value = linkDaReq; document.body.appendChild(el); el.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      el.remove();
    }
    setLinkCopiado(true);
    setTimeout(() => setLinkCopiado(false), 2000);
  };

  // ── Grupos (coletivos) desta requisição ──
  const [grupoParaAdd, setGrupoParaAdd] = useState('');
  const [gruposAberto, setGruposAberto] = useState(false);
  const gruposDaReq = (grupos || []).filter((g: any) => (g.membros || []).map((x: any) => Number(x)).includes(Number(req.id)));
  const gruposDisponiveis = (grupos || []).filter((g: any) => g.status === 'aberto' && !gruposDaReq.some((d: any) => d.id === g.id));
  const alterarGrupoReq = async (grupoId: number, acao: 'add' | 'remove') => {
    try {
      await fetchAuth('/api/pos/requisicoes/grupos/membros', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grupo_id: grupoId, req_id: req.id, acao, usuario: usuarioAtual }),
      });
      setGrupoParaAdd('');
      onGruposChange?.();
    } catch { /* ignore */ }
  };

  const inputBase = "w-full text-[15px] text-black bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 outline-none focus:border-orange-500 focus:bg-white transition-all placeholder:text-zinc-300";
  const selectBase = `${inputBase} [&>option]:text-black [&>option]:bg-white cursor-pointer`;
  const labelBase = "text-[13px] font-semibold text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-2";
  const sectionTitle = "text-[13px] font-bold uppercase tracking-wider mb-4 flex items-center gap-2";

  const anexosNoDrive = anexosNoDriveDe(localData);

  const renderAnexo = (label: string, field: string, icon: React.ReactNode) => {
    const fileUrl = getUrlAnexo(localData[field]);
    const isDriveFile = localData[field]?.startsWith('SupaAtualizarReq_Images/');
    const hasFile = !!localData[field];
    const isUploading = uploading === field;
    const justUploaded = uploadOk === field;

    return (
      <div key={field} className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${hasFile ? 'border-emerald-200 bg-emerald-50/50' : 'border-zinc-200 bg-zinc-50'}`}>
        <div className={`w-7 h-7 rounded flex items-center justify-center shrink-0 ${hasFile ? 'text-emerald-600' : 'text-black'}`}>
          {icon}
        </div>
        <span className={`text-sm font-medium flex-1 min-w-0 truncate ${hasFile ? 'text-emerald-700' : 'text-black'}`}>
          {isUploading ? 'Enviando...' : justUploaded ? 'Enviado!' : label}
        </span>
        {hasFile && (
          isDriveFile ? (
            <button onClick={() => abrirArquivoDrive(localData[field])} className="w-7 h-7 flex items-center justify-center rounded bg-emerald-600 text-white hover:bg-emerald-500 transition-all shrink-0" title="Abrir">
              <ExternalLink size={12} />
            </button>
          ) : (
            <a href={fileUrl || '#'} target="_blank" rel="noopener noreferrer" className="w-7 h-7 flex items-center justify-center rounded bg-orange-600 text-white hover:bg-orange-500 transition-all shrink-0" title="Ver">
              <Eye size={12} />
            </a>
          )
        )}
        {/* Anexo errado: tirar (pede confirmação; respeita somente-leitura e a trava de valor alto via persist) */}
        {hasFile && !isUploading && podeEditar && !semAutorizacao && (
          <button type="button" onClick={() => { if (confirm(`Remover o anexo "${label}"?`)) persist(field, null) }}
            className="w-7 h-7 flex items-center justify-center rounded bg-zinc-200 text-black hover:bg-zinc-700 hover:text-white transition-all shrink-0" title="Remover anexo">
            <X size={12} />
          </button>
        )}
        {/* Sem botão de câmera: o seletor de arquivo do celular já oferece a câmera,
            e toda imagem anexada passa pelo corte antes de subir (handleFileUpload). */}
        {/* sem autorização: cadeado no lugar do botão de enviar (clicar explica o porquê) */}
        {semAutorizacao ? (
          <button type="button" onClick={() => alert(MSG_SEM_AUT)} title="Precisa da autorização do Diretor para anexar"
            className="w-7 h-7 flex items-center justify-center rounded bg-red-100 text-red-700 shrink-0">
            <Lock size={12} />
          </button>
        ) : (
        <label className={`w-7 h-7 flex items-center justify-center rounded cursor-pointer transition-all shrink-0 ${
          justUploaded ? 'bg-emerald-500 text-white' : isUploading ? 'bg-zinc-200 text-black' : 'bg-zinc-200 text-black hover:bg-orange-600 hover:text-white'
        }`} title="Enviar arquivo — selecionando várias fotos, elas viram um PDF único neste anexo">
          {justUploaded ? <Check size={12} /> : <Upload size={12} />}
          <input type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={e => handleFileUpload(e, field, label)} disabled={isUploading} />
        </label>
        )}
      </div>
    );
  };

  return (
    <div className="font-montserrat">
      {/* MODAL COTAÇÃO */}
      {modalCotacaoAberto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-2 md:p-4">
          <div className="bg-white w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl shadow-xl border border-zinc-200">
            <div className="sticky top-0 bg-white/95 backdrop-blur-sm px-4 md:px-6 py-4 border-b border-zinc-200 flex justify-between items-center z-10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-600 text-white flex items-center justify-center"><ClipboardList size={18}/></div>
                <div>
                  <h2 className="text-base font-semibold text-black">Mapa de Cotações</h2>
                  <p className="text-[11px] text-black">REQ #{req.id}</p>
                </div>
              </div>
              <button onClick={() => setModalCotacaoAberto(false)} className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-50 text-black hover:bg-orange-500 hover:text-white transition-all"><X size={16}/></button>
            </div>

            <div className="p-3 md:p-6 space-y-4">
              <AvisoRascunho em={rascunhoCotacao.recuperadoEm} onFechar={rascunhoCotacao.esconderAviso}
                onDescartar={() => { rascunhoCotacao.limpar(); if (cotacaoSalvaRef.current) setCotacaoData(JSON.parse(cotacaoSalvaRef.current)); }} />
              {[...Array(fornecedoresVisiveis)].map((_, i) => {
                const idx = i + 1;
                const ehIndicada = Number(cotacaoData.indicada) === idx;
                const ehComprada = Number(cotacaoData.comprada) === idx;
                const borda = ehComprada ? 'border-emerald-500 ring-1 ring-emerald-500/30' : ehIndicada ? 'border-amber-400 ring-1 ring-amber-400/30' : 'border-zinc-200';
                const quemMarcou = (t: 'indicada' | 'comprada') => cotacaoData[`${t}_por`]
                  ? `${cotacaoData[`${t}_por`]}${cotacaoData[`${t}_em`] ? ' · ' + new Date(cotacaoData[`${t}_em`]).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}`
                  : '';
                return (
                  <div key={idx} className={`bg-zinc-50 border rounded-xl p-3 md:p-5 ${borda}`}>
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                      <div className="w-6 h-6 rounded-full bg-orange-600 text-white flex items-center justify-center text-[10px] font-bold">{idx}</div>
                      <span className="text-xs font-semibold text-black">Fornecedor {idx}</span>
                      <div className="ml-auto flex items-center gap-2">
                        <button type="button" onClick={() => marcarCotacao('indicada', idx)}
                          title={ehIndicada ? `Indicada por ${quemMarcou('indicada')} — clique para desmarcar` : 'Marcar como a cotação indicada (quem montou o mapa)'}
                          className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all ${ehIndicada ? 'bg-amber-400 border-amber-400 text-black' : 'bg-white border-zinc-200 text-black hover:border-amber-400'}`}>
                          <Star size={13} fill={ehIndicada ? 'currentColor' : 'none'} /> Indicada
                        </button>
                        <button type="button" onClick={() => marcarCotacao('comprada', idx)}
                          title={ehComprada ? `Comprada — marcada por ${quemMarcou('comprada')}; clique para desmarcar` : 'Marcar como a cotação comprada (quem lança a nota)'}
                          className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all ${ehComprada ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-zinc-200 text-black hover:border-emerald-500'}`}>
                          <ShoppingCart size={13} /> Comprada
                        </button>
                        <button onClick={() => removerCotacao(idx)} title="Remover este fornecedor" className="w-10 h-10 flex items-center justify-center rounded-lg bg-white border border-zinc-200 text-black hover:bg-orange-500/20 hover:text-orange-400 transition-all"><X size={12}/></button>
                      </div>
                      {(ehIndicada || ehComprada) && (
                        <div className="w-full text-[11px] text-black">
                          {ehIndicada && <span>⭐ Indicada por {quemMarcou('indicada')}</span>}
                          {ehIndicada && ehComprada && <span> · </span>}
                          {ehComprada && <span>🛒 Comprada — marcada por {quemMarcou('comprada')}</span>}
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_0.7fr] gap-4">
                      <div className="min-w-0">
                        <label className={labelBase}><Store size={11}/> Empresa</label>
                        <FornecedorBusca valor={cotacaoData[`fornecedor${idx}`] || ''} onChange={(nome) => setCotacaoData({...cotacaoData, [`fornecedor${idx}`]: nome})} />
                      </div>
                      <div>
                        <label className={labelBase}><Layers size={11}/> Material</label>
                        <input value={cotacaoData[`servico_material${idx}`] || ''} onChange={e => setCotacaoData({...cotacaoData, [`servico_material${idx}`]: e.target.value.toUpperCase()})} className={inputBase} />
                      </div>
                      <div>
                        <label className={labelBase}><DollarSign size={11}/> Valor</label>
                        <input value={cotacaoData[`valor${idx}`] || ''} onChange={e => setCotacaoData({...cotacaoData, [`valor${idx}`]: formatarMoeda(e.target.value)})} inputMode="numeric" className={inputBase} placeholder="0,00" />
                      </div>
                    </div>
                    <div className="mt-4">
                      <label className={labelBase}><Link2 size={11}/> Link</label>
                      <CampoLink valor={cotacaoData[`link${idx}`]} onChange={(v) => { setCotacaoData((c: any) => ({...c, [`link${idx}`]: v})); lerLinkCotacao(idx, v); }} className={inputBase} />
                      {avisoLink[idx] && <p className={`mt-1.5 text-[12.5px] ${avisoLink[idx].ok ? 'text-sky-700' : 'text-amber-700'}`}>{avisoLink[idx].txt}</p>}
                    </div>
                    {/* Observação (sai no PDF) + anexo da cotação (só na tela) */}
                    {(() => {
                      const chave = `cotacao${idx}`;
                      const caminho = cotacaoData[`anexo${idx}`] as string | null | undefined;
                      const url = getUrlAnexo(caminho);
                      const temAnexo = !!caminho;
                      const enviando = uploading === chave;
                      const enviado = uploadOk === chave;
                      return (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                          <div className="md:col-span-2">
                            <label className={labelBase}><FileText size={11}/> Observação</label>
                            <textarea rows={2} value={cotacaoData[`obs${idx}`] || ''}
                              onChange={e => setCotacaoData({...cotacaoData, [`obs${idx}`]: e.target.value})}
                              className={`${inputBase} resize-y min-h-[52px]`} placeholder="Prazo, frete, condição de pagamento..." />
                            {linksDoTexto(cotacaoData[`obs${idx}`]).length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                {linksDoTexto(cotacaoData[`obs${idx}`]).map((l) => <LinkClicavel key={l} url={l} compacto />)}
                              </div>
                            )}
                          </div>
                          <div>
                            <label className={labelBase}><Paperclip size={11}/> Anexo</label>
                            <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all ${temAnexo ? 'border-emerald-200 bg-emerald-50/50' : 'border-zinc-200 bg-white'}`}>
                              <span className={`text-sm font-medium flex-1 min-w-0 truncate ${temAnexo ? 'text-emerald-700' : 'text-black'}`}>
                                {enviando ? 'Enviando...' : enviado ? 'Enviado!' : temAnexo ? 'Orçamento anexado' : 'Print ou PDF'}
                              </span>
                              {temAnexo && url && (
                                <a href={url} target="_blank" rel="noopener noreferrer" className="w-7 h-7 flex items-center justify-center rounded bg-orange-600 text-white hover:bg-orange-500 transition-all shrink-0" title="Ver anexo">
                                  <Eye size={12} />
                                </a>
                              )}
                              {temAnexo && !enviando && (
                                <button type="button" onClick={() => removerAnexoCotacao(idx)} className="w-7 h-7 flex items-center justify-center rounded bg-zinc-200 text-black hover:bg-red-500 hover:text-white transition-all shrink-0" title="Remover anexo">
                                  <X size={12} />
                                </button>
                              )}
                              <label className={`w-7 h-7 flex items-center justify-center rounded cursor-pointer transition-all shrink-0 ${
                                enviado ? 'bg-emerald-500 text-white' : enviando ? 'bg-zinc-200 text-black' : 'bg-zinc-200 text-black hover:bg-orange-600 hover:text-white'
                              }`} title={temAnexo ? 'Substituir arquivo' : 'Enviar arquivo'}>
                                {enviado ? <Check size={12} /> : <Upload size={12} />}
                                <input type="file" accept="image/*,application/pdf" className="hidden" onChange={e => handleFileCotacao(e, idx)} disabled={enviando} />
                              </label>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })}

              <div className="flex gap-3 pt-2">
                {fornecedoresVisiveis < 5 && (
                  <button onClick={() => setFornecedoresVisiveis(prev => prev + 1)} className="flex-1 border-2 border-dashed border-zinc-200 text-black py-3 rounded-xl text-sm font-semibold uppercase tracking-wider hover:border-orange-200 hover:text-orange-600 transition-all flex items-center justify-center gap-2"><Plus size={16}/> Adicionar</button>
                )}
                <button onClick={salvarCotacao} className="flex-1 bg-orange-600 text-white py-3 rounded-xl text-sm font-semibold uppercase tracking-wider hover:bg-orange-500 transition-all flex items-center justify-center gap-2"><CheckCheck size={16}/> Salvar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PRINCIPAL — Página única */}
      {modalAberto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 md:p-4 print:hidden"
          onDragOver={arrastarSobre} onDragLeave={arrastarSaiu} onDrop={soltarAqui}>
          <div className="relative bg-white w-full max-w-5xl max-h-[96vh] md:max-h-[95vh] rounded-2xl shadow-xl border border-zinc-200 flex flex-col overflow-hidden">
            {/* arrastando um arquivo por cima: avisa que dá para soltar */}
            {arrastandoArq && (
              <div className="absolute inset-0 z-[5] pointer-events-none rounded-2xl border-4 border-dashed border-orange-500 bg-orange-50/85 flex flex-col items-center justify-center gap-2">
                <Paperclip size={36} className="text-orange-600" />
                <div className="text-lg font-bold text-black">Solte para anexar</div>
                <div className="text-sm text-zinc-700">Depois você escolhe: nota, boleto ou recibo</div>
              </div>
            )}

            {!podeEditar && (
              <div className="px-8 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-semibold shrink-0">
                🔒 Modo somente leitura — você não tem permissão para editar requisições.
              </div>
            )}

            {/* HEADER — fixo no topo do detalhe (07/12/2026): nº, título, fase, salvando…,
                checklist do que falta e o próximo passo (botão só quando a regra de hoje deixa) */}
            <div className="px-4 md:px-8 py-3 md:py-4 border-b border-zinc-200 shrink-0 bg-zinc-50/50">
              <div className="flex items-center gap-3 md:gap-4">
                <div className={`w-11 h-11 md:w-14 md:h-14 shrink-0 rounded-xl flex items-center justify-center text-base md:text-lg font-bold ${veioDoApp ? 'bg-orange-500/15 text-orange-600' : 'bg-zinc-100 text-black'}`}>
                  {req.id}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <h2 className="text-[15px] md:text-lg font-bold text-black truncate">{localData.titulo || 'Sem título'}</h2>
                    {veioDoApp && <span className="bg-orange-600 text-white text-[10px] px-2.5 py-0.5 rounded-md font-bold shrink-0">APP</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-1 min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{ color: COR_FASE[req.status] || '#475569', background: `color-mix(in srgb, ${COR_FASE[req.status] || '#475569'} 10%, #fff)` }}>
                      <span className="w-2 h-2 rounded-full" style={{ background: COR_FASE[req.status] || '#475569' }} />
                      {ROTULO_FASE[req.status] || req.status}
                    </span>
                    {podeEditar && estadoSalvo !== 'idle' && (
                      <span className={`text-[12px] shrink-0 ${estadoSalvo === 'erro' ? 'text-red-600 font-semibold' : estadoSalvo === 'salvo' ? 'text-emerald-700' : 'text-zinc-500'}`} aria-live="polite">
                        {estadoSalvo === 'salvando' ? 'Salvando…' : estadoSalvo === 'salvo' ? <><Check size={12} className="inline -mt-0.5" /> Salvo</> : 'Não salvou'}
                      </span>
                    )}
                    {nomeExibicao && <span className="text-[12px] text-zinc-600 truncate hidden sm:inline">· {nomeExibicao}</span>}
                  </div>
                </div>
                {localData.status === 'financeiro' && podeCriarConta && (
                  contaFin ? (
                    <a href={`/financeiro/home-financeiro?id=${contaFin.id}&tipo=pagar`} target="_blank" rel="noreferrer"
                      title={`Conta a pagar #${contaFin.id}${contaFin.omie_cod_lancamento ? ' (já no Omie)' : ' (rascunho)'} — abrir no painel do financeiro`}
                      className="h-10 w-10 md:w-auto md:px-4 flex items-center justify-center gap-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 text-sm font-semibold hover:bg-emerald-100 transition-all shrink-0">
                      <CheckCheck size={16}/> <span className="hidden md:inline">Conta #{contaFin.id}</span>
                    </a>
                  ) : (
                    <button type="button" onClick={enviarContaPagar} disabled={criandoConta}
                      title="Cria a conta a pagar em rascunho no painel do financeiro, já com fornecedor, valor, NF e anexos desta requisição"
                      className="h-10 w-10 md:w-auto md:px-4 flex items-center justify-center gap-2 rounded-lg bg-emerald-600 border border-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 disabled:opacity-60 transition-all shrink-0">
                      <Send size={16}/> <span className="hidden md:inline">{criandoConta ? 'Criando…' : 'Conta a pagar'}</span>
                    </button>
                  )
                )}
                {podeExcluir && req.status !== 'lixeira' && (
                  <button onClick={moverParaLixeira} className="w-10 h-10 flex items-center justify-center rounded-lg bg-white border border-zinc-200 text-black hover:bg-red-600 hover:text-white hover:border-red-600 transition-all shrink-0" title="Mover para a lixeira"><Trash2 size={16}/></button>
                )}
                <button onClick={() => setOcorrenciaAberta(true)} className="w-10 h-10 flex items-center justify-center rounded-lg bg-white border border-zinc-200 text-black hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-all shrink-0" title="Abrir ocorrência para alguém" aria-label="Abrir ocorrência"><AlertOctagon size={16}/></button>
                <button onClick={() => setHistAberto(true)} className="w-10 h-10 flex items-center justify-center rounded-lg bg-white border border-zinc-200 text-black hover:bg-zinc-800 hover:text-white hover:border-zinc-800 transition-all shrink-0" title="Histórico"><Clock size={16}/></button>
                <button onClick={handlePrint} className="h-10 w-10 md:w-auto md:px-4 flex items-center justify-center gap-2 rounded-lg bg-white border border-zinc-200 text-black hover:bg-orange-600 hover:text-white hover:border-orange-600 text-sm transition-all shrink-0" title="Imprimir a requisição"><Printer size={16}/> <span className="hidden md:inline">Imprimir</span></button>
                <button onClick={fecharModal} title="Fechar" className="w-10 h-10 flex items-center justify-center rounded-lg bg-white border border-zinc-200 text-black hover:bg-orange-500 hover:text-white hover:border-orange-500 transition-all shrink-0"><X size={18}/></button>
              </div>

              {req.status !== 'lixeira' && (
                <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                  {checklist.map((i) => (
                    <span key={i.chave} className={`inline-flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-full border ${i.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-zinc-300 text-zinc-600'}`}>
                      <i className={`${i.ok ? 'fa-solid fa-check' : 'fa-regular fa-circle'} text-[10px]`} /> {i.rotulo}
                    </span>
                  ))}
                  <span className="text-[12px] text-zinc-600 ml-1 flex-1 min-w-[200px]"><span className="text-zinc-400">Avança quando:</span> {passo.quando}</span>
                  {passo.avancarPara && podeMoverFase && podeEditar && (
                    <button type="button" onClick={avancarFase}
                      className="h-9 px-3.5 rounded-lg bg-orange-600 text-white text-[13px] font-semibold hover:bg-orange-500 flex items-center gap-1.5 shrink-0">
                      {passo.rotuloBotao} <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {erroConta && (
              <div className="px-4 md:px-8 py-2 bg-red-50 border-b border-red-200 text-red-700 text-xs font-semibold shrink-0">
                Conta a pagar: {erroConta}
              </div>
            )}

            {/* MODAL — Pedir permissão ao Dev */}
            {pedirOpen && (
              <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setPedirOpen(false); }}>
                <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 w-full max-w-md overflow-hidden">
                  <div className="px-6 py-4 border-b border-zinc-200 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600"><Lock size={18} /></div>
                    <div>
                      <h3 className="text-base font-bold text-black">Pedir permissão ao Dev</h3>
                      <p className="text-xs text-black">Requisição #{req.id} — valor alto</p>
                    </div>
                  </div>
                  <div className="p-6">
                    <label className="text-xs font-bold text-black uppercase block mb-2">O que pretende alterar?</label>
                    <textarea spellCheck lang="pt-BR" value={motivoPedido} onChange={e => setMotivoPedido(e.target.value)} rows={4} placeholder="Explique a alteração que precisa de fazer..." className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 text-sm outline-none focus:border-orange-400 resize-none" />
                    <div className="flex gap-3 mt-4">
                      <button onClick={() => setPedirOpen(false)} className="flex-1 py-2.5 rounded-xl border border-zinc-200 text-black text-sm font-semibold hover:bg-zinc-50">Cancelar</button>
                      <button onClick={enviarPedidoPermissao} disabled={!motivoPedido.trim() || enviandoPedido} className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 disabled:opacity-50">{enviandoPedido ? 'A enviar...' : 'Enviar pedido'}</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CONTEÚDO — Scroll único */}
            <div className="flex-1 overflow-y-auto px-4 md:px-8 py-5 md:py-6 space-y-5 md:space-y-6">

              {/* ── AUTORIZAÇÃO DO DIRETOR (R$ 200+) ── */}
              {autSt && <AutorizacaoReq req={req} onUpdate={onUpdate} avisar={avisoAut} onFecharAviso={() => { setAvisoAut(false); setSaindo(false); }} aoSair={saindo ? fecharDeVez : undefined} />}

              {/* ── BLOQUEIO DE VALOR ALTO ── */}
              {valorAlto && (
                bloqueada ? (
                  <div className="flex items-center gap-3 p-4 rounded-xl border border-orange-200 bg-orange-50">
                    <Lock size={20} className="text-orange-600 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-orange-700">Requisição bloqueada — valor acima de R$ {LIMITE_BLOQUEIO},00</p>
                      <p className="text-xs text-orange-600">Para alterar, peça permissão a um Dev. A impressão continua disponível.</p>
                    </div>
                    <button onClick={() => setPedirOpen(true)} className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold px-4 py-2 rounded-lg whitespace-nowrap shrink-0">Pedir permissão</button>
                  </div>
                ) : autoriz ? (
                  <div className="flex items-center gap-3 p-4 rounded-xl border border-emerald-200 bg-emerald-50">
                    <ShieldCheck size={20} className="text-emerald-600 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-emerald-700">Permissão concedida{autoriz.dev_nome ? ` por ${autoriz.dev_nome}` : ''}</p>
                      <p className="text-xs text-emerald-600">Válida para UMA alteração — depois volta a bloquear.</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50">
                    <ShieldAlert size={18} className="text-amber-600 shrink-0" />
                    <p className="text-xs font-semibold text-amber-700">Valor alto — como Dev, pode editar livremente.</p>
                  </div>
                )
              )}

              {/* ── PEDIDO ── */}
              <span className={`${sectionTitle} text-black !mb-0`}><ClipboardList size={12}/> Pedido</span>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-4">
                <div>
                  <label className={labelBase}><Tag size={11}/> Título</label>
                  <input spellCheck lang="pt-BR" value={localData.titulo || ""} onChange={e => setField('titulo', e.target.value)} onBlur={e => persist('titulo', e.target.value.toUpperCase())} className={inputBase} />
                </div>
                <div>
                  <label className={labelBase}><Calendar size={11}/> Data</label>
                  <input type="date" value={localData.data || ""} onChange={e => setField('data', e.target.value)} onBlur={e => persist('data', e.target.value)} className={inputBase} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelBase}><Layers size={11}/> Tipo</label>
                  <select value={localData.tipo || ""} onChange={e => trocarTipo(e.target.value)} className={selectBase}>
                    <option value="">Selecionar...</option>
                    {TIPOS_REQ.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {remJanela && createPortal(
                    <div className="fixed inset-0 z-[100095] bg-black/40 backdrop-blur-[2px] grid place-items-center p-3" onMouseDown={(e) => { if (e.target === e.currentTarget && !remEnviando) setRemJanela(false); }}>
                      <div role="dialog" aria-modal="true" aria-labelledby="rem-titulo" className="w-full max-w-md bg-white rounded-2xl shadow-2xl">
                        <div className="flex items-start gap-3 px-5 py-4 bg-emerald-50/70 border-b border-emerald-100 rounded-t-2xl">
                          <span className="w-10 h-10 rounded-xl shrink-0 grid place-items-center text-emerald-700 bg-emerald-100 border border-emerald-200"><i className="fa-solid fa-hand-holding-dollar" /></span>
                          <div className="flex-1 min-w-0">
                            <p id="rem-titulo" className="text-[15px] text-emerald-950" style={{ fontWeight: 600 }}>Anexe o comprovante</p>
                            <p className="text-[12.5px] text-emerald-800/90 mt-0.5">Para virar Remuneração, a requisição precisa da nota ou do recibo que comprova o que vai ser remunerado.</p>
                          </div>
                        </div>
                        <div className="p-5 flex flex-col gap-4">
                          <label className="flex flex-col gap-1.5">
                            <span className="text-[13px] text-zinc-700">O que vai anexar</span>
                            <select value={remCampo} onChange={(e) => setRemCampo(e.target.value as 'foto_nf' | 'recibo_fornecedor')} className="w-full min-h-[44px] rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-emerald-500">
                              <option value="foto_nf">Nota fiscal</option>
                              <option value="recibo_fornecedor">Comprovante / recibo</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1.5">
                            <span className="text-[13px] text-zinc-700">Arquivo (foto ou PDF)</span>
                            <input type="file" accept="image/*,application/pdf" onChange={(e) => setRemArq(e.target.files?.[0] || null)}
                              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm" />
                          </label>
                          <div className="flex flex-wrap justify-end gap-2">
                            <button type="button" disabled={remEnviando} onClick={() => setRemJanela(false)} className="min-h-[44px] px-4 rounded-xl border border-zinc-200 text-sm text-zinc-800 hover:bg-zinc-50">Cancelar</button>
                            <button type="button" disabled={!remArq || remEnviando} onClick={confirmarRemuneracao}
                              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-2">
                              <i className={`fa-solid ${remEnviando ? 'fa-spinner fa-spin' : 'fa-paperclip'}`} /> {remEnviando ? 'Enviando…' : 'Anexar e trocar'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>,
                    document.body,
                  )}
                </div>
                <div ref={solDropdownRef} className="relative">
                  <label className={labelBase}><UserCircle size={11}/> Solicitante</label>
                  <div
                    className={`${inputBase} cursor-pointer flex items-center justify-between gap-2`}
                    onClick={() => setSolDropdownOpen(!solDropdownOpen)}
                  >
                    <span className="text-black text-sm truncate">
                      {localData.solicitante
                        ? `${localData.solicitante}${(() => { const u = usuariosBanco.find((x: any) => x.nome === localData.solicitante); return u?.funcao ? ` — ${u.funcao}` : ''; })()}`
                        : 'Quem pede?'}
                    </span>
                    <svg className="w-3 h-3 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </div>
                  {solDropdownOpen && (
                    <div className="absolute z-[70] mt-1 w-full min-w-[260px] bg-white border border-zinc-200 rounded-xl shadow-xl max-h-56 overflow-auto">
                      <div className="sticky top-0 bg-white p-2 border-b border-zinc-100">
                        <input
                          autoFocus
                          placeholder="Buscar por nome ou função..."
                          value={solBusca}
                          onChange={e => setSolBusca(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm outline-none focus:border-orange-400"
                        />
                      </div>
                      {usuariosBanco
                        .filter((u: any) => {
                          if (!solBusca.trim()) return true;
                          const q = solBusca.toLowerCase();
                          return (u.nome || '').toLowerCase().includes(q) || (u.funcao || '').toLowerCase().includes(q);
                        })
                        .map((u: any) => (
                          <button
                            type="button"
                            key={u.nome}
                            onClick={() => { persist('solicitante', u.nome); setSolDropdownOpen(false); setSolBusca(''); }}
                            className={`w-full px-3 py-2 text-left hover:bg-zinc-50 border-b border-zinc-50 flex items-center gap-2.5 ${localData.solicitante === u.nome ? 'bg-orange-50' : ''}`}
                          >
                            {u.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={u.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover shrink-0 border border-zinc-200" />
                            ) : (
                              <span className="w-7 h-7 rounded-full bg-orange-100 text-orange-700 font-bold text-xs flex items-center justify-center shrink-0">{(u.nome || '?').charAt(0).toUpperCase()}</span>
                            )}
                            <span className="min-w-0 truncate">
                              <span className="font-bold text-sm text-black">{u.nome}</span>
                              {u.funcao && <span className="text-xs text-black ml-1.5">— {u.funcao}</span>}
                            </span>
                          </button>
                        ))
                      }
                    </div>
                  )}
                </div>
                <div>
                  <label className={labelBase}><Building2 size={11}/> Setor</label>
                  <select value={localData.setor || ""} onChange={e => persist('setor', e.target.value)} className={selectBase}>
                    <option value="">Selecionar...</option>
                    {DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              {/* Condicionais de setor/tipo */}
              {localData.setor === "Trator-Cliente" && (
                <div className="border border-amber-200 bg-amber-50/50 rounded-xl p-4 space-y-3">
                  <span className={`${sectionTitle} text-amber-600`}><Truck size={12}/> Cliente / Trator</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div ref={cliDropdownRef} className="relative">
                      <label className={labelBase}><User size={11}/> Cliente</label>
                      <div
                        className={`${inputBase} cursor-pointer flex items-center justify-between`}
                        onClick={() => setCliDropdownOpen(!cliDropdownOpen)}
                      >
                        <span className={localData.cliente ? 'text-black text-sm' : 'text-black text-sm'}>
                          {localData.cliente
                            ? `${localData.cliente}${localData.cliente_cnpj ? ` — ${localData.cliente_cnpj}` : ''}`
                            : 'Buscar cliente por nome ou CNPJ...'}
                        </span>
                        <svg className="w-3 h-3 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                      {cliDropdownOpen && (
                        <div className="absolute z-[70] mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-xl max-h-56 overflow-auto">
                          <div className="sticky top-0 bg-white p-2 border-b border-zinc-100">
                            <input
                              autoFocus
                              placeholder="Nome fantasia, razão social ou CNPJ/CPF..."
                              value={cliBusca}
                              onChange={e => setCliBusca(e.target.value)}
                              className="w-full px-4 py-3 rounded-xl border border-zinc-200 text-sm outline-none focus:border-amber-400"
                            />
                          </div>
                          {localData.cliente_cnpj && (
                            <button type="button"
                              onClick={() => { persist('cliente', ''); persist('cliente_cnpj', ''); setCliDropdownOpen(false); setCliBusca(''); }}
                              className="w-full px-4 py-2 text-left text-xs text-orange-500 hover:bg-orange-50 border-b border-zinc-100">
                              Remover vínculo
                            </button>
                          )}
                          {cliResultados.map(c => (
                            <button type="button" key={c.cnpj_cpf}
                              onClick={() => {
                                persist('cliente', c.nome_fantasia || c.razao_social);
                                persist('cliente_cnpj', c.cnpj_cpf);
                                setCliDropdownOpen(false); setCliBusca('');
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-zinc-50 border-b border-zinc-50 ${localData.cliente_cnpj === c.cnpj_cpf ? 'bg-amber-50' : ''}`}>
                              <span className="font-bold text-sm text-black">{c.nome_fantasia || c.razao_social}</span>
                              <span className="text-xs text-black ml-2">{c.cnpj_cpf}</span>
                              {c.cidade && <span className="text-xs text-black ml-2">({c.cidade})</span>}
                            </button>
                          ))}
                          {cliBusca.trim().length >= 2 && cliResultados.length === 0 && (
                            <p className="px-4 py-3 text-xs text-black text-center">Nenhum cliente encontrado</p>
                          )}
                          {cliBusca.trim().length < 2 && (
                            <p className="px-4 py-3 text-xs text-black text-center">Digite pelo menos 2 caracteres</p>
                          )}
                        </div>
                      )}
                    </div>
                    <div ref={osDropdownRef} className="relative">
                      <label className={labelBase}><ClipboardList size={11}/> Ordem de Serviço</label>
                      <div
                        className={`${inputBase} cursor-pointer flex items-center justify-between`}
                        onClick={() => setOsDropdownOpen(!osDropdownOpen)}
                      >
                        <span className={localData.ordem_servico ? 'text-black text-sm' : 'text-black text-sm'}>
                          {localData.ordem_servico
                            ? `OS ${localData.ordem_servico} - ${ordensAbertas.find(o => String(o.Id_Ordem) === String(localData.ordem_servico))?.Os_Cliente || ''}`
                            : 'Selecione a O.S...'}
                        </span>
                        <svg className="w-3 h-3 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                      {osDropdownOpen && (
                        <div className="absolute z-[70] mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-xl max-h-56 overflow-auto">
                          <div className="sticky top-0 bg-white p-2 border-b border-zinc-100">
                            <input
                              autoFocus
                              placeholder="Buscar OS, cliente ou técnico..."
                              value={osBusca}
                              onChange={e => setOsBusca(e.target.value)}
                              className="w-full px-4 py-3 rounded-xl border border-zinc-200 text-sm outline-none focus:border-orange-400"
                            />
                          </div>
                          {localData.ordem_servico && (
                            <button
                              type="button"
                              onClick={() => { persist('ordem_servico', null); setOsDropdownOpen(false); setOsBusca(''); }}
                              className="w-full px-4 py-2 text-left text-xs text-orange-500 hover:bg-orange-50 border-b border-zinc-100"
                            >
                              Remover vínculo
                            </button>
                          )}
                          {ordensAbertas
                            .filter(o => {
                              if (!osBusca.trim()) return true;
                              const q = osBusca.toLowerCase();
                              return String(o.Id_Ordem).toLowerCase().includes(q) || (o.Os_Cliente || '').toLowerCase().includes(q) || (o.Os_Tecnico || '').toLowerCase().includes(q);
                            })
                            .map(o => (
                              <button
                                type="button"
                                key={o.Id_Ordem}
                                onClick={() => {
                                  persist('ordem_servico', String(o.Id_Ordem));
                                  if (o.Os_Cliente) persist('cliente', o.Os_Cliente);
                                  if (o.Cnpj_Cliente) persist('cliente_cnpj', o.Cnpj_Cliente);
                                  puxarDadosOS(o); // chassis + horímetro registrados na OS
                                  setOsDropdownOpen(false);
                                  setOsBusca('');
                                }}
                                className={`w-full px-4 py-2 text-left hover:bg-zinc-50 border-b border-zinc-50 ${String(localData.ordem_servico) === String(o.Id_Ordem) ? 'bg-orange-50' : ''}`}
                              >
                                <span className="font-bold text-sm text-black">OS {o.Id_Ordem}</span>
                                <span className="text-sm text-black ml-2">{o.Os_Cliente}</span>
                                <span className="text-xs text-black ml-1">({o.Os_Tecnico})</span>
                              </button>
                            ))
                          }
                          {ordensAbertas.filter(o => {
                            if (!osBusca.trim()) return true;
                            const q = osBusca.toLowerCase();
                            return String(o.Id_Ordem).toLowerCase().includes(q) || (o.Os_Cliente || '').toLowerCase().includes(q) || (o.Os_Tecnico || '').toLowerCase().includes(q);
                          }).length === 0 && (
                            <p className="px-4 py-3 text-xs text-black text-center">Nenhuma O.S. encontrada</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div ref={projDropdownRef} className="relative">
                      <label className={labelBase}><Cpu size={11}/> Projeto / Chassis</label>
                      <div
                        className={`${inputBase} cursor-pointer flex items-center justify-between`}
                        onClick={() => setProjDropdownOpen(!projDropdownOpen)}
                      >
                        <span className={localData.Chassis_Modelo ? 'text-black text-sm' : 'text-black text-sm'}>
                          {localData.Chassis_Modelo || 'Buscar projeto ou chassis...'}
                        </span>
                        <svg className="w-3 h-3 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                      {projDropdownOpen && (
                        <div className="absolute z-[70] mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-xl max-h-56 overflow-auto">
                          <div className="sticky top-0 bg-white p-2 border-b border-zinc-100">
                            <input
                              autoFocus
                              placeholder="Buscar por nome, chassis, modelo..."
                              value={projBusca}
                              onChange={e => setProjBusca(e.target.value)}
                              className="w-full px-4 py-3 rounded-xl border border-zinc-200 text-sm outline-none focus:border-amber-400"
                            />
                          </div>
                          {localData.Chassis_Modelo && (
                            <button type="button"
                              onClick={() => { persist('Chassis_Modelo', ''); persist('projeto_codigo', ''); persist('projeto_nome', ''); setProjDropdownOpen(false); setProjBusca(''); }}
                              className="w-full px-4 py-2 text-left text-xs text-orange-500 hover:bg-orange-50 border-b border-zinc-100">
                              Remover seleção
                            </button>
                          )}
                          {projResultados.map(p => (
                            <button type="button" key={`${p.codigo}-${p.empresa}`}
                              onClick={() => {
                                persist('projeto_codigo', String(p.codigo));
                                persist('projeto_nome', p.nome);
                                persist('Chassis_Modelo', p.nome);
                                setProjDropdownOpen(false); setProjBusca('');
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-zinc-50 border-b border-zinc-50 ${localData.projeto_nome === p.nome ? 'bg-amber-50' : ''}`}>
                              <span className="font-bold text-sm text-black">{p.nome}</span>
                              <span className="text-xs text-black ml-2">{p.empresa}</span>
                            </button>
                          ))}
                          {projBusca.trim().length >= 2 && projResultados.length === 0 && (
                            <p className="px-4 py-3 text-xs text-black text-center">Nenhum projeto encontrado</p>
                          )}
                          {projBusca.trim().length < 2 && (
                            <p className="px-4 py-3 text-xs text-black text-center">Digite pelo menos 2 caracteres</p>
                          )}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className={labelBase}><DollarSign size={11}/> Valor Cobrado</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-500 text-xs font-bold">R$</span>
                        <input
                          inputMode="decimal"
                          value={valorCobradoFmt}
                          onChange={e => setValorCobradoFmt(formatarMoeda(e.target.value))}
                          onBlur={() => { const raw = parseMoeda(valorCobradoFmt); if (parseValorBR(raw) !== parseValorBR(req.valor_cobrado_cliente)) persist('valor_cobrado_cliente', raw); }}
                          className={`${inputBase} pl-10 font-semibold`}
                          placeholder="0,00"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Cobrança do cliente: selo + motivo + "Não cobrar"/"Reabrir" (José, 26/10/2026) */}
              <CobrancaRequisicao req={{ ...req, ...localData }} />

              {localData.setor === "Trator-Loja" && (
                <div className="border border-zinc-200 rounded-xl p-4">
                  <span className={`${sectionTitle} text-black`}><Cpu size={12}/> Trator (Loja)</span>
                  <div>
                    <label className={labelBase}><Cpu size={11}/> Chassis / Modelo</label>
                    <input value={localData.Chassis_Modelo || ''} onChange={e => setField('Chassis_Modelo', e.target.value)} onBlur={e => persist('Chassis_Modelo', e.target.value.toUpperCase())} className={inputBase} />
                  </div>
                </div>
              )}

              {localData.tipo === 'Ferramenta' && (
                <div className="border border-orange-200 bg-orange-50/50 rounded-xl p-4">
                  <span className={`${sectionTitle} text-orange-600`}><Tag size={12}/> Ferramenta</span>
                  <label className={labelBase}><Tag size={11}/> Destinação</label>
                  <select value={localData.quem_ferramenta || ''} onChange={e => { setField('quem_ferramenta', e.target.value); persist('quem_ferramenta', e.target.value); }} className={selectBase}>
                    <option value="">Selecione...</option>
                    <option value="Uso Pessoal">Uso Pessoal (Individual)</option>
                    <option value="Geral">Uso Geral (Oficina/Setor)</option>
                  </select>
                </div>
              )}

              {['Veicular Abastecimento', 'Veicular Manutenção'].includes(localData.tipo) && (
                <div className="border border-orange-200 bg-orange-50/50 rounded-xl p-4">
                  <span className={`${sectionTitle} text-orange-600`}><Car size={12}/> Veículo</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelBase}><Car size={11}/> Placa</label>
                      <select value={String(localData.veiculo || '')} onChange={e => persist('veiculo', e.target.value)} className={selectBase}>
                        <option value="">Selecionar...</option>
                        {veiculosBanco.map((v: any) => <option key={v.IdPlaca} value={String(v.IdPlaca)}>{v.NumPlaca}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelBase}><Gauge size={11}/> Hodômetro</label>
                      <input inputMode="numeric" value={localData.hodometro || ''} onChange={e => setField('hodometro', formatarHodometro(e.target.value))} onBlur={e => { const v = formatarHodometro(e.target.value); setField('hodometro', v); persist('hodometro', v); }} className={inputBase} />
                    </div>
                  </div>
                </div>
              )}

              {['Veicular Abastecimento', 'Trator Abastecimento', 'Quadri Abastecimento'].includes(localData.tipo) && (
                <div className="border border-amber-200 bg-amber-50/50 rounded-xl p-4">
                  <span className={`${sectionTitle} text-amber-600`}><Gauge size={12}/> Abastecimento</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelBase}><Gauge size={11}/> Litros</label>
                      <input inputMode="decimal" value={localData.litros_combustivel || ''} onChange={e => setField('litros_combustivel', e.target.value)} onBlur={e => { const v = formatarLitros(e.target.value); setField('litros_combustivel', v); persist('litros_combustivel', v); }} className={inputBase} placeholder="Ex: 150,00" />
                    </div>
                    <div>
                      <label className={labelBase}><Gauge size={11}/> Tipo de Combustível</label>
                      <select value={localData.combustivel || ''} onChange={e => { setField('combustivel', e.target.value); persist('combustivel', e.target.value || null); }} className={inputBase}>
                        <option value="">Não informado</option>
                        {['Gasolina Comum', 'Gasolina Aditivada', 'Etanol', 'Diesel', 'Diesel S10', 'Arla 32'].map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Observações */}
              <div>
                <label className={labelBase}><FileText size={11}/> Observações</label>
                <textarea spellCheck lang="pt-BR" value={localData.obs || ""} onChange={e => { setField('obs', e.target.value); e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }} onBlur={e => persist('obs', e.target.value)} onFocus={e => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }} className={`${inputBase} min-h-[80px] resize-none overflow-hidden`} placeholder="Descrição, justificativa..." style={{ height: 'auto' }} ref={el => { if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }} />
              </div>

              {/* ── DIVISOR ── */}
              <div className="border-t border-zinc-200" />

              {/* ── FINANCEIRO ── */}
              <div>
                <span className={`${sectionTitle} text-black`}><CreditCard size={12}/> Financeiro</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div ref={fornDropdownRef} className="relative">
                    <label className={labelBase}><Store size={11}/> Fornecedor</label>
                    <input
                      type="text"
                      value={fornBusca}
                      onChange={e => { setFornBusca(e.target.value); setFornDropdownOpen(true); }}
                      onFocus={() => setFornDropdownOpen(true)}
                      placeholder="Pesquisar..."
                      className={inputBase}
                    />
                    {fornDropdownOpen && (
                      <div className="absolute z-[70] mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-xl max-h-52 overflow-auto">
                        {localData.fornecedor && (
                          <button type="button" onClick={() => { persist('fornecedor', ''); setFornBusca(''); setFornDropdownOpen(false); }}
                            className="w-full px-4 py-2 text-left text-xs text-orange-500 hover:bg-orange-50 border-b border-zinc-100">
                            Remover seleção
                          </button>
                        )}
                        {fornecedoresBanco
                          .filter((f: any) => f.nome?.toLowerCase().includes(fornBusca.toLowerCase()))
                          .map((f: any, i: number) => (
                            <button type="button" key={`${f.nome}-${i}`}
                              onClick={() => { persist('fornecedor', f.nome); setFornBusca(f.nome); setFornDropdownOpen(false); }}
                              className={`w-full px-4 py-2 text-left text-sm hover:bg-zinc-50 border-b border-zinc-50 ${localData.fornecedor === f.nome ? 'bg-orange-50 font-semibold' : 'text-black'}`}>
                              {f.nome}
                            </button>
                          ))
                        }
                        {fornecedoresBanco.filter((f: any) => f.nome?.toLowerCase().includes(fornBusca.toLowerCase())).length === 0 && (
                          <p className="px-4 py-3 text-xs text-black text-center">Nenhum fornecedor encontrado</p>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className={labelBase}><Receipt size={11}/> Nota Fiscal</label>
                    <input value={localData.numero_nota || ''} onChange={e => setField('numero_nota', e.target.value)} onBlur={e => persist('numero_nota', e.target.value)} className={inputBase} placeholder="Nº do documento" />
                  </div>
                </div>

                {/* Ler a nota anexada (chave da DANFE → IA → Omie); grava só com "Usar estes dados" */}
                <LeituraNota
                  reqId={req.id}
                  campos={['foto_nf', 'foto_nf2', 'foto_nf3', 'foto_nf4', 'foto_nf5'].filter(c => !!localData[c] && !String(localData[c]).startsWith('SupaAtualizarReq_Images/'))}
                  gatilho={gatilhoNota}
                  urlDe={(c) => getUrlAnexo(localData[c])}
                  valorReq={localData.valor_despeza}
                  fornecedorReq={localData.fornecedor || ''}
                  numeroReq={localData.numero_nota || ''}
                  onAplicar={(campos) => {
                    for (const [k, v] of Object.entries(campos)) { setField(k, v); persist(k, v); }
                    if (campos.valor_despeza) setValorDespesaFmt(campos.valor_despeza);
                    if (campos.fornecedor) setFornBusca(campos.fornecedor);
                  }}
                />

                {/* Valor da despesa */}
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-3">
                  <label className="text-[13px] font-bold text-orange-600 uppercase tracking-wider block mb-2">Custo Real</label>
                  <div className="flex items-center gap-2">
                    <span className="text-orange-600 text-lg font-bold select-none">R$</span>
                    <input
                      inputMode="decimal"
                      value={valorDespesaFmt}
                      onChange={e => setValorDespesaFmt(formatarMoeda(e.target.value))}
                      onBlur={() => { const raw = parseMoeda(valorDespesaFmt); if (parseValorBR(raw) !== parseValorBR(req.valor_despeza)) persist('valor_despeza', raw); }}
                      className="w-full text-xl font-bold text-orange-700 bg-white border border-orange-200 rounded-lg px-3 py-2 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all placeholder:text-orange-200"
                      placeholder="0,00"
                    />
                  </div>
                </div>

                {/* Aprovação da compra (12/11/2026) — 17/11: só mostra quando já aprovada; o novo é a Autorização do Diretor */}
                {localData.compra_aprovada_por && <div className={`flex flex-wrap items-center gap-2 rounded-xl border p-3 mb-3 ${localData.compra_aprovada_por ? 'bg-emerald-50 border-emerald-200' : 'bg-zinc-50 border-zinc-200'}`}>
                  <ShieldCheck size={16} className={localData.compra_aprovada_por ? 'text-emerald-600' : 'text-black'} />
                  {localData.compra_aprovada_por ? (
                    <span className="text-sm text-emerald-800 flex-1 min-w-0">
                      Compra aprovada por <b>{localData.compra_aprovada_por}</b>
                      {localData.compra_aprovada_em && <> em {new Date(localData.compra_aprovada_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</>}
                    </span>
                  ) : (
                    <span className="text-sm text-black flex-1 min-w-0">Compra ainda não aprovada</span>
                  )}
                  {podeAprovarCompra && (localData.compra_aprovada_por ? (
                    <button type="button" disabled={aprovando} onClick={() => aprovarCompra('retirar')}
                      className="min-h-[40px] px-3 rounded-lg border border-zinc-300 bg-white text-sm text-black hover:bg-zinc-100 disabled:opacity-60">
                      Retirar aprovação
                    </button>
                  ) : (
                    <button type="button" disabled={aprovando} onClick={() => aprovarCompra('aprovar')}
                      className="min-h-[40px] px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 disabled:opacity-60 flex items-center gap-1.5">
                      <Check size={14} /> {aprovando ? 'Gravando…' : 'Aprovar compra'}
                    </button>
                  ))}
                </div>}

                {/* Cotação */}
                <div className="flex items-center gap-3 mb-2">
                  <button
                    onClick={() => setModalCotacaoAberto(true)}
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 hover:bg-orange-100 transition-all text-sm font-semibold"
                  >
                    <ClipboardList size={14} />
                    Cotações ({fornecedoresVisiveis})
                  </button>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={cotacaoData.incluir_pdf !== false}
                      onChange={async (e) => {
                        const val = e.target.checked;
                        const novo = { ...cotacaoData, id: req.id, incluir_pdf: val };
                        setCotacaoData(novo);
                        await gravarCotacao(novo);
                      }}
                      className="w-3.5 h-3.5 accent-orange-600 cursor-pointer"
                    />
                    <span className="text-xs text-black">No PDF</span>
                  </label>
                </div>
                {(() => {
                  const fornDe = (n: unknown) => { const k = Number(n); return k ? (cotacaoData[`fornecedor${k}`] || `Cotação ${k}`) : ''; };
                  const ind = fornDe(cotacaoData.indicada);
                  const comp = fornDe(cotacaoData.comprada);
                  const falta = precisaMarcarComprada(cotacaoData, localData);
                  if (!ind && !comp && !falta) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-2 mb-2 text-[13px] text-black">
                      {ind && <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300"><Star size={12} fill="currentColor" className="text-amber-500" /> Indicada: <b>{ind}</b></span>}
                      {comp && <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-300"><ShoppingCart size={12} className="text-emerald-600" /> Comprada: <b>{comp}</b></span>}
                      {falta && (
                        <button type="button" onClick={() => setEscolherComprada(true)}
                          className="min-h-[36px] px-3 rounded-lg bg-amber-100 border border-amber-400 text-amber-900 font-semibold hover:bg-amber-200">
                          Falta marcar a cotação comprada
                        </button>
                      )}
                    </div>
                  );
                })()}

                {req.enviado_financeiro_data && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 mt-2">
                    <Check size={13} className="text-emerald-600" />
                    <span className="text-sm text-emerald-700">Enviado ao financeiro em <strong>{new Date(req.enviado_financeiro_data.length > 10 ? req.enviado_financeiro_data : req.enviado_financeiro_data + 'T12:00:00').toLocaleDateString('pt-BR')}</strong></span>
                  </div>
                )}

                {/* FOI PAGO? (25/11/2026) — marcada, o PDF sai com o carimbo verde PAGO.
                    Só aparece com a coluna no banco (sql/requisicao-pago.sql). Não passa
                    pela trava de edição: pagar não muda o que foi pedido. */}
                {'pago' in localData && (
                  <label className={`flex items-center gap-3 min-h-[44px] px-3 mt-2 rounded-lg border ${localData.pago ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-zinc-200'} ${podeEditar ? 'cursor-pointer' : 'opacity-60'}`}>
                    <input
                      type="checkbox"
                      checked={!!localData.pago}
                      disabled={!podeEditar}
                      onChange={(e) => {
                        const pago = e.target.checked;
                        const dados = { pago, pago_em: pago ? new Date().toISOString() : null, pago_por: pago ? (userProfile?.nome || userEmail || null) : null };
                        setLocalData((prev: any) => ({ ...prev, ...dados }));
                        onUpdate(req.id, dados);
                      }}
                      className="w-5 h-5 accent-emerald-600 cursor-pointer"
                    />
                    <span className="text-sm font-semibold text-black">Foi pago?</span>
                    {localData.pago && (
                      <span className="text-[13px] text-emerald-800">
                        PAGO{localData.pago_por ? ` · marcado por ${localData.pago_por}` : ''}{localData.pago_em ? ` em ${new Date(localData.pago_em).toLocaleDateString('pt-BR')}` : ''}
                      </span>
                    )}
                  </label>
                )}

              </div>

              {/* ── DIVISOR ── */}
              <div className="border-t border-zinc-200" />

              {/* ── ANEXOS ── */}
              <div>
                <span className={`${sectionTitle} text-black`}><Paperclip size={12}/> Anexos</span>
                <div className="space-y-2">
                  {/* Até 5 NFs: o próximo slot vazio só aparece quando o anterior
                      foi preenchido. Slots 2..5 exigem a coluna no banco (senão
                      a chave nem vem no select * e o slot fica escondido). */}
                  {CAMPOS_NF
                    .filter((f, i) => i === 0 || f in localData)
                    .filter((f, i, lista) => i === 0 || !!localData[f] || !!localData[lista[i - 1]])
                    .map((f, i) => renderAnexo(i === 0 ? 'Nota Fiscal' : `Nota Fiscal ${i + 1}`, f, <Camera size={14}/>))}
                  {renderAnexo('Boleto', 'boleto_fornecedor', <Receipt size={14}/>)}
                  {renderAnexo('Recibo / Outros', 'recibo_fornecedor', <Paperclip size={14}/>)}
                </div>

                {anexosNoDrive.length > 0 && (
                  <div className="mt-2 text-[13px] text-black">
                    {anexosNoDrive.map(a => a.label).join(', ')} está no Drive antigo e não entra na impressão — abra pelo olhinho.
                  </div>
                )}
              </div>


              {/* ── VÍNCULOS (07/12/2026): grupos, tickets, custo de evento, desconto do técnico e o link — recolhido ── */}
              <div className="border-t border-zinc-200" />
              <details className="rounded-xl border border-zinc-200 bg-white [&[open]>summary_.seta]:rotate-180">
                <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer list-none select-none">
                  <Link2 size={14} className="text-zinc-600 shrink-0" />
                  <span className="text-[13px] font-bold uppercase tracking-wider text-black">Vínculos</span>
                  <span className="text-[12px] text-zinc-600 truncate">
                    {gruposDaReq.length === 0 ? 'grupos, tickets, evento, link' : `${gruposDaReq.length === 1 ? gruposDaReq[0].nome : gruposDaReq.length + ' grupos'} · tickets, evento, link`}
                  </span>
                  <ChevronDown size={16} className="seta ml-auto text-zinc-500 transition-transform shrink-0" />
                </summary>
                <div className="px-4 pb-4 space-y-4">
                  {/* ── LINK DIRETO ── */}
                  {/* Cada requisição tem o próprio endereço; copiar aqui pra colar no
                      chat/WhatsApp e a pessoa cair direto neste card. */}
                  <div className="flex items-center gap-3 bg-white border border-zinc-200 rounded-xl px-4 py-2.5">
                    <Link2 size={15} className="text-black shrink-0" />
                    <span className="text-[13px] text-black font-mono truncate flex-1" title={linkDaReq}>
                      /requisicoes?req={req.id}
                    </span>
                    <button onClick={copiarLink}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all shrink-0 ${
                        linkCopiado ? 'bg-emerald-500 text-white' : 'bg-zinc-100 text-black hover:bg-orange-600 hover:text-white'
                      }`}>
                      {linkCopiado ? <><Check size={14} /> Copiado!</> : <><Link2 size={14} /> Copiar link</>}
                    </button>
                  </div>

                  {/* ── OUTRAS REQUISIÇÕES DO MESMO GRUPO — sempre à vista quando a req está num grupo ── */}
                  {gruposDaReq.map((g: any) => (
                    <div key={`ver-${g.id}`} className="bg-orange-50/60 border border-orange-200 rounded-xl px-4 py-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Layers size={14} className="text-orange-600 shrink-0" />
                        <span className="text-[13px] font-bold text-black">Requisições do grupo {g.nome}</span>
                        {g.status !== 'aberto' && <span className="text-[10px] uppercase text-black">({g.status})</span>}
                      </div>
                      <ReqsDoGrupo membros={g.membros || []} reqAtual={Number(req.id)} />
                    </div>
                  ))}

                  {/* ── GRUPOS (coletivos) — dropdown pra não poluir ── */}
                  {/* Fechado mostra só o resumo (quantos grupos). Abre ao clicar. */}
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl">
                    <button type="button" onClick={() => setGruposAberto(o => !o)}
                      className="w-full flex items-center gap-2 px-4 py-3 text-left">
                      <FolderOpen size={14} className="text-orange-600 shrink-0" />
                      <span className="text-[13px] font-bold text-black">Grupos</span>
                      <span className="text-[12px] text-black">
                        {gruposDaReq.length === 0 ? 'nenhum grupo' : gruposDaReq.length === 1 ? gruposDaReq[0].nome : `${gruposDaReq.length} grupos`}
                      </span>
                      {gruposDaReq.length > 0 && (() => {
                        const outras = new Set(gruposDaReq.flatMap((g: any) => (g.membros || []).map(Number)).filter((n: number) => n !== Number(req.id))).size;
                        return outras > 0 ? <span className="text-[12px] font-semibold text-orange-700">· {outras} {outras === 1 ? 'outra requisição' : 'outras requisições'}</span> : null;
                      })()}
                      <ChevronDown size={16} className={`ml-auto text-black transition-transform ${gruposAberto ? 'rotate-180' : ''}`} />
                    </button>
                    {gruposAberto && (
                      <div className="px-4 pb-3 -mt-1">
                        {gruposDaReq.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-2">
                            {gruposDaReq.map((g: any) => (
                              <span key={g.id} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-orange-700 bg-orange-50 border border-orange-200 rounded-full pl-2.5 pr-1.5 py-1">
                                <button onClick={() => onExpandirGrupo?.(g.id)} title="Expandir grupo no kanban" className="hover:underline flex items-center gap-1"><FolderOpen size={12} /> {g.nome}</button>
                                {g.status !== 'aberto' && <span className="text-[9px] uppercase text-black">({g.status})</span>}
                                {podeEditar && (
                                  <button onClick={() => alterarGrupoReq(g.id, 'remove')} title="Remover deste grupo" className="ml-0.5 w-4 h-4 flex items-center justify-center rounded-full text-orange-400 hover:bg-orange-200 hover:text-orange-700"><X size={11} /></button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                        {podeEditar && gruposDisponiveis.length > 0 ? (
                          <div className="flex items-center gap-2">
                            <select value={grupoParaAdd} onChange={e => setGrupoParaAdd(e.target.value)} className="text-[13px] bg-white border border-zinc-200 rounded-lg px-2 py-1.5 outline-none focus:border-orange-400 flex-1 max-w-[240px]">
                              <option value="">Adicionar a um grupo...</option>
                              {gruposDisponiveis.map((g: any) => <option key={g.id} value={g.id}>{g.nome}</option>)}
                            </select>
                            <button onClick={() => grupoParaAdd && alterarGrupoReq(Number(grupoParaAdd), 'add')} disabled={!grupoParaAdd}
                              className="text-[12px] font-bold text-white bg-orange-600 px-3 py-1.5 rounded-lg hover:bg-orange-700 disabled:opacity-40 flex items-center gap-1"><Plus size={13} /> Adicionar</button>
                          </div>
                        ) : gruposDaReq.length === 0 && (
                          <span className="text-[12px] text-black italic">esta requisição não está em nenhum grupo</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ── TICKETS que apontam pra esta requisição (tickets_vinculos) ── */}
                  {/* Só leitura aqui; o vínculo é feito de dentro do ticket. */}
                  {temAcesso('tickets') && <TicketsDaReq reqId={req.id} ativo={modalAberto} />}

                  {/* ── custo de evento/campanha do Marketing (24/11/2026) — só aparece pra quem tem o módulo ── */}
                  <CustoDeEventoReq reqId={req.id} ativo={modalAberto} />

                  {/* ── cobrada do técnico (desconto lançado com a comissão no Centro do Pós-Vendas) ── */}
                  <DescontoTecnicoReq reqId={req.id} ativo={modalAberto} />
                </div>
              </details>
            </div>
          </div>
        </div>
      )}
      <HistoricoModal reqId={req.id} titulo={req.titulo} open={histAberto} onClose={() => setHistAberto(false)} />
      {escolherComprada && (
        <EscolherCotacaoComprada
          cotacao={cotacaoData}
          onEscolher={async (n) => { await marcarCotacao('comprada', n); setEscolherComprada(false); }}
          onFechar={() => setEscolherComprada(false)}
        />
      )}
      {ocorrenciaAberta && (
        <OcorrenciaFuncionarioModal requisicaoId={Number(req.id)} sugeridos={[req.solicitante, req.criado_por].filter(Boolean)} onFechar={() => setOcorrenciaAberta(false)} />
      )}
      {dlgImprimir && (
        <DialogoImprimirReq
          req={{ ...localData, id: req.id }}
          onFechar={() => setDlgImprimir(false)}
          onImprimir={(folhas, opcoes) => imprimir(folhas, opcoes?.comCotacao)}
        />
      )}

      {/* Arquivo solto na requisição: anexar como o quê? (09/12/2026) */}
      {soltos && (
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setSoltos(null); }}>
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-zinc-200 p-5">
            <div className="text-base font-bold text-black">Anexar na REQ {req.id} como:</div>
            <div className="text-[13px] text-zinc-600 mt-1 truncate" title={soltos.map((f) => f.name).join(', ')}>
              {soltos.length === 1 ? soltos[0].name : `${soltos.length} fotos (viram um PDF só)`}
            </div>
            <div className="grid gap-2 mt-4">
              {([
                { campo: notaLivre, label: notaLivre && notaLivre !== 'foto_nf' ? `Nota Fiscal ${CAMPOS_NF.indexOf(notaLivre as never) + 1}` : 'Nota Fiscal', icone: <Camera size={18} />, extra: notaLivre ? (localData.foto_nf ? 'Já tem nota: entra como a próxima' : '') : 'Já tem 5 notas' },
                { campo: 'boleto_fornecedor', label: 'Boleto', icone: <Receipt size={18} />, extra: localData.boleto_fornecedor ? 'Já tem boleto: vai trocar' : '' },
                { campo: 'recibo_fornecedor', label: 'Recibo / Outros', icone: <Paperclip size={18} />, extra: localData.recibo_fornecedor ? 'Já tem recibo: vai trocar' : '' },
              ]).map((o) => (
                <button key={o.label} type="button" disabled={!o.campo} onClick={() => o.campo && anexarSoltosComo(o.campo, o.label)}
                  className="flex items-center gap-3 min-h-[52px] px-4 rounded-xl border border-zinc-200 text-left hover:border-orange-500 hover:bg-orange-50 transition-all disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-zinc-200">
                  <span className="text-orange-600 shrink-0">{o.icone}</span>
                  <span className="flex-1">
                    <span className="block text-[15px] font-semibold text-black">{o.label}</span>
                    {o.extra && <span className="block text-[12px] text-zinc-600">{o.extra}</span>}
                  </span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setSoltos(null)} className="mt-3 w-full min-h-[40px] rounded-xl text-sm text-zinc-700 hover:bg-zinc-100">Cancelar</button>
          </div>
        </div>
      )}

      {recorte && (
        <RecorteAnexo
          arquivo={recorte.arquivo}
          titulo={recorte.label}
          onCancelar={() => setRecorte(null)}
          onConfirmar={(cortado) => { const cb = recorte.aoConfirmar; setRecorte(null); cb(cortado); }}
        />
      )}
    </div>
  );
}
