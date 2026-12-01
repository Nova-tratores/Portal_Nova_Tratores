-- Remessas: a demonstração ligada à PROPOSTA desde o início (30/11/2026).
--
-- A ficha da demonstração (e a tela "Nova demonstração") escolhe a proposta do negócio. A ligação é só
-- informativa (não emite nota): a "Venda no cliente" já abre com ela marcada e a renovação herda.
-- Idempotente. Rollback:
--   alter table public.remessas_controle drop column if exists proposta_id, drop column if exists proposta_em,
--     drop column if exists proposta_por;

alter table public.remessas_controle add column if not exists proposta_id  bigint;   -- "Formulario".id (sem FK, como em pedidos_maquinas)
alter table public.remessas_controle add column if not exists proposta_em  timestamptz;
alter table public.remessas_controle add column if not exists proposta_por text;
create index if not exists remessas_controle_proposta_idx on public.remessas_controle (proposta_id) where proposta_id is not null;

notify pgrst, 'reload schema';
