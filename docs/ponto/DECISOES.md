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

## Pendentes

- **Setores e líderes:** o portal e o RH têm **duas listas fixas diferentes**:
  - Administração do portal (`src/app/(portal)/admin/page.tsx`): Pós Vendas, Peças, Comercial, Financeiro, Marketing, T.I.;
  - app do RH (`rh-nova-tratores/lib/constants.ts`, desde 16/11): Pós Vendas, Comercial, Comercial Peças, Marketing, Financeiro, Administrativo, T.I., Diretoria;
  - os cadastros antigos do RH ainda estão com a grafia velha (a lista só vale para o que é salvo de novo).
- **Apagar as tabelas `rh_ponto_*` do RH:** NÃO agora. O app do RH usa essas tabelas na tela `/ponto`, na folha (`lib/folha.ts`) e no acerto (`lib/acerto.ts`). Apagar quebraria a folha. Só depois que o ponto novo estiver rodando, trocando a tela do RH.
