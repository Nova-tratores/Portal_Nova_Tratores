-- ════════════════════════════════════════════════════════════════════
-- PONTO 01 — Schema (Etapa 1.1 do docs/ponto/PROMPT.md, 08/12/2026)
--
-- Adaptações ao PROMPT (docs/ponto/RECON.md §11 + DECISOES.md):
--   • Tabelas em PUBLIC com prefixo ponto_ (não schema "ponto"): schema fora
--     do public exige pgrst.db_schemas e já quebrou o Realtime neste projeto
--     (ver sql/agro-schema.sql). Mesmo padrão de agro_, mkt_, frota_.
--   • Funcionário mora no banco do RH → espelho ponto_pessoa (id = rh_funcionarios.id),
--     só cadastro, atualizado pelo robô noturno. O RH continua sendo a fonte.
--   • Setor = texto da tabela public.setores (lista única), não uuid.
--   • Duas empresas por pessoa: empresa_ponto (NOVA/CASTRO, onde bate) e
--     empresa_contrato (NOVA/CASTRO/LEONARDO, do RH). LEONARDO bate na CASTRO.
--   • Sem ponto.papel_usuario nem helpers de líder em SQL: quem vê o quê é
--     decidido no servidor (rotas /api/ponto/* com guarda), pela MESMA regra
--     de líder do Opa (setores.responsavel_id → organograma). Banco fechado:
--     RLS ligada SEM policy e sem grant para anon/authenticated.
--   • Importação manual de AFD (sem API por enquanto) → ponto_importacao.
--   • Ajuste de ponto = PEDIDO (ponto_pedido_ajuste). O portal nunca altera
--     nem apaga batida: ponto_marcacao é append-only.
-- Idempotente. Não mexe em nenhuma tabela existente.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists btree_gist;

-- ───── Bloqueio de alteração (tabelas append-only) ─────
create or replace function public.ponto_tg_bloqueia_alteracao() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'ponto: % é append-only (% bloqueado)', tg_table_name, tg_op;
end $$;

-- ═════ Pessoas (espelho do RH) ═════
create table if not exists public.ponto_pessoa (
  id               uuid primary key,                -- = rh_funcionarios.id (outro banco, sem FK)
  nome             text not null,
  cpf              text,                            -- só dígitos; casa a batida do AFD
  empresa_contrato text not null check (empresa_contrato in ('NOVA','CASTRO','LEONARDO')),
  empresa_ponto    text not null check (empresa_ponto in ('NOVA','CASTRO')),
  setor            text references public.setores(chave) on update cascade,  -- null = sem setor (RH resolve)
  portal_user_id   uuid,                            -- login do portal, quando tiver
  status           text not null default 'ativo',
  admissao         date,
  demissao         date,
  atualizado_em    timestamptz not null default now(),
  created_at       timestamptz not null default now()
);
create index if not exists ponto_pessoa_cpf on public.ponto_pessoa (cpf);
create index if not exists ponto_pessoa_setor on public.ponto_pessoa (setor);

-- ═════ Vínculo Pontotel ↔ pessoa ═════
create table if not exists public.ponto_vinculo (
  id                    uuid primary key default gen_random_uuid(),
  funcionario_id        uuid not null references public.ponto_pessoa(id),
  empresa_ponto         text not null check (empresa_ponto in ('NOVA','CASTRO')),
  pontotel_empregado_id text,                       -- null enquanto só houver AFD
  cpf                   text not null,
  vigencia              daterange not null,
  criado_por            uuid,
  created_at            timestamptz not null default now(),
  unique (empresa_ponto, pontotel_empregado_id),
  constraint ponto_vinculo_um_por_vez exclude using gist (funcionario_id with =, vigencia with &&),
  constraint ponto_vinculo_cpf_unico  exclude using gist (empresa_ponto with =, cpf with =, vigencia with &&)
);

-- ═════ Importações (arquivo AFD enviado à mão) ═════
create table if not exists public.ponto_importacao (
  id             bigserial primary key,
  empresa_ponto  text not null check (empresa_ponto in ('NOVA','CASTRO')),
  fonte          text not null default 'afd' check (fonte in ('api','afd')),
  nome_arquivo   text,
  hash_arquivo   text,                              -- sha256 do arquivo
  cnpj           text,
  periodo        daterange,
  linhas         int not null default 0,
  novas          int not null default 0,
  repetidas      int not null default 0,
  orfas          int not null default 0,
  detalhe        jsonb,
  importado_por  uuid,
  importado_em   timestamptz not null default now()
);

-- ═════ Marcações (append-only, versionadas) ═════
create table if not exists public.ponto_marcacao (
  id                     bigserial primary key,
  empresa_ponto          text not null check (empresa_ponto in ('NOVA','CASTRO')),
  fonte                  text not null check (fonte in ('api','afd')),
  chave_origem           text not null,             -- afd: 'AFD:'||cnpj||':'||nsr | api: id Pontotel
  versao                 int not null default 1,
  pontotel_empregado_id  text,
  cpf                    text,
  funcionario_id         uuid references public.ponto_pessoa(id),   -- null = órfã
  data_hora              timestamptz not null,
  data_ref               date not null,             -- dia de competência (Etapa 1.2)
  coletor                text,
  offline                boolean,
  ajustada               boolean not null default false,
  justificativa          text,
  desconsiderada         boolean not null default false,
  motivo_desconsideracao text,
  payload                jsonb not null,
  hash                   text not null,             -- sha256 do payload normalizado
  importacao_id          bigint references public.ponto_importacao(id),
  importado_em           timestamptz not null default now(),
  unique (empresa_ponto, fonte, chave_origem, versao)
);
create index if not exists ponto_marcacao_func_dia on public.ponto_marcacao (funcionario_id, data_ref);
create index if not exists ponto_marcacao_emp_dia  on public.ponto_marcacao (empresa_ponto, data_ref);
create index if not exists ponto_marcacao_orfa     on public.ponto_marcacao (cpf) where funcionario_id is null;

-- Append-only. Única exceção: ligar uma batida ÓRFÃ à pessoa (funcionario_id de null para um valor),
-- sem mudar mais nada — acontece quando o RH cria o vínculo depois da importação.
create or replace function public.ponto_tg_marcacao_guarda() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and old.funcionario_id is null and new.funcionario_id is not null
     and (to_jsonb(new) - 'funcionario_id') = (to_jsonb(old) - 'funcionario_id') then
    return new;
  end if;
  raise exception 'ponto: ponto_marcacao é append-only (% bloqueado). Correção = nova versão ou pedido de ajuste.', tg_op;
end $$;
drop trigger if exists ponto_marcacao_append_only on public.ponto_marcacao;
create trigger ponto_marcacao_append_only before update or delete on public.ponto_marcacao
  for each row execute function public.ponto_tg_marcacao_guarda();

create or replace view public.ponto_marcacao_vigente with (security_invoker = true) as
select * from (
  select distinct on (empresa_ponto, fonte, chave_origem) *
  from public.ponto_marcacao
  order by empresa_ponto, fonte, chave_origem, versao desc
) m where not m.desconsiderada;

-- ═════ Jornada ═════
create table if not exists public.ponto_jornada_modelo (
  id                           uuid primary key default gen_random_uuid(),
  empresa_ponto                text not null check (empresa_ponto in ('NOVA','CASTRO')),
  nome                         text not null,
  carga_contratual_semanal_min int not null check (carga_contratual_semanal_min > 0),  -- 2520 = 42h
  ativo                        boolean not null default true,
  created_at                   timestamptz not null default now(),
  unique (empresa_ponto, nome)
);
create table if not exists public.ponto_jornada_modelo_dia (
  modelo_id       uuid not null references public.ponto_jornada_modelo(id) on delete cascade,
  isodow          smallint not null check (isodow between 1 and 7),   -- 1=seg … 7=dom
  entrada         time, saida_intervalo time, volta_intervalo time, saida time,
  folga           boolean not null default false,
  carga_prevista_min int generated always as (case when folga then 0 else
    ((extract(epoch from (saida_intervalo - entrada)) + extract(epoch from (saida - volta_intervalo))) / 60)::int end) stored,
  intervalo_previsto_min int generated always as (case when folga then 0 else
    (extract(epoch from (volta_intervalo - saida_intervalo)) / 60)::int end) stored,
  primary key (modelo_id, isodow),
  check (folga or (entrada < saida_intervalo and saida_intervalo < volta_intervalo and volta_intervalo < saida))
);
create table if not exists public.ponto_jornada_atribuicao (
  id             uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references public.ponto_pessoa(id),
  modelo_id      uuid not null references public.ponto_jornada_modelo(id),
  vigencia       daterange not null,
  created_at     timestamptz not null default now(),
  constraint ponto_jornada_um_por_vez exclude using gist (funcionario_id with =, vigencia with &&)
);

-- ═════ Regra (espelho da parametrização do Pontotel, com vigência) ═════
create table if not exists public.ponto_regra (
  id                       uuid primary key default gen_random_uuid(),
  empresa_ponto            text not null check (empresa_ponto in ('NOVA','CASTRO')),
  vigencia                 daterange not null,
  tolerancia_marcacao_min  int not null default 5,     -- José: 5 por batida
  tolerancia_diaria_min    int not null default 10,    -- José: 10 por dia
  intervalo_minimo_min     int not null default 60,
  intervalo_tolerancia_min int not null default 5,     -- TST IRR Tema 14
  intervalo_maximo_min     int not null default 120,
  interjornada_minima_min  int not null default 660,
  jornada_maxima_min       int not null default 600,
  dedup_seg                int not null default 120,
  corte_virada             interval not null default '4 hours',
  excecao_atraso_min       int not null default 30,
  conferido_pontotel_em    date,
  created_at               timestamptz not null default now(),
  constraint ponto_regra_uma_por_vez exclude using gist (empresa_ponto with =, vigencia with &&)
);

create table if not exists public.ponto_feriado (
  empresa_ponto text not null check (empresa_ponto in ('NOVA','CASTRO')),
  data          date not null,
  descricao     text not null,
  tipo          text not null check (tipo in ('nacional','estadual','municipal','ponte')),
  created_at    timestamptz not null default now(),
  primary key (empresa_ponto, data)
);

create table if not exists public.ponto_ocorrencia (
  id                     uuid primary key default gen_random_uuid(),
  funcionario_id         uuid not null references public.ponto_pessoa(id),
  setor                  text,                         -- foto do setor no dia do registro
  tipo                   text not null check (tipo in ('ferias','atestado','falta_justificada','folga','abono_parcial')),
  periodo                daterange not null,
  minutos_abonados       int check (minutos_abonados is null or minutos_abonados > 0),
  observacao             text,
  registrada_no_pontotel boolean not null default false,
  criado_por             uuid not null,
  criado_em              timestamptz not null default now()
);
create index if not exists ponto_ocorrencia_func on public.ponto_ocorrencia using gist (funcionario_id, periodo);

-- Competência = mês civil (José: dia 1 ao último dia do mês).
create table if not exists public.ponto_competencia (
  empresa_ponto text not null check (empresa_ponto in ('NOVA','CASTRO')),
  periodo       daterange not null,
  status        text not null default 'aberta' check (status in ('aberta','fechada')),
  fechada_por   uuid,
  fechada_em    timestamptz,
  created_at    timestamptz not null default now(),
  constraint ponto_competencia_sem_sobrepor exclude using gist (empresa_ponto with =, periodo with &&)
);

-- ═════ Troca de almoço e termo ═════
create table if not exists public.ponto_termo_aceite (
  id             uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references public.ponto_pessoa(id),
  versao_termo   text not null,
  assinado_em    date not null,
  arquivo_path   text not null,                       -- bucket privado ponto-termos
  registrado_por uuid not null,
  created_at     timestamptz not null default now()
);

create table if not exists public.ponto_troca (
  id                uuid primary key default gen_random_uuid(),
  funcionario_id    uuid not null references public.ponto_pessoa(id),
  setor             text,
  tipo              text not null check (tipo in ('pontual','recorrente','periodo')),
  vigencia          daterange not null,               -- pontual = '[d,d]'
  isodows           smallint[],                       -- só recorrente, ex.: '{5}'
  minutos           int not null default 20 check (minutos between 1 and 20),
  status            text not null default 'aprovada' check (status in ('aprovada','revogada','cancelada')),
  origem            text not null check (origem in ('pedido','retroativa','rh')),
  motivo            text not null,
  termo_aceite_id   uuid not null references public.ponto_termo_aceite(id),
  excecao_id        uuid,
  concedida_por     uuid not null,
  concedida_em      timestamptz not null default now(),
  revogada_por      uuid, revogada_em timestamptz, revogada_a_partir date, motivo_revogacao text,
  check ((tipo = 'recorrente') = (isodows is not null))
);
create index if not exists ponto_troca_func on public.ponto_troca (funcionario_id, status);

-- ═════ Pedido de ajuste (o portal pede; o RH faz no Pontotel; a importação resolve) ═════
create table if not exists public.ponto_pedido_ajuste (
  id             uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references public.ponto_pessoa(id),
  data           date not null,
  setor          text,
  tipo           text not null check (tipo in ('incluir','corrigir','desconsiderar')),
  hora_sugerida  timestamptz,                          -- obrigatória em incluir/corrigir
  marcacao_id    bigint references public.ponto_marcacao(id),   -- obrigatória em corrigir/desconsiderar
  motivo         text not null check (char_length(btrim(motivo)) >= 3),
  status         text not null default 'aguardando' check (status in ('aguardando','feito','recusado','cancelado')),
  pedido_por     uuid not null,
  pedido_em      timestamptz not null default now(),
  resolvido_por  uuid,
  resolvido_em   timestamptz,
  resolvido_auto boolean not null default false,       -- true = a importação achou a batida
  resolucao      text,
  check (tipo = 'desconsiderar' or hora_sugerida is not null),
  check (tipo = 'incluir' or marcacao_id is not null)
);
create index if not exists ponto_pedido_aberto on public.ponto_pedido_ajuste (funcionario_id, data) where status = 'aguardando';

-- ═════ Resultado do dia ═════
create table if not exists public.ponto_dia (
  funcionario_id       uuid not null references public.ponto_pessoa(id),
  data                 date not null,
  empresa_ponto        text not null,
  empresa_contrato     text not null,
  setor                text,
  modelo_id uuid, regra_id uuid, troca_id uuid, ocorrencia_id uuid,
  feriado              boolean not null default false,
  previsto_min         int not null default 0,
  marcacoes            timestamptz[] not null default '{}',
  descartadas          jsonb not null default '[]',
  pares                jsonb not null default '[]',   -- [{ini,fim,min}]
  slots                jsonb,                         -- {E1:{esperado,real,desvio},S1,E2,S2,faltante_sugerido}
  primeira_entrada     timestamptz, ultima_saida timestamptz,
  intervalo_min        int, trabalhado_bruto_min int,
  trabalhado_min       int, abonado_min int not null default 0, saldo_min int,   -- null se incompleto
  atraso_min           int not null default 0,
  saida_antecipada_min int not null default 0,
  extra_min            int not null default 0,
  tolerado             boolean not null default false,
  troca_detectada      boolean not null default false,
  status               text not null check (status in ('ok','atencao','critico','incompleto','em_andamento','folga','ausencia')),
  flags                text[] not null default '{}',
  explicacao           jsonb not null default '[]',
  hash_entrada         text not null,
  versao_motor         int not null,
  congelado            boolean not null default false,
  calculado_em         timestamptz not null default now(),
  primary key (funcionario_id, data)
);
create index if not exists ponto_dia_setor on public.ponto_dia (setor, data);
create index if not exists ponto_dia_alerta on public.ponto_dia (data) where status in ('atencao','critico','incompleto');
create index if not exists ponto_dia_flags on public.ponto_dia using gin (flags);

create table if not exists public.ponto_excecao (
  id             uuid primary key default gen_random_uuid(),
  funcionario_id uuid references public.ponto_pessoa(id),   -- null só p/ batida órfã
  data           date not null,
  tipo           text not null,
  setor          text,
  severidade     text not null check (severidade in ('info','atencao','critica')),
  dono           text not null check (dono in ('lider','rh')),
  status         text not null default 'aberta' check (status in ('aberta','resolvida','ignorada')),
  auto_resolvida boolean not null default false,
  detalhe        jsonb,
  prazo          date,                                -- data + 2 dias úteis; "atrasada" é derivada
  acao           text check (acao in ('troca_retroativa','nao_autorizada','ajustar_no_pontotel','pedido_ajuste','conferido','ocorrencia')),
  resolvido_por  uuid, resolvido_em timestamptz, resolucao text,
  created_at     timestamptz not null default now()
);
create unique index if not exists ponto_excecao_chave on public.ponto_excecao
  ((coalesce(funcionario_id::text, detalhe->>'cpf', detalhe->>'pontotel_empregado_id')), data, tipo);
create index if not exists ponto_excecao_aberta on public.ponto_excecao (setor, data) where status = 'aberta';

create table if not exists public.ponto_dia_sujo (
  funcionario_id uuid not null, data date not null, motivo text,
  em timestamptz not null default now(),
  primary key (funcionario_id, data)
);

-- ═════ Auditoria (append-only) ═════
create table if not exists public.ponto_auditoria (
  id          bigserial primary key,
  tabela      text not null,
  registro_id text,
  acao        text not null,
  antes       jsonb,
  depois      jsonb,
  user_id     uuid,
  em          timestamptz not null default now()
);
drop trigger if exists ponto_auditoria_append_only on public.ponto_auditoria;
create trigger ponto_auditoria_append_only before update or delete on public.ponto_auditoria
  for each row execute function public.ponto_tg_bloqueia_alteracao();

-- Quem fez: auth.uid() quando houver; as rotas usam service role, então vale o campo "…_por" da linha.
create or replace function public.ponto_tg_auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row  jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_user text;
begin
  v_user := coalesce(auth.uid()::text,
    v_row->>'resolvido_por', v_row->>'revogada_por', v_row->>'fechada_por',
    v_row->>'concedida_por', v_row->>'pedido_por', v_row->>'registrado_por', v_row->>'criado_por');
  insert into public.ponto_auditoria (tabela, registro_id, acao, antes, depois, user_id)
  values (
    tg_table_name,
    coalesce(v_row->>'id',
             (v_row->>'modelo_id') || ':' || (v_row->>'isodow'),
             (v_row->>'empresa_ponto') || ':' || coalesce(v_row->>'data', v_row->>'periodo')),
    tg_op,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end,
    case when v_user ~ '^[0-9a-f-]{36}$' then v_user::uuid end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['ponto_troca','ponto_excecao','ponto_regra','ponto_jornada_modelo',
    'ponto_jornada_modelo_dia','ponto_jornada_atribuicao','ponto_vinculo','ponto_ocorrencia',
    'ponto_competencia','ponto_termo_aceite','ponto_feriado','ponto_pedido_ajuste'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_auditar', t);
    execute format('create trigger %I after insert or update or delete on public.%I
                    for each row execute function public.ponto_tg_auditar()', t || '_auditar', t);
  end loop;
end $$;

-- ═════ Helpers ═════
-- Hoje no fuso da empresa.
create or replace function public.ponto_hoje() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- p_n dias úteis depois de p_data (pula sábado, domingo e feriado da empresa).
create or replace function public.ponto_dias_uteis_apos(p_data date, p_n int, p_empresa text default 'NOVA')
returns date language plpgsql stable set search_path = '' as $$
declare d date := p_data; n int := 0;
begin
  while n < p_n loop
    d := d + 1;
    if extract(isodow from d) < 6
       and not exists (select 1 from public.ponto_feriado f where f.empresa_ponto = p_empresa and f.data = d) then
      n := n + 1;
    end if;
  end loop;
  return d;
end $$;

-- 2605 → '43h25' · 45 → '45 min' · -15 → '−15 min'
create or replace function public.ponto_fmt_min(p int, p_sinal boolean default false)
returns text language sql immutable set search_path = '' as $$
  select case when p is null then '—' else
    (case when p < 0 then '−' when p_sinal and p > 0 then '+' else '' end) ||
    case when abs(p) < 60 then abs(p) || ' min'
         else (abs(p) / 60) || 'h' || lpad((abs(p) % 60)::text, 2, '0') end
  end
$$;

-- ═════ Views (security_invoker: respeitam o acesso de quem consulta) ═════
create or replace view public.ponto_v_divergencia_escala with (security_invoker = true) as
select m.id as modelo_id, m.empresa_ponto, m.nome,
       sum(d.carga_prevista_min)::int                                   as carga_escala_semanal_min,
       m.carga_contratual_semanal_min,
       (sum(d.carga_prevista_min) - m.carga_contratual_semanal_min)::int as delta_min
from public.ponto_jornada_modelo m
join public.ponto_jornada_modelo_dia d on d.modelo_id = m.id
where m.ativo
group by m.id;

-- Semana ISO (segunda-feira). Contrato proporcional = contrato/5 por dia com previsto > 0 (2520 → 504/dia).
-- Projeção = trabalhado dos dias já fechados + previsto da escala de hoje até domingo.
create or replace view public.ponto_v_semana with (security_invoker = true) as
with hoje as (select public.ponto_hoje() as h),
dias as (
  select d.*, date_trunc('week', d.data)::date as semana,
         coalesce(m.carga_contratual_semanal_min, 2520) as contrato_semanal
  from public.ponto_dia d
  left join public.ponto_jornada_modelo m on m.id = d.modelo_id
),
sem as (
  select x.funcionario_id, x.semana,
         sum(x.previsto_min) filter (where x.data < h.h)                         as previsto_passado,
         sum(x.previsto_min)::int                                               as previsto_min,
         sum(x.trabalhado_min)::int                                             as trabalhado_min,
         count(*) filter (where x.status = 'incompleto')::int                   as dias_pendentes,
         sum(x.saldo_min)::int                                                  as saldo_min,
         round(sum(x.contrato_semanal / 5.0) filter (where x.previsto_min > 0))::int as contrato_proporcional_min,
         coalesce(sum(x.trabalhado_min) filter (where x.data < h.h), 0)::int    as trabalhado_fechado_min,
         max(x.contrato_semanal)                                                as contrato_semanal_min
  from dias x cross join hoje h
  group by x.funcionario_id, x.semana
),
futuro as (
  select s.funcionario_id, s.semana, coalesce(sum(md.carga_prevista_min), 0)::int as previsto_restante_min
  from sem s
  cross join hoje h
  join public.ponto_pessoa p on p.id = s.funcionario_id
  cross join lateral generate_series(greatest(h.h, s.semana)::timestamp, (s.semana + 6)::timestamp, interval '1 day') g(dt)
  join public.ponto_jornada_atribuicao a on a.funcionario_id = s.funcionario_id and a.vigencia @> g.dt::date
  join public.ponto_jornada_modelo_dia md on md.modelo_id = a.modelo_id and md.isodow = extract(isodow from g.dt)
  where not exists (select 1 from public.ponto_feriado f where f.empresa_ponto = p.empresa_ponto and f.data = g.dt::date)
  group by s.funcionario_id, s.semana
)
select s.funcionario_id, s.semana,
       s.previsto_min, s.trabalhado_min, s.dias_pendentes, s.saldo_min,
       s.contrato_proporcional_min,
       (coalesce(s.trabalhado_min, 0) - coalesce(s.contrato_proporcional_min, 0))::int as acima_contrato_min,
       (s.trabalhado_fechado_min + coalesce(f.previsto_restante_min, 0))::int          as projecao_min,
       'fecha ' || public.ponto_fmt_min(s.trabalhado_fechado_min + coalesce(f.previsto_restante_min, 0))
         || ' · ' || public.ponto_fmt_min((s.trabalhado_fechado_min + coalesce(f.previsto_restante_min, 0))
                     - (coalesce(s.previsto_passado, 0) + coalesce(f.previsto_restante_min, 0))::int, true) || ' vs escala'
         || ' · ' || public.ponto_fmt_min((s.trabalhado_fechado_min + coalesce(f.previsto_restante_min, 0))
                     - s.contrato_semanal_min, true)
         || ' vs contrato ' || public.ponto_fmt_min(s.contrato_semanal_min)               as texto_projecao
from sem s
left join futuro f on f.funcionario_id = s.funcionario_id and f.semana = s.semana;

create or replace view public.ponto_v_competencia_funcionario with (security_invoker = true) as
select c.empresa_ponto, c.periodo, c.status as competencia_status, d.funcionario_id,
       sum(d.saldo_min)::int                                                         as saldo_min,
       (coalesce(sum(d.trabalhado_min), 0)
        - round(sum(coalesce(m.carga_contratual_semanal_min, 2520) / 5.0) filter (where d.previsto_min > 0)))::int
                                                                                     as acima_contrato_min,
       count(*) filter (where 'extra_dia' = any(d.flags))::int                       as dias_extra,
       count(*) filter (where d.status = 'critico')::int                             as dias_criticos,
       count(*) filter (where 'intervalo_reduzido_tolerado' = any(d.flags))::int     as intervalos_reduzidos_tolerados,
       count(*) filter (where d.status = 'incompleto')::int                          as dias_pendentes
from public.ponto_competencia c
join public.ponto_dia d on d.empresa_ponto = c.empresa_ponto and c.periodo @> d.data
left join public.ponto_jornada_modelo m on m.id = d.modelo_id
group by c.empresa_ponto, c.periodo, c.status, d.funcionario_id;

create or replace view public.ponto_v_setor_dia with (security_invoker = true) as
select d.setor, d.data,
       count(*) filter (where d.primeira_entrada is not null)::int as presentes,
       count(*)::int                                               as pessoas,
       sum(d.previsto_min)::int                                    as previsto_min,
       sum(d.trabalhado_min)::int                                  as trabalhado_min,
       sum(d.saldo_min)::int                                       as saldo_min,
       (select count(*) from public.ponto_excecao e
         where e.setor is not distinct from d.setor and e.data = d.data and e.status = 'aberta')::int as excecoes_abertas
from public.ponto_dia d
group by d.setor, d.data;

-- ═════ Acesso: banco FECHADO (padrão do portal) ═════
-- RLS ligada sem policy + nada para anon/authenticated. Só as rotas /api/ponto/* (service role, com guarda).
do $$
declare r record;
begin
  for r in select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname like 'ponto\_%' and c.relkind in ('r','v','S') loop
    if r.relkind = 'r' then
      execute format('alter table public.%I enable row level security', r.relname);
    end if;
    execute format('revoke all on public.%I from anon, authenticated', r.relname);
  end loop;
end $$;

revoke execute on function public.ponto_tg_bloqueia_alteracao(), public.ponto_tg_marcacao_guarda(),
  public.ponto_tg_auditar(), public.ponto_hoje(), public.ponto_dias_uteis_apos(date, int, text),
  public.ponto_fmt_min(int, boolean)
  from public, anon, authenticated;

notify pgrst, 'reload schema';
