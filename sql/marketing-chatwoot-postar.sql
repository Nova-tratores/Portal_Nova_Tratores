-- Postar pelo Chatwoot (04/12/2026). Código: src/lib/marketing/chatwoot/postarPeloChat.ts.
-- Funcionário (contato com a etiqueta "funcionario") manda foto no número do Pós-Vendas e escreve "Postar"; o robô
-- pergunta as redes, a hora e confirma a legenda. Esta tabela guarda em que pé está cada conversa.
create table if not exists mkt_chat_postar (
  conversa_id     bigint primary key,            -- display_id da conversa no Chatwoot
  contato_id      bigint,
  contato_nome    text,
  etapa           text not null default 'fotos' check (etapa in ('fotos', 'redes', 'quando', 'legenda', 'gerando', 'fim')),
  fotos           jsonb not null default '[]'::jsonb,   -- URLs no armazenamento do portal, a última por último
  redes           jsonb not null default '[]'::jsonb,   -- ['instagram','facebook'] (feed)
  stories         jsonb not null default '[]'::jsonb,   -- ['instagram','facebook'] (stories)
  agora           boolean not null default false,
  quando          timestamptz,
  legenda         text,
  titulo          text,
  tipo            text,
  gente_real      boolean,
  post_id         uuid,
  ultima_msg      bigint not null default 0,      -- id da última mensagem tratada (o Chatwoot pode repetir o aviso)
  atualizado_em   timestamptz not null default now()
);

alter table mkt_chat_postar enable row level security;
revoke all on mkt_chat_postar from anon, authenticated;

-- Rollback: drop table if exists mkt_chat_postar;
