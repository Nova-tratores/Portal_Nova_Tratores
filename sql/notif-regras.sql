-- =====================================================================
-- NOTIFICAÇÕES — o Dev decide o que é obrigatório + porteiro no banco (José, 30/11/2026)
--
-- 1) portal_notif_regras: para cada módulo de aviso, se é obrigatório para TODOS ou para
--    certos cargos (categoria). Editado na tela Administração → Notificações (só Dev).
--    Já vem com as regras que estavam no código (lib/notif/prefs.ts).
-- 2) Porteiro (gatilho ANTES de gravar em portal_notificacoes): se a pessoa desligou aquele
--    módulo e ele não é obrigatório para ela, o aviso NÃO é gravado (nem sino, nem push).
--    Vale para TODO lugar que manda aviso, inclusive outros apps (ex.: o aviso os_tecnico).
--
-- Rodar no Supabase: SQL Editor → colar tudo → Run. Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists public.portal_notif_regras (
  modulo          text primary key,
  todos           boolean not null default false,   -- obrigatório para todo mundo
  categorias      text[]  not null default '{}',    -- obrigatório só para esses cargos
  atualizado_em   timestamptz not null default now(),
  atualizado_por  text
);
alter table public.portal_notif_regras enable row level security;
-- leitura pelo servidor (service role); ninguém escreve direto do navegador

-- regras que estavam fixas no código
insert into public.portal_notif_regras (modulo, todos, categorias) values
  ('avisos',      true,  '{}'),
  ('sistema',     true,  '{}'),
  ('pos',         false, '{"Pós Vendas"}'),
  ('garantias',   false, '{"Pós Vendas"}'),
  ('orcamentos',  false, '{"Pós Vendas","Peças"}'),
  ('ppv',         false, '{"Peças"}'),
  ('requisicoes', false, '{"Peças"}'),
  ('propostas',   false, '{"Comercial"}'),
  ('financeiro',  false, '{"Financeiro"}')
on conflict (modulo) do nothing;

-- tipo gravado no aviso → módulo que a pessoa liga/desliga
create or replace function public.notif_modulo_do_tipo(p_tipo text)
returns text language sql immutable as $$
  select case p_tipo
    when 'requisicao' then 'requisicoes'
    when 'garantia'   then 'garantias'
    when 'revisao'    then 'revisoes'
    when 'ajustes'    then 'agendamentos'
    when 'ppv-tarefa' then 'tarefas'
    else coalesce(p_tipo, 'sistema')
  end
$$;

create or replace function public.portal_notificacao_filtro()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mod text := notif_modulo_do_tipo(new.tipo);
  v_cat text;
  v_sil text[];
  v_regra record;
begin
  select categoria, notif_silenciado into v_cat, v_sil from portal_permissoes where user_id = new.user_id;
  if v_sil is null or not (v_mod = any(v_sil)) then
    return new;                                   -- não desligou: passa
  end if;
  select todos, categorias into v_regra from portal_notif_regras where modulo = v_mod;
  if found and (v_regra.todos or coalesce(v_cat, '') = any(v_regra.categorias)) then
    return new;                                   -- obrigatório para ela: passa
  end if;
  return null;                                    -- desligou: não grava
exception when others then
  return new;                                     -- na dúvida, o aviso nunca se perde
end;
$$;

drop trigger if exists portal_notificacao_filtro on public.portal_notificacoes;
create trigger portal_notificacao_filtro
  before insert on public.portal_notificacoes
  for each row execute function public.portal_notificacao_filtro();

notify pgrst, 'reload schema';

-- Desfazer (se precisar):
-- drop trigger if exists portal_notificacao_filtro on public.portal_notificacoes;
-- drop function if exists public.portal_notificacao_filtro();
-- drop function if exists public.notif_modulo_do_tipo(text);
-- drop table if exists public.portal_notif_regras;
