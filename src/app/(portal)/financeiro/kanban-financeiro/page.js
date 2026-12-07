'use client'
import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { confirmarTipoAnexo } from '@/lib/financeiro/leitor-anexos'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/hooks/useAuth'
import { usePermissoes } from '@/hooks/usePermissoes'
import { useAuditLog } from '@/hooks/useAuditLog'
import { notificarAdminsClient } from '@/hooks/useNotificarAdmins'
import { autoEnviarENotificar, resolverCnpj } from '@/lib/financeiro/envioBoleto'
import ConfigEmailEnvioModal from '@/components/financeiro/ConfigEmailEnvioModal'
import { formatarDataBR, formatarMoeda, calcTempo } from '@/lib/financeiro/utils'
import { STATUS_CONFIG_NF as STATUS_CONFIG, exigeComprovantePago, temComprovantePago } from '@/lib/financeiro/constants'
import {
  X, PlusCircle, FileText, Download,
  CheckCircle, Upload, Send,
  Calendar, CreditCard, ArrowLeft,
  CheckCheck, Eye, ClipboardList, Search, Trash2, RefreshCw, AlertCircle, Lock, DollarSign, Barcode, Check, Clock, Link2, ChevronLeft, ChevronRight, Mail
} from 'lucide-react'
import { authHeaders } from '@/lib/auth/client'
import FinanceiroNav from '@/components/financeiro/FinanceiroNav'
import { marcarMinhaAcao } from '@/components/financeiro/NotificationSystem'
import { anotarGrupos, ehFilhoDeGrupo, sincronizarFilhosComPai, nfsLabel } from '@/lib/financeiro/grupo'
import { dataDiasAtras, ehBoleto30 } from '@/lib/financeiro/vencidos'
import { paginar } from '@/lib/db/paginar'
import { podeRecobrar, hojeBR } from '@/lib/financeiro/fases-automaticas'
import { pedirRecobranca } from '@/lib/financeiro/recobranca-client'
import AgruparCardsModal from '@/components/financeiro/AgruparCardsModal'
import GrupoDoCardBox from '@/components/financeiro/GrupoDoCardBox'

// --- COMPONENTE KANBAN PRINCIPAL ---
export default function KanbanFinanceiro() {
const { userProfile } = useAuth()
const { isAdmin } = usePermissoes(userProfile?.id)
const { log: auditLog } = useAuditLog()
const isFinanceiro = userProfile?.funcao === 'Financeiro' || isAdmin // financeiro (e admin) pode marcar pago sem comprovante
const [chamados, setChamados] = useState([]);
const [tarefaSelecionada, setTarefaSelecionada] = useState(null);
// Refs: o canal realtime é criado no 1º render — sem isso ele lia o card aberto e o carregarDados VELHOS
const tarefaSelRef = useRef(null);
useEffect(() => { tarefaSelRef.current = tarefaSelecionada; }, [tarefaSelecionada]);
const [cardSemEmail, setCardSemEmail] = useState(null); // envio automático parou: quem gerou não tem e-mail de envio
const [cardLogs, setCardLogs] = useState([]);   // histórico (audit_log) do card aberto

const [filtroBusca, setFiltroBusca] = useState('');
const [agruparOpen, setAgruparOpen] = useState(false);   // modal "Juntar cards" (boleto único)

const [fileBoleto, setFileBoleto] = useState(null);
const carregarTimeoutRef = useRef(null);
const router = useRouter();

const notificarMovimento = (t, novoStatus, descExtra) => {
  const label = `NF #${t.id} - ${t.nom_cliente || t.tarefa || ''}`;
  const statusLabels = { gerar_boleto: 'Gerar Boleto', enviar_cliente: 'Enviar ao Cliente', aguardando_vencimento: 'Aguardando Cliente', pago: 'Pago', vencido: 'Vencido', concluido: 'Concluído' };
  marcarMinhaAcao('Chamado_NF', t.id, {
    titulo: `Card movimentado → ${statusLabels[novoStatus] || novoStatus}`,
    descricao: descExtra || label,
    link: `/financeiro/kanban-financeiro?id=${t.id}`,
    userId: userProfile?.id,
    alvo: userProfile?.funcao === 'Financeiro' ? 'posvendas' : 'financeiro',
  });
};

const colunas = [
  { id: 'gerar_boleto', titulo: 'Gerar boleto' },
  { id: 'enviar_cliente', titulo: 'Enviar para cliente' },
  { id: 'aguardando_vencimento', titulo: 'Aguardando cliente' },
  { id: 'sem_boleto', titulo: 'Cliente sem boleto' },
  { id: 'pago', titulo: 'Pago' },
  { id: 'vencido', titulo: 'Vencido' }
];
const cardsDaColuna = (col, lista) => lista.filter(c => {
  if (col.id === 'pago') return (c.status === 'pago' || c.status === 'concluido');
  if (col.id === 'gerar_boleto') return (c.status === 'gerar_boleto' || c.status === 'validar_pix');
  return c.status === col.id;
});

// Navegar no quadro (José, 06/11/2026: "meio ruim para navegar"). A tela ocupa só o que sobra abaixo do
// cabeçalho e da faixa (antes um calc fixo com 64px deixava 20px a mais e a página rolava junto com as
// colunas); atalhos levam a cada coluna e as setas andam uma coluna por vez.
const telaRef = useRef(null);
const quadroRef = useRef(null);
useEffect(() => {
  const el = telaRef.current;
  if (!el) return;
  const ajustar = () => { el.style.height = `${Math.max(360, window.innerHeight - (el.getBoundingClientRect().top + window.scrollY))}px`; };
  ajustar();
  window.addEventListener('resize', ajustar);
  return () => window.removeEventListener('resize', ajustar);
}, []);
const irParaColuna = (id) => document.getElementById(`fin-k-col-${id}`)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
const andarQuadro = (lado) => quadroRef.current?.scrollBy({ left: lado * 316, behavior: 'smooth' });

// Link com ?id= (avisos do sino e do card): abre o card quando a lista chega (11/2026).
// Sem useSearchParams para não precisar de <Suspense>; card concluído há mais de 60 dias
// não está na lista e o quadro abre normal.
const idDoLinkRef = useRef(null);
useEffect(() => {
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id || idDoLinkRef.current === id || chamados.length === 0) return;
  const card = chamados.find((c) => String(c.id) === id);
  if (card) { idDoLinkRef.current = id; setTarefaSelecionada(card); }
}, [chamados]);

const carregarDados = async () => {
  try {
    // Pago/Vencido automáticos rodam no servidor: conferem o Omie e ficam no histórico (29/10/2026)
    try { await fetch('/api/financeiro/fases-automaticas', { method: 'POST', headers: { ...(await authHeaders()) } }); } catch {}
    // Concluídos: só os com vencimento nos últimos 60 dias (aparecem esmaecidos na coluna Pago).
    // Não usa status_changed_at: a coluna ainda não existe no banco (sql/financeiro-status-changed-at.sql).
    // Paginado: limite de 1000 do PostgREST.
    const corteConcluidos = dataDiasAtras(60);
    const { data } = await paginar((de, ate) => supabase.from('Chamado_NF').select('*')
      .neq('status', 'excluido')
      .or(`status.neq.concluido,vencimento_boleto.gte.${corteConcluidos}`)
      .order('id', { ascending: false }).range(de, ate));
    await sincronizarFilhosComPai(data); // cards agrupados espelham o status do card principal
    const hoje = new Date(); hoje.setHours(0,0,0,0);

    // --- AUTO-MOVE: gerar_boleto + boleto anexado -> enviar_cliente ---
    const formasSemBoleto = ['Pix', 'Cartão a vista', 'Cartão Parcelado'];
    const paraAutoMoverEnviar = (data || []).filter(c =>
      !c.grupo_pai_id &&
      (c.status === 'gerar_boleto' || c.status === 'validar_pix') &&
      c.anexo_boleto &&
      !formasSemBoleto.includes(c.forma_pagamento)
    );
    if (paraAutoMoverEnviar.length > 0) {
      await Promise.all(paraAutoMoverEnviar.map(c =>
        supabase.from('Chamado_NF').update({ status: 'enviar_cliente', tarefa: 'Enviar para o Cliente', setor: 'Pós-Vendas' }).eq('id', c.id)
      ));
      paraAutoMoverEnviar.forEach(c => {
        const idx = (data || []).findIndex(d => d.id === c.id);
        if (idx !== -1) data[idx] = { ...data[idx], status: 'enviar_cliente', tarefa: 'Enviar para o Cliente', setor: 'Pós-Vendas' };
      });
    }


    // --- HELPER: calcula estado de cada parcela ---
    const calcParcelas = (c) => {
      const qtd = parseInt(c.qtd_parcelas || 1);
      const valorUnit = (c.valor_servico || 0) / qtd;
      const rawDatas = (c.datas_parcelas || '').split(/[\s,]+/).filter(d => d.includes('-'));
      // Corrige registros antigos que salvaram a parcela 1 dentro de datas_parcelas
      if (rawDatas.length > 0 && rawDatas[0] === c.vencimento_boleto) rawDatas.shift();
      const datas = [c.vencimento_boleto, ...rawDatas];
      const hoje3 = new Date(hoje); hoje3.setDate(hoje3.getDate() + 3);
      return Array.from({ length: qtd }, (_, i) => {
        const comp = i === 0 ? (c.comprovante_pagamento_p1 || c.comprovante_pagamento) : c[`comprovante_pagamento_p${i + 1}`];
        const dtStr = datas[i] || null;
        const dt = dtStr ? new Date(dtStr + 'T00:00:00') : null;
        let estado;
        if (comp) estado = 'pago';
        else if (dt && dt < hoje) estado = 'vencido';
        else if (dt && dt <= hoje3) estado = 'proximo';
        else estado = 'futuro';
        return {
          num: i + 1,
          data: dtStr,
          valor: valorUnit,
          comprovante: comp || null,
          estado,
          campo_comprovante: i === 0 ? 'comprovante_pagamento_p1' : `comprovante_pagamento_p${i + 1}`
        };
      });
    };

    const processados = (data || []).map(c => {
      const isBoletoParc = c.forma_pagamento === 'Boleto Parcelado';
      const isCartaoParc = c.forma_pagamento === 'Cartão Parcelado';

      const parcelas_info = isBoletoParc ? calcParcelas(c) : null;

      let isPagamentoRealizado = false;
      if (isBoletoParc && parcelas_info) {
        isPagamentoRealizado = parcelas_info.every(p => p.estado === 'pago');
      } else {
        isPagamentoRealizado = !!(c.comprovante_pagamento || c.comprovante_pagamento_p1);
      }

      const parcelaVencida = isBoletoParc && parcelas_info ? parcelas_info.some(p => p.estado === 'vencido') : false;
      const parcelaProxima = isBoletoParc && parcelas_info ? parcelas_info.some(p => p.estado === 'proximo') : false;

      return {
        ...c,
        valor_exibicao: c.valor_servico,
        isPagamentoRealizado,
        parcelaVencida,
        parcelaProxima,
        parcelas_info
      };
    });

    const anotados = anotarGrupos(processados); // pais ganham grupo_filhos (cards juntados)
    setChamados(anotados);

    const aberta = tarefaSelRef.current;
    if (aberta) {
      const itemAtualizado = anotados.find(x => x.id === aberta.id);
      if (itemAtualizado) setTarefaSelecionada(itemAtualizado);
    }
  } catch (err) { console.error("Erro ao carregar dados:", err); }
}

const carregarRef = useRef(carregarDados);
useEffect(() => { carregarRef.current = carregarDados; });
const carregarComDebounce = () => {
  if (carregarTimeoutRef.current) clearTimeout(carregarTimeoutRef.current);
  carregarTimeoutRef.current = setTimeout(() => carregarRef.current(), 600);
};

useEffect(() => {
    const channel = supabase
      .channel('kanban_realtime_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Chamado_NF' }, carregarComDebounce)
      .subscribe();
    return () => { supabase.removeChannel(channel); if (carregarTimeoutRef.current) clearTimeout(carregarTimeoutRef.current); };
}, []);

useEffect(() => {
  if (userProfile) carregarDados()
}, [userProfile]);

// Histórico (audit_log) do card aberto — o que cada usuário fez NELE
const carregarCardLogs = async (id) => {
  if (!id) { setCardLogs([]); return; }
  const { data: logs } = await supabase.from('audit_log')
    .select('created_at, acao, user_id, user_nome, detalhes')
    .eq('entidade', 'Chamado_NF').eq('entidade_id', String(id))
    .order('created_at', { ascending: false }).limit(40);
  const ids = [...new Set((logs || []).map(l => l.user_id).filter(Boolean))];
  let nomes = {};
  if (ids.length) {
    const { data: us } = await supabase.from('financeiro_usu').select('id, nome').in('id', ids);
    nomes = Object.fromEntries((us || []).map(u => [u.id, u.nome]));
  }
  setCardLogs((logs || []).map(l => ({ ...l, nome: l.user_nome || nomes[l.user_id] || 'Usuário' })));
};
useEffect(() => { carregarCardLogs(tarefaSelecionada?.id); }, [tarefaSelecionada?.id]);

// Para onde o boleto deste cliente é enviado (tabela EnvioBoleto) — mostrado em todas as fases
const [envioPref, setEnvioPref] = useState(null); // null = carregando | { doc, metodo, email, whatsapp, vazio? }
const [envioEdit, setEnvioEdit] = useState(null); // null = só mostrando | { metodo, email, whatsapp } = editando
const [envioSalvando, setEnvioSalvando] = useState(false);
useEffect(() => {
  const card = tarefaSelecionada;
  setEnvioEdit(null);
  if (!card?.id) { setEnvioPref(null); return; }
  let ativo = true;
  setEnvioPref(null);
  (async () => {
    const doc = await resolverCnpj(card);
    if (!doc) { if (ativo) setEnvioPref({ doc: '', vazio: true }); return; }
    const { data } = await supabase.from('EnvioBoleto').select('metodo, email, whatsapp').eq('cnpj_cpf', doc).maybeSingle();
    let sugestao = '';
    if (!data?.email) {
      // Sem e-mail de boleto: sugere o e-mail do cadastro do cliente (Pasta/Omie) para só confirmar.
      // Ignora e-mail da própria Nova (às vezes cadastrado no lugar do cliente).
      const { data: cads } = await supabase.from('portal_nt_clientes_cadastro_omie').select('email').eq('cnpj_cpf', doc).not('email', 'is', null).limit(2);
      sugestao = String((cads || []).map(c => c.email).find(e => e && !/novatratores/i.test(e)) || '');
    }
    if (ativo) setEnvioPref(data ? { doc, ...data, sugestao } : { doc, vazio: true, sugestao });
  })();
  return () => { ativo = false; };
}, [tarefaSelecionada?.id]);

// Grava o e-mail/WhatsApp de envio do cliente (mesma tabela e mesmo formato da tela de preferência)
const salvarEnvioPref = async () => {
  const card = tarefaSelecionada;
  if (!envioEdit || !envioPref?.doc) return;
  const emails = String(envioEdit.email || '').split(/[,;\s]+/).map(e => e.trim()).filter(Boolean);
  const whats = String(envioEdit.whatsapp || '').trim();
  const invalido = emails.find(e => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  if (invalido) { alert(`E-mail inválido: ${invalido}`); return; }
  if (envioEdit.metodo === 'email' && !emails.length) { alert('Informe ao menos um e-mail.'); return; }
  if (envioEdit.metodo === 'whatsapp' && !whats) { alert('Informe o número de WhatsApp.'); return; }
  setEnvioSalvando(true);
  // A rota grava no EnvioBoleto (principal) e leva o e-mail para o cadastro do Omie / Pasta do Cliente
  let out = {};
  try {
    const res = await fetch('/api/financeiro/email-boleto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ cnpj: envioPref.doc, metodo: envioEdit.metodo, email: emails.join(', '), whatsapp: whats, nome: card?.nom_cliente || '' }),
    });
    out = await res.json().catch(() => ({}));
    if (!res.ok) { setEnvioSalvando(false); alert(out.error || 'Erro ao salvar o e-mail de envio.'); return; }
  } catch { setEnvioSalvando(false); alert('Sem conexão. O e-mail não foi salvo.'); return; }
  setEnvioSalvando(false);
  const row = out.row || {};
  setEnvioPref({ doc: envioPref.doc, metodo: row.metodo, email: row.email, whatsapp: row.whatsapp });
  setEnvioEdit(null);
  const falhasOmie = (out.omie || []).filter(r => !r.ok);
  if (falhasOmie.length) alert(`E-mail do boleto salvo, mas o cadastro do Omie não foi atualizado:\n${falhasOmie.map(f => `${f.empresa}: ${f.erro}`).join('\n')}`);
  await auditLog({ sistema: 'financeiro', acao: 'editar', entidade: 'Chamado_NF', entidade_id: String(card.id), entidade_label: `NF #${card.id} - ${card.nom_cliente || ''}`, detalhes: { campo: 'envio_boleto', antes: { metodo: envioPref.metodo || null, email: envioPref.email || null, whatsapp: envioPref.whatsapp || null }, depois: { metodo: row.metodo, email: row.email, whatsapp: row.whatsapp }, omie: out.omie || [] } });
  carregarCardLogs(card.id);
};

const handleUpdateField = async (id, field, value) => {
      if (tarefaSelecionada?.status === 'concluido') return;
      // só age se houve MUDANÇA real (evita notificar ao só clicar/sair do campo)
      if (tarefaSelecionada && String(tarefaSelecionada.id) === String(id) && String(tarefaSelecionada[field] ?? '') === String(value ?? '')) return;
      const { error } = await supabase.from('Chamado_NF').update({ [field]: value }).eq('id', id);
      if (error) { alert('Erro ao salvar: ' + error.message); carregarDados(); return; }
      notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} alterou NF #${id}`, `Campo: ${field}`, `/financeiro/kanban-financeiro?id=${id}`)
      await auditLog({ sistema: 'financeiro', acao: 'editar', entidade: 'Chamado_NF', entidade_id: String(id), entidade_label: `NF #${id} - ${tarefaSelecionada?.nom_cliente || ''}`, detalhes: { campo: field, valor: value } });
      carregarCardLogs(id);
      carregarDados();
};

// Envio automático do boleto conforme a preferência salva — notifica sucesso/erro
const dispararEnvioAuto = (card) => {
  autoEnviarENotificar({
    card,
    remetente: userProfile?.nome,
    userId: userProfile?.id,
    audit: ({ acao, detalhes }) => {
      auditLog({ sistema: 'financeiro', acao, entidade: 'Chamado_NF', entidade_id: String(card.id), entidade_label: `NF #${card.id} - ${card.nom_cliente || ''}`, detalhes });
      carregarCardLogs(card.id);
    },
  }).then((r) => { if (r?.status === 'erro' && r.semConfig) setCardSemEmail(card); });
};

// Excluir card — somente admin
const excluirCard = async (t) => {
      if (!isAdmin || !t) return;
      if (t.grupo_filhos?.length) { alert('Este card tem NFs agrupadas. Remova os cards do grupo antes de excluir.'); return; }
      if (!window.confirm(`Tem certeza que deseja excluir o card #${t.id} de ${t.nom_cliente || '-'}?\n\nO card será removido do painel e o sync NÃO vai recriar ele.`)) return;
      const { error } = await supabase.from('Chamado_NF').update({ status: 'excluido' }).eq('id', t.id);
      if (error) { alert('Erro ao excluir: ' + error.message); return; }
      await auditLog({ sistema: 'financeiro', acao: 'excluir', entidade: 'Chamado_NF', entidade_id: String(t.id), entidade_label: `NF #${t.id} - ${t.nom_cliente || ''}` });
      notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} excluiu NF #${t.id}`, `Cliente: ${t.nom_cliente || ''}`, `/financeiro/kanban-financeiro?id=${t.id}`)
      setTarefaSelecionada(null);
      carregarDados();
};

const handleUpdateFileDirect = async (id, field, file) => {
      if(!file) return;
      try {
        const path = `anexos/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
        const { error: uploadError } = await supabase.storage.from('anexos').upload(path, file);
        if (uploadError) throw uploadError;
        const { data: linkData } = supabase.storage.from('anexos').getPublicUrl(path);

        let updateData = { [field]: linkData.publicUrl };

        if ((field === 'comprovante_pagamento' || field.startsWith('comprovante_pagamento_p')) && tarefaSelecionada?.status === 'aguardando_vencimento') {
          updateData.tarefa = 'Pagamento concluído';
        }

        // Auto-move: ao anexar boleto em card "gerar_boleto" → mover para "enviar_cliente"
        if (field.startsWith('anexo_boleto') && tarefaSelecionada?.status === 'gerar_boleto') {
          updateData.status = 'enviar_cliente';
          updateData.tarefa = 'Enviar para o Cliente';
          updateData.setor = 'Pós-Vendas';
        }

        const { error: updError } = await supabase.from('Chamado_NF').update(updateData).eq('id', id);
        if (updError) throw updError;

        // Notificar se mudou de fase
        if (updateData.status === 'enviar_cliente' && tarefaSelecionada) {
          auditLog({ sistema: 'financeiro', acao: 'mover_status', entidade: 'Chamado_NF', entidade_id: String(id), entidade_label: `NF #${id} - ${tarefaSelecionada.nom_cliente || ''}`, detalhes: { de: tarefaSelecionada.status, para: 'enviar_cliente', acao_desc: 'Boleto anexado' } });
          notificarMovimento(tarefaSelecionada, 'enviar_cliente', `NF #${id} - ${tarefaSelecionada.nom_cliente || ''} — Boleto anexado, enviar ao cliente`);
          notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} anexou boleto NF #${id}`, `Cliente: ${tarefaSelecionada.nom_cliente || ''}`, `/financeiro/kanban-financeiro?id=${id}`)
          dispararEnvioAuto({ ...tarefaSelecionada, ...updateData });
        } else {
          notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} atualizou arquivo NF #${id}`, `Campo: ${field}`, `/financeiro/kanban-financeiro?id=${id}`)
        }

        if (tarefaSelecionada) {
            setTarefaSelecionada(prev => ({ ...prev, ...updateData }));
        }

        alert(updateData.status === 'enviar_cliente' ? "Boleto anexado! Card movido para Enviar ao Cliente." : "Arquivo atualizado!");
        carregarDados();
      } catch (err) { alert("Erro: " + err.message); }
};

const handleActionMoveStatus = async (t, newStatus) => {
      if (newStatus === 'pago' && exigeComprovantePago(t.forma_pagamento) && !temComprovantePago(t)) {
        alert('Este método de pagamento exige o comprovante anexado para mover para Pago.');
        return;
      }
      const upd = { status: newStatus };
      // vencido manual: tarefa com "Cobrar", senão a home do Pós-Vendas não lista e ninguém cobra
      if (newStatus === 'vencido') { upd.tarefa = 'Cobrar Cliente (Vencido)'; upd.setor = 'Pós-Vendas'; }
      const { error } = await supabase.from('Chamado_NF').update(upd).eq('id', t.id);
      if (error) { alert('Erro ao mover o card: ' + error.message); return; }
      notificarMovimento(t, newStatus);
      notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} moveu NF #${t.id} → ${newStatus}`, `Cliente: ${t.nom_cliente || ''}`, `/financeiro/kanban-financeiro?id=${t.id}`)
      await auditLog({ sistema: 'financeiro', acao: 'mover_status', entidade: 'Chamado_NF', entidade_id: String(t.id), entidade_label: `NF #${t.id} - ${t.nom_cliente || ''}`, detalhes: { de: t.status, para: newStatus } });
      carregarCardLogs(t.id);
      alert(newStatus === 'concluido' ? "Card Concluido!" : "Card movido!");
      carregarDados();
};

// Recobrança = rota no servidor: grava o card, cria o ticket no bloco "Cobranças — <setor>"
// (rodízio do responsável) e registra o histórico (29/10/2026). Antes era update direto.
const recobrarPelaRota = async (t, moverParaVencido) => {
    const pode = podeRecobrar(t, hojeBR());
    if (!pode.ok) { alert('Não dá para recobrar: ' + pode.motivo); return false; }
    const r = await pedirRecobranca(t.id, { moverParaVencido });
    if (!r.ok) { alert(r.mensagem); return false; }
    const newVal = r.numero || (t.recombrancas_qtd || 0) + 1;
    notificarMovimento(t, moverParaVencido ? 'vencido' : t.status, `NF #${t.id} - ${t.nom_cliente || ''} — Recobrança #${newVal}`);
    notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} solicitou recobrança #${newVal}`, `NF #${t.id} — ${t.nom_cliente || ''}`, `/financeiro/kanban-financeiro?id=${t.id}`)
    alert(r.mensagem);
    return true;
};

const handleActionCobrarCliente = async (t) => {
      if (!(await recobrarPelaRota(t, true))) return;
      setTarefaSelecionada(null);
      carregarDados();
};

const handleActionPedirRecobranca = async (t, moverParaVencido = true) => {
    if (!window.confirm("Deseja pedir recobrança? Vai virar um ticket para o setor cobrar o cliente.")) return;
    if (!(await recobrarPelaRota(t, moverParaVencido))) return;
    carregarDados();
};

// botão Recobrar desabilitado (com o motivo) quando podeRecobrar não deixa
const propsRecobrar = (t, estilo) => {
    const p = podeRecobrar(t, hojeBR());
    return { disabled: !p.ok, title: p.motivo || 'Cria um ticket para o setor cobrar o cliente', style: p.ok ? estilo : { ...estilo, opacity: 0.5, cursor: 'not-allowed' } };
};

const handleActionSomenteVencido = async (t) => {
    // tarefa com "Cobrar": senão a home do Pós-Vendas não lista o card vencido e ninguém cobra
    const { error } = await supabase.from('Chamado_NF').update({ status: 'vencido', tarefa: 'Cobrar Cliente (Vencido)', setor: 'Pós-Vendas' }).eq('id', t.id);
    if (error) { alert('Erro ao mover para Vencido: ' + error.message); return; }
    notificarMovimento(t, 'vencido');
    auditLog({ sistema: 'financeiro', acao: 'mover_status', entidade: 'Chamado_NF', entidade_id: String(t.id), entidade_label: `NF #${t.id} - ${t.nom_cliente || ''}`, detalhes: { de: t.status, para: 'vencido', acao_desc: 'Movido para Vencido — Pós-Vendas cobra' } });
    notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} moveu NF #${t.id} para Vencido`, `Cliente: ${t.nom_cliente || ''}`, `/financeiro/kanban-financeiro?id=${t.id}`)
    alert("Card movido para Vencido!");
    carregarDados();
};

const handleGerarBoletoFaturamentoFinal = async (id, fileArg) => {
    const arquivo = fileArg || fileBoleto;
    if (!arquivo) return alert("Anexe o arquivo.");
    const path = `boletos/${Date.now()}-${arquivo.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const { error: upError } = await supabase.storage.from('anexos').upload(path, arquivo);
    if (upError) { alert('Erro ao enviar o boleto: ' + upError.message); return; }
    const { data } = supabase.storage.from('anexos').getPublicUrl(path);

    const updateData = {
        status: 'enviar_cliente',
        anexo_boleto: data.publicUrl,
        tarefa: 'Enviar para o Cliente',
        setor: 'Pós-Vendas'
    };

    const t = chamados.find(c => c.id === id) || { id, nom_cliente: '' };
    const { error } = await supabase.from('Chamado_NF').update(updateData).eq('id', id);
    if (error) { alert('Erro ao gravar o boleto no card: ' + error.message); return; }
    notificarMovimento(t, 'enviar_cliente', `NF #${id} - ${t.nom_cliente || ''} — Boleto gerado`);
    auditLog({ sistema: 'financeiro', acao: 'mover_status', entidade: 'Chamado_NF', entidade_id: String(id), entidade_label: `NF #${id} - ${t.nom_cliente || ''}`, detalhes: { de: t.status, para: 'enviar_cliente', acao_desc: 'Boleto gerado e enviado ao Pós-Vendas' } });
    notificarAdminsClient('financeiro', `${userProfile?.nome || 'Usuário'} gerou boleto NF #${id}`, `Cliente: ${t.nom_cliente || ''}`, `/financeiro/kanban-financeiro?id=${id}`)
    dispararEnvioAuto({ ...t, ...updateData });
    setTarefaSelecionada(null); carregarDados();
};

const chamadosFiltrados = chamados.filter(c => !ehFilhoDeGrupo(c)).filter(c => {
      const q = filtroBusca.trim().toLowerCase();
      if (!q) return true;
      const campos = [
        c.nom_cliente,
        c.num_nf_servico,
        c.num_nf_peca,
        c.vencimento_boleto,
        formatarDataBR(c.vencimento_boleto),
        c.forma_pagamento,
        `#${c.id}`,
        c.id,
      ];
      return campos.some(v => v != null && String(v).toLowerCase().includes(q));
});

// --- LOGICAS CONDICIONAIS ---
const isPixOuCartaoVista = tarefaSelecionada && ['Pix', 'Cartão a vista'].includes(tarefaSelecionada.forma_pagamento);
const isCheque = tarefaSelecionada?.forma_pagamento === 'Cheque';
const isBoleto30 = tarefaSelecionada && ehBoleto30(tarefaSelecionada.forma_pagamento);
const isBoletoParcelado = tarefaSelecionada?.forma_pagamento === 'Boleto Parcelado';
const isCartaoParcelado = tarefaSelecionada?.forma_pagamento === 'Cartão Parcelado';

return (
    <div ref={telaRef} style={{ height: 'calc(100dvh - 84px)', display: 'flex', flexDirection: 'column', fontFamily: 'Inter, sans-serif', background: 'var(--portal-bg-secondary)' }}>
    {/* sem overflow nesta div: ela viraria o contêiner de rolagem e o "top: 84px" da faixa (sticky) passaria a contar daqui, abrindo um vão em cima */}
    <FinanceiroNav />
    {/* Quem gerou o boleto não tem e-mail de envio: configura aqui e o boleto sai na hora (29/10/2026) */}
    <ConfigEmailEnvioModal
      open={!!cardSemEmail}
      emailInicial={userProfile?.email || ''}
      onClose={() => { setCardSemEmail(null); alert('O boleto NÃO foi enviado ao cliente: falta configurar o seu e-mail de envio. O card ficou em "Enviar para Cliente".'); }}
      onSaved={() => { const c = cardSemEmail; setCardSemEmail(null); if (c) dispararEnvioAuto(c); }}
    />


    <main style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <header className="fin-k-header" style={{ padding: '20px 32px 16px' }}>
      <div className="fin-k-toolbar" style={{ display:'flex', gap:'12px', alignItems:'center', flexWrap:'wrap' }}>
          <div className="fin-k-search" style={{ position: 'relative', flex: '1 1 420px', maxWidth: '560px', minWidth: 0 }}>
              <Search size={16} style={{ ...iconFilterStyle, left: '12px' }} title="Buscar" />
              <input type="text" placeholder="Buscar por cliente, nº da nota, vencimento, condição ou ID..." value={filtroBusca} onChange={e => setFiltroBusca(e.target.value)} style={{...inputFilterStyle, fontSize:'13px', padding:'10px 36px 10px 36px'}} />
              {filtroBusca && <X size={14} onClick={() => setFiltroBusca('')} style={{position:'absolute', right: '10px', top: '50%', transform:'translateY(-50%)', cursor:'pointer', color:'var(--portal-text-muted)'}} title="Limpar busca" />}
          </div>
          {!filtroBusca.trim() && (
            <nav className="fin-k-atalhos" aria-label="Ir para a coluna">
              <button type="button" className="fin-k-seta" onClick={() => andarQuadro(-1)} aria-label="Coluna anterior"><ChevronLeft size={18} /></button>
              {colunas.map(col => (
                <button key={col.id} type="button" className={`fin-k-atalho fin-k-atalho-${col.id}`} onClick={() => irParaColuna(col.id)}>
                  {col.titulo} <span>{cardsDaColuna(col, chamadosFiltrados).length}</span>
                </button>
              ))}
              <button type="button" className="fin-k-seta" onClick={() => andarQuadro(1)} aria-label="Próxima coluna"><ChevronRight size={18} /></button>
            </nav>
          )}
      </div>
      </header>

      {filtroBusca.trim() ? (
      <div className="fin-k-results" style={{ flex: 1, overflowY: 'auto', padding: '0 24px 24px 24px' }}>
        <div style={{ fontSize: '13px', color: 'var(--portal-text-muted)', marginBottom: '12px' }}>{chamadosFiltrados.length} resultado{chamadosFiltrados.length !== 1 ? 's' : ''}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: '14px' }}>
          {chamadosFiltrados.map((t, idx) => {
            const statusLabel = { gerar_boleto: 'GERAR BOLETO', validar_pix: 'VALIDAR PIX', enviar_cliente: 'ENVIAR CLIENTE', aguardando_vencimento: 'AGUARDANDO', sem_boleto: 'SEM BOLETO', pago: 'PAGO', vencido: 'VENCIDO', concluido: 'CONCLUÍDO' }[t.status] || t.status
            const statusColor = t.status === 'vencido' ? '#ef4444' : t.status === 'pago' || t.status === 'concluido' ? '#22c55e' : t.status === 'gerar_boleto' ? '#3b82f6' : '#d97706'
            return (
              <div key={`${t.id}-${idx}`} className="kanban-card" onClick={() => setTarefaSelecionada(t)} style={{
                background: 'var(--portal-bg-card)', border: '1px solid var(--portal-border)', borderRadius: '12px',
                cursor: 'pointer', overflow: 'hidden', // sem faixa colorida na lateral (padrão de telas): a fase já vai no selo
              }}>
                <div style={{ padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '500', color: 'var(--portal-text)', flex: 1 }}>{t.nom_cliente?.toUpperCase()}</h4>
                    <span style={{ fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px', background: `${statusColor}15`, color: statusColor, whiteSpace: 'nowrap' }}>{statusLabel}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: 'var(--portal-text-secondary)', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><CreditCard size={12} />{t.forma_pagamento}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Calendar size={12} />{formatarDataBR(t.vencimento_boleto)}</span>
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: '500', color: 'var(--portal-text)', marginTop: '8px' }}>{formatarMoeda(t.valor_exibicao)}</div>
                  <div style={{ fontSize: '11px', color: 'var(--portal-text-muted)', marginTop: '4px' }}>ID #{t.id}</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      ) : (
      <div ref={quadroRef} className="fin-k-board" style={{ flex: 1, minHeight: 0, display: 'flex', gap: '16px', overflowX: 'auto', overflowY: 'hidden', padding: '0 24px 24px 24px', boxSizing: 'border-box', minWidth: 0 }}>
      {colunas.map(col => {
        const cardsCol = cardsDaColuna(col, chamadosFiltrados);
        return (
        <div key={col.id} id={`fin-k-col-${col.id}`} className="fin-k-col" style={{ width: '300px', flex: '0 0 300px', display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--portal-border)', padding: '0 12px' }}>
        <h3 className="fin-col-title" style={{ ...colTitleStyle, background: col.id === 'vencido' ? '#fecaca' : col.id === 'sem_boleto' ? '#fde68a' : '#c5e29f', color: '#111111', borderRadius: '10px', borderBottom: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>{col.titulo}<span style={{ background: 'rgba(255,255,255,.75)', borderRadius: '999px', padding: '1px 9px', fontSize: '12px', fontVariantNumeric: 'tabular-nums' }}>{cardsCol.length}</span>
        {col.id === 'gerar_boleto' && (
          <button onClick={() => setAgruparOpen(true)} title="Juntar cards do mesmo cliente num só (boleto único pra todas as NFs)"
            style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#4338ca', color: '#fff', border: 'none', borderRadius: '999px', padding: '3px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', letterSpacing: '0.5px' }}>
            <Link2 size={12} /> JUNTAR
          </button>
        )}</h3>

        <div style={colWrapperStyle}>
          {cardsCol.map((t, idx) => (
          <div key={`${t.id}-${idx}`} className="kanban-card" style={{ opacity: t.status === 'concluido' ? 0.6 : 1, borderRadius: '12px', border: '1px solid rgba(0,0,0,0.5)', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', borderBottom: '1px dashed var(--portal-border)' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '50%', flexShrink: 0, background: fichaCorStatus(t.status) }} />
              <span style={{ flex: 1, fontSize: '10px', fontWeight: '500', letterSpacing: '0.9px', textTransform: 'uppercase', color: t.status === 'vencido' ? '#dc2626' : t.status === 'sem_boleto' ? '#b45309' : 'var(--portal-text-secondary)' }}>{fichaLabelStatus(t.status)}{t.status === 'concluido' ? ' \u2713' : ''}</span>
              <span style={{ fontSize: '10.5px', color: '#9ca3af', fontWeight: '500', fontVariantNumeric: 'tabular-nums' }}>#{t.id}</span>
            </div>
            <div onClick={() => setTarefaSelecionada(t)} style={{ padding: '11px 14px 4px', cursor: 'pointer' }}>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '500', lineHeight: 1.3, color: t.status === 'vencido' ? '#c0392b' : 'var(--portal-text)' }}>
              {t.nom_cliente?.toUpperCase()}
              </h4>
              {t.grupo_filhos?.length > 0 && (
                <div title="Este card agrupa outras NFs — o valor é a soma e o boleto vale pra todas" style={{ marginTop: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe', borderRadius: '8px', padding: '3px 9px', fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.5px' }}>
                  <Link2 size={12} /> {t.grupo_filhos.length + 1} NFs JUNTAS — BOLETO ÚNICO
                </div>
              )}
              {t.isPagamentoRealizado && (
                  <div style={{marginTop: '10px', display:'flex', alignItems:'center', gap:'8px', color: '#27ae60', fontSize: '13px', fontWeight: '600'}}>
                      <CheckCircle size={15} /> PAGAMENTO REALIZADO
                  </div>
              )}
              {t.anexo_boleto && (t.status === 'gerar_boleto' || t.status === 'validar_pix') && (
                  <div style={{marginTop: '10px', display:'flex', alignItems:'center', gap:'8px', color: '#4f46e5', fontSize: '13px', fontWeight: '600'}}>
                    <FileText size={15} /> BOLETO ANEXADO
                  </div>
              )}

              {/* -- INDICADORES BOLETO PARCELADO -- */}
              {t.forma_pagamento === 'Boleto Parcelado' && t.parcelas_info && (
                <div style={{ marginTop: '12px' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px' }}>
                    {t.parcelas_info.map((p, i) => (
                      <div key={i}
                        title={`${p.num}ª parcela — ${p.estado === 'pago' ? 'Paga' : p.estado === 'vencido' ? 'EM ATRASO — sem comprovante' : p.estado === 'proximo' ? 'Vence em breve' : 'A vencer'} — ${p.data ? formatarDataBR(p.data) : 'Sem data definida'}`}
                        style={{ width: '16px', height: '16px', borderRadius: '50%', flexShrink: 0, cursor: 'default',
                          background: p.estado === 'pago' ? '#27ae60' : p.estado === 'vencido' ? '#e74c3c' : p.estado === 'proximo' ? '#f39c12' : '#bdc3c7',
                          border: p.estado === 'vencido' ? '2px solid #c0392b' : '2px solid transparent'
                        }}
                      />
                    ))}
                    <span style={{ fontSize: '11px', color: 'var(--portal-text-secondary)', marginLeft: '4px' }}>
                      {t.parcelas_info.filter(p => p.estado === 'pago').length}/{t.parcelas_info.length} pagas
                    </span>
                  </div>
                  {t.parcelaVencida && !t.isPagamentoRealizado && (
                    <div style={{ display:'flex', alignItems:'center', gap:'6px', background:'#fee2e2', padding:'8px 12px', borderRadius:'6px' }}>
                      <AlertCircle size={13} color="#e74c3c" />
                      <span style={{ color:'#e74c3c', fontSize:'12px', fontWeight:'800' }}>
                        {t.parcelas_info.filter(p => p.estado === 'vencido').length === 1 ? 'UMA PARCELA EM ATRASO' : `${t.parcelas_info.filter(p => p.estado === 'vencido').length} PARCELAS EM ATRASO`}
                      </span>
                    </div>
                  )}
                  {t.parcelaProxima && !t.parcelaVencida && (
                    <div style={{ display:'flex', alignItems:'center', gap:'6px', background:'#fffbeb', padding:'8px 12px', borderRadius:'6px' }}>
                      <AlertCircle size={13} color="#f39c12" />
                      <span style={{ color:'#d97706', fontSize:'12px', fontWeight:'800' }}>PARCELA VENCE EM BREVE</span>
                    </div>
                  )}
                </div>
              )}

              {/* -- INDICADOR CARTÃO PARCELADO -- */}
              {t.forma_pagamento === 'Cartão Parcelado' && t.qtd_parcelas && (
                <div style={{ marginTop: '10px' }}>
                  <span style={{ background: 'rgba(139,92,246,0.12)', color: '#7c3aed', fontSize: '12px', fontWeight: '800', padding: '5px 14px', borderRadius: '20px', border: '1px solid rgba(139,92,246,0.25)' }}>
                    {t.qtd_parcelas}x de {formatarMoeda((t.valor_servico || 0) / t.qtd_parcelas)}
                  </span>
                </div>
              )}
            </div>
            <div onClick={() => setTarefaSelecionada(t)} style={{ padding: '0 14px 13px', background:'transparent', cursor: 'pointer' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', margin: '10px 0 2px' }}>
                <tbody>
                  <tr><td style={fichaTdLab}>Forma</td><td style={fichaTdVal}>{t.forma_pagamento?.toUpperCase() || '—'}</td></tr>
                  <tr><td style={fichaTdLab}>Venc</td><td style={t.status === 'vencido' ? { ...fichaTdVal, color: '#dc2626', fontWeight: '800' } : fichaTdVal}>{formatarDataBR(t.vencimento_boleto)}</td></tr>
                  {(t.num_nf_servico || t.num_nf_peca || t.grupo_filhos?.length > 0) && (
                    <tr><td style={fichaTdLab}>NF</td><td style={fichaTdVal}>{nfsLabel([t, ...(t.grupo_filhos || [])])}</td></tr>
                  )}
                </tbody>
              </table>
              {t.grupo_filhos?.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <span title={`Este card acumula o valor e as NFs de ${t.grupo_filhos.length} outro(s) card(s) — o detalhe e o desfazer ficam no modal`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe', borderRadius: '20px', padding: '4px 12px', fontSize: '11.5px', fontWeight: 800 }}>
                    🔗 {t.grupo_filhos.length + 1} cards juntados
                  </span>
                </div>
              )}
              <div style={{ marginTop: '10px', fontSize: '22px', fontWeight: '500', letterSpacing: '-0.5px', fontVariantNumeric: 'tabular-nums', color: t.status === 'vencido' ? '#dc2626' : '#16a34a' }}>{formatarMoeda(t.valor_exibicao)}</div>
              {(t.created_at || t.status_changed_at) && (
                <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                  {t.created_at && (
                    <span style={{ fontSize: '10px', color: 'var(--portal-text-secondary)', display: 'flex', alignItems: 'center', gap: '3px', border: '1px solid var(--portal-border)', padding: '3px 8px' }}>
                      <Clock size={10} /> {calcTempo(t.created_at)}
                    </span>
                  )}
                  {t.status_changed_at && (
                    <span style={{ fontSize: '10px', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: '3px', border: '1px solid #c7d2fe', padding: '3px 8px', background: '#eff6ff' }}>
                      <Clock size={10} /> fase: {calcTempo(t.status_changed_at)}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          ))}
        </div>
        </div>
        );
      })}
      </div>
      )}
    </main>

    {/* --- MODAL DETALHES --- */}
    {tarefaSelecionada && (
      <div onClick={(e) => { if (e.target === e.currentTarget) setTarefaSelecionada(null); }} style={{ position: 'fixed', inset: 0, background: 'var(--portal-bg-card)', backdropFilter: 'blur(15px)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="fin-k-overlay">
      <div className="fin-k-modal" style={{ background: 'var(--portal-bg-card)', width: '1100px', maxWidth: '98%', maxHeight: '95vh', borderRadius: '16px', overflow:'hidden', boxShadow: '0 40px 100px rgba(47, 54, 64, 0.1)', border: '1px solid var(--portal-border)', display: 'flex', flexDirection: 'column' }}>

        <div className="fin-k-modal-top" style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--portal-bg-card)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--portal-border)', flexShrink: 0 }}>
          <button onClick={() => setTarefaSelecionada(null)} className="btn-back" title="Voltar para a visualização do quadro"><ArrowLeft size={18}/> VOLTAR AO PAINEL</button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isAdmin && (
              <button onClick={() => excluirCard(tarefaSelecionada)} style={{ background: '#dc2626', border: '1px solid #dc2626', borderRadius: '10px', cursor:'pointer', padding:'8px 12px', display: 'flex', alignItems: 'center', gap: '6px', color: '#fff', fontSize: '13px', fontWeight: '600', transition: '0.2s' }} title="Excluir card (somente admin)"><Trash2 size={16}/> Excluir</button>
            )}
            <button onClick={() => setTarefaSelecionada(null)} style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', cursor:'pointer', padding:'8px 12px', display: 'flex', alignItems: 'center', gap: '6px', color: '#dc2626', fontSize: '13px', fontWeight: '600', transition: '0.2s' }} title="Fechar"><X size={18}/> Fechar</button>
          </div>
        </div>
        <div className="fin-k-modal-body" style={{ flex: 1, padding: '30px 60px 60px', overflowY: 'auto', minWidth: 0 }}>

          <h2 className="fin-k-title" style={{fontSize:'32px', fontWeight:'400', margin:'30px 0 16px', letterSpacing:'-1px', color:'var(--portal-text)', lineHeight: '1.1'}}>{tarefaSelecionada.nom_cliente?.toUpperCase()}</h2>

          {/* BADGE DE FASE ATUAL + TIMERS */}
          {(() => {
            const cfg = STATUS_CONFIG[tarefaSelecionada.status] || { label: tarefaSelecionada.status, bg: 'var(--portal-bg-secondary)', color: 'var(--portal-text-secondary)', border: 'var(--portal-border)' };
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '36px', flexWrap: 'wrap' }}>
                <div style={{ padding: '8px 20px', background: cfg.bg, color: cfg.color, border: `1.5px solid ${cfg.border}`, borderRadius: '999px', fontSize: '11px', fontWeight: '800', letterSpacing: '3px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: cfg.color, flexShrink: 0 }} />
                  FASE: {cfg.label}
                </div>
                {tarefaSelecionada.created_at && (
                  <span style={{ fontSize: '12px', color: 'var(--portal-text-secondary)', display: 'flex', alignItems: 'center', gap: '5px', border: '1px solid var(--portal-border)', borderRadius: '999px', padding: '6px 14px' }}>
                    <Clock size={12} /> Criado ha {calcTempo(tarefaSelecionada.created_at)}
                  </span>
                )}
                {tarefaSelecionada.status_changed_at && (
                  <span style={{ fontSize: '12px', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: '5px', border: '1px solid #c7d2fe', borderRadius: '999px', padding: '6px 14px', background: '#eff6ff', fontWeight: '600' }}>
                    <Clock size={12} /> Nesta fase ha {calcTempo(tarefaSelecionada.status_changed_at)}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="fin-k-fields" style={{display:'flex', gap:'30px', marginBottom:'50px'}}>
            <div style={fieldBoxModal}>
              <label style={labelModalStyle}>Condição</label>
              <select
                style={{...inputStyleModal, border: 'none', background: 'transparent', padding: '0', fontSize: '24px'}}
                value={tarefaSelecionada.forma_pagamento}
                disabled={tarefaSelecionada.status === 'concluido'}
                onChange={e => {
                    const val = e.target.value;
                    handleUpdateField(tarefaSelecionada.id, 'forma_pagamento', val);
                    if (val === 'Boleto 30 dias') handleUpdateField(tarefaSelecionada.id, 'qtd_parcelas', 1);
                }}
              >
                <option value="Pix">Pix</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Boleto 30 dias">Boleto 30 dias</option>
                <option value="Boleto Parcelado">Boleto Parcelado</option>
                <option value="Cartão a vista">Cartão a vista</option>
                <option value="Cartão Parcelado">Cartão Parcelado</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
            <div style={fieldBoxModal}>
              <label style={labelModalStyle}>Valor Total</label>
              <div style={{ display:'flex', alignItems:'baseline', gap:'8px' }}>
                <span style={{ fontSize:'20px', color:'var(--portal-text-secondary)' }}>R$</span>
                <input
                    key={`valor-${tarefaSelecionada.id}-${tarefaSelecionada.valor_servico}`}
                    type="text"
                    inputMode="decimal"
                    style={{...inputStyleModal, border: 'none', background: 'transparent', padding: '0', fontSize: '32px', fontWeight: '400'}}
                    defaultValue={moedaBR(tarefaSelecionada.valor_servico)}
                    disabled={tarefaSelecionada.status === 'concluido'}
                    onBlur={e => {
                      const n = lerMoedaBR(e.target.value);
                      if (n === null) { e.target.value = moedaBR(tarefaSelecionada.valor_servico); return; }
                      e.target.value = moedaBR(n);
                      handleUpdateField(tarefaSelecionada.id, 'valor_servico', n);
                    }}
                />
              </div>
            </div>

            {tarefaSelecionada.forma_pagamento !== 'Boleto Parcelado' && (
              <div style={fieldBoxModal}>
                <label style={labelModalStyle}>Data de Vencimento</label>
                <input
                    type="date"
                    style={{...inputStyleModal, border: 'none', background: 'transparent', padding: '0', fontSize: '32px', fontWeight: '400', color: tarefaSelecionada.status === 'vencido' ? '#c0392b' : 'var(--portal-text)'}}
                    defaultValue={tarefaSelecionada.vencimento_boleto}
                    onBlur={e => handleUpdateField(tarefaSelecionada.id, 'vencimento_boleto', e.target.value)}
                />
              </div>
            )}
          </div>

          {/* --- SEÇÃO BOLETO PARCELADO --- */}
          {isBoletoParcelado && (
            <div className="fin-k-box-lg" style={{ display:'flex', flexDirection:'column', gap:'16px', marginBottom:'50px', background:'var(--portal-bg-secondary)', padding:'40px', border:'1px solid var(--portal-border)', borderRadius:'16px' }}>
              <div className="fin-k-parc-head" style={{ display:'flex', gap:'30px', borderBottom:'1px solid var(--portal-border)', paddingBottom:'20px' }}>
                <div style={{ flex: 1 }}>
                  <label style={labelModalStyle}>Qtd. Parcelas</label>
                  <select
                    style={{ ...inputStyleModal, fontSize:'24px' }}
                    value={tarefaSelecionada.qtd_parcelas || 1}
                    disabled={tarefaSelecionada.status === 'concluido'}
                    onChange={e => handleUpdateField(tarefaSelecionada.id, 'qtd_parcelas', parseInt(e.target.value))}
                  >
                    {[1,2,3,4,5].map(v => <option key={v} value={v}>{v} {v === 1 ? 'Parcela' : 'Parcelas'}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelModalStyle}>Valor por Parcela</label>
                  <div style={{ ...inputStyleModal, background:'var(--portal-bg-secondary)', color:'var(--portal-text-secondary)', borderStyle:'dashed', fontSize:'24px' }}>
                    {formatarMoeda((tarefaSelecionada.valor_servico || 0) / (tarefaSelecionada.qtd_parcelas || 1))}
                  </div>
                </div>
              </div>

              {/* Linhas por parcela com cor por estado */}
              <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
                {(tarefaSelecionada.parcelas_info || []).map((p, i) => {
                  const cores = {
                    pago:    { fundo: '#f0fdf4', borda: '#86efac', label: '#27ae60', texto: 'PAGO' },
                    vencido: { fundo: '#fff5f5', borda: '#fca5a5', label: '#e74c3c', texto: 'EM ATRASO!' },
                    proximo: { fundo: '#fffbeb', borda: '#fcd34d', label: '#d97706', texto: 'VENCE EM BREVE' },
                    futuro:  { fundo: 'var(--portal-bg-card)', borda: 'var(--portal-border)', label: 'var(--portal-text-secondary)', texto: 'A VENCER' },
                  };
                  const c = cores[p.estado];
                  return (
                    <div key={i} className="fin-k-cascade" style={{ display:'grid', gridTemplateColumns:'130px 190px 160px 1fr', gap:'16px', alignItems:'center', background: c.fundo, padding:'18px', border:`1.5px solid ${c.borda}`, borderRadius:'8px' }}>
                      <div>
                        <div style={{ fontSize:'11px', color:'var(--portal-text-secondary)', fontWeight:'700', letterSpacing:'1px', marginBottom:'4px' }}>{p.num}ª PARCELA</div>
                        <div style={{ fontSize:'13px', fontWeight:'800', color: c.label }}>{c.texto}</div>
                      </div>
                      <input
                        type="date"
                        style={{ ...inputStyleModal, fontSize:'15px', padding:'10px', background:'var(--portal-bg-card)' }}
                        defaultValue={p.data || ''}
                        disabled={tarefaSelecionada.status === 'concluido'}
                        onBlur={e => {
                          if (i === 0) {
                            handleUpdateField(tarefaSelecionada.id, 'vencimento_boleto', e.target.value);
                          } else {
                            const arr = (tarefaSelecionada.datas_parcelas || '').split(/[\s,]+/).filter(d => d.includes('-'));
                            // Remove duplicata da parcela 1 se presente (registros antigos)
                            if (arr.length > 0 && arr[0] === tarefaSelecionada.vencimento_boleto) arr.shift();
                            while (arr.length < (tarefaSelecionada.qtd_parcelas || 1) - 1) arr.push('');
                            arr[i - 1] = e.target.value;
                            handleUpdateField(tarefaSelecionada.id, 'datas_parcelas', arr.filter(d => d).join(', '));
                          }
                        }}
                      />
                      <div style={{ fontSize:'18px', color:'var(--portal-text)', fontWeight:'600' }}>{formatarMoeda(p.valor)}</div>
                      <AttachmentTag
                        icon={<CheckCircle size={16} />}
                        label={p.estado === 'pago' ? `COMPROVANTE P${p.num}` : `ANEXAR P${p.num}`}
                        fileUrl={p.comprovante}
                        onUpload={(file) => handleUpdateFileDirect(tarefaSelecionada.id, p.campo_comprovante, file)}
                        disabled={tarefaSelecionada.status === 'concluido'}
                        onRemove={() => { if(confirm(`Remover comprovante da parcela ${p.num}?`)) handleUpdateField(tarefaSelecionada.id, p.campo_comprovante, null); }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Aviso de atraso */}
              {tarefaSelecionada.parcelas_info?.some(p => p.estado === 'vencido') && (
                <div style={{ background:'#fff5f5', border:'1.5px solid #fca5a5', borderRadius:'8px', padding:'20px', display:'flex', alignItems:'flex-start', gap:'15px' }}>
                  <AlertCircle size={24} color="#e74c3c" style={{ flexShrink: 0, marginTop:'2px' }} />
                  <div>
                    <div style={{ fontWeight:'800', color:'#e74c3c', fontSize:'15px', marginBottom:'6px' }}>
                      {tarefaSelecionada.parcelas_info.filter(p => p.estado === 'vencido').length === 1
                        ? 'Atenção: uma parcela está em atraso!'
                        : `Atenção: ${tarefaSelecionada.parcelas_info.filter(p => p.estado === 'vencido').length} parcelas estão em atraso!`}
                    </div>
                    <div style={{ color:'var(--portal-text-secondary)', fontSize:'14px' }}>Anexe o comprovante na parcela em atraso ou solicite recobrança ao Pós-Vendas usando o botão abaixo.</div>
                  </div>
                </div>
              )}
              {tarefaSelecionada.parcelas_info?.some(p => p.estado === 'proximo') && !tarefaSelecionada.parcelas_info?.some(p => p.estado === 'vencido') && (
                <div style={{ background:'#fffbeb', border:'1.5px solid #fcd34d', borderRadius:'8px', padding:'16px', display:'flex', alignItems:'center', gap:'12px' }}>
                  <AlertCircle size={20} color="#d97706" />
                  <span style={{ color:'#d97706', fontSize:'14px', fontWeight:'700' }}>Uma parcela vence nos próximos 3 dias. Fique atento!</span>
                </div>
              )}
            </div>
          )}

          {/* --- SEÇÃO CARTÃO PARCELADO --- */}
          {isCartaoParcelado && (
            <div className="fin-k-box-lg fin-k-parc-head" style={{ display:'flex', gap:'30px', marginBottom:'50px', background:'var(--portal-bg-secondary)', padding:'40px', border:'1px solid var(--portal-border)', borderRadius:'16px' }}>
              <div style={{ flex: 1 }}>
                <label style={labelModalStyle}>Qtd. Parcelas no Cartão</label>
                <select
                  style={{ ...inputStyleModal, fontSize:'24px' }}
                  value={tarefaSelecionada.qtd_parcelas || 1}
                  disabled={tarefaSelecionada.status === 'concluido'}
                  onChange={e => handleUpdateField(tarefaSelecionada.id, 'qtd_parcelas', parseInt(e.target.value))}
                >
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map(v => <option key={v} value={v}>{v}x</option>)}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelModalStyle}>Valor por Parcela</label>
                <div style={{ ...inputStyleModal, background:'var(--portal-bg-secondary)', color:'#7c3aed', borderStyle:'dashed', fontSize:'24px', fontWeight:'700' }}>
                  {formatarMoeda((tarefaSelecionada.valor_servico || 0) / (tarefaSelecionada.qtd_parcelas || 1))}
                </div>
              </div>
            </div>
          )}

          {/* === INFORMAÇÕES + DOCUMENTOS EM GRID COMPACTO === */}
          <div className="fin-k-grid2" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'20px' }}>

            {/* NF + OBS */}
            <div style={{ background:'var(--portal-bg-secondary)', border:'1px solid var(--portal-border)', borderRadius:'16px', padding:'24px', display:'flex', flexDirection:'column', gap:'16px' }}>
              <label style={{...labelModalStyle, margin:0, fontSize:'13px', display:'flex', alignItems:'center', gap:'8px'}}><FileText size={16} color="var(--portal-text-secondary)"/> NOTAS FISCAIS</label>
              {(tarefaSelecionada.num_nf_servico || !tarefaSelecionada.num_nf_peca) && (
                <div>
                  <label style={{...labelModalStyle, fontSize:'11px', marginBottom:'6px'}}>NF Servico</label>
                  <input style={{...inputStyleModal, padding:'14px'}} disabled={tarefaSelecionada.status === 'concluido'} defaultValue={tarefaSelecionada.num_nf_servico} placeholder="N/A" onBlur={e => handleUpdateField(tarefaSelecionada.id, 'num_nf_servico', e.target.value)} />
                </div>
              )}
              {(tarefaSelecionada.num_nf_peca || !tarefaSelecionada.num_nf_servico) && (
                <div>
                  <label style={{...labelModalStyle, fontSize:'11px', marginBottom:'6px'}}>NF Peca</label>
                  <input style={{...inputStyleModal, padding:'14px'}} disabled={tarefaSelecionada.status === 'concluido'} defaultValue={tarefaSelecionada.num_nf_peca} placeholder="N/A" onBlur={e => handleUpdateField(tarefaSelecionada.id, 'num_nf_peca', e.target.value)} />
                </div>
              )}
              <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
                {(tarefaSelecionada.anexo_nf_servico || tarefaSelecionada.num_nf_servico || (!tarefaSelecionada.num_nf_peca && !tarefaSelecionada.anexo_nf_peca)) && (
                  <AttachmentTag icon={<FileText size={18} />} label="NF SERVICO" fileUrl={tarefaSelecionada.anexo_nf_servico} onUpload={(file) => handleUpdateFileDirect(tarefaSelecionada.id, 'anexo_nf_servico', file)} disabled={tarefaSelecionada.status === 'concluido'} />
                )}
                {(tarefaSelecionada.anexo_nf_peca || (!tarefaSelecionada.num_nf_servico && !tarefaSelecionada.anexo_nf_servico)) && (
                  <AttachmentTag icon={<ClipboardList size={18} />} label="NF PECA" fileUrl={tarefaSelecionada.anexo_nf_peca} onUpload={(file) => handleUpdateFileDirect(tarefaSelecionada.id, 'anexo_nf_peca', file)} disabled={tarefaSelecionada.status === 'concluido'} />
                )}
                {(isPixOuCartaoVista || isCheque || tarefaSelecionada.status === 'aguardando_vencimento' || tarefaSelecionada.comprovante_pagamento) && (
                  <AttachmentTag icon={<CheckCircle size={18} />} label="COMPROVANTE" fileUrl={tarefaSelecionada.comprovante_pagamento} onUpload={(file) => handleUpdateFileDirect(tarefaSelecionada.id, 'comprovante_pagamento', file)} disabled={tarefaSelecionada.status === 'concluido'} onRemove={() => { if(confirm('Remover comprovante de pagamento?')) handleUpdateField(tarefaSelecionada.id, 'comprovante_pagamento', null); }} />
                )}
              </div>
            </div>

            {/* BOLETOS — só mostra se NÃO for Pix/Cartão à vista e NÃO for sem_boleto */}
            {!isPixOuCartaoVista && tarefaSelecionada.status !== 'sem_boleto' && (
            <div style={{ background:'rgba(14, 165, 233, 0.03)', border:'1px solid #bfdbfe', borderRadius:'16px', padding:'24px', display:'flex', flexDirection:'column', gap:'12px' }}>
              <label style={{...labelModalStyle, margin:0, fontSize:'13px', color:'#3b82f6', display:'flex', alignItems:'center', gap:'8px'}}><Barcode size={16}/> BOLETOS GERADOS</label>
              {(() => {
                const urls = [];
                if (tarefaSelecionada.anexo_boleto) tarefaSelecionada.anexo_boleto.split(',').forEach(u => { const t = u.trim(); if (t) urls.push(t); });
                if (tarefaSelecionada.anexo_boleto_2) { const t = tarefaSelecionada.anexo_boleto_2.trim(); if (t && !urls.includes(t)) urls.push(t); }
                if (tarefaSelecionada.anexo_boleto_3) { const t = tarefaSelecionada.anexo_boleto_3.trim(); if (t && !urls.includes(t)) urls.push(t); }
                const isDisabled = tarefaSelecionada.status === 'concluido';
                const MAX_BOLETOS = 10;
                return (
                  <>
                    {urls.map((url, i) => (
                      <AttachmentTag key={`bol-${i}`} icon={<Barcode size={18}/>} label={`BOLETO ${i + 1}`} fileUrl={url} disabled={isDisabled} onUpload={async f => {
                        const path = `anexos/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
                        await supabase.storage.from('anexos').upload(path, f);
                        const { data: linkData } = supabase.storage.from('anexos').getPublicUrl(path);
                        const novasUrls = [...urls]; novasUrls[i] = linkData.publicUrl;
                        await supabase.from('Chamado_NF').update({ anexo_boleto: novasUrls.join(', ') }).eq('id', tarefaSelecionada.id);
                        setTarefaSelecionada({ ...tarefaSelecionada, anexo_boleto: novasUrls.join(', ') });
                        carregarDados();
                      }} />
                    ))}
                    {urls.length < MAX_BOLETOS && !isDisabled && (
                      <AttachmentTag icon={<Barcode size={18}/>} label={urls.length === 0 ? 'BOLETO 1' : `ADICIONAR BOLETO ${urls.length + 1}`} fileUrl={null} onUpload={async f => {
                        const path = `anexos/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
                        await supabase.storage.from('anexos').upload(path, f);
                        const { data: linkData } = supabase.storage.from('anexos').getPublicUrl(path);
                        const novasUrls = [...urls, linkData.publicUrl];
                        const updateData = { anexo_boleto: novasUrls.join(', ') };
                        if (urls.length === 0 && tarefaSelecionada.status === 'gerar_boleto') {
                          updateData.status = 'enviar_cliente';
                          updateData.tarefa = 'Enviar para o Cliente';
                          updateData.setor = 'Pós-Vendas';
                        }
                        await supabase.from('Chamado_NF').update(updateData).eq('id', tarefaSelecionada.id);
                        if (updateData.status === 'enviar_cliente') {
                          notificarMovimento(tarefaSelecionada, 'enviar_cliente', `NF #${tarefaSelecionada.id} - ${tarefaSelecionada.nom_cliente || ''} — Boleto anexado, enviar ao cliente`);
                          dispararEnvioAuto({ ...tarefaSelecionada, ...updateData });
                        }
                        setTarefaSelecionada({ ...tarefaSelecionada, anexo_boleto: novasUrls.join(', '), ...(updateData.status ? { status: updateData.status } : {}) });
                        carregarDados();
                      }} />
                    )}
                    {urls.length === 0 && !isDisabled && (
                      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', padding:'20px', border:'2px dashed #bfdbfe', borderRadius:'12px', color:'#3b82f6', fontSize:'12px', letterSpacing:'1px', textTransform:'uppercase' }}>
                        Anexe o primeiro boleto acima
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            )}
          </div>

          {/* ENVIO DO BOLETO — e-mail/WhatsApp gravado para este cliente (EnvioBoleto), em todas as fases */}
          <div style={{ marginTop:'20px', background:'var(--portal-bg-secondary)', border:'1px solid var(--portal-border)', borderRadius:'16px', padding:'20px 24px', display:'flex', alignItems:'center', gap:'14px', flexWrap:'wrap' }}>
            <label style={{ ...labelModalStyle, margin:0, fontSize:'13px', display:'flex', alignItems:'center', gap:'8px' }}>
              <Mail size={15}/> Envio do boleto
            </label>
            {envioPref === null ? (
              <span style={{ fontSize:'14px', color:'var(--portal-text-secondary)' }}>Carregando...</span>
            ) : envioEdit ? (
              /* --- EDITANDO --- */
              <div style={{ width:'100%', display:'flex', flexDirection:'column', gap:'12px' }}>
                <div style={{ display:'flex', gap:'8px' }}>
                  {[['email', 'E-mail'], ['whatsapp', 'WhatsApp']].map(([v, txt]) => (
                    <button key={v} type="button" onClick={() => setEnvioEdit({ ...envioEdit, metodo: v })}
                      style={{ padding:'7px 16px', borderRadius:'999px', fontSize:'13px', fontWeight:'600', cursor:'pointer',
                        border: envioEdit.metodo === v ? '1px solid #2563eb' : '1px solid var(--portal-border)',
                        background: envioEdit.metodo === v ? '#eff6ff' : 'var(--portal-bg-card)',
                        color: envioEdit.metodo === v ? '#1d4ed8' : 'var(--portal-text-secondary)' }}>
                      Enviar por {txt}
                    </button>
                  ))}
                </div>
                <div>
                  <div style={{ fontSize:'12px', color:'var(--portal-text-secondary)', marginBottom:'6px' }}>E-mails (separe por vírgula se for mais de um)</div>
                  <input type="text" value={envioEdit.email} onChange={e => setEnvioEdit({ ...envioEdit, email: e.target.value })}
                    placeholder="cliente@empresa.com.br, financeiro@empresa.com.br"
                    style={{ ...inputStyleModal, padding:'12px 14px', fontSize:'15px', borderRadius:'10px' }} />
                  <div style={{ fontSize:'11.5px', color:'var(--portal-text-secondary)', marginTop:'6px' }}>Ao salvar, o e-mail também é trocado no cadastro do cliente (Omie e Pasta do Cliente).</div>
                </div>
                <div>
                  <div style={{ fontSize:'12px', color:'var(--portal-text-secondary)', marginBottom:'6px' }}>WhatsApp</div>
                  <input type="text" inputMode="tel" value={envioEdit.whatsapp} onChange={e => setEnvioEdit({ ...envioEdit, whatsapp: e.target.value })}
                    placeholder="(14) 99999-9999"
                    style={{ ...inputStyleModal, padding:'12px 14px', fontSize:'15px', borderRadius:'10px' }} />
                </div>
                <div style={{ display:'flex', gap:'8px', justifyContent:'flex-end' }}>
                  <button type="button" onClick={() => setEnvioEdit(null)} disabled={envioSalvando}
                    style={{ padding:'9px 18px', borderRadius:'10px', border:'1px solid var(--portal-border)', background:'var(--portal-bg-card)', color:'var(--portal-text-secondary)', fontSize:'13px', fontWeight:'600', cursor:'pointer' }}>
                    Cancelar
                  </button>
                  <button type="button" onClick={salvarEnvioPref} disabled={envioSalvando}
                    style={{ padding:'9px 18px', borderRadius:'10px', border:'none', background:'#2563eb', color:'#fff', fontSize:'13px', fontWeight:'600', cursor: envioSalvando ? 'wait' : 'pointer', display:'flex', alignItems:'center', gap:'6px' }}>
                    <Check size={15}/> {envioSalvando ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </div>
            ) : (
              /* --- MOSTRANDO --- */
              <>
                {(envioPref.vazio || (!envioPref.email && !envioPref.whatsapp)) && envioPref.sugestao ? (
                  <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', alignItems:'center' }}>
                    <span style={{ fontSize:'13px', color:'#b45309', fontWeight:'600' }}>Sem e-mail de boleto. No cadastro do cliente está:</span>
                    <span style={{ background:'var(--portal-bg-card)', border:'1px dashed #f59e0b', color:'#92400e', borderRadius:'999px', padding:'6px 14px', fontSize:'14px', fontWeight:'500' }}>{envioPref.sugestao}</span>
                  </div>
                ) : envioPref.vazio || (!envioPref.email && !envioPref.whatsapp) ? (
                  <span style={{ fontSize:'14px', color:'#b45309', fontWeight:'600' }}>Nenhum e-mail cadastrado para este cliente</span>
                ) : (
                  <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', alignItems:'center' }}>
                    {String(envioPref.email || '').split(/[,;\s]+/).filter(Boolean).map(em => (
                      <span key={em} style={{ background:'var(--portal-bg-card)', border:'1px solid #bfdbfe', color:'#1d4ed8', borderRadius:'999px', padding:'6px 14px', fontSize:'14px', fontWeight:'500' }}>{em}</span>
                    ))}
                    {envioPref.whatsapp && (
                      <span style={{ background:'var(--portal-bg-card)', border:'1px solid #bbf7d0', color:'#15803d', borderRadius:'999px', padding:'6px 14px', fontSize:'14px', fontWeight:'500' }}>WhatsApp: {envioPref.whatsapp}</span>
                    )}
                    <span style={{ fontSize:'12px', color:'var(--portal-text-secondary)' }}>
                      {envioPref.metodo === 'whatsapp' ? '(preferência: WhatsApp)' : envioPref.metodo === 'email' ? '(preferência: e-mail)' : ''}
                    </span>
                  </div>
                )}
                {envioPref.doc ? (
                  <button type="button"
                    onClick={() => setEnvioEdit({ metodo: envioPref.metodo || 'email', email: envioPref.email || envioPref.sugestao || '', whatsapp: envioPref.whatsapp || '' })}
                    style={{ marginLeft:'auto', padding:'7px 14px', borderRadius:'10px', border:'1px solid var(--portal-border)', background:'var(--portal-bg-card)', color:'var(--portal-text)', fontSize:'13px', fontWeight:'600', cursor:'pointer' }}>
                    {!envioPref.email && envioPref.sugestao ? 'Usar este e-mail' : envioPref.vazio ? '+ Cadastrar' : 'Editar'}
                  </button>
                ) : (
                  <span style={{ marginLeft:'auto', fontSize:'12px', color:'var(--portal-text-secondary)' }}>Card sem CNPJ/CPF do cliente: não dá para gravar</span>
                )}
              </>
            )}
          </div>

          {/* NFs AGRUPADAS (boleto único) — só aparece no card principal de um grupo */}
          <GrupoDoCardBox
            card={tarefaSelecionada}
            onChanged={() => { carregarDados(); }}
            audit={(a) => { auditLog({ sistema: 'financeiro', entidade: 'Chamado_NF', ...a }); carregarCardLogs(tarefaSelecionada?.id); }}
          />

          {/* OBSERVAÇÕES */}
          {(tarefaSelecionada.obs || tarefaSelecionada.status !== 'concluido') && (
            <div style={{ marginTop:'20px', background:'var(--portal-bg-secondary)', border:'1px solid var(--portal-border)', borderRadius:'16px', padding:'24px' }}>
              <label style={{...labelModalStyle, marginBottom:'12px', fontSize:'13px', color:'var(--portal-text-secondary)', display:'flex', alignItems:'center', gap:'8px'}}>
                <FileText size={15}/> Observações
              </label>
              <textarea
                style={{
                  width:'100%', minHeight:'120px', padding:'16px 18px',
                  border:'1px solid var(--portal-border)', borderRadius:'12px', outline:'none',
                  background: tarefaSelecionada.status === 'concluido' ? 'var(--portal-bg-secondary)' : 'var(--portal-bg-card)',
                  color:'var(--portal-text)', fontSize:'15px', lineHeight:'1.6',
                  fontFamily:'Inter, sans-serif', resize:'vertical', boxSizing:'border-box',
                  transition:'border-color 0.2s',
                }}
                onFocus={e => { if (tarefaSelecionada.status !== 'concluido') e.target.style.borderColor = 'var(--portal-text-muted)' }}
                onBlur={e => { e.target.style.borderColor = 'var(--portal-border)'; handleUpdateField(tarefaSelecionada.id, 'obs', e.target.value) }}
                disabled={tarefaSelecionada.status === 'concluido'}
                defaultValue={tarefaSelecionada.obs}
                placeholder={tarefaSelecionada.status === 'concluido' ? '' : 'Adicionar observações...'}
              />
            </div>
          )}

          {/* HISTÓRICO DESTE CARD — o que foi alterado, quem alterou, data e hora */}
          <div style={{ marginTop:'40px', background:'var(--portal-bg-secondary)', border:'1px solid var(--portal-border)', borderRadius:'16px', padding:'24px' }}>
            <label style={{ ...labelModalStyle, marginBottom:'14px', fontSize:'13px', color:'var(--portal-text-secondary)', display:'flex', alignItems:'center', gap:'8px' }}>
              <Clock size={15}/> Histórico deste card
            </label>
            {cardLogs.length === 0 ? (
              <p style={{ fontSize:'13px', color:'var(--portal-text-secondary)', margin:0 }}>Nenhuma alteração registrada ainda.</p>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:'8px' }}>
                {cardLogs.map((l, i) => {
                  const det = l.detalhes && typeof l.detalhes === 'object'
                    ? Object.entries(l.detalhes).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')
                    : '';
                  return (
                    <div key={i} className="fin-k-logrow" style={{ display:'flex', gap:'12px', alignItems:'flex-start', padding:'12px 14px', background:'var(--portal-bg-card)', borderRadius:'10px', border:'1px solid var(--portal-border)' }}>
                      <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:'#dc2626', marginTop:'6px', flexShrink:0 }} />
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:'13.5px', fontWeight:'600', color:'var(--portal-text)' }}>{l.nome} <span style={{ fontWeight:'400', color:'var(--portal-text-secondary)' }}>— {l.acao}</span></div>
                        {det && <div style={{ fontSize:'12px', color:'var(--portal-text-secondary)', marginTop:'2px', wordBreak:'break-word' }}>{det}</div>}
                      </div>
                      <div style={{ fontSize:'11.5px', color:'#94a3b8', whiteSpace:'nowrap' }}>{new Date(l.created_at).toLocaleString('pt-BR')}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mover para Pago ou Voltar ao fluxo — só no modal para sem_boleto */}
          {tarefaSelecionada.status === 'sem_boleto' && (
            <div style={{ marginTop:'20px', background:'#f0fdf4', padding:'20px', borderRadius:'16px', border:'1px solid #bbf7d0', display:'flex', justifyContent:'center', gap:'12px' }} className="fin-k-wrap">
              <button
                onClick={() => { handleActionMoveStatus(tarefaSelecionada, 'gerar_boleto'); setTarefaSelecionada(null); }}
                style={{ background: 'var(--portal-bg-card)', color: '#2563eb', border: '1px solid #93c5fd', padding: '14px 32px', borderRadius: '12px', cursor: 'pointer', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px', transition: '0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.background = '#eff6ff'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'var(--portal-bg-card)'; }}
              >↩ Voltar ao Fluxo</button>
              <button
                onClick={() => { handleActionMoveStatus(tarefaSelecionada, 'pago'); setTarefaSelecionada(null); }}
                style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '14px 32px', borderRadius: '12px', cursor: 'pointer', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px', transition: '0.2s' }}
                onMouseEnter={e => e.currentTarget.style.background = '#15803d'}
                onMouseLeave={e => e.currentTarget.style.background = '#16a34a'}
              ><CheckCircle size={16}/> Mover para Pago</button>
            </div>
          )}

          <div className="fin-k-actions" style={{marginTop:'60px', display:'flex', gap:'20px'}}>
              {/* BLOCO DE PROCESSAMENTO */}
              {(tarefaSelecionada.status === 'gerar_boleto' || tarefaSelecionada.status === 'validar_pix') && !isPixOuCartaoVista && !isCheque && (
                <div className="fin-k-box-lg" style={{flex: 1, background:'rgba(79, 70, 229, 0.03)', padding:'40px', borderRadius:'24px', border:'2px dashed #4f46e5'}}>
                    <label style={{...labelModalStyle, color:'#4f46e5', fontSize: '15px', fontWeight:'700'}}>ANEXAR BOLETO FINAL E PROCESSAR</label>
                    <div className="fin-k-wrap" style={{display:'flex', gap:'30px', marginTop:'25px', alignItems: 'center'}}>
                      <div style={{flex: 1, position: 'relative', minWidth: 0}}>
                          <input
                            type="file"
                            id="file_boleto_input"
                            onChange={async (e) => {
                              const file = e.target.files[0];
                              e.target.value = '';
                              if (!file) return;
                              if (!(await confirmarTipoAnexo(file, 'BOLETO'))) return;
                              setFileBoleto(file);
                              handleGerarBoletoFaturamentoFinal(tarefaSelecionada.id, file);
                            }}
                            style={{display:'none'}}
                          />
                          <label htmlFor="file_boleto_input" style={{
                              display:'flex', alignItems:'center', gap:'10px', background:'var(--portal-bg-card)', border:'1px solid var(--portal-border)', padding:'15px 20px', borderRadius:'12px', cursor:'pointer', color:'var(--portal-text-secondary)', fontSize:'14px'
                          }}>
                             <Upload size={18} /> {fileBoleto ? fileBoleto.name : "Selecionar boleto — tarefa gerada automaticamente"}
                          </label>
                      </div>
                      {fileBoleto && (
                        <button
                          onClick={() => handleGerarBoletoFaturamentoFinal(tarefaSelecionada.id)}
                          style={{
                            background:'#4f46e5',
                            color:'#ffffff',
                            padding:'18px 40px',
                            border:'none',
                            borderRadius:'50px',
                            cursor:'pointer',
                            fontSize: '14px',
                            textTransform:'uppercase',
                            letterSpacing:'2px',
                            fontWeight:'700',
                            boxShadow: '0 10px 20px rgba(79, 70, 229, 0.2)',
                            transition:'0.3s'
                          }}
                        >
                          GERAR TAREFA
                        </button>
                      )}
                    </div>
                </div>
              )}

              {/* PIX / Cartão à Vista / Cheque em gerar_boleto: mostrar ação de mover para pago */}
              {(tarefaSelecionada.status === 'gerar_boleto' || tarefaSelecionada.status === 'validar_pix') && (isPixOuCartaoVista || isCheque) && (
                <div style={{flex: 1, background:'rgba(34, 197, 94, 0.04)', padding:'30px', borderRadius:'16px', border:'2px dashed #22c55e', textAlign:'center'}}>
                  <div style={{fontSize:'14px', color:'#6B7280', marginBottom:'16px'}}>
                    <strong>{tarefaSelecionada.forma_pagamento}</strong> — não precisa de boleto.
                    {tarefaSelecionada.comprovante_pagamento ? ' Comprovante anexado ✓' : ' Anexe o comprovante de pagamento acima.'}
                  </div>
                  {tarefaSelecionada.comprovante_pagamento && (
                    <button onClick={() => handleActionMoveStatus(tarefaSelecionada, 'pago')} style={btnActionGreen}>
                      <CheckCheck size={20}/> CONFIRMAR PAGAMENTO — MOVER PARA PAGO
                    </button>
                  )}
                </div>
              )}

              {/* BOLETO PARCELADO: ações quando há parcela em atraso */}
              {tarefaSelecionada.status === 'aguardando_vencimento' && isBoletoParcelado && tarefaSelecionada.parcelaVencida && !tarefaSelecionada.isPagamentoRealizado && (
                <>
                  <button onClick={() => handleActionPedirRecobranca(tarefaSelecionada, false)} {...propsRecobrar(tarefaSelecionada, btnActionBlue)}>
                    <DollarSign size={20}/> PEDIR PÓS-VENDAS RECOBRAR PARCELA
                  </button>
                  <button onClick={() => handleUpdateField(tarefaSelecionada.id, 'tarefa', 'Conferido/Visto')} style={btnActionGreen}>
                    <CheckCheck size={20}/> MARCAR COMO VISTO
                  </button>
                </>
              )}

              {/* BOLETO PARCELADO: todas pagas -> mover para pago */}
              {tarefaSelecionada.status === 'aguardando_vencimento' && isBoletoParcelado && tarefaSelecionada.isPagamentoRealizado && (
                <button onClick={() => handleActionMoveStatus(tarefaSelecionada, 'pago')} style={btnActionGreen}>
                  <CheckCheck size={20}/> TODAS AS PARCELAS PAGAS — MOVER PARA PAGO
                </button>
              )}

              {/* CARTÃO PARCELADO: comprovante anexado -> mover para pago */}
              {tarefaSelecionada.status === 'aguardando_vencimento' && isCartaoParcelado && tarefaSelecionada.isPagamentoRealizado && (
                <button onClick={() => handleActionMoveStatus(tarefaSelecionada, 'pago')} style={btnActionGreen}>
                  <CheckCheck size={20}/> PAGAMENTO CONFIRMADO — MOVER PARA PAGO
                </button>
              )}

              {/* OUTROS (PIX, Cartão à Vista, Boleto simples): recobrança e vencido */}
              {tarefaSelecionada.status === 'aguardando_vencimento' && !isBoletoParcelado && !isCartaoParcelado && !isBoleto30 && (
                <>
                  <button onClick={() => handleActionPedirRecobranca(tarefaSelecionada, true)} {...propsRecobrar(tarefaSelecionada, btnActionBlue)}>
                    <DollarSign size={20}/> PEDIR PARA PÓS-VENDAS RECOBRAR
                  </button>
                  <button onClick={() => handleActionSomenteVencido(tarefaSelecionada)} style={btnActionRed}>
                    <AlertCircle size={20}/> MUDAR CARD PARA VENCIDO
                  </button>
                </>
              )}

              {/* PIX / Cartão à Vista / Cheque com comprovante -> pago */}
              {tarefaSelecionada.status === 'aguardando_vencimento' && (isPixOuCartaoVista || isCheque) && tarefaSelecionada.comprovante_pagamento && (
                <button onClick={() => handleActionMoveStatus(tarefaSelecionada, 'pago')} style={btnActionGreen}>
                  <CheckCheck size={20}/> PAGAMENTO CONFIRMADO — MOVER PARA PAGO
                </button>
              )}

              {/* FINANCEIRO: pode marcar como pago sem comprovante — exceto Pix/Cheque/Cartões (comprovante obrigatório) */}
              {tarefaSelecionada.status === 'aguardando_vencimento' && isFinanceiro && !exigeComprovantePago(tarefaSelecionada.forma_pagamento) && !tarefaSelecionada.comprovante_pagamento && !tarefaSelecionada.isPagamentoRealizado && (
                <button onClick={() => { if (window.confirm('Marcar como PAGO mesmo sem comprovante anexado?')) handleActionMoveStatus(tarefaSelecionada, 'pago') }} style={btnActionGreen}>
                  <CheckCheck size={20}/> MARCAR COMO PAGO (SEM COMPROVANTE)
                </button>
              )}

              {tarefaSelecionada.status === 'pago' && (
                <>
                    <button onClick={() => { if(window.confirm("Mover para VENCIDO?")) handleActionMoveStatus(tarefaSelecionada, 'vencido') }} style={btnActionRed}>
                        <AlertCircle size={20}/> MOVER PARA VENCIDO
                    </button>
                    <button onClick={() => { if(window.confirm("Deseja concluir este card?")) handleActionMoveStatus(tarefaSelecionada, 'concluido') }} style={btnActionGreen}>
                        <CheckCheck size={20}/> CONCLUIR PROCESSO
                    </button>
                </>
              )}

              {tarefaSelecionada.status === 'vencido' && (
                <>
                    <button onClick={() => handleActionCobrarCliente(tarefaSelecionada)} {...propsRecobrar(tarefaSelecionada, btnActionBlue)}>
                        <DollarSign size={20}/> NOTIFICAR PÓS-VENDAS
                    </button>
                    <button onClick={() => { if(window.confirm("Confirmar Pagamento?")) handleActionMoveStatus(tarefaSelecionada, 'concluido') }} style={btnActionGreen}>
                        <CheckCircle size={20}/> CONFIRMAR PAGAMENTO
                    </button>
                </>
              )}

              {tarefaSelecionada.status === 'concluido' && (
                <div style={{flex: 1, background:'rgba(39, 174, 96, 0.05)', padding:'30px', borderRadius:'16px', border:'1px solid #27ae60', textAlign:'center'}}>
                    <span style={{color:'#27ae60', fontSize:'15px', display:'flex', alignItems:'center', justifyContent:'center', gap:'12px', textTransform:'uppercase', letterSpacing:'3px'}}><Lock size={18}/> Processo Finalizado</span>
                </div>
              )}
            </div>
        </div>

      </div>
      </div>
    )}

    {/* Juntar cards da fase Gerar Boleto num boleto único */}
    <AgruparCardsModal
      open={agruparOpen}
      cards={chamados.filter(c => (c.status === 'gerar_boleto' || c.status === 'validar_pix') && !ehFilhoDeGrupo(c))}
      onClose={() => setAgruparOpen(false)}
      onDone={() => { setAgruparOpen(false); carregarDados(); }}
      audit={(a) => auditLog({ sistema: 'financeiro', entidade: 'Chamado_NF', ...a })}
    />

    <style>{FIN_K_CSS}</style>
    <style jsx global>{`
      .kanban-card { background: var(--portal-bg-card); border: 1px solid var(--portal-border); border-radius: 8px; transition: 0.3s ease; overflow: hidden; margin-bottom: 12px; flex-shrink: 0; }
      .kanban-card:hover { transform: translateY(-3px); box-shadow: 0 8px 20px rgba(47, 54, 64, 0.06); border-color: var(--portal-text-secondary); }
      .btn-back { background: transparent; color: var(--portal-text-secondary); border: 1px solid var(--portal-border); padding: 12px 28px; border-radius: 10px; cursor: pointer; display: flex; align-items: center; gap: 10px; font-size:12px; transition: 0.2s; text-transform: none; letter-spacing: 1px; }
      .btn-back:hover { background: var(--portal-text); color: var(--portal-bg-secondary); }

      ::-webkit-scrollbar { width: 6px; height: 10px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: var(--portal-border); border-radius: 10px; }
      ::-webkit-scrollbar-thumb:hover { background: var(--portal-text-secondary); }
    `}</style>
    </div>
)
}

function AttachmentTag({ icon, label, fileUrl, onUpload, disabled = false, onRemove }) {
      const fileInputRef = useRef(null);
      return (
          <div style={{ display: 'flex', alignItems: 'center', background: 'var(--portal-bg-secondary)', border: '1px solid var(--portal-border)', borderRadius: '12px', overflow: 'hidden', minWidth:'280px', marginBottom: '5px' }} className="fin-k-attach">
              <div style={{ padding: '0 15px', color: 'var(--portal-text)' }}>{icon}</div>
              <span style={{ padding: '12px 20px', fontSize: '13px', color: fileUrl ? '#27ae60' : 'var(--portal-text-secondary)', borderRight: '1px solid var(--portal-border)', flex: 1, textTransform:'uppercase', letterSpacing:'1px', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
              <div style={{ display: 'flex', background: 'var(--portal-bg-card)' }}>
                  {fileUrl && (
                      <button title="Visualizar" onClick={() => window.open(fileUrl, '_blank')} style={miniActionBtn}><Eye size={18} color="#4f46e5" /></button>
                  )}
                  {!disabled && (
                      <>
                          <button title="Substituir" onClick={() => fileInputRef.current.click()} style={miniActionBtn}><RefreshCw size={18} color="var(--portal-text-secondary)" /></button>
                          <input type="file" hidden ref={fileInputRef} onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f && await confirmarTipoAnexo(f, label)) onUpload(f) }} />
                      </>
                  )}
                  {fileUrl && onRemove && !disabled && (
                      <button title="Remover" onClick={onRemove} style={miniActionBtn}><Trash2 size={18} color="#dc2626" /></button>
                  )}
              </div>
          </div>
      );
}

// Valor em reais com vírgula: 900 → "900,00" ; 1234.5 → "1.234,50"
const moedaBR = (v) => {
  const n = Number(v);
  if (v === null || v === undefined || v === '' || !isFinite(n)) return '';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
// Lê o que a pessoa digitou ("1.234,50", "900", "900,5") e devolve número (ou null se inválido)
const lerMoedaBR = (txt) => {
  let s = String(txt || '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');      // padrão BR: ponto = milhar
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');     // "1.234" sem vírgula = mil
  const n = Number(s);
  return isFinite(n) ? Math.round(n * 100) / 100 : null;
};

// --- ESTILOS AUXILIARES ---
const colWrapperStyle = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0px', overflowY: 'auto', padding: '0' };
const colTitleStyle = { textAlign: 'center', fontSize: '13px', color:'var(--portal-text-secondary)', fontWeight:'600', marginBottom:'16px', textTransform:'uppercase', letterSpacing:'1.5px', padding: '12px 8px', borderBottom: '1px solid var(--portal-border)' };
const btnActionRed = { flex: 1, background: 'transparent', color: '#c0392b', border: '1px solid #c0392b', padding: '22px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' , gap: '15px', fontSize: '15px', textTransform:'uppercase', letterSpacing:'2px' };
const btnActionGreen = { flex: 1, background: 'transparent', color: '#27ae60', border: '1px solid #27ae60', padding: '22px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px', fontSize: '15px', textTransform:'uppercase', letterSpacing:'2px' };
const btnActionBlue = { flex: 1, background: 'transparent', color: '#2980b9', border: '1px solid #2980b9', padding: '22px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px', fontSize: '15px', textTransform:'uppercase', letterSpacing:'2px' };
const inputFilterStyle = { padding: '15px 15px 15px 50px', width: '100%', borderRadius: '12px', border: '1px solid var(--portal-border)', outline: 'none', background:'var(--portal-bg-card)', color:'var(--portal-text)', fontSize: '15px', boxSizing: 'border-box' };
const iconFilterStyle = { position: 'absolute', left: '18px', top: '50%', transform: 'translateY(-50%)', color: 'var(--portal-text-secondary)', zIndex: 10 };
const highlightIdStyle = { fontSize: '11px', color: 'var(--portal-text-secondary)', border: '1px solid var(--portal-border)', padding: '3px 10px', borderRadius: '4px', display: 'inline-block', marginTop: '6px', letterSpacing:'0.5px' };
const cardInfoStyle = { display:'flex', alignItems:'center', gap:'8px', color:'var(--portal-text-secondary)', fontSize:'13px', marginBottom:'6px', letterSpacing: '0.3px' };
// ── Ficha compacta (estilo dos cards) ──
const fichaCorStatus = (s) => s === 'vencido' ? '#dc2626' : s === 'sem_boleto' ? '#f59e0b' : (s === 'pago' || s === 'concluido') ? '#16a34a' : '#8bc53f';
const fichaLabelStatus = (s) => ({ gerar_boleto: 'GERAR BOLETO', validar_pix: 'VALIDAR PIX', enviar_cliente: 'ENVIAR PARA CLIENTE', aguardando_vencimento: 'AGUARDANDO CLIENTE', sem_boleto: 'CLIENTE SEM BOLETO', pago: 'PAGO', vencido: 'VENCIDO', concluido: 'CONCLUÍDO' }[s] || String(s || '').replace(/_/g, ' ').toUpperCase());
const fichaTdLab = { padding:'4px 10px 4px 0', fontSize:'10.5px', fontWeight:'500', letterSpacing:'0.6px', textTransform:'uppercase', color:'#8a9479', width:'34%', borderBottom:'1px solid var(--portal-border)', whiteSpace:'nowrap' };
const fichaTdVal = { padding:'4px 0', fontSize:'13px', color:'var(--portal-text)', fontWeight:'400', borderBottom:'1px solid var(--portal-border)', fontVariantNumeric:'tabular-nums' };
const inputStyleModal = { width: '100%', padding: '22px', border: '1px solid var(--portal-border)', borderRadius: '12px', outline: 'none', background:'var(--portal-bg-card)', color:'var(--portal-text)', fontSize: '20px', boxSizing: 'border-box' };
const labelModalStyle = { fontSize:'15px', color:'var(--portal-text-secondary)', letterSpacing:'3px', textTransform:'uppercase', marginBottom:'15px', display:'block' };
const fieldBoxModal = { border: '1px solid var(--portal-border)', padding: '30px', borderRadius: '12px', background: 'var(--portal-bg-secondary)', flex: 1 };
const fieldBoxInner = { padding: '10px', background: 'transparent' };
const miniActionBtn = { background: 'transparent', border: 'none', padding: '10px 15px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', hover: { background: 'var(--portal-bg-secondary)' } };

const FIN_K_CSS = `
/* atalhos para as colunas do quadro (06/11/2026) */
.fin-k-atalhos { display: flex; align-items: center; gap: 6px; flex: 1 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none }
.fin-k-atalhos::-webkit-scrollbar { display: none }
.fin-k-atalho { display: inline-flex; align-items: center; gap: 7px; flex-shrink: 0; height: 36px; padding: 0 12px; border-radius: 99px; border: 1px solid var(--portal-border); background: var(--portal-bg-card); color: var(--portal-text); font-size: 13.5px; cursor: pointer; white-space: nowrap; transition: background .15s, border-color .15s }
.fin-k-atalho:hover { border-color: #8bc53f; background: color-mix(in srgb, #8bc53f 10%, var(--portal-bg-card)) }
.fin-k-atalho span { min-width: 20px; padding: 0 7px; border-radius: 99px; background: var(--portal-bg-secondary); color: var(--portal-text-secondary); font-size: 12px; text-align: center; font-variant-numeric: tabular-nums }
.fin-k-atalho-vencido span { background: #fee2e2; color: #dc2626 }
.fin-k-atalho-sem_boleto span { background: #fef3c7; color: #b45309 }
.fin-k-seta { display: grid; place-items: center; flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--portal-border); background: var(--portal-bg-card); color: var(--portal-text); cursor: pointer }
.fin-k-seta:hover { background: var(--portal-bg-secondary) }
@media (max-width: 768px) { .fin-k-atalhos { flex: 1 1 100% } .fin-k-seta { display: none } }
@media (max-width: 1024px) {
  .fin-k-board { scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain; }
  .fin-k-col { scroll-snap-align: start; }
  .fin-k-cascade { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; gap: 12px !important; }
  .fin-k-cascade > :last-child { grid-column: 1 / -1; }
  .fin-k-cascade input { width: 100%; box-sizing: border-box; min-width: 0; }
  .fin-k-attach { min-width: 0 !important; }
  .fin-k-actions { flex-wrap: wrap; }
  .fin-k-modal-body { padding: 24px 28px 36px !important; }
  .fin-k-fields { flex-wrap: wrap; }
  .fin-k-fields > * { flex: 1 1 220px !important; min-width: 0; }
  .fin-k-actions > * { min-width: 220px; }
}
@media (max-width: 768px) {
  .fin-k-header { padding: 12px 12px 10px !important; }
  .fin-k-toolbar { gap: 10px !important; }
  .fin-k-search { flex: 1 1 100% !important; min-width: 0; max-width: 100% !important; }
  .fin-k-search input { font-size: 16px !important; padding: 12px 40px 12px 40px !important; }
  .fin-k-toggle { min-height: 44px; font-size: 14px !important; padding: 0 16px !important; }
  .fin-k-count { padding: 0 12px !important; }
  .fin-k-results { padding: 0 12px 20px !important; }
  .fin-k-board { scroll-snap-type: x mandatory; padding: 0 12px 24px !important; gap: 10px !important; }
  .fin-k-col { flex: 0 0 85% !important; width: 85% !important; min-width: 0; max-width: 400px; padding: 0 8px !important; box-sizing: border-box; }
  .fin-k-overlay { padding: 12px; box-sizing: border-box; }
  .fin-k-modal { width: 100% !important; max-width: 100% !important; max-height: 92vh !important; border-radius: 18px !important; }
  .fin-k-modal-top { padding: 10px 12px !important; flex-wrap: wrap; gap: 8px; }
  .fin-k-modal-top .btn-back { padding: 10px 14px; font-size: 12px; }
  .fin-k-modal-top > div { flex-wrap: wrap; }
  .fin-k-modal-body { padding: 14px 14px 24px !important; }
  .fin-k-title { font-size: 22px !important; margin: 10px 0 18px !important; letter-spacing: -0.5px !important; }
  .fin-k-fields { flex-wrap: wrap; gap: 12px !important; margin-bottom: 24px !important; }
  .fin-k-fields > * { flex: 1 1 100% !important; min-width: 0; padding: 14px 16px !important; }
  .fin-k-fields input, .fin-k-fields select { font-size: 20px !important; }
  .fin-k-grid2 { grid-template-columns: minmax(0, 1fr) !important; gap: 14px !important; }
  .fin-k-grid2 > * { min-width: 0; padding: 16px !important; }
  .fin-k-box-lg { padding: 18px 14px !important; }
  .fin-k-parc-head { flex-wrap: wrap; gap: 14px !important; }
  .fin-k-parc-head > * { flex: 1 1 200px; min-width: 0; }
  .fin-k-parc-head select, .fin-k-parc-head > * > div { font-size: 18px !important; }
  .fin-k-cascade { padding: 12px !important; }
  .fin-k-logrow { flex-wrap: wrap; }
  .fin-k-logrow > :last-child { width: 100%; padding-left: 20px; white-space: normal !important; }
  .fin-k-wrap { flex-wrap: wrap; }
  .fin-k-wrap > * { min-width: 0; }
  .fin-k-actions { flex-direction: column; gap: 12px !important; margin-top: 28px !important; }
  .fin-k-actions > * { min-width: 0; flex: 0 0 auto !important; }
  .fin-k-actions button { padding: 14px !important; letter-spacing: 1px !important; font-size: 13px !important; gap: 10px !important; }
}
`;
