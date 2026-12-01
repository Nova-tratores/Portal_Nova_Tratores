'use client';
// Remessas › Em aberto na Omie (antes /ajustes/remessas — Fase 4, 01/12/2026). Mesma tela, agora dentro do
// módulo Remessas, com a barra do setor Peças. O ContaProvider (NOVA/CASTRO) vinha do layout do Ajustes.
import { ContaProvider } from '@/components/estoque/ContaProvider';
import EstResponsiveStyles from '@/components/estoque/ResponsiveStyles';
import PecasNav from '@/components/ppv/PecasNav';
import { abasRemessas } from '../abas';
import TelaRemessasAbertas from './TelaRemessasAbertas';

export default function RemessasEmAbertoPage() {
  return (
    <ContaProvider>
      <EstResponsiveStyles />
      <PecasNav sub={abasRemessas('aberto')} />
      <TelaRemessasAbertas />
    </ContaProvider>
  );
}
