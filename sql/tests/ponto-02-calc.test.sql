-- ════════════════════════════════════════════════════════════════════
-- Teste do motor do ponto (Etapa 1.2). Roda dentro de begin … rollback: NÃO grava nada.
-- Pré-requisito: ponto-01, 02 e 03 aplicados. Passou = terminou sem erro "FALHOU".
-- Escala padrão 07:30 / 11:30 / 12:50 / 17:30 em todos os casos, salvo indicação.
-- Batida "+01:30" = 01:30 do dia seguinte.
-- ════════════════════════════════════════════════════════════════════
begin;

-- Monta a entrada de um dia e chama o motor.
create function pg_temp.dia(p_batidas text[], p_extra jsonb default '{}', p_data date default '2026-12-09')
returns jsonb language sql as $$
  select public.ponto_calc_dia(jsonb_build_object(
    'data', p_data,
    'fechado', true,
    'escala_dia', jsonb_build_object('nome', 'Padrão', 'folga', false, 'entrada', '07:30', 'saida_intervalo', '11:30',
                                     'volta_intervalo', '12:50', 'saida', '17:30',
                                     'carga_prevista_min', 520, 'intervalo_previsto_min', 80),
    'feriado', false,
    'regra', jsonb_build_object('tolerancia_marcacao_min', 5, 'tolerancia_diaria_min', 10, 'intervalo_minimo_min', 60,
                                'intervalo_tolerancia_min', 5, 'intervalo_maximo_min', 120, 'interjornada_minima_min', 660,
                                'jornada_maxima_min', 600, 'dedup_seg', 120, 'excecao_atraso_min', 30),
    'marcacoes', coalesce((
      select jsonb_agg(case when b like '+%' then ((p_data + 1)::text || ' ' || substr(b, 2) || '-03')
                            else (p_data::text || ' ' || b || '-03') end)
      from unnest(p_batidas) b), '[]'::jsonb)
  ) || p_extra)
$$;

-- Compara um campo; erro com o nome do caso se diferente.
create function pg_temp.ver(p_caso text, p_campo text, p_obtido text, p_esperado text) returns void
language plpgsql as $$
begin
  if p_obtido is distinct from p_esperado then
    raise exception 'FALHOU caso %: % = % (esperado %)', p_caso, p_campo, coalesce(p_obtido, 'null'), coalesce(p_esperado, 'null');
  end if;
end $$;

create function pg_temp.tem(p_caso text, r jsonb, p_flag text, p_deve boolean default true) returns void
language plpgsql as $$
begin
  if (r->'flags' ? p_flag) <> p_deve then
    raise exception 'FALHOU caso %: flag % % (flags: %)', p_caso, p_flag,
      case when p_deve then 'faltando' else 'não devia estar' end, r->'flags';
  end if;
end $$;

create function pg_temp.exc(r jsonb) returns text language sql as $$
  select coalesce(string_agg((e->>'tipo') || ':' || (e->>'dono'), ',' order by e->>'tipo'), '')
  from jsonb_array_elements(r->'excecoes') e
$$;

do $$
declare r jsonb; t jsonb := '{"troca":{"id":"t1","minutos":20}}';
begin
  -- 1. Dia perfeito
  r := pg_temp.dia('{07:30,11:30,12:50,17:30}');
  perform pg_temp.ver('1', 'saldo', r->>'saldo_min', '0');
  perform pg_temp.ver('1', 'status', r->>'status', 'ok');

  -- 2. Entrada 07:34 → tolerado
  r := pg_temp.dia('{07:34,11:30,12:50,17:30}');
  perform pg_temp.ver('2', 'tolerado', r->>'tolerado', 'true');
  perform pg_temp.ver('2', 'saldo', r->>'saldo_min', '0');

  -- 3. Entrada 07:36 → conta inteiro, −6, atraso sem exceção
  r := pg_temp.dia('{07:36,11:30,12:50,17:30}');
  perform pg_temp.ver('3', 'tolerado', r->>'tolerado', 'false');
  perform pg_temp.ver('3', 'saldo', r->>'saldo_min', '-6');
  perform pg_temp.tem('3', r, 'atraso');
  perform pg_temp.ver('3', 'excecoes', pg_temp.exc(r), '');
  perform pg_temp.ver('3', 'status', r->>'status', 'atencao');

  -- 4. 07:25 … 17:35 → Σ 10 → tolerado
  r := pg_temp.dia('{07:25,11:30,12:50,17:35}');
  perform pg_temp.ver('4', 'tolerado', r->>'tolerado', 'true');
  perform pg_temp.ver('4', 'saldo', r->>'saldo_min', '0');

  -- 5. 07:24 … 17:35 → desvio 6 > 5 → +11, extra_dia
  r := pg_temp.dia('{07:24,11:30,12:50,17:35}');
  perform pg_temp.ver('5', 'tolerado', r->>'tolerado', 'false');
  perform pg_temp.ver('5', 'saldo', r->>'saldo_min', '11');
  perform pg_temp.tem('5', r, 'extra_dia');

  -- 6. 3+3+3+3 = 12 → conta inteiro
  r := pg_temp.dia('{07:27,11:33,12:47,17:33}');
  perform pg_temp.ver('6', 'tolerado', r->>'tolerado', 'false');
  perform pg_temp.ver('6', 'saldo', r->>'saldo_min', '12');

  -- 7. Troca aprovada, 12:30 / 17:10 → ok
  r := pg_temp.dia('{07:30,11:30,12:30,17:10}', t);
  perform pg_temp.ver('7', 'status', r->>'status', 'ok');
  perform pg_temp.ver('7', 'saldo', r->>'saldo_min', '0');

  -- 8. Troca aprovada, volta 12:28 → intervalo 58, tolerado, info, sem crítico
  r := pg_temp.dia('{07:30,11:30,12:28,17:10}', t);
  perform pg_temp.ver('8', 'tolerado', r->>'tolerado', 'true');
  perform pg_temp.tem('8', r, 'intervalo_reduzido_tolerado');
  perform pg_temp.tem('8', r, 'intervalo_curto', false);
  perform pg_temp.ver('8', 'status', r->>'status', 'ok');

  -- 9. SEM troca, desenho da troca → troca_sem_aprovacao, sem saída antecipada, exceção p/ líder
  r := pg_temp.dia('{07:30,11:30,12:30,17:10}');
  perform pg_temp.tem('9', r, 'troca_sem_aprovacao');
  perform pg_temp.tem('9', r, 'saida_antecipada', false);
  perform pg_temp.ver('9', 'troca_detectada', r->>'troca_detectada', 'true');
  perform pg_temp.ver('9', 'excecoes', pg_temp.exc(r), 'troca_sem_aprovacao:lider');

  -- 10. Saída 17:00 com almoço normal → saída antecipada 30, sem detecção, sem exceção (30 não é > 30)
  r := pg_temp.dia('{07:30,11:30,12:50,17:00}');
  perform pg_temp.ver('10', 'saida_antecipada', r->>'saida_antecipada_min', '30');
  perform pg_temp.tem('10', r, 'saida_antecipada');
  perform pg_temp.tem('10', r, 'troca_sem_aprovacao', false);
  perform pg_temp.ver('10', 'excecoes', pg_temp.exc(r), '');

  -- 11. Troca aprovada mas fez o horário normal
  r := pg_temp.dia('{07:30,11:30,12:50,17:30}', t);
  perform pg_temp.tem('11', r, 'troca_nao_usada');
  perform pg_temp.ver('11', 'saldo', r->>'saldo_min', '0');

  -- 12. Faltou a entrada
  r := pg_temp.dia('{11:30,12:50,17:30}');
  perform pg_temp.ver('12', 'status', r->>'status', 'incompleto');
  perform pg_temp.ver('12', 'faltante', r->'slots'->>'faltante_sugerido', 'E1');
  perform pg_temp.ver('12', 'trabalhado', r->>'trabalhado_min', null);
  perform pg_temp.ver('12', 'saldo', r->>'saldo_min', null);

  -- 13. Faltou a volta do almoço
  r := pg_temp.dia('{07:30,11:30,17:30}');
  perform pg_temp.ver('13', 'status', r->>'status', 'incompleto');
  perform pg_temp.ver('13', 'faltante', r->'slots'->>'faltante_sugerido', 'E2');

  -- 14. 12:10 pode ser a saída ou a volta do almoço → ambíguo
  r := pg_temp.dia('{07:30,12:10,17:30}');
  perform pg_temp.ver('14', 'faltante', r->'slots'->>'faltante_sugerido', 'ambiguo');

  -- 15. PIN repetido 07:30:10 e 07:31:00 → descarta, 4 mantidas, ok
  r := pg_temp.dia('{07:30:10,07:31:00,11:30,12:50,17:30}');
  perform pg_temp.ver('15', 'status', r->>'status', 'ok');
  perform pg_temp.tem('15', r, 'batida_duplicada');
  perform pg_temp.ver('15', 'mantidas', jsonb_array_length(r->'marcacoes')::text, '4');

  -- 16. Almoço de 50 min → crítico
  r := pg_temp.dia('{07:30,11:30,12:20,17:30}');
  perform pg_temp.tem('16', r, 'intervalo_curto');
  perform pg_temp.ver('16', 'status', r->>'status', 'critico');

  -- 17. Almoço de 130 min → longo
  r := pg_temp.dia('{07:30,11:30,13:40,17:30}');
  perform pg_temp.tem('17', r, 'intervalo_longo');

  -- 18. Um par só de 07:30 a 16:00 → sem intervalo
  r := pg_temp.dia('{07:30,16:00}');
  perform pg_temp.tem('18', r, 'sem_intervalo');
  perform pg_temp.ver('18', 'status', r->>'status', 'critico');

  -- 19. Saída 01:30 do dia seguinte → jornada acima de 10h
  r := pg_temp.dia('{07:30,11:30,12:50,+01:30}');
  perform pg_temp.tem('19', r, 'jornada_acima_10h');

  -- 20. Dia seguinte entra 07:30 depois de sair 01:30 → interjornada curta
  r := pg_temp.dia('{07:30,11:30,12:50,17:30}', '{"ultima_saida_dia_anterior":"2026-12-10 01:30-03"}', '2026-12-10');
  perform pg_temp.tem('20', r, 'interjornada_curta');

  -- 21. Feriado sem batida → folga, saldo 0
  r := pg_temp.dia('{}', '{"feriado":true}');
  perform pg_temp.ver('21', 'status', r->>'status', 'folga');
  perform pg_temp.ver('21', 'saldo', r->>'saldo_min', '0');

  -- 22. Feriado com batidas → trabalho em folga, tudo extra
  r := pg_temp.dia('{07:30,11:30}', '{"feriado":true}');
  perform pg_temp.tem('22', r, 'trabalho_em_folga');
  perform pg_temp.ver('22', 'extra', r->>'extra_min', '240');

  -- 23. Férias → ausência, previsto 0
  r := pg_temp.dia('{}', '{"ocorrencia":{"tipo":"ferias"}}');
  perform pg_temp.ver('23', 'status', r->>'status', 'ausencia');
  perform pg_temp.ver('23', 'previsto', r->>'previsto_min', '0');

  -- 24. Abono de 2h e saiu 2h antes → saldo 0, sem "saída antecipada"   (ajustado: ver DECISOES.md)
  r := pg_temp.dia('{07:30,11:30,12:50,15:30}', '{"ocorrencia":{"tipo":"abono_parcial","minutos_abonados":120}}');
  perform pg_temp.ver('24', 'saldo', r->>'saldo_min', '0');
  perform pg_temp.tem('24', r, 'saida_antecipada', false);
  -- 24b. Literal do PROMPT: abono 120 com 07:30–11:30 e 13:30–17:30 → 480 + 120 − 520 = +80
  r := pg_temp.dia('{07:30,11:30,13:30,17:30}', '{"ocorrencia":{"tipo":"abono_parcial","minutos_abonados":120}}');
  perform pg_temp.ver('24b', 'saldo', r->>'saldo_min', '80');

  -- 25. Dia útil fechado sem batida → sem marcação, −520
  r := pg_temp.dia('{}');
  perform pg_temp.tem('25', r, 'sem_marcacao');
  perform pg_temp.ver('25', 'saldo', r->>'saldo_min', '-520');
  perform pg_temp.ver('25', 'status', r->>'status', 'critico');

  -- 26. Hoje às 10:00 com 1 batida → em andamento, sem exceção
  r := pg_temp.dia('{07:30}', '{"fechado":false,"agora":"2026-12-09 10:00-03"}');
  perform pg_temp.ver('26', 'status', r->>'status', 'em_andamento');
  perform pg_temp.ver('26', 'excecoes', pg_temp.exc(r), '');
  perform pg_temp.ver('26', 'par aberto', r->'pares'->0->>'aberto', 'true');

  -- 27. Seis batidas com café → conta o real, maior lacuna = almoço
  r := pg_temp.dia('{07:30,09:30,09:45,11:30,12:50,17:30}');
  perform pg_temp.ver('27', 'intervalo', r->>'intervalo_min', '80');
  perform pg_temp.ver('27', 'trabalhado', r->>'trabalhado_min', '505');

  -- 28. Jornada de 10h05
  r := pg_temp.dia('{07:00,11:00,12:00,18:05}');
  perform pg_temp.tem('28', r, 'jornada_acima_10h');
end $$;

rollback;
