-- Fotos da semana (07/12/2026). Código: src/lib/marketing/robo/fotosDaSemana.ts.
-- Toda sexta às 07:00 cria uma tarefa para o José Ortiz com até 5 implementos do estoque para fotografar no pátio
-- (os que têm menos fotos boas no Banco ou fotos mais repetidas nos posts) + aviso no sino.
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('marketing-fotos-da-semana', 'marketing-fotos-da-semana', 'Fotos da semana (implementos)', 'Marketing',
   'Toda sexta: tarefa para o José tirar fotos novas dos implementos do estoque que mais precisam.',
   'semanal', '07:00', null, null, null, '{5}', '{}', 'rapido', false, null, 10, true)
on conflict (chave) do nothing;
-- Rollback: delete from agendamentos where chave = 'marketing-fotos-da-semana';
