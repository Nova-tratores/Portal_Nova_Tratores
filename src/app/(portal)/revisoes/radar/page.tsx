"use client";
// Radar Tratores MORA NO CONTROLE DE REVISÕES (reorganização 01/12/2026 — docs/reorganizacao-modulos.md).
// Antes: /feedbacks/tratores (o radar) e /revisoes/vendidos (a lista antiga dos vendidos) — eram a mesma coisa;
// os dois endereços redirecionam para cá (next.config.ts). Endereço na barra: /pos-vendas/revisoes/radar.
// Quem entra: quem tem Revisões OU a fila de ligações do Feedbacks (as atendentes ligam nos 30/60/90 dias
// por aqui — a faixa do Feedbacks continua com a guia "Radar Tratores" apontando para esta tela).
import Casca from "@/components/feedbacks/hoje/Casca";
import RadarTratores from "@/components/feedbacks/tratores/RadarTratores";
import SemPermissao from "@/components/SemPermissao";
import { useAuth } from "@/hooks/useAuth";
import { usePermissoes } from "@/hooks/usePermissoes";
import { ACOES_HOJE } from "@/lib/feedbacks/telas";

export default function RadarTratoresPage() {
  const { userProfile } = useAuth();
  const { temAcesso, pode, loading } = usePermissoes(userProfile?.id);
  if (loading || !userProfile) return null;
  if (!temAcesso("revisoes") && !ACOES_HOJE.some((a) => pode("feedbacks", a))) return <SemPermissao />;
  return (
    <Casca>
      <RadarTratores />
    </Casca>
  );
}
