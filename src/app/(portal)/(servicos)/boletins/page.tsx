'use client';
// Boletins das fábricas (01/12/2026). Ver = módulo boletins ou POS/Garantias/Revisões/Peças/Gestão PV
// (lib/boletins/acesso.ts). A tela em components/boletins/BoletinsTela.tsx.
import { Suspense } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import SemPermissao from '@/components/SemPermissao';
import BoletinsTela from '@/components/boletins/BoletinsTela';
import { podeVerBoletins } from '@/lib/boletins/acesso';

export default function BoletinsPage() {
  const { userProfile } = useAuth();
  const { temAcesso, loading } = usePermissoes(userProfile?.id);
  if (!loading && userProfile && !podeVerBoletins(temAcesso)) return <SemPermissao />;
  return (
    <Suspense fallback={null}>
      <BoletinsTela />
    </Suspense>
  );
}
