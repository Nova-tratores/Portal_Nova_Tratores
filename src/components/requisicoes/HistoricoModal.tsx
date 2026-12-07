'use client';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { fetchAuth } from '@/lib/auth/client';
import { X, Clock, PlusCircle, Pencil, ArrowRightLeft, ShieldCheck, ShieldX, ShieldAlert, Trash2, Paperclip, BadgeDollarSign } from 'lucide-react';
import { eventoDoLog, eventosDoGatilho, type EventoHist, type LinhaGatilho } from '@/lib/requisicoes/historico';
import { ROTULO_FASE } from '@/lib/requisicoes/inteligencia';

interface Props { reqId: number; titulo?: string; open: boolean; onClose: () => void }

interface Evento extends EventoHist {
  quando: string;
  quem: string;
}

const dataHora = (iso: string) => {
  try { return new Date(iso).toLocaleString('pt-BR'); } catch { return iso; }
};

export default function HistoricoModal({ reqId, titulo, open, onClose }: Props) {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(false);

  // 07/12/2026: o histórico de verdade vem do BANCO (requisicao_historico, gatilho que pega toda
  // mudança, venha de onde vier). Antes dele começar, vale o que a tela gravava (audit_log) e as
  // mudanças de fase que o banco já guardava (processos_status_hist) — sem repetir a mesma ação.
  const carregar = useCallback(async () => {
    setLoading(true);
    const [gat, aud, aut, fases, usus] = await Promise.all([
      supabase.from('requisicao_historico').select('em, operacao, campo, de, para, usuario_id, usuario_email, sistema').eq('req_id', reqId).order('em', { ascending: true }),
      supabase.from('audit_log').select('*').eq('entidade', 'requisicao').eq('entidade_id', String(reqId)).order('created_at', { ascending: false }),
      supabase.from('requisicao_autorizacoes').select('*').eq('requisicao_id', reqId).order('criado_em', { ascending: false }),
      // fases antigas: o navegador não lê essa tabela, vem pelo servidor
      fetchAuth(`/api/requisicoes/${reqId}/fases`).then((r) => (r.ok ? r.json() : { fases: [] })).then((j) => ({ data: j.fases || [] })).catch(() => ({ data: [] })),
      supabase.from('financeiro_usu').select('id, nome, email'),
    ]);

    const nomePorId = new Map<string, string>(), nomePorEmail = new Map<string, string>();
    for (const u of (usus.data || []) as { id: string; nome: string; email: string }[]) {
      if (u.id) nomePorId.set(String(u.id), u.nome);
      if (u.email) nomePorEmail.set(String(u.email).trim().toLowerCase(), u.nome);
    }
    const quemDe = (id: string | null, email: string | null, sistema = false) =>
      (id && nomePorId.get(String(id))) || (email && nomePorEmail.get(email.trim().toLowerCase())) || email || (sistema || !id ? 'Sistema (automático)' : '—');

    const evs: Evento[] = [];
    const linhasGat = (gat.data || []) as LinhaGatilho[];
    for (const e of eventosDoGatilho(linhasGat)) {
      evs.push({ tipo: e.tipo, descricao: e.descricao, detalhe: e.detalhe, quando: e.em, quem: quemDe(e.usuario_id, e.usuario_email, e.sistema) });
    }
    // a partir da 1ª linha do banco, tudo já está lá: a tela antiga só conta antes disso
    const corte = linhasGat.length ? new Date(linhasGat[0].em).getTime() - 2000 : Infinity;
    const SEMPRE_DA_TELA = new Set(['cotacao_indicada', 'cotacao_comprada']); // não mudam colunas da requisição

    // cada linha vira uma frase com a ação de verdade (lib/requisicoes/historico)
    const fasesDaTela: { para: string; t: number }[] = [];
    let telaTemCriar = false;
    for (const a of (aud.data || [])) {
      const t = new Date(a.created_at).getTime();
      if (t >= corte && !SEMPRE_DA_TELA.has(String(a.acao))) continue;
      const d = (a.detalhes || {}) as Record<string, unknown>;
      if (a.acao === 'criar') telaTemCriar = true;
      const para = a.acao === 'mover_status' ? d.para : a.acao === 'deletar' ? 'lixeira' : a.acao === 'editar' ? d.status : null;
      if (para) fasesDaTela.push({ para: String(para), t });
      evs.push({ ...eventoDoLog(String(a.acao || ''), a.detalhes), quando: a.created_at, quem: a.user_nome || '—' });
    }

    // fases que o banco guardou e a tela não (robô, OS, app…): só antes do corte e sem repetir
    for (const f of (fases.data || []) as { status_de: string | null; status_para: string; usuario_id: string | null; usuario_email: string | null; criado_em: string }[]) {
      const t = new Date(f.criado_em).getTime();
      if (t >= corte) continue;
      const quem = quemDe(f.usuario_id, f.usuario_email);
      if (!f.status_de) {
        if (!telaTemCriar) evs.push({ tipo: 'criar', descricao: 'Criou a requisição', quando: f.criado_em, quem });
        continue;
      }
      if (fasesDaTela.some((x) => x.para === f.status_para && Math.abs(x.t - t) < 180_000)) continue;
      const rot = (s: string) => ROTULO_FASE[s] || s;
      evs.push(f.status_para === 'lixeira'
        ? { tipo: 'lixeira', descricao: 'Moveu para a lixeira', quando: f.criado_em, quem }
        : { tipo: 'fase', descricao: f.status_para === 'financeiro' ? 'Enviou ao financeiro' : `Mudou a fase para ${rot(f.status_para)}`, detalhe: `estava em ${rot(f.status_de)}`, quando: f.criado_em, quem });
    }

    for (const p of (aut.data || [])) {
      evs.push({ tipo: 'pedido', quando: p.criado_em, quem: p.solicitante_nome || '—', descricao: 'Pediu permissão para alterar', detalhe: p.motivo });
      if (p.status === 'aprovado' && p.resolvido_em) {
        evs.push({ tipo: 'aprovado', quando: p.resolvido_em, quem: p.dev_nome || 'Dev', descricao: `Permissão APROVADA (pedido de ${p.solicitante_nome || '—'})` });
      } else if (p.status === 'recusado' && p.resolvido_em) {
        evs.push({ tipo: 'recusado', quando: p.resolvido_em, quem: p.dev_nome || 'Dev', descricao: `Permissão RECUSADA (pedido de ${p.solicitante_nome || '—'})` });
      } else if (p.status === 'consumido') {
        if (p.resolvido_em) evs.push({ tipo: 'aprovado', quando: p.resolvido_em, quem: p.dev_nome || 'Dev', descricao: `Permissão APROVADA (pedido de ${p.solicitante_nome || '—'})` });
        if (p.consumido_em) evs.push({ tipo: 'consumido', quando: p.consumido_em, quem: p.solicitante_nome || '—', descricao: 'Alteração efetuada com a permissão' });
      }
    }

    evs.sort((a, b) => new Date(b.quando).getTime() - new Date(a.quando).getTime());
    setEventos(evs);
    setLoading(false);
  }, [reqId]);

  useEffect(() => { if (open) carregar(); }, [open, carregar]);

  if (!open) return null;

  const iconFor = (t: Evento['tipo']) => {
    switch (t) {
      case 'criar': return <PlusCircle size={15} className="text-emerald-600" />;
      case 'editar': return <Pencil size={15} className="text-blue-600" />;
      case 'fase': return <ArrowRightLeft size={15} className="text-indigo-600" />;
      case 'lixeira': return <Trash2 size={15} className="text-black" />;
      case 'anexo': return <Paperclip size={15} className="text-sky-600" />;
      case 'pago': return <BadgeDollarSign size={15} className="text-emerald-600" />;
      case 'pedido': return <ShieldAlert size={15} className="text-amber-600" />;
      case 'aprovado': return <ShieldCheck size={15} className="text-emerald-600" />;
      case 'recusado': return <ShieldX size={15} className="text-orange-600" />;
      case 'consumido': return <Pencil size={15} className="text-amber-700" />;
    }
  };

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 70000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 18, width: 560, maxWidth: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 60px rgba(0,0,0,0.25)' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#0f172a,#334155)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <Clock size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: '#1E293B' }}>Histórico da Requisição #{reqId}</h3>
              {titulo && <p style={{ fontSize: 12, color: '#94A3B8', margin: 0, maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titulo}</p>}
            </div>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: 8, border: '1px solid #E2E8F0', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
            <X size={17} />
          </button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '14px 22px 20px' }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>A carregar histórico...</div>
          ) : eventos.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#CBD5E1', fontSize: 13 }}>Sem registos no histórico.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {eventos.map((e, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, padding: '10px 4px', borderBottom: i < eventos.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                  <div style={{ marginTop: 2 }}>{iconFor(e.tipo)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#1E293B', margin: 0 }}>
                      {e.descricao}
                      {e.detalhe && <span style={{ fontWeight: 500, color: '#64748B' }}> — {e.detalhe}</span>}
                    </p>
                    <p style={{ fontSize: 11.5, color: '#94A3B8', margin: '2px 0 0' }}>
                      <span style={{ fontWeight: 600, color: '#64748B' }}>{e.quem}</span> · {dataHora(e.quando)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
