-- Movimentação de TODO produto no nosso banco, por PERÍODO (04/12/2026).
--
-- A Omie tem ListarMovimentoEstoque (/estoque/consulta/): todos os produtos de um período,
-- páginas de 100, com idMov (id estável), ids da nota/pedido/item, saldo e CMC depois do
-- movimento. ⚠️ Ela corta a janela em ~2 meses SEM AVISAR → o portal sempre pede mês a mês.
-- A sync passa a "baixar o mês da conta e substituir" (estoque_mov_substituir_janela),
-- em vez de uma chamada por produto. As linhas antigas (chave = hash do conteúdo) são
-- trocadas pelas novas (chave = '<conta>:<idMov>') na 1ª passada de cada mês.
--
-- Idempotente. Sem ela: o código novo não grava (avisa "falta aplicar") e a tela segue
-- lendo o que já existe / ao vivo.

alter table public.estoque_movimentos
  add column if not exists id_mov         bigint,
  add column if not exists codigo_local   bigint,
  add column if not exists num_pedido     text,
  add column if not exists id_doc         bigint,
  add column if not exists id_pedido      bigint,
  add column if not exists id_item        bigint,
  add column if not exists id_recebimento bigint,
  add column if not exists id_ajuste      bigint,
  add column if not exists devolucao      boolean not null default false,
  add column if not exists entrada_cmc    numeric,
  add column if not exists operacao       text,
  add column if not exists raw            jsonb;

create index if not exists idx_estoque_movimentos_produto_data
  on public.estoque_movimentos (conta_omie, codigo_produto, data);
create index if not exists idx_estoque_movimentos_conta_data
  on public.estoque_movimentos (conta_omie, data);

-- Estado da sync por conta.
create table if not exists public.estoque_movimentos_estado (
  conta_omie        text primary key,          -- minúscula
  recente_em        timestamptz,               -- última janela curta (dias recentes) aplicada
  noite_em          timestamptz,               -- última passada de 120 dias
  completo_inicio   timestamptz,               -- início da passada completa em curso
  completo_mes      date,                      -- último mês (1º dia) já refeito nesta passada
  completo_em       timestamptz,               -- fim da última passada completa
  ultimo_erro       text,
  suspeitas         jsonb not null default '[]'::jsonb,  -- janelas recusadas pela trava
  atualizado_em     timestamptz not null default now()
);
alter table public.estoque_movimentos_estado enable row level security;
revoke all on public.estoque_movimentos_estado from anon, authenticated;

-- Substitui a janela [p_de, p_ate] da conta pelo que veio da Omie, numa transação.
-- p_linhas: array de objetos com as colunas de estoque_movimentos (mov_hash = '<conta>:<idMov>').
-- 1) upsert só do que mudou; 2) apaga o que estava na janela e não veio;
-- 3) refaz cmc_anterior/efeito dos produtos tocados (CMC da linha anterior do produto+local).
create or replace function public.estoque_mov_substituir_janela(p_conta text, p_de date, p_ate date, p_linhas jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ins int := 0; v_upd int := 0; v_del int := 0; v_prods bigint[];
begin
  perform pg_advisory_xact_lock(hashtext('estoque_mov:' || p_conta));

  create temp table _novos on commit drop as
  select * from jsonb_to_recordset(coalesce(p_linhas, '[]'::jsonb)) as x(
    mov_hash text, id_mov bigint, conta_omie text, codigo_produto bigint, codigo_local bigint,
    familia text, grupo text, data date, ano int, mes int, cod_origem text, des_origem text, num_doc text,
    num_pedido text, id_doc bigint, id_pedido bigint, id_item bigint, id_recebimento bigint, id_ajuste bigint,
    qtde_anterior numeric, qtde_atual numeric, cmc_atual numeric, cmc_anterior numeric,
    qtde_entrada numeric, qtde_saida numeric, entrada_cmc numeric, efeito numeric,
    bucket text, cancelado boolean, devolucao boolean, operacao text, raw jsonb);

  -- segurança: nada fora da janela/conta
  delete from _novos where conta_omie <> p_conta or data < p_de or data > p_ate;

  with up as (
    insert into estoque_movimentos as t (
      mov_hash, id_mov, conta_omie, codigo_produto, codigo_local, familia, grupo, data, ano, mes,
      cod_origem, des_origem, num_doc, num_pedido, id_doc, id_pedido, id_item, id_recebimento, id_ajuste,
      qtde_anterior, qtde_atual, cmc_atual, cmc_anterior, qtde_entrada, qtde_saida, entrada_cmc, efeito,
      bucket, cancelado, devolucao, operacao, raw, sincronizado_em)
    select mov_hash, id_mov, conta_omie, codigo_produto, codigo_local, familia, grupo, data, ano, mes,
      cod_origem, des_origem, num_doc, num_pedido, id_doc, id_pedido, id_item, id_recebimento, id_ajuste,
      qtde_anterior, qtde_atual, cmc_atual, cmc_anterior, qtde_entrada, qtde_saida, entrada_cmc, efeito,
      bucket, coalesce(cancelado, false), coalesce(devolucao, false), operacao, raw, now()
    from _novos
    on conflict (mov_hash) do update set
      codigo_produto = excluded.codigo_produto, codigo_local = excluded.codigo_local,
      familia = excluded.familia, grupo = excluded.grupo, data = excluded.data, ano = excluded.ano, mes = excluded.mes,
      cod_origem = excluded.cod_origem, des_origem = excluded.des_origem, num_doc = excluded.num_doc,
      num_pedido = excluded.num_pedido, id_doc = excluded.id_doc, id_pedido = excluded.id_pedido, id_item = excluded.id_item,
      id_recebimento = excluded.id_recebimento, id_ajuste = excluded.id_ajuste,
      qtde_anterior = excluded.qtde_anterior, qtde_atual = excluded.qtde_atual, cmc_atual = excluded.cmc_atual,
      qtde_entrada = excluded.qtde_entrada, qtde_saida = excluded.qtde_saida, entrada_cmc = excluded.entrada_cmc,
      bucket = excluded.bucket, cancelado = excluded.cancelado, devolucao = excluded.devolucao,
      operacao = excluded.operacao, raw = excluded.raw, sincronizado_em = now()
    where (t.codigo_produto, t.codigo_local, t.familia, t.data, t.cod_origem, t.num_doc, t.num_pedido, t.id_doc,
           t.qtde_anterior, t.qtde_atual, t.cmc_atual, t.qtde_entrada, t.qtde_saida, t.cancelado, t.devolucao)
      is distinct from
          (excluded.codigo_produto, excluded.codigo_local, excluded.familia, excluded.data, excluded.cod_origem, excluded.num_doc,
           excluded.num_pedido, excluded.id_doc, excluded.qtde_anterior, excluded.qtde_atual, excluded.cmc_atual,
           excluded.qtde_entrada, excluded.qtde_saida, excluded.cancelado, excluded.devolucao)
    returning (xmax = 0) as inserido, t.codigo_produto
  )
  select count(*) filter (where inserido), count(*) filter (where not inserido), array_agg(distinct codigo_produto)
    into v_ins, v_upd, v_prods from up;

  with del as (
    delete from estoque_movimentos e
     where e.conta_omie = p_conta and e.data between p_de and p_ate
       and not exists (select 1 from _novos n where n.mov_hash = e.mov_hash)
    returning e.codigo_produto
  )
  select count(*), coalesce(v_prods, '{}') || coalesce(array_agg(distinct codigo_produto), '{}')
    into v_del, v_prods from del;

  -- CMC anterior e efeito: a partir da linha anterior do mesmo produto+local (ordem data, id_mov)
  if v_prods is not null and array_length(v_prods, 1) > 0 then
    with ord as (
      select mov_hash,
             lag(cmc_atual) over (partition by codigo_produto, coalesce(codigo_local, 0)
                                  order by data, id_mov nulls first, mov_hash) as prev
        from estoque_movimentos
       where conta_omie = p_conta and codigo_produto = any(v_prods)
    )
    update estoque_movimentos e
       set cmc_anterior = coalesce(o.prev, e.cmc_atual),
           efeito = e.qtde_atual * e.cmc_atual - e.qtde_anterior * coalesce(o.prev, e.cmc_atual)
      from ord o
     where e.mov_hash = o.mov_hash and e.id_mov is not null and e.data >= p_de
       and (e.cmc_anterior is distinct from coalesce(o.prev, e.cmc_atual)
            or e.efeito is distinct from e.qtde_atual * e.cmc_atual - e.qtde_anterior * coalesce(o.prev, e.cmc_atual));
  end if;

  return jsonb_build_object('inseridos', v_ins, 'atualizados', v_upd, 'apagados', v_del,
                            'recebidos', (select count(*) from _novos));
end $$;

revoke all on function public.estoque_mov_substituir_janela(text, date, date, jsonb) from public, anon, authenticated;
grant execute on function public.estoque_mov_substituir_janela(text, date, date, jsonb) to service_role;

-- Agendador. A antiga (uma chamada por produto) é aposentada.
update agendamentos set ativo = false where chave = 'estoque-sync-movimentos';

insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, intervalo_min, dias_semana, janela_inicio, janela_fim, hora, prioridade, usa_omie, duracao_max_min, ativo) values
  ('estoque-movimentos-recentes', 'estoque-movimentos-recentes', 'Movimentação de estoque (últimos dias)', 'Estoque',
   'Baixa da Omie (ListarMovimentoEstoque) os movimentos dos últimos 3 dias das duas contas e substitui no banco (1–2 páginas por conta).',
   'intervalo', 15, '{1,2,3,4,5,6}', '07:00', '20:30', null, 'rapido', true, 5, true)
on conflict (chave) do nothing;

insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('estoque-movimentos-noite', 'estoque-movimentos-noite', 'Movimentação de estoque (120 dias)', 'Estoque',
   'Refaz os últimos 120 dias, mês a mês: pega lançamento com data antiga, exclusão e CMC recalculado.',
   'diario', '02:00', 'pesado', true, 'omie-pesado', 20, true)
on conflict (chave) do nothing;

insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, dias_semana, prioridade, usa_omie, grupo, duracao_max_min, ativo, parametros) values
  ('estoque-movimentos-completo', 'estoque-movimentos-completo', 'Movimentação de estoque (histórico inteiro)', 'Estoque',
   'Refaz mês a mês desde 11/2022 (todas as contas, todos os produtos). Retomável.',
   'semanal', '03:00', '{0}', 'pesado', true, 'omie-pesado', 60, true, '{"desde":"2022-11-01"}'::jsonb)
on conflict (chave) do nothing;

notify pgrst, 'reload schema';
