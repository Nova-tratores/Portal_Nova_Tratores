-- =============================================================================
-- Inventários programados (03/12/2026) — /ajustes/inventario/programados
--
-- Contagem de produtos e/ou famílias escolhidos (ex.: Máquinas), única ou
-- recorrente, atribuída a uma pessoa, com observação por item e anexos.
-- Aprovação POR ITEM em sequência: chefe do setor (aprovador 1) → responsável
-- pelo sistema (aprovador 2). Só depois o portal corrige o estoque na Omie,
-- aplicando a DIFERENÇA contada sobre o saldo do dia (não "saldo = contado").
--
-- RLS ligado SEM policy + REVOKE: tudo passa pelas rotas /api/ajustes/inventario/*
-- com a service role. O rotativo ABC (inventario_ciclos/_tarefas) não é tocado.
-- Idempotente: pode rodar de novo.
-- =============================================================================

-- Config (uma linha) ----------------------------------------------------------
create table if not exists inv_config (
  id boolean primary key default true check (id),
  responsavel_sistema_id uuid,              -- quem aprova por último e aplica na Omie (Henri)
  prazo_padrao_dias integer not null default 7,
  atualizado_em timestamptz not null default now(),
  atualizado_por text
);
insert into inv_config (id) values (true) on conflict (id) do nothing;

-- Programa = o modelo do inventário --------------------------------------------
create table if not exists inv_programas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) between 3 and 120),
  instrucoes text,
  contas text[] not null default '{NOVA}',
  -- { familias:[{conta,codigo,nome}], produtos:[{conta,codigo_produto,codigo,descricao}], so_com_saldo:bool }
  escopo jsonb not null default '{}'::jsonb,
  responsavel_id uuid not null,
  aprovador1_id uuid not null,
  aprovador2_id uuid not null,
  recorrencia text not null default 'unica'
    check (recorrencia in ('unica','semanal','quinzenal','mensal','trimestral','semestral')),
  proxima_em date,                          -- próxima abertura (null = nada agendado)
  prazo_dias integer not null default 7 check (prazo_dias between 1 and 90),
  ativo boolean not null default true,
  criado_por uuid,
  criado_por_nome text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists inv_programas_proxima_idx on inv_programas (proxima_em) where ativo;

-- Rodada = cada execução do programa ------------------------------------------
create sequence if not exists inv_rodadas_numero_seq;
create table if not exists inv_rodadas (
  id uuid primary key default gen_random_uuid(),
  programa_id uuid not null references inv_programas(id) on delete cascade,
  numero integer not null default nextval('inv_rodadas_numero_seq') unique,
  etapa text not null default 'contando'
    check (etapa in ('contando','com_chefe','com_sistema','aplicando','aplicada','aplicada_parcial','cancelada')),
  -- cópia de quem responde nesta rodada (mudar o programa não mexe na rodada aberta)
  responsavel_id uuid not null,
  aprovador1_id uuid not null,
  aprovador2_id uuid not null,
  aberta_em timestamptz not null default now(),
  prazo date,
  enviada_em timestamptz,
  chefe_em timestamptz,
  chefe_por text,
  sistema_em timestamptz,
  sistema_por text,
  aplicada_em timestamptz,
  aplicando_desde timestamptz,              -- trava contra clique duplo na aplicação
  resultado jsonb,
  cancelada_motivo text,
  lembrete_em timestamptz,                  -- último lembrete do robô (um por dia)
  criado_em timestamptz not null default now()
);
create index if not exists inv_rodadas_programa_idx on inv_rodadas (programa_id, criado_em desc);
create index if not exists inv_rodadas_etapa_idx on inv_rodadas (etapa);
-- uma rodada aberta por programa
create unique index if not exists inv_rodadas_uma_aberta
  on inv_rodadas (programa_id) where etapa in ('contando','com_chefe','com_sistema','aplicando');

-- Itens da rodada --------------------------------------------------------------
create table if not exists inv_rodada_itens (
  id uuid primary key default gen_random_uuid(),
  rodada_id uuid not null references inv_rodadas(id) on delete cascade,
  conta text not null check (conta in ('NOVA','CASTRO')),
  codigo_produto bigint not null,           -- id do produto na Omie
  codigo text,
  descricao text,
  familia text,
  cod_local bigint,                         -- local de estoque (null = o sugerido na hora)
  local_nome text,
  saldo_abertura numeric,                   -- do espelho ao abrir
  cmc numeric,
  saldo_na_contagem numeric,                -- relido AO VIVO na Omie quando contou
  qtd_contada numeric,
  contado_por text,
  contado_em timestamptz,
  observacao text,
  decisao_chefe text check (decisao_chefe in ('aprovado','recusado','recontar')),
  motivo_chefe text,
  decisao_sistema text check (decisao_sistema in ('aprovado','recusado','recontar')),
  motivo_sistema text,
  ajuste_codigo text,                       -- código do ajuste na Omie (aplicado)
  ajuste_erro text,
  aplicado_em timestamptz,
  ordem integer not null default 0,
  unique (rodada_id, conta, codigo_produto)
);
create index if not exists inv_rodada_itens_rodada_idx on inv_rodada_itens (rodada_id, ordem);

-- Anexos (prints, notas, fotos) — bucket privado --------------------------------
create table if not exists inv_anexos (
  id uuid primary key default gen_random_uuid(),
  rodada_id uuid not null references inv_rodadas(id) on delete cascade,
  item_id uuid references inv_rodada_itens(id) on delete cascade,  -- null = anexo geral
  path text not null,
  nome text,
  tipo text,
  tamanho integer,
  enviado_por text,
  enviado_por_id uuid,
  criado_em timestamptz not null default now()
);
create index if not exists inv_anexos_rodada_idx on inv_anexos (rodada_id);

-- Linha do tempo --------------------------------------------------------------
create table if not exists inv_eventos (
  id bigserial primary key,
  rodada_id uuid references inv_rodadas(id) on delete cascade,
  programa_id uuid references inv_programas(id) on delete cascade,
  tipo text not null,
  descricao text,
  detalhes jsonb,
  autor text,
  autor_id uuid,
  criado_em timestamptz not null default now()
);
create index if not exists inv_eventos_rodada_idx on inv_eventos (rodada_id, criado_em);

-- Segurança: só service role ---------------------------------------------------
alter table inv_config enable row level security;
alter table inv_programas enable row level security;
alter table inv_rodadas enable row level security;
alter table inv_rodada_itens enable row level security;
alter table inv_anexos enable row level security;
alter table inv_eventos enable row level security;
revoke all on inv_config, inv_programas, inv_rodadas, inv_rodada_itens, inv_anexos, inv_eventos from anon, authenticated;
revoke all on sequence inv_rodadas_numero_seq from anon, authenticated;

-- Bucket privado dos anexos -----------------------------------------------------
insert into storage.buckets (id, name, public)
values ('inventario-anexos', 'inventario-anexos', false)
on conflict (id) do update set public = false;

-- Robô: abre as rodadas no dia e lembra prazos -----------------------------------
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, intervalo_min, dias_semana, janela_inicio, janela_fim, hora, prioridade, usa_omie, duracao_max_min, ativo) values
  ('inventario-programado', 'inventario-programado', 'Inventários programados', 'Estoque',
   'Abre as rodadas dos inventários programados que vencem hoje (lendo o espelho de produtos), avisa o responsável no sino e lembra contagem atrasada e aprovação parada há 3+ dias.',
   'diario', null, '{1,2,3,4,5,6}', null, null, '06:30', 'rapido', false, 5, true)
on conflict (chave) do nothing;

notify pgrst, 'reload schema';

-- Rollback:
-- delete from agendamentos where chave = 'inventario-programado';
-- drop table inv_eventos, inv_anexos, inv_rodada_itens, inv_rodadas, inv_programas, inv_config;
-- drop sequence inv_rodadas_numero_seq;
