-- Reclassificação gerencial de contas antigas (03/12/2026).
-- O Omie não deixa mudar a categoria de contas em meses que a contabilidade já fechou
-- ("período contábil bloqueado por Integração"). Esta tabela guarda a categoria CERTA de cada
-- conta antiga; a Saúde da Empresa (painel-gravado / dre-gerencial) usa ela por cima do Omie.
-- Nada muda no Omie nem na contabilidade. Liga com o lançamento do ListarDRE (que não traz o
-- código da conta) por empresa + data de emissão + valor + parcela + nº da nota + categoria antiga.
-- Escrita e leitura só pelo portal (service role).
create table if not exists public.contas_reclassificacao (
  id bigserial primary key,
  conta_omie text not null check (conta_omie in ('NOVA', 'CASTRO')),
  tipo text not null check (tipo in ('pagar', 'receber')),
  codigo_lancamento bigint not null,
  -- como achar o lançamento no DRE do Omie
  data_emissao date,
  valor numeric(14, 2),
  parcela text,
  numero_doc_fiscal text,
  nome text,
  -- de -> para
  categoria_original text not null,          -- código (ex.: 2.06.97)
  categoria_original_nomes text[] not null,  -- nomes que ela já teve (antes e depois das renomeações)
  categoria_nova text not null,
  categoria_nova_nome text not null,
  dre_tipo text,                             -- linha do DRE da categoria nova, no formato do ListarDRE
  dre_grupo text,                            -- (null nas três = fora do DRE)
  dre_conta text,
  departamento_novo text,                    -- reservado (folha antiga sem setor etc.)
  motivo text,
  origem text not null default 'plano-categorias-2026-12',
  criado_em timestamptz not null default now(),
  unique (conta_omie, tipo, codigo_lancamento)
);
create index if not exists contas_reclassificacao_busca on public.contas_reclassificacao (conta_omie, data_emissao);
alter table public.contas_reclassificacao enable row level security;
revoke all on public.contas_reclassificacao from anon, authenticated;
notify pgrst, 'reload schema';
