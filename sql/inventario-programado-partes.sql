-- Inventário anual em PARTES: cada notebook tem a sua lista (a mesma rodada, contando partes
-- diferentes do depósito). As leituras ficam separadas por parte e só viram a contagem da peça
-- quando o responsável UNIFICA as partes no fim. Depois sai o relatório que cruza NOVA × CASTRO.
-- Só acrescenta tabelas/colunas; sem ela o inventário em dupla segue com a lista única de antes.
-- Rodar no SQL Editor do Supabase.

create table if not exists public.inv_partes (
  id uuid primary key default gen_random_uuid(),
  rodada_id uuid not null references public.inv_rodadas(id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 60),
  conta text check (conta in ('NOVA','CASTRO')),   -- null = as duas empresas
  area text,                                        -- ex.: "Prateleiras A a F"
  pessoa_id uuid,                                   -- quem digita (além do responsável)
  status text not null default 'contando' check (status in ('contando','finalizada')),
  finalizada_em timestamptz,
  finalizada_por text,
  criado_por text,
  criado_em timestamptz not null default now()
);
create index if not exists inv_partes_rodada_idx on public.inv_partes (rodada_id);
create index if not exists inv_partes_pessoa_idx on public.inv_partes (pessoa_id);

-- Uma linha por leitura (só INSERT: dois notebooks nunca escrevem a mesma linha)
create table if not exists public.inv_leituras (
  id bigserial primary key,
  rodada_id uuid not null references public.inv_rodadas(id) on delete cascade,
  parte_id uuid not null references public.inv_partes(id) on delete cascade,
  item_id uuid not null references public.inv_rodada_itens(id) on delete cascade,
  prat text, andar text, caixa text,
  qtd numeric not null check (qtd >= 0),
  saldo_omie numeric,      -- saldo lido na Omie na hora da leitura (null = Omie fora)
  cmc numeric,
  por text,
  por_id uuid,
  em timestamptz not null default now(),
  desfeita_em timestamptz, -- leitura tirada (fica no histórico)
  desfeita_por text
);
create index if not exists inv_leituras_rodada_idx on public.inv_leituras (rodada_id);
create index if not exists inv_leituras_parte_idx on public.inv_leituras (parte_id, em desc);
create index if not exists inv_leituras_item_idx on public.inv_leituras (item_id);

alter table public.inv_rodadas
  add column if not exists unificada_em timestamptz,
  add column if not exists unificada_por text;

alter table public.inv_partes enable row level security;
alter table public.inv_leituras enable row level security;
revoke all on public.inv_partes, public.inv_leituras from anon, authenticated;
revoke all on sequence public.inv_leituras_id_seq from anon, authenticated;

notify pgrst, 'reload schema';
