-- ════════════════════════════════════════════════════════════════════
-- PONTO 06 — Leituras das telas (Etapas 1.4, 1.5, 2 e 3; 08/12/2026).
-- Cada tela chama UMA função que devolve jsonb já agregado (nunca 1.000 linhas cruas).
-- Quem vê o quê é decidido na rota /api/ponto/* (D9): ela passa p_todos (RH/diretoria) ou a
-- lista de setores do líder. Só o service role executa. Idempotente.
-- ════════════════════════════════════════════════════════════════════

-- Escala da pessoa num dia: horários do modelo, folga, feriado, previsto e as cargas da semana.
create or replace function public.ponto_escala_de(p_func uuid, p_data date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'modelo', m.nome,
    'entrada', to_char(d.entrada, 'HH24:MI'), 'saida_intervalo', to_char(d.saida_intervalo, 'HH24:MI'),
    'volta_intervalo', to_char(d.volta_intervalo, 'HH24:MI'), 'saida', to_char(d.saida, 'HH24:MI'),
    'folga', coalesce(d.folga, true) or f.data is not null,
    'feriado', f.descricao,
    'previsto_min', case when f.data is not null then 0 else coalesce(d.carga_prevista_min, 0) end,
    'escala_semanal_min', (select sum(x.carga_prevista_min) from public.ponto_jornada_modelo_dia x where x.modelo_id = m.id),
    'contrato_semanal_min', m.carga_contratual_semanal_min)
  from public.ponto_pessoa p
  join public.ponto_jornada_atribuicao a on a.funcionario_id = p.id and a.vigencia @> p_data
  join public.ponto_jornada_modelo m on m.id = a.modelo_id
  left join public.ponto_jornada_modelo_dia d on d.modelo_id = m.id and d.isodow = extract(isodow from p_data)
  left join public.ponto_feriado f on f.empresa_ponto = p.empresa_ponto and f.data = p_data
  where p.id = p_func
$$;

-- Carimbo "dados de HH:MM": última importação e última batida.
create or replace function public.ponto_rpc_contexto() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'hoje', public.ponto_hoje(),
    'dados_de', (select max(importado_em) from public.ponto_importacao),
    'ultima_batida', (select max(data_hora) from public.ponto_marcacao),
    'divergencia', coalesce((select jsonb_agg(jsonb_build_object('empresa', v.empresa_ponto, 'modelo', v.nome,
        'escala_min', v.carga_escala_semanal_min, 'contrato_min', v.carga_contratual_semanal_min, 'delta_min', v.delta_min)
        order by v.empresa_ponto)
      from public.ponto_v_divergencia_escala v where v.delta_min <> 0), '[]'::jsonb))
$$;

-- Pessoas visíveis num dia (com jornada naquele dia).
create or replace function public.ponto_pessoas_visiveis(p_data date, p_todos boolean, p_setores text[], p_empresa text default null)
returns setof public.ponto_pessoa
language sql stable security definer set search_path = '' as $$
  select p.* from public.ponto_pessoa p
  where (p_todos or p.setor = any(coalesce(p_setores, '{}')))
    and (p_empresa is null or p.empresa_ponto = p_empresa)
    and (p.admissao is null or p.admissao <= p_data)
    and (p.demissao is null or p.demissao >= p_data)
    and exists (select 1 from public.ponto_jornada_atribuicao a where a.funcionario_id = p.id and a.vigencia @> p_data)
$$;

-- ───── Hoje ─────
create or replace function public.ponto_rpc_hoje(p_data date, p_todos boolean, p_setores text[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'data', p_data,
    'agora', now(),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'setor', p.setor, 'empresa', p.empresa_ponto,
        'escala', public.ponto_escala_de(p.id, p_data),
        'status', d.status, 'marcacoes', coalesce(to_jsonb(d.marcacoes), '[]'::jsonb), 'pares', coalesce(d.pares, '[]'::jsonb),
        'slots', d.slots, 'saldo_min', d.saldo_min, 'trabalhado_min', d.trabalhado_min,
        'flags', coalesce(to_jsonb(d.flags), '[]'::jsonb),
        'troca_min', (select t.minutos from public.ponto_troca t where t.id = d.troca_id),
        'ocorrencia', (select o.tipo from public.ponto_ocorrencia o where o.id = d.ocorrencia_id),
        'semana_trabalhado_min', (select sum(x.trabalhado_min)::int from public.ponto_dia x
                                  where x.funcionario_id = p.id and x.data between date_trunc('week', p_data)::date and p_data))
        order by p.setor nulls last, p.nome)
      from public.ponto_pessoas_visiveis(p_data, p_todos, p_setores) p
      left join public.ponto_dia d on d.funcionario_id = p.id and d.data = p_data), '[]'::jsonb))
$$;

-- ───── Semana ─────
create or replace function public.ponto_rpc_semana(p_semana date, p_todos boolean, p_setores text[], p_empresa text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with seg as (select date_trunc('week', p_semana)::date as s)
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'semana', seg.s,
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'setor', p.setor, 'empresa', p.empresa_ponto,
        'dias', (select coalesce(jsonb_agg(jsonb_build_object('data', d.data, 'status', d.status, 'saldo_min', d.saldo_min,
                   'trabalhado_min', d.trabalhado_min, 'previsto_min', d.previsto_min, 'feriado', d.feriado,
                   'flags', to_jsonb(d.flags)) order by d.data), '[]'::jsonb)
                 from public.ponto_dia d where d.funcionario_id = p.id and d.data between seg.s and seg.s + 6),
        'trabalhado_min', v.trabalhado_min, 'previsto_min', v.previsto_min, 'saldo_min', v.saldo_min,
        'dias_pendentes', v.dias_pendentes, 'contrato_proporcional_min', v.contrato_proporcional_min,
        'acima_contrato_min', v.acima_contrato_min, 'projecao_min', v.projecao_min, 'texto_projecao', v.texto_projecao,
        'escala_semanal_min', (public.ponto_escala_de(p.id, seg.s)->>'escala_semanal_min')::int,
        'contrato_semanal_min', (public.ponto_escala_de(p.id, seg.s)->>'contrato_semanal_min')::int)
        order by p.setor nulls last, p.nome)
      from public.ponto_pessoa p
      left join public.ponto_v_semana v on v.funcionario_id = p.id and v.semana = seg.s
      where (p_todos or p.setor = any(coalesce(p_setores, '{}')))
        and (p_empresa is null or p.empresa_ponto = p_empresa)
        and exists (select 1 from public.ponto_dia d where d.funcionario_id = p.id and d.data between seg.s and seg.s + 6)
    ), '[]'::jsonb))
  from seg
$$;

-- ───── Gaveta do Dia ─────
create or replace function public.ponto_rpc_dia(p_func uuid, p_data date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'pessoa', jsonb_build_object('id', p.id, 'nome', p.nome, 'setor', p.setor, 'empresa', p.empresa_ponto),
    'data', p_data,
    'escala', public.ponto_escala_de(p.id, p_data),
    'dia', (select to_jsonb(d) - 'hash_entrada' from public.ponto_dia d where d.funcionario_id = p.id and d.data = p_data),
    'batidas', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'hora', m.data_hora, 'fonte', m.fonte, 'coletor', m.coletor,
               'offline', m.offline, 'ajustada', m.ajustada, 'justificativa', m.justificativa, 'versao', m.versao,
               'desconsiderada', m.desconsiderada, 'motivo', m.motivo_desconsideracao) order by m.data_hora)
      from (select distinct on (x.empresa_ponto, x.fonte, x.chave_origem) x.*
            from public.ponto_marcacao x where x.funcionario_id = p.id and x.data_ref = p_data
            order by x.empresa_ponto, x.fonte, x.chave_origem, x.versao desc) m), '[]'::jsonb),
    'excecoes', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'tipo', e.tipo, 'severidade', e.severidade, 'dono', e.dono,
               'status', e.status, 'acao', e.acao, 'resolucao', e.resolucao, 'prazo', e.prazo, 'detalhe', e.detalhe,
               'auto', e.auto_resolvida) order by e.created_at)
      from public.ponto_excecao e where e.funcionario_id = p.id and e.data = p_data), '[]'::jsonb),
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'hora', a.hora_sugerida, 'motivo', a.motivo,
               'status', a.status, 'resolucao', a.resolucao, 'pedido_em', a.pedido_em,
               'pedido_por', (select u.nome from public.financeiro_usu u where u.id = a.pedido_por)) order by a.pedido_em)
      from public.ponto_pedido_ajuste a where a.funcionario_id = p.id and a.data = p_data), '[]'::jsonb),
    'troca', (select jsonb_build_object('id', t.id, 'minutos', t.minutos, 'tipo', t.tipo, 'origem', t.origem, 'motivo', t.motivo)
              from public.ponto_dia d join public.ponto_troca t on t.id = d.troca_id
              where d.funcionario_id = p.id and d.data = p_data),
    'ocorrencia', (select jsonb_build_object('id', o.id, 'tipo', o.tipo, 'minutos_abonados', o.minutos_abonados,
                     'observacao', o.observacao, 'registrada_no_pontotel', o.registrada_no_pontotel)
                   from public.ponto_ocorrencia o where o.funcionario_id = p.id and o.periodo @> p_data
                   order by o.criado_em desc limit 1),
    'competencia_fechada', exists (select 1 from public.ponto_competencia c
                                   where c.empresa_ponto = p.empresa_ponto and c.periodo @> p_data and c.status = 'fechada'))
  from public.ponto_pessoa p where p.id = p_func
$$;

-- ───── Mês (heatmap) ─────
create or replace function public.ponto_rpc_heatmap(p_de date, p_ate date, p_todos boolean, p_setores text[], p_empresa text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_ate < p_de or p_ate - p_de > 92 then raise exception 'ponto: período de até 93 dias'; end if;
  return public.ponto_rpc_contexto() || jsonb_build_object(
    'de', p_de, 'ate', p_ate,
    'feriados', coalesce((select jsonb_agg(distinct f.data) from public.ponto_feriado f
                          where f.data between p_de and p_ate and (p_empresa is null or f.empresa_ponto = p_empresa)), '[]'::jsonb),
    'pessoas', coalesce((
      select jsonb_agg(x.j order by x.setor nulls last, x.nome) from (
        select p.setor, p.nome, jsonb_build_object(
          'id', p.id, 'nome', p.nome, 'setor', p.setor, 'empresa', p.empresa_ponto,
          -- célula: [saldo, status, crítico?]
          'cel', jsonb_object_agg(d.data, jsonb_build_array(d.saldo_min, d.status, d.status = 'critico')),
          'saldo_min', sum(d.saldo_min)::int, 'trabalhado_min', sum(d.trabalhado_min)::int,
          'previsto_min', sum(d.previsto_min)::int,
          'pendentes', count(*) filter (where d.status = 'incompleto')::int,
          'criticos', count(*) filter (where d.status = 'critico')::int) as j
        from public.ponto_pessoa p
        join public.ponto_dia d on d.funcionario_id = p.id and d.data between p_de and p_ate
        where (p_todos or p.setor = any(coalesce(p_setores, '{}')))
          and (p_empresa is null or p.empresa_ponto = p_empresa)
        group by p.id
      ) x), '[]'::jsonb));
end $$;

-- ───── Setores: chegadas e pontualidade ─────
-- Entrada real (1ª batida) × entrada da escala, em minutos do dia (fuso de SP).
create or replace function public.ponto_rpc_chegadas(p_de date, p_ate date, p_todos boolean, p_setores text[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_ate < p_de or p_ate - p_de > 92 then raise exception 'ponto: período de até 93 dias'; end if;
  return (
    with base as (
      select d.funcionario_id, p.nome, coalesce(d.setor, 'Sem setor') as setor, d.data,
             (extract(hour from d.primeira_entrada at time zone 'America/Sao_Paulo') * 60
              + extract(minute from d.primeira_entrada at time zone 'America/Sao_Paulo'))::int as chegou,
             (extract(hour from md.entrada) * 60 + extract(minute from md.entrada))::int as esperado,
             coalesce(r.tolerancia_marcacao_min, 5) as tol
      from public.ponto_dia d
      join public.ponto_pessoa p on p.id = d.funcionario_id
      join public.ponto_jornada_modelo_dia md on md.modelo_id = d.modelo_id and md.isodow = extract(isodow from d.data)
      left join public.ponto_regra r on r.id = d.regra_id
      where d.data between p_de and p_ate and d.primeira_entrada is not null and not md.folga and d.previsto_min > 0
        and (p_todos or d.setor = any(coalesce(p_setores, '{}')))
    )
    select jsonb_build_object(
      'de', p_de, 'ate', p_ate,
      'setores', coalesce((select jsonb_agg(s.j order by s.setor) from (
          select b.setor, jsonb_build_object('setor', b.setor,
            'chegadas', jsonb_agg(b.chegou order by b.chegou),
            'esperado', mode() within group (order by b.esperado),
            'tolerancia', max(b.tol),
            'mediana', (percentile_cont(0.5) within group (order by b.chegou))::int,
            'n', count(*),
            'dentro', count(*) filter (where b.chegou <= b.esperado + b.tol)) as j
          from base b group by b.setor) s), '[]'::jsonb),
      'ranking', coalesce((select jsonb_agg(r.j order by r.pct desc, r.atraso) from (
          select jsonb_build_object('id', b.funcionario_id, 'nome', b.nome, 'setor', b.setor, 'dias', count(*),
                   'pontuais', count(*) filter (where b.chegou <= b.esperado + b.tol),
                   'atraso_min', sum(greatest(0, b.chegou - b.esperado)) filter (where b.chegou > b.esperado + b.tol),
                   'mediana', (percentile_cont(0.5) within group (order by b.chegou))::int) as j,
                 round(100.0 * count(*) filter (where b.chegou <= b.esperado + b.tol) / count(*)) as pct,
                 coalesce(sum(greatest(0, b.chegou - b.esperado)) filter (where b.chegou > b.esperado + b.tol), 0) as atraso
          from base b group by b.funcionario_id, b.nome, b.setor) r), '[]'::jsonb))
  );
end $$;

-- ───── Diretoria / Risco CLT (mês civil) ─────
create or replace function public.ponto_rpc_diretoria(p_mes date, p_empresa text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with per as (
    select date_trunc('month', p_mes)::date as ini, (date_trunc('month', p_mes) + interval '1 month - 1 day')::date as fim,
           (date_trunc('month', p_mes) - interval '1 month')::date as ini_ant,
           (date_trunc('month', p_mes) - interval '1 day')::date as fim_ant
  ),
  dias as (
    select d.*, p.nome, coalesce(m.carga_contratual_semanal_min, 2520) as contrato_sem,
           case when d.data between per.ini and per.fim then 'atual' else 'anterior' end as qual
    from public.ponto_dia d cross join per
    join public.ponto_pessoa p on p.id = d.funcionario_id
    left join public.ponto_jornada_modelo m on m.id = d.modelo_id
    where d.data between per.ini_ant and per.fim and (p_empresa is null or d.empresa_ponto = p_empresa)
  ),
  flags as (
    select f, count(*) filter (where qual = 'atual') as atual, count(*) filter (where qual = 'anterior') as anterior
    from dias, unnest(flags) f
    where f in ('marcacao_impar','sem_marcacao','intervalo_curto','sem_intervalo','interjornada_curta','jornada_acima_10h',
                'trabalho_em_folga','intervalo_reduzido_tolerado','atraso','saida_antecipada','troca_sem_aprovacao','extra_dia')
    group by f
  ),
  pessoa as (
    select funcionario_id, nome, setor, empresa_ponto,
           (coalesce(sum(trabalhado_min), 0) - round(sum(contrato_sem / 5.0) filter (where previsto_min > 0)))::int as acima_contrato_min,
           count(*) filter (where extra_min > 0)::int as dias_extra,
           count(*) filter (where 'intervalo_reduzido_tolerado' = any(flags))::int as intervalos_reduzidos,
           coalesce(sum(atraso_min), 0)::int as atraso_min,
           count(*) filter (where atraso_min > 0)::int as dias_atraso,
           count(*) filter (where status = 'critico')::int as dias_criticos
    from dias where qual = 'atual'
    group by funcionario_id, nome, setor, empresa_ponto
  )
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'mes', (select ini from per),
    'flags', coalesce((select jsonb_object_agg(f, jsonb_build_object('atual', atual, 'anterior', anterior)) from flags), '{}'::jsonb),
    'pessoas', coalesce((select jsonb_agg(to_jsonb(x) order by x.acima_contrato_min desc nulls last) from pessoa x), '[]'::jsonb),
    'empresas', coalesce((select jsonb_agg(jsonb_build_object('empresa', empresa_ponto, 'acima_contrato_min', s) order by empresa_ponto)
                          from (select empresa_ponto, sum(acima_contrato_min)::int s from pessoa group by 1) e), '[]'::jsonb),
    'trocas', jsonb_build_object(
      'aprovadas', (select count(*) from public.ponto_troca t, per
                    where t.status <> 'cancelada' and t.origem <> 'retroativa' and t.concedida_em::date between per.ini and per.fim),
      'retroativas', (select count(*) from public.ponto_troca t, per
                      where t.origem = 'retroativa' and t.concedida_em::date between per.ini and per.fim),
      'nao_autorizadas', (select count(*) from public.ponto_excecao e, per
                          where e.acao = 'nao_autorizada' and e.data between per.ini and per.fim)))
$$;

-- ───── Funcionário ─────
create or replace function public.ponto_rpc_funcionario(p_func uuid, p_mes date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with per as (select date_trunc('month', p_mes)::date as ini, (date_trunc('month', p_mes) + interval '1 month - 1 day')::date as fim)
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'pessoa', jsonb_build_object('id', p.id, 'nome', p.nome, 'setor', p.setor, 'empresa', p.empresa_ponto,
                                 'empresa_contrato', p.empresa_contrato, 'admissao', p.admissao),
    'mes', per.ini,
    'escala', public.ponto_escala_de(p.id, least(public.ponto_hoje(), per.fim)),
    'semana', (select to_jsonb(v) from public.ponto_v_semana v
               where v.funcionario_id = p.id and v.semana = date_trunc('week', least(public.ponto_hoje(), per.fim))::date),
    'dias', coalesce((select jsonb_agg(jsonb_build_object('data', d.data, 'status', d.status, 'saldo_min', d.saldo_min,
               'trabalhado_min', d.trabalhado_min, 'previsto_min', d.previsto_min, 'flags', to_jsonb(d.flags),
               'pares', d.pares, 'marcacoes', to_jsonb(d.marcacoes)) order by d.data)
             from public.ponto_dia d where d.funcionario_id = p.id and d.data between per.ini and per.fim), '[]'::jsonb),
    'trocas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'tipo', t.tipo, 'vigencia', t.vigencia::text,
               'isodows', t.isodows, 'minutos', t.minutos, 'status', t.status, 'origem', t.origem, 'motivo', t.motivo)
               order by t.concedida_em desc)
             from public.ponto_troca t where t.funcionario_id = p.id), '[]'::jsonb),
    'ocorrencias', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'tipo', o.tipo, 'periodo', o.periodo::text,
               'minutos_abonados', o.minutos_abonados, 'observacao', o.observacao) order by lower(o.periodo) desc)
             from public.ponto_ocorrencia o where o.funcionario_id = p.id), '[]'::jsonb),
    'excecoes', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'data', e.data, 'tipo', e.tipo,
               'severidade', e.severidade, 'status', e.status, 'acao', e.acao) order by e.data desc)
             from public.ponto_excecao e where e.funcionario_id = p.id and e.data between per.ini and per.fim), '[]'::jsonb),
    'termo', (select jsonb_build_object('versao', t.versao_termo, 'assinado_em', t.assinado_em)
              from public.ponto_termo_aceite t where t.funcionario_id = p.id order by t.assinado_em desc limit 1))
  from public.ponto_pessoa p cross join per where p.id = p_func
$$;

-- ───── Pendências ─────
create or replace function public.ponto_rpc_pendencias(p_todos boolean, p_setores text[], p_donos text[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'excecoes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'tipo', e.tipo, 'severidade', e.severidade, 'dono', e.dono, 'data', e.data, 'prazo', e.prazo,
        'detalhe', e.detalhe - 'cpf', 'setor', e.setor,
        'pessoa', case when p.id is not null then jsonb_build_object('id', p.id, 'nome', p.nome) end,
        'escala', case when p.id is not null then public.ponto_escala_de(p.id, e.data) end,
        'dia', (select jsonb_build_object('status', d.status, 'marcacoes', to_jsonb(d.marcacoes), 'pares', d.pares,
                  'slots', d.slots, 'saldo_min', d.saldo_min, 'troca_detectada', d.troca_detectada, 'flags', to_jsonb(d.flags))
                from public.ponto_dia d where d.funcionario_id = e.funcionario_id and d.data = e.data))
        order by case e.severidade when 'critica' then 0 when 'atencao' then 1 else 2 end, e.data, p.nome)
      from public.ponto_excecao e
      left join public.ponto_pessoa p on p.id = e.funcionario_id
      where e.status = 'aberta' and e.dono = any(p_donos)
        and (p_todos or e.setor = any(coalesce(p_setores, '{}')))), '[]'::jsonb),
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'data', a.data, 'tipo', a.tipo, 'hora', a.hora_sugerida,
               'motivo', a.motivo, 'pedido_em', a.pedido_em, 'setor', a.setor,
               'pessoa', jsonb_build_object('id', p.id, 'nome', p.nome),
               'pedido_por', (select u.nome from public.financeiro_usu u where u.id = a.pedido_por)) order by a.data, p.nome)
      from public.ponto_pedido_ajuste a join public.ponto_pessoa p on p.id = a.funcionario_id
      where a.status = 'aguardando' and (p_todos or a.setor = any(coalesce(p_setores, '{}')))), '[]'::jsonb),
    'orfas', case when 'rh' = any(p_donos) then coalesce((
      select jsonb_agg(jsonb_build_object('data', e.data, 'empresa', e.detalhe->>'empresa_ponto', 'id', e.id) order by e.data)
      from public.ponto_excecao e where e.tipo = 'orfa_sem_vinculo' and e.status = 'aberta'), '[]'::jsonb) else '[]'::jsonb end)
$$;

-- Quantas pendências abertas (badge do menu).
create or replace function public.ponto_contar_pendencias(p_todos boolean, p_setores text[], p_donos text[])
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.ponto_excecao e
  where e.status = 'aberta' and e.dono = any(p_donos) and e.tipo <> 'orfa_sem_vinculo'
    and (p_todos or e.setor = any(coalesce(p_setores, '{}')))
$$;

-- ───── Trocas ─────
create or replace function public.ponto_rpc_trocas(p_todos boolean, p_setores text[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'trocas', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'pessoa', jsonb_build_object('id', p.id, 'nome', p.nome),
               'setor', t.setor, 'tipo', t.tipo, 'de', lower(t.vigencia),
               'ate', case when upper(t.vigencia) is null then null else upper(t.vigencia) - 1 end,
               'isodows', t.isodows, 'minutos', t.minutos, 'status', t.status, 'origem', t.origem, 'motivo', t.motivo,
               'revogada_a_partir', t.revogada_a_partir, 'concedida_em', t.concedida_em,
               'concedida_por', (select u.nome from public.financeiro_usu u where u.id = t.concedida_por))
               order by t.concedida_em desc)
      from public.ponto_troca t join public.ponto_pessoa p on p.id = t.funcionario_id
      where (p_todos or p.setor = any(coalesce(p_setores, '{}')))
        and (upper(t.vigencia) is null or upper(t.vigencia) > public.ponto_hoje() - 120)), '[]'::jsonb),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'setor', p.setor, 'portal_user_id', p.portal_user_id,
               'termo', (select jsonb_build_object('versao', t.versao_termo, 'assinado_em', t.assinado_em)
                         from public.ponto_termo_aceite t where t.funcionario_id = p.id order by t.assinado_em desc limit 1))
               order by p.nome)
      from public.ponto_pessoas_visiveis(public.ponto_hoje(), p_todos, p_setores) p), '[]'::jsonb))
$$;

-- ───── Competência e conciliação ─────
create table if not exists public.ponto_conciliacao (
  empresa_ponto  text not null check (empresa_ponto in ('NOVA','CASTRO')),
  mes            date not null check (mes = date_trunc('month', mes)::date),
  funcionario_id uuid not null references public.ponto_pessoa(id),
  pontotel_trabalhado_min int,
  pontotel_saldo_min      int,
  observacao     text,
  registrado_por uuid not null,
  registrado_em  timestamptz not null default now(),
  primary key (empresa_ponto, mes, funcionario_id)
);
alter table public.ponto_conciliacao enable row level security;
revoke all on public.ponto_conciliacao from anon, authenticated;
drop trigger if exists ponto_conciliacao_auditar on public.ponto_conciliacao;
create trigger ponto_conciliacao_auditar after insert or update or delete on public.ponto_conciliacao
  for each row execute function public.ponto_tg_auditar();

create or replace function public.ponto_rpc_competencia(p_empresa text, p_mes date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with per as (select date_trunc('month', p_mes)::date as ini, (date_trunc('month', p_mes) + interval '1 month - 1 day')::date as fim)
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'empresa', p_empresa, 'mes', per.ini, 'fim', per.fim,
    'competencia', (select jsonb_build_object('status', c.status, 'fechada_em', c.fechada_em,
                      'fechada_por', (select u.nome from public.financeiro_usu u where u.id = c.fechada_por))
                    from public.ponto_competencia c where c.empresa_ponto = p_empresa and c.periodo @> per.ini),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'setor', p.setor,
               'trabalhado_min', t.trab, 'previsto_min', t.prev, 'saldo_min', t.saldo, 'pendentes', t.pend, 'criticos', t.crit,
               'pontotel_trabalhado_min', c.pontotel_trabalhado_min, 'pontotel_saldo_min', c.pontotel_saldo_min,
               'observacao', c.observacao) order by p.nome)
      from public.ponto_pessoa p
      join (select d.funcionario_id, sum(d.trabalhado_min)::int trab, sum(d.previsto_min)::int prev, sum(d.saldo_min)::int saldo,
                   count(*) filter (where d.status = 'incompleto')::int pend, count(*) filter (where d.status = 'critico')::int crit
            from public.ponto_dia d where d.empresa_ponto = p_empresa and d.data between per.ini and per.fim
            group by d.funcionario_id) t on t.funcionario_id = p.id
      left join public.ponto_conciliacao c on c.empresa_ponto = p_empresa and c.mes = per.ini and c.funcionario_id = p.id), '[]'::jsonb),
    'excecoes_abertas', (select count(*) from public.ponto_excecao e join public.ponto_pessoa p on p.id = e.funcionario_id
                         where e.status = 'aberta' and p.empresa_ponto = p_empresa and e.data between per.ini and per.fim))
  from per
$$;

-- ───── Configuração (RH) ─────
create or replace function public.ponto_rpc_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.ponto_rpc_contexto() || jsonb_build_object(
    'pessoas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'setor', p.setor, 'empresa_contrato', p.empresa_contrato, 'empresa_ponto', p.empresa_ponto,
        'status', p.status, 'admissao', p.admissao, 'demissao', p.demissao, 'tem_cpf', p.cpf is not null,
        'tem_login', p.portal_user_id is not null,
        'modelo', (select jsonb_build_object('id', m.id, 'nome', m.nome, 'desde', lower(a.vigencia))
                   from public.ponto_jornada_atribuicao a join public.ponto_jornada_modelo m on m.id = a.modelo_id
                   where a.funcionario_id = p.id and a.vigencia @> public.ponto_hoje()),
        'termo', exists (select 1 from public.ponto_termo_aceite t where t.funcionario_id = p.id),
        'batidas_30d', (select count(*) from public.ponto_marcacao m where m.funcionario_id = p.id
                        and m.data_ref > public.ponto_hoje() - 30)) order by p.nome)
      from public.ponto_pessoa p), '[]'::jsonb),
    'modelos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'nome', m.nome, 'empresa', m.empresa_ponto, 'contrato_min', m.carga_contratual_semanal_min, 'ativo', m.ativo,
        'pessoas', (select count(*) from public.ponto_jornada_atribuicao a where a.modelo_id = m.id and a.vigencia @> public.ponto_hoje()),
        'dias', (select jsonb_agg(jsonb_build_object('isodow', d.isodow, 'folga', d.folga,
                   'entrada', to_char(d.entrada, 'HH24:MI'), 'saida_intervalo', to_char(d.saida_intervalo, 'HH24:MI'),
                   'volta_intervalo', to_char(d.volta_intervalo, 'HH24:MI'), 'saida', to_char(d.saida, 'HH24:MI'),
                   'carga_min', d.carga_prevista_min) order by d.isodow)
                 from public.ponto_jornada_modelo_dia d where d.modelo_id = m.id)) order by m.empresa_ponto, m.nome)
      from public.ponto_jornada_modelo m), '[]'::jsonb),
    'regras', coalesce((select jsonb_agg((to_jsonb(r) - 'corte_virada') || jsonb_build_object(
        'de', lower(r.vigencia), 'ate', case when upper(r.vigencia) is null then null else upper(r.vigencia) - 1 end)
        order by r.empresa_ponto, lower(r.vigencia) desc)
      from public.ponto_regra r), '[]'::jsonb),
    'feriados', coalesce((select jsonb_agg(to_jsonb(f) order by f.data, f.empresa_ponto)
      from public.ponto_feriado f where f.data >= date_trunc('year', public.ponto_hoje()) - interval '1 year'), '[]'::jsonb),
    'ocorrencias', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'pessoa', jsonb_build_object('id', p.id, 'nome', p.nome),
        'tipo', o.tipo, 'de', lower(o.periodo), 'ate', upper(o.periodo) - 1, 'minutos_abonados', o.minutos_abonados,
        'observacao', o.observacao, 'registrada_no_pontotel', o.registrada_no_pontotel, 'criado_em', o.criado_em)
        order by lower(o.periodo) desc)
      from public.ponto_ocorrencia o join public.ponto_pessoa p on p.id = o.funcionario_id
      where upper(o.periodo) > public.ponto_hoje() - 90), '[]'::jsonb),
    'saude', jsonb_build_object(
      'orfas', (select count(*) from public.ponto_marcacao m where m.funcionario_id is null),
      'dias_orfas', (select count(*) from public.ponto_excecao e where e.tipo = 'orfa_sem_vinculo' and e.status = 'aberta'),
      'dias_sujos', (select count(*) from public.ponto_dia_sujo),
      'pedidos_aguardando', (select count(*) from public.ponto_pedido_ajuste a where a.status = 'aguardando'),
      'excecoes_abertas', (select count(*) from public.ponto_excecao e where e.status = 'aberta'),
      'dias_calculados', (select count(*) from public.ponto_dia),
      'ultimo_calculo', (select max(calculado_em) from public.ponto_dia),
      'sem_cpf', (select count(*) from public.ponto_pessoa p where p.cpf is null and p.demissao is null),
      'sem_setor', (select count(*) from public.ponto_pessoa p where p.setor is null and p.demissao is null),
      'sem_jornada', (select count(*) from public.ponto_pessoa p where p.demissao is null and not exists (
                       select 1 from public.ponto_jornada_atribuicao a where a.funcionario_id = p.id and a.vigencia @> public.ponto_hoje()))))
$$;

-- Só o servidor (service role) executa.
do $$
declare f text;
begin
  foreach f in array array[
    'ponto_escala_de(uuid, date)', 'ponto_rpc_contexto()', 'ponto_pessoas_visiveis(date, boolean, text[], text)',
    'ponto_rpc_hoje(date, boolean, text[])', 'ponto_rpc_semana(date, boolean, text[], text)', 'ponto_rpc_dia(uuid, date)',
    'ponto_rpc_heatmap(date, date, boolean, text[], text)', 'ponto_rpc_chegadas(date, date, boolean, text[])',
    'ponto_rpc_diretoria(date, text)', 'ponto_rpc_funcionario(uuid, date)',
    'ponto_rpc_pendencias(boolean, text[], text[])', 'ponto_contar_pendencias(boolean, text[], text[])',
    'ponto_rpc_trocas(boolean, text[])', 'ponto_rpc_competencia(text, date)', 'ponto_rpc_config()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
