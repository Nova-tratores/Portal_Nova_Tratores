-- ════════════════════════════════════════════════════════════════════
-- Teste do invólucro do motor (Etapa 1.2.c): lê as tabelas, grava ponto_dia e
-- sincroniza ponto_excecao. Roda dentro de begin … rollback: NÃO grava nada.
-- Pré-requisito: ponto-01, 02 e 03 aplicados. Passou = terminou sem erro "FALHOU".
-- ════════════════════════════════════════════════════════════════════
begin;

insert into public.ponto_pessoa (id, nome, cpf, empresa_contrato, empresa_ponto, setor)
values ('00000000-0000-4000-8000-0000000000aa', 'TESTE MOTOR', '00000000272', 'NOVA', 'NOVA', 'Peças');
insert into public.ponto_jornada_atribuicao (funcionario_id, modelo_id, vigencia)
select '00000000-0000-4000-8000-0000000000aa', id, daterange('2026-11-01', null)
from public.ponto_jornada_modelo where empresa_ponto = 'NOVA' and nome = 'Padrão 8h40 seg–sex';

-- Quarta 02/12: desenho da troca sem aprovação.
insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, cpf, funcionario_id, data_hora, data_ref, payload, hash)
select 'NOVA', 'afd', 'AFD:teste:' || h, '00000000272', '00000000-0000-4000-8000-0000000000aa',
       ('2026-12-02 ' || h || '-03')::timestamptz, '2026-12-02', '{}', 'h'
from unnest(array['07:30','11:30','12:30','17:10']) h;

do $$
declare d record; e record; v text;
begin
  -- 1. Grava o dia e abre exceção para o LÍDER, com prazo de 2 dias úteis.
  v := public.ponto_calcular_dia('00000000-0000-4000-8000-0000000000aa', '2026-12-02');
  select * into d from public.ponto_dia where funcionario_id = '00000000-0000-4000-8000-0000000000aa' and data = '2026-12-02';
  if d.status <> 'atencao' or not d.troca_detectada or d.setor <> 'Peças' or d.empresa_contrato <> 'NOVA' then
    raise exception 'FALHOU 1: dia % detectada % setor %', d.status, d.troca_detectada, d.setor;
  end if;
  select * into e from public.ponto_excecao where funcionario_id = '00000000-0000-4000-8000-0000000000aa' and data = '2026-12-02';
  if e.tipo <> 'troca_sem_aprovacao' or e.dono <> 'lider' or e.status <> 'aberta' or e.prazo <> date '2026-12-04' then
    raise exception 'FALHOU 1: exceção % % % prazo %', e.tipo, e.dono, e.status, e.prazo;
  end if;

  -- 2. Sem mudança na entrada → não recalcula.
  v := public.ponto_calcular_dia('00000000-0000-4000-8000-0000000000aa', '2026-12-02');
  if v <> 'igual' then raise exception 'FALHOU 2: recalculou sem mudança (%)', v; end if;

  -- 3. Materializar faz a FALTA aparecer (quinta 03/12 sem batida).
  perform public.ponto_materializar('2026-12-03', '2026-12-03');
  select * into d from public.ponto_dia where funcionario_id = '00000000-0000-4000-8000-0000000000aa' and data = '2026-12-03';
  if d.status <> 'critico' or not ('sem_marcacao' = any(d.flags)) or d.saldo_min <> -520 then
    raise exception 'FALHOU 3: falta não apareceu (% % %)', d.status, d.flags, d.saldo_min;
  end if;
  if not exists (select 1 from public.ponto_excecao where funcionario_id = '00000000-0000-4000-8000-0000000000aa'
                 and data = '2026-12-03' and tipo = 'sem_marcacao' and dono = 'rh' and status = 'aberta') then
    raise exception 'FALHOU 3: exceção sem_marcacao não nasceu';
  end if;
end $$;

-- 4. As batidas chegaram (RH ajustou no Pontotel e reimportou) → exceção some sozinha.
insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, cpf, funcionario_id, data_hora, data_ref, payload, hash)
select 'NOVA', 'afd', 'AFD:teste3:' || h, '00000000272', '00000000-0000-4000-8000-0000000000aa',
       ('2026-12-03 ' || h || '-03')::timestamptz, '2026-12-03', '{}', 'h'
from unnest(array['07:30','11:30','12:50','17:30']) h;
do $$
declare d record; e record;
begin
  perform public.ponto_calcular_dia('00000000-0000-4000-8000-0000000000aa', '2026-12-03');
  select * into d from public.ponto_dia where funcionario_id = '00000000-0000-4000-8000-0000000000aa' and data = '2026-12-03';
  if d.status <> 'ok' or d.saldo_min <> 0 then raise exception 'FALHOU 4: dia % saldo %', d.status, d.saldo_min; end if;
  select * into e from public.ponto_excecao where funcionario_id = '00000000-0000-4000-8000-0000000000aa'
    and data = '2026-12-03' and tipo = 'sem_marcacao';
  if e.status <> 'resolvida' or not e.auto_resolvida then
    raise exception 'FALHOU 4: exceção não resolveu sozinha (% %)', e.status, e.auto_resolvida;
  end if;

  -- 5. Pedido de ajuste aguardando aparece no dia.
  insert into public.ponto_pedido_ajuste (funcionario_id, data, setor, tipo, hora_sugerida, motivo, pedido_por)
  values ('00000000-0000-4000-8000-0000000000aa', '2026-12-02', 'Peças', 'incluir', '2026-12-02 12:50-03',
          'Teste de pedido', '00000000-0000-4000-8000-0000000000bb');
  perform public.ponto_calcular_dia('00000000-0000-4000-8000-0000000000aa', '2026-12-02');
  select * into d from public.ponto_dia where funcionario_id = '00000000-0000-4000-8000-0000000000aa' and data = '2026-12-02';
  if not ('ajuste_pendente' = any(d.flags)) then raise exception 'FALHOU 5: pedido de ajuste não apareceu (%)', d.flags; end if;

  -- 6. Natal = folga; limites do recálculo; dia de competência da batida da madrugada.
  perform public.ponto_materializar('2026-12-25', '2026-12-25');
  select * into d from public.ponto_dia where funcionario_id = '00000000-0000-4000-8000-0000000000aa' and data = '2026-12-25';
  if d.status <> 'folga' then raise exception 'FALHOU 6: Natal deu %', d.status; end if;
  begin
    perform public.ponto_recalcular(null, '2026-12-01', '2026-12-08');
    raise exception 'FALHOU 6: aceitou recalcular 8 dias de todos';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
  if public.ponto_data_ref('2026-12-04 01:30-03') <> date '2026-12-03' then
    raise exception 'FALHOU 6: batida 01:30 caiu em %', public.ponto_data_ref('2026-12-04 01:30-03');
  end if;
end $$;

-- 7. O navegador não executa o motor.
set local role authenticated;
do $$
begin
  begin
    perform public.ponto_calc_dia('{}');
    raise exception 'FALHOU 7: authenticated executa o motor';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
