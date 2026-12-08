-- ════════════════════════════════════════════════════════════════════
-- PONTO 05 — Importação do AFD (Portaria 671) enviado pelo RH (Etapa 1.3, 08/12/2026).
-- O servidor lê o arquivo (src/lib/ponto/afd.ts) e manda as batidas para cá em lotes.
--   ponto_importar_afd → grava as batidas novas, casa a pessoa pelo CPF, abre "batida sem dono"
--                        e recalcula os dias tocados. Mandar o mesmo arquivo de novo = 0 novas.
--   ponto_ligar_orfas  → quando o RH completa o CPF, liga as batidas sem dono e recalcula.
-- Regras: D18 (empresa vem do CNPJ do arquivo; pessoa casada só pelo CPF), D19 (sem API ainda,
-- então não há "substituída pela API"). Só o service role executa. Idempotente.
-- ════════════════════════════════════════════════════════════════════

-- Abre a importação (uma linha por arquivo enviado). Os lotes de batidas apontam para ela.
create or replace function public.ponto_importacao_abrir(
  p_empresa text, p_cnpj text, p_nome_arquivo text, p_hash_arquivo text,
  p_de date, p_ate date, p_linhas int, p_usuario uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  if p_empresa not in ('NOVA','CASTRO') then raise exception 'ponto: empresa inválida (%)', p_empresa; end if;
  insert into public.ponto_importacao (empresa_ponto, fonte, nome_arquivo, hash_arquivo, cnpj, periodo, linhas, importado_por)
  values (p_empresa, 'afd', p_nome_arquivo, p_hash_arquivo, p_cnpj,
          case when p_de is not null and p_ate is not null then daterange(p_de, p_ate, '[]') end,
          coalesce(p_linhas, 0), p_usuario)
  returning id into v_id;
  return v_id;
end $$;

-- Um lote de batidas (até 500). Cada item: {nsr, data_hora, cpf, gravado_em, coletor, offline, hash_rep}.
-- Devolve {novas, versoes, repetidas, orfas, cpfs_orfaos[], tocados[{f,d}]}. NÃO recalcula: o fechamento faz isso.
create or replace function public.ponto_importar_afd_lote(p_importacao bigint, p_itens jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  imp public.ponto_importacao;
  it jsonb; v_chave text; v_ts timestamptz; v_ref date; v_cpf text; v_func uuid; v_hash text;
  v_ult_versao int; v_ult_hash text;
  v_novas int := 0; v_versoes int := 0; v_rep int := 0; v_orfas int := 0;
  v_cpfs_orfaos text[] := '{}'; v_tocados jsonb := '[]'::jsonb;
begin
  select * into imp from public.ponto_importacao where id = p_importacao;
  if not found then raise exception 'ponto: importação % não existe', p_importacao; end if;
  if jsonb_typeof(p_itens) is distinct from 'array' then raise exception 'ponto: itens devem ser uma lista'; end if;
  if jsonb_array_length(p_itens) > 500 then raise exception 'ponto: no máximo 500 batidas por lote'; end if;

  for it in select value from jsonb_array_elements(p_itens) loop
    if coalesce(it->>'nsr', '') !~ '^[0-9]{1,9}$' then raise exception 'ponto: NSR inválido (%)', it->>'nsr'; end if;
    v_chave := 'AFD:' || imp.cnpj || ':' || ltrim(it->>'nsr', '0');
    v_ts    := (it->>'data_hora')::timestamptz;
    v_cpf   := nullif(it->>'cpf', '');
    v_hash  := encode(sha256(convert_to(it::text, 'UTF8')), 'hex');

    select m.versao, m.hash into v_ult_versao, v_ult_hash
    from public.ponto_marcacao m
    where m.empresa_ponto = imp.empresa_ponto and m.fonte = 'afd' and m.chave_origem = v_chave
    order by m.versao desc limit 1;

    if v_ult_hash = v_hash then
      v_rep := v_rep + 1;
      continue;
    end if;

    v_ref := public.ponto_data_ref(v_ts);
    v_func := null;
    if v_cpf is not null then
      select p.id into v_func from public.ponto_pessoa p
      where p.cpf = v_cpf
      order by (p.demissao is null or p.demissao >= v_ref) desc, p.atualizado_em desc
      limit 1;
    end if;

    insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, versao, cpf, funcionario_id,
      data_hora, data_ref, coletor, offline, payload, hash, importacao_id)
    values (imp.empresa_ponto, 'afd', v_chave, coalesce(v_ult_versao, 0) + 1, v_cpf, v_func,
      v_ts, v_ref, it->>'coletor', (it->>'offline')::boolean, it, v_hash, imp.id);

    if v_ult_versao is null then v_novas := v_novas + 1; else v_versoes := v_versoes + 1; end if;

    if v_func is null then
      v_orfas := v_orfas + 1;
      if v_cpf is not null and not (v_cpf = any(v_cpfs_orfaos)) then v_cpfs_orfaos := v_cpfs_orfaos || v_cpf; end if;
      insert into public.ponto_excecao (funcionario_id, data, tipo, setor, severidade, dono, detalhe, prazo)
      values (null, v_ref, 'orfa_sem_vinculo', null, 'atencao', 'rh',
              jsonb_build_object('cpf', coalesce(v_cpf, 'sem-cpf-' || v_chave), 'empresa_ponto', imp.empresa_ponto,
                                 'importacao_id', imp.id),
              public.ponto_dias_uteis_apos(v_ref, 2, imp.empresa_ponto))
      on conflict do nothing;
    else
      v_tocados := v_tocados || jsonb_build_object('f', v_func, 'd', v_ref);
    end if;
  end loop;

  update public.ponto_importacao
  set novas = novas + v_novas + v_versoes, repetidas = repetidas + v_rep, orfas = orfas + v_orfas
  where id = imp.id;

  return jsonb_build_object('novas', v_novas, 'versoes', v_versoes, 'repetidas', v_rep, 'orfas', v_orfas,
                            'cpfs_orfaos', to_jsonb(v_cpfs_orfaos), 'tocados', v_tocados);
end $$;

-- Recalcula os dias tocados (pessoa × dia) e o dia seguinte de cada um (interjornada).
-- Só dias com jornada ligada, do início do ponto até hoje. Grava o resumo na importação.
create or replace function public.ponto_importacao_fechar(p_importacao bigint, p_tocados jsonb, p_detalhe jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; r record;
begin
  for r in
    with t as (
      select distinct (e->>'f')::uuid as f, (e->>'d')::date as d from jsonb_array_elements(coalesce(p_tocados, '[]'::jsonb)) e
    ), alvo as (
      select f, d from t
      union
      select t.f, t.d + 1 from t
      where exists (select 1 from public.ponto_dia x where x.funcionario_id = t.f and x.data = t.d + 1)
    )
    select a.f, a.d from alvo a
    where a.d <= public.ponto_hoje()
      and exists (select 1 from public.ponto_jornada_atribuicao j where j.funcionario_id = a.f and j.vigencia @> a.d)
    order by a.d, a.f
  loop
    perform public.ponto_calcular_dia(r.f, r.d);
    v_n := v_n + 1;
  end loop;

  update public.ponto_importacao
  set detalhe = coalesce(detalhe, '{}'::jsonb) || coalesce(p_detalhe, '{}'::jsonb) || jsonb_build_object('dias_recalculados', v_n)
  where id = p_importacao;
  return v_n;
end $$;

-- Batidas sem dono cujo CPF agora existe no espelho: liga à pessoa, resolve o aviso e recalcula.
-- Chamado pelo robô das 05:50 depois de copiar as pessoas, e depois de cada importação.
create or replace function public.ponto_ligar_orfas() returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; v_tocados jsonb;
begin
  with dono as (
    select distinct on (m.id) m.id, p.id as func
    from public.ponto_marcacao m
    join public.ponto_pessoa p on p.cpf = m.cpf
    where m.funcionario_id is null and m.cpf is not null
    order by m.id, (p.demissao is null or p.demissao >= m.data_ref) desc, p.atualizado_em desc
  ), lig as (
    update public.ponto_marcacao m set funcionario_id = dono.func
    from dono where m.id = dono.id
    returning m.funcionario_id, m.data_ref, m.cpf
  ), resolve as (
    update public.ponto_excecao x
    set status = 'resolvida', auto_resolvida = true, resolvido_em = now(), resolucao = 'CPF cadastrado no RH'
    where x.tipo = 'orfa_sem_vinculo' and x.status = 'aberta'
      and exists (select 1 from lig where lig.cpf = x.detalhe->>'cpf' and lig.data_ref = x.data)
    returning 1
  )
  select count(*)::int, coalesce(jsonb_agg(distinct jsonb_build_object('f', funcionario_id, 'd', data_ref)), '[]'::jsonb)
  into v_n, v_tocados
  from lig, (select count(*) from resolve) _r;

  if v_n > 0 then
    perform public.ponto_importacao_fechar(null, v_tocados, null);
  end if;
  return v_n;
end $$;

-- Só o servidor (service role) executa.
revoke execute on function public.ponto_importacao_abrir(text, text, text, text, date, date, int, uuid),
  public.ponto_importar_afd_lote(bigint, jsonb), public.ponto_importacao_fechar(bigint, jsonb, jsonb),
  public.ponto_ligar_orfas()
  from public, anon, authenticated;
grant execute on function public.ponto_importacao_abrir(text, text, text, text, date, date, int, uuid),
  public.ponto_importar_afd_lote(bigint, jsonb), public.ponto_importacao_fechar(bigint, jsonb, jsonb),
  public.ponto_ligar_orfas()
  to service_role;
