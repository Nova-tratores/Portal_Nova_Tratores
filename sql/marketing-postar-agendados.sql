-- Publicar sozinho os posts "Pronto" no Instagram e no Facebook na hora marcada (30/11/2026).
-- Tarefa 'marketing-postar-agendados' em src/lib/agendador/tarefas.ts → lib/marketing/redes/publicar.ts.
-- MARKETING_POSTAR_AGENDADOS=off desliga.
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('marketing-postar-agendados', 'marketing-postar-agendados', 'Postar os posts agendados', 'Marketing',
   'Publica no Instagram e no Facebook os posts do calendário marcados como Pronto quando chega a hora (até 12 h depois). Avisa o José quando sai.',
   'intervalo', null, 2, null, null, null, '{}', 'rapido', false, null, 10, true)
on conflict (chave) do nothing;

-- Rollback: delete from agendamentos where chave = 'marketing-postar-agendados';
