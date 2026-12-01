-- ════════════════════════════════════════════════════════════════════
-- Opa: o líder COMPARTILHA o Opa privado (01/12/2026, decisão do José)
-- O líder escolhe os setores e quem de cada setor. Essas pessoas passam a ver
-- o Opa: no portal (lista + lembrete), no app dos mecânicos e no NT Vendas.
-- Gravado só pela API /api/opa/compartilhar (service role). Precisa do
-- sql/opa-lider-tarefa.sql antes. Idempotente.
-- ════════════════════════════════════════════════════════════════════

alter table public.portal_opas add column if not exists compartilhado_com      uuid[] not null default '{}'; -- financeiro_usu.id
alter table public.portal_opas add column if not exists compartilhado_setores  text[] not null default '{}'; -- chaves de SETORES (só para mostrar)
alter table public.portal_opas add column if not exists compartilhado_em       timestamptz;
alter table public.portal_opas add column if not exists compartilhado_por_nome text;

create index if not exists idx_opas_compartilhado_com on public.portal_opas using gin (compartilhado_com);

NOTIFY pgrst, 'reload schema';
