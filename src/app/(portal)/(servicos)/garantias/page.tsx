'use client';
import { fetchAuth } from '@/lib/auth/client';
import { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Loader2, LayoutGrid, CheckSquare, BarChart3, Search, Factory, PlusCircle, QrCode, Receipt } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/useIsMobile';
import { usePermissoes } from '@/hooks/usePermissoes';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import SemPermissao from '@/components/SemPermissao';
import type { GarantiaResumo } from '@/lib/garantias/types';
import GarantiasBoard from '@/components/garantias/GarantiasBoard';
import GarantiaDrawer from '@/components/garantias/GarantiaDrawer';
import GarantiasHistorico from '@/components/garantias/GarantiasHistorico';
import GarantiasRelatorio from '@/components/garantias/GarantiasRelatorio';
import GarantiaBusca from '@/components/garantias/GarantiaBusca';
import MontadorasConfig from '@/components/garantias/MontadorasConfig';
import CriarGarantiaManualModal from '@/components/garantias/CriarGarantiaManualModal';
import PaginaClientePainel from '@/components/garantias/PaginaClientePainel';
import FaturarReembolso from '@/components/garantias/FaturarReembolso';
import RetornosSemGarantia from '@/components/garantias/RetornosSemGarantia';
import { gateBtn, estiloSemPermissao, MSG_SEM_PERMISSAO } from '@/lib/permissoes/ui';

type Aba = 'pipeline' | 'finalizadas' | 'relatorio' | 'buscar' | 'montadoras' | 'cliente' | 'faturar';

function GarantiasPageInner() {
  const isMobile = useIsMobile();
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);
  const podeCriar = pode('garantias', 'criar');
  const podeAnalisar = pode('garantias', 'analisar');
  const podeEnviarFabrica = pode('garantias', 'enviar_fabrica');
  const podeFinalizar = pode('garantias', 'finalizar');
  const podeMontadoras = pode('garantias', 'montadoras');
  const [garantias, setGarantias] = useState<GarantiaResumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [aba, setAba] = useState<Aba>('pipeline');
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [criarManualAberto, setCriarManualAberto] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const res = await fetchAuth('/api/garantias?finalizadas=false');
      const data = await res.json();
      setGarantias(data.garantias || []);
    } catch {
      /* mantém estado anterior */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Abre garantia direto pela URL (?id=) — vindo de notificação
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get('id');
    if (id) setDrawerId(id);
    // qualquer aba pela URL (a busca do dashboard abre direto: ?aba=finalizadas, relatorio, montadoras… — 01/12/2026)
    const abaUrl = sp.get('aba') as Aba | null;
    if (abaUrl && (['pipeline', 'finalizadas', 'relatorio', 'buscar', 'montadoras', 'cliente', 'faturar'] as Aba[]).includes(abaUrl)) setAba(abaUrl);
  }, []);

  useEffect(() => {
    const t = setInterval(carregar, 60000);
    return () => clearInterval(t);
  }, [carregar]);
  useRefreshOnFocus(carregar);

  const stats = {
    solicitadas: garantias.filter((g) => g.status === 'aberta').length,
    analise: garantias.filter((g) => g.status === 'em_analise').length,
    fabrica: garantias.filter((g) => g.status === 'enviada' || g.status === 'ressarcimento_fabrica').length,
    servico: garantias.filter((g) => g.status === 'aguardando_servico').length,
    devolucao: garantias.filter((g) => g.status === 'aprovada' && g.devolucao_status === 'pendente').length,
    guarda: garantias.filter((g) => g.status === 'aprovada' && g.devolucao_status !== 'pendente' && g.guarda_status === 'pendente').length,
    tecnico: garantias.filter((g) => g.status === 'bo_tecnico' || g.status === 'info_pendente').length,
  };

  const abas: { id: Aba; label: string; icone: React.ReactNode }[] = [
    { id: 'pipeline', label: 'Pipeline', icone: <LayoutGrid size={15} /> },
    { id: 'finalizadas', label: 'Finalizadas', icone: <CheckSquare size={15} /> },
    ...(podeFinalizar ? [{ id: 'faturar' as Aba, label: 'Faturar reembolso', icone: <Receipt size={15} /> }] : []),
    { id: 'relatorio', label: 'Relatório', icone: <BarChart3 size={15} /> },
    { id: 'buscar', label: 'Buscar', icone: <Search size={15} /> },
    { id: 'cliente', label: 'Página do cliente (QR)', icone: <QrCode size={15} /> },
    ...(podeMontadoras ? [{ id: 'montadoras' as Aba, label: 'Montadoras', icone: <Factory size={15} /> }] : []),
  ];

  function fecharDrawer() {
    setDrawerId(null);
  }
  function aposSalvar() {
    setRefreshKey((k) => k + 1);
    carregar();
  }

  return (
    <div style={{ padding: isMobile ? '16px 12px' : '28px 32px', }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #dc2626, #7f1d1d)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            boxShadow: '0 4px 12px rgba(220,38,38,0.25)',
          }}
        >
          <ShieldCheck size={24} />
        </div>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: 'var(--portal-text)' }}>Garantias</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--portal-text-muted)' }}>
            Controle do ciclo de garantias — da solicitação do técnico ao retorno da fábrica.
          </p>
        </div>
        <button
          onClick={() => setCriarManualAberto(true)}
          {...gateBtn(podeCriar)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '10px 16px', borderRadius: 10, border: 'none',
            background: 'linear-gradient(135deg,#dc2626,#7f1d1d)', color: '#fff',
            fontSize: 13, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(220,38,38,0.25)',
            ...estiloSemPermissao(podeCriar),
          }}
          title={podeCriar ? 'Criar uma garantia manualmente a partir de uma OS existente' : MSG_SEM_PERMISSAO}
        >
          <PlusCircle size={15} /> Nova garantia
        </button>
      </div>

      {/* Stats — compactos no celular (até 7 cards, senão comem a tela toda) */}
      <div style={{ display: 'flex', gap: isMobile ? 8 : 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <StatCard label="Solicitadas" valor={stats.solicitadas} cor="#0ea5e9" compacto={isMobile} />
        <StatCard label="Em análise" valor={stats.analise} cor="#6366f1" compacto={isMobile} />
        <StatCard label="Na fábrica" valor={stats.fabrica} cor="#8b5cf6" compacto={isMobile} />
        {stats.servico > 0 && <StatCard label="Aguardando serviço" valor={stats.servico} cor="#0d9488" compacto={isMobile} />}
        {stats.devolucao > 0 && <StatCard label="Devolver peças" valor={stats.devolucao} cor="#b45309" compacto={isMobile} />}
        {stats.guarda > 0 && <StatCard label="Peças em guarda" valor={stats.guarda} cor="#0e7490" compacto={isMobile} />}
        <StatCard label="Devolvidas ao técnico" valor={stats.tecnico} cor="#f59e0b" compacto={isMobile} />
      </div>

      {/* Abas */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18, borderBottom: '1px solid var(--portal-border)', paddingBottom: 10 }}>
        {abas.map((a) => (
          <button
            key={a.id}
            onClick={() => setAba(a.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 9,
              border: 'none',
              background: aba === a.id ? 'linear-gradient(135deg, #dc2626, #7f1d1d)' : 'var(--portal-bg-input)',
              color: aba === a.id ? '#fff' : 'var(--portal-text-secondary)',
              boxShadow: aba === a.id ? '0 2px 8px rgba(220,38,38,0.25)' : 'none',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {a.icone}
            {a.label}
          </button>
        ))}
      </div>

      {(podeFinalizar || podeAnalisar) && <RetornosSemGarantia onMudou={() => setRefreshKey((k) => k + 1)} />}

      {/* Conteúdo */}
      {aba === 'pipeline' &&
        (loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60, color: 'var(--portal-text-muted)' }}>
            <Loader2 size={22} className="spin" />
          </div>
        ) : (
          // sempre o quadro: aprovadas com NFS-e/peças pendentes aparecem mesmo sem nenhuma em andamento
          <GarantiasBoard garantias={garantias} onCardClick={(g) => setDrawerId(g.id)} refreshKey={refreshKey} podeEditar={podeAnalisar || podeFinalizar} />
        ))}

      {aba === 'finalizadas' && <GarantiasHistorico onAbrir={setDrawerId} refreshKey={refreshKey} />}
      {aba === 'relatorio' && <GarantiasRelatorio refreshKey={refreshKey} />}
      {aba === 'buscar' && <GarantiaBusca onAbrir={setDrawerId} />}
      {aba === 'cliente' && <PaginaClientePainel />}
      {aba === 'faturar' && podeFinalizar && <FaturarReembolso onAbrirGarantia={setDrawerId} />}
      {aba === 'montadoras' && podeMontadoras && <MontadorasConfig criadoPor={userProfile?.nome || ''} />}

      {/* Drawer */}
      {drawerId && (
        <GarantiaDrawer
          garantiaId={drawerId}
          userName={userProfile?.nome || ''}
          userId={userProfile?.id || ''}
          onClose={fecharDrawer}
          onSaved={aposSalvar}
          podeAnalisar={podeAnalisar}
          podeEnviarFabrica={podeEnviarFabrica}
          podeFinalizar={podeFinalizar}
          janela
        />
      )}

      {criarManualAberto && (
        <CriarGarantiaManualModal
          userName={userProfile?.nome || ''}
          userId={userProfile?.id || ''}
          onClose={() => setCriarManualAberto(false)}
          onCriada={(garantiaId) => {
            setCriarManualAberto(false);
            setDrawerId(garantiaId);
            carregar();
          }}
        />
      )}
    </div>
  );
}

function StatCard({ label, valor, cor, compacto }: { label: string; valor: number; cor: string; compacto?: boolean }) {
  return (
    <div
      style={{
        flex: compacto ? '1 1 40%' : '1 1 150px', // celular: 2 por linha (3 cortavam o rótulo; auditoria 06/11/2026)
        background: 'var(--portal-bg-card)',
        border: '1px solid var(--portal-border)',
        borderLeft: `4px solid ${cor}`,
        borderRadius: 12,
        padding: compacto ? '8px 10px' : '12px 16px',
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: compacto ? 11.5 : 12, color: 'var(--portal-text-muted)', ...(compacto ? { lineHeight: 1.25 } : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }) }}>{label}</div>
      <div style={{ fontSize: compacto ? 20 : 26, fontWeight: 800, color: 'var(--portal-text)' }}>{valor}</div>
    </div>
  );
}

export default function GarantiasPage() {
  const { userProfile } = useAuth();
  const { temAcesso, loading } = usePermissoes(userProfile?.id);
  if (!loading && userProfile && !temAcesso('garantias')) return <SemPermissao />;
  return <GarantiasPageInner />;
}
