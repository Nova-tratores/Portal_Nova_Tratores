-- ════════════════════════════════════════════════════════════════════
-- PONTO 07 — Ações das telas (Etapas 1.4, 2.1, 2.2 e 2.3; 08/12/2026).
-- Quem pode cada ação é conferido na rota /api/ponto/* (D9: RH, diretoria, líder do setor).
-- Aqui ficam as regras de negócio: termo, competência aberta, sem sobreposição, intervalo ≥ 60,
-- "não a si mesmo", motivo obrigatório. Toda ação recalcula os dias afetados.
-- Auditoria: os triggers de ponto-01 gravam quem fez pelos campos *_por. Só o service role executa.
-- ════════════════════════════════════════════════════════════════════

-- ───── Ajudantes ─────
create or replace function public.ponto_exigir_motivo(p text, p_o_que text default 'o motivo') returns text
language plpgsql immutable set search_path = '' as $$
begin
  if char_length(btrim(coalesce(p, ''))) < 3 then raise exception 'ponto: escreva %', p_o_que; end if;
  return btrim(p);
end $$;

-- Recusa se algum dia de [p_de, p_ate] cai numa competência FECHADA da empresa.
create or replace function public.ponto_exigir_aberta(p_empresa text, p_de date, p_ate date) returns void
language plpgsql stable set search_path = '' as $$
begin
  if exists (select 1 from public.ponto_competencia c where c.empresa_ponto = p_empresa and c.status = 'fechada'
             and c.periodo && daterange(p_de, coalesce(p_ate, p_de), '[]')) then
    raise exception 'ponto: o mês já está fechado. Só o RH altera, reabrindo a competência.';
  end if;
end $$;

-- Recalcula os dias da pessoa (só com jornada, até hoje). Até 400 dias.
create or replace function public.ponto_recalcular_pessoa(p_func uuid, p_de date, p_ate date) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; r record; pes public.ponto_pessoa;
begin
  select * into pes from public.ponto_pessoa where id = p_func;
  if not found then return 0; end if;
  for r in
    select g::date as d from generate_series(greatest(p_de, coalesce(pes.admissao, p_de))::timestamp,
                                             least(coalesce(p_ate, public.ponto_hoje()), public.ponto_hoje(),
                                                   coalesce(pes.demissao, public.ponto_hoje()), p_de + 400)::timestamp,
                                             interval '1 day') g
    where exists (select 1 from public.ponto_jornada_atribuicao a where a.funcionario_id = p_func and a.vigencia @> g::date)
  loop
    perform public.ponto_calcular_dia(p_func, r.d);
    v_n := v_n + 1;
  end loop;
  delete from public.ponto_dia_sujo where funcionario_id = p_func and data between p_de and coalesce(p_ate, public.ponto_hoje());
  return v_n;
end $$;

create or replace function public.ponto_recalcular_empresa(p_empresa text, p_de date, p_ate date) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; r record;
begin
  if coalesce(p_ate, public.ponto_hoje()) - p_de > 93 then raise exception 'ponto: recalcule no máximo 94 dias por vez'; end if;
  for r in select id from public.ponto_pessoa where p_empresa is null or empresa_ponto = p_empresa loop
    v_n := v_n + public.ponto_recalcular_pessoa(r.id, p_de, p_ate);
  end loop;
  return v_n;
end $$;

-- Garante a competência (mês civil) do mês atual e do próximo, nas duas empresas. Chamado pelo robô das 05:50.
create or replace function public.ponto_garantir_competencias() returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; e text; m date;
begin
  foreach e in array array['NOVA','CASTRO'] loop
    foreach m in array array[date_trunc('month', public.ponto_hoje())::date,
                             (date_trunc('month', public.ponto_hoje()) + interval '1 month')::date] loop
      if not exists (select 1 from public.ponto_competencia c where c.empresa_ponto = e and c.periodo @> m) then
        insert into public.ponto_competencia (empresa_ponto, periodo)
        values (e, daterange(m, (m + interval '1 month')::date, '[)'));
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;
  return v_n;
end $$;

-- ═════ Troca de almoço (Etapa 2.1) ═════
create or replace function public.ponto_troca_conceder(
  p_func uuid, p_tipo text, p_de date, p_ate date, p_isodows smallint[], p_minutos int, p_motivo text,
  p_origem text, p_excecao uuid, p_usuario uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  pes public.ponto_pessoa; v_termo uuid; v_ate date; v_vig daterange; v_id uuid; v_motivo text; v_int int;
begin
  v_motivo := public.ponto_exigir_motivo(p_motivo);
  select * into pes from public.ponto_pessoa where id = p_func;
  if not found then raise exception 'ponto: pessoa não encontrada'; end if;
  if pes.portal_user_id is not null and pes.portal_user_id = p_usuario then
    raise exception 'ponto: ninguém concede troca para si mesmo';
  end if;
  if p_tipo not in ('pontual','recorrente','periodo') then raise exception 'ponto: tipo de troca inválido'; end if;
  if p_origem not in ('pedido','retroativa','rh') then raise exception 'ponto: origem inválida'; end if;
  if p_de is null then raise exception 'ponto: informe a data'; end if;
  v_ate := case when p_tipo = 'pontual' then p_de else p_ate end;
  if v_ate is not null and v_ate < p_de then raise exception 'ponto: período invertido'; end if;
  if p_tipo = 'periodo' and v_ate is null then raise exception 'ponto: informe até quando vale'; end if;
  if p_tipo = 'recorrente' and coalesce(cardinality(p_isodows), 0) = 0 then raise exception 'ponto: escolha os dias da semana'; end if;
  if coalesce(p_minutos, 0) not between 1 and 20 then raise exception 'ponto: a troca vai de 1 a 20 minutos'; end if;

  select id into v_termo from public.ponto_termo_aceite where funcionario_id = p_func order by assinado_em desc, created_at desc limit 1;
  if v_termo is null then raise exception 'ponto: sem termo de aceite assinado. O RH precisa anexar o termo antes.'; end if;

  perform public.ponto_exigir_aberta(pes.empresa_ponto, p_de, coalesce(v_ate, p_de));
  v_vig := daterange(p_de, v_ate, '[]');

  -- Sem sobreposição com outra troca aprovada (dias da vigência ∩ dias da semana).
  if exists (
    select 1 from public.ponto_troca t
    cross join lateral generate_series(greatest(lower(t.vigencia), p_de)::timestamp,
                                       least(coalesce(upper(t.vigencia) - 1, p_de + 400), coalesce(v_ate, p_de + 400))::timestamp,
                                       interval '1 day') g
    where t.funcionario_id = p_func and t.status = 'aprovada' and t.vigencia && v_vig
      and (t.isodows is null or extract(isodow from g)::smallint = any(t.isodows))
      and (p_tipo <> 'recorrente' or extract(isodow from g)::smallint = any(p_isodows))
  ) then
    raise exception 'ponto: já existe troca aprovada nesses dias. Revogue ou cancele a outra antes.';
  end if;

  -- O almoço que sobra não pode ficar abaixo de 1h.
  select min(d.intervalo_previsto_min) into v_int
  from public.ponto_jornada_atribuicao a
  join public.ponto_jornada_modelo_dia d on d.modelo_id = a.modelo_id and not d.folga
  where a.funcionario_id = p_func and a.vigencia @> p_de
    and (p_tipo <> 'recorrente' or d.isodow = any(p_isodows));
  if v_int is null then raise exception 'ponto: a pessoa não tem jornada nessa data'; end if;
  if v_int - p_minutos < 60 then
    raise exception 'ponto: o almoço ficaria com % min (mínimo 60)', v_int - p_minutos;
  end if;

  insert into public.ponto_troca (funcionario_id, setor, tipo, vigencia, isodows, minutos, status, origem, motivo,
                                  termo_aceite_id, excecao_id, concedida_por)
  values (p_func, pes.setor, p_tipo, v_vig, case when p_tipo = 'recorrente' then p_isodows end, p_minutos, 'aprovada',
          p_origem, v_motivo, v_termo, p_excecao, p_usuario)
  returning id into v_id;

  perform public.ponto_recalcular_pessoa(p_func, p_de, v_ate);
  return v_id;
end $$;

create or replace function public.ponto_troca_revogar(p_id uuid, p_a_partir date, p_motivo text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.ponto_troca; v_motivo text;
begin
  v_motivo := public.ponto_exigir_motivo(p_motivo);
  select * into t from public.ponto_troca where id = p_id for update;
  if not found or t.status <> 'aprovada' then raise exception 'ponto: só troca aprovada pode ser revogada'; end if;
  if p_a_partir < public.ponto_hoje() then raise exception 'ponto: revogação vale de hoje em diante (o passado fica aprovado)'; end if;
  update public.ponto_troca set status = 'revogada', revogada_por = p_usuario, revogada_em = now(),
         revogada_a_partir = p_a_partir, motivo_revogacao = v_motivo
  where id = p_id;
  perform public.ponto_recalcular_pessoa(t.funcionario_id, p_a_partir, null);
end $$;

create or replace function public.ponto_troca_cancelar(p_id uuid, p_motivo text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.ponto_troca; v_motivo text;
begin
  v_motivo := public.ponto_exigir_motivo(p_motivo);
  select * into t from public.ponto_troca where id = p_id for update;
  if not found or t.status <> 'aprovada' then raise exception 'ponto: só troca aprovada pode ser cancelada'; end if;
  if lower(t.vigencia) <= public.ponto_hoje() then
    raise exception 'ponto: a troca já começou. Use "revogar" (vale de hoje em diante).';
  end if;
  update public.ponto_troca set status = 'cancelada', revogada_por = p_usuario, revogada_em = now(), motivo_revogacao = v_motivo
  where id = p_id;
end $$;

-- Termo de aceite (arquivo no bucket privado ponto-termos, enviado pela rota do RH).
create or replace function public.ponto_termo_registrar(p_func uuid, p_versao text, p_assinado_em date, p_path text, p_usuario uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.ponto_pessoa where id = p_func) then raise exception 'ponto: pessoa não encontrada'; end if;
  if coalesce(btrim(p_path), '') = '' then raise exception 'ponto: anexe o termo assinado'; end if;
  if p_assinado_em is null or p_assinado_em > public.ponto_hoje() then raise exception 'ponto: data de assinatura inválida'; end if;
  insert into public.ponto_termo_aceite (funcionario_id, versao_termo, assinado_em, arquivo_path, registrado_por)
  values (p_func, coalesce(nullif(btrim(p_versao), ''), 'v1'), p_assinado_em, p_path, p_usuario)
  returning id into v_id;
  return v_id;
end $$;

-- ═════ Pendências (Etapa 2.2) ═════
create or replace function public.ponto_excecao_decidir_troca(p_exc uuid, p_decisao text, p_motivo text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.ponto_excecao; pes public.ponto_pessoa; v_motivo text;
begin
  v_motivo := public.ponto_exigir_motivo(p_motivo);
  select * into e from public.ponto_excecao where id = p_exc for update;
  if not found or e.tipo <> 'troca_sem_aprovacao' or e.status <> 'aberta' then
    raise exception 'ponto: essa pendência já foi tratada ou não é de troca';
  end if;
  select * into pes from public.ponto_pessoa where id = e.funcionario_id;
  perform public.ponto_exigir_aberta(pes.empresa_ponto, e.data, e.data);

  if p_decisao = 'aprovar' then
    perform public.ponto_troca_conceder(e.funcionario_id, 'pontual', e.data, e.data, null, 20, v_motivo, 'retroativa', e.id, p_usuario);
    update public.ponto_excecao set status = 'resolvida', auto_resolvida = false, acao = 'troca_retroativa',
           resolvido_por = p_usuario, resolvido_em = now(), resolucao = v_motivo
    where id = p_exc;
  elsif p_decisao = 'nao_autorizar' then
    update public.ponto_excecao set status = 'resolvida', auto_resolvida = false, acao = 'nao_autorizada',
           resolvido_por = p_usuario, resolvido_em = now(), resolucao = v_motivo
    where id = p_exc;
    -- Aviso para o RH tratar no Pontotel (desconto ou advertência, a critério).
    insert into public.ponto_excecao (funcionario_id, data, tipo, setor, severidade, dono, detalhe, prazo)
    values (e.funcionario_id, e.data, 'troca_nao_autorizada', e.setor, 'info', 'rh',
            jsonb_build_object('excecao_id', e.id, 'motivo', v_motivo),
            public.ponto_dias_uteis_apos(public.ponto_hoje(), 2, pes.empresa_ponto))
    on conflict do nothing;
  else
    raise exception 'ponto: decisão inválida';
  end if;
end $$;

create or replace function public.ponto_excecao_resolver(p_exc uuid, p_acao text, p_resolucao text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.ponto_excecao;
begin
  if p_acao not in ('conferido','ajustar_no_pontotel','ocorrencia','pedido_ajuste') then raise exception 'ponto: ação inválida'; end if;
  select * into e from public.ponto_excecao where id = p_exc for update;
  if not found or e.status <> 'aberta' then raise exception 'ponto: essa pendência já foi tratada'; end if;
  update public.ponto_excecao set status = 'resolvida', auto_resolvida = false, acao = p_acao, resolvido_por = p_usuario,
         resolvido_em = now(),
         resolucao = case when p_acao = 'conferido' then public.ponto_exigir_motivo(p_resolucao, 'um comentário')
                          else coalesce(nullif(btrim(p_resolucao), ''), p_acao) end
  where id = p_exc;
end $$;

create or replace function public.ponto_excecao_ignorar(p_exc uuid, p_motivo text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_motivo text;
begin
  v_motivo := public.ponto_exigir_motivo(p_motivo);
  update public.ponto_excecao set status = 'ignorada', auto_resolvida = false, resolvido_por = p_usuario,
         resolvido_em = now(), resolucao = v_motivo
  where id = p_exc and status = 'aberta';
  if not found then raise exception 'ponto: essa pendência já foi tratada'; end if;
end $$;

-- ═════ Pedido de ajuste (o portal pede; o RH faz no Pontotel; a importação resolve) ═════
create or replace function public.ponto_pedido_ajuste_criar(p_func uuid, p_data date, p_tipo text, p_hora timestamptz,
  p_marcacao bigint, p_motivo text, p_usuario uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare pes public.ponto_pessoa; v_id uuid;
begin
  select * into pes from public.ponto_pessoa where id = p_func;
  if not found then raise exception 'ponto: pessoa não encontrada'; end if;
  perform public.ponto_exigir_aberta(pes.empresa_ponto, p_data, p_data);
  if p_tipo in ('incluir','corrigir') and p_hora is null then raise exception 'ponto: informe o horário'; end if;
  if p_tipo in ('corrigir','desconsiderar') and p_marcacao is null then raise exception 'ponto: escolha a batida'; end if;
  insert into public.ponto_pedido_ajuste (funcionario_id, data, setor, tipo, hora_sugerida, marcacao_id, motivo, pedido_por)
  values (p_func, p_data, pes.setor, p_tipo, p_hora, p_marcacao, public.ponto_exigir_motivo(p_motivo), p_usuario)
  returning id into v_id;
  perform public.ponto_calcular_dia(p_func, p_data);
  return v_id;
end $$;

create or replace function public.ponto_pedido_ajuste_decidir(p_id uuid, p_status text, p_resolucao text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.ponto_pedido_ajuste;
begin
  if p_status not in ('feito','recusado','cancelado') then raise exception 'ponto: status inválido'; end if;
  select * into a from public.ponto_pedido_ajuste where id = p_id for update;
  if not found or a.status <> 'aguardando' then raise exception 'ponto: esse pedido já foi tratado'; end if;
  update public.ponto_pedido_ajuste set status = p_status, resolvido_por = p_usuario, resolvido_em = now(),
         resolucao = case when p_status = 'feito' then coalesce(nullif(btrim(p_resolucao), ''), 'Feito no Pontotel')
                          else public.ponto_exigir_motivo(p_resolucao) end
  where id = p_id;
  perform public.ponto_calcular_dia(a.funcionario_id, a.data);
end $$;

-- A importação achou a batida pedida (até 10 min do horário sugerido, importada depois do pedido) → "feito" sozinho.
create or replace function public.ponto_pedidos_conferir(p_func uuid, p_data date) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  update public.ponto_pedido_ajuste a
  set status = 'feito', resolvido_auto = true, resolvido_em = now(), resolucao = 'A batida chegou na importação'
  where a.funcionario_id = p_func and a.data = p_data and a.status = 'aguardando' and a.tipo in ('incluir','corrigir')
    and exists (select 1 from public.ponto_marcacao_vigente m
                where m.funcionario_id = p_func and m.data_ref = p_data and m.importado_em > a.pedido_em
                  and abs(extract(epoch from (m.data_hora - a.hora_sugerida))) <= 600);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Versão nova do fechamento da importação: confere os pedidos de ajuste antes de recalcular.
create or replace function public.ponto_importacao_fechar(p_importacao bigint, p_tocados jsonb, p_detalhe jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; v_ped int := 0; r record;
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
    v_ped := v_ped + public.ponto_pedidos_conferir(r.f, r.d);
    perform public.ponto_calcular_dia(r.f, r.d);
    v_n := v_n + 1;
  end loop;

  update public.ponto_importacao
  set detalhe = coalesce(detalhe, '{}'::jsonb) || coalesce(p_detalhe, '{}'::jsonb)
                || jsonb_build_object('dias_recalculados', v_n, 'pedidos_feitos', v_ped)
  where id = p_importacao;
  return v_n;
end $$;

-- ═════ Configuração do RH (Etapa 1.4) ═════
create or replace function public.ponto_ocorrencia_salvar(p_id uuid, p_func uuid, p_tipo text, p_de date, p_ate date,
  p_minutos int, p_obs text, p_registrada boolean, p_usuario uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare pes public.ponto_pessoa; v_id uuid := p_id; velha public.ponto_ocorrencia;
begin
  select * into pes from public.ponto_pessoa where id = p_func;
  if not found then raise exception 'ponto: pessoa não encontrada'; end if;
  if p_tipo not in ('ferias','atestado','falta_justificada','folga','abono_parcial') then raise exception 'ponto: tipo inválido'; end if;
  if p_de is null or p_ate is null or p_ate < p_de then raise exception 'ponto: período inválido'; end if;
  if p_tipo = 'abono_parcial' and coalesce(p_minutos, 0) <= 0 then raise exception 'ponto: informe os minutos abonados'; end if;
  perform public.ponto_exigir_aberta(pes.empresa_ponto, p_de, p_ate);

  if p_id is null then
    insert into public.ponto_ocorrencia (funcionario_id, setor, tipo, periodo, minutos_abonados, observacao,
                                         registrada_no_pontotel, criado_por)
    values (p_func, pes.setor, p_tipo, daterange(p_de, p_ate, '[]'),
            case when p_tipo = 'abono_parcial' then p_minutos end, nullif(btrim(coalesce(p_obs, '')), ''),
            coalesce(p_registrada, false), p_usuario)
    returning id into v_id;
  else
    select * into velha from public.ponto_ocorrencia where id = p_id for update;
    if not found then raise exception 'ponto: ocorrência não encontrada'; end if;
    perform public.ponto_exigir_aberta(pes.empresa_ponto, lower(velha.periodo), upper(velha.periodo) - 1);
    update public.ponto_ocorrencia set funcionario_id = p_func, tipo = p_tipo, periodo = daterange(p_de, p_ate, '[]'),
           minutos_abonados = case when p_tipo = 'abono_parcial' then p_minutos end,
           observacao = nullif(btrim(coalesce(p_obs, '')), ''), registrada_no_pontotel = coalesce(p_registrada, false),
           criado_por = p_usuario
    where id = p_id;
    perform public.ponto_recalcular_pessoa(velha.funcionario_id, lower(velha.periodo), upper(velha.periodo) - 1);
  end if;
  perform public.ponto_recalcular_pessoa(p_func, p_de, p_ate);
  return v_id;
end $$;

create or replace function public.ponto_ocorrencia_excluir(p_id uuid, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.ponto_ocorrencia; pes public.ponto_pessoa;
begin
  select * into o from public.ponto_ocorrencia where id = p_id;
  if not found then raise exception 'ponto: ocorrência não encontrada'; end if;
  select * into pes from public.ponto_pessoa where id = o.funcionario_id;
  perform public.ponto_exigir_aberta(pes.empresa_ponto, lower(o.periodo), upper(o.periodo) - 1);
  update public.ponto_ocorrencia set criado_por = p_usuario where id = p_id;   -- a auditoria registra quem apagou
  delete from public.ponto_ocorrencia where id = p_id;
  perform public.ponto_recalcular_pessoa(o.funcionario_id, lower(o.periodo), upper(o.periodo) - 1);
end $$;

create or replace function public.ponto_feriado_salvar(p_empresa text, p_data date, p_descricao text, p_tipo text, p_excluir boolean)
returns int language plpgsql security definer set search_path = '' as $$
declare e text;
begin
  foreach e in array case when p_empresa is null then array['NOVA','CASTRO'] else array[p_empresa] end loop
    perform public.ponto_exigir_aberta(e, p_data, p_data);
    if p_excluir then
      delete from public.ponto_feriado where empresa_ponto = e and data = p_data;
    else
      if p_tipo not in ('nacional','estadual','municipal','ponte') then raise exception 'ponto: tipo de feriado inválido'; end if;
      insert into public.ponto_feriado (empresa_ponto, data, descricao, tipo)
      values (e, p_data, public.ponto_exigir_motivo(p_descricao, 'o nome do feriado'), p_tipo)
      on conflict (empresa_ponto, data) do update set descricao = excluded.descricao, tipo = excluded.tipo;
    end if;
  end loop;
  if p_data <= public.ponto_hoje() then
    return public.ponto_recalcular_empresa(p_empresa, p_data, p_data);
  end if;
  return 0;
end $$;

-- Regra com vigência: a partir de p_desde valem os novos valores (o passado continua com os antigos).
create or replace function public.ponto_regra_salvar(p_empresa text, p_desde date, p_valores jsonb, p_conferido_em date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.ponto_regra; v_id uuid; v_fim date;
begin
  perform public.ponto_exigir_aberta(p_empresa, p_desde, public.ponto_hoje());
  select * into r from public.ponto_regra where empresa_ponto = p_empresa and vigencia @> p_desde for update;
  if not found then raise exception 'ponto: não há regra vigente em %', p_desde; end if;
  v_fim := upper(r.vigencia);
  if lower(r.vigencia) = p_desde then
    v_id := r.id;
  else
    update public.ponto_regra set vigencia = daterange(lower(r.vigencia), p_desde, '[)') where id = r.id;
    insert into public.ponto_regra (empresa_ponto, vigencia) values (p_empresa, daterange(p_desde, v_fim, '[)')) returning id into v_id;
  end if;
  update public.ponto_regra set
    tolerancia_marcacao_min  = coalesce((p_valores->>'tolerancia_marcacao_min')::int, r.tolerancia_marcacao_min),
    tolerancia_diaria_min    = coalesce((p_valores->>'tolerancia_diaria_min')::int, r.tolerancia_diaria_min),
    intervalo_minimo_min     = coalesce((p_valores->>'intervalo_minimo_min')::int, r.intervalo_minimo_min),
    intervalo_tolerancia_min = coalesce((p_valores->>'intervalo_tolerancia_min')::int, r.intervalo_tolerancia_min),
    intervalo_maximo_min     = coalesce((p_valores->>'intervalo_maximo_min')::int, r.intervalo_maximo_min),
    interjornada_minima_min  = coalesce((p_valores->>'interjornada_minima_min')::int, r.interjornada_minima_min),
    jornada_maxima_min       = coalesce((p_valores->>'jornada_maxima_min')::int, r.jornada_maxima_min),
    dedup_seg                = coalesce((p_valores->>'dedup_seg')::int, r.dedup_seg),
    excecao_atraso_min       = coalesce((p_valores->>'excecao_atraso_min')::int, r.excecao_atraso_min),
    conferido_pontotel_em    = coalesce(p_conferido_em, r.conferido_pontotel_em)
  where id = v_id;
  if p_desde <= public.ponto_hoje() then
    perform public.ponto_recalcular_empresa(p_empresa, greatest(p_desde, public.ponto_hoje() - 93), null);
  end if;
  return v_id;
end $$;

create or replace function public.ponto_jornada_modelo_salvar(p_id uuid, p_empresa text, p_nome text, p_contrato_min int,
  p_ativo boolean, p_copiar_de uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if coalesce(p_contrato_min, 0) <= 0 then raise exception 'ponto: informe a carga do contrato'; end if;
  if p_id is null then
    insert into public.ponto_jornada_modelo (empresa_ponto, nome, carga_contratual_semanal_min, ativo)
    values (p_empresa, public.ponto_exigir_motivo(p_nome, 'o nome do modelo'), p_contrato_min, coalesce(p_ativo, true))
    returning id into v_id;
    insert into public.ponto_jornada_modelo_dia (modelo_id, isodow, entrada, saida_intervalo, volta_intervalo, saida, folga)
    select v_id, d.isodow, d.entrada, d.saida_intervalo, d.volta_intervalo, d.saida, d.folga
    from public.ponto_jornada_modelo_dia d where d.modelo_id = p_copiar_de;
    if not found then
      insert into public.ponto_jornada_modelo_dia (modelo_id, isodow, folga) select v_id, g, true from generate_series(1, 7) g;
    end if;
  else
    update public.ponto_jornada_modelo set nome = public.ponto_exigir_motivo(p_nome, 'o nome do modelo'),
           carga_contratual_semanal_min = p_contrato_min, ativo = coalesce(p_ativo, ativo)
    where id = p_id;
    perform public.ponto_jornada_recalcular_modelo(p_id);
  end if;
  return v_id;
end $$;

-- Recalcula quem usa o modelo, do início da competência aberta mais antiga até hoje.
create or replace function public.ponto_jornada_recalcular_modelo(p_modelo uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; r record; v_ini date;
begin
  select min(lower(c.periodo)) into v_ini from public.ponto_competencia c
  join public.ponto_jornada_modelo m on m.empresa_ponto = c.empresa_ponto
  where m.id = p_modelo and c.status = 'aberta';
  v_ini := greatest(coalesce(v_ini, public.ponto_hoje()), public.ponto_hoje() - 93);
  for r in select distinct a.funcionario_id from public.ponto_jornada_atribuicao a
           where a.modelo_id = p_modelo and a.vigencia && daterange(v_ini, public.ponto_hoje(), '[]') loop
    v_n := v_n + public.ponto_recalcular_pessoa(r.funcionario_id, v_ini, null);
  end loop;
  return v_n;
end $$;

create or replace function public.ponto_jornada_dia_salvar(p_modelo uuid, p_isodow int, p_entrada time, p_saida_intervalo time,
  p_volta_intervalo time, p_saida time, p_folga boolean)
returns int language plpgsql security definer set search_path = '' as $$
begin
  if p_isodow not between 1 and 7 then raise exception 'ponto: dia da semana inválido'; end if;
  if not coalesce(p_folga, false) and not (p_entrada < p_saida_intervalo and p_saida_intervalo < p_volta_intervalo
                                           and p_volta_intervalo < p_saida) then
    raise exception 'ponto: os horários precisam estar em ordem (entrada < almoço < volta < saída)';
  end if;
  insert into public.ponto_jornada_modelo_dia (modelo_id, isodow, entrada, saida_intervalo, volta_intervalo, saida, folga)
  values (p_modelo, p_isodow,
          case when p_folga then null else p_entrada end, case when p_folga then null else p_saida_intervalo end,
          case when p_folga then null else p_volta_intervalo end, case when p_folga then null else p_saida end,
          coalesce(p_folga, false))
  on conflict (modelo_id, isodow) do update set entrada = excluded.entrada, saida_intervalo = excluded.saida_intervalo,
     volta_intervalo = excluded.volta_intervalo, saida = excluded.saida, folga = excluded.folga;
  return public.ponto_jornada_recalcular_modelo(p_modelo);
end $$;

create or replace function public.ponto_jornada_atribuir(p_func uuid, p_modelo uuid, p_desde date)
returns int language plpgsql security definer set search_path = '' as $$
declare pes public.ponto_pessoa;
begin
  select * into pes from public.ponto_pessoa where id = p_func;
  if not found then raise exception 'ponto: pessoa não encontrada'; end if;
  if not exists (select 1 from public.ponto_jornada_modelo m where m.id = p_modelo and m.empresa_ponto = pes.empresa_ponto) then
    raise exception 'ponto: o modelo é de outra empresa';
  end if;
  perform public.ponto_exigir_aberta(pes.empresa_ponto, p_desde, greatest(p_desde, public.ponto_hoje()));
  delete from public.ponto_jornada_atribuicao where funcionario_id = p_func and lower(vigencia) >= p_desde;
  update public.ponto_jornada_atribuicao set vigencia = daterange(lower(vigencia), p_desde, '[)')
  where funcionario_id = p_func and vigencia @> p_desde;
  insert into public.ponto_jornada_atribuicao (funcionario_id, modelo_id, vigencia) values (p_func, p_modelo, daterange(p_desde, null));
  return public.ponto_recalcular_pessoa(p_func, greatest(p_desde, public.ponto_hoje() - 93), null);
end $$;

-- ═════ Competência (Etapa 2.3) ═════
create or replace function public.ponto_competencia_fechar(p_empresa text, p_mes date, p_usuario uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare v_ini date := date_trunc('month', p_mes)::date; v_fim date; v_n int;
begin
  v_fim := (v_ini + interval '1 month - 1 day')::date;
  if v_fim >= public.ponto_hoje() then raise exception 'ponto: só dá para fechar um mês que já terminou'; end if;
  if not exists (select 1 from public.ponto_competencia where empresa_ponto = p_empresa and periodo @> v_ini) then
    insert into public.ponto_competencia (empresa_ponto, periodo) values (p_empresa, daterange(v_ini, v_fim, '[]'));
  end if;
  -- Recalcula tudo uma última vez antes de congelar.
  perform public.ponto_recalcular_empresa(p_empresa, v_ini, v_fim);
  update public.ponto_competencia set status = 'fechada', fechada_por = p_usuario, fechada_em = now()
  where empresa_ponto = p_empresa and periodo @> v_ini;
  update public.ponto_dia set congelado = true where empresa_ponto = p_empresa and data between v_ini and v_fim;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.ponto_competencia_reabrir(p_empresa text, p_mes date, p_motivo text, p_usuario uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare v_ini date := date_trunc('month', p_mes)::date; v_fim date; v_motivo text;
begin
  v_motivo := public.ponto_exigir_motivo(p_motivo);
  v_fim := (v_ini + interval '1 month - 1 day')::date;
  update public.ponto_competencia set status = 'aberta', fechada_por = null, fechada_em = null
  where empresa_ponto = p_empresa and periodo @> v_ini and status = 'fechada';
  if not found then raise exception 'ponto: esse mês não está fechado'; end if;
  insert into public.ponto_auditoria (tabela, registro_id, acao, depois, user_id)
  values ('ponto_competencia', p_empresa || ':' || v_ini, 'REABRIR', jsonb_build_object('motivo', v_motivo), p_usuario);
  update public.ponto_dia set congelado = false where empresa_ponto = p_empresa and data between v_ini and v_fim;
  return public.ponto_recalcular_empresa(p_empresa, v_ini, v_fim);
end $$;

create or replace function public.ponto_conciliacao_salvar(p_empresa text, p_mes date, p_func uuid, p_trabalhado int,
  p_saldo int, p_obs text, p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ponto_conciliacao (empresa_ponto, mes, funcionario_id, pontotel_trabalhado_min, pontotel_saldo_min,
                                        observacao, registrado_por)
  values (p_empresa, date_trunc('month', p_mes)::date, p_func, p_trabalhado, p_saldo, nullif(btrim(coalesce(p_obs, '')), ''), p_usuario)
  on conflict (empresa_ponto, mes, funcionario_id) do update set
    pontotel_trabalhado_min = excluded.pontotel_trabalhado_min, pontotel_saldo_min = excluded.pontotel_saldo_min,
    observacao = excluded.observacao, registrado_por = excluded.registrado_por, registrado_em = now();
end $$;

-- Só o servidor (service role) executa.
do $$
declare f text;
begin
  foreach f in array array[
    'ponto_exigir_motivo(text, text)', 'ponto_exigir_aberta(text, date, date)',
    'ponto_recalcular_pessoa(uuid, date, date)', 'ponto_recalcular_empresa(text, date, date)', 'ponto_garantir_competencias()',
    'ponto_troca_conceder(uuid, text, date, date, smallint[], int, text, text, uuid, uuid)',
    'ponto_troca_revogar(uuid, date, text, uuid)', 'ponto_troca_cancelar(uuid, text, uuid)',
    'ponto_termo_registrar(uuid, text, date, text, uuid)',
    'ponto_excecao_decidir_troca(uuid, text, text, uuid)', 'ponto_excecao_resolver(uuid, text, text, uuid)',
    'ponto_excecao_ignorar(uuid, text, uuid)',
    'ponto_pedido_ajuste_criar(uuid, date, text, timestamptz, bigint, text, uuid)',
    'ponto_pedido_ajuste_decidir(uuid, text, text, uuid)', 'ponto_pedidos_conferir(uuid, date)',
    'ponto_importacao_fechar(bigint, jsonb, jsonb)',
    'ponto_ocorrencia_salvar(uuid, uuid, text, date, date, int, text, boolean, uuid)', 'ponto_ocorrencia_excluir(uuid, uuid)',
    'ponto_feriado_salvar(text, date, text, text, boolean)', 'ponto_regra_salvar(text, date, jsonb, date)',
    'ponto_jornada_modelo_salvar(uuid, text, text, int, boolean, uuid)', 'ponto_jornada_recalcular_modelo(uuid)',
    'ponto_jornada_dia_salvar(uuid, int, time, time, time, time, boolean)', 'ponto_jornada_atribuir(uuid, uuid, date)',
    'ponto_competencia_fechar(text, date, uuid)', 'ponto_competencia_reabrir(text, date, text, uuid)',
    'ponto_conciliacao_salvar(text, date, uuid, int, int, text, uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Bucket PRIVADO dos termos de aceite (só a rota do RH grava; leitura por link de 5 min).
insert into storage.buckets (id, name, public) values ('ponto-termos', 'ponto-termos', false)
on conflict (id) do nothing;

-- Competência do mês atual e do próximo já nascem (o robô das 05:50 repete todo dia).
select public.ponto_garantir_competencias();
