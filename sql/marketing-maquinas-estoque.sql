-- Máquinas do estoque no Marketing (02/12/2026). Código: src/lib/marketing/robo/maquinasEstoque.ts.
-- 1) 'marketing-maquinas-estoque': confere as fotos do estoque (IA), guarda no Banco de fotos e faz 1 post de feed
--    (desligado em 02/12: estoque só nos stories). Roda de hora em hora.
-- 2) 'marketing-stories-estoque': todo dia às 07:00 prepara os 5 stories de AMANHÃ (5 máquinas diferentes, em roda,
--    temas problema → vantagem → utilidade, ângulo variando), "Pronto" às 08, 10, 12, 15 e 18 h,
--    + o feed Mahindra das 09:00 (Reels animado seg/qua/sex, MARKETING_ANIMACAO_DIAS).
-- Desligar: MARKETING_MAQUINAS_ESTOQUE=off / MARKETING_STORIES_ESTOQUE=off.
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('marketing-maquinas-estoque', 'marketing-maquinas-estoque', 'Fotos das máquinas do estoque', 'Marketing',
   'Confere as fotos das máquinas do estoque e guarda no Banco de fotos (o estoque sai só nos stories).',
   'intervalo', null, 60, '07:00', '20:00', null, '{}', 'pesado', false, null, 30, true),
  ('marketing-stories-estoque', 'marketing-stories-estoque', 'Posts de amanhã (stories do estoque + feed Mahindra)', 'Marketing',
   'Prepara o dia seguinte: 5 stories de máquinas do estoque (em roda) e o feed Mahindra das 09:00, animado seg/qua/sex.',
   'diario', '07:00', null, null, null, null, '{}', 'pesado', false, null, 30, true)
on conflict (chave) do nothing;

-- Rollback: delete from agendamentos where chave in ('marketing-maquinas-estoque', 'marketing-stories-estoque');
