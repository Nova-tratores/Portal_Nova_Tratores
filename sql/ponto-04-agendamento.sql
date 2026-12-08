-- ════════════════════════════════════════════════════════════════════
-- PONTO 04 — Robô noturno do espelho de pessoas (08/12/2026).
-- Todo dia às 05:50: copia os funcionários do RH para ponto_pessoa, liga a jornada padrão
-- em quem não tem e calcula os últimos 7 dias (é isso que faz a falta aparecer).
-- Só lê o RH e grava no portal; não chama a Omie. Tarefa: src/lib/agendador/tarefas.ts.
-- Rode DEPOIS de publicar o código (antes disso o worker não conhece a tarefa).
-- Idempotente.
-- ════════════════════════════════════════════════════════════════════
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('ponto-pessoas', 'ponto-pessoas', 'Ponto: pessoas do RH e dias da semana', 'RH',
   'Copia os funcionários do RH para o ponto (sem salário), liga a jornada padrão em quem não tem e calcula os últimos 7 dias, para a falta aparecer.',
   'diario', '05:50', 'rapido', false, null, 5, true)
on conflict (chave) do nothing;
