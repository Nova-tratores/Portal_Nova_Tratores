# PROMPT DE CONSTRUÇÃO — Módulo de Ponto (Pontotel → Portal Nova Tratores)

> Prompt-file para o Claude Code. Constrói do zero até o fim o módulo `/ponto` do portal: importa as marcações do Pontotel, calcula o dia e a semana de cada funcionário, gere por exceção e controla a troca de 20 min do almoço por saída antecipada, autorizada pelo líder do setor.
>
> **Como usar:** cole este arquivo na raiz do repositório como `docs/prompts/ponto.md` e diga ao Claude Code: *"Execute docs/prompts/ponto.md a partir da Etapa 0. Pare em cada GATE."*

---

## 0. Papel, regras de trabalho e gates

Você é o engenheiro responsável por este módulo dentro de um portal Next.js (App Router) hospedado no Railway, com banco Supabase (Postgres). Quem revisa é uma pessoa só, que não programa em tempo integral. Por isso:

1. **Trabalhe em etapas pequenas e pare em cada `🛑 GATE`.** Ao parar:
   - mostre o resumo do que fez;
   - liste os arquivos criados ou alterados;
   - mostre os comandos de teste com as saídas;
   - liste os riscos e decisões pendentes.

   Não avance sem um "ok" explícito.
2. **Nunca invente nomes de tabela, coluna, helper ou rota do portal.** Descubra-os na Etapa 0 e use os nomes reais. Onde este documento usa `<<PLACEHOLDER>>`, substitua pelo nome real encontrado.
3. **Siga os padrões que já existem no repositório:**
   - migrations SQL versionadas na pasta e convenção que o projeto já usa;
   - RPCs `SECURITY DEFINER` com `set search_path = ''`;
   - RLS com funções helper;
   - crons como GitHub Actions chamando rotas `/api/.../cron/...` com `Authorization: Bearer CRON_SECRET`;
   - helper `comCronRun` + tabela `cron_runs`;
   - sistema de permissões de telas por usuário+departamento.
4. **Zero dependências novas** no `package.json`, a menos que pedido explicitamente no gate. Os gráficos são SVG próprio ou a lib de gráficos que o portal já usa. Animações só com CSS transitions.
5. **Nada de fire-and-forget.** O Railway faz deploy contínuo e mata jobs soltos. Toda rota de cron é síncrona: só responde quando termina.
6. **Nenhuma marcação é alterada ou apagada no portal.** O Pontotel é o registro oficial (REP-P, Portaria 671). O portal é *análise gerencial e autorização*; a folha continua sendo a do Pontotel.
7. **Respeite os limites do Supabase:**
   - statement timeout de ~8 s para `authenticated`/`service_role` via PostgREST, então recálculos são sempre em lotes;
   - limite de 1.000 linhas por resposta, então telas agregadas leem de RPC que devolve `jsonb` agregado, ou paginam com `.order()` + `.range()`.
8. **Fuso:** todo cálculo em `America/Sao_Paulo`. Instantes em `timestamptz`; dia de competência em `date`.
9. **Todo número mostrado ao usuário fica escrito junto do gráfico**, sem depender de hover. O chefe quer gráficos grandes, com valores visíveis.
10. Commits pequenos e descritivos, um por subetapa, sempre com os testes passando.

---

## 1. Contexto do negócio (leia antes de tudo)

**Empresa e pessoas**
- Concessionária de tratores, com duas empresas (CNPJs) no mesmo portal: `NOVA` e `CASTRO`.
- Cerca de 20 funcionários CLT.

**Ponto**
- O ponto é batido no **Pontotel**, pelo app **BatePonto** num **aparelho coletivo**. O funcionário se identifica por **PIN**, por isso batidas duplicadas acontecem.
- Os funcionários **não têm login** no portal.

**Setores e acesso**
- Cada setor já tem um **líder** cadastrado no portal (relação setor → líder).
- O líder é quem autoriza as trocas de almoço do seu setor.
- O RH (o dono do sistema) configura tudo. A diretoria só visualiza.

**Jornada padrão (dado cadastrado, nunca hardcoded)**

| | entrada | saída almoço | volta almoço | saída | carga |
|---|---|---|---|---|---|
| seg–sex | 07:30 | 11:30 | 12:50 | 17:30 | **8h40 (520 min)** |
| sáb/dom | folga | | | | 0 |

- Semana da escala: **43h20 (2.600 min)**.
- **Contrato: 42h (2.520 min).** Divergência de **+1h20 por pessoa por semana (+80 min)**.
- O sistema **deve mostrar isso de forma permanente e visível**: um banner em todas as telas do módulo enquanto a divergência existir, e a quantificação dos minutos acima do contrato por pessoa, por empresa e por competência (potencial hora extra).
- A decisão jurídica sobre isso (aditivo contratual para 43h20 com acordo de compensação, ou mudança de escala) é do contador/RH. O sistema não decide, só mede e mostra.

**Troca de almoço**
- O almoço padrão é de 1h20 (11:30–12:50).
- Com autorização do líder, o funcionário faz almoço de **1h** (mínimo legal, art. 71 CLT): volta às 12:30 e **sai 20 min mais cedo**, às 17:10.
- A carga do dia **não muda** (continua 520 min).
- Exige termo de aceite assinado uma vez pelo funcionário.
- O sistema também faz **detecção reversa**: se alguém fez o padrão da troca sem autorização, vira pendência para o líder decidir.

**Coisas que o portal já tem** (confirmar na Etapa 0):
- módulo de RH com cadastro de funcionários e setores;
- relação setor → líder;
- sistema de permissões de telas;
- tabela `cron_runs` e helper `comCronRun` (trava, duração, status);
- cerca de 38 workflows do GitHub Actions;
- syncs pesados da Omie entre 02:00 e 05:00 BRT e incrementais em :05/:35.

**Fora de escopo:** calcular folha, alterar marcações no Pontotel, Supabase Realtime, web push, links de aprovação por WhatsApp, login de funcionário.

---

## 2. Arquitetura escolhida (resumo)

**"Livro-razão do ponto" com camada visual de gestão por exceção.**

```
Pontotel API v4 / AFD ──(cron 15 min, síncrono)──► ponto.marcacao   (append-only, versionada)
                                                        │
                    regras, jornada, troca, ocorrência  ▼
                    feriado, competência ──────► ponto.calcular_dia() ──► ponto.calc_dia(jsonb)  (função PURA)
                                                        │
                                                        ▼
                                                   ponto.dia  ──► views (security_invoker) / RPCs agregadas
                                                        │
                                                        ▼
                                                   ponto.excecao ──► Pendências (líder / RH)
```

- **Um motor só**, em Postgres. O núcleo `calc_dia(jsonb) → jsonb` é puro e IMMUTABLE, e é testado com entradas literais. O invólucro `calcular_dia(func, data)` lê as tabelas e grava.
- **Sem Realtime.** As telas "Hoje" e "TV" refazem a consulta a cada 60 s. As outras refazem ao ganhar foco.
- **Sync a cada 15 min** em horário comercial, mais um noturno. Botão "Atualizar agora" com trava de 3 min.
- **Detecção reversa gera só exceção**, nunca troca. A troca só nasce quando um humano aprova.

---

## ETAPA 0 — Reconhecimento do repositório (sem escrever código de produção)

Investigue e escreva `docs/ponto/RECON.md` com:

1. **Funcionários e setores:**
   - tabela de funcionários do RH (nome real, PK, colunas de nome, CPF, empresa, setor, admissão, desligamento, ativo);
   - tabela de setores;
   - **como o setor de um funcionário é determinado** (coluna direta? tabela de lotação com vigência?).
2. **Líder:** onde está a relação setor → líder (tabela, colunas, se tem vigência, se um líder pode ter vários setores) e como mapear `auth.users.id` ↔ funcionário do RH, necessário para "líder não aprova a si mesmo".
3. **Permissões:**
   - como funcionam as permissões de telas (usuário + departamento);
   - como registrar as novas telas `/ponto/*`;
   - helpers SQL de papel que já existam.
4. **Crons:**
   - arquivo e assinatura de `comCronRun`;
   - schema de `cron_runs`;
   - um workflow existente para usar de modelo;
   - estilo de header usado (padronizar em `Authorization: Bearer`);
   - variável `CRON_SECRET`.
5. **Migrations:** pasta, convenção de nome, como são aplicadas (CLI Supabase? manual?), se há CI rodando SQL.
6. **Front-end:**
   - layout do portal, menu, componentes base (cards, tabelas, drawer/gaveta, badges);
   - lib de gráficos já instalada;
   - padrão de data-fetching (server components? SWR? fetch manual?);
   - padrão de chamada de RPC (`supabase.rpc`).
7. **Férias e ausências:** se o módulo de RH já registra férias ou afastamentos (nome da tabela). Se sim, `ponto.ocorrencia` pode ser uma view/union em vez de digitação dupla.
8. **Storage:** bucket privado existente ou como criar um, para os termos de aceite.
9. **Cota do GitHub Actions:** minutos usados no mês (se visível) e se o repositório é privado.
10. **Tabela de placeholders:** para cada `<<PLACEHOLDER>>` deste documento, o nome real.

🛑 **GATE 0**: apresente o `RECON.md`. Liste as perguntas que só o humano responde, entre elas:
- (a) credenciais da API Pontotel por empresa;
- (b) decisão 43h20 × 42h;
- (c) período da competência de fechamento (ex.: 1–30 ou 21–20);
- (d) tolerância configurada no Pontotel;
- (e) se o Pontotel está com intervalo flexível;
- (f) data de início do módulo (sugestão: **01/12/2026**, porque a semana de implantação de 23 a 30/11 teve marcações corrigidas à mão e não serve de base).

---

## FASE 0 — Pré-requisitos humanos (checklist; o agente só confere)

Antes da Fase 1, confirme com o humano e registre em `docs/ponto/DECISOES.md`:

- [ ] **Credenciais da API v4** do Pontotel, uma por CNPJ, nas variáveis do Railway:
  - `PONTOTEL_NOVA_CLIENT_ID`, `PONTOTEL_NOVA_CLIENT_SECRET`;
  - `PONTOTEL_CASTRO_CLIENT_ID`, `PONTOTEL_CASTRO_CLIENT_SECRET`;
  - `PONTOTEL_BASE_URL`.
- [ ] Na documentação da API, confirmar:
  - endpoint de **marcações**, com filtro por período e paginação;
  - endpoint de **empregados**;
  - se a marcação tem **id estável**;
  - como vêm ajuste, justificativa e desconsideração;
  - se os horários trazem segundos;
  - rate limit.

  Teste: **uma marcação lida via curl por empresa.**
- [ ] **Jornada no Pontotel configurada com intervalo flexível** (mínimo 60 min) e carga diária fixa. Sem isso, a troca aprovada aparece como saída antecipada na folha.
- [ ] **Intervalo batido** (4 batidas por dia), não pré-assinalado. A detecção da troca depende disso.
- [ ] **Tolerância anotada** exatamente como está no Pontotel (padrão esperado: 5 min por marcação, 10 min por dia).
- [ ] **Decisão 43h20 × 42h** registrada (ou "pendente": o sistema funciona igual e mostra o banner).
- [ ] **Período da competência** definido.
- [ ] **Termo de aceite da troca** redigido e validado pelo contador (PDF modelo).
- [ ] **Data de início**: recomendado 01/12/2026.

Se as credenciais da API atrasarem, **a Fase 1 começa pela importação de AFD** (seção 5.6) e a API entra depois como incremento.

---

## FASE 1 — Dados, motor e primeiro valor

### Etapa 1.1 — Schema, RLS e helpers

Crie a migration `<<prefixo>>_ponto_01_schema.sql` (extensão `btree_gist`, schema `ponto`). Convenções:
- `empresa text check (empresa in ('NOVA','CASTRO'))`;
- minutos em `int`;
- `created_at timestamptz default now()` em toda tabela;
- **RLS habilitada em todas as tabelas**;
- **todas as views com `with (security_invoker = true)`** (sem isso a view ignora a RLS e um líder leria outros setores).

```sql
create extension if not exists btree_gist;
create schema if not exists ponto;

-- ===== Acesso =====
create table ponto.papel_usuario (
  user_id uuid primary key references auth.users(id),
  papel text not null check (papel in ('rh','diretoria')),
  concedido_por uuid, concedido_em timestamptz default now()
);
-- 'lider' NÃO é gravado aqui: deriva da relação setor→líder existente (<<TABELA_LIDER_SETOR>>).

-- ===== Vínculo Pontotel ↔ funcionário do RH (não duplica cadastro) =====
create table ponto.vinculo (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references <<TABELA_FUNCIONARIO>>(<<PK_FUNCIONARIO>>),
  empresa text not null check (empresa in ('NOVA','CASTRO')),
  pontotel_empregado_id text not null,
  cpf text not null,                          -- só RH lê; usado no AFD
  vigencia daterange not null,
  created_at timestamptz default now(),
  unique (empresa, pontotel_empregado_id),
  exclude using gist (funcionario_id with =, vigencia with &&)
);

-- ===== Marcações (append-only, versionadas) =====
create table ponto.marcacao (
  id bigserial primary key,
  empresa text not null check (empresa in ('NOVA','CASTRO')),
  fonte text not null check (fonte in ('api','afd')),
  chave_origem text not null,                 -- api: id Pontotel | afd: 'AFD:'||cnpj||':'||nsr
  versao int not null default 1,
  pontotel_empregado_id text,
  cpf text,                                   -- só quando fonte='afd'
  funcionario_id uuid,                        -- null = órfã
  data_hora timestamptz not null,
  data_ref date not null,                     -- dia de competência (ver 1.2)
  coletor text, offline boolean,
  ajustada boolean not null default false, justificativa text,
  desconsiderada boolean not null default false, motivo_desconsideracao text,
  payload jsonb not null, hash text not null, -- sha256 do payload normalizado
  cron_run_id bigint, importado_em timestamptz default now(),
  unique (empresa, fonte, chave_origem, versao)
);
create index on ponto.marcacao (funcionario_id, data_ref);
create index on ponto.marcacao (empresa, data_ref);

create function ponto.tg_bloqueia_alteracao() returns trigger language plpgsql as $$
begin raise exception 'ponto.%: tabela append-only (% bloqueado)', tg_table_name, tg_op; end $$;
create trigger marcacao_append_only before update or delete on ponto.marcacao
  for each row execute function ponto.tg_bloqueia_alteracao();

create view ponto.marcacao_vigente with (security_invoker = true) as
select * from (
  select distinct on (empresa, fonte, chave_origem) *
  from ponto.marcacao order by empresa, fonte, chave_origem, versao desc
) m where not m.desconsiderada;

-- ===== Jornada =====
create table ponto.jornada_modelo (
  id uuid primary key default gen_random_uuid(),
  empresa text not null check (empresa in ('NOVA','CASTRO')),
  nome text not null,
  carga_contratual_semanal_min int not null,  -- 2520 = 42h
  ativo boolean not null default true,
  created_at timestamptz default now()
);
create table ponto.jornada_modelo_dia (
  modelo_id uuid references ponto.jornada_modelo(id) on delete cascade,
  isodow smallint check (isodow between 1 and 7),   -- 1=seg … 7=dom (extract(isodow))
  entrada time, saida_intervalo time, volta_intervalo time, saida time,
  folga boolean not null default false,
  carga_prevista_min int generated always as (case when folga then 0 else
    ((extract(epoch from (saida_intervalo - entrada)) + extract(epoch from (saida - volta_intervalo))) / 60)::int end) stored,
  intervalo_previsto_min int generated always as (case when folga then 0 else
    (extract(epoch from (volta_intervalo - saida_intervalo)) / 60)::int end) stored,
  primary key (modelo_id, isodow),
  check (folga or (entrada < saida_intervalo and saida_intervalo < volta_intervalo and volta_intervalo < saida))
);
create table ponto.jornada_atribuicao (
  funcionario_id uuid not null, modelo_id uuid not null references ponto.jornada_modelo(id),
  vigencia daterange not null,
  exclude using gist (funcionario_id with =, vigencia with &&)
);

-- ===== Regra (espelho da parametrização do Pontotel, COM vigência) =====
create table ponto.regra (
  id uuid primary key default gen_random_uuid(),
  empresa text not null check (empresa in ('NOVA','CASTRO')),
  vigencia daterange not null,
  tolerancia_marcacao_min int not null default 5,
  tolerancia_diaria_min int not null default 10,
  intervalo_minimo_min int not null default 60,
  intervalo_tolerancia_min int not null default 5,   -- TST IRR Tema 14
  intervalo_maximo_min int not null default 120,
  interjornada_minima_min int not null default 660,
  jornada_maxima_min int not null default 600,       -- 10h trabalhadas
  dedup_seg int not null default 120,
  corte_virada interval not null default '4 hours',
  excecao_atraso_min int not null default 30,        -- atraso/saída antecipada > isto vira exceção
  conferido_pontotel_em date,
  exclude using gist (empresa with =, vigencia with &&)
);

create table ponto.feriado (
  empresa text not null, data date not null, descricao text not null,
  tipo text check (tipo in ('nacional','estadual','municipal','ponte')),
  primary key (empresa, data)
);

create table ponto.ocorrencia (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null, setor_id uuid not null,   -- snapshot p/ RLS
  tipo text not null check (tipo in ('ferias','atestado','falta_justificada','folga','abono_parcial')),
  periodo daterange not null,
  minutos_abonados int check (minutos_abonados is null or minutos_abonados > 0),
  observacao text,
  registrada_no_pontotel boolean not null default false,
  criado_por uuid not null, criado_em timestamptz default now()
);

create table ponto.competencia (
  empresa text not null check (empresa in ('NOVA','CASTRO')),
  periodo daterange not null,
  status text not null default 'aberta' check (status in ('aberta','fechada')),
  fechada_por uuid, fechada_em timestamptz,
  exclude using gist (empresa with =, periodo with &&)
);

-- ===== Troca e termo =====
create table ponto.termo_aceite (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null, versao_termo text not null,
  assinado_em date not null, arquivo_path text not null,   -- Storage, bucket privado
  registrado_por uuid not null, created_at timestamptz default now()
);

create table ponto.troca (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null, setor_id uuid not null,
  tipo text not null check (tipo in ('pontual','recorrente','periodo')),
  vigencia daterange not null,                 -- pontual = '[d,d]'
  isodows smallint[],                          -- só recorrente, ex.: '{5}'
  minutos int not null default 20 check (minutos between 1 and 20),
  status text not null default 'aprovada' check (status in ('aprovada','revogada','cancelada')),
  origem text not null check (origem in ('pedido','retroativa','rh')),
  motivo text not null,
  termo_aceite_id uuid not null references ponto.termo_aceite(id),
  excecao_id uuid,
  concedida_por uuid not null, concedida_em timestamptz default now(),
  revogada_por uuid, revogada_em timestamptz, revogada_a_partir date, motivo_revogacao text,
  check ((tipo = 'recorrente') = (isodows is not null))
);
create index on ponto.troca (funcionario_id, status);
-- "expirada" é DERIVADA (upper(vigencia) <= hoje). Não existe estado 'solicitada'.

-- ===== Resultado =====
create table ponto.dia (
  funcionario_id uuid not null, data date not null,
  empresa text not null, setor_id uuid not null,
  modelo_id uuid, regra_id uuid, troca_id uuid, ocorrencia_id uuid,
  feriado boolean not null default false,
  previsto_min int not null default 0,
  marcacoes timestamptz[] not null default '{}',
  descartadas jsonb not null default '[]',
  pares jsonb not null default '[]',           -- [{ini,fim,min}]
  slots jsonb,                                 -- {E1:{esperado,real,desvio},S1,E2,S2,faltante_sugerido}
  primeira_entrada timestamptz, ultima_saida timestamptz,
  intervalo_min int, trabalhado_bruto_min int,
  trabalhado_min int, abonado_min int not null default 0, saldo_min int,   -- null se incompleto
  atraso_min int not null default 0, saida_antecipada_min int not null default 0, extra_min int not null default 0,
  tolerado boolean not null default false, troca_detectada boolean not null default false,
  status text not null check (status in ('ok','atencao','critico','incompleto','em_andamento','folga','ausencia')),
  flags text[] not null default '{}',
  explicacao jsonb not null default '[]',
  hash_entrada text not null, versao_motor int not null,
  congelado boolean not null default false,
  calculado_em timestamptz default now(),
  primary key (funcionario_id, data)
);
create index on ponto.dia (setor_id, data);
create index on ponto.dia (data) where status in ('atencao','critico','incompleto');
create index on ponto.dia using gin (flags);

create table ponto.excecao (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid, data date not null, tipo text not null,
  setor_id uuid,                               -- null só p/ órfã
  severidade text not null check (severidade in ('info','atencao','critica')),
  dono text not null check (dono in ('lider','rh')),
  status text not null default 'aberta' check (status in ('aberta','resolvida','ignorada')),
  auto_resolvida boolean not null default false,
  detalhe jsonb, prazo date,                   -- data + 2 dias úteis; "atrasada" é derivada
  acao text check (acao in ('troca_retroativa','nao_autorizada','ajustar_no_pontotel','conferido','ocorrencia')),
  resolvido_por uuid, resolvido_em timestamptz, resolucao text,
  created_at timestamptz default now()
);
create unique index excecao_chave on ponto.excecao ((coalesce(funcionario_id::text, detalhe->>'pontotel_empregado_id')), data, tipo);

create table ponto.dia_sujo (
  funcionario_id uuid not null, data date not null, motivo text, em timestamptz default now(),
  primary key (funcionario_id, data)
);

create table ponto.auditoria (
  id bigserial primary key, tabela text not null, registro_id text, acao text not null,
  antes jsonb, depois jsonb, user_id uuid, em timestamptz default now()
);
create trigger auditoria_append_only before update or delete on ponto.auditoria
  for each row execute function ponto.tg_bloqueia_alteracao();
```

Também nesta migration:

- **Trigger genérica de auditoria** `ponto.tg_auditar()` em: `troca`, `excecao`, `regra`, `jornada_modelo`, `jornada_modelo_dia`, `jornada_atribuicao`, `vinculo`, `ocorrencia`, `competencia`, `termo_aceite`, `papel_usuario`, `feriado`. Ela grava `auth.uid()`, `antes` e `depois`.
- **Helpers**, todos `stable security definer set search_path = ''`:
  - `ponto.papel() returns text`: `'rh'`, `'diretoria'` ou null, a partir de `papel_usuario`;
  - `ponto.setores_liderados() returns uuid[]`: setores em que `auth.uid()` é líder **hoje**, pela relação existente;
  - `ponto.lidera_setor(p_setor uuid) returns boolean`;
  - `ponto.funcionario_do_usuario() returns uuid`: mapeia `auth.uid()` → funcionário do RH;
  - `ponto.setor_do_funcionario(p_func uuid, p_data date) returns uuid`: lê a lotação do RH na data;
  - `ponto.dias_uteis_apos(p_data date, p_n int) returns date`: pula sábado, domingo e feriado.
- **Policies.** Use sempre a forma `(select ponto.papel())`, que é avaliada uma vez.
  - SELECT em `dia`, `excecao`, `troca`, `ocorrencia`: `(select ponto.papel()) in ('rh','diretoria') or setor_id = any((select ponto.setores_liderados()))`.
  - SELECT em `marcacao`, `vinculo`, `auditoria`, `papel_usuario`, `termo_aceite`, `dia_sujo`: só `rh`.
  - SELECT em `regra`, `feriado`, `competencia`, `jornada_*`: qualquer autenticado com papel ou que seja líder (o banner e as telas precisam).
  - **Nenhuma** policy de INSERT, UPDATE ou DELETE para `authenticated`. Escrita só por RPC.
- **Grants:**
  - `revoke all on all tables in schema ponto from anon`;
  - `grant usage on schema ponto to authenticated`;
  - `select` só nas tabelas e views com policy;
  - expor o schema `ponto` no PostgREST (Settings → API → Exposed schemas), ou usar só RPCs em `public` como fachada, conforme o padrão do portal descoberto na Etapa 0.

**Views** (`security_invoker = true`):

- `ponto.v_divergencia_escala`: por modelo, `carga_escala_semanal_min` (Σ `carga_prevista_min`), `carga_contratual_semanal_min` e `delta_min`. Com a escala padrão deve dar **2600 / 2520 / +80**.
- `ponto.v_semana`: por funcionário e semana ISO (segunda-feira):
  - `previsto_min` = Σ previsto;
  - `trabalhado_min` = Σ trabalhado não nulo;
  - `dias_pendentes` = contagem de incompletos;
  - `saldo_min`;
  - `contrato_proporcional_min` = (carga_contratual/5) × dias com previsto > 0, ou seja, 504 por dia útil;
  - `acima_contrato_min` = trabalhado − contrato_proporcional;
  - `projecao_min` = trabalhado dos dias fechados + Σ previsto dos dias restantes, incluindo hoje;
  - `texto_projecao`, por exemplo "fecha 43h05 · −15 min vs escala · +1h05 vs contrato 42h".
- `ponto.v_competencia_funcionario`: saldo acumulado, minutos acima do contrato, nº de dias com `extra_dia`, nº de flags críticas, nº de `intervalo_reduzido_tolerado`.
- `ponto.v_setor_dia`: agregado por setor e dia (presentes, previsto, trabalhado, saldo, nº de exceções).

**Seeds** (migration separada `_ponto_02_seed.sql`):
- modelo "Padrão 8h40 seg–sex" para NOVA e CASTRO, com `carga_contratual_semanal_min = 2520`, seg–sex 07:30/11:30/12:50/17:30 e sáb/dom folga;
- `regra` vigente desde a data de início, com os defaults acima;
- feriados nacionais de 2026–2027, mais os municipais de Piraju **a preencher pelo RH** (deixe `TODO` na tela);
- competência aberta atual.

**Teste de RLS obrigatório:** `sql/tests/ponto_rls.sql`.
- Usa `set local role authenticated` e `set local request.jwt.claims = '{"sub":"<uuid>"}'` com 4 usuários de fixture: RH, diretoria, líder A (setor A) e líder B (setor B).
- Verifica contagens em `dia`, `v_semana`, `excecao`, `troca` e `marcacao`.
- **O líder A vê 0 linhas do setor B e 0 linhas de `marcacao` e `vinculo`.**
- Chama cada RPC de escrita como líder de outro setor e espera erro.

🛑 **GATE 1.1**: migrations aplicadas em banco de desenvolvimento ou branch, `v_divergencia_escala` retornando `2600 | 2520 | 80` e `ponto_rls.sql` verde.

---

### Etapa 1.2 — Motor de cálculo

#### 1.2.a Núcleo puro: `ponto.calc_dia(p jsonb) returns jsonb`

`language plpgsql immutable`, **sem acesso a tabelas**. Entrada:

```json
{
  "data": "2026-12-09",
  "agora": "2026-12-10T08:00:00-03:00",
  "fechado": true,
  "escala_dia": {"folga": false, "entrada": "07:30", "saida_intervalo": "11:30",
                 "volta_intervalo": "12:50", "saida": "17:30",
                 "carga_prevista_min": 520, "intervalo_previsto_min": 80},
  "feriado": false,
  "ocorrencia": null,                       // {"tipo":"ferias"} | {"tipo":"abono_parcial","minutos_abonados":120}
  "troca": null,                            // {"id":"…","minutos":20}
  "regra": {"tolerancia_marcacao_min":5, "tolerancia_diaria_min":10, "intervalo_minimo_min":60,
            "intervalo_tolerancia_min":5, "intervalo_maximo_min":120, "interjornada_minima_min":660,
            "jornada_maxima_min":600, "dedup_seg":120, "excecao_atraso_min":30},
  "marcacoes": ["2026-12-09T07:30:00-03:00", "…"],   // vigentes, ordenadas
  "ultima_saida_dia_anterior": "2026-12-08T17:30:00-03:00"
}
```

Saída: todos os campos de `ponto.dia` (exceto chaves e metadados), mais `"excecoes": [{"tipo","severidade","dono","detalhe"}]`.

**Algoritmo** (as constantes vêm de `regra`):

1. **Previsto e slots esperados**
   - `previsto = 0` se `escala_dia.folga`, `feriado` ou ocorrência de dia inteiro (`ferias`, `atestado`, `falta_justificada`, `folga`). Status `folga` (escala/feriado) ou `ausencia` (ocorrência).
   - Senão, `previsto = carga_prevista_min`.
   - `abonado = ocorrencia.minutos_abonados` se `abono_parcial`, senão 0.
   - Slots esperados, com `m = troca.minutos` ou 0:
     - `E1 = entrada`;
     - `S1 = saida_intervalo`;
     - `E2 = volta_intervalo − m`;
     - `S2 = saida − m`.
2. **Dedup**: percorre as marcações em ordem e descarta a batida se `batida − última_mantida ≤ dedup_seg`. A descartada vai para `descartadas` e o dia recebe a flag `batida_duplicada`.
3. **Pareamento** (`n` = número de batidas mantidas)
   - **`n = 0`**:
     - `previsto > 0`, `fechado` e sem ocorrência: flag `sem_marcacao`, status `critico`, `trabalhado = 0`, `saldo = −previsto`.
     - `previsto > 0` e não fechado: status `em_andamento`, sem flags.
   - **`n` par**: pares (1,2), (3,4)… O intervalo é a **maior** lacuna entre pares; as demais viram "pausas extras" na `explicacao`.
   - **`n` ímpar**:
     - se `fechado`: status `incompleto`, `trabalhado_min = null`, `saldo_min = null`, flag `marcacao_impar`;
     - se não fechado: status `em_andamento` e o último par fica "aberto até `agora`" só para a régua (`pares[-1].aberto = true`).
     - Com `n = 3`, testa a inserção do horário esperado em cada slot (E1, S1, E2, S2), respeitando a ordem cronológica. Escolhe a de menor `Σ|real − esperado|` e grava `slots.faltante_sugerido`. Se a segunda melhor opção tiver custo até 30 min maior que a primeira, grava `'ambiguo'`.
4. **Bruto**: `trabalhado_bruto` = Σ dos pares fechados. Em dia ímpar, serve só para exibição.
5. **Tolerância (art. 58 §1º)**, só com `n = 4` e `previsto > 0`:
   - `desvio_X = |real_X − esperado_X|` para X em E1, S1, E2 e S2;
   - se `max(desvio) ≤ tolerancia_marcacao_min` **e** `Σ desvio ≤ tolerancia_diaria_min`, então `trabalhado = previsto`, `tolerado = true` e um passo explicativo vai para `explicacao`;
   - senão, `trabalhado = trabalhado_bruto`. A variação conta **inteira**, não só o excedente (Súmula 366 TST);
   - com `n = 2` ou `n ≥ 6`: `trabalhado = trabalhado_bruto`.
6. **Saldo e decomposição**
   - `saldo = trabalhado + abonado − previsto`.
   - Se não tolerado:
     - `atraso = max(0, primeira_entrada − E1)`;
     - `saida_antecipada = max(0, S2 − ultima_saida)`;
     - `extra = max(0, saldo)`.
   - Com `previsto = 0` e `n > 0`: `extra = trabalhado_bruto` e flag `trabalho_em_folga`.
7. **Detecção reversa de troca** (sem troca, `fechado`, `n = 4`, `previsto > 0`). Calcula:
   - `reducao = intervalo_previsto − intervalo_real`;
   - `antecipacao = S2 − ultima_saida`.

   Se `10 ≤ reducao ≤ 25`, `10 ≤ antecipacao ≤ 30` **e** `|trabalhado_bruto − previsto| ≤ tolerancia_diaria`:
   - flag `troca_sem_aprovacao`, `troca_detectada = true`;
   - **suprime** `saida_antecipada` e `atraso` nesse dia.
8. **Troca não usada**: com troca, se `ultima_saida ≥ saida_original − 5 min` e `intervalo ≥ intervalo_previsto − 5`, flag `troca_nao_usada`.
9. **Flags, severidade e exceções**

| flag | condição | severidade | vira exceção? (dono) |
|---|---|---|---|
| `marcacao_impar` | n ímpar e fechado | crítica | sim (rh) |
| `sem_marcacao` | n = 0, previsto > 0, sem ocorrência, fechado | crítica | sim (rh) |
| `intervalo_curto` | intervalo < (intervalo_minimo − intervalo_tolerancia) = **< 55**, com bruto > 360 | crítica | sim (rh) |
| `intervalo_reduzido_tolerado` | 55 ≤ intervalo < 60 | info (painel conta reincidência ≥ 3 na competência) | não |
| `intervalo_longo` | intervalo > 120 | atenção | não |
| `sem_intervalo` | 1 par só, com mais de 360 min | crítica | sim (rh) |
| `interjornada_curta` | primeira_entrada − ultima_saida_dia_anterior < 660 | crítica | sim (rh) |
| `jornada_acima_10h` | trabalhado_bruto > 600 | crítica | sim (rh) |
| `extra_dia` | extra > 0 e não tolerado | info (habitualidade, Súmula 85 IV) | não |
| `atraso` | atraso > tolerancia_marcacao | atenção | só se > `excecao_atraso_min` (líder) |
| `saida_antecipada` | > tolerância, sem troca e sem detecção | atenção | só se > `excecao_atraso_min` (líder) |
| `troca_sem_aprovacao` | passo 7 | atenção | sim (líder) |
| `troca_nao_usada` | passo 8 | info | não |
| `trabalho_em_folga` | previsto = 0 e n > 0 | atenção | sim (rh) |
| `batida_duplicada` | dedup aplicado | info | sim (rh) **só se o dedup mudou a paridade** |
| `marcacao_ajustada` | alguma batida com `ajustada` (o invólucro informa) | info | não |

   O status é a pior severidade presente (`critico` > `atencao` > `ok`). `incompleto`, `em_andamento`, `folga` e `ausencia` têm precedência e não são sobrescritos.

   **Exceções só nascem para dia fechado** (`data < hoje` em BRT).
10. **`explicacao`**: array de strings legíveis, por exemplo:
    - "Previsto 8h40 (escala Padrão, quarta)";
    - "Troca aprovada −20 min: volta 12:30, saída 17:10";
    - "Desvios 3+2+0+4 = 9 ≤ 10 → variação desprezada (art. 58 §1º)";
    - "Saldo 0".

#### 1.2.b Testes do núcleo: `sql/tests/ponto_calc.sql`

Cada caso chama `ponto.calc_dia('<jsonb literal>')` e compara os campos esperados com `raise exception` em caso de diferença. Roda num Postgres vazio; adicione um job no CI se já existir CI, ou um script `npm run test:sql`. Escala padrão em todos os casos, salvo indicação.

1. Dia perfeito, 07:30/11:30/12:50/17:30 → saldo 0, `ok`.
2. Entrada 07:34 → tolerado, saldo 0.
3. Entrada 07:36 → bruto, saldo −6, flag `atraso` (sem exceção: 6 ≤ 30).
4. 07:25 … 17:35 → Σ 10 → tolerado, saldo 0.
5. 07:24 … 17:35 → desvio 6 > 5 → bruto, saldo +11, `extra_dia`.
6. Desvios 3+3+3+3 = 12 → bruto.
7. Troca aprovada, 07:30/11:30/12:30/17:10 → `ok`, saldo 0.
8. Troca aprovada com volta às 12:28 → intervalo 58 → tolerado, mais `intervalo_reduzido_tolerado` (info), **sem** crítico.
9. Sem troca, 07:30/11:30/12:30/17:10 → `troca_sem_aprovacao`, sem `saida_antecipada`, exceção para o líder.
10. Sem troca, saída 17:00 com intervalo de 80 → `saida_antecipada` de 30, sem detecção (carga não bate), sem exceção (30 não é > 30).
11. Troca aprovada, mas o dia foi 12:50/17:30 → `troca_nao_usada`, saldo 0.
12. Batidas 11:30/12:50/17:30 → `incompleto`, faltante sugerido E1, trabalhado e saldo nulos.
13. Batidas 07:30/11:30/17:30 → `incompleto`, faltante sugerido E2 (não ambíguo).
14. Batidas 07:30/12:10/17:30 → `incompleto`, `faltante_sugerido = 'ambiguo'`.
15. Duplicata de PIN, 07:30:10 e 07:31:00 → dedup, 4 mantidas, `ok`, `batida_duplicada`.
16. Intervalo de 50 min → `intervalo_curto`, crítico.
17. Intervalo de 130 min → `intervalo_longo`.
18. 1 par de 07:30 a 16:00 → `sem_intervalo`, crítico.
19. Saída às 01:30 do dia seguinte (dentro da virada de 04:00, pertence ao dia D) → `jornada_acima_10h`.
20. Dia D+1 com entrada 07:30 após saída 01:30 → `interjornada_curta`.
21. Feriado sem batida → `folga`, saldo 0.
22. Feriado com batidas → `trabalho_em_folga`, extra = bruto.
23. Férias → `ausencia`, previsto 0.
24. Abono parcial de 120 com 07:30–11:30 e 13:30–17:30 → saldo considera o abono.
25. Dia útil fechado sem batida → `sem_marcacao`, saldo −520.
26. Hoje às 10:00 com 1 batida → `em_andamento`, sem exceção.
27. Seis batidas (com pausa de café) → bruto, maior lacuna = intervalo.
28. Jornada de 10h05 → `jornada_acima_10h`.

#### 1.2.c Invólucro e materialização

- **`ponto.calcular_dia(p_func uuid, p_data date) returns void`**, `security definer`, `set search_path = ''`, executável só por `service_role` e pelas RPCs internas.
  1. Monta o jsonb de entrada a partir de:
     - `marcacao_vigente` com `funcionario_id` e `data_ref`;
     - `jornada_atribuicao` e `jornada_modelo_dia` (pelo `isodow`);
     - `regra` vigente da empresa na data;
     - `feriado`;
     - `ocorrencia`;
     - troca vigente: `status='aprovada'`, ou `status='revogada'` com `data < revogada_a_partir`; `data <@ vigencia`; e `isodows` nulo ou contendo `extract(isodow from data)`;
     - `ultima_saida` do dia anterior em `ponto.dia`;
     - `fechado = data < (now() at time zone 'America/Sao_Paulo')::date`.
  2. Calcula `hash_entrada = md5(entrada::text)`.
  3. Se `congelado`, não faz nada. Se o `hash_entrada` e a `versao_motor` forem iguais aos gravados, não faz nada.
  4. Chama `calc_dia` e faz upsert em `ponto.dia`, com `setor_id = setor_do_funcionario(func, data)`.
  5. **Sincroniza exceções**:
     - presente e sem linha → insere `aberta` com `prazo = dias_uteis_apos(data, 2)`;
     - presente e com linha `aberta` → atualiza só `detalhe`;
     - ausente e linha `aberta` → `resolvida`, `auto_resolvida = true`, resolução "condição desapareceu";
     - ausente e linha resolvida ou ignorada por humano → não mexe.
- **`ponto.motor_versao() returns int`**: constante (começa em 1). Toda mudança de lógica sobe a versão.
- **`ponto.recalcular(p_func uuid, p_de date, p_ate date)`**:
  - limite de **7 dias** se `p_func` é null (todos) ou de **62 dias** para um funcionário, senão erro;
  - loop chamando `calcular_dia`, depois remove os itens de `dia_sujo` no intervalo.
- **`ponto.materializar(p_de date, p_ate date)`**: garante uma linha em `dia` para todo funcionário com vínculo e atribuição de jornada vigentes × cada data do intervalo, chamando `calcular_dia`. **É isso que faz a falta aparecer.** Rode em lotes de 7 dias.
- **`ponto.marcar_sujo(p_func uuid, p_de date, p_ate date, p_motivo text)`**: limitado a `[início da competência aberta, hoje]`.

**Data de competência da marcação:** `data_ref = ((data_hora at time zone 'America/Sao_Paulo') - regra.corte_virada)::date`, gravada no insert pela rotina de sync.

🛑 **GATE 1.2**: os 28 casos de `ponto_calc.sql` verdes, mais um exemplo de `explicacao` impresso para os casos 4, 7, 9 e 12.

---

### Etapa 1.3 — Sync com o Pontotel

**Cliente** `lib/ponto/pontotel.ts`:
- OAuth client-credentials por empresa, token em **cache em memória** renovado com 5 min de folga;
- um 401 renova o token uma vez;
- 429 ou 5xx: backoff exponencial com **máximo de 3 tentativas** e depois falha;
- paginação completa, conferindo o total quando a API informa;
- endpoints conforme a Fase 0 (placeholders `<<EP_MARCACOES>>` e `<<EP_EMPREGADOS>>`).

**Função de sync** `lib/ponto/sync.ts` → `sincronizarEmpresa(empresa, modo)`:

1. Janela: `modo='dia'` lê de D−3 a hoje; `modo='noite'` lê de D−40 a hoje. Não há cursor.
2. Normaliza cada payload (ordena chaves, remove campos voláteis como timestamps de leitura) e calcula `hash = sha256`.
3. Para cada marcação, pela chave `(empresa, 'api', id)`:
   - não existe → insere `versao = 1`;
   - existe com o mesmo hash → ignora;
   - hash diferente → insere `versao + 1`, com `ajustada`, `justificativa` e `desconsiderada` vindos do payload.
4. Resolve `funcionario_id` pelo `vinculo` vigente em `data_ref`. Se não resolver, grava com `funcionario_id = null` e gera a exceção `orfa_sem_vinculo` (dono rh, chave por empregado e data).
5. **Marcação que sumiu:** **somente** se todas as páginas da janela retornaram 2xx e o total confere, e uma marcação vigente da janela não veio. Nesse caso, insere nova versão `desconsiderada = true` com `motivo_desconsideracao = 'sumiu_da_api'`.
6. **Run com falha** não recalcula nada.
7. **Pós-import:**
   - `calcular_dia` dos pares (funcionário, data) tocados;
   - drena `dia_sujo` (até 200);
   - no `modo='noite'`, também `materializar(D−40, D−1)` em lotes de 7 dias e atualiza a lista de empregados da API para a tela de Vínculos (tabela `ponto.empregado_api` com empresa, id, nome, CPF, ativo e visto_em; só RH lê).
8. Retorna `{lidas, novas, versoes, desconsideradas, orfas, dias_recalculados, duracao_ms}`.

Todas as escritas no banco são feitas via RPC `service_role` (`ponto.sync_upsert_marcacoes(p_empresa text, p_itens jsonb)`, em lotes de até 500), nunca com insert direto do client.

**Rota de cron** `app/api/ponto/cron/sync/route.ts`, `POST ?modo=dia|noite`:
- `Authorization: Bearer ${CRON_SECRET}`, **fail-closed**: secret ausente no ambiente → 500; header errado → 401;
- `comCronRun('ponto-sync-NOVA', …)` e depois `comCronRun('ponto-sync-CASTRO', …)`, em sequência, com trava: se há run aberto, pula;
- **síncrona**, responde só ao final, com o JSON agregado.

**Workflows** (`.github/workflows/ponto-sync-dia.yml` e `ponto-sync-noite.yml`):

```yaml
# Dia útil: 07:07–18:52 BRT a cada 15 min | sábado 07:07–13:37 a cada 30 min
on:
  schedule:
    - cron: '7,22,37,52 10-21 * * 1-5'
    - cron: '7,37 10-16 * * 6'
  workflow_dispatch:
jobs:
  sync:
    runs-on: ubuntu-latest
    timeout-minutes: 6
    steps:
      - run: |
          curl --fail-with-body --max-time 240 -X POST \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            "${{ secrets.PORTAL_URL }}/api/ponto/cron/sync?modo=dia"
```

O noturno usa `cron: '50 8 * * *'` (05:50 BRT, depois do bloco pesado da Omie) e `?modo=noite`, com `--max-time 540`. Se a cota do Actions apertar, o diurno cai para `'7,37 10-21 * * 1-5'`.

**"Atualizar agora"** (`POST /api/ponto/sync-agora`):
- valida o JWT do usuário no servidor e exige papel `rh` ou ser líder;
- recusa (429 amigável) se o último run de ponto começou há menos de 3 min;
- chama `sincronizarEmpresa(…,'dia')` para as duas empresas.

**Nenhuma rota `/api/ponto/*`, fora a de cron e a de sync, usa service role.** As telas leem com o client autenticado (RLS).

**Importação de AFD (contingência e histórico)** `lib/ponto/afd.ts`:
- upload na tela Saúde (RH), arquivo texto da Portaria 671;
- lê o **registro tipo 7** (marcação de REP-P): NSR, data/hora com precisão de **minuto**, CPF, data/hora de gravação, coletor e flag online/offline. Valide o layout contra o leiaute oficial do AFD (gov.br) antes de codar;
- `chave_origem = 'AFD:'||cnpj||':'||nsr`, `fonte = 'afd'`;
- funcionário resolvido pelo CPF do vínculo;
- **dedup contra a API:** se já existe marcação `api` vigente do mesmo funcionário no mesmo minuto truncado, a linha AFD entra com `desconsiderada = true` e motivo `substituida_api`;
- relatório final: lidas, novas, substituídas, órfãs.

🛑 **GATE 1.3**: prove, com saída de log ou consulta:
- (a) duas execuções seguidas → 0 linhas novas;
- (b) ajuste simulado (payload alterado) → `versao = 2` e o dia recalculado;
- (c) secret ausente → 500, header errado → 401;
- (d) dois syncs simultâneos → o segundo pula pela trava;
- (e) AFD de exemplo importado, com dedup por minuto funcionando.

---

### Etapa 1.4 — Vínculos, configuração e saúde (telas do RH)

Rota `/ponto/config` (só RH), com abas:

1. **Vínculos**:
   - lista de `empregado_api` ao lado dos funcionários do RH;
   - sugestão de par por CPF e, na falta, por nome normalizado (sem acento, minúsculo);
   - o RH confirma cada vínculo (RPC `ponto.vinculo_salvar`); nada é automático;
   - contador de órfãs.
2. **Jornada**:
   - editor do modelo por dia da semana;
   - **total semanal calculado ao vivo e o alerta "Escala soma 43h20 · contrato 42h · +1h20"**;
   - atribuição de modelo por funcionário com vigência.
3. **Regra**: valores com vigência, mais o campo "conferido com o Pontotel em" e o aviso **"estes valores devem ser idênticos aos do Pontotel"**.
4. **Feriados**: CRUD; os municipais de Piraju vêm marcados como pendentes até alguém preencher.
5. **Ocorrências**:
   - CRUD (férias, atestado, falta justificada, folga, abono parcial);
   - checkbox "registrada no Pontotel", com aviso amarelo quando desmarcado;
   - se o RH já tem férias cadastradas, mostrar como somente-leitura vindas de lá.
6. **Saúde**:
   - runs de `ponto-sync-*` das últimas 24h (status, duração, contagens);
   - **idade do dado**;
   - órfãs, dedups que mudaram a paridade;
   - botão "Recalcular período", que divide em lotes de 7 dias e mostra o progresso;
   - upload de AFD.

Todas as escritas por RPCs `security definer` com checagem `ponto.papel() = 'rh'` na primeira linha e motivo obrigatório. Cada uma marca `dia_sujo` e recalcula inline se forem até 140 dias-funcionário; senão, deixa para o sync drenar.

**Faixa vermelha global do módulo:** último sync OK há mais de 45 min em horário comercial (seg–sex 07:30–18:30).

🛑 **GATE 1.4**: vínculos completos, zero órfãs, regra conferida e o alerta de divergência visível no editor.

---

### Etapa 1.5 — Telas de primeiro valor: Hoje, Semana e gaveta do Dia

**Regras visuais gerais (valem para todo o módulo):**
- **Banner fixo** no topo de todas as telas `/ponto/*` enquanto `v_divergencia_escala.delta_min ≠ 0`: *"Escala cadastrada soma **43h20**/semana · contrato prevê **42h** · **+1h20** por pessoa/semana"*, com link para o card "horas acima do contrato".
- **Carimbo** em toda tela: "dados de HH:MM (há X min) · **Atualizar agora**".
- **Valores sempre escritos** junto das marcas, KPIs com fonte grande e transições CSS de 300 ms quando os dados mudam.
- **Cores**: verde = trabalhado; roxo = minutos trocados; vermelho = par aberto ou ímpar; âmbar = atenção; tracejado = escala esperada. Para saldo, escala divergente (negativo / neutro / positivo).
- **Responsivo**: o líder usa no celular.

**1. Hoje** (`/ponto`; RH, diretoria e líder, este só no próprio setor)
- **4 KPIs grandes:** Dentro agora **X/Y** · No almoço · Já saíram · **Sem batida até 07:45**.
- **Régua do dia**, agrupada por setor, um funcionário por linha:
  - faixa de 06:00 a 19:00, escala-sombra tracejada;
  - blocos verdes dos pares, com **o horário escrito nas pontas**;
  - roxo nos 20 min trocados (no almoço e no fim);
  - vermelho no par aberto ou ímpar, e o slot faltante sugerido em contorno vermelho;
  - linha vertical **"agora"**, que anda no cliente a cada 30 s;
  - à direita, um mini-anel da semana (trabalhado / 43h20) com o número.
- **Curva "pessoas dentro"** ao longo do dia, em área em degraus, com rótulo no pico e no vale do almoço.
- Refetch a cada **60 s** com a aba visível. Lê de uma RPC `ponto.rpc_hoje(p_data date)` que devolve jsonb agregado.
- Componente de régua em **SVG próprio**: `components/ponto/ReguaDia.tsx`, reutilizado em todas as telas.

**2. Semana** (`/ponto/semana?semana=YYYY-MM-DD`)
- **Card de equipe no topo:** trabalhado × previsto (escala) × contrato, com os três números grandes.
- Uma linha por funcionário com:
  - **barra-bala** horizontal: barra do trabalhado, marcador em **42h (contrato)** e marcador em **43h20 (escala)**, números escritos;
  - **5 células** seg–sex com o saldo do dia (cor divergente e número, por exemplo "+12" ou "−35"); a célula de dia incompleto mostra "?" vermelho;
  - selo **"N pendentes"** quando há dias ímpares;
  - **texto da projeção** com as duas referências.
- Navegação entre semanas e filtro por setor e empresa.

**3. Gaveta do Dia**: abre ao clicar em qualquer dia, em qualquer tela.
- Régua do dia em tamanho grande.
- Tabela de slots: esperado | real | desvio.
- Batidas descartadas (dedup) e marcações ajustadas, com a justificativa.
- **"Por que este saldo?"**: lista numerada da `explicacao`.
- Exceções do dia com status.

**Permissões:** registre `/ponto`, `/ponto/semana` e `/ponto/config` no sistema de permissões de telas. O escopo dos dados é sempre da RLS.

🛑 **GATE 1.5, aceite da Fase 1:**
- [ ] Duas execuções seguidas do sync → 0 linhas novas.
- [ ] Ajuste no Pontotel → `versao = 2` e o dia recalculado.
- [ ] Deploy no meio de um sync → o run seguinte completa sem duplicar.
- [ ] Zero órfãs.
- [ ] `ponto_calc.sql` (28 casos) e `ponto_rls.sql` verdes.
- [ ] Banner 43h20 × 42h visível em todas as telas.
- [ ] Um dia útil sem batida (sem ocorrência) aparece como `sem_marcacao` no dia seguinte.
- [ ] **2 semanas de 3 funcionários batem com o espelho do Pontotel ao minuto.** Toda diferença é explicada e corrigida em regra ou no motor, com `motor_versao` incrementada.
- [ ] Hoje e Semana carregam em menos de 1 s e mostram a idade do dado.

---

## FASE 2 — Trocas e gestão por exceção

### Etapa 2.1 — Termo de aceite e RPCs de troca

- **Bucket privado** `ponto-termos` no Storage. Upload só via rota do servidor que valida o papel `rh`, e leitura por URL assinada de curta duração.
- RPC `ponto.termo_registrar(p_func, p_versao, p_assinado_em, p_path)` (rh).
- **RPCs** (`security definer`, `set search_path = ''`, motivo obrigatório):

| RPC | quem | validações | efeito |
|---|---|---|---|
| `troca_conceder(p_func, p_tipo, p_vigencia daterange, p_isodows smallint[], p_minutos int, p_motivo text)` | líder do setor do funcionário na data, ou rh | termo existe · competência aberta em toda a vigência · **sem sobreposição** com outra troca aprovada (expanda os dias da vigência ∩ isodows) · **não a si mesmo** (`funcionario_do_usuario() <> p_func`) · intervalo resultante ≥ 60 | insere `aprovada`, `origem = 'pedido'` (ou `'rh'`), `setor_id` como snapshot; marca sujos e recalcula |
| `excecao_decidir_troca(p_excecao_id, p_decisao 'aprovar'\|'nao_autorizar', p_motivo)` | líder do setor ou rh | a exceção é `troca_sem_aprovacao` e está `aberta` · competência aberta · termo existe (se aprovar) | **aprovar**: cria troca pontual `origem = 'retroativa'`, `excecao_id`; recalcula; a exceção se auto-resolve com `acao = 'troca_retroativa'`. **Não autorizar**: resolve com `acao = 'nao_autorizada'`; o dia mantém a saída antecipada e o saldo real; cria item informativo para o rh: "tratar no Pontotel (desconto ou advertência a critério)" |
| `troca_revogar(p_id, p_a_partir date, p_motivo)` | líder ou rh | `p_a_partir >= hoje` | `revogada`, `revogada_a_partir`; o passado continua aprovado |
| `troca_cancelar(p_id, p_motivo)` | líder ou rh | `lower(vigencia) > hoje` | `cancelada` |

- **Troca de quem é líder ou RH**: só outro RH ou a diretoria concede. É a **única** escrita permitida à diretoria.
- `revoke execute … from public, anon`; `grant execute … to authenticated` só nessas RPCs.

### Etapa 2.2 — Pendências (inbox do líder e do RH)

`/ponto/pendencias`:
- Exceções `aberta` em que o usuário é dono (líder do setor ou rh), **agrupadas por severidade e por dia**.
- **Cartão** de cada exceção:
  - nome e setor;
  - **mini-régua do dia**; no caso de `troca_sem_aprovacao`, ela mostra os 20 min "deslocados" do almoço para o fim;
  - explicação em uma linha, vinda da flag;
  - **botões grandes**, conforme o tipo:
    - `troca_sem_aprovacao` → **Aprovar retroativa** / **Não autorizar** (pede motivo de 1 linha);
    - `marcacao_impar` / `sem_marcacao` → **Ajustar no Pontotel**, que abre um checklist com o passo a passo, depois **Conferido**, ou **Registrar ocorrência**;
    - críticas legais → **Conferido** (com comentário) / **Ignorar** (motivo obrigatório);
  - **barra de prazo** (2 dias úteis), destacada quando vencida.
- **Estado vazio:** "Tudo em dia no setor ✓".
- **Badge no menu** com o contador de exceções abertas do usuário.
- O RH vê também os itens do líder (aba "Todas") e os vencidos destacados.

### Etapa 2.3 — Trocas e Competência

- `/ponto/trocas`:
  - lista (vigentes, futuras e encerradas, com "expirada" derivada);
  - criar (pontual, recorrente com dias da semana, ou período), revogar, cancelar;
  - status do termo por funcionário.
  - Sem termo, o botão aparece como "Termo pendente — RH", e o RH pode anexar o termo ali mesmo.
- `/ponto/competencia` (RH):
  - **Fechar**: marca `congelado = true` em `dia` do período e `status = 'fechada'`. Depois disso, as RPCs rejeitam alterações no período.
  - **Reabrir**: só RH, com motivo, auditado; descongela.
  - **Conciliação**: para cada funcionário, o total do portal ao lado do total do espelho do Pontotel (digitado ou importado por CSV), com a diferença. A meta é diferença 0 ou explicada.

🛑 **GATE 2, aceite da Fase 2:**
- [ ] Troca aprovada faz o dia 07:30/11:30/12:30/17:10 ficar `ok`, saldo 0.
- [ ] O mesmo padrão sem troca gera pendência para o líder no primeiro sync após D+1 (ou no noturno).
- [ ] "Aprovar retroativa" resolve a exceção sozinha.
- [ ] "Não autorizar" mantém o saldo real.
- [ ] Sem termo não há concessão.
- [ ] O líder não concede a si mesmo.
- [ ] Com a competência fechada, só o RH altera, e só reabrindo.
- [ ] Toda ação aparece em `ponto.auditoria`.
- [ ] A inbox de um setor de teste tem menos de 10 itens por semana (atraso ≤ 30 não vira pendência).
- [ ] 1 competência inteira conciliada com o Pontotel, com diferença 0 ou explicada.

---

## FASE 3 — Camada gerencial ("uau")

Toda tela lê de RPC que devolve jsonb agregado (nunca mais de 1.000 linhas cruas). **Valores escritos em tudo.**

1. **Mês / heatmap** (`/ponto/mes`; RPC `ponto.rpc_heatmap(p_empresa, p_de, p_ate, p_setor)`):
   - matriz funcionário × dia;
   - cor divergente pelo saldo e **número na célula**;
   - ícone nas críticas e "?" nos incompletos;
   - totais por linha e por coluna;
   - clicar abre a gaveta do Dia.
2. **Setores** (`/ponto/setores`; RPC `ponto.rpc_chegadas(p_setor, p_de, p_ate)`):
   - **dot plot de chegada**: um ponto por entrada no período, empilhado por minuto, eixo de 07:00 a 08:00, linha em 07:30, faixa de tolerância sombreada, **mediana anotada** e "% dentro da tolerância" escrito. Uma faixa por setor, para comparar a "cultura de chegada";
   - **ranking de pontualidade** em barras horizontais com o valor.
3. **Diretoria / Risco CLT** (`/ponto/diretoria`; diretoria e RH):
   - **contadores grandes** por flag crítica na competência, com comparação à competência anterior (▲▼ e o número);
   - **"Horas acima do contrato"** acumuladas por empresa e por pessoa, com a nota *"potencial hora extra — validar com o contador"*;
   - **dias com extra por pessoa** (habitualidade, Súmula 85 IV);
   - reincidência de `intervalo_reduzido_tolerado`;
   - trocas aprovadas × não autorizadas no mês;
   - CSS de impressão para levar à reunião.
4. **Funcionário** (`/ponto/funcionario/[id]`):
   - **anel duplo grande**: externo = trabalhado/escala (43h20), interno = trabalhado/contrato (42h), **números no centro**;
   - texto da projeção;
   - régua da semana (5 faixas);
   - linha do saldo acumulado da competência;
   - trocas, ocorrências e exceções.
5. **Modo TV** (`/ponto/tv`):
   - usuário comum do portal com papel `diretoria`, logado no navegador da TV;
   - rotação a cada 20 s entre KPIs, régua por setor e cards de setor;
   - fonte enorme, **sem saldo individual**, refetch a cada 60 s;
   - sem token especial.

🛑 **GATE 3, aceite da Fase 3:**
- [ ] Todos os valores visíveis sem hover.
- [ ] Heatmap de 3 meses carrega em menos de 1,5 s sem truncar em 1.000 linhas.
- [ ] TV roda um dia inteiro sem recarregar à mão.
- [ ] Nenhuma tela expõe CPF.
- [ ] O chefe responde sozinho, em menos de 10 s cada:
  - "quem mais atrasou no mês?";
  - "quanto passamos do contrato?";
  - "quantas trocas não autorizadas?".

---

## FASE 4 — Opcionais

Só depois de 1 competência fechada com conciliação zero:
- **Replay do dia:** slider de 06:00 a 19:00 com play em 1×, 60× e 600×, desenhado a partir de `dia.pares`. A curva de presença e os blocos crescem conforme o tempo avança.
- **Resumo diário às 17:45 por WhatsApp**, usando a integração que a central de atendimento já tem. O link é comum e exige login; **nunca** um link que aprova sozinho.
- **Visão do próprio funcionário**, se um dia tiverem login.
- **Importação automática dos totais apurados do Pontotel**, se a API expuser, para conciliação automática.
- **Valoração em R$ das horas acima do contrato**, só se o RH tiver salário/hora com acesso restrito.
- Exportação em PDF.

---

## Anexo A — Lista de RPCs

| RPC | chamador | papel exigido |
|---|---|---|
| `sync_upsert_marcacoes(empresa, itens jsonb)` | rota de sync | service_role |
| `calcular_dia(func, data)` / `recalcular(func, de, ate)` / `materializar(de, ate)` | sync, RPCs internas | service_role |
| `recalcular_periodo_ui(func, de, ate)` | tela Saúde | rh (lotes de ≤ 7 dias) |
| `vinculo_salvar`, `regra_salvar`, `jornada_salvar`, `atribuicao_salvar`, `feriado_salvar`, `ocorrencia_salvar`, `termo_registrar` | Config | rh |
| `troca_conceder`, `troca_revogar`, `troca_cancelar` | Trocas | líder do setor / rh (diretoria só p/ líder ou RH) |
| `excecao_decidir_troca`, `excecao_resolver(id, acao, resolucao)`, `excecao_ignorar(id, motivo)` | Pendências | dono (líder do setor / rh) |
| `competencia_fechar`, `competencia_reabrir` | Competência | rh |
| `rpc_hoje`, `rpc_heatmap`, `rpc_chegadas`, `rpc_diretoria` | telas | leitura conforme RLS (`security invoker`) |

## Anexo B — Riscos e mitigação

| risco | mitigação |
|---|---|
| Duas verdades sobre a folha | Rótulo "análise gerencial; a folha é a do Pontotel" · `regra` espelha o Pontotel com data de conferência · conciliação mensal obrigatória · "registre também no Pontotel" em ocorrência e abono |
| 43h20 × 42h sem decisão | Banner permanente + card "horas acima do contrato" + item da Fase 0 |
| 8h40/dia acima de 8h sem acordo de compensação | Fora do escopo do código, mas o painel de habitualidade de extras e as horas acima do contrato dão o número para o contador decidir |
| Falso positivo na detecção reversa | Faixas conservadoras, o líder decide, revisão dos limiares após 4 semanas pela taxa de "não autorizar" |
| Actions atrasa ou descarta runs | Releitura de janela, idade do dado visível, "Atualizar agora", alerta de mais de 45 min |
| Timeout de 8 s e limite de 1.000 linhas | Recálculo em lotes, RPCs agregadas |
| Mantenedor sem tempo | Função pura com testes literais, zero libs novas, zero Realtime, 2 workflows |

## Anexo C — Checklist final de entrega

- [ ] `docs/ponto/RECON.md`, `DECISOES.md` e `OPERACAO.md`. O `OPERACAO.md` explica:
  - como reprocessar;
  - como subir `motor_versao`;
  - como importar AFD;
  - como fechar a competência;
  - o que fazer se o sync falhar.
- [ ] Todas as migrations versionadas e aplicadas.
- [ ] `ponto_calc.sql` e `ponto_rls.sql` no CI ou num script `npm run test:sql`.
- [ ] Workflows `ponto-sync-dia` e `ponto-sync-noite` ativos, com secrets configurados.
- [ ] Telas registradas no sistema de permissões.
- [ ] Banner 43h20 × 42h ativo.
- [ ] Uma competência conciliada.
