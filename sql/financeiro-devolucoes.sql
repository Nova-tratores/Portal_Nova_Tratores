-- Financeiro › Caixa › Compensar devoluções (08/12/2026)
-- Título de devolução (DEVP a pagar ao cliente / DEVR a receber do fornecedor) compensado com o título da
-- venda/compra original pela conta corrente "Compensação" (baixa pelo valor, sem desconto). Antes o financeiro
-- zerava os dois com desconto de 100%. Regras em src/lib/financeiro/devolucoes.ts.
--
-- Sem esta migration: a tela lista os títulos de devolução (só leitura) e compensar/decidir respondem 503.
-- Rodar no SQL Editor do Supabase. Idempotente.

-- Um caso por título de devolução (nasce quando alguém age nele).
create table if not exists public.fin_devolucao_casos (
  id               bigserial primary key,
  conta_omie       text   not null check (conta_omie in ('NOVA', 'CASTRO')),
  codigo_lancamento bigint not null,                    -- título DEVP/DEVR na Omie
  origem           text   not null check (origem in ('DEVP', 'DEVR')),
  status           text   not null default 'aberto' check (status in ('aberto', 'credito', 'dinheiro', 'compensado', 'ignorado')),
  motivo           text,                                -- por que foi ignorado / observação da decisão
  decidido_por     text,
  decidido_em      timestamptz,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  unique (conta_omie, codigo_lancamento)
);

-- Cada compensação feita (um caso pode ter várias: crédito usado depois numa nova venda/compra).
create table if not exists public.fin_compensacoes (
  id               bigserial primary key,
  caso_id          bigint not null references public.fin_devolucao_casos(id) on delete cascade,
  conta_omie       text   not null,
  data_baixa       date   not null,
  valor            numeric(14, 2) not null,
  conta_corrente   bigint not null,
  -- [{codigo, lado, valor, codigo_baixa, papel: 'devolucao'|'original'}]
  baixas           jsonb  not null default '[]',
  status           text   not null check (status in ('aplicada', 'desfeita', 'incerta', 'erro')),
  erro             text,
  observacao       text,
  feito_por        text,
  criado_em        timestamptz not null default now()
);
create index if not exists fin_compensacoes_caso on public.fin_compensacoes (caso_id);

-- Conta corrente "Compensação" de cada empresa (criada na Omie à mão; o admin informa o código na tela).
create table if not exists public.fin_compensacao_config (
  conta_omie       text primary key check (conta_omie in ('NOVA', 'CASTRO')),
  codigo_conta_corrente bigint not null,
  nome             text,
  atualizado_por   text,
  atualizado_em    timestamptz not null default now()
);

-- Avisos do robô (um por título zerado com desconto).
create table if not exists public.fin_devolucao_alertas (
  conta_omie       text   not null,
  codigo_lancamento bigint not null,
  lado             text   not null,
  data_baixa       date,
  valor            numeric(14, 2),
  desconto         numeric(14, 2),
  avisado_em       timestamptz not null default now(),
  primary key (conta_omie, codigo_lancamento)
);

alter table public.fin_devolucao_casos    enable row level security;
alter table public.fin_compensacoes       enable row level security;
alter table public.fin_compensacao_config enable row level security;
alter table public.fin_devolucao_alertas  enable row level security;
revoke all on public.fin_devolucao_casos, public.fin_compensacoes, public.fin_compensacao_config, public.fin_devolucao_alertas from anon, authenticated;

-- Robô do aviso (tela /agendamentos): a cada 30 min. Sem a tabela agendamentos não roda.
do $$
begin
  if to_regclass('public.agendamentos') is not null then
    insert into public.agendamentos (chave, handler, nome, modulo, descricao, tipo, intervalo_min, prioridade, usa_omie, duracao_max_min, ativo)
    values ('financeiro-devolucoes-vigia', 'financeiro-devolucoes-vigia', 'Devoluções zeradas com desconto', 'Financeiro',
            'Avisa no sino de quem cuida das devoluções quando um título de devolução (ou a venda/compra ligada a ele) é quitado com desconto de 100% em vez de compensado.',
            'intervalo', 30, 'rapido', false, 5, true)
    on conflict (chave) do nothing;
  end if;
end $$;

notify pgrst, 'reload schema';

-- Conferência:
-- select status, count(*) from fin_devolucao_casos group by 1;
-- select * from fin_compensacao_config;
-- Rollback:
-- delete from agendamentos where chave = 'financeiro-devolucoes-vigia';
-- drop table fin_devolucao_alertas, fin_compensacao_config, fin_compensacoes, fin_devolucao_casos;
