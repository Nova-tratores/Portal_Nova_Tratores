-- ════════════════════════════════════════════════════════════════════
-- Teste das ações (GATE 2). Roda dentro de begin … rollback: NÃO grava nada.
-- Pré-requisito: ponto-01 a 07 aplicados. Passou = termina no "OK" proposital.
-- ════════════════════════════════════════════════════════════════════
begin;

insert into public.ponto_pessoa (id, nome, cpf, empresa_contrato, empresa_ponto, setor, portal_user_id) values
  ('00000000-0000-4000-8000-0000000000c1', 'TESTE TROCA', '00000000353', 'NOVA', 'NOVA', 'Peças', '00000000-0000-4000-8000-00000000aaa1'),
  ('00000000-0000-4000-8000-0000000000c2', 'TESTE NAO AUT', '00000000434', 'NOVA', 'NOVA', 'Peças', null);
insert into public.ponto_jornada_atribuicao (funcionario_id, modelo_id, vigencia)
select f, id, daterange('2026-11-01', null)
from public.ponto_jornada_modelo, unnest(array['00000000-0000-4000-8000-0000000000c1'::uuid, '00000000-0000-4000-8000-0000000000c2'::uuid]) f
where empresa_ponto = 'NOVA' and nome = 'Padrão 8h40 seg–sex';

-- Quarta 02/12 (c1) e quinta 03/12 (c2): almoço de 1h e saída 17:10 = troca sem aprovação.
insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, cpf, funcionario_id, data_hora, data_ref, payload, hash)
select 'NOVA', 'afd', 'AFD:teste:' || f || ':' || h, null, f, (d || ' ' || h || '-03')::timestamptz, d::date, '{}', 'h'
from (values ('00000000-0000-4000-8000-0000000000c1'::uuid, '2026-12-02'), ('00000000-0000-4000-8000-0000000000c2'::uuid, '2026-12-03')) v(f, d),
     unnest(array['07:30','11:30','12:30','17:10']) h;

do $$
declare
  c1 uuid := '00000000-0000-4000-8000-0000000000c1'; c2 uuid := '00000000-0000-4000-8000-0000000000c2';
  u  uuid := '00000000-0000-4000-8000-00000000aaa1';    -- login do c1
  lid uuid := '00000000-0000-4000-8000-00000000bbb1';   -- líder
  e1 uuid; e2 uuid; d record; v uuid; n int; ok boolean;
begin
  perform public.ponto_calcular_dia(c1, '2026-12-02');
  perform public.ponto_calcular_dia(c2, '2026-12-03');
  select id into e1 from public.ponto_excecao where funcionario_id = c1 and data = '2026-12-02' and tipo = 'troca_sem_aprovacao' and status = 'aberta';
  select id into e2 from public.ponto_excecao where funcionario_id = c2 and data = '2026-12-03' and tipo = 'troca_sem_aprovacao' and status = 'aberta';
  if e1 is null or e2 is null then raise exception 'FALHOU 0: pendências de troca não nasceram'; end if;

  -- 1. Sem termo não há concessão.
  ok := false;
  begin perform public.ponto_excecao_decidir_troca(e1, 'aprovar', 'combinado com o líder', lid);
  exception when raise_exception then ok := sqlerrm like '%sem termo%'; end;
  if not ok then raise exception 'FALHOU 1: aprovou sem termo'; end if;

  -- 2. Com termo, "Aprovar retroativa" → dia ok, saldo 0, pendência resolvida com acao troca_retroativa.
  perform public.ponto_termo_registrar(c1, 'v1', '2026-11-20', 'termos/teste.pdf', lid);
  perform public.ponto_excecao_decidir_troca(e1, 'aprovar', 'combinado com o líder', lid);
  select * into d from public.ponto_dia where funcionario_id = c1 and data = '2026-12-02';
  if d.status <> 'ok' or d.saldo_min <> 0 or d.troca_id is null then
    raise exception 'FALHOU 2: dia % saldo %', d.status, d.saldo_min;
  end if;
  if (select acao from public.ponto_excecao where id = e1) is distinct from 'troca_retroativa' then
    raise exception 'FALHOU 2b: pendência não ficou como troca_retroativa';
  end if;

  -- 3. "Não autorizar" mantém o saldo real e avisa o RH.
  perform public.ponto_excecao_decidir_troca(e2, 'nao_autorizar', 'não combinou antes', lid);
  select * into d from public.ponto_dia where funcionario_id = c2 and data = '2026-12-03';
  if d.troca_id is not null or (select acao from public.ponto_excecao where id = e2) <> 'nao_autorizada'
     or not exists (select 1 from public.ponto_excecao where funcionario_id = c2 and data = '2026-12-03'
                    and tipo = 'troca_nao_autorizada' and dono = 'rh') then
    raise exception 'FALHOU 3: não autorizar';
  end if;
  perform public.ponto_calcular_dia(c2, '2026-12-03');   -- recalcular não reabre a decisão
  if (select status from public.ponto_excecao where id = e2) <> 'resolvida' then raise exception 'FALHOU 3b: reabriu'; end if;

  -- 4. Ninguém concede troca a si mesmo.
  ok := false;
  begin perform public.ponto_troca_conceder(c1, 'pontual', '2026-12-09', null, null, 20, 'teste', 'pedido', null, u);
  exception when raise_exception then ok := sqlerrm like '%si mesmo%'; end;
  if not ok then raise exception 'FALHOU 4: concedeu a si mesmo'; end if;

  -- 5. Sem sobreposição: recorrente às quartas a partir de 01/12 bate com a pontual de 02/12.
  ok := false;
  begin perform public.ponto_troca_conceder(c1, 'recorrente', '2026-12-01', null, '{3}', 20, 'toda quarta', 'pedido', null, lid);
  exception when raise_exception then ok := sqlerrm like '%já existe troca%'; end;
  if not ok then raise exception 'FALHOU 5: aceitou sobreposição'; end if;
  -- …mas às sextas pode, e o almoço de 80 − 20 = 60 passa.
  v := public.ponto_troca_conceder(c1, 'recorrente', '2026-12-01', null, '{5}', 20, 'toda sexta', 'pedido', null, lid);
  -- Cancelar não vale para troca que já começou; revogar sim (de hoje em diante).
  ok := false;
  begin perform public.ponto_troca_cancelar(v, 'teste', lid);
  exception when raise_exception then ok := sqlerrm like '%já começou%'; end;
  if not ok then raise exception 'FALHOU 5b: cancelou troca já começada'; end if;
  perform public.ponto_troca_revogar(v, public.ponto_hoje(), 'acabou a necessidade', lid);
  if (select status from public.ponto_troca where id = v) <> 'revogada' then raise exception 'FALHOU 5c: revogar'; end if;

  -- 6. Pedido de ajuste: dia com 3 batidas → pede "incluir 17:10" → a importação traz a batida → "feito" sozinho.
  insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, funcionario_id, data_hora, data_ref, payload, hash)
  select 'NOVA', 'afd', 'AFD:teste:c1:04:' || h, c1, ('2026-12-04 ' || h || '-03')::timestamptz, '2026-12-04', '{}', 'h'
  from unnest(array['07:30','11:30','12:50']) h;
  perform public.ponto_calcular_dia(c1, '2026-12-04');
  v := public.ponto_pedido_ajuste_criar(c1, '2026-12-04', 'incluir', '2026-12-04 17:30-03', null, 'esqueceu de bater a saída', lid);
  if not exists (select 1 from public.ponto_dia where funcionario_id = c1 and data = '2026-12-04'
                 and 'ajuste_pendente'::text = any(flags)) then
    raise exception 'FALHOU 6: dia sem a flag ajuste_pendente';
  end if;
  insert into public.ponto_marcacao (empresa_ponto, fonte, chave_origem, funcionario_id, data_hora, data_ref, payload, hash, importado_em)
  values ('NOVA', 'afd', 'AFD:teste:c1:04:saida', c1, '2026-12-04 17:31-03', '2026-12-04', '{}', 'h', now() + interval '1 second');
  n := public.ponto_importacao_fechar(null, jsonb_build_array(jsonb_build_object('f', c1, 'd', '2026-12-04')), null);
  if (select status from public.ponto_pedido_ajuste where id = v) <> 'feito' then raise exception 'FALHOU 6b: pedido não foi resolvido pela importação'; end if;

  -- 7. Ocorrência (atestado) recalcula o dia.
  v := public.ponto_ocorrencia_salvar(null, c2, 'atestado', '2026-12-07', '2026-12-07', null, 'consulta', true, lid);
  select * into d from public.ponto_dia where funcionario_id = c2 and data = '2026-12-07';
  if d.ocorrencia_id is distinct from v then raise exception 'FALHOU 7: dia não pegou a ocorrência'; end if;
  perform public.ponto_ocorrencia_excluir(v, lid);
  if (select ocorrencia_id from public.ponto_dia where funcionario_id = c2 and data = '2026-12-07') is not null then
    raise exception 'FALHOU 7b: excluir não recalculou';
  end if;

  -- 8. Competência fechada: ninguém altera; reabrir (com motivo) libera e fica na auditoria.
  ok := false;
  begin perform public.ponto_competencia_fechar('NOVA', '2026-12-01', lid);
  exception when raise_exception then ok := sqlerrm like '%já terminou%'; end;
  if not ok then raise exception 'FALHOU 8: fechou mês em andamento'; end if;
  n := public.ponto_competencia_fechar('NOVA', '2026-11-01', lid);
  if not exists (select 1 from public.ponto_dia where funcionario_id = c1 and data = '2026-11-10' and congelado) then
    raise exception 'FALHOU 8b: dias de novembro não congelaram';
  end if;
  ok := false;
  begin perform public.ponto_ocorrencia_salvar(null, c1, 'folga', '2026-11-10', '2026-11-10', null, null, true, lid);
  exception when raise_exception then ok := sqlerrm like '%fechado%'; end;
  if not ok then raise exception 'FALHOU 8c: alterou mês fechado'; end if;
  n := public.ponto_competencia_reabrir('NOVA', '2026-11-01', 'ajuste de atestado', lid);
  if exists (select 1 from public.ponto_dia where funcionario_id = c1 and data = '2026-11-10' and congelado)
     or not exists (select 1 from public.ponto_auditoria where tabela = 'ponto_competencia' and acao = 'REABRIR') then
    raise exception 'FALHOU 8d: reabrir';
  end if;

  -- 9. Regra com vigência: muda a partir de 05/12, o passado fica com a antiga.
  perform public.ponto_regra_salvar('NOVA', '2026-12-05', '{"tolerancia_marcacao_min": 6}', '2026-12-08');
  if (select tolerancia_marcacao_min from public.ponto_regra where empresa_ponto = 'NOVA' and vigencia @> date '2026-12-04') <> 5
     or (select tolerancia_marcacao_min from public.ponto_regra where empresa_ponto = 'NOVA' and vigencia @> date '2026-12-05') <> 6 then
    raise exception 'FALHOU 9: vigência da regra';
  end if;

  -- 10. Feriado municipal novo faz o dia virar folga.
  perform public.ponto_feriado_salvar('NOVA', '2026-12-07', 'Teste municipal', 'municipal', false);
  if (select previsto_min from public.ponto_dia where funcionario_id = c2 and data = '2026-12-07') <> 0 then
    raise exception 'FALHOU 10: feriado não zerou o previsto';
  end if;

  -- 11. Toda ação ficou na auditoria com quem fez.
  if not exists (select 1 from public.ponto_auditoria where tabela = 'ponto_troca' and user_id = lid)
     or not exists (select 1 from public.ponto_auditoria where tabela = 'ponto_excecao' and user_id = lid) then
    raise exception 'FALHOU 11: auditoria sem o autor';
  end if;
end $$;

do $$ begin raise exception 'OK: ações do ponto passaram (rollback, nada gravado)'; end $$;
rollback;
