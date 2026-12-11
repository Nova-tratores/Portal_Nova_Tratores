# Desconto com motivo, distribuído entre as peças (PPV e POS)

> Plano de 11/12/2026, revisado com as decisões do usuário no mesmo dia. Nada implementado ainda.

## Por que

Caso real: PPV-0555 / pedido Omie 7952 (OS-0873, revisão de 900 h, MARCIO LUIZ BERGAMO FAVARO).
Em 27/11/2026 três filtros (tabela R$ 120, R$ 60 e R$ 270) foram mudados para **R$ 1,00** e faturados
na NF-e 8615. O histórico só diz "Preço do item … alterado para R$ 1.00 — Larissa Garcia".

Hoje:
- trocar o preço de uma peça (PPV, e pelo POS, que usa a mesma rota) não pede motivo, não tem limite
  e não tem permissão própria (`PATCH /api/ppv/movimentacoes`);
- o desconto só existe no pedido inteiro (`pedidos.desconto_percentual`), sem motivo. Ele chega à NF
  em DOIS passos: o envio (`enviarPPVOmie`, `src/lib/ppv/omie.ts` ~848/957) cria o pedido com preço
  cheio, e a conferência antes de faturar (`src/lib/ppv/conferencia-omie.ts` ~141) faz o
  AlterarPedidoVenda com o mesmo % em cada item. Conferido no PPV-0493 (5 %, OS-0797): log "Pedido do
  Omie atualizado igual ao portal", itens com 5 % de desconto e NF 8565 de R$ 4.933,35 = 5.193 × 0,95.
  Entre o envio e a conferência, o pedido fica com valor e parcelas cheios na Omie;
- "Conferi os preços" no faturamento não é gravado;
- "Não gerar cobrança" pede motivo, mas obriga remessa (outra NF);
- **a Omie / SEFAZ não aceitam item com valor zero** (decisão 11/12): cortesia não pode ser peça a R$ 0
  nem desconto de 100 % numa peça. Por isso apareceu o R$ 1,00.

## Decisões (11/12/2026)
1. Cortesia na mesma nota = **o valor da peça dada vira desconto distribuído entre as peças do pedido**;
   nenhuma peça chega a zero.
2. Vender **abaixo do custo** só com a permissão nova, para: **chefes de departamento, Larissa Garcia,
   Zezo (José Camargo) e Dougras**.
3. O desconto do pedido inteiro também passa a exigir motivo.

## Como fica

### 1. Um "Desconto" só, com motivo
No PPV e na OS (bloco de peças), botão **Desconto** abre uma janela com:
- **o que dar**:
  - **Peças de cortesia**: marca uma ou mais peças (com quantidade) → o valor delas vira desconto;
  - **Valor ou %** sobre o pedido;
  - (os dois juntos somam);
- **motivo** (obrigatório): Cortesia para o cliente · Garantia · Erro nosso (retrabalho) ·
  Combinado na venda da máquina · Negociado com o cliente · Outro (explicar);
- **prévia da distribuição**: cada peça com preço de tabela, desconto e líquido; total antes/depois;
  margem sobre o CMC de cada peça e do pedido.

Distribuição (regra pura, testada):
- **proporcional ao valor de tabela de cada peça** (qtd × preço) entre **todas** as peças do pedido
  — inclusive as de cortesia, que continuam valendo algo;
- arredonda por centavo e o resto vai para a peça de maior valor (soma bate exata);
- recusa se o desconto ≥ total do pedido ("peça a zero a Omie recusa — use Não gerar cobrança/remessa");
- toda peça fica com líquido ≥ R$ 0,01 por unidade (com a proporção isso só falha em desconto de quase
  100 %; nesse caso, recusa com a mesma mensagem).

Exemplo PPV-0555: peças R$ 990 de tabela (120 + 280 + 260 + 60 + 270); cortesia dos 3 filtros
(120 + 60 + 270) = R$ 450 → 45,45 % em cada peça → filtro de combustível R$ 120 → R$ 65,45, filtro de ar
primário R$ 280 → R$ 152,73 etc.; total R$ 540 (com os R$ 1,00 foram R$ 543; aqui a nota
mostra o preço real de cada peça e o desconto).

### 2. Trocar o preço de uma peça direto
Continua possível (preço negociado), mas **abaixo da tabela** (fora da tolerância de `precoDifere`,
1 % / R$ 0,05) pede motivo, e a janela sugere "fazer como desconto" (vai para o item 1).
Trava no servidor (400 sem motivo). Acima da tabela, sem motivo.

### 3. Abaixo do custo
Depois da distribuição (ou do preço direto), se alguma peça ficar com líquido < CMC: só passa com a
permissão explícita **`ppv:preco_abaixo_custo`** (Admin marca à parte, como `pos:faturar`; vale no POS).
Sem ela, a janela mostra quais peças e não deixa salvar. A SQL da entrega dá a permissão a Larissa,
Zezo, Dougras e aos chefes de departamento (gestores no organograma `org_pessoas`; a lista sai na
hora de aplicar, para o usuário conferir antes).

### 4. Onde guarda (sem mexer na tabela antiga de movimentações)
- `movimentacoes.Preco` fica com o **preço de tabela** (ou o negociado, no item 2);
- tabela nova **`ppv_descontos`** (id_ppv, tipo `cortesia|pedido`, cod_produto + qtd quando cortesia,
  valor em R$, percentual quando foi em %, motivo, por, em) — fonte da verdade do desconto, com
  histórico (apagar = linha marcada como removida, não some);
- `pedidos.desconto_percentual` passa a ser **calculado** a partir dela (total ÷ soma), para o que já
  lê essa coluna continuar certo (valor do PPV, valor da OS em `src/lib/pos/pecas-ppv.ts`,
  conferência portal × Omie, relatórios);
- preço negociado abaixo da tabela (item 2): tabela `ppv_itens_preco_ajuste` (tabela/cobrado/custo/motivo);
- log no PPV ("Desconto R$ 450,00 (cortesia: 3 filtros) distribuído em 5 peças — motivo: Cortesia —
  Fulano") + `audit_log` (sistema `ppv`, ações `desconto`, `preco_abaixo_tabela`);
- migration `sql/ppv-descontos.sql` (as duas tabelas, RLS sem policy, escrita só pela rota) + SQL
  das permissões.
- Regras puras em `src/lib/ppv/desconto-regras.ts` (distribuição, centavos, recusa a zero, abaixo do
  custo, precisa de motivo), reaproveitando `precoDifere`/`conferirPrecos` de
  `src/lib/ppv/conferencia-precos.ts`. Testes com o caso PPV-0555.

### 5. Omie
- No envio (`src/lib/ppv/omie.ts`, montagem do item ~957) e no AlterarPedidoVenda (`garantirCst60`
  ~1854): cada item vai com `valor_unitario` = tabela + `tipo_desconto: 'V'` + `valor_desconto` da
  distribuição; `totalPedido`, parcelas e rateio de departamentos (~848/961/993) passam a usar o
  **líquido**. Assim o pedido já nasce certo na Omie, sem depender da conferência antes de faturar.
- `conferencia-omie.ts` compara e corrige item a item pelo desconto distribuído em R$ (hoje manda o
  mesmo % do pedido em cada item).
- PPV já enviado (não faturado) com desconto mudado: botão "Atualizar na Omie" usa o mesmo
  AlterarPedidoVenda.
- 1º pedido real de valor baixo acompanhado na Omie.

### 6. "Conferi os preços" registrado
- `FaturarModal` manda `conferenciaPrecos` (itens com alerta: código, preço, tabela, custo, motivo)
  no POST de `src/app/api/ppv/pedidos/faturar/route.ts` → `logs_ppv` + `audit_log`.
- Peça abaixo da tabela **sem motivo** (PPV antigo ou preço que entrou por fora) não fatura até alguém
  dar o motivo ali mesmo.
- A janela de faturar da OS (`FaturarOSModal`, quando fatura o PPV junto) ganha a mesma conferência.

### 7. Telas
- PPV (`PPVDrawer`) e OS (`OSDrawer` / `ModalEditarItemOS`): botão Desconto + janela; lista de peças
  com coluna desconto e líquido; selo "cortesia" nas peças dadas.
- PDF do PPV/OS: tabela, desconto e líquido por peça; linha "Desconto: R$ X — motivo".
- Relação do PPV: coluna "Desconto" e filtro "Com desconto".
- Celular (390/768): janela em tela cheia, alvos ≥ 40 px.

## Fora deste plano
- Orçamentos (preço próprio) — depois, no mesmo molde.
- Relatório de descontos/cortesias por mês, motivo e quem deu.

## Verificação
- `npx vitest run src/lib/ppv` (distribuição: soma exata, nenhum zero, recusa ≥ total, caso PPV-0555;
  abaixo do custo; motivo).
- Rotas: sem motivo → 400; abaixo do custo sem a permissão → 403; com → grava e loga.
- Prévia do envio à Omie mostra `valor_unitario` = tabela, `valor_desconto` por item e total = portal.
- Conferência portal × Omie sem divergência num PPV com desconto.
- 1º pedido real de valor baixo com cortesia distribuída, conferindo a NF na Omie.
- `npm run lint:estilo`, `npm run build`; telas em 390 e 768 px.
