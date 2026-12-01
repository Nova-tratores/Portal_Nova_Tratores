'use client';
// Boletins das fábricas (01/12/2026). Ver = módulo boletins ou POS/Garantias/Revisões/Peças/Gestão PV
// (lib/boletins/acesso.ts). Tela = Opção 2 · Painel, escolhida na página de teste em 01/12/2026.
// Links: ?id=<boletim> abre o boletim; ?aba=conferir abre os rascunhos (avisos do sino).
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import SemPermissao from '@/components/SemPermissao';
import Painel from '@/components/boletins/vivo/Painel';
import { useBoletinsDados } from '@/components/boletins/vivo/kit';
import { podeVerBoletins } from '@/lib/boletins/acesso';
import '@/components/boletins/boletins.css';
import '@/components/boletins/vivo/vivo.css';

function Tela() {
  const sp = useSearchParams();
  const dados = useBoletinsDados();
  return (
    <div className="bv">
      {dados.erro && (
        <div className="bol-erro" role="alert">
          {dados.erro} <button type="button" className="bv-btn" onClick={dados.recarregar}>Tentar de novo</button>
        </div>
      )}
      <Painel dados={dados} inicialId={sp.get('id')} inicialConferir={sp.get('aba') === 'conferir'} />
    </div>
  );
}

export default function BoletinsPage() {
  const { userProfile } = useAuth();
  const { temAcesso, loading } = usePermissoes(userProfile?.id);
  if (!loading && userProfile && !podeVerBoletins(temAcesso)) return <SemPermissao />;
  return (
    <Suspense fallback={null}>
      <Tela />
    </Suspense>
  );
}
