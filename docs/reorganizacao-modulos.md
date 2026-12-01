# Reorganização dos módulos do Portal (01/12/2026)

Análise de todos os módulos do portal: onde cada um deveria morar, o que sai e o que fica.
**Regra nova:** o lugar de cada módulo é definido em UM arquivo só, `src/lib/dashboard/setores.ts`.
O dashboard, o menu lateral, a faixa do PPV e a tela de Atividades leem dele.

---

## 1. Os 8 setores (Fase 1, FEITA)

A gaveta "Adicionais" acabou. Ela virou 4 setores.

| Setor | Módulos |
|---|---|
| **Comercial** | Proposta Comercial · Pedidos de Máquinas · Feedbacks & CRM · Inteligência de Vendas · Supervisor Vendas · CRM Vendas · Gestão de Vendas · Vendas por Modelo · **Pátio** · Controle Marketing · Captura de Leads · **Dashboard Agro** |
| **Pós-Vendas** | Pós-Vendas (OS) · Lousa Virtual · **Orçamentos** · Garantias · Controle de Revisões · Gestão Pós Vendas · SAT Digital · Mapa Técnico · Fotos dos Técnicos |
| **Peças** | PPV · Consulta Estoque · Visual Estoque · Remessas · Recebimentos · Notas de Entrada · Movimentação · **Ajustes Estoque** · **Peças S/Estoque** |
| **Financeiro** | Financeiro · Contas do Cliente · Notas Fiscais · DRE |
| **Painéis** (FICA COMO ESTÁ) | Planta Viva · Painel Omie. **José, 01/12:** os itens da Diretoria (Visão da empresa, Planta Viva, Painel Omie, Dashboard de Vendas, Conferência de Custos) não mudam. Ele vai montar um setor novo para a Diretoria. |
| **Administrativo** (novo) | **Frota** · **Pendências da frota** · **Patrimônio Loja** · **Currículos** |
| **Dia a dia** (novo) | Central de Trabalho · Agenda · Reuniões · Sala de reunião · Requisições · Avisos · Opa · **Clientes** |
| **Ajuda e sistema** (novo) | POP · Base de conhecimento · Treinamento · Configurações admin · **Atividades** · Back Nova |

Em **negrito**: o que mudou de lugar ou que estava escondido e ganhou card.

**Estavam escondidos e agora têm card:**
- Visão da empresa: só abria pelo botão vermelho. O botão continua.
- Conferência de Custos: não tinha entrada nenhuma. Só admin vê.
- Dashboard de Vendas: estava enterrado dentro do Estoque.
- Peças S/Estoque e Patrimônio: estavam dentro do Opa.
- Currículos: estava dentro do Admin.
- CRM Vendas e Atividades: só apareciam no menu lateral.

---

## 2. Orçamentos: COMPARTILHADO (decisão do José, 01/12/2026)

**Feito:** o card mora no Pós-Vendas e aparece TAMBÉM em Peças (campo `tambem` em setores.ts). Mesma lista,
duas faixas: `/pos-vendas/orcamentos` (faixa azul) e `/pecas/orcamentos` (faixa laranja, link da faixa do PPV).
Abaixo, o motivo de a "casa" ser o Pós-Vendas:

### Por que a casa é o Pós-Vendas

O José pediu a minha opinião. **Orçamentos fica em Pós-Vendas.**

1. **O fim do orçamento é virar OS.** Quando é aprovado, o botão "Gerar OS" cria a Ordem de Serviço (`/api/pos/ordens`) com as horas, os km e o técnico. As peças vão junto como PPV da própria OS.
2. **Quem conclui o orçamento é a tela da OS.** O bloco de orçamentos dentro da OS é o que marca "aprovado" (`/api/orcamentos/[id]/concluir` aceita a permissão `pos:editar`).
3. **Tem mão de obra e deslocamento.** Isso é trabalho do técnico, e Peças não vende mão de obra. Venda só de peça já tem o seu caminho, que é o PPV.
4. **O orçamento pede o técnico** (`/api/pos/tecnicos`). Quem monta precisa saber quem vai fazer o serviço.

Se um dia o balcão de Peças começar a orçar só peça para cliente, o certo é criar "orçamento de peça" dentro do PPV, e não tirar o Orçamento do Pós-Vendas.

---

## 3. Próximas fases (NÃO feitas, esperam o "pode")

### Fase 2: consertar permissões
- **Feedbacks & CRM:** o card não tem permissão, então aparece para todos (a tela bloqueia depois). Pôr `modulo: 'feedbacks'`.
- **SAT Digital:** a página não confere permissão nenhuma. O card aparece para todos e a faixa usa `sat`.
- **Mapa Técnico:** o card usa `mapa` e a faixa do Pós-Vendas usa `mapa-geral`. Quem só tem `mapa` não vê a aba.
- **Central de Trabalho:** o card usa `tarefas` e a busca usa `tickets`. Escolher uma.
- **`painel-mecanicos`:** a tela morreu, mas a permissão ainda decide quem "cria ocorrência" na OS, no PPV e na Frota. Renomear para algo como `ocorrencias:criar`.

### Fase 3: apagar o que está morto (mostrar a lista antes)
| O quê | Por quê |
|---|---|
| `/crm` (6 telas) | Demonstração sem dados reais e sem trava de acesso |
| `/consulta-omie` | Só redireciona para `/estoque` |
| `/abastecimento` | Só redireciona para a Frota ("remover na Fase 5", diz o código) |
| `/agenda-tecnicos` | A Lousa substituiu. Grava na mesma tabela e não tem trava |
| `/teste-autorizacao-diretor` | Demonstração com dados falsos |
| `components/painel-mecanicos/` | Cerca de 6.500 linhas que ninguém importa |
| Páginas de teste publicadas | `mecanicos/teste*` (7) · `lousa/teste` · `clientes/teste-visual` · `fila/teste` · `admin/teste` · `feedbacks/crm/teste*` · `marketing/promocoes/teste` · `inteligencia-vendas/teste` · `frota/veiculos/teste` · `meu-painel/notificacoes-teste` · `empresa/mapa` · `financeiro/*/teste` |
| `cronograma/calendarios` e `cronograma/recursos` | Nenhum link chega nelas |
| `/revisoes/vendidos` | O Radar Tratores faz o mesmo |
| Verificar antes | `/tv-painel`: sem mudança desde abril. Ainda está ligado numa TV? |

### Fase 4: mover telas de um módulo para outro (um por vez)

**Comercial**
- **CRM Vendas** vira aba do Supervisor Vendas. Os dois leem as mesmas tabelas de vendedores e visitas.
- **Vendas por Modelo** vira aba da Gestão de Vendas. Hoje é cópia da tela do DRE.
- **Pátio e Showroom** saem do Visual Estoque e vão para o Comercial. O card já existe; falta mudar a tela de lugar.
- **Prospecção por CAR**: hoje existe na Inteligência de Vendas e no Dashboard Agro. Fica uma só.
- **Solicitação de Compras** sai de dentro da Proposta Comercial. Não é venda; vai para a Central ou para Compras.
- **Concorrência**: a da Inteligência de Vendas e a do Marketing se juntam.

**Pós-Vendas**
- **Radar Tratores** (vendidos e revisões) sai do Feedbacks e vai para o Controle de Revisões.
- **Fotos dos Técnicos** vira visão dentro da OS.
- **Revisões Mahindra** (cobrança à fábrica) vai para perto do Faturar reembolso das Garantias.
- **Meu Painel** (o painel do técnico) ganha entrada. Hoje só se chega nele por notificação.

**Peças**
- **Remessas em aberto** sai do Ajustes e vira aba de Remessas.
- **Recebimentos** passa a se chamar "Entrada de mercadoria", porque o nome confunde com o Recebimentos do Financeiro.
- **Guardar peças** (do Opa) e **"A alocar"** (do Ajustes) fazem a mesma coisa. Fica uma só.

**Diretoria**
- **Dashboard de Vendas**, **Inteligência Comercial** e **Ignorar Clientes** saem do Estoque.
- **Comissão** sai do Estoque e vai para o Financeiro › Pessoas › Comissões.

**Financeiro**
- **Antecipações** existe no Ajustes e no Financeiro › Banco. Fica só no Financeiro.
- **Vencidos, Calendário, Curva de Saldo e Fluxo** existem no DRE e no Financeiro › Caixa. Ficam só no Caixa; o DRE fica com Resultado, Patrimônio e Prazos.
- **Margens** existe no Visual Estoque e no DRE. Fica uma só.

**Administrativo**
- ~~Carros do comercial vai para a Frota~~ — **NÃO** (José, 01/12): a Frota já tem; ficar também no Supervisor é só para simplificar.

**Ajuda e sistema**
- **Agendamentos (robôs)** e **Tratorilson** viram abas do Admin.
- **Treinamento** pode virar aba da Base de conhecimento, porque as trilhas são feitas de artigos dela.

> Mudar tela de endereço exige **redirecionamento** no `next.config.ts`, para os links antigos (avisos do sino, favoritos) continuarem funcionando.

---

## 4. O que já foi feito (01/12/2026)

- **Fase 1** — setores: Administrativo, Dia a dia, Ajuda e sistema; "Painéis" (Planta Viva, Painel Omie) e a
  Visão da empresa ficam COMO ESTAVAM (José vai montar a Diretoria). Menu lateral lê `setores.ts`.
- **"Seus atalhos"** saiu da dashboard. Bloco do setor redesenhado e a tela desce até ele ao clicar.
- **Fase 2** — permissões: Feedbacks com trava no card; Mapa = `mapa` OU `frota` (card, menu e faixa);
  Central e Reuniões = `tickets` OU `tarefas` OU `cronograma`; SAT aberto também na faixa. Uma regra só
  (`podeVerModulo`) para dashboard, menu e faixa do PPV.
- **Fase 3** — apagados: /crm, /consulta-omie, /abastecimento, /agenda-tecnicos, /painel-mecanicos (+ componentes),
  /teste-autorizacao-diretor, 20 páginas de teste, cronograma/calendarios e /recursos, DashboardMobile e 13
  componentes que só os testes usavam. Endereços antigos redirecionam (next.config.ts).
- **URLs com o setor na frente** — `src/lib/rotas/setores-url.ts` (mapa + testes). Ex.: /pecas/ppv,
  /comercial/propostas, /pos-vendas/os, /administrativo/frota, /dia-a-dia/clientes, /ajuda/configuracoes,
  /financeiro/dre. Tudo antigo redireciona. No código, compare com `useRotaInterna()` (não `usePathname()`).
  **Faltam:** /pops (outra sessão mexendo) e Painéis/Visão da empresa (Diretoria).
- **Fase 4 (parte 1, feita em 01/12/2026):**
  - Radar Tratores → `/revisoes/radar` (na barra: /pos-vendas/revisoes/radar), no lugar de /revisoes/vendidos.
    Entra quem tem Revisões OU a fila do Feedbacks; a faixa do Feedbacks mantém a guia "Radar Tratores" como atalho.
  - CRM Vendas = aba do Supervisor Vendas (faixa `VendasAbas`); um card só. Quem só tem crm-vendas vai direto para ele.
  - Vendas por Modelo = aba da Gestão de Vendas (`GvAbasSoLinks` em cima da tela); um card só.
  - Remessas em aberto saiu do Ajustes → Remessas › "Em aberto na Omie" (/pecas/remessas/em-aberto). Chave de
    permissão igual (`ajustes:remessas`), só some do submenu do Ajustes (`foraDoNav`).
  - "Recebimentos" do Estoque agora se chama **Entrada de mercadoria**.
  - Configurações admin ganhou abas: Usuários e acessos · Permissões · Robôs (agendamentos) · Tratorilson.
- **Fase 4 que ESPERA decisão do José:** qual versão fica quando há duas — Vencidos/Calendário/Fluxo (DRE × Caixa),
  Margens (Visual Estoque × DRE), Antecipações (Ajustes × Financeiro), Comissões (Estoque, Gestão de Vendas,
  Gestão Pós Vendas, Financeiro). E ainda: Solicitação de Compras sair da Proposta, Fotos dos Técnicos dentro da OS,
  Pátio/Showroom saírem de vez do Visual Estoque, Prospecção por CAR e Concorrência (duas versões cada).
