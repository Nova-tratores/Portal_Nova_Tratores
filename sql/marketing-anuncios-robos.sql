-- =============================================================================
-- Anúncios das máquinas — Fase 2: robôs (11/12/2026). Idempotente; rodar DEPOIS de sql/marketing-anuncios.sql.
--
-- 1) Conferência dos links (OLX e Mercado Livre), 1×/dia: guarda o resultado no anúncio; sumiu do ar =
--    Expirado (avisa o dono) ou, se a máquina já foi vendida, Removido (confirma a remoção pendente).
-- 2) Resumo da manhã no sino: cada dono recebe as tarefas dele; as gerais (anunciar, preço, meta) vão para
--    as pessoas de "resumo_para"; a ficha do usado vai para o responsável do usado.
-- 3) mkt_anuncio_avisos: "já avisei isto" (um resumo por pessoa por dia; um aviso por usado novo).
-- Sem este SQL: a tela e o robô das vendidas seguem como na Fase 1; os dois robôs novos só pulam.
-- =============================================================================

alter table mkt_anuncios add column if not exists link_conferido_em timestamptz;
alter table mkt_anuncios add column if not exists link_situacao     text check (link_situacao in ('no_ar', 'fora', 'incerto'));
alter table mkt_anuncios add column if not exists link_detalhe      text;
alter table mkt_anuncios add column if not exists link_fora_vezes   int not null default 0;

alter table mkt_anuncio_config add column if not exists resumo_para uuid[] not null default '{}';

create table if not exists mkt_anuncio_avisos (
  chave  text primary key,
  em     timestamptz not null default now()
);
alter table mkt_anuncio_avisos enable row level security;
revoke all on mkt_anuncio_avisos from anon, authenticated;

-- ── Agendamentos (agendador do portal) ───────────────────────────────────────
insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, hora, intervalo_min, janela_inicio, janela_fim, dias_semana, parametros, prioridade, usa_omie, grupo, duracao_max_min, ativo) values
  ('marketing-anuncios-links', 'marketing-anuncios-links', 'Anúncios: conferir os links', 'Marketing',
   'Abre os links da OLX e do Mercado Livre. Anúncio que sumiu vira Expirado (avisa o dono) ou confirma a remoção da máquina vendida.',
   'diario', '06:15', null, null, null, '{1,2,3,4,5,6}', '{}', 'rapido', false, null, 15, true),
  ('marketing-anuncios-resumo', 'marketing-anuncios-resumo', 'Anúncios: resumo da manhã', 'Marketing',
   'Manda no sino de cada dono o que renovar, remover e pausar; as tarefas gerais (anunciar, preço, meta) para as pessoas do resumo e a ficha do usado para o responsável.',
   'diario', '07:15', null, null, null, '{1,2,3,4,5,6}', '{}', 'rapido', false, null, 5, true)
on conflict (chave) do nothing;

notify pgrst, 'reload schema';
