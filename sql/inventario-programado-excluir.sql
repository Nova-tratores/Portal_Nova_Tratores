-- Inventários programados: EXCLUIR sem perder informação (09/12/2026).
-- "Excluir" não apaga nada: o inventário ganha a marca de excluído (quando, quem, motivo),
-- some das listas da tela e para de abrir contagens. Contagens, itens, anexos, decisões e
-- ajustes feitos na Omie continuam todos no banco (inv_programas, inv_rodadas,
-- inv_rodada_itens, inv_anexos, inv_eventos) e podem ser vistos em "Ver excluídos".
--
-- Idempotente. Sem ela: o botão Excluir responde "falta aplicar" e o resto segue igual.

alter table public.inv_programas
  add column if not exists excluido_em       timestamptz,
  add column if not exists excluido_por      uuid,
  add column if not exists excluido_por_nome text,
  add column if not exists excluido_motivo   text;

notify pgrst, 'reload schema';
