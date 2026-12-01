-- =====================================================================
-- CT-e (frete) na tela /financeiro/notas — 01/12/2026
-- =====================================================================
-- Caso real: CT-e 64768503 da Rodonaves (CASTRO, recebido 24/11) não aparecia
-- em /financeiro/notas. A tela lê notas_fiscais_docs, cuja entrada vem de
-- notas_entrada (ListarNF da Omie) — e o ListarNF só traz NF-e (modelo 55).
-- Nenhum CT-e estava indexado (em 01/12: 851 recebidos na CASTRO, 1.142 na NOVA).
--
-- Esta migration:
--   1. notas_fiscais_indexar_cte(): indexa os CT-e RECEBIDOS do espelho
--      recebimentos_nfe (chave modelo 57) como tipo 'entrada',
--      origem_tabela 'recebimentos_nfe', n_cod_nf = id_receb.
--      Parte = TRANSPORTADORA (CNPJ da chave → cadastro da Omie); a Omie grava
--      o REMETENTE como fornecedor do CT-e, por isso não usamos fornecedor_razao.
--      Só grava linha que mudou (o espelho tem ~2 mil CT-e; roda a cada 10 min).
--      Nunca sobrescreve uma linha de outra origem (colisão de id).
--      CT-e que deixou de estar recebido (revertido) sai da tela.
--   2. A Omie NÃO entrega PDF/XML de CT-e de terceiros (sondado 01/12:
--      ObterCte não existe; ObterNfe e ConsultarNF não acham pela chave).
--      A linha nasce com tentativas = 8 → o worker não tenta buscar e o selo
--      mostra "sem documento".
--   3. notas_fiscais_categorizar() ganha a categoria 'cte' (CT-e (frete)).
--
-- Depende de sql/notas-fiscais-categoria.sql. Idempotente. Rodar no SQL Editor.
-- Sem ela o código só pula (a RPC falha calada) e a tela segue como antes.
-- =====================================================================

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
      r.emissao_nfe::date                                                     as data_emissao,
      substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 7, 14)               as cnpj,
      r.total_nfe::numeric                                                    as valor,
      coalesce(r.dados_raw->'infoCadastro'->>'cCancelada', 'N') = 'S'         as cancelada,
      r.id_receb::text                                                        as origem_id
    from recebimentos_nfe r
    where length(regexp_replace(coalesce(r.chave_nfe, ''), '\D', '', 'g')) = 44
      and substr(regexp_replace(r.chave_nfe, '\D', '', 'g'), 21, 2) = '57'
      and r.status = 'Recebida'
  ), nomes as (
    -- uma leitura do cadastro só (o join por linha relia o cadastro inteiro para cada CT-e)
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

  -- CT-e revertido / apagado do espelho: sai da tela (não há arquivo guardado)
  with del as (
    delete from notas_fiscais_docs d
     where d.origem_tabela = 'recebimentos_nfe'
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
comment on function public.notas_fiscais_indexar_cte() is
  'Indexa os CT-e recebidos (recebimentos_nfe, modelo 57) em notas_fiscais_docs, categoria cte, sem PDF/XML. Só service role.';

-- Tipo da nota: igual a sql/notas-fiscais-categoria.sql + CT-e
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
        when d.tipo = 'entrada' and d.origem_tabela = 'recebimentos_nfe' then 'cte'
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
select notas_fiscais_indexar_cte();

notify pgrst, 'reload schema';

-- Conferência:
-- select conta_omie, count(*), sum(valor) from notas_fiscais_docs where categoria = 'cte' group by 1;
-- select numero, parte_nome, valor from notas_fiscais_docs where chave_nfe like '%064768503%';
