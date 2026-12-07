-- Saúde das IAs (07/12/2026). Código: src/lib/ti/saudeIA.ts. Todo dia 08:00 testa OpenAI e Claude; sem crédito → aviso só para o T.I.
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('ti-saude-ia', 'ti-saude-ia', 'Crédito das IAs (OpenAI e Claude)', 'T.I.',
   'Testa se OpenAI e Claude têm crédito; se faltar, avisa o T.I. no sino (1 vez por dia).',
   'diario', '08:00', null, null, null, null, '{}', 'rapido', false, null, 5, true)
on conflict (chave) do nothing;
-- Rollback: delete from agendamentos where chave = 'ti-saude-ia';
