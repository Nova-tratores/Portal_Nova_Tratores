-- ════════════════════════════════════════════════════════════════════
-- Teste da Etapa 1.1 do ponto. Roda dentro de begin … rollback: NÃO grava nada.
-- Pré-requisito: ponto-01-schema.sql e ponto-02-seed.sql aplicados (ou rodados
-- antes, na mesma transação). Passou = terminou sem erro. Falhou = erro "FALHOU: …".
-- (No lugar do teste de RLS por líder do PROMPT: o portal usa banco fechado +
--  guarda nas rotas, então aqui se prova que anon/authenticated não leem NADA.)
-- ════════════════════════════════════════════════════════════════════
begin;

-- 1. Divergência da escala: 2600 | 2520 | +80 nos dois modelos padrão.
do $$
declare r record; n int := 0;
begin
  for r in select * from public.ponto_v_divergencia_escala where nome = 'Padrão 8h40 seg–sex' loop
    n := n + 1;
    if (r.carga_escala_semanal_min, r.carga_contratual_semanal_min, r.delta_min) <> (2600, 2520, 80) then
      raise exception 'FALHOU divergência %: % | % | %', r.empresa_ponto, r.carga_escala_semanal_min, r.carga_contratual_semanal_min, r.delta_min;
    end if;
  end loop;
  if n <> 2 then raise exception 'FALHOU: esperava 2 modelos padrão (NOVA e CASTRO), achou %', n; end if;
end $$;

-- 2. Colunas calculadas do dia da jornada: 520 trabalhados, 80 de almoço; sábado = folga 0.
do $$
declare c int; i int;
begin
  select carga_prevista_min, intervalo_previsto_min into c, i
  from public.ponto_jornada_modelo_dia d join public.ponto_jornada_modelo m on m.id = d.modelo_id
  where m.empresa_ponto = 'NOVA' and d.isodow = 1;
  if (c, i) <> (520, 80) then raise exception 'FALHOU segunda: % / %', c, i; end if;
  select carga_prevista_min into c
  from public.ponto_jornada_modelo_dia d join public.ponto_jornada_modelo m on m.id = d.modelo_id
  where m.empresa_ponto = 'NOVA' and d.isodow = 6;
  if c <> 0 then raise exception 'FALHOU sábado: %', c; end if;
end $$;

-- 3. Formatação e dias úteis.
do $$
begin
  if public.ponto_fmt_min(2605) <> '43h25' then raise exception 'FALHOU fmt 2605: %', public.ponto_fmt_min(2605); end if;
  if public.ponto_fmt_min(-15) <> '−15 min' then raise exception 'FALHOU fmt -15: %', public.ponto_fmt_min(-15); end if;
  if public.ponto_fmt_min(65, true) <> '+1h05' then raise exception 'FALHOU fmt +65: %', public.ponto_fmt_min(65, true); end if;
  -- 24/12/2026 (qui) + 1 dia útil: 25 é Natal, 26–27 fim de semana → 28/12.
  if public.ponto_dias_uteis_apos('2026-12-24', 1, 'NOVA') <> date '2026-12-28' then
    raise exception 'FALHOU dias úteis: %', public.ponto_dias_uteis_apos('2026-12-24', 1, 'NOVA');
  end if;
end $$;

-- Pessoa de teste (some no rollback).
insert into public.ponto_pessoa (id, nome, cpf, empresa_contrato, empresa_ponto, setor)
values ('00000000-0000-4000-8000-000000000001', 'TESTE PONTO', '00000000191', 'LEONARDO', 'CASTRO', 'Peças');
insert into public.ponto_jornada_atribuicao (funcionario_id, modelo_id, vigencia)
select '00000000-0000-4000-8000-000000000001', id, daterange('2026-11-01', null)
from public.ponto_jornada_modelo where empresa_ponto = 'CASTRO' and nome = 'Padrão 8h40 seg–sex';

-- 4. Marcação é append-only; só deixa ligar uma órfã à pessoa.
insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, cpf, data_hora, data_ref, payload, hash)
values ('CASTRO', 'afd', 'AFD:teste:1', '00000000191', '2026-12-01 07:28-03', '2026-12-01', '{}', 'h');
do $$
begin
  begin
    update public.ponto_marcacao set data_hora = data_hora + interval '1 min' where chave_origem = 'AFD:teste:1';
    raise exception 'FALHOU: mudou o horário de uma batida';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
  begin
    delete from public.ponto_marcacao where chave_origem = 'AFD:teste:1';
    raise exception 'FALHOU: apagou uma batida';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
  update public.ponto_marcacao set funcionario_id = '00000000-0000-4000-8000-000000000001'
  where chave_origem = 'AFD:teste:1';   -- ligar a órfã: permitido
  if not exists (select 1 from public.ponto_marcacao_vigente where funcionario_id = '00000000-0000-4000-8000-000000000001') then
    raise exception 'FALHOU: órfã não foi ligada';
  end if;
end $$;

-- 5. Auditoria grava e não pode ser alterada.
insert into public.ponto_feriado (empresa_ponto, data, descricao, tipo) values ('NOVA', '2027-08-15', 'Teste', 'municipal');
do $$
begin
  if not exists (select 1 from public.ponto_auditoria where tabela = 'ponto_feriado' and acao = 'INSERT' and registro_id = 'NOVA:2027-08-15') then
    raise exception 'FALHOU: auditoria não registrou o feriado';
  end if;
  begin
    delete from public.ponto_auditoria;
    raise exception 'FALHOU: apagou a auditoria';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
end $$;

-- 6. Regra não pode ter duas vigências ao mesmo tempo.
do $$
begin
  begin
    insert into public.ponto_regra (empresa_ponto, vigencia) values ('NOVA', daterange('2027-01-01', null));
    raise exception 'FALHOU: aceitou duas regras na mesma data';
  exception when exclusion_violation then null;
  end;
end $$;

-- 7. Semana: 5 dias de 8h40 cumpridos → 43h20, contrato 42h, +1h20 acima do contrato.
insert into public.ponto_dia (funcionario_id, data, empresa_ponto, empresa_contrato, setor, modelo_id,
                              previsto_min, trabalhado_min, saldo_min, status, hash_entrada, versao_motor)
select '00000000-0000-4000-8000-000000000001', d::date, 'CASTRO', 'LEONARDO', 'Peças',
       (select id from public.ponto_jornada_modelo where empresa_ponto = 'CASTRO' and nome = 'Padrão 8h40 seg–sex'),
       520, 520, 0, 'ok', 't', 1
from generate_series('2026-11-30'::date, '2026-12-04'::date, interval '1 day') d;
do $$
declare s record;
begin
  select * into s from public.ponto_v_semana
  where funcionario_id = '00000000-0000-4000-8000-000000000001' and semana = '2026-11-30';
  if (s.previsto_min, s.trabalhado_min, s.contrato_proporcional_min, s.acima_contrato_min, s.projecao_min)
     <> (2600, 2600, 2520, 80, 2600) then
    raise exception 'FALHOU semana: prev % trab % contrato % acima % proj %',
      s.previsto_min, s.trabalhado_min, s.contrato_proporcional_min, s.acima_contrato_min, s.projecao_min;
  end if;
  if s.texto_projecao <> 'fecha 43h20 · 0 min vs escala · +1h20 vs contrato 42h00' then
    raise exception 'FALHOU texto: %', s.texto_projecao;
  end if;
end $$;

-- 8. Banco fechado: anon e authenticated não leem NENHUMA tabela/view do ponto.
set local role authenticated;
do $$
declare r record; abertas text[] := '{}';
begin
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname like 'ponto\_%' and c.relkind in ('r','v') loop
    begin
      execute format('select 1 from public.%I limit 1', r.relname);
      abertas := abertas || r.relname;
    exception when insufficient_privilege then null;
    end;
  end loop;
  if cardinality(abertas) > 0 then raise exception 'FALHOU: authenticated lê %', abertas; end if;
end $$;
reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.ponto_marcacao limit 1;
    raise exception 'FALHOU: anon lê ponto_marcacao';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
