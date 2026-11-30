-- =============================================================================
-- INSPETOR DO PORTAL — "pausa sozinho" (José, 30/11/2026: "até eu não mudar nada não precisa ficar rodando").
-- Cada rodada guarda a impressão digital (sha1) do pedaço de código que leu. Na próxima, o robô só chama a IA
-- para pedaço ainda não lido ou que mudou; se nada mudou em lugar nenhum, a rodada termina como "nada a fazer"
-- (sem custo) e volta sozinha quando o código for publicado de novo.
-- Rodar no SQL Editor do Supabase (projeto do PORTAL), depois de sql/inspetor-portal.sql. Idempotente.
-- =============================================================================
alter table public.portal_inspetor_rodadas add column if not exists assinatura text;
alter table public.portal_inspetor_rodadas add column if not exists parte integer;
create index if not exists portal_inspetor_rodadas_assinatura on public.portal_inspetor_rodadas (etapa, assinatura) where erro is null;
