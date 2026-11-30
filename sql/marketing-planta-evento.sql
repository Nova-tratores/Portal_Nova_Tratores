-- =============================================================================
-- MARKETING — Planta do evento (30/11/2026)
-- José: "uma página para a campanha da confraternização, onde conseguimos definir os
--        locais das mesas, cadeiras, palco e adicionar formatos diferentes".
-- Uma planta por evento: o salão (tamanho em metros) + os itens (mesas, palco, bar…),
-- tudo num JSON só. A tela grava a planta inteira a cada mudança.
--
-- Padrão do marketing: RLS ligado e ZERO policy (só as rotas /api/marketing leem/gravam).
-- Pode rodar mais de uma vez. Rodar no Supabase: SQL Editor → colar tudo → Run.
-- =============================================================================

create table if not exists mkt_plantas (
  acao_id         uuid primary key references mkt_acoes(id) on delete cascade,
  dados           jsonb not null default '{}'::jsonb,   -- { salao: {largura, comprimento}, itens: [...] }
  atualizado_em   timestamptz not null default now(),
  atualizado_por  text
);
alter table mkt_plantas enable row level security;

-- Desfazer (se precisar):
-- drop table if exists mkt_plantas;
