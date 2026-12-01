-- Boletins das fábricas (/boletins, grupo Serviços) — 01/12/2026
-- Arquivo único dos boletins (BPV/BG/BS da Mahindra e das outras marcas do catálogo),
-- lidos do PDF e conferidos antes de publicar, + lista dos tratores de cada campanha de campo.
-- Idempotente. Escrita só pelo servidor (service role) via /api/boletins/*.

create table if not exists public.boletins (
  id uuid primary key default gen_random_uuid(),
  fabrica text not null,                                  -- marca do catálogo (Mahindra, KUHN, Tatu Marchesan…)
  serie text not null default 'OUTRO' check (serie in ('BPV', 'BG', 'BS', 'OUTRO')),
  numero text,                                            -- "BPV 009/22"
  data_emissao date,
  referencia text not null default '',
  areas text[] not null default '{}',
  modelos text[] not null default '{}',                   -- forma única (6075, 8000S…); '*' = todos
  modelos_texto text,                                     -- como veio no boletim
  tipo text not null default 'procedimento'
    check (tipo in ('campanha_campo', 'procedimento', 'garantia', 'peca', 'comercial', 'treinamento', 'comunicado')),
  exige_acao boolean not null default false,
  acao text,                                              -- o que a Nova precisa fazer (resumo)
  resumo text,
  validade_ate date,
  chassi_corte text,
  chassi_afetados text not null default 'antes' check (chassi_afetados in ('antes', 'depois')),
  chassi_inclusivo boolean not null default true,
  chassi_trecho text,
  pecas text[] not null default '{}',
  texto text,                                             -- texto do PDF
  texto_busca text,                                       -- minúsculo e sem acento (busca)
  arquivo_path text,                                      -- bucket privado "boletins"
  arquivo_nome text,
  anexos jsonb not null default '[]'::jsonb,              -- [{nome, path, tipo}]
  complementa_id uuid references public.boletins(id) on delete set null,
  status text not null default 'rascunho' check (status in ('rascunho', 'publicado', 'arquivado')),
  origem text not null default 'manual',                  -- manual | importacao
  criado_por uuid,
  criado_por_nome text,
  criado_em timestamptz not null default now(),
  publicado_por uuid,
  publicado_por_nome text,
  publicado_em timestamptz,
  atualizado_em timestamptz not null default now()
);

create unique index if not exists boletins_numero_uk
  on public.boletins (lower(fabrica), numero) where numero is not null and status <> 'arquivado';
create index if not exists boletins_status_data_idx on public.boletins (status, data_emissao desc);

-- Tratores de cada campanha: a lista vem do controle de revisões (tabela tratores) na hora;
-- aqui fica só o que alguém marcou (feito / não se aplica).
create table if not exists public.boletins_tratores (
  boletim_id uuid not null references public.boletins(id) on delete cascade,
  chassi text not null,
  status text not null default 'pendente' check (status in ('pendente', 'feito', 'nao_se_aplica')),
  os text,
  obs text,
  atualizado_por uuid,
  atualizado_por_nome text,
  atualizado_em timestamptz not null default now(),
  primary key (boletim_id, chassi)
);

alter table public.boletins enable row level security;
alter table public.boletins_tratores enable row level security;
revoke all on public.boletins, public.boletins_tratores from anon, authenticated;

insert into storage.buckets (id, name, public)
values ('boletins', 'boletins', false)
on conflict (id) do nothing;

notify pgrst, 'reload schema';
