'use client';
// /anuncios — satélite "Anúncios" do vendedor (celular): abre nas tarefas dele (remover, renovar, registrar).
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import SemPermissao from '@/components/SemPermissao';
import AnunciosTela from '@/components/marketing/anuncios/AnunciosTela';

export default function Page() {
  const { userProfile } = useAuth();
  const { temAcesso, pode, loading } = usePermissoes(userProfile?.id);
  if (!loading && userProfile && !temAcesso('anuncios') && !temAcesso('marketing') && !pode('marketing', 'anuncios')) return <SemPermissao />;
  return <AnunciosTela modo="vendedor" />;
}
