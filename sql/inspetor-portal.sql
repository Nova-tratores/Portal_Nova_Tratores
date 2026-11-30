-- =============================================================================
-- INSPETOR DO PORTAL (José, 30/11/2026) — robô que 4 vezes por dia lê uma etapa da jornada da empresa
-- (código + números + uso + OPAs) e aponta bugs, fluxos mal feitos, design fora do padrão e ideias.
-- Tarefa 'inspetor-portal' em src/lib/agendador/tarefas.ts → src/lib/inspetor/inspetor-server.ts.
-- Tela: Casa de Máquinas → máquina "Inspetor do Portal" (/agendamentos?maquina=inspetor-portal).
-- Horário: a cada 5 h entre 06:00 e 23:00, seg a sáb → 06h, 11h, 16h, 21h. Muda na própria Casa de Máquinas.
-- Só lê o banco do negócio. Desligar sem SQL: INSPETOR_PORTAL=off no servidor (ou pausar na Casa de Máquinas).
-- Rodar no SQL Editor do Supabase (projeto do PORTAL). Idempotente.
-- Desfazer: delete from agendamentos where chave = 'inspetor-portal';
--           drop table portal_inspetor_achados; drop table portal_inspetor_rodadas;
-- =============================================================================

create table if not exists public.portal_inspetor_rodadas (
  id bigserial primary key,
  etapa text not null,                    -- id da etapa (src/lib/inspetor/frentes.ts)
  iniciado_em timestamptz not null default now(),
  duracao_ms integer,
  arquivos integer,                       -- quantos arquivos de código a IA leu
  novos integer,
  repetidos integer,
  resumo text,                            -- 2 frases da IA sobre a etapa
  custo_usd numeric(10, 4),
  modelo text,
  erro text
);
create index if not exists portal_inspetor_rodadas_ini on public.portal_inspetor_rodadas (iniciado_em desc);

create table if not exists public.portal_inspetor_achados (
  id bigserial primary key,
  etapa text not null,
  tipo text not null check (tipo in ('bug', 'fluxo', 'design', 'ideia')),
  gravidade text not null check (gravidade in ('alta', 'media', 'baixa')),
  esforco text,
  titulo text not null,
  onde text,
  o_que_acontece text,
  por_que_importa text,
  sugestao text,
  evidencia text,
  status text not null default 'aberto' check (status in ('aberto', 'aceito', 'feito', 'descartado')),
  status_motivo text,                     -- por que descartou (o robô lê e não sugere de novo)
  status_por text,
  status_em timestamptz,
  vezes_visto integer not null default 1, -- o robô achou de novo em outra rodada
  primeira_vez timestamptz not null default now(),
  ultima_vez timestamptz not null default now(),
  rodada_id bigint references public.portal_inspetor_rodadas (id) on delete set null
);
create index if not exists portal_inspetor_achados_etapa on public.portal_inspetor_achados (etapa, ultima_vez desc);
create index if not exists portal_inspetor_achados_status on public.portal_inspetor_achados (status);

-- só o servidor (service role) lê e grava; a tela passa pela rota /api/inspetor
alter table public.portal_inspetor_rodadas enable row level security;
alter table public.portal_inspetor_achados enable row level security;
revoke all on public.portal_inspetor_rodadas from anon, authenticated;
revoke all on public.portal_inspetor_achados from anon, authenticated;

do $$
begin
  if to_regclass('public.agendamentos') is not null then
    insert into agendamentos (chave, handler, nome, modulo, descricao, tipo, intervalo_min, janela_inicio, janela_fim, dias_semana, prioridade, usa_omie, duracao_max_min, ativo)
    values ('inspetor-portal', 'inspetor-portal', 'Inspetor do Portal', 'Sistema',
      'Lê uma etapa da empresa por vez (código, números parados, uso das telas, OPAs e tickets) e aponta bugs, fluxos mal feitos, design fora do padrão e ideias. Só lê.',
      'intervalo', 300, '06:00', '23:00', '{1,2,3,4,5,6}', 'rapido', false, 20, true)
    on conflict (chave) do nothing;
  end if;
end $$;
