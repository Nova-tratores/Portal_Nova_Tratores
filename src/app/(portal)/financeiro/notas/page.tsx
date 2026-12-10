'use client';
// Notas fiscais (entrada + saída) guardadas no portal — funciona mesmo com a Omie fora.
// Deep-link: /financeiro/notas?campo=os&q=1602 · ?aba=problemas|envios (painel de erros, 19/11/2026) (a tela lê a URL com useSearchParams → Suspense).
// Morava em /estoque/notas até 22/10/2026 (o endereço antigo redireciona — next.config.ts).
import { Suspense, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import SemPermissao from '@/components/SemPermissao';
import FinanceiroNav from '@/components/financeiro/FinanceiroNav';
import { ContaProvider } from '@/components/estoque/ContaProvider';
import { useEmpresaFinanceiro } from '@/components/financeiro/empresaFinanceiro';
import PainelNotas from '@/components/financeiro/notas/PainelNotas';

export default function NotasFiscaisPage() {
  const { userProfile } = useAuth();
  const { pode, isAdmin, loading } = usePermissoes(userProfile?.id);
  // empresa = o NOVA/CASTRO da faixa do Financeiro (19/11/2026: antes havia também o "Conta: Todas" das notas)
  const [empresa, mudarEmpresa] = useEmpresaFinanceiro();
  // ?empresa=nova|castro (link "Ver em Notas" dos Recebimentos, 10/12/2026): abre na empresa da nota
  useEffect(() => {
    if (!userProfile?.id) return;
    const e = new URLSearchParams(window.location.search).get('empresa');
    if ((e === 'nova' || e === 'castro') && e !== empresa) mudarEmpresa(e);
    // só na chegada à tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.id]);
  if (!loading && userProfile && !pode('financeiro', 'notas')) return <SemPermissao />;
  return (
    <ContaProvider fixa={empresa === 'castro' ? 'CASTRO' : 'NOVA'}>
      <FinanceiroNav />
      <Suspense fallback={<div style={{ padding: 24, color: '#888', fontSize: '.85rem' }}>Carregando…</div>}>
        {/* nota de ENTRADA só para quem tem Recebimentos (mesmo gate de /estoque/recebimentos); o servidor também filtra.
            Abas Problemas e Envios ao Omie só com financeiro:notas-problemas (explícita) — ?aba=problemas|envios */}
        <PainelNotas podeXml={pode('financeiro', 'notas-xml')} isAdmin={isAdmin} podeEntrada={pode('estoque', 'recebimentos') || pode('ajustes', 'recebimentos') || pode('financeiro', 'notas-entrada')} podeProblemas={pode('financeiro', 'notas-problemas')} carregandoPermissoes={loading} />
      </Suspense>
    </ContaProvider>
  );
}
