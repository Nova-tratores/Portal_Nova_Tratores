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

## Pendentes

- **Setores e líderes:** o portal e o RH têm **duas listas fixas diferentes**:
  - Administração do portal (`src/app/(portal)/admin/page.tsx`): Pós Vendas, Peças, Comercial, Financeiro, Marketing, T.I.;
  - app do RH (`rh-nova-tratores/lib/constants.ts`, desde 16/11): Pós Vendas, Comercial, Comercial Peças, Marketing, Financeiro, Administrativo, T.I., Diretoria;
  - os cadastros antigos do RH ainda estão com a grafia velha (a lista só vale para o que é salvo de novo).
- **Apagar as tabelas `rh_ponto_*` do RH:** NÃO agora. O app do RH usa essas tabelas na tela `/ponto`, na folha (`lib/folha.ts`) e no acerto (`lib/acerto.ts`). Apagar quebraria a folha. Só depois que o ponto novo estiver rodando, trocando a tela do RH.
