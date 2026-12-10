-- =====================================================================
-- Notas "Em recebimento" na tela /financeiro/notas — 10/12/2026
-- =====================================================================
-- Problema: a nota de fornecedor que chegou e ainda não deu entrada só existia em
-- /estoque/recebimentos. Notas (notas_fiscais_docs) recebe as entradas de
-- notas_entrada (ListarNF da Omie), que só devolve entrada CONCLUÍDA. Quem
-- procurava em Notas achava "nenhuma nota" (10/12: 45 NF-e dos últimos 90 dias).
-- Decisão do usuário: quem vê nota de entrada em Notas também vê as em recebimento.
--
-- Esta migration:
--   1. notas_fiscais_indexar_recebimento(): põe em notas_fiscais_docs as NF-e
--      (chave modelo 55) do espelho recebimentos_nfe que estão
--        · "Faturada" (chegou, sem entrada)      → categoria 'em_recebimento'
--        · "Recebida" mas ainda sem a linha de notas_entrada (a cópia da noite
--          ainda não passou)                       → categoria 'entrada'
--      tipo 'entrada', origem_tabela 'recebimentos_nfe', n_cod_nf = id_receb.
--      tentativas = 8: o PDF/XML vem pela linha de notas_entrada depois da entrada
--      (o worker não tenta buscar estas). Só grava linha que mudou.
--      Sai quando a nota entra pelo caminho normal (mesma chave vinda de
--      notas_entrada), quando é cancelada ou quando some do espelho.
--   2. notas_fiscais_indexar_cte(): a limpeza passa a mexer SÓ nos CT-e (antes
--      apagava qualquer linha de recebimentos_nfe que não estivesse "Recebida").
--   3. notas_fiscais_categorizar(): 'cte' só para chave modelo 57; as linhas de
--      recebimento NF-e mantêm a categoria que o passo 1 deu.
--
-- emissao_nfe vem em dois formatos no espelho (AAAA-MM-DD e DD/MM/AAAA): as datas são lidas pelos dois.
-- Depende de sql/notas-fiscais-cte.sql. Idempotente. Rodar no SQL Editor.
-- Sem ela o código só pula (a RPC falha calada) e a tela segue como antes.
-- =====================================================================

create or replace function public.notas_fiscais_indexar_recebimento()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ins int := 0;
  v_del int := 0;
begin
  with fonte as (
    select
      upper(r.conta_omie)                                                     as conta,
      r.id_receb::bigint                                                      as n_cod_nf,
      regexp_replace(r.chave_nfe, '\D', '', 'g')                              as chave,
      nullif(ltrim(coalesce(r.numero_nfe, ''), '0'), '')                      as numero,
      nullif(r.serie_nfe, '')                                                 as serie,
      (case when r.emissao_nfe::text ~ '^\d{4}-\d{2}-\d{2}' then substr(r.emissao_nfe::text, 1, 10)::date
            when r.emissao_nfe::text ~ '^\d{2}/\d{2}/\d{4}' then to_date(substr(r.emissao_nfe::text, 1, 10), 'DD/MM/YYYY') end)                                                     as data_emissao,
      coalesce(nullif(r.fornecedor_razao, ''), nullif(r.fornecedor, ''), 'Fornecedor ' || substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 7, 14)) as parte_nome,
      coalesce(nullif(regexp_replace(coalesce(r.fornecedor_cnpj, ''), '\D', '', 'g'), ''), substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 7, 14)) as parte_doc,
      r.total_nfe::numeric                                                    as valor,
      case when r.status = 'Faturada' then 'em_recebimento' else 'entrada' end as categoria,
      case when r.status = 'Faturada'
           then 'Em recebimento: o PDF e o XML ficam guardados depois da entrada'
           else 'Entrada feita: o PDF e o XML chegam com a atualização da noite' end as aviso,
      r.id_receb::text                                                        as origem_id
    from recebimentos_nfe r
    where length(regexp_replace(coalesce(r.chave_nfe, ''), '\D', '', 'g')) = 44
      and substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 21, 2) = '55'
      and r.status in ('Faturada', 'Recebida')
      and (case when r.emissao_nfe::text ~ '^\d{4}-\d{2}-\d{2}' then substr(r.emissao_nfe::text, 1, 10)::date
            when r.emissao_nfe::text ~ '^\d{2}/\d{2}/\d{4}' then to_date(substr(r.emissao_nfe::text, 1, 10), 'DD/MM/YYYY') end) is not null
      -- já entrou pelo caminho normal (notas_entrada): não duplica
      and not exists (
        select 1 from notas_fiscais_docs d
         where d.chave_nfe = regexp_replace(r.chave_nfe, '\D', '', 'g')
           and d.origem_tabela is distinct from 'recebimentos_nfe')
      -- "Recebida" antiga sem linha de notas_entrada (nota fora do ListarNF): não entra
      and (r.status = 'Faturada' or (case when r.emissao_nfe::text ~ '^\d{4}-\d{2}-\d{2}' then substr(r.emissao_nfe::text, 1, 10)::date
            when r.emissao_nfe::text ~ '^\d{2}/\d{2}/\d{4}' then to_date(substr(r.emissao_nfe::text, 1, 10), 'DD/MM/YYYY') end) >= current_date - 60)
  ), ins as (
    insert into notas_fiscais_docs
      (conta_omie, tipo, chave_nfe, n_cod_nf, numero, serie, data_emissao, parte_nome, parte_doc, valor, cancelada,
       origem_tabela, origem_id, tentativas, ultimo_erro, categoria)
    select conta, 'entrada', chave, n_cod_nf, numero, serie, data_emissao, parte_nome, parte_doc, valor, false,
       'recebimentos_nfe', origem_id, 8, aviso, categoria
    from fonte
    on conflict (conta_omie, tipo, n_cod_nf) do update
      set chave_nfe    = excluded.chave_nfe,
          numero       = excluded.numero,
          serie        = excluded.serie,
          data_emissao = excluded.data_emissao,
          parte_nome   = excluded.parte_nome,
          parte_doc    = excluded.parte_doc,
          valor        = excluded.valor,
          categoria    = excluded.categoria,
          ultimo_erro  = excluded.ultimo_erro,
          atualizado_em = now()
      -- nunca sobrescreve linha de outra origem nem um CT-e (colisão de id)
      where notas_fiscais_docs.origem_tabela = 'recebimentos_nfe'
        and notas_fiscais_docs.categoria is distinct from 'cte'
        and (notas_fiscais_docs.chave_nfe, notas_fiscais_docs.numero, notas_fiscais_docs.serie,
             notas_fiscais_docs.data_emissao, notas_fiscais_docs.parte_nome, notas_fiscais_docs.parte_doc,
             notas_fiscais_docs.valor, notas_fiscais_docs.categoria, notas_fiscais_docs.ultimo_erro)
            is distinct from
            (excluded.chave_nfe, excluded.numero, excluded.serie, excluded.data_emissao, excluded.parte_nome,
             excluded.parte_doc, excluded.valor, excluded.categoria, excluded.ultimo_erro)
    returning 1
  ) select count(*) into v_ins from ins;

  -- Sai da tela: entrou pelo caminho normal, foi cancelada/revertida para fora da janela, ou sumiu do espelho
  with del as (
    delete from notas_fiscais_docs d
     where d.origem_tabela = 'recebimentos_nfe'
       and substr(coalesce(d.chave_nfe, ''), 21, 2) = '55'
       and (
         exists (select 1 from notas_fiscais_docs o
                  where o.chave_nfe = d.chave_nfe and o.origem_tabela is distinct from 'recebimentos_nfe')
         or not exists (
           select 1 from recebimentos_nfe r
            where r.id_receb::text = d.origem_id
              and upper(r.conta_omie) = d.conta_omie
              and (r.status = 'Faturada'
                   or (r.status = 'Recebida' and (case when r.emissao_nfe::text ~ '^\d{4}-\d{2}-\d{2}' then substr(r.emissao_nfe::text, 1, 10)::date
            when r.emissao_nfe::text ~ '^\d{2}/\d{2}/\d{4}' then to_date(substr(r.emissao_nfe::text, 1, 10), 'DD/MM/YYYY') end) >= current_date - 60)))
       )
    returning 1
  ) select count(*) into v_del from del;

  return jsonb_build_object('gravadas', v_ins, 'removidas', v_del);
end;
$$;

revoke all on function public.notas_fiscais_indexar_recebimento() from public, anon, authenticated;
grant execute on function public.notas_fiscais_indexar_recebimento() to service_role;
comment on function public.notas_fiscais_indexar_recebimento() is
  'NF-e do Recebimento (recebimentos_nfe, modelo 55) ainda sem linha de notas_entrada → notas_fiscais_docs (em_recebimento/entrada), sem PDF/XML. Só service role.';

-- 2. CT-e: a limpeza só mexe em CT-e (chave modelo 57)
create or replace function public.notas_fiscais_indexar_cte()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ins int := 0;
  v_del int := 0;
begin
  with fonte as (
    select
      upper(r.conta_omie)                                                     as conta,
      r.id_receb::bigint                                                      as n_cod_nf,
      regexp_replace(r.chave_nfe, '\D', '', 'g')                              as chave,
      nullif(ltrim(coalesce(r.numero_nfe, ''), '0'), '')                      as numero,
      nullif(r.serie_nfe, '')                                                 as serie,
      (case when r.emissao_nfe::text ~ '^\d{4}-\d{2}-\d{2}' then substr(r.emissao_nfe::text, 1, 10)::date
            when r.emissao_nfe::text ~ '^\d{2}/\d{2}/\d{4}' then to_date(substr(r.emissao_nfe::text, 1, 10), 'DD/MM/YYYY') end)                                                     as data_emissao,
      substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 7, 14)               as cnpj,
      r.total_nfe::numeric                                                    as valor,
      coalesce(r.dados_raw->'infoCadastro'->>'cCancelada', 'N') = 'S'         as cancelada,
      r.id_receb::text                                                        as origem_id
    from recebimentos_nfe r
    where length(regexp_replace(coalesce(r.chave_nfe, ''), '\D', '', 'g')) = 44
      and substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 21, 2) = '57'
      and r.status = 'Recebida'
  ), nomes as (
    select distinct on (dig) dig, nome
    from (
      select regexp_replace(coalesce(c.cnpj_cpf, ''), '\D', '', 'g') as dig,
             coalesce(nullif(c.razao_social, ''), nullif(c.nome_fantasia, '')) as nome
      from portal_nt_clientes_cadastro_omie c
    ) x
    where nome is not null and dig in (select cnpj from fonte)
    order by dig, nome
  ), com_nome as (
    select f.*, coalesce(n.nome, 'Transportadora ' || f.cnpj) as parte_nome
    from fonte f
    left join nomes n on n.dig = f.cnpj
  ), ins as (
    insert into notas_fiscais_docs
      (conta_omie, tipo, chave_nfe, n_cod_nf, numero, serie, data_emissao, parte_nome, parte_doc, valor, cancelada,
       origem_tabela, origem_id, tentativas, ultimo_erro, categoria)
    select conta, 'entrada', chave, n_cod_nf, numero, serie, data_emissao, parte_nome, cnpj, valor, cancelada,
       'recebimentos_nfe', origem_id, 8, 'CT-e: a Omie não entrega o PDF/XML do CT-e de terceiros', 'cte'
    from com_nome
    on conflict (conta_omie, tipo, n_cod_nf) do update
      set chave_nfe    = excluded.chave_nfe,
          numero       = excluded.numero,
          serie        = excluded.serie,
          data_emissao = excluded.data_emissao,
          parte_nome   = excluded.parte_nome,
          parte_doc    = excluded.parte_doc,
          valor        = excluded.valor,
          cancelada    = excluded.cancelada,
          categoria    = 'cte',
          atualizado_em = now()
      where notas_fiscais_docs.origem_tabela = 'recebimentos_nfe'
        and (notas_fiscais_docs.chave_nfe, notas_fiscais_docs.numero, notas_fiscais_docs.serie,
             notas_fiscais_docs.data_emissao, notas_fiscais_docs.parte_nome, notas_fiscais_docs.parte_doc,
             notas_fiscais_docs.valor, notas_fiscais_docs.cancelada, notas_fiscais_docs.categoria)
            is distinct from
            (excluded.chave_nfe, excluded.numero, excluded.serie, excluded.data_emissao, excluded.parte_nome,
             excluded.parte_doc, excluded.valor, excluded.cancelada, 'cte'::text)
    returning 1
  ) select count(*) into v_ins from ins;

  -- CT-e revertido / apagado do espelho: sai da tela (só CT-e; as NF-e "em recebimento" têm limpeza própria)
  with del as (
    delete from notas_fiscais_docs d
     where d.origem_tabela = 'recebimentos_nfe'
       and substr(coalesce(d.chave_nfe, ''), 21, 2) = '57'
       and not exists (
         select 1 from recebimentos_nfe r
          where r.id_receb::text = d.origem_id
            and upper(r.conta_omie) = d.conta_omie
            and r.status = 'Recebida')
    returning 1
  ) select count(*) into v_del from del;

  return jsonb_build_object('cte', v_ins, 'removidos', v_del);
end;
$$;

revoke all on function public.notas_fiscais_indexar_cte() from public, anon, authenticated;
grant execute on function public.notas_fiscais_indexar_cte() to service_role;

-- 3. Tipo da nota: 'cte' só para CT-e; NF-e do Recebimento mantém a categoria do passo 1
create or replace function notas_fiscais_categorizar(p_desde date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v int := 0;
begin
  with fam as (
    select upper(vi.conta_omie) as conta,
           nullif(ltrim(regexp_replace(coalesce(vi.numero_pedido, ''), '\D', '', 'g'), '0'), '') as num,
           bool_or(coalesce(vi.familia, '') in ('Peças', '', '.Inativo'))     as tem_peca,
           bool_or(coalesce(vi.familia, '') not in ('Peças', '', '.Inativo')) as tem_maquina
    from vendas_itens vi
    group by 1, 2
  ), calc as (
    select d.id,
      case
        when d.tipo = 'saida_servico' then 'nfs'
        when d.tipo = 'entrada' and d.origem_tabela = 'recebimentos_nfe' and substr(coalesce(d.chave_nfe, ''), 21, 2) = '57' then 'cte'
        when d.tipo = 'entrada' and d.origem_tabela = 'recebimentos_nfe' then coalesce(d.categoria, 'em_recebimento')
        when d.tipo = 'entrada' then 'entrada'
        when f.tem_peca and f.tem_maquina then 'nfe_mista'
        when f.tem_maquina then 'nfe_maquinas'
        when f.tem_peca then 'nfe_pecas'
        else 'nfe_outras'
      end as categoria
    from notas_fiscais_docs d
    left join fam f
      on d.tipo = 'saida_produto' and f.conta = upper(d.conta_omie) and f.num = d.pedido_num
    where p_desde is null or d.data_emissao is null or d.data_emissao >= p_desde
  )
  update notas_fiscais_docs d
     set categoria = c.categoria
    from calc c
   where c.id = d.id
     and d.categoria is distinct from c.categoria;
  get diagnostics v = row_count;
  return jsonb_build_object('categorizadas', v);
end;
$$;

revoke all on function notas_fiscais_categorizar(date) from public, anon, authenticated;
grant execute on function notas_fiscais_categorizar(date) to service_role;

-- 1ª carga
select notas_fiscais_indexar_recebimento();

notify pgrst, 'reload schema';

-- Conferência:
-- select conta_omie, categoria, count(*), sum(valor) from notas_fiscais_docs
--  where origem_tabela = 'recebimentos_nfe' group by 1, 2 order by 1, 2;
-- select numero, parte_nome, valor, categoria from notas_fiscais_docs where numero = '3259' and tipo = 'entrada';
