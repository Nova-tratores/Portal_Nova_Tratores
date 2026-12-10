# Conta corrente "Compensação": por que usamos e como funciona

## O problema
Quando uma máquina ou peça é devolvida, a nota de devolução gera um título na Omie:

- **DEVP**: valor a pagar ao cliente (devolução de venda);
- **DEVR**: valor a receber do fornecedor (devolução de compra).

Esse título deveria ser abatido do título da venda ou compra original. Como a Omie não tem uma função de
"compensar títulos" (nem na tela, nem na API), o financeiro vinha quitando os dois títulos com **100% de desconto**.

Levantamento de 01/2025 a 12/2026:
- 64 títulos de devolução, somando R$ 4,25 mi, foram zerados assim;
- 66 títulos de venda ou compra original, somando R$ 2,64 mi, também foram zerados assim.

Isso traz três problemas:

1. **Desconto falso no DRE.** Aparece desconto concedido ou obtido que nunca existiu.
2. **Perde-se a ligação** entre a devolução e a venda ou compra original.
3. **Nada controla o que sobra** a favor do cliente ou do fornecedor quando os valores não batem.

## Por que uma conta corrente
Na Omie, todo título é quitado por uma **baixa**, e toda baixa precisa de uma conta corrente. Havia três caminhos:

| Caminho | Problema |
|---|---|
| Baixar com 100% de desconto | Desconto falso no DRE e perda da ligação devolução ↔ original |
| Baixar numa conta de banco real | Entrada e saída que não passaram pelo banco atrapalham a conciliação do extrato |
| **Baixar numa conta própria "Compensação"** | Nenhum dos dois problemas: a conta só serve de ponte e fica sempre com saldo zero |

Na compensação, os dois títulos são baixados **pelo valor cheio, no mesmo dia, sem desconto**, na conta
"Compensação". Um título entra e o outro sai pelo mesmo valor, e o saldo da conta volta a zero. A observação
de cada baixa liga um título ao outro e diz o número do caso no portal:
`Compensação devolução NF X x NF Y (portal, caso #12)`. Na tela, buscar `caso #12` abre o caso.

## As empresas fazem isso?
Sim. Na contabilidade isso se chama **conta transitória** (ou de compensação, ou de encontro de contas): uma conta
que só serve de passagem e precisa terminar zerada.

- Em ERPs que não têm compensação própria, como a Omie, criar um "caixa" fictício com esse fim é a forma usual
  de fazer o encontro de contas.
- ERPs como o Protheus (compensação de contas a receber e a pagar) e o SAP (*clearing*) fazem isso
  sem mostrar conta nenhuma ao usuário. Por dentro, usam o mesmo princípio de uma conta de compensação.
- A contabilidade costuma aceitar bem: o saldo fica zero e cada lançamento tem o seu par documentado.

## Como o portal faz
Tela **Financeiro › Caixa › Compensar devoluções**:

1. Lista os títulos de devolução (DEVP/DEVR) em aberto.
2. Sugere os títulos do mesmo cliente ou fornecedor, do lado oposto. Os de valor igual aparecem primeiro.
   A pessoa confirma; nada é compensado automaticamente.
3. Mostra uma prévia e compensa em **tudo ou nada**: se uma das baixas falhar, o portal desfaz as anteriores.
4. **Sobra** (a devolução vale mais que o original) é decidida caso a caso:
   - *crédito para a próxima compra*: o saldo fica em aberto e vai para "Créditos em aberto";
   - *devolver em dinheiro*: o saldo segue como título normal para Baixar contas.
5. Um robô avisa no sino quando alguém volta a zerar um título de devolução com desconto na Omie.

## Cuidados
1. **Combinar com o contador** antes da primeira compensação, para ele saber como essa conta aparece nos
   lançamentos.
2. **Relatórios de caixa:** os movimentos dessa conta não são dinheiro entrando ou saindo. O fluxo de caixa,
   tanto da Omie quanto do portal, deve ignorar essa conta. Se ela contar como uma conta normal, infla "recebido"
   e "pago" no período, mesmo que o líquido seja zero.
3. **Conferir que o saldo está zero.** Saldo diferente de zero indica uma compensação que ficou pela metade.
4. **O passado não muda sozinho.** Os títulos antigos zerados com desconto ficam como estão. A aba "Zeradas
   com desconto" só os mostra. Refazer o histórico é outra decisão.

## Antes de usar
1. Criar na Omie, na **NOVA** e na **CASTRO**, a conta corrente **"Compensação"**, com saldo inicial zero.
2. Na tela, escolher essa conta em **Configurar** (precisa ser admin).
3. Dar a permissão **Compensar devoluções** a quem cuida. Para compensar, a pessoa também precisa de
   **Baixar contas**.
4. Fazer a primeira compensação com um título de valor baixo, olhando a Omie ao mesmo tempo.
