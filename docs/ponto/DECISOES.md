# Decisões — Módulo de Ponto

Registro das respostas do José (08/12/2026) ao GATE 0. Ver `RECON.md`.

| # | Tema | Decisão |
|---|---|---|
| D1 | Funcionários | Cópia só de leitura `ponto.pessoa` no portal, atualizada a partir do RH (conexão `RH_SUPABASE_*` já existe no .env e no Railway). |
| D2 | Setor | Setor com **lista fixa única** (ver "Setores e líderes" abaixo), sem texto livre. |
| D3 | Líder | Regra única, conferida no servidor. Centralizar (ver abaixo). |
| D4 | LEONARDO | Entra. É só a empresa do **contrato**; todos batem o ponto na **CASTRO**. O ponto guarda duas coisas: `empresa_ponto` (NOVA/CASTRO, onde bate) e `empresa_contrato` (NOVA/CASTRO/LEONARDO, do RH). |
| D5 | Sync | **Por enquanto, só importação manual** (upload de arquivo). Sem robô do Pontotel. O robô noturno do agendador interno continua para: copiar pessoas do RH e criar o dia de quem não bateu ponto. |
| D6 | Testes do motor | Rodar no banco dentro de `begin … rollback` (recomendação aceita por omissão). |
| a | API Pontotel | Não agora. Importação manual. **Falta: um arquivo de exemplo exportado do Pontotel.** |
| b | 43h20 × 42h | Só mostrar o aviso. |
| c | Competência | Mês civil: dia 1 ao último dia do mês. |
| d | Tolerância | 5 min por batida, 10 min por dia (igual ao Pontotel). |
| e | Pontotel | Intervalo flexível e 4 batidas por dia: sim. |
| f | Início | 01/12/2026. |

## Decididas na 2ª rodada (08/12)

- **Ajuste de ponto = pedido de ajuste.** Líder/dev marca no portal a batida faltante ou errada, com motivo. O dia mostra o horário sugerido em amarelo ("aguardando ajuste no Pontotel"). O RH faz no Pontotel, e a próxima importação resolve sozinha. O portal nunca altera batida.
- **Setores: lista única = juntar as duas.** Pós Vendas, Peças, Comercial, Financeiro, Marketing, T.I., Administrativo, Diretoria. "Comercial Peças" (RH) vira "Peças". Tabela única no banco do portal; o RH lê dela.
- **Líder: um por setor, gravado no banco.** No RH e na Administração, cores por nível (Diretoria, Gerente, Líder), as mesmas nos dois. Falta definir Gerente × Líder (ver Etapa 0.5).

## Etapa 1.1 — adaptações do schema (08/12)

- **D8. Tabelas no `public` com prefixo `ponto_`**, não num schema `ponto`. Schema fora do `public` exige `pgrst.db_schemas` e já quebrou o Realtime neste projeto (ver `sql/agro-schema.sql`). Mesmo padrão de `agro_`, `mkt_`, `frota_`.
- **D9. Sem `papel_usuario` nem helpers de líder em SQL.** Quem vê o quê é decidido nas rotas `/api/ponto/*` (D3-a): RH e diretoria pelo sistema de permissões de telas; líder = `setores.responsavel_id` (mesma regra do Opa). Banco fechado: RLS ligada sem policy e sem grant para `anon`/`authenticated`.
- **D10. Teste de acesso** (`sql/tests/ponto-01-schema.test.sql`): no lugar do "líder A não vê setor B" em SQL, prova que o navegador não lê nenhuma tabela do ponto. O "líder A × setor B" vira teste das rotas (vitest), na etapa das telas.
- **D11. `ponto_pedido_ajuste`** (pedido de ajuste) e **`ponto_importacao`** (histórico dos AFD enviados) entram no schema.
- **D12. Batida órfã:** `ponto_marcacao` é append-only, com UMA exceção: ligar a batida sem dono à pessoa (`funcionario_id` de vazio para preenchido, sem mudar mais nada).
- **Feriados:** nacionais 2026–2027 + 9 de julho (SP). Carnaval e Corpus Christi ficam de fora (ponto facultativo). Falta o RH informar os municipais de Piraju.

## Etapa 1.2 — motor (08/12)

- **D13. Abono parcial cobre a saída antecipada e depois o atraso.** Quem saiu 2h antes com abono de 2h fica com saldo 0 e sem flag de saída antecipada. O caso 24 do PROMPT foi reescrito assim (07:30–11:30 / 12:50–15:30). O caso literal virou o 24b: almoço de 2h com abono de 2h dá saldo +80, porque a fórmula soma o abono ao trabalhado.
- **D14. Saída antecipada também conta com troca aprovada.** A saída esperada já é a da troca (17:10). Quem sai às 16:50 com troca recebe a flag.
- **D15. Flags de intervalo só valem para jornada acima de 6h** (bruto > 360), inclusive `intervalo_reduzido_tolerado`, e só em dia com batidas em par.
- **D16. Flag `ajuste_pendente`** (info): o dia mostra "Aguardando ajuste no Pontotel: incluir 12:50" enquanto houver pedido aguardando.
- **D17. Segundos são ignorados nos cálculos** (minuto cheio). O dedup usa os segundos (≤ 120 s).

## Achados do primeiro AFD (CASTRO, 08/12)

- Layout **Portaria 671 (REP-P)**, assinado (`.p7s`). Linhas: tipo 1 = cabeçalho (302), 5 = empregado no REP (118), 7 = batida (137), A = assinatura. Tipo 7: NSR 1–9, data/hora 11–34 (`-0300`), CPF 35–46 (12 dígitos), gravação 47–70, coletor 71–72, online 73 (0 = offline), hash 74–137.
- 135 batidas, 11 CPFs, **todos casaram com o RH**.
- **D18. A empresa da batida vem do arquivo (CNPJ do cabeçalho), não do cadastro.** 7 pessoas da NOVA bateram no REP da CASTRO de 01 a 03/12 e foram excluídas desse REP em 03/12. O importador casa a pessoa **só pelo CPF**. `ponto_pessoa.empresa_ponto` serve só para regra, feriado e jornada.
- O RH precisa conferir: o CPF do João Vitor de Oliveira está vazio no RH; uma das 2 pessoas da LEONARDO não bateu ponto.

## Etapa 1.3 — importação do AFD (08/12)

- **D19. Só AFD, sem API (D5).** Saem desta etapa o cliente Pontotel, o sync de 15 em 15 min, os workflows e o "Atualizar agora". Não há "substituída pela API": a duplicidade de batida fica com o dedup do motor (≤ 120 s).
- **D20. O RH envia o .zip do Pontotel do jeito que vem** (E05 → Extrair 671). Ele traz um AFD por empresa; cada um vira uma importação. O `.txt` solto também é aceito. A assinatura `.p7s` é ignorada por enquanto.
- **D21. A chave da batida é `AFD:<cnpj>:<nsr sem zeros>`.** Mandar o mesmo período de novo não duplica nada (0 novas). Linha diferente com o mesmo NSR vira versão 2.
- **D22. Batida sem dono** (CPF que não está no RH): entra com `funcionario_id` vazio e abre o aviso `orfa_sem_vinculo` para o RH. A tela mostra o **nome que está no relógio** (registro tipo 5) e o CPF mascarado. O robô das 05:50 liga a batida quando o RH cadastra o CPF e resolve o aviso sozinho.
- **D23. Recalcula só os dias com jornada ligada, até hoje**, mais o dia seguinte (por causa da interjornada). Batida antes de 01/12 fica guardada, mas não gera dia.
- **Atalho:** Administrativo → **Ponto** (`/ponto`, também `/administrativo/ponto`), módulo de permissão `ponto`. Admin já vê; o RH precisa receber o módulo na Administração.

## Etapas 1.4 a 3 — telas, trocas e fechamento (08/12, José: "finaliza todas as etapas")

- **D24. Dois módulos de permissão.** `ponto` mostra o atalho; `ponto-rh` dá a configuração, a importação e o fechamento. O que cada pessoa vê é o servidor que decide (`src/lib/ponto/acesso.ts`): RH e diretoria veem tudo; líder = responsável do setor (`setores.responsavel_id`), e vê só o setor dele.
- **D25. Uma leitura por tela.** Cada tela chama uma única função `ponto_rpc_*` (`sql/ponto-06-telas.sql`) que devolve tudo já somado. A rota passa o escopo (`p_todos` ou a lista de setores do líder). Não existe RLS por usuário, por causa da D9.
- **D26. "Idade do dado" = última importação do AFD.** Sem API, o carimbo mostra "batidas importadas em … (há X)" e fica âmbar depois de 26h. A faixa vermelha de "sync parado há 45 min" sai do plano. "Atualizar" só relê a tela.
- **D27. Vínculos viram "Pessoas".** A pessoa casa pelo CPF (D18), então não há vínculo para confirmar. A aba mostra quem está sem CPF, sem setor ou sem jornada, e permite trocar a jornada.
- **D28. Aprovar troca depois** cria uma troca pontual de 20 min, de origem "retroativa". **Não autorizar** mantém o saldo real e abre um aviso informativo para o RH (`troca_nao_autorizada`: tratar no Pontotel, com desconto ou advertência a critério).
- **D29. Conciliação digitada.** O RH digita o total do espelho do Pontotel por pessoa (`ponto_conciliacao`), e a tela mostra a diferença.
- **D30. Fechar só mês que já terminou.** Fechar recalcula e congela os dias. Reabrir exige motivo e grava uma linha `REABRIR` na auditoria.
- **D31. Fase 4 (opcionais) fica de fora:** replay, WhatsApp das 17:45, visão do funcionário, valor em R$ e PDF. O PROMPT manda esperar 1 mês fechado com conciliação zero.
- Manual do dia a dia: `docs/ponto/OPERACAO.md`.

## Pendentes

- **Setores e líderes:** o portal e o RH têm **duas listas fixas diferentes**:
  - Administração do portal (`src/app/(portal)/admin/page.tsx`): Pós Vendas, Peças, Comercial, Financeiro, Marketing, T.I.;
  - app do RH (`rh-nova-tratores/lib/constants.ts`, desde 16/11): Pós Vendas, Comercial, Comercial Peças, Marketing, Financeiro, Administrativo, T.I., Diretoria;
  - os cadastros antigos do RH ainda estão com a grafia velha (a lista só vale para o que é salvo de novo).
- **Apagar as tabelas `rh_ponto_*` do RH:** NÃO agora. O app do RH usa essas tabelas na tela `/ponto`, na folha (`lib/folha.ts`) e no acerto (`lib/acerto.ts`). Apagar quebraria a folha. Só depois que o ponto novo estiver rodando, trocando a tela do RH.

## Pessoas do RH × portal (08/12, depois da 1ª rodada)

- **D32. Quem saiu fica fora pelo status OU pela data.** No RH há demitidos e inativos sem data de saída. Sem data, a pessoa fica fora desde 01/12. Com data, fica fora a partir do dia seguinte à saída. O robô encerra a jornada e apaga os dias **sem batida** e as pendências abertas dali em diante. Dia com batida é registro real e fica.
- **D33. Login do portal pelo nome**, quando o RH não preencheu: todas as palavras do nome do portal aparecem no nome do RH, com pelo menos 2 palavras e um único candidato. Na dúvida, não liga. Só é usado no ponto (a regra "não a si mesmo"); o cadastro do RH não muda.
- Usuários do portal que **não existem no RH** (Amelia, Brina, Dougras, Elizabete, Henri, Lucas, Pollyane): só entram no ponto depois que o RH os cadastrar.
