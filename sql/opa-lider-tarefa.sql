-- ════════════════════════════════════════════════════════════════════
-- Opa por departamento → tarefa do líder (01/12/2026, decisão do José)
--   • quem abre escolhe o DEPARTAMENTO (setor dos Avisos: 'Pós Vendas',
--     'Peças', 'tecnicos'...). O líder vem do Organograma
--     (lib/avisos/destino.ts → gestoresDoSetor) e recebe uma TAREFA.
--   • o Opa novo é PRIVADO: só quem abriu, o líder, quem ele indicou e o
--     admin veem (portal, app dos mecânicos e lembrete flutuante).
--   • 24h é para DAR ANDAMENTO (ação ou requisição), não para resolver.
--   • resolver = só líder/admin, com texto + FOTO da solução; fica quem
--     resolveu (indicado pelo líder) para o histórico, RH e Administração.
-- Os Opas antigos (setor nulo) seguem como sempre. Idempotente.
-- ════════════════════════════════════════════════════════════════════

alter table public.portal_opas add column if not exists setor               text;        -- chave do setor (lib/avisos/destino SETORES)
alter table public.portal_opas add column if not exists lider_id            uuid;        -- financeiro_usu.id
alter table public.portal_opas add column if not exists lider_nome          text;
alter table public.portal_opas add column if not exists o_que_fazer         text;        -- vira o objetivo da tarefa
alter table public.portal_opas add column if not exists privado             boolean not null default false;
alter table public.portal_opas add column if not exists tarefa_id           integer;     -- portal_tarefas.id
alter table public.portal_opas add column if not exists executor_id         uuid;        -- quem o líder indicou / quem resolveu
alter table public.portal_opas add column if not exists executor_nome       text;
alter table public.portal_opas add column if not exists ultimo_andamento_at timestamptz;
alter table public.portal_opas add column if not exists diretor_avisado_at  timestamptz; -- fase 2 (cobrança de 24h)

create index if not exists idx_opas_executor on public.portal_opas (executor_id) where executor_id is not null;
create index if not exists idx_opas_lider    on public.portal_opas (lider_id)    where lider_id is not null;

-- foto/vídeo do PROBLEMA ou da SOLUÇÃO
alter table public.portal_opas_anexos add column if not exists momento text not null default 'problema';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'portal_opas_anexos_momento_chk') then
    alter table public.portal_opas_anexos add constraint portal_opas_anexos_momento_chk
      check (momento in ('problema', 'solucao'));
  end if;
end $$;

-- linha do tempo do Opa (gravada só pela API /api/opa/*, service role)
create table if not exists public.portal_opas_andamentos (
  id            uuid primary key default gen_random_uuid(),
  opa_id        uuid not null references public.portal_opas(id) on delete cascade,
  autor_id      uuid,
  autor_nome    text,
  tipo          text not null check (tipo in ('acao', 'requisicao', 'indicacao', 'resolvido')),
  texto         text,
  requisicao_id text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_opas_andamentos_opa on public.portal_opas_andamentos (opa_id, created_at);

alter table public.portal_opas_andamentos enable row level security;
drop policy if exists opas_andamentos_select on public.portal_opas_andamentos;
create policy opas_andamentos_select on public.portal_opas_andamentos for select to authenticated using (true);
revoke insert, update, delete, truncate on public.portal_opas_andamentos from anon, authenticated;

-- a tarefa sabe de qual Opa nasceu (só conclui pelo Opa, com a foto)
alter table public.portal_tarefas add column if not exists opa_id uuid;

NOTIFY pgrst, 'reload schema';
