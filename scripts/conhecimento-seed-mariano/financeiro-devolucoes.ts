// Artigo: Financeiro › Caixa › Compensar devoluções (08/12/2026). Trilhas do Mariano e do Financeiro (Amelia, Elizabete).
import type { ArtigoSeed } from "./tipos";

export const FINANCEIRO_DEVOLUCOES: ArtigoSeed[] = [
  {
    slug: "financeiro-compensar-devolucoes",
    titulo: "Compensar devoluções: acertar a nota de devolução com a venda ou compra, sem desconto de 100 %",
    tipo: "procedimento",
    modulo: "financeiro",
    telas: ["/financeiro/caixa/devolucoes"],
    fontes: [
      "src/components/financeiro/devolucoes/CompensarDevolucoes.tsx",
      "src/components/financeiro/devolucoes/JanelaCaso.tsx",
      "src/components/financeiro/devolucoes/ConfigCompensacao.tsx",
      "src/lib/financeiro/devolucoes.ts",
      "src/lib/financeiro/devolucoes-server.ts",
      "src/app/api/financeiro/devolucoes/route.ts",
    ],
    resumo: "Quando uma nota de devolução gera conta a pagar ao cliente (ou a receber do fornecedor), não se quita com desconto de 100 %: compensa-se com o título da venda/compra pela conta \"Compensação\", e o que sobrar vira crédito ou é devolvido em dinheiro.",
    tags: ["financeiro", "devolução", "compensação", "crédito", "desconto", "DEVP", "DEVR", "Omie"],
    ordem: 30,
    corpo: [
      { tipo: "p", texto: "Quando sai uma **nota de devolução**, a Omie cria sozinha um título: **a pagar ao cliente** (devolução de venda, origem DEVP) ou **a receber do fornecedor** (devolução de compra, origem DEVR). Ao mesmo tempo, o título da venda ou compra original costuma estar em aberto. Os dois se anulam: um paga o outro." },
      { tipo: "aviso", tom: "atencao", texto: "**Não quite esses títulos com desconto de 100 %.** Foi o que se fez até 12/2026 (264 títulos, R$ 6,9 mi): o desconto entra como \"desconto concedido/obtido\" no DRE, a ligação entre devolução e venda se perde e ninguém controla o que sobrou a favor do cliente. O certo é **compensar** pela tela Financeiro › Caixa › **Compensar devoluções**." },
      { tipo: "titulo", texto: "O que a compensação faz na Omie" },
      { tipo: "lista", itens: [
        { texto: "Baixa o título da devolução e os títulos originais escolhidos **pelo valor, sem desconto**, todos na conta corrente **\"Compensação\"** e na mesma data. Um baixa entra e o outro sai: a conta fica com saldo zero." },
        { texto: "Cada baixa leva a observação \"Compensação devolução NF X x NF Y (portal)\"." },
        { texto: "É **tudo ou nada**: se uma baixa falhar, o portal estorna as que já tinham entrado e avisa \"As baixas feitas antes foram estornadas; nada mudou na Omie\". Se a Omie não responder com certeza, o portal **não estorna** e pede para conferir na Omie." },
      ] },
      { tipo: "titulo", texto: "Passo a passo" },
      { tipo: "passos", itens: [
        { titulo: "Abra a tela e confira a empresa", texto: "Financeiro › Caixa › **Compensar devoluções**. Vale a empresa do topo (NOVA ou CASTRO). Se aparecer \"Falta configurar a conta 'Compensação'\", peça a um administrador o botão **Configurar**." },
        { titulo: "Aba \"Para compensar\"", texto: "Lista os títulos de devolução em aberto, com cliente/fornecedor, NF, valor e o que falta compensar. Use a busca (cliente, fornecedor, NF ou nº do título). Clique no caso." },
        { titulo: "Escolha o título original", texto: "A janela mostra primeiro os títulos do **lado oposto** do mesmo cliente/fornecedor em aberto, com o de **valor igual no topo**. Marque um ou mais, na ordem em que devem ser quitados. Não achou? Use \"Procurar outro título: nome, NF ou nº na Omie\"." },
        { titulo: "Clique em \"Ver como fica\"", texto: "A prévia mostra o **valor compensado** (o menor entre a devolução e a soma dos originais), quanto baixa em cada título e se **sobra** alguma coisa." },
        { titulo: "Se sobrar da devolução, escolha o destino", texto: "**Guardar como crédito para a próxima compra**: o saldo do título fica em aberto na Omie e o caso vai para \"Créditos em aberto\"; na próxima venda/compra, compense por esta mesma tela. **Devolver em dinheiro**: o saldo fica como conta normal, paga em Baixar contas." },
        { titulo: "Confirme", texto: "Botão **\"Compensar R$ X na Omie\"**. Espere o \"Compensando na Omie…\" terminar; o caso vai para \"Resolvidas\"." },
      ] },
      { tipo: "titulo", texto: "Sem compensar agora" },
      { tipo: "lista", itens: [
        { texto: "Em \"Ou decida sem compensar agora\" dá para marcar **crédito**, **devolver em dinheiro** ou **ignorar** (ignorar pede anotação: por quê e combinado com quem)." },
        { texto: "Decidiu errado? **Voltar para \"Para compensar\"** reabre o caso. Essas decisões não mexem na Omie." },
      ] },
      { tipo: "titulo", texto: "As abas" },
      { tipo: "tabela", colunas: ["Aba", "O que tem"], linhas: [
        ["Para compensar", "Devoluções em aberto, ainda sem decisão"],
        ["Créditos em aberto", "Saldo de devolução guardado para a próxima compra do cliente/fornecedor"],
        ["Resolvidas", "Compensadas, devolvidas em dinheiro, ignoradas ou quitadas fora do portal"],
        ["Zeradas com desconto", "Títulos quitados com desconto de 100 % (o jeito antigo). Só consulta: o passado fica como está"],
      ] },
      { tipo: "aviso", tom: "info", texto: "O portal **avisa no sino** quando um título de devolução, ou a venda/compra do mesmo cliente, é zerado com desconto direto na Omie (a partir de 08/12/2026), uma vez por título. Veja o caso e combine com quem baixou." },
      { tipo: "titulo", texto: "Exemplos reais" },
      { tipo: "tabela", colunas: ["Caso", "Devolução", "Original", "Resultado"], linhas: [
        ["Venda devolvida inteira", "R$ 264 mil a pagar ao cliente", "Venda de R$ 264 mil em aberto", "Compensa tudo, sem sobra"],
        ["Devolução maior que o que ele deve", "R$ 4.895 a pagar ao cliente", "R$ 1.630 em aberto", "Compensa R$ 1.630; sobram R$ 3.265: crédito ou dinheiro"],
        ["Devolução de compra", "R$ 69.373 a receber do fornecedor", "5 parcelas a pagar (R$ 69.583,45)", "Compensa R$ 69.373; a última parcela fica com R$ 210,45 a pagar"],
      ] },
      { tipo: "aviso", tom: "info", texto: "Permissões: ver a tela = \"Caixa › Compensar devoluções\"; compensar dá baixa na Omie e exige também \"Caixa › Baixar contas\"; Configurar = administrador. Tudo vai para o histórico com o seu nome." },
    ],
  },
];
