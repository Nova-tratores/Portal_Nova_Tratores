-- =====================================================================
-- CURRÍCULOS — página pública /vagas (José, 30/11/2026)
-- O próprio candidato preenche. Colunas a mais na rh_curriculos (rodar DEPOIS de rh-curriculos.sql).
-- Só ACRESCENTA colunas; não apaga nada. Pode rodar mais de uma vez.
-- Rodar no Supabase: SQL Editor → colar tudo → Run.
-- =====================================================================

alter table public.rh_curriculos add column if not exists email text;
alter table public.rh_curriculos add column if not exists estado text;
alter table public.rh_curriculos add column if not exists ultima_empresa text;
alter table public.rh_curriculos add column if not exists ultimo_cargo text;
alter table public.rh_curriculos add column if not exists como_soube text;
alter table public.rh_curriculos add column if not exists indicado_por text;      -- "Indicação": quem indicou
alter table public.rh_curriculos add column if not exists conhece_alguem boolean; -- conhece alguém da empresa?
alter table public.rh_curriculos add column if not exists conhece_quem text;      -- quem (vem preenchido com a indicação)
alter table public.rh_curriculos add column if not exists aviso_whats_ok boolean; -- confirmação "recebemos seu currículo" no WhatsApp
alter table public.rh_curriculos add column if not exists aviso_email_ok boolean; -- e no e-mail (null = não informou e-mail)
alter table public.rh_curriculos add column if not exists origem text not null default 'admin';   -- 'site' = veio do /vagas
alter table public.rh_curriculos add column if not exists consentimento_em timestamptz;           -- aceitou guardar os dados (LGPD)

create index if not exists rh_curriculos_origem_idx on public.rh_curriculos (origem);

-- Desfazer (se precisar):
-- alter table public.rh_curriculos drop column if exists consentimento_em, drop column if exists origem,
--   drop column if exists como_soube, drop column if exists ultimo_cargo, drop column if exists ultima_empresa,
--   drop column if exists estado, drop column if exists email;
