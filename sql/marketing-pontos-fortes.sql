-- Biblioteca de pontos fortes de cada máquina + fila de assuntos dos anúncios (07/12/2026).
-- José: "uma biblioteca de pontos fortes de cada máquina, pra anunciar mesmo" · "uma fila pronta, com os assuntos que
-- vai falar". Fonte: folders, fichas técnicas e manuais de serviço que já estão no portal (catalogo-pdfs,
-- catalogo-midia). Cada ponto guarda arquivo + página; o robô só usa ponto APROVADO.

create table if not exists public.mkt_pontos_fortes (
  id            uuid primary key default gen_random_uuid(),
  modelo        text not null unique,                 -- "Mahindra 6075", "Kuhn Accura 1600"
  marca         text,
  tipo          text,                                 -- trator | implemento | retroescavadeira | ...
  -- [{ id, titulo, texto, numero, fonte, pagina, situacao: 'rascunho'|'aprovado'|'fora', origem }]
  pontos        jsonb not null default '[]'::jsonb,
  ideal_para    jsonb not null default '[]'::jsonb,
  numeros       jsonb not null default '{}'::jsonb,   -- potencia_cv, levante_kg, tanque_l, ...
  observacao    text,
  -- termos que ligam ao estoque (descrição do Omie): ex. {"accura 1600"} ou {"kd 132","kdd 150"}
  termos_estoque text[] not null default '{}',
  atualizado_por text,
  atualizado_em  timestamptz not null default now(),
  criado_em      timestamptz not null default now()
);

-- Fila: os próximos assuntos (máquina + ponto forte), na ordem em que vão virar post.
create table if not exists public.mkt_fila_assuntos (
  id          uuid primary key default gen_random_uuid(),
  ordem       integer not null default 0,
  modelo      text not null references public.mkt_pontos_fortes(modelo) on update cascade on delete cascade,
  ponto_id    text not null,                          -- id do ponto dentro de mkt_pontos_fortes.pontos
  formato     text not null default 'story',          -- story | feed
  situacao    text not null default 'na_fila',        -- na_fila | usado | pulado
  post_id     uuid,                                   -- post gerado a partir deste assunto
  criado_por  text,
  criado_em   timestamptz not null default now(),
  usado_em    timestamptz
);
create index if not exists mkt_fila_assuntos_ordem on public.mkt_fila_assuntos (situacao, ordem);

alter table public.mkt_pontos_fortes enable row level security;
alter table public.mkt_fila_assuntos enable row level security;
-- acesso só pelo servidor do portal (service role); sem política para anon/authenticated
