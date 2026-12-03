-- =============================================================================
-- Conteúdo, Fase 2 (03/12/2026, guia "Conteúdo e publicar"): botão único "Criar post" + travas de cultura e de luz.
-- Rodar no projeto do portal (citrhumdkfivdzbmayde). Pode rodar de novo sem estragar nada.
--
-- Igual ao resto do Marketing (site_posts, mkt_robo): RLS ligado e nada liberado para anon/authenticated. O navegador
-- nunca lê nem grava direto: tudo passa pelas rotas /api/marketing/* no servidor, que conferem a permissão de
-- Marketing (protegerRota) antes de tocar nas tabelas. A tela acompanha a geração consultando a rota (sem Realtime).
-- =============================================================================

-- 1) Gerações: cada "Criar post" vira uma tarefa que roda em segundo plano (a IA leva 1 a 3 min).
create table if not exists mkt_geracoes (
  id              uuid primary key default gen_random_uuid(),
  origem          text not null check (origem in ('estoque', 'data', 'tema', 'foto')),
  referencia_id   text,                    -- chave da máquina, dia da data do agro, ou nada
  pedido          jsonb not null default '{}'::jsonb,   -- o que a pessoa escolheu no passo 1 (tema, formato, foto...)
  etapa           text not null default 'fila' check (etapa in ('fila', 'foto', 'cena', 'texto', 'conferindo', 'fim')),
  status          text not null default 'fila' check (status in ('fila', 'gerando', 'pronto', 'erro')),
  erro_amigavel   text,
  erro_tecnico    text,
  post_id         uuid,
  created_by      uuid,
  created_by_nome text,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index if not exists mkt_geracoes_quem on mkt_geracoes (created_by, criado_em desc);
create index if not exists mkt_geracoes_status on mkt_geracoes (status) where status in ('fila', 'gerando');
alter table mkt_geracoes enable row level security;
revoke all on mkt_geracoes from anon, authenticated;

-- 2) Culturas da região (Piraju e região). A equipe comercial preenche e confirma; o código não chuta.
create table if not exists mkt_culturas (
  cultura        text primary key,         -- ex.: café, soja, milho, cana, pastagem
  ativo          boolean not null default true,
  confirmado_por text,
  confirmado_em  timestamptz
);
alter table mkt_culturas enable row level security;
revoke all on mkt_culturas from anon, authenticated;

-- 3) Compatibilidade: em que cultura e cenário cada TIPO de máquina trabalha (com exceção por modelo).
--    Sem confirmação (confirmado_em vazio) a engine NÃO gera post daquele tipo.
create table if not exists mkt_compat (
  id                 uuid primary key default gen_random_uuid(),
  tipo               text not null,        -- ex.: "roçadeira", "pulverizador de barra", "plantadeira"
  modelo             text not null default '',   -- vazio = vale para o tipo todo; preenchido = exceção daquele modelo
  culturas_ok        text[] not null default '{}',
  culturas_proibidas text[] not null default '{}',
  cenario            text[] not null default '{}',  -- solo preparado/nu, palhada, cultura em pé (inicial/adulta), entrelinha, pasto, pátio/estrada
  porte_trator       text,
  observacao         text,
  meses              int[] not null default '{}',   -- janela típica de uso (1..12); vazio = o ano todo. Fora dela só AVISA
  sugerido_pela_ia   boolean not null default false,
  confirmado_por     text,
  confirmado_em      timestamptz,
  atualizado_em      timestamptz not null default now(),
  unique (tipo, modelo)
);
alter table mkt_compat enable row level security;
revoke all on mkt_compat from anon, authenticated;

-- 4) Tipo de cada modelo do estoque (a chave é a mesma do card "Máquinas em estoque").
create table if not exists mkt_maquina_tipo (
  chave          text primary key,
  nome           text,
  tipo           text not null,
  confirmado_por text,
  confirmado_em  timestamptz
);
alter table mkt_maquina_tipo enable row level security;
revoke all on mkt_maquina_tipo from anon, authenticated;

-- Conferir: deve mostrar as 4 tabelas.
select table_name from information_schema.tables where table_name in ('mkt_geracoes', 'mkt_culturas', 'mkt_compat', 'mkt_maquina_tipo');
