-- ════════════════════════════════════════════════════════════════════
-- Setores e responsáveis CENTRALIZADOS (08/12/2026, decisão do José)
--   • Lista ÚNICA de setores, usada por Administração, RH, organograma, Opa,
--     avisos e Ponto. Antes eram duas listas fixas diferentes (portal × RH),
--     e o portal ainda gravava "Pós-Vendas" no RH, que usa "Pós Vendas".
--   • "Comercial Peças" (RH) vira "Peças".
--   • UM responsável por setor (setores.responsavel_id): é quem aprova o
--     ponto, recebe o Opa e os avisos "gestor de…" do setor.
--   • Nível de cada pessoa (org_pessoas.nivel): diretoria · gerente · lider.
--     Cor igual na Administração e no RH.
--       diretoria = manda na empresa ou em várias áreas
--       gerente   = responsável pelo setor
--       lider     = coordena uma equipe dentro do setor (ex.: oficina)
-- Escrita só pela rota /api/setores (service role, admin). RLS ligada sem
-- policy, como org_pessoas. Idempotente.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.setores (
  -- chave = o texto gravado em portal_permissoes.categoria e em rh_funcionarios.departamento
  chave           text primary key check (char_length(chave) between 1 and 40),
  ordem           int not null default 0,
  ativo           boolean not null default true,
  responsavel_id  uuid references public.financeiro_usu(id) on delete set null,
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid
);

alter table public.setores enable row level security;
revoke all on public.setores from anon, authenticated;

insert into public.setores (chave, ordem) values
  ('Diretoria', 1), ('Comercial', 2), ('Peças', 3), ('Pós Vendas', 4),
  ('Financeiro', 5), ('Administrativo', 6), ('Marketing', 7), ('T.I.', 8)
on conflict (chave) do nothing;

-- Responsáveis encontrados no organograma em 08/12 (só preenche se ainda estiver vazio).
-- Marketing e Administrativo ficam vazios: o José escolhe na Administração.
update public.setores s set responsavel_id = v.uid::uuid
from (values
  ('Diretoria',  '491456e5-5c89-4c64-ba3e-1fc5ec987bd4'),  -- Pollyane
  ('Comercial',  '1e5da490-e62b-46f4-a527-f977f0ecfee7'),  -- Dougras
  ('Peças',      '32ce3a9b-7eeb-459a-bb7a-9f4c47d40aa5'),  -- Jose Camargo
  ('Pós Vendas', 'eb9a36a3-0fa4-4464-a301-f8a36c6361f8'),  -- Larissa Garcia (conta ativa)
  ('Financeiro', '9bb01b51-56d7-4705-a2fc-053ff69f0561'),  -- Amelia
  ('T.I.',       '8d43db92-0943-4c88-9a0b-b7f52a11ff55')   -- Henri
) as v(setor, uid)
where s.chave = v.setor and s.responsavel_id is null;

-- Nível da pessoa no organograma.
alter table public.org_pessoas add column if not exists nivel text
  check (nivel is null or nivel in ('diretoria', 'gerente', 'lider'));

insert into public.org_pessoas (pessoa_chave, nivel) values
  ('u:491456e5-5c89-4c64-ba3e-1fc5ec987bd4', 'diretoria'),  -- Pollyane
  ('u:1e5da490-e62b-46f4-a527-f977f0ecfee7', 'diretoria'),  -- Dougras
  ('u:9bb01b51-56d7-4705-a2fc-053ff69f0561', 'diretoria'),  -- Amelia
  ('u:8d43db92-0943-4c88-9a0b-b7f52a11ff55', 'diretoria'),  -- Henri
  ('u:32ce3a9b-7eeb-459a-bb7a-9f4c47d40aa5', 'gerente'),    -- Jose Camargo
  ('u:eb9a36a3-0fa4-4464-a301-f8a36c6361f8', 'gerente'),    -- Larissa Garcia
  ('u:95e2891e-86dd-4e67-acb3-2abb58668653', 'lider')       -- Danilo de Souza (oficina)
on conflict (pessoa_chave) do update set nivel = excluded.nivel
  where public.org_pessoas.nivel is null;

-- Setor antigo "Comercial Peças" não existe na Administração (categoria), só no RH:
-- a troca no RH é feita pela tela "Conferir com o RH", com a lista na frente.

notify pgrst, 'reload schema';

-- Conferência:
--   select s.chave, u.nome from setores s left join financeiro_usu u on u.id = s.responsavel_id order by s.ordem;
--   select pessoa_chave, nivel from org_pessoas where nivel is not null;
