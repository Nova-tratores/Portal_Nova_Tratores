# RECON — Módulo de Ponto (Etapa 0)

Data: 08/12/2026. Só leitura: nenhum código de produção foi escrito.
Base: `docs/ponto/PROMPT.md` (prompt de construção) e `docs/ponto/VEREDITO.md` (veredito técnico).

> **Resumo em 5 linhas**
> 1. Os funcionários **não estão no banco do portal**: estão no **outro projeto Supabase (RH)**, tabela `rh_funcionarios`. Não dá para ter chave estrangeira entre os dois bancos.
> 2. **Não existe tabela de setor** nem relação setor → líder. Setor é **texto**; o líder é **calculado em TypeScript** pelo organograma.
> 3. O portal tem um **agendador interno** (`agendamentos`, tela `/agendamentos`) que já roda 40 rotas de cron sem GitHub Actions.
> 4. O padrão do portal é **rota `/api` + service role + guarda no servidor** (243 rotas), não leitura direta com RLS no navegador.
> 5. O RH já tem tabelas `rh_ponto_*`, mas estão **vazias**. Há uma **terceira empresa, LEONARDO**.
>
> Os itens 1, 2 e 4 mudam partes do PROMPT. As adaptações propostas estão na seção 11.

---

## 1. Funcionários e setores

**Onde estão:** projeto Supabase **"RH"** (`yvwwqxunabvmmqzznrxl`), tabela `public.rh_funcionarios`. O portal (`citrhumdkfivdzbmayde`) lê esse banco **só pelo servidor**, em `src/lib/frota/rh.ts` (`listarFuncionariosRH()`, cache de 5 min), com as variáveis `RH_SUPABASE_URL` e `RH_SUPABASE_SERVICE_KEY`. O arquivo diz que é o **único ponto** do portal que toca `rh_funcionarios` e que **salário nunca trafega** (select explícito).

| coluna | uso no ponto |
|---|---|
| `id uuid` | PK, vira `funcionario_id` (sem FK: outro banco) |
| `nome`, `cpf`, `email` | vínculo com o Pontotel (CPF) e com o usuário do portal |
| `empresa text` | `NOVA`, `CASTRO` **e `LEONARDO`** |
| `departamento text` | setor, **texto livre e inconsistente** ("Pós Vendas", "Pós-Vendas", "PÓS-VENDAS", "Comercial Peças", nulo) |
| `cargo text`, `cargo_id` | usado para saber quem é líder |
| `data_admissao`, `data_demissao`, `status` | ativo / inativo / ferias / afastado / demitido |
| `portal_user_id uuid` | **liga ao usuário do portal** (preenchido em 11 de 25 não demitidos) |
| `gestor_id uuid` | existe, mas **0 preenchidos** |

Contagem hoje (sem data de demissão): 25 linhas, das quais 16 `ativo`. Por empresa: NOVA 11 ativos, CASTRO 3, LEONARDO 2.

**Setor de um funcionário:** não há tabela de lotação nem vigência. Na prática:
- no portal, o setor é `portal_permissoes.categoria` (texto: `Peças`, `Pós Vendas`, `Comercial`, `Financeiro`, `T.I.`; 13 usuários sem categoria);
- no RH, é `rh_funcionarios.departamento` (texto livre);
- `src/lib/organograma/papeis.ts` decide: **a Administração (categoria do portal) vale mais que o RH**.

## 2. Líder

- **Não existe tabela setor → líder.**
- Existem duas regras em TypeScript:
  - `src/lib/organograma/papeis.ts`: líder **pelo cargo** (regex: gerente, líder, supervisor, coordenador, diretor, encarregado, chefe, gestor);
  - `src/lib/avisos/destino.ts` → `gestoresDoSetor(setor, perms, org)`: quem é do setor e **é chefe de alguém** no organograma (`org_pessoas.gestor_chave`); senão, o chefe das pessoas do setor. **É esta que o Opa usa** para achar o líder do departamento (`sql/opa-lider-tarefa.sql`, `src/lib/opa/lider-server.ts`).
- `org_pessoas` (portal): `pessoa_chave` (`u:<user_id>` ou `rh:<id>`), `gestor_chave`, `topo`, `fora`, `cargo`, `ordem`.
- Um líder pode gerir mais de um setor (`setoresQueGere`). Não há vigência.

**Usuário do portal ↔ funcionário do RH:**
- `rh_funcionarios.portal_user_id` quando preenchido;
- senão, `juntarPessoas()` em `src/lib/organograma/arvore.ts` casa por **e-mail** e depois por **nome sem acento**.
- Usuários do portal: `financeiro_usu` (`id` = `auth.users.id`, `nome`, `email`, `cpf`, `funcao`, `ativo`).

## 3. Permissões

- **Telas (v2):** catálogo em `src/lib/permissoes/telas.ts` (`MODULOS_TELAS`, `tela('/rota', 'id')`), gravado em `perm_telas`/`perm_tela_rotas` pelo script `scripts/permissoes-v2-sync.ts`. Níveis `ver` / `editar` / `gerir`. Exceções por pessoa em `perm_usuario_overrides`; conjuntos em `perm_usuario_conjuntos`; resultado em `permissoes_efetivas`.
- **Papéis globais:** `portal_permissoes.is_admin` (5), `is_diretor` (1), `is_dev`, `categoria`.
- **Guardas de rota:** `src/lib/auth/server.ts` e cia. (`exigirPermissao`, `protegerRota`, `ehChamadaInterna`…). Há um teste (`src/lib/auth/rotas-gate.ts`) que falha se uma rota `/api` não tem guarda.
- **Não há helper SQL de papel** reaproveitável para o ponto.
- URLs por setor: a reorganização de 01/12 criou `/administrativo/...`, `/comercial/...`, `/pos-vendas/...` (rewrites em `next.config.ts`). O ponto caberia em **`/administrativo/ponto`**.

## 4. Crons

- `comCronRun(job, fn, { lockMinutos, disparadoPor, quem, fechamento })` em `src/lib/cron/observar.ts`. Grava em `cron_runs` e tem trava por `lockMinutos`. Marca como "interrompida" quando o servidor reinicia (deploy).
- `cron_runs`: `id, job, iniciado_em, finalizado_em, duracao_ms, status, requisicoes, erros, bloqueio, detalhe, disparado_por, quem, progresso`.
- **Agendador interno** (`src/lib/agendador/*`, tabela `agendamentos`, tela `/agendamentos`):
  - tipos `intervalo` (com `intervalo_min`, `janela_inicio`/`janela_fim`, `dias_semana`), `diario`, `semanal`, `mensal`, `uma_vez`;
  - handler `rota-interna` chama uma rota do próprio portal com `Authorization: Bearer CRON_SECRET` e **espera a resposta** (síncrono, com timeout);
  - roda no serviço **worker** do Railway (`PAPEL=worker`), separado do web;
  - 119 agendamentos, 40 do tipo `rota-interna`;
  - tem "rodar agora", pausa e histórico na tela.
  - Modelo de cadastro: `sql/syncs-agendador-5.sql`.
- GitHub Actions: **54 workflows** (não 38). O repositório é **público** → minutos do Actions são **grátis e ilimitados**. A preocupação de cota do veredito não se aplica.
- `CRON_SECRET` já existe; as rotas aceitam `Authorization: Bearer` e `x-cron-secret`.
- Bloco pesado da Omie: 02:00–05:00 BRT; incrementais em :05/:35; recebimentos a cada 15 min.

## 5. Migrations

- Pasta **`sql/`**, um arquivo por mudança, nome em kebab-case **sem data nem prefixo** (ex.: `opa-lider-tarefa.sql`), cabeçalho comentado com data e motivo, **idempotente** (`if not exists`, `on conflict do nothing`).
- Não há Supabase CLI nem pasta `supabase/`. Aplicação **manual** (SQL Editor) ou pelo MCP do Supabase.
- **Sem CI que rode SQL.** O CI de testes não roda `vitest` (só `estilo.yml` e os crons).
- `btree_gist` **já instalada**.
- Já existe schema próprio fora do `public`: **`cronograma`**, lido com `.schema('cronograma')` (ex.: `src/app/api/trabalho/cronograma/route.ts`). Então um schema `ponto` é viável.

## 6. Front-end

- Next.js 16 App Router, TypeScript. Layout `src/components/PortalLayout.tsx`.
- Estilo: **obrigatório** seguir `docs/DESIGN.md` e `docs/padrao-telas.md`, tokens de `src/app/tokens.css` (`--fs-*`, `--c-*`, `--sp-*`), sem px em fonte e sem cor solta. `npm run lint:estilo` antes de entregar.
- **Celular é parte da entrega** (390 px e 768 px; regra do CLAUDE.md).
- Gráficos: **`recharts` 2.15** já instalado; há componentes próprios (`components/comum/PainelBarras.tsx`).
- Sem SWR nem react-query. Padrão: componente cliente chama `fetchAuth('/api/...')` (`src/lib/auth/client.ts`); a rota usa `supabaseAdmin` com guarda. `supabase.rpc()` aparece em poucas rotas (15).
- Atualização periódica: existe `components/AutoAtualiza.tsx`.
- Modo TV já existe em `src/app/tv-painel` (referência para `/ponto/tv`).

## 7. Férias e ausências

- No RH existem `rh_ferias_agendamentos`, `rh_ferias_pedidos`, `rh_ferias_periodos_aquisitivos`, `rh_ocorrencias` e `rh_ponto_eventos` (falta, atraso, hora extra, atestado com CID).
- **Todas vazias**, exceto `rh_ponto_eventos` (6 linhas, jul–ago/2026).
- `rh_ponto_marcacoes`, `rh_ponto_banco_horas` e `rh_jornada_contratual`: **vazias**. Ninguém usa ponto no RH hoje.
- Conclusão: `ponto.ocorrencia` fica no portal (digitação no módulo). Quando o RH passar a usar férias, vira leitura de lá.

## 8. Storage

35 buckets; o padrão para documento sensível é bucket **privado** (`comissoes-termos`, `notas-fiscais`…). Criar `ponto-termos` (privado), com URL assinada curta.

## 9. Cota do GitHub Actions

Repositório **público** → sem limite de minutos. Mesmo assim, recomendo o agendador interno (seção 11, D5).

## 10. Tabela de placeholders

| placeholder do PROMPT | nome real |
|---|---|
| `<<TABELA_FUNCIONARIO>>` / `<<PK_FUNCIONARIO>>` | `rh_funcionarios.id` **no projeto RH** (sem FK possível) |
| `<<TABELA_LIDER_SETOR>>` | não existe; regra `gestoresDoSetor()` em `src/lib/avisos/destino.ts` |
| tabela de setores | não existe; texto `portal_permissoes.categoria` |
| usuários do portal | `financeiro_usu` (`id` = `auth.users.id`) |
| mapa usuário ↔ funcionário | `rh_funcionarios.portal_user_id`, senão e-mail/nome (`juntarPessoas`) |
| `comCronRun` | `src/lib/cron/observar.ts` |
| `cron_runs` | `public.cron_runs` |
| agendamento | `public.agendamentos` (handler `rota-interna`) |
| `<<prefixo>>` das migrations | nenhum: `sql/ponto-01-schema.sql`, `sql/ponto-02-seed.sql`… |
| lib de gráficos | `recharts` |
| client de chamada | `fetchAuth` (`src/lib/auth/client.ts`) |
| admin server | `supabaseAdmin` (`src/lib/server/supabase-admin.ts`) |
| `<<EP_MARCACOES>>` / `<<EP_EMPREGADOS>>` | **a descobrir com a credencial do Pontotel** |

Nada sobre Pontotel existe no código nem no `.env.local`.

---

## 11. Onde o PROMPT não encaixa no portal (adaptações propostas)

**D1. Funcionário em outro banco.** Proposta: tabela-espelho `ponto.pessoa` no portal (`rh_id`, nome, empresa, setor normalizado, `portal_user_id`, ativo, admissão, demissão), **atualizada pelo sync noturno** a partir do RH. Só cadastro, sem salário. O veredito critica duplicar cadastro, mas aqui é inevitável para ter RLS e joins; o RH continua sendo a fonte, e o espelho é só leitura.

**D2. Setor como texto, não `uuid`.** `setor_id uuid` vira `setor text` com a chave da categoria do portal (`Peças`, `Pós Vendas`, `Comercial`, `Financeiro`, `T.I.`). Um mapa `departamento do RH → categoria` resolve as grafias diferentes; quem não casar aparece na tela de Vínculos para o RH escolher.

**D3. Líder.** Duas opções:
- **(a) Padrão do portal (recomendada):** telas leem por rotas `/api/ponto/*` com `supabaseAdmin` e guarda; o escopo do líder é calculado em TS com `gestoresDoSetor()` (a mesma regra do Opa). RLS ligada em todas as tabelas **sem policy para `authenticated`** (banco fechado). O teste de RLS vira teste de guarda (vitest).
- **(b) PROMPT ao pé da letra:** espelho `ponto.lider_setor(user_id, setor)` atualizado pelo sync e helpers SQL `setores_liderados()`. Duas lógicas de líder para manter.

**D4. Empresa LEONARDO** (2 pessoas, Pós-Vendas). Entra no ponto? O `check (empresa in ('NOVA','CASTRO'))` precisaria incluir.

**D5. Sync pelo agendador interno** em vez de GitHub Actions: tipo `intervalo` de 15 min, janela 07:00–19:00, seg–sex (+ sábado), e um `diario` às 05:50. Sem atraso do Actions, visível em `/agendamentos`, com "rodar agora" pronto. A rota continua com `CRON_SECRET` e síncrona.

**D6. Testes do motor.** Sem Postgres no CI. Proposta: `sql/tests/ponto_calc.sql` roda **dentro de `begin … rollback`** no banco (a função é pura, não grava nada) e um script `npm run test:sql` que aplica isso pelo `SUPABASE_DB_URL`. Ou eu rodo pelo MCP em cada gate.

**D7. Aplicação do SQL.** Como no resto do portal, os arquivos ficam em `sql/` e são aplicados um a um, com aviso antes.
