-- Alerta do T.I.: contas lançadas SEM DEPARTAMENTO (02/12/2026). Projeto: portal (citrhumdk…).
-- Só cadastra o agendamento (o código está em lib/agendador/tarefas.ts → 'contas-sem-departamento' e
-- lib/financeiro/sem-departamento.ts). Idempotente. RODAR DEPOIS DO DEPLOY (antes disso o handler não existe).
--  * 08:30 seg–sex: o que foi incluído no Omie nas últimas 24 h (segunda: desde sexta) e continua sem
--    departamento → UM aviso no sino do T.I. (financeiro_usu com função "T.I."), dizendo quem lançou e de
--    qual fornecedor/cliente, com link para Caixa › Sem departamento. Só lê; não mexe em nada.
--  * Desliga sem SQL: CONTAS_SEM_DEPARTAMENTO=off no ambiente.
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, dias_semana, prioridade, usa_omie, duracao_max_min, ativo)
values
  ('contas-sem-departamento', 'contas-sem-departamento', 'Contas sem departamento (alerta do T.I.)', 'Financeiro',
   'Às 08:30 dos dias úteis: contas a pagar e a receber incluídas no Omie nas últimas 24 h (segunda: desde sexta) que continuam sem departamento viram um aviso no sino do T.I., com quem lançou e de qual fornecedor/cliente. Corrige em Caixa › Sem departamento. Só avisa.',
   'diario', '08:30', '{1,2,3,4,5}', 'rapido', false, 5, true)
on conflict (chave) do update
  set hora = excluded.hora, dias_semana = excluded.dias_semana, descricao = excluded.descricao, nome = excluded.nome;

notify pgrst, 'reload schema';
