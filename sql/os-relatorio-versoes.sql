-- VERSÕES DO RELATÓRIO DO TÉCNICO (José, 08/12/2026)
-- O técnico corrige o relatório já enviado mandando uma NOVA VERSÃO pelo app (até 3 por OS, contando o original).
-- A versão nova fica "pendente" até o responsável do setor Pós Vendas (setores.responsavel_id, hoje a Larissa)
-- aprovar ou reprovar no Portal. Aprovada = vira a principal (é copiada para Ordem_Servico_Tecnicos e o PDF vai
-- para Ordem_Servico.ID_Relatorio_Final). Reprovada = fica no histórico como "v2 reprovada". Nada é apagado.
--
-- Quem escreve: só os servidores (app dos mecânicos e Portal, com a chave de serviço).
-- Quem lê: qualquer pessoa logada (o app do técnico mostra as versões da OS dele).

create table if not exists public.os_relatorio_versoes (
  id                 bigserial primary key,
  ordem_servico      text not null,
  versao             smallint not null check (versao between 1 and 3),
  situacao           text not null check (situacao in ('original', 'pendente', 'aprovada', 'reprovada')),
  dados              jsonb not null,             -- o relatório inteiro, nas colunas de Ordem_Servico_Tecnicos
  pdf_url            text,
  o_que_mudou        text,                       -- o técnico explica o que corrigiu (vazio na v1)
  tecnico_nome       text,
  user_id            uuid,
  enviado_em         timestamptz not null default now(),
  decidido_por       uuid,
  decidido_por_nome  text,
  decidido_em        timestamptz,
  motivo_reprovacao  text,
  unique (ordem_servico, versao)
);

-- uma versão esperando aprovação por vez, em cada OS
create unique index if not exists os_relatorio_versoes_uma_pendente
  on public.os_relatorio_versoes (ordem_servico) where situacao = 'pendente';
create index if not exists os_relatorio_versoes_pendentes
  on public.os_relatorio_versoes (enviado_em) where situacao = 'pendente';

alter table public.os_relatorio_versoes enable row level security;
revoke all on public.os_relatorio_versoes from anon;
revoke insert, update, delete on public.os_relatorio_versoes from authenticated;
grant select on public.os_relatorio_versoes to authenticated;
drop policy if exists os_relatorio_versoes_ler on public.os_relatorio_versoes;
create policy os_relatorio_versoes_ler on public.os_relatorio_versoes for select to authenticated using (true);
