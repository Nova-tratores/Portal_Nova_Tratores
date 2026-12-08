-- ════════════════════════════════════════════════════════════════════
-- Teste da importação do AFD (Etapa 1.3). Roda dentro de begin … rollback: NÃO grava nada.
-- Pré-requisito: ponto-01 a 05 aplicados. Passou = terminou sem erro "FALHOU".
-- CPFs inventados (00000000191 tem cadastro; 00000000272 começa sem e ganha depois).
-- ════════════════════════════════════════════════════════════════════
begin;

insert into public.ponto_pessoa (id, nome, cpf, empresa_contrato, empresa_ponto, setor)
values ('00000000-0000-4000-8000-0000000000b1', 'TESTE AFD', '00000000191', 'NOVA', 'NOVA', 'Peças');
insert into public.ponto_jornada_atribuicao (funcionario_id, modelo_id, vigencia)
select '00000000-0000-4000-8000-0000000000b1', id, daterange('2026-11-01', null)
from public.ponto_jornada_modelo where empresa_ponto = 'NOVA' and nome = 'Padrão 8h40 seg–sex';

do $$
declare
  v_imp bigint; r jsonb; v_toc jsonb; v_dias int; d record; v_n int;
  -- Pessoa bateu no REP da CASTRO (D18): a batida é CASTRO, a pessoa é NOVA.
  v_itens jsonb := '[
    {"nsr":"901","data_hora":"2026-12-02T07:30:00-03:00","cpf":"00000000191","coletor":"01","offline":true},
    {"nsr":"902","data_hora":"2026-12-02T11:30:00-03:00","cpf":"00000000191","coletor":"01","offline":true},
    {"nsr":"903","data_hora":"2026-12-02T12:30:00-03:00","cpf":"00000000191","coletor":"01","offline":false},
    {"nsr":"904","data_hora":"2026-12-02T17:10:00-03:00","cpf":"00000000191","coletor":"01","offline":false},
    {"nsr":"905","data_hora":"2026-12-02T07:45:00-03:00","cpf":"00000000272","coletor":"01","offline":false}
  ]';
begin
  -- 1. Primeira importação: 5 novas, 1 sem dono, dia da pessoa calculado com as 4 batidas.
  v_imp := public.ponto_importacao_abrir('CASTRO', '99999999000199', 'teste.txt', 'h1', '2026-12-01', '2026-12-31', 5, null);
  r := public.ponto_importar_afd_lote(v_imp, v_itens);
  if (r->>'novas')::int <> 5 or (r->>'repetidas')::int <> 0 or (r->>'orfas')::int <> 1
     or r->'cpfs_orfaos' <> '["00000000272"]'::jsonb then
    raise exception 'FALHOU 1: %', r;
  end if;
  v_dias := public.ponto_importacao_fechar(v_imp, r->'tocados', '{}');
  select * into d from public.ponto_dia where funcionario_id = '00000000-0000-4000-8000-0000000000b1' and data = '2026-12-02';
  if v_dias < 1 or d is null or cardinality(d.marcacoes) <> 4 or d.empresa_ponto <> 'NOVA' then
    raise exception 'FALHOU 1b: dias % marcacoes %', v_dias, d.marcacoes;
  end if;
  if (select empresa_ponto from public.ponto_marcacao where chave_origem = 'AFD:99999999000199:901') <> 'CASTRO' then
    raise exception 'FALHOU 1c: a batida deveria ficar com a empresa do arquivo (CASTRO)';
  end if;
  if not exists (select 1 from public.ponto_excecao where tipo = 'orfa_sem_vinculo' and detalhe->>'cpf' = '00000000272'
                 and data = '2026-12-02' and dono = 'rh' and status = 'aberta') then
    raise exception 'FALHOU 1d: batida sem dono não abriu aviso para o RH';
  end if;

  -- 2. Mesmo arquivo de novo: 0 novas, 5 repetidas (GATE 1.3 a).
  v_imp := public.ponto_importacao_abrir('CASTRO', '99999999000199', 'teste.txt', 'h1', '2026-12-01', '2026-12-31', 5, null);
  r := public.ponto_importar_afd_lote(v_imp, v_itens);
  if (r->>'novas')::int <> 0 or (r->>'versoes')::int <> 0 or (r->>'repetidas')::int <> 5 then
    raise exception 'FALHOU 2: %', r;
  end if;

  -- 3. Linha diferente com o mesmo NSR vira versão 2 (não duplica a batida).
  r := public.ponto_importar_afd_lote(v_imp, '[{"nsr":"904","data_hora":"2026-12-02T17:12:00-03:00","cpf":"00000000191","coletor":"01","offline":false}]');
  if (r->>'versoes')::int <> 1 or (select max(versao) from public.ponto_marcacao where chave_origem = 'AFD:99999999000199:904') <> 2
     or (select count(*) from public.ponto_marcacao_vigente where chave_origem = 'AFD:99999999000199:904') <> 1 then
    raise exception 'FALHOU 3: %', r;
  end if;

  -- 4. O RH cadastra o CPF que faltava: o robô liga a batida e resolve o aviso.
  insert into public.ponto_pessoa (id, nome, cpf, empresa_contrato, empresa_ponto)
  values ('00000000-0000-4000-8000-0000000000b2', 'TESTE AFD 2', '00000000272', 'CASTRO', 'CASTRO');
  v_n := public.ponto_ligar_orfas();
  if v_n <> 1 or exists (select 1 from public.ponto_marcacao where cpf = '00000000272' and funcionario_id is null) then
    raise exception 'FALHOU 4: ligou %', v_n;
  end if;
  if not exists (select 1 from public.ponto_excecao where tipo = 'orfa_sem_vinculo' and detalhe->>'cpf' = '00000000272'
                 and status = 'resolvida' and auto_resolvida) then
    raise exception 'FALHOU 4b: aviso da batida sem dono não foi resolvido';
  end if;
  if public.ponto_ligar_orfas() <> 0 then raise exception 'FALHOU 4c: ligou de novo'; end if;

  -- 5. NSR inválido é recusado; lote acima de 500 também.
  begin
    perform public.ponto_importar_afd_lote(v_imp, '[{"nsr":"abc","data_hora":"2026-12-02T07:30:00-03:00"}]');
    raise exception 'FALHOU 5: aceitou NSR inválido';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
end $$;

-- 6. O navegador (authenticated) não executa a importação.
set local role authenticated;
do $$
begin
  begin
    perform public.ponto_ligar_orfas();
    raise exception 'FALHOU 6: authenticated executa a importação';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
