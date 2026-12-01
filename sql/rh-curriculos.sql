-- =====================================================================
-- CURRÍCULOS — banco de candidatos (José, 30/11/2026)
-- Tela: /admin/curriculos. Arquivo do currículo vai no bucket PRIVADO rh-documentos
-- (pasta curriculos/). Campos extras servem para filtrar depois (cidade, CNH, áreas...).
-- Só CRIA a tabela; não mexe em nada que já existe. Pode rodar mais de uma vez.
-- Rodar no Supabase: SQL Editor → colar tudo → Run.
-- =====================================================================

create table if not exists public.rh_curriculos (
  id            bigserial primary key,
  criado_em     timestamptz not null default now(),
  criado_por    text,
  nome          text not null,
  celular       text,                 -- só dígitos com 55 (ex.: 5515999991234), usado no wa.me
  vaga          text not null,        -- vaga em que se candidatou
  cidade        text,
  nascimento    date,
  escolaridade  text,                 -- Fundamental / Médio / Técnico / Superior
  cnh           text,                 -- Não tem / A / B / AB / C / D / E
  areas         text[] not null default '{}', -- experiência: Mecânica, Elétrica, Vendas...
  anos_experiencia int,
  pretensao     numeric(10,2),        -- pretensão salarial em R$
  disponivel_imediato boolean,
  status        text not null default 'novo',
  observacao    text,
  arquivo_path  text,                 -- caminho no bucket rh-documentos
  arquivo_nome  text,
  constraint rh_curriculos_status_chk check (status in ('novo', 'analise', 'entrevista', 'contratado', 'descartado'))
);

create index if not exists rh_curriculos_vaga_idx on public.rh_curriculos (vaga);
create index if not exists rh_curriculos_criado_idx on public.rh_curriculos (criado_em desc);

-- Ninguém lê direto do navegador: tudo passa pela rota /api/admin/curriculos (só Admin).
alter table public.rh_curriculos enable row level security;

-- Desfazer (se precisar):
-- drop table if exists public.rh_curriculos;
