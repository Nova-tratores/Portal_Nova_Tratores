-- ════════════════════════════════════════════════════════════════════
-- PONTO 02 — Dados iniciais (Etapa 1.1, 08/12/2026). Rodar depois do ponto-01-schema.sql.
--   • Jornada "Padrão 8h40 seg–sex" (NOVA e CASTRO): 07:30 / 11:30 / 12:50 / 17:30,
--     sábado e domingo folga. Escala 43h20 (2.600 min) × contrato 42h (2.520 min).
--   • Regra desde 01/12/2026 (início combinado com o José): tolerância 5 min por batida, 10 por dia.
--   • Feriados nacionais 2026–2027 + 9 de julho (SP).
--     Carnaval e Corpus Christi são ponto facultativo: o RH inclui como 'ponte' se a empresa fechar.
--     TODO RH: feriados municipais de Piraju (tela de configuração, Etapa 1.4).
--   • Competência aberta de dezembro/2026 (mês civil).
-- Idempotente: não sobrescreve o que o RH já tiver mudado.
-- ════════════════════════════════════════════════════════════════════

insert into public.ponto_jornada_modelo (empresa_ponto, nome, carga_contratual_semanal_min)
select e, 'Padrão 8h40 seg–sex', 2520
from unnest(array['NOVA','CASTRO']) e
on conflict (empresa_ponto, nome) do nothing;

insert into public.ponto_jornada_modelo_dia (modelo_id, isodow, entrada, saida_intervalo, volta_intervalo, saida, folga)
select m.id, d, case when d <= 5 then time '07:30' end, case when d <= 5 then time '11:30' end,
       case when d <= 5 then time '12:50' end, case when d <= 5 then time '17:30' end, d > 5
from public.ponto_jornada_modelo m
cross join generate_series(1, 7) d
where m.nome = 'Padrão 8h40 seg–sex'
on conflict (modelo_id, isodow) do nothing;

insert into public.ponto_regra (empresa_ponto, vigencia)
select e, daterange('2026-12-01', null, '[)')
from unnest(array['NOVA','CASTRO']) e
where not exists (select 1 from public.ponto_regra r where r.empresa_ponto = e);

insert into public.ponto_feriado (empresa_ponto, data, descricao, tipo)
select e, f.data::date, f.descricao, f.tipo
from unnest(array['NOVA','CASTRO']) e
cross join (values
  ('2026-01-01','Confraternização Universal','nacional'),
  ('2026-04-03','Sexta-feira Santa','nacional'),
  ('2026-04-21','Tiradentes','nacional'),
  ('2026-05-01','Dia do Trabalho','nacional'),
  ('2026-07-09','Revolução Constitucionalista','estadual'),
  ('2026-09-07','Independência','nacional'),
  ('2026-10-12','Nossa Senhora Aparecida','nacional'),
  ('2026-11-02','Finados','nacional'),
  ('2026-11-15','Proclamação da República','nacional'),
  ('2026-11-20','Consciência Negra','nacional'),
  ('2026-12-25','Natal','nacional'),
  ('2027-01-01','Confraternização Universal','nacional'),
  ('2027-03-26','Sexta-feira Santa','nacional'),
  ('2027-04-21','Tiradentes','nacional'),
  ('2027-05-01','Dia do Trabalho','nacional'),
  ('2027-07-09','Revolução Constitucionalista','estadual'),
  ('2027-09-07','Independência','nacional'),
  ('2027-10-12','Nossa Senhora Aparecida','nacional'),
  ('2027-11-02','Finados','nacional'),
  ('2027-11-15','Proclamação da República','nacional'),
  ('2027-11-20','Consciência Negra','nacional'),
  ('2027-12-25','Natal','nacional')
) as f(data, descricao, tipo)
on conflict (empresa_ponto, data) do nothing;

insert into public.ponto_competencia (empresa_ponto, periodo)
select e, daterange('2026-12-01', '2027-01-01', '[)')
from unnest(array['NOVA','CASTRO']) e
where not exists (select 1 from public.ponto_competencia c
                  where c.empresa_ponto = e and c.periodo && daterange('2026-12-01', '2027-01-01', '[)'));
