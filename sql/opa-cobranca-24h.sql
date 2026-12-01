-- =============================================================================
-- Opa: cobrança de 24h (01/12/2026, decisão do José)
-- O Opa de departamento precisa de ANDAMENTO (ação, requisição ou indicação) em
-- até 24h. Sem nada, o Diretor (portal_permissoes.is_diretor; sem nenhum, os
-- admins) recebe um aviso — uma vez por Opa. Código: src/lib/opa/cobranca-server.ts.
-- Tela: Casa de Máquinas → "Cobrança de Opa (24h)". De hora em hora, 07h–19h, seg a sáb.
-- Precisa do sql/opa-lider-tarefa.sql antes. Idempotente.
-- Desfazer: delete from agendamentos where chave = 'opa-cobranca-24h';
-- =============================================================================
do $$
begin
  if to_regclass('public.agendamentos') is not null then
    insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, intervalo_min, janela_inicio, janela_fim, dias_semana, prioridade, usa_omie, duracao_max_min, ativo)
    values ('opa-cobranca-24h', 'opa-cobranca-24h', 'Cobrança de Opa (24h)', 'Opa',
      'Opa de departamento sem andamento (ação, requisição ou indicação) há mais de 24h: avisa o Diretor, uma vez por Opa.',
      'intervalo', 60, '07:00', '19:00', '{1,2,3,4,5,6}', 'rapido', false, 5, true)
    on conflict (chave) do nothing;
  end if;
end $$;
