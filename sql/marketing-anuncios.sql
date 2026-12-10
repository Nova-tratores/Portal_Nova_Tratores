-- =============================================================================
-- Anúncios das máquinas (Marketing › Anúncios) — Fase 1 (10/12/2026)
--
-- O que guarda: em quais canais cada máquina do estoque está anunciada, por quem, em qual conta,
-- o preço anunciado (com histórico), a ficha e as fotos do usado, e a configuração (canais, meta, pessoas).
-- A máquina NÃO é entidade nova: vem do estoque real (empresa_painel área 'maquinas'). Aqui fica só um
-- retrato dela (mkt_anuncio_maquinas) para saber que ela SAIU do estoque (= vendida) e guardar preço/ficha.
--
-- Status do anúncio "Pendente de remoção" é CALCULADO na leitura (máquina vendida + anúncio ativo):
-- venda desfeita volta sozinha. O robô 'marketing-anuncios-vendidas' só avisa no sino.
--
-- RLS ligada e SEM policy (anon/authenticated leem nada): tudo passa por /api/marketing/anuncios/*.
-- Idempotente: pode rodar de novo.
-- =============================================================================

-- ── Canais (lista editável) ──────────────────────────────────────────────────
create table if not exists mkt_anuncio_canais (
  id            text primary key,
  nome          text not null,
  tipo          text not null default 'gratuito' check (tipo in ('gratuito', 'pago', 'grupo')),
  renovar_dias  int  not null default 7 check (renovar_dias between 1 and 365),
  confere_link  boolean not null default false,
  automatico    boolean not null default false,
  ativo         boolean not null default true,
  ordem         int not null default 100,
  criado_por    text,
  criado_em     timestamptz not null default now()
);

insert into mkt_anuncio_canais (id, nome, tipo, renovar_dias, confere_link, automatico, ordem) values
  ('olx',            'OLX',                             'gratuito', 15, true,  false, 10),
  ('mercadolivre',   'Mercado Livre',                   'pago',     30, true,  false, 20),
  ('fb-marketplace', 'Facebook Marketplace',            'gratuito',  7, false, false, 30),
  ('wa-status',      'WhatsApp · status',               'gratuito',  3, false, false, 60),
  ('wa-grupos',      'WhatsApp · grupos de clientes',   'grupo',     7, false, false, 70),
  ('marketing',      'Instagram/Facebook (Marketing)',  'gratuito', 30, false, true,  90)
on conflict (id) do nothing;

-- ── Configuração (uma linha só) ──────────────────────────────────────────────
create table if not exists mkt_anuncio_config (
  id                    int primary key default 1 check (id = 1),
  -- canais obrigatórios por tipo de máquina: {"trator":[...],"implemento":[...],"usado":[...]}
  meta                  jsonb not null default '{"trator":["olx","mercadolivre","fb-marketplace","wa-status"],"implemento":["olx","fb-marketplace","wa-status"],"usado":["olx","mercadolivre","fb-marketplace","wa-status"]}',
  dias_sem_divulgacao   int not null default 3,
  dias_reserva_longa    int not null default 7,
  -- remoção parada há mais que isto → avisa as pessoas de avisar_remocao
  dias_escalar_remocao  int not null default 1,
  avisar_remocao        uuid[] not null default '{}',
  -- quem faz a ficha e as fotos do usado
  responsavel_usado_id  uuid,
  atualizado_por        text,
  atualizado_em         timestamptz not null default now()
);
insert into mkt_anuncio_config (id) values (1) on conflict (id) do nothing;

-- ── Retrato da máquina (preço, ficha, quando saiu do estoque) ─────────────────
-- id = o mesmo da tela: 'm:<CHAVE DO MODELO>' (novo/implemento) ou 'u:<conta>:<código>' (usado)
create table if not exists mkt_anuncio_maquinas (
  id            text primary key,
  nome          text not null,
  tipo          text not null check (tipo in ('trator', 'implemento', 'usado')),
  descricao     text,
  empresas      text[] not null default '{}',
  codigos       text[] not null default '{}',
  foto          text,
  preco         numeric(14, 2),
  preco_em      timestamptz,
  preco_por     text,
  -- usado: {"ano":..,"horimetro":..,"estado":..,"pneus":..,"opcionais":..,"observacoes":..}
  ficha         jsonb,
  ficha_por     text,
  ficha_em      timestamptz,
  visto_em      timestamptz not null default now(),   -- última vez no estoque
  saiu_em       timestamptz,                          -- saiu do estoque (null = está no estoque)
  criado_em     timestamptz not null default now()
);

create table if not exists mkt_anuncio_precos (
  id          bigserial primary key,
  maquina_id  text not null references mkt_anuncio_maquinas(id) on delete cascade,
  de          numeric(14, 2),
  para        numeric(14, 2),
  por_id      uuid,
  por_nome    text,
  em          timestamptz not null default now()
);
create index if not exists mkt_anuncio_precos_maquina on mkt_anuncio_precos (maquina_id, em desc);

-- Fotos do roteiro do usado (posição 0..6 = Frente, Traseira, Lateral esq., Lateral dir., Painel, Pneus, Motor)
create table if not exists mkt_anuncio_fotos (
  id          uuid primary key default gen_random_uuid(),
  maquina_id  text not null references mkt_anuncio_maquinas(id) on delete cascade,
  posicao     int not null check (posicao between 0 and 19),
  caminho     text not null,
  por_nome    text,
  em          timestamptz not null default now(),
  unique (maquina_id, posicao)
);

-- ── Anúncios ─────────────────────────────────────────────────────────────────
create sequence if not exists mkt_anuncios_codigo_seq start 101;

create table if not exists mkt_anuncios (
  id                  uuid primary key default gen_random_uuid(),
  codigo              text not null unique default ('A' || nextval('mkt_anuncios_codigo_seq')),
  maquina_id          text not null references mkt_anuncio_maquinas(id),
  canal_id            text not null references mkt_anuncio_canais(id),
  link                text,
  conta               text not null default 'Conta da Nova',
  dono_id             uuid,
  dono_nome           text,
  publicado_em        date not null default (now() at time zone 'America/Sao_Paulo')::date,
  renovado_em         date,
  preco               numeric(14, 2),
  custo               numeric(14, 2),
  pago_ate            date,
  status              text not null default 'ativo' check (status in ('ativo', 'pausado', 'expirado', 'removido')),
  observacao          text,
  motivo_duplicado    text,
  removido_em         timestamptz,
  removido_por        text,
  -- sino da remoção (robô): avisou o dono / avisou as pessoas da configuração
  avisado_remocao_em  timestamptz,
  escalado_em         timestamptz,
  criado_por          text,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);
create index if not exists mkt_anuncios_maquina on mkt_anuncios (maquina_id);
create index if not exists mkt_anuncios_dono on mkt_anuncios (dono_id) where status <> 'removido';

create table if not exists mkt_anuncio_eventos (
  id          bigserial primary key,
  anuncio_id  uuid references mkt_anuncios(id) on delete cascade,
  maquina_id  text,
  acao        text not null,
  detalhe     text,
  por_nome    text,
  em          timestamptz not null default now()
);
create index if not exists mkt_anuncio_eventos_maquina on mkt_anuncio_eventos (maquina_id, em desc);

-- ── Segurança: só o servidor (service role) ──────────────────────────────────
alter table mkt_anuncio_canais   enable row level security;
alter table mkt_anuncio_config   enable row level security;
alter table mkt_anuncio_maquinas enable row level security;
alter table mkt_anuncio_precos   enable row level security;
alter table mkt_anuncio_fotos    enable row level security;
alter table mkt_anuncios         enable row level security;
alter table mkt_anuncio_eventos  enable row level security;
revoke all on mkt_anuncio_canais, mkt_anuncio_config, mkt_anuncio_maquinas, mkt_anuncio_precos,
  mkt_anuncio_fotos, mkt_anuncios, mkt_anuncio_eventos from anon, authenticated;

-- Fotos do usado: bucket PRIVADO (a tela usa URL assinada)
insert into storage.buckets (id, name, public)
values ('anuncios-fotos', 'anuncios-fotos', false)
on conflict (id) do update set public = false;

-- ── Robô: avisa no sino o anúncio de máquina vendida (30 min, seg–sáb 07–20h) ─
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('marketing-anuncios-vendidas', 'marketing-anuncios-vendidas', 'Anúncios: máquina vendida', 'Marketing',
   'Guarda o retrato das máquinas do estoque, marca as que saíram e avisa no sino o dono do anúncio que precisa sair do ar (depois de 1 dia, as pessoas da configuração).',
   'intervalo', null, 30, '07:00', '20:00', '{1,2,3,4,5,6}', '{}', 'rapido', false, null, 5, true)
on conflict (chave) do nothing;

notify pgrst, 'reload schema';
