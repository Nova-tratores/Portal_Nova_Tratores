# Ponto — como operar

Manual do dia a dia do módulo `/ponto` (Administrativo → Ponto). Decisões em `DECISOES.md`.

> O ponto do portal é **análise gerencial**. A folha oficial continua sendo a do Pontotel.

## Quem vê o quê

| Quem | Como ganha | Vê | Faz |
|---|---|---|---|
| RH | admin, ou módulo **Ponto RH** (`ponto-rh`) | tudo | importa o AFD, configura (jornada, regra, feriado, ocorrência, termo), fecha o mês, trata pendências do RH |
| Diretoria | nível "diretoria" na Administração | tudo | lê tudo, TV, e concede troca **só** a líder ou RH |
| Líder | ser o responsável do setor (Administração → setores) | só o próprio setor | aprova ou recusa troca, confere pendências, pede ajuste |

O atalho no menu aparece para quem tem o módulo **Ponto** (`ponto`). O servidor confere de novo o que cada um pode ver (`src/lib/ponto/acesso.ts`).

## Rotina

1. **Todo dia às 05:50**, o robô "Ponto: pessoas do RH e dias da semana" (`/agendamentos`) faz isto:
   - copia as pessoas do RH;
   - liga a jornada padrão em quem não tem;
   - liga as batidas sem dono cujo CPF foi corrigido;
   - abre a competência do mês;
   - calcula os últimos 7 dias. É isso que faz a **falta** aparecer.
2. **Importar as batidas** (RH): no Pontotel, abra E05, escolha o período e clique em **Extrair 671**. Envie o `.zip` como veio em **Ponto → Configuração → Saúde e importação**. Mandar o mesmo período de novo não duplica nada.
3. **Pendências**: o líder trata as dele (troca sem aprovação, atraso grande); o RH trata as dele (falta de batida, almoço curto, mais de 10h no dia, batida sem dono). Prazo: 2 dias úteis.

## Ajuste de batida

O portal **nunca** muda uma batida. O caminho é este:

1. O líder ou o RH abre o dia e usa **Pedir ajuste no Pontotel**.
2. O RH faz o ajuste no Pontotel e importa o arquivo de novo.
3. A importação acha a batida pedida (até 10 min de diferença) e marca o pedido como **feito**, sozinha.

## Troca de almoço

- Precisa de **termo assinado**. O RH anexa em Trocas → Termos (PDF ou foto). O arquivo fica no bucket privado `ponto-termos`.
- A troca vai de 1 a 20 min. O almoço que sobra não pode ficar abaixo de 1h.
- Ninguém concede troca a si mesmo. Troca de líder ou de RH só o RH ou a diretoria concede.
- **Revogar** vale de hoje em diante; o passado continua aprovado. **Cancelar** só funciona antes de a troca começar.

## Fechar o mês

1. **Ponto → Fechamento**: escolha a empresa e o mês, que já precisa ter terminado.
2. Antes de fechar, faça a **conciliação**. Digite o total do espelho do Pontotel de cada pessoa. A meta é diferença 0 ou explicada na observação.
3. **Fechar o mês** recalcula tudo e congela os dias. Depois disso, nenhuma ação altera o período.
4. **Reabrir** é só do RH, com motivo, e fica gravado na auditoria (`ponto_auditoria`).

## Reprocessar

- **Ponto → Configuração → Saúde → Recalcular período**: recalcula de 7 em 7 dias e mostra o progresso.
- Mudou uma regra, a jornada, um feriado ou uma ocorrência? As próprias ações já recalculam os dias afetados.

## Subir a versão do motor

O motor é `ponto_calc_dia` (`sql/ponto-03-motor.sql`).

1. Mude a regra no SQL e acrescente o caso em `sql/tests/ponto-02-calc.test.sql`.
2. Aumente o número em `ponto_motor_versao()`.
3. Aplique e depois recalcule o período. Dias com a versão antiga são recalculados mesmo sem mudança nas batidas. Os dias de meses fechados **não** mudam.

## Se algo falhar

| Sintoma | O que fazer |
|---|---|
| Robô das 05:50 com erro | `/agendamentos` → ver a mensagem; "rodar agora" depois de corrigir |
| "Batida sem dono" | CPF vazio ou errado no RH → corrigir no RH → robô liga sozinho (ou "Ligar batidas sem dono") |
| Pessoa sem jornada | Configuração → Pessoas → trocar jornada |
| Pessoa sem setor | Corrigir o setor no RH (lista fixa) → robô copia |
| "Falta rodar os SQL do ponto" | Aplicar `sql/ponto-06-telas.sql` e `sql/ponto-07-acoes.sql` no Supabase |
| Dados antigos no carimbo | Importar o AFD de novo (o portal só sabe das batidas pelo arquivo) |

## Arquivos

| Assunto | Arquivo |
|---|---|
| Banco | `sql/ponto-01-schema.sql` · `02-seed` · `03-motor` · `04-agendamento` · `05-importar-afd` · `06-telas` · `07-acoes` |
| Testes do banco (em `begin … rollback`) | `sql/tests/ponto-01..05` |
| Servidor | `src/lib/ponto/*` (acesso, telas-server, acoes-server, afd, afd-server, pessoas-server) |
| Rotas | `src/app/api/ponto/{dados,acao,importar,termo}` |
| Telas | `src/app/(portal)/ponto/**` |
| Componentes | `src/components/ponto/*` |
