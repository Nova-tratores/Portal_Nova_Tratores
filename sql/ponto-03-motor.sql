-- ════════════════════════════════════════════════════════════════════
-- PONTO 03 — Motor de cálculo (Etapa 1.2 do docs/ponto/PROMPT.md, 08/12/2026)
--
--   ponto_calc_dia(jsonb)  → núcleo PURO: recebe tudo do dia num jsonb, devolve o dia calculado.
--                            Não lê tabela nenhuma → testável com entradas literais
--                            (sql/tests/ponto-02-calc.test.sql, 29 casos).
--   ponto_calcular_dia()   → invólucro: monta a entrada das tabelas, grava ponto_dia e
--                            sincroniza ponto_excecao.
--   ponto_recalcular() · ponto_materializar() · ponto_marcar_sujo() · ponto_data_ref()
--
-- Diferenças em relação ao PROMPT (ver DECISOES.md):
--   • Abono parcial "consome" primeiro a saída antecipada e depois o atraso (quem saiu
--     2h antes com abono de 2h não vira "saída antecipada").
--   • saida_antecipada também conta com troca aprovada (a saída esperada já é a da troca).
--   • Pedido de ajuste aguardando → flag info "ajuste_pendente" + texto na explicação.
--   • Toda função: só service_role executa (as rotas /api/ponto/* chamam).
-- Mudou a lógica? Suba ponto_motor_versao() — os dias são recalculados.
-- ════════════════════════════════════════════════════════════════════

-- 450 → '07:30' (minutos desde a meia-noite; passa de 24h = dia seguinte)
create or replace function public.ponto_hm(p int) returns text
language sql immutable set search_path = '' as $$
  select case when p is null then null
         else lpad((((p / 60) % 24 + 24) % 24)::text, 2, '0') || ':' || lpad((((p % 60) + 60) % 60)::text, 2, '0') end
$$;

-- Dia de competência da batida: quem sai às 01:30 ainda está no dia anterior (corte das 04:00).
create or replace function public.ponto_data_ref(p_ts timestamptz, p_corte interval default '4 hours')
returns date language sql immutable set search_path = '' as $$
  select ((p_ts at time zone 'America/Sao_Paulo') - p_corte)::date
$$;

create or replace function public.ponto_motor_versao() returns int
language sql immutable set search_path = '' as $$ select 1 $$;

-- ═════ Núcleo puro ═════
create or replace function public.ponto_calc_dia(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  c_tz       constant text := 'America/Sao_Paulo';
  c_dias     constant text[] := array['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
  c_slots    constant text[] := array['E1','S1','E2','S2'];
  c_nomes    constant text[] := array['entrada','saída do almoço','volta do almoço','saída'];
  v_data     date := (p->>'data')::date;
  v_base     timestamptz := (v_data::timestamp) at time zone c_tz;
  v_fechado  boolean := coalesce((p->>'fechado')::boolean, false);
  v_agora    timestamptz := nullif(p->>'agora', '')::timestamptz;
  esc        jsonb := case when jsonb_typeof(p->'escala_dia') = 'object' then p->'escala_dia' end;
  reg        jsonb := case when jsonb_typeof(p->'regra') = 'object' then p->'regra' else '{}'::jsonb end;
  oc         jsonb := case when jsonb_typeof(p->'ocorrencia') = 'object' then p->'ocorrencia' end;
  tr         jsonb := case when jsonb_typeof(p->'troca') = 'object' then p->'troca' end;
  v_feriado  boolean := coalesce((p->>'feriado')::boolean, false);

  r_tol_marc int := coalesce((reg->>'tolerancia_marcacao_min')::int, 5);
  r_tol_dia  int := coalesce((reg->>'tolerancia_diaria_min')::int, 10);
  r_int_min  int := coalesce((reg->>'intervalo_minimo_min')::int, 60);
  r_int_tol  int := coalesce((reg->>'intervalo_tolerancia_min')::int, 5);
  r_int_max  int := coalesce((reg->>'intervalo_maximo_min')::int, 120);
  r_interj   int := coalesce((reg->>'interjornada_minima_min')::int, 660);
  r_jmax     int := coalesce((reg->>'jornada_maxima_min')::int, 600);
  r_dedup    int := coalesce((reg->>'dedup_seg')::int, 120);
  r_exc      int := coalesce((reg->>'excecao_atraso_min')::int, 30);

  v_oc_tipo  text := oc->>'tipo';
  v_m        int := coalesce((tr->>'minutos')::int, 0);
  v_previsto int := 0;
  v_int_prev int := 0;
  v_abonado  int := 0;
  v_base_st  text;
  s_e1 int; s_s1 int; s_e2 int; s_s2 int; v_volta_orig int; v_saida_orig int;
  v_exp      int[];

  v_raw      timestamptz[];
  v_kept     timestamptz[] := '{}';
  v_desc     jsonb := '[]';
  v_mm       int[] := '{}';
  n int; n_raw int; i int; k int; ts timestamptz;

  v_pares    jsonb := '[]';
  v_bruto    int := 0;
  v_gaps     int[] := '{}';
  v_intervalo int;
  v_trab int; v_saldo int;
  v_atraso int := 0; v_sa int := 0; v_extra int := 0; v_resto int;
  v_tolerado boolean := false;
  v_detect   boolean := false;
  v_slots    jsonb;
  v_flags    text[] := '{}';
  v_expl     jsonb := '[]';
  v_exc      jsonb := '[]';
  v_status   text;
  v_prim timestamptz; v_ult timestamptz;
  v_desvios int[]; v_soma int; v_max int;
  v_seq int[]; v_ok boolean; v_custo int; v_best int; v_best_k int; v_second int;
  v_red int; v_ant int;
  v_sev int := 0; v_f text; v_s text; v_dono text;
  v_ant_saida timestamptz := nullif(p->>'ultima_saida_dia_anterior', '')::timestamptz;
  a jsonb;
begin
  -- ── 1. Previsto e slots esperados ──
  if esc is null or coalesce((esc->>'folga')::boolean, false) then
    v_base_st := 'folga';
    v_expl := v_expl || to_jsonb('Folga na escala (' || c_dias[extract(isodow from v_data)::int] || ')');
  elsif v_feriado then
    v_base_st := 'folga';
    v_expl := v_expl || to_jsonb('Feriado' || coalesce(': ' || (p->>'feriado_nome'), ''));
  elsif v_oc_tipo in ('ferias','atestado','falta_justificada','folga') then
    v_base_st := 'ausencia';
    v_expl := v_expl || to_jsonb('Ausência registrada: ' || replace(v_oc_tipo, '_', ' '));
  else
    s_e1 := (extract(epoch from (esc->>'entrada')::time) / 60)::int;
    s_s1 := (extract(epoch from (esc->>'saida_intervalo')::time) / 60)::int;
    v_volta_orig := (extract(epoch from (esc->>'volta_intervalo')::time) / 60)::int;
    v_saida_orig := (extract(epoch from (esc->>'saida')::time) / 60)::int;
    s_e2 := v_volta_orig - v_m;
    s_s2 := v_saida_orig - v_m;
    v_previsto := (s_s1 - s_e1) + (v_saida_orig - v_volta_orig);
    v_int_prev := v_volta_orig - s_s1;
    v_exp := array[s_e1, s_s1, s_e2, s_s2];
    v_expl := v_expl || to_jsonb('Previsto ' || public.ponto_fmt_min(v_previsto) || ' (escala '
              || coalesce(esc->>'nome', 'padrão') || ', ' || c_dias[extract(isodow from v_data)::int] || ')');
    if tr is not null then
      v_expl := v_expl || to_jsonb('Troca aprovada −' || v_m || ' min: volta ' || public.ponto_hm(s_e2)
                || ', saída ' || public.ponto_hm(s_s2));
    end if;
  end if;
  if v_oc_tipo = 'abono_parcial' then
    v_abonado := coalesce((oc->>'minutos_abonados')::int, 0);
    v_expl := v_expl || to_jsonb('Abono de ' || public.ponto_fmt_min(v_abonado));
  end if;

  -- ── 2. Dedup (PIN no aparelho coletivo bate duas vezes) ──
  select array_agg(x::timestamptz order by x::timestamptz) into v_raw
  from jsonb_array_elements_text(coalesce(p->'marcacoes', '[]'::jsonb)) x;
  v_raw := coalesce(v_raw, '{}');
  foreach ts in array v_raw loop
    if cardinality(v_kept) > 0 and extract(epoch from ts - v_kept[cardinality(v_kept)]) <= r_dedup then
      v_desc := v_desc || jsonb_build_array(jsonb_build_object('hora', ts, 'motivo', 'duplicada'));
      v_expl := v_expl || to_jsonb('Batida repetida descartada: ' || to_char(ts at time zone c_tz, 'HH24:MI:SS'));
    else
      v_kept := v_kept || ts;
    end if;
  end loop;
  n := cardinality(v_kept);
  n_raw := cardinality(v_raw);
  if n_raw > n then v_flags := v_flags || 'batida_duplicada'::text; end if;
  for i in 1..n loop
    v_mm := v_mm || floor(extract(epoch from (v_kept[i] - v_base)) / 60)::int;
  end loop;

  -- ── 3. Pareamento ──
  i := 1;
  while i + 1 <= n loop
    v_pares := v_pares || jsonb_build_array(jsonb_build_object('ini', v_kept[i], 'fim', v_kept[i + 1], 'min', v_mm[i + 1] - v_mm[i]));
    v_bruto := v_bruto + (v_mm[i + 1] - v_mm[i]);
    if i > 1 then v_gaps := v_gaps || (v_mm[i] - v_mm[i - 1]); end if;
    i := i + 2;
  end loop;
  if n % 2 = 1 and not v_fechado and v_agora is not null then
    v_pares := v_pares || jsonb_build_array(jsonb_build_object('ini', v_kept[n], 'fim', v_agora,
               'min', greatest(0, floor(extract(epoch from (v_agora - v_kept[n])) / 60)::int), 'aberto', true));
  end if;
  select max(g) into v_intervalo from unnest(v_gaps) g;
  if cardinality(v_gaps) > 1 then
    v_expl := v_expl || to_jsonb('Pausas extras: ' || (
      select string_agg(public.ponto_fmt_min(g), ' + ')
      from (select g, row_number() over (order by g desc) rn from unnest(v_gaps) g) x where rn > 1));
  end if;
  if n > 0 then v_prim := v_kept[1]; end if;
  if n > 0 and n % 2 = 0 then v_ult := v_kept[n]; end if;

  -- ── 4–8. Cálculo por caso ──
  if n = 0 then
    if v_previsto > 0 and v_fechado then
      v_trab := 0;
      v_saldo := v_abonado - v_previsto;
      if v_oc_tipo is null then v_flags := v_flags || 'sem_marcacao'::text; end if;
      v_expl := v_expl || to_jsonb('Nenhuma batida no dia'::text);
    elsif v_previsto > 0 then
      v_status := 'em_andamento';
      v_expl := v_expl || to_jsonb('Dia em andamento: ainda sem batida'::text);
    else
      v_trab := 0; v_saldo := v_abonado; v_status := v_base_st;
    end if;

  elsif n % 2 = 1 then
    v_status := case when v_fechado then 'incompleto' else 'em_andamento' end;
    if v_fechado then v_flags := v_flags || 'marcacao_impar'::text; end if;
    if v_previsto = 0 and v_fechado then v_flags := v_flags || 'trabalho_em_folga'::text; end if;
    -- Com 3 batidas: qual slot faltou? Testa encaixar o horário esperado em cada posição.
    if n = 3 and v_previsto > 0 then
      v_best := null; v_second := null;
      for k in 1..4 loop
        v_seq := v_mm[1:k - 1] || v_exp[k] || v_mm[k:3];
        v_ok := true;
        for i in 2..4 loop
          if v_seq[i] <= v_seq[i - 1] then v_ok := false; end if;
        end loop;
        if v_ok then
          v_custo := 0;
          for i in 1..4 loop
            if i <> k then v_custo := v_custo + abs(v_seq[i] - v_exp[i]); end if;
          end loop;
          if v_best is null or v_custo < v_best then
            v_second := v_best; v_best := v_custo; v_best_k := k;
          elsif v_second is null or v_custo < v_second then
            v_second := v_custo;
          end if;
        end if;
      end loop;
      v_slots := jsonb_build_object('E1', jsonb_build_object('esperado', public.ponto_hm(s_e1)),
                                    'S1', jsonb_build_object('esperado', public.ponto_hm(s_s1)),
                                    'E2', jsonb_build_object('esperado', public.ponto_hm(s_e2)),
                                    'S2', jsonb_build_object('esperado', public.ponto_hm(s_s2)));
      if v_best is null then
        v_slots := v_slots || jsonb_build_object('faltante_sugerido', 'ambiguo');
        v_expl := v_expl || to_jsonb('Falta uma batida: não dá para saber qual'::text);
      elsif v_second is not null and v_second - v_best <= 30 then
        v_slots := v_slots || jsonb_build_object('faltante_sugerido', 'ambiguo');
        v_expl := v_expl || to_jsonb('Falta uma batida: não dá para saber qual (duas opções encaixam quase igual)'::text);
      else
        v_slots := v_slots || jsonb_build_object('faltante_sugerido', c_slots[v_best_k], 'hora_sugerida', public.ponto_hm(v_exp[v_best_k]));
        v_expl := v_expl || to_jsonb('Falta uma batida: provável ' || c_nomes[v_best_k] || ' (' || public.ponto_hm(v_exp[v_best_k]) || ')');
      end if;
    end if;
    if not v_fechado then v_expl := v_expl || to_jsonb('Dia em andamento'::text); end if;

  else  -- n par
    if not v_fechado and v_previsto > 0 and n < 4 then
      v_status := 'em_andamento';
      v_expl := v_expl || to_jsonb('Dia em andamento'::text);
    elsif v_previsto = 0 then
      v_trab := v_bruto; v_saldo := v_bruto + v_abonado; v_extra := v_bruto;
      v_flags := v_flags || 'trabalho_em_folga'::text;
      v_status := v_base_st;
      v_expl := v_expl || to_jsonb('Trabalhou ' || public.ponto_fmt_min(v_bruto) || ' em dia sem jornada → tudo é extra');
    else
      -- 5. Tolerância (art. 58 §1º): só com as 4 batidas.
      if n = 4 then
        v_desvios := array[abs(v_mm[1] - s_e1), abs(v_mm[2] - s_s1), abs(v_mm[3] - s_e2), abs(v_mm[4] - s_s2)];
        v_soma := v_desvios[1] + v_desvios[2] + v_desvios[3] + v_desvios[4];
        select max(d) into v_max from unnest(v_desvios) d;
        v_slots := jsonb_build_object(
          'E1', jsonb_build_object('esperado', public.ponto_hm(s_e1), 'real', public.ponto_hm(v_mm[1]), 'desvio', v_mm[1] - s_e1),
          'S1', jsonb_build_object('esperado', public.ponto_hm(s_s1), 'real', public.ponto_hm(v_mm[2]), 'desvio', v_mm[2] - s_s1),
          'E2', jsonb_build_object('esperado', public.ponto_hm(s_e2), 'real', public.ponto_hm(v_mm[3]), 'desvio', v_mm[3] - s_e2),
          'S2', jsonb_build_object('esperado', public.ponto_hm(s_s2), 'real', public.ponto_hm(v_mm[4]), 'desvio', v_mm[4] - s_s2));
        if v_max <= r_tol_marc and v_soma <= r_tol_dia then
          v_tolerado := true;
          v_expl := v_expl || to_jsonb('Desvios ' || array_to_string(v_desvios, '+') || ' = ' || v_soma || ' ≤ ' || r_tol_dia
                    || ' → variação desprezada (art. 58 §1º)');
        else
          v_expl := v_expl || to_jsonb('Desvios ' || array_to_string(v_desvios, '+') || ' = ' || v_soma
                    || case when v_max > r_tol_marc then ' (um passou de ' || r_tol_marc || ')' else ' > ' || r_tol_dia end
                    || ' → conta o tempo real, inteiro (Súmula 366 TST)');
        end if;
      end if;
      v_trab := case when v_tolerado then v_previsto else v_bruto end;
      v_saldo := v_trab + v_abonado - v_previsto;

      -- 6. Decomposição
      if not v_tolerado then
        v_atraso := greatest(0, v_mm[1] - s_e1);
        v_sa := greatest(0, s_s2 - v_mm[n]);
        v_extra := greatest(0, v_saldo);
        if v_abonado > 0 then
          -- o abono cobre primeiro a saída antecipada, o que sobrar cobre o atraso
          v_resto := v_abonado;
          k := least(v_sa, v_resto);
          v_sa := v_sa - k;
          v_resto := v_resto - k;
          v_atraso := v_atraso - least(v_atraso, v_resto);
        end if;
      end if;

      -- 7. Detecção reversa de troca (fez o desenho da troca sem aprovação)
      if tr is null and v_fechado and n = 4 then
        v_red := v_int_prev - v_intervalo;
        v_ant := v_saida_orig - v_mm[4];
        if v_red between 10 and 25 and v_ant between 10 and 30 and abs(v_bruto - v_previsto) <= r_tol_dia then
          v_detect := true;
          v_flags := v_flags || 'troca_sem_aprovacao'::text;
          v_atraso := 0; v_sa := 0;
          v_expl := v_expl || to_jsonb('Parece troca de almoço sem aprovação: almoço ' || v_red || ' min menor e saída '
                    || v_ant || ' min antes, carga cumprida → o líder decide');
        end if;
      end if;

      -- 8. Troca aprovada que não foi usada
      if tr is not null and v_mm[n] >= v_saida_orig - 5 and coalesce(v_intervalo, 0) >= v_int_prev - 5 then
        v_flags := v_flags || 'troca_nao_usada'::text;
        v_expl := v_expl || to_jsonb('Tinha troca aprovada, mas fez o horário normal'::text);
      end if;

      if v_atraso > r_tol_marc then
        v_flags := v_flags || 'atraso'::text;
        v_expl := v_expl || to_jsonb('Atraso de ' || public.ponto_fmt_min(v_atraso));
      end if;
      if v_sa > r_tol_marc and not v_detect then
        v_flags := v_flags || 'saida_antecipada'::text;
        v_expl := v_expl || to_jsonb('Saída antecipada de ' || public.ponto_fmt_min(v_sa));
      end if;
      if v_extra > 0 and not v_tolerado then v_flags := v_flags || 'extra_dia'::text; end if;
    end if;
  end if;

  -- ── 9. Flags de intervalo, jornada e interjornada (dia com batidas em par) ──
  if n > 0 and n % 2 = 0 then
    if v_intervalo is not null then
      v_expl := v_expl || to_jsonb('Intervalo ' || public.ponto_fmt_min(v_intervalo));
      if v_bruto > 360 and v_intervalo < r_int_min - r_int_tol then
        v_flags := v_flags || 'intervalo_curto'::text;
      elsif v_bruto > 360 and v_intervalo < r_int_min then
        v_flags := v_flags || 'intervalo_reduzido_tolerado'::text;
      end if;
      if v_intervalo > r_int_max then v_flags := v_flags || 'intervalo_longo'::text; end if;
    elsif n = 2 and v_bruto > 360 then
      v_flags := v_flags || 'sem_intervalo'::text;
      v_expl := v_expl || to_jsonb('Sem intervalo em jornada de ' || public.ponto_fmt_min(v_bruto));
    end if;
    if v_bruto > r_jmax then
      v_flags := v_flags || 'jornada_acima_10h'::text;
      v_expl := v_expl || to_jsonb('Jornada de ' || public.ponto_fmt_min(v_bruto) || ' (limite ' || public.ponto_fmt_min(r_jmax) || ')');
    end if;
  end if;
  if n > 0 and v_ant_saida is not null
     and extract(epoch from (v_kept[1] - v_ant_saida)) / 60 < r_interj then
    v_flags := v_flags || 'interjornada_curta'::text;
    v_expl := v_expl || to_jsonb('Descanso entre jornadas de ' || public.ponto_fmt_min(floor(extract(epoch from (v_kept[1] - v_ant_saida)) / 60)::int)
              || ' (mínimo ' || public.ponto_fmt_min(r_interj) || ')');
  end if;
  if coalesce((p->>'ha_ajustada')::boolean, false) then v_flags := v_flags || 'marcacao_ajustada'::text; end if;
  if jsonb_typeof(p->'ajustes_pendentes') = 'array' and jsonb_array_length(p->'ajustes_pendentes') > 0 then
    v_flags := v_flags || 'ajuste_pendente'::text;
    for a in select * from jsonb_array_elements(p->'ajustes_pendentes') loop
      v_expl := v_expl || to_jsonb('Aguardando ajuste no Pontotel: ' || coalesce(a->>'tipo', 'ajuste')
                || coalesce(' ' || to_char((a->>'hora')::timestamptz at time zone c_tz, 'HH24:MI'), ''));
    end loop;
  end if;

  if v_saldo is not null and v_status is distinct from 'folga' and v_status is distinct from 'ausencia' then
    v_expl := v_expl || to_jsonb('Saldo ' || public.ponto_fmt_min(v_saldo, true));
  end if;

  -- ── 9. Severidade, status e exceções (exceção só nasce em dia fechado) ──
  foreach v_f in array v_flags loop
    v_s := case
      when v_f in ('marcacao_impar','sem_marcacao','intervalo_curto','sem_intervalo','interjornada_curta','jornada_acima_10h') then 'critica'
      when v_f in ('intervalo_longo','atraso','saida_antecipada','troca_sem_aprovacao','trabalho_em_folga') then 'atencao'
      else 'info' end;
    v_sev := greatest(v_sev, case v_s when 'critica' then 2 when 'atencao' then 1 else 0 end);
    if v_fechado then
      v_dono := case
        when v_f in ('marcacao_impar','sem_marcacao','intervalo_curto','sem_intervalo','interjornada_curta',
                     'jornada_acima_10h','trabalho_em_folga') then 'rh'
        when v_f = 'batida_duplicada' and n_raw % 2 <> n % 2 then 'rh'
        when v_f = 'troca_sem_aprovacao' then 'lider'
        when v_f = 'atraso' and v_atraso > r_exc then 'lider'
        when v_f = 'saida_antecipada' and v_sa > r_exc then 'lider'
      end;
      if v_dono is not null then
        v_exc := v_exc || jsonb_build_array(jsonb_build_object('tipo', v_f, 'severidade', v_s, 'dono', v_dono,
                   'detalhe', jsonb_strip_nulls(jsonb_build_object(
                     'atraso_min', nullif(v_atraso, 0), 'saida_antecipada_min', nullif(v_sa, 0),
                     'intervalo_min', v_intervalo, 'trabalhado_bruto_min', v_bruto, 'batidas', n,
                     'faltante_sugerido', v_slots->>'faltante_sugerido'))));
      end if;
    end if;
  end loop;
  if v_status is null then
    v_status := case v_sev when 2 then 'critico' when 1 then 'atencao' else 'ok' end;
  end if;

  return jsonb_build_object(
    'previsto_min', v_previsto,
    'feriado', v_feriado,
    'marcacoes', to_jsonb(v_kept),
    'descartadas', v_desc,
    'pares', v_pares,
    'slots', v_slots,
    'primeira_entrada', v_prim,
    'ultima_saida', v_ult,
    'intervalo_min', v_intervalo,
    'trabalhado_bruto_min', case when n > 0 then v_bruto end,
    'trabalhado_min', v_trab,
    'abonado_min', v_abonado,
    'saldo_min', v_saldo,
    'atraso_min', v_atraso,
    'saida_antecipada_min', v_sa,
    'extra_min', v_extra,
    'tolerado', v_tolerado,
    'troca_detectada', v_detect,
    'status', v_status,
    'flags', to_jsonb(v_flags),
    'explicacao', v_expl,
    'excecoes', v_exc
  );
end $$;

-- ═════ Invólucro: monta a entrada das tabelas, grava o dia e sincroniza as exceções ═════
create or replace function public.ponto_calcular_dia(p_func uuid, p_data date) returns text
language plpgsql security definer set search_path = '' as $$
declare
  c_tipos_motor constant text[] := array['marcacao_impar','sem_marcacao','intervalo_curto','sem_intervalo',
    'interjornada_curta','jornada_acima_10h','trabalho_em_folga','batida_duplicada','troca_sem_aprovacao',
    'atraso','saida_antecipada'];
  pes        public.ponto_pessoa;
  v_fechado  boolean := p_data < public.ponto_hoje();
  v_modelo   uuid; v_modelo_nome text;
  v_esc      jsonb;
  v_regra    public.ponto_regra;
  v_fer      public.ponto_feriado;
  v_oc       public.ponto_ocorrencia;
  v_tr       public.ponto_troca;
  v_in jsonb; v_hash text; v_out jsonb; v_tipos text[];
  v_cong boolean; v_hash_atual text; v_versao_atual int;
begin
  select * into pes from public.ponto_pessoa where id = p_func;
  if not found then raise exception 'ponto: pessoa % não existe no espelho', p_func; end if;

  select a.modelo_id, m.nome into v_modelo, v_modelo_nome
  from public.ponto_jornada_atribuicao a join public.ponto_jornada_modelo m on m.id = a.modelo_id
  where a.funcionario_id = p_func and a.vigencia @> p_data;
  if v_modelo is not null then
    select jsonb_build_object('nome', v_modelo_nome, 'folga', d.folga,
             'entrada', to_char(d.entrada, 'HH24:MI'), 'saida_intervalo', to_char(d.saida_intervalo, 'HH24:MI'),
             'volta_intervalo', to_char(d.volta_intervalo, 'HH24:MI'), 'saida', to_char(d.saida, 'HH24:MI'),
             'carga_prevista_min', d.carga_prevista_min, 'intervalo_previsto_min', d.intervalo_previsto_min)
    into v_esc
    from public.ponto_jornada_modelo_dia d
    where d.modelo_id = v_modelo and d.isodow = extract(isodow from p_data);
  end if;

  select * into v_regra from public.ponto_regra where empresa_ponto = pes.empresa_ponto and vigencia @> p_data;
  select * into v_fer from public.ponto_feriado where empresa_ponto = pes.empresa_ponto and data = p_data;
  select * into v_oc from public.ponto_ocorrencia
  where funcionario_id = p_func and periodo @> p_data order by criado_em desc limit 1;
  select * into v_tr from public.ponto_troca
  where funcionario_id = p_func and vigencia @> p_data
    and (status = 'aprovada' or (status = 'revogada' and p_data < revogada_a_partir))
    and (isodows is null or extract(isodow from p_data)::smallint = any(isodows))
  order by concedida_em desc limit 1;

  v_in := jsonb_build_object(
    'data', p_data,
    'agora', case when v_fechado then null else now() end,
    'fechado', v_fechado,
    'escala_dia', v_esc,
    'feriado', v_fer.data is not null,
    'feriado_nome', v_fer.descricao,
    'ocorrencia', case when v_oc.id is not null then jsonb_build_object('tipo', v_oc.tipo, 'minutos_abonados', v_oc.minutos_abonados) end,
    'troca', case when v_tr.id is not null then jsonb_build_object('id', v_tr.id, 'minutos', v_tr.minutos) end,
    'regra', case when v_regra.id is not null then jsonb_build_object(
      'tolerancia_marcacao_min', v_regra.tolerancia_marcacao_min, 'tolerancia_diaria_min', v_regra.tolerancia_diaria_min,
      'intervalo_minimo_min', v_regra.intervalo_minimo_min, 'intervalo_tolerancia_min', v_regra.intervalo_tolerancia_min,
      'intervalo_maximo_min', v_regra.intervalo_maximo_min, 'interjornada_minima_min', v_regra.interjornada_minima_min,
      'jornada_maxima_min', v_regra.jornada_maxima_min, 'dedup_seg', v_regra.dedup_seg,
      'excecao_atraso_min', v_regra.excecao_atraso_min) end,
    'marcacoes', coalesce((select jsonb_agg(m.data_hora order by m.data_hora) from public.ponto_marcacao_vigente m
                           where m.funcionario_id = p_func and m.data_ref = p_data), '[]'::jsonb),
    'ha_ajustada', exists (select 1 from public.ponto_marcacao_vigente m
                           where m.funcionario_id = p_func and m.data_ref = p_data and m.ajustada),
    'ajustes_pendentes', coalesce((select jsonb_agg(jsonb_build_object('tipo', a.tipo, 'hora', a.hora_sugerida) order by a.pedido_em)
                                   from public.ponto_pedido_ajuste a
                                   where a.funcionario_id = p_func and a.data = p_data and a.status = 'aguardando'), '[]'::jsonb),
    'ultima_saida_dia_anterior', (select d.ultima_saida from public.ponto_dia d where d.funcionario_id = p_func and d.data = p_data - 1)
  );
  v_hash := md5(v_in::text);

  select congelado, hash_entrada, versao_motor into v_cong, v_hash_atual, v_versao_atual
  from public.ponto_dia where funcionario_id = p_func and data = p_data;
  if found and (v_cong or (v_hash_atual = v_hash and v_versao_atual = public.ponto_motor_versao())) then
    return 'igual';
  end if;

  v_out := public.ponto_calc_dia(v_in);

  insert into public.ponto_dia as d (
    funcionario_id, data, empresa_ponto, empresa_contrato, setor, modelo_id, regra_id, troca_id, ocorrencia_id,
    feriado, previsto_min, marcacoes, descartadas, pares, slots, primeira_entrada, ultima_saida,
    intervalo_min, trabalhado_bruto_min, trabalhado_min, abonado_min, saldo_min, atraso_min,
    saida_antecipada_min, extra_min, tolerado, troca_detectada, status, flags, explicacao,
    hash_entrada, versao_motor, calculado_em)
  values (
    p_func, p_data, pes.empresa_ponto, pes.empresa_contrato, pes.setor, v_modelo, v_regra.id, v_tr.id, v_oc.id,
    (v_out->>'feriado')::boolean, (v_out->>'previsto_min')::int,
    array(select jsonb_array_elements_text(v_out->'marcacoes')::timestamptz),
    v_out->'descartadas', v_out->'pares', nullif(v_out->'slots', 'null'::jsonb),
    (v_out->>'primeira_entrada')::timestamptz, (v_out->>'ultima_saida')::timestamptz,
    (v_out->>'intervalo_min')::int, (v_out->>'trabalhado_bruto_min')::int, (v_out->>'trabalhado_min')::int,
    (v_out->>'abonado_min')::int, (v_out->>'saldo_min')::int, (v_out->>'atraso_min')::int,
    (v_out->>'saida_antecipada_min')::int, (v_out->>'extra_min')::int,
    (v_out->>'tolerado')::boolean, (v_out->>'troca_detectada')::boolean, v_out->>'status',
    array(select jsonb_array_elements_text(v_out->'flags')), v_out->'explicacao',
    v_hash, public.ponto_motor_versao(), now())
  on conflict (funcionario_id, data) do update set
    empresa_ponto = excluded.empresa_ponto, empresa_contrato = excluded.empresa_contrato, setor = excluded.setor,
    modelo_id = excluded.modelo_id, regra_id = excluded.regra_id, troca_id = excluded.troca_id,
    ocorrencia_id = excluded.ocorrencia_id, feriado = excluded.feriado, previsto_min = excluded.previsto_min,
    marcacoes = excluded.marcacoes, descartadas = excluded.descartadas, pares = excluded.pares, slots = excluded.slots,
    primeira_entrada = excluded.primeira_entrada, ultima_saida = excluded.ultima_saida,
    intervalo_min = excluded.intervalo_min, trabalhado_bruto_min = excluded.trabalhado_bruto_min,
    trabalhado_min = excluded.trabalhado_min, abonado_min = excluded.abonado_min, saldo_min = excluded.saldo_min,
    atraso_min = excluded.atraso_min, saida_antecipada_min = excluded.saida_antecipada_min,
    extra_min = excluded.extra_min, tolerado = excluded.tolerado, troca_detectada = excluded.troca_detectada,
    status = excluded.status, flags = excluded.flags, explicacao = excluded.explicacao,
    hash_entrada = excluded.hash_entrada, versao_motor = excluded.versao_motor, calculado_em = excluded.calculado_em;

  -- Exceções: nasce/atualiza o que está presente; some sozinha o que desapareceu (só as do motor e só se aberta).
  v_tipos := array(select e->>'tipo' from jsonb_array_elements(v_out->'excecoes') e);
  insert into public.ponto_excecao as x (funcionario_id, data, tipo, setor, severidade, dono, detalhe, prazo)
  select p_func, p_data, e->>'tipo', pes.setor, e->>'severidade', e->>'dono', e->'detalhe',
         public.ponto_dias_uteis_apos(p_data, 2, pes.empresa_ponto)
  from jsonb_array_elements(v_out->'excecoes') e
  on conflict ((coalesce(funcionario_id::text, detalhe->>'cpf', detalhe->>'pontotel_empregado_id')), data, tipo)
  do update set detalhe = excluded.detalhe, severidade = excluded.severidade, dono = excluded.dono,
                setor = excluded.setor, status = 'aberta', auto_resolvida = false,
                resolvido_em = null, resolucao = null
  where x.status = 'aberta' or x.auto_resolvida;

  update public.ponto_excecao
  set status = 'resolvida', auto_resolvida = true, resolvido_em = now(), resolucao = 'condição desapareceu'
  where funcionario_id = p_func and data = p_data and status = 'aberta'
    and tipo = any(c_tipos_motor) and not (tipo = any(v_tipos));

  return v_out->>'status';
end $$;

-- Recalcula um intervalo. Todos: até 7 dias. Uma pessoa: até 62 dias.
create or replace function public.ponto_recalcular(p_func uuid, p_de date, p_ate date) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; r record;
begin
  if p_ate < p_de then raise exception 'ponto: período invertido'; end if;
  if p_func is null and p_ate - p_de > 6 then raise exception 'ponto: para todos, no máximo 7 dias por vez'; end if;
  if p_func is not null and p_ate - p_de > 61 then raise exception 'ponto: no máximo 62 dias por vez'; end if;
  for r in
    select d.funcionario_id, d.data from public.ponto_dia d
    where d.data between p_de and p_ate and (p_func is null or d.funcionario_id = p_func)
    union
    select s.funcionario_id, s.data from public.ponto_dia_sujo s
    where s.data between p_de and p_ate and (p_func is null or s.funcionario_id = p_func)
      and exists (select 1 from public.ponto_pessoa pp where pp.id = s.funcionario_id)
  loop
    perform public.ponto_calcular_dia(r.funcionario_id, r.data);
    v_n := v_n + 1;
  end loop;
  delete from public.ponto_dia_sujo
  where data between p_de and p_ate and (p_func is null or funcionario_id = p_func);
  return v_n;
end $$;

-- Garante uma linha em ponto_dia para toda pessoa com jornada × cada data. É isso que faz a FALTA aparecer.
create or replace function public.ponto_materializar(p_de date, p_ate date) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int := 0; r record;
begin
  if p_ate < p_de then raise exception 'ponto: período invertido'; end if;
  if p_ate - p_de > 6 then raise exception 'ponto: no máximo 7 dias por vez'; end if;
  for r in
    select p.id, g.dt::date as data
    from public.ponto_pessoa p
    cross join generate_series(p_de::timestamp, p_ate::timestamp, interval '1 day') g(dt)
    where (p.admissao is null or p.admissao <= g.dt::date)
      and (p.demissao is null or g.dt::date <= p.demissao)
      and exists (select 1 from public.ponto_jornada_atribuicao a
                  where a.funcionario_id = p.id and a.vigencia @> g.dt::date)
    order by g.dt, p.id
  loop
    perform public.ponto_calcular_dia(r.id, r.data);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Marca dias para recalcular (ex.: chegou ocorrência retroativa). Só dentro de [início da competência aberta, hoje].
create or replace function public.ponto_marcar_sujo(p_func uuid, p_de date, p_ate date, p_motivo text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_ini date; v_fim date := least(p_ate, public.ponto_hoje()); v_n int;
begin
  select min(lower(c.periodo)) into v_ini
  from public.ponto_competencia c join public.ponto_pessoa p on p.empresa_ponto = c.empresa_ponto
  where p.id = p_func and c.status = 'aberta';
  v_ini := greatest(p_de, coalesce(v_ini, p_de));
  if v_fim < v_ini then return 0; end if;
  insert into public.ponto_dia_sujo (funcionario_id, data, motivo)
  select p_func, g::date, p_motivo from generate_series(v_ini::timestamp, v_fim::timestamp, interval '1 day') g
  on conflict (funcionario_id, data) do update set motivo = excluded.motivo, em = now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Só o servidor (service role) executa.
revoke execute on function public.ponto_hm(int), public.ponto_data_ref(timestamptz, interval),
  public.ponto_motor_versao(), public.ponto_calc_dia(jsonb), public.ponto_calcular_dia(uuid, date),
  public.ponto_recalcular(uuid, date, date), public.ponto_materializar(date, date),
  public.ponto_marcar_sujo(uuid, date, date, text)
  from public, anon, authenticated;
grant execute on function public.ponto_hm(int), public.ponto_data_ref(timestamptz, interval),
  public.ponto_motor_versao(), public.ponto_calc_dia(jsonb), public.ponto_calcular_dia(uuid, date),
  public.ponto_recalcular(uuid, date, date), public.ponto_materializar(date, date),
  public.ponto_marcar_sujo(uuid, date, date, text), public.ponto_hoje(), public.ponto_fmt_min(int, boolean),
  public.ponto_dias_uteis_apos(date, int, text)
  to service_role;

notify pgrst, 'reload schema';
