-- Rodar no projeto citrhumdkfivdzbmayde (PORTAL). Só dados, sem schema novo.
-- Qualidade das visitas para o supervisor (José, 10/12/2026):
--   vendas-qualidade-semanal  segunda 07:40 → e-mail com as visitas da semana por vendedor (fora da meta grifado)
--   vendas-funil-supervisor   seg–sáb 08:00 → sino do portal: negócio com fechamento vencido ou 15 dias parado
-- Tarefas em src/lib/agendador/tarefas.ts; envio em src/lib/vendas-app/qualidade-semanal-server.ts.
-- Destinatários e quem recebe o sino: Dev → Envios de e-mail, chave vendas_qualidade_semanal (começa DESLIGADO).
-- Os avisos usam vendas_push_enviados (vendas-pwa/supabase-push.sql) para não repetir.

insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, dias_semana, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('vendas-qualidade-semanal', 'vendas-qualidade-semanal', 'Comercial: qualidade das visitas (e-mail semanal)', 'Comercial',
   'Segunda 07:40: e-mail ao supervisor com as visitas da semana anterior por vendedor — frota marcada, data de retorno, "vamos conversar", interesse sem negócio, "implemento" genérico, negócios parados e missões. Destinatários em Dev → Envios de e-mail (vendas_qualidade_semanal).',
   'semanal', '07:40', '{1}', 'rapido', false, null, 10, true),
  ('vendas-funil-supervisor', 'vendas-funil-supervisor', 'Comercial: negócios parados (sino do supervisor)', 'Comercial',
   'Seg–sáb 08:00: avisa no sino do portal os negócios dos vendedores com o fechamento vencido ou 15 dias sem atualização. Um aviso por negócio (de novo só se vencer outra data ou passar mais 15 dias).',
   'diario', '08:00', '{1,2,3,4,5,6}', 'rapido', false, null, 5, true)
on conflict (chave) do update set hora = excluded.hora, dias_semana = excluded.dias_semana, descricao = excluded.descricao, ativo = true;

insert into email_envios_config (chave, ativo, destinatarios, cc, bcc, parametros, atualizado_em, atualizado_por)
values ('vendas_qualidade_semanal', false, array[]::text[], array[]::text[], array[]::text[], '{"avisar":""}'::jsonb, now(), 'Claude (pedido do José, 10/12/2026)')
on conflict (chave) do nothing;

-- Conferência:
-- select chave, tipo, hora, dias_semana, ativo from agendamentos where chave like 'vendas-%';
-- select chave, ativo, destinatarios, parametros from email_envios_config where chave = 'vendas_qualidade_semanal';
