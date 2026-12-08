# Veredito técnico — Módulo de Ponto (Versão A "Livro-razão" × Versão B "Pulso")

Data: 08/12/2026. Escopo: análise de ponto no portal (Next.js no Railway + Supabase), alimentada pelo Pontotel (REP-P, BatePonto em aparelho coletivo com PIN), ~20 CLT, empresas NOVA e CASTRO, mantido por uma pessoa com Claude Code.

Este documento é a especificação-mestra. As seções 1 a 3 justificam as decisões. A seção 4, "Especificação consolidada da versão final", é a que vira prompt de construção.

---

## 1. Placar

Escala de 0 a 10. Os pesos são os definidos no pedido.

| Critério | Peso | A | B | Por quê |
|---|---|---|---|---|
| Correção do cálculo / conformidade CLT | 25% | 6,5 | 6,5 | As duas aplicam o art. 58 §1º / Súmula 366 do mesmo jeito, e é aceitável. As duas erram os mesmos pontos estruturais: 8h40/dia sem regime de compensação, teto de 10h, intervalo pela IRR Tema 14, pareamento cego e dias sem batida que nunca são calculados. A tem fechamento de competência e termo bloqueante. B tem mais flags corretas (`sem_intervalo`, `intervalo_longo`, `trabalho_em_folga`), abono e marcação que some da API. Os pontos fortes se compensam. |
| Manutenibilidade por 1 pessoa | 20% | 8 | 4 | A tem uma função, views e nenhuma lib nova. B soma Realtime, web push, token por WhatsApp, token de TV, pgsodium, 2 tabelas materializadas derivadas (`semana`, `presenca_evento`), fila com rota própria, loop no Actions e 5 ou 6 libs novas (visx, d3-force, framer-motion, react-query, date-fns-tz). |
| Aderência aos padrões do portal | 15% | 8 | 5,5 | A reaproveita `cron_runs`/`comCronRun`, liga o vínculo ao funcionário do RH que já existe e só escreve via RPC SECURITY DEFINER. B duplica o cadastro de funcionário (`ponto.funcionario` com nome e setor próprios) e cria mecanismos de autenticação paralelos (token de link, token de TV). |
| Efeito "uau" / utilidade gerencial | 20% | 6,5 | 9 | B é claramente superior: Pulso com linha do "agora", curva de presença, anel duplo escala/contrato, projeção em texto, inbox zero, Risco CLT, cartão de 1 toque. A é correta mas burocrática, com 10 telas de peso parecido. |
| Risco operacional (sync, deploy, duas verdades) | 10% | 7,5 | 5 | A tem rota síncrona, raw append-only e releitura. Mesmo assim mantém um cron de 10 em 10 min só para drenar a fila. B depende de polling de 5 min no GitHub Actions, que atrasa e estoura a cota; tem 3 rotas de cron, loop no Actions, Realtime e estado derivado que pode divergir. |
| Tempo até o primeiro valor | 10% | 6 | 5 | A só entrega tela na fase 3, mas as fases são enxutas. B só entrega a inbox na fase 3 e o visual na fase 4. As estimativas de 2–3 dias por fase são irreais para quem não programa em tempo integral. |
| **Total ponderado** | 100% | **7,08** | **6,05** | |

Conta de A: 6,5×0,25 + 8×0,20 + 8×0,15 + 6,5×0,20 + 7,5×0,10 + 6×0,10 = 1,625 + 1,6 + 1,2 + 1,3 + 0,75 + 0,6 = **7,075**.

Conta de B: 6,5×0,25 + 4×0,20 + 5,5×0,15 + 9×0,20 + 5×0,10 + 5×0,10 = 1,625 + 0,8 + 0,825 + 1,8 + 0,5 + 0,5 = **6,05**.

**Vencedora: Versão A como base.** A camada visual e de gestão por exceção vem de B, sem a infraestrutura de tempo real.

---

## 2. Erros factuais e técnicos

### 2.1 Erros comuns às duas (os mais graves)

1. **8h40 por dia ultrapassa o limite de 8h diárias do art. 58, caput, da CLT, e nenhuma das duas trata isso.**
   - A escala seg–sex de 43h20 só é lícita como **regime de compensação**: o sábado não trabalhado é distribuído na semana (art. 59 §2º e §6º; Súmula 85 do TST). O acordo de compensação precisa existir.
   - A Súmula 85, IV diz que **hora extra habitual descaracteriza o acordo**. Nesse caso, o que passa de 8h/dia vira, no mínimo, adicional de HE.
   - Por isso o sistema precisa medir a habitualidade de extras por funcionário/mês. Nenhuma versão faz isso.
   - O "aviso 43h20 × 42h" das duas é cosmético. Se o contrato diz 42h e a escala exige 43h20, há 80 min/semana/pessoa acima do contrato, que é **potencial hora extra**. O sistema deve **quantificar** esse valor (minutos/mês por pessoa e por empresa), não só exibir um banner. Quem decide o tratamento (aditivo contratual ou mudança de escala) é o contador, na Fase 0.

2. **O teto de jornada está errado nas duas.**
   - A usa `saldo > 120` e B usa `extra > 120`, ambos contra o previsto de 520 min. Isso deixa passar 10h40 sem alerta.
   - Sob compensação, o teto legal é **10h trabalhadas no dia** (art. 59 §2º).
   - A flag correta é `trabalhado_bruto_min > 600`, de severidade crítica.

3. **`intervalo_curto` crítico a partir de < 60 min ignora a IRR Tema 14 do TST.**
   - Pela tese (IRR-1384-61.2012.5.04.0512, 2019), a redução eventual e ínfima do intervalo, de até 5 minutos no total somando início e término, não atrai o art. 71 §4º.
   - Isso cria falso positivo crítico justamente nos dias de troca. Com troca, o alvo é exatamente 60 min (11:30–12:30), e voltar às 12:28 dá 58 min, que vira "crítico".
   - **A se contradiz:** a `folga_troca` de 3 min aceita 12:28 como "voltou 12:30", enquanto a flag marca o mesmo dia como crítico.
   - B tem o mesmo choque: a janela de detecção de 55–70 se sobrepõe ao crítico < 60.
   - Correção: `< 55` é crítico. De 55 a 59 é informativo (`intervalo_reduzido_tolerado`) e vira atenção se ocorrer 3 ou mais vezes no mês, porque a tese fala em redução *eventual*.

4. **O pareamento sequencial cego, (1→2), (3→4), conta o almoço como trabalho quando falta a primeira batida.**
   - Exemplo: batidas 11:30, 12:50 e 17:30, sem a de 07:30.
   - O par 11:30–12:50 vira "80 min trabalhados" e 17:30 fica aberto. O intervalo some e o cálculo fica absurdo.
   - Pior: as duas contam o **trabalhado parcial** dos pares fechados em dia ímpar. Um esquecimento de batida aparece como −4h no saldo semanal e polui todos os gráficos.
   - Correção:
     - dia ímpar → `trabalhado_min = null` e `saldo_min = null`, fora dos totais, com contagem de "dias pendentes";
     - pareamento **ancorado na escala** para sugerir qual slot faltou.

5. **Dias sem nenhuma batida nunca são calculados.**
   - O recálculo das duas só roda sobre os pares (funcionário, data) "tocados" pelo sync, pela troca ou pela config. Dia sem marcação não é tocado.
   - Resultado: a falta não gera `sem_marcacao`. A flag existe no papel e nunca dispara.
   - Correção: uma materialização diária que cria uma linha em `dia` para **todo funcionário ativo × todo dia** da janela.

6. **Views furam a RLS.**
   - No Postgres, uma view roda com os privilégios do dono e ignora a RLS das tabelas de base, a menos que seja criada com `security_invoker = true`.
   - A expõe `v_semana`, `v_setor_dia` e `marcacao_vigente`. B expõe `v_escala_divergencia`.
   - Exposto via PostgREST, um líder leria o setor dos outros.
   - Toda view do schema `ponto` precisa de `with (security_invoker = true)` e de um teste de RLS que comprove isso.

7. **A detecção reversa cria registro de `troca` como efeito colateral do cálculo.**
   - Isso está no §5 de A e no §5.4 de B.
   - Reprocessar duplica ou ressuscita trocas. Se a condição some (ajuste no Pontotel), fica uma troca "solicitada" órfã.
   - Correção: a detecção gera **apenas exceção**, idempotente por chave. A troca só nasce quando o líder clica "Aprovar retroativa".

8. **Exceção para todo atraso ou saída antecipada afoga a inbox.** Com 20 pessoas, são dezenas por semana, e o líder abandona a tela em 15 dias. Atraso e saída antecipada viram **flag visível**. Só são exceção acionável acima de 30 min.

9. **Tolerância e intervalo precisam ser espelhos da configuração do Pontotel.** Quem paga a folha é o Pontotel. Se o portal tolera 5/10 e o Pontotel está configurado diferente, nascem duas verdades. As duas versões dizem "validar com o contador", mas nenhuma diz "copiar exatamente a parametrização do Pontotel e conciliar mês a mês".

10. **Timeout de statement no Supabase.**
    - `authenticated` tem 8 s. `service_role`, sem configuração própria, herda os 8 s do `authenticator`.
    - "Recalcular período" e "reprocessar tudo" numa chamada só via PostgREST morrem.
    - Recálculo tem que ser **em lotes**: até 7 dias × todos, ou até 62 dias × 1 funcionário por chamada.

11. **Limite de 1.000 linhas do PostgREST.**
    - A auditoria do portal já achou somas truncadas por isso.
    - Um mês de marcações tem ~1.800 linhas. Um heatmap de 3 meses tem ~1.860 dias.
    - Toda tela agregada lê de RPC/view agregada ou pagina com `.order()` + `.range()`.

12. **Competência ≠ mês civil.** O fechamento do Pontotel pode ser, por exemplo, de 21 a 20. A usa "mes"; B ignora. Precisa de uma tabela de competência com período explícito.

### 2.2 Erros específicos da Versão A

1. **`corte_virada_dia time '04:00'` subtraído de timestamp.** Não existe operador `timestamp - time`. O tipo certo é `interval '4 hours'`.
2. **Config sem vigência.** O texto diz "o cálculo lê a config vigente na data", mas a tabela tem "uma linha por empresa". Mudar a tolerância reescreve meses passados quando se recalcula. Precisa de `vigencia daterange`, com exclusion constraint.
3. **`check (decidido_por <> funcionario_id)` compara chaves de domínios diferentes.** Uma é o id do usuário do auth, a outra é o id do funcionário do RH. A check é inútil. A regra "não aprova a si mesmo" precisa do mapeamento usuário↔funcionário dentro da RPC.
4. **`carga_prevista_min` gerada** como `(saida − entrada) − (volta − saida_intervalo)` devolve `interval`, não `int`, e não trata folga. Use a fórmula de B: `extract(epoch …)/60` com `case when folga`.
5. **Parser de AFD errado.** O Pontotel é REP-P. Na Portaria 671, a marcação de REP-P é o **registro tipo 7**, não o tipo 3, que é REP-C/REP-A. O registro 7 tem NSR, data/hora **com precisão de minuto** (segundos sempre 00), CPF, data/hora de gravação, coletor (01 = app mobile…), flag online/offline e hash SHA-256. Daí decorrem duas coisas:
   - o dedup entre AFD e API tem que comparar no **minuto truncado**;
   - a chave `'AFD-'||nsr` sem CNPJ colide entre NOVA e CASTRO.
6. **Janela de detecção reversa estreita demais.** Intervalo de 60 a 63 e saída em ±3 min perdem os casos reais (12:28, 17:05). E brigam com o próprio `intervalo_curto`.
7. **Cron de 10 em 10 min só para drenar `recalculo_fila`.** É mais um workflow, mais ~4.000 min/mês de Actions se rodar 24h (cada job cobra no mínimo 1 min), e é desnecessário: o recálculo pode ser síncrono e em lotes, e a sobra drena no sync que já roda.
8. **Ausência só na fase 4.** Da fase 2 à 4, toda férias ou atestado vira `sem_marcacao` crítico. O ruído mata a credibilidade antes do lançamento.
9. **Faltam flags legais:** jornada > 6h sem nenhum intervalo (1 par só), intervalo > 2h (art. 71) e trabalho em folga/feriado.
10. **Contradição interna.** O §3 diz que a detecção gera exceção; o §5 diz que cria troca `solicitada`.
11. **Estado `expirada` gravado** exige job. Deve ser derivado da vigência.
12. **10 telas na fase 3.** O primeiro valor fica refém da tela mais lenta.
13. **`sync_cursor` por `ultimo_data_hora_ok` é inútil** quando toda execução relê uma janela. Volume de ~80 batidas/dia não pede cursor.

### 2.3 Erros específicos da Versão B

1. **"`pg_notify` e o Realtime empurra" está tecnicamente errado.** O Supabase Realtime (Postgres Changes) lê o WAL via replicação lógica e não usa `pg_notify`. Além disso, o Realtime não agrega nada aqui. A fonte só muda quando o sync roda, a cada 5 min ou mais. "O bloco aparece com animação quando alguém bate o ponto" acontece no mínimo 5 a 20 min depois, então é falso "ao vivo". O custo vem em publicação, RLS por assinante, reconexão e vazamento de memória na TV; o próprio B precisou de um critério de aceite "8h sem vazamento".
2. **Polling de 5 min no GitHub Actions.**
   - (a) O agendamento do Actions **não é garantido**: atrasa nos horários de pico (virada da hora) e pode ser descartado sob carga. O critério "pendência em até 10 min" é inverificável.
   - (b) ~140 execuções/dia × ≥1 min cobrado por job dá ~4.200 min/mês, sem contar o "loop até restante = 0". Isso passa da cota de repositório privado (2.000 no Free, 3.000 no Team/Pro), em cima dos 38 workflows que já existem.
3. **"Função pura" que não é pura.** `fn_calcular_dia` lê tabelas, e o chamador cria trocas e exceções. Assim não dá para testar com entrada e saída literais, e os fixtures pgTAP precisam de schema inteiro.
4. **`ponto.funcionario` duplica o cadastro do RH** (nome, `setor_id not null`). É a segunda verdade de lotação: quando alguém muda de setor, o RH atualiza um lugar e o ponto mostra outro.
5. **`dia_semana 0..6 -- ISO via extract(dow)` se contradiz.** `dow` é 0 = domingo; ISO é `isodow` 1..7.
6. **`cpf_hash` não é anonimização.** O CPF tem ~10⁹ combinações válidas e o hash se inverte por força bruta em minutos. Isso dá falsa sensação de LGPD e ainda impede o dedup com o AFD, que vem com CPF em claro. A solução certa é a de A: CPF em claro, numa tabela que só o RH lê.
7. **Token OAuth persistido com pgsodium/Vault.** O pgsodium está em descontinuação no Supabase, e o token é de vida curta com 1 instância. O cache em memória basta.
8. **Link de WhatsApp com token de uso único que aprova troca.** É uma credencial ao portador: se o link for encaminhado, outra pessoa aprova como o líder. Corte.
9. **Web push via PWA** exige service worker, chaves VAPID e, no iOS, PWA instalada. O custo é alto para avisar 4 ou 5 líderes.
10. **Token de dispositivo para a TV** é uma nova superfície de autenticação. Basta um usuário comum do portal com papel de diretoria, logado no navegador da TV.
11. **`semana` e `presenca_evento` materializadas** são estado derivado que pode divergir de `dia`. Para 20 pessoas, views bastam.
12. **Trigger que "bloqueia UPDATE fora da RPC de sync".** Um trigger não sabe com segurança quem o chamou. O append-only de A é mais simples e mais forte.
13. **"Batida improvável: duas pessoas idênticas ao segundo".** O AFD tem precisão de minuto, então a heurística não funciona.
14. **Falta fechamento de competência.** A troca retroativa é ilimitada e pode alterar números de uma folha já fechada.
15. **"Abonar (RH)" no portal sem refletir no Pontotel** é uma segunda verdade sobre a folha.
16. **`fator_ritmo` com clamp entre 0,9 e 1,1** é difícil de explicar ao chefe e ruidoso com 1 ou 2 dias de dados.
17. **Status `regularizada` e `escalada` gravados** são redundantes (o primeiro equivale a aprovada + origem) e exigem job.
18. **As estimativas de 17 a 21 dias** não valem para quem constrói em meio período com revisão por gates.

### 2.4 O que está certo nas duas e fica

- O motor no Postgres, numa função única e determinística, com `versao_motor` e hash de entrada.
- O raw imutável com payload cru.
- Releitura de janela para pegar ajustes.
- Virada do dia às 04:00.
- Dedup de batida duplicada.
- A troca não muda o previsto (continua 520 min).
- Termo de aceite.
- A "escala-sombra" na régua.
- Valores sempre escritos, sem depender de tooltip.
- O pré-requisito de configurar o Pontotel com intervalo flexível (mínimo de 60).
- A regra de tolerância por marcação ≤ 5 e soma ≤ 10. Se estourar, conta a variação inteira (Súmula 366). É a leitura conservadora e defensável, desde que seja igual à do Pontotel.

---

## 3. Decisão: base A + enxertos de B + cortes

### 3.1 Enxertos de B na base A

1. As flags `sem_intervalo`, `intervalo_longo` (> 120), `trabalho_em_folga`, `troca_nao_usada` e `marcacao_ajustada`.
2. `ocorrencia` com `minutos_abonados`, **na Fase 1**, não na 4, com aviso de "registre também no Pontotel".
3. Marcação que some da API dentro da janela relida **completa** passa a `desconsiderada = true` (nova versão, nunca delete).
4. A janela de detecção reversa mais larga (intervalo de 55 a 70), calibrada na seção 4.3.
5. Desnormalizar `setor_id` em `dia`, `excecao` e `troca`, com RLS por `setor_id = any(setores_liderados())` envolto em `(select …)`.
6. O texto de projeção com **as duas referências**, por exemplo: "fecha 43h05 · −15 min vs escala · +1h05 vs contrato 42h". A fórmula é a de A (determinística), não o fator de ritmo.
7. "**Por que este saldo?**": coluna `explicacao jsonb` com o passo a passo, exibida numa gaveta.
8. Visual:
   - a tela Hoje no estilo Pulso: 4 KPIs grandes, régua por setor, linha do "agora" no cliente e curva "pessoas dentro" com o vale do almoço;
   - anel duplo (escala/contrato) na página do funcionário;
   - inbox zero ("Tudo em dia no setor");
   - painel Risco CLT para a diretoria;
   - modo TV com rotação de 20 s e sem saldo individual;
   - dot plot de chegada por setor.
9. Prazo de exceção (2 dias úteis). Quando vence, ela aparece destacada para o RH. É **calculado**, não é estado gravado.
10. Botão de ação inline no cartão da pendência (Aprovar retroativa / Não autorizada), com mini-régua.

### 3.2 Correções sobre a própria A

- Corte de virada como `interval`.
- Regra (config) com vigência.
- CPF em tabela só do RH.
- Auto-aprovação checada pelo mapeamento usuário↔funcionário.
- AFD tipo 7 com dedup no minuto e chave com CNPJ.
- `expirada` derivada.
- Sem cron de fila.
- Materialização diária de todos os dias.
- Pareamento ancorado e dia ímpar fora dos totais.
- Teto de 600 min.
- `intervalo_curto < 55`.
- Views com `security_invoker`.
- Motor separado em núcleo puro (`calc_dia(jsonb) → jsonb`) mais um invólucro de I/O.

### 3.3 Cortes definitivos

- Supabase Realtime.
- `pg_notify`.
- Web push.
- Link de WhatsApp com token que aprova.
- Token de dispositivo da TV.
- pgsodium/Vault para o token.
- Tabelas `semana` e `presenca_evento`.
- `marcacao_orfa` separada (órfã é `funcionario_id null`).
- `sync_cursor`.
- Rotas separadas `processar-fila` e `sync-cadastros` (cadastros entram no sync noturno).
- Loop de lotes no Actions.
- Polling de 5 min.
- `fator_ritmo`.
- Estados `expirada`, `regularizada`, `escalada` e `solicitada` gravados.
- Exceção global `divergencia_escala` (o banner e o card bastam).
- Heurística de "batida idêntica ao segundo".
- `cpf_hash`.
- Libs novas: visx, d3-force, framer-motion, react-query e date-fns-tz. Usar só o que já está no `package.json`. Os gráficos próprios são em SVG e as animações em CSS transitions.

### 3.4 Adiados (Fase 4, opcional, só depois de 1 mês conciliado com zero divergência)

- Replay do dia com slider (sobre `dia.pares`; a planta SVG da loja só se sobrar tempo).
- Resumo diário por WhatsApp usando a integração que a central de atendimento já tem, com link comum e login obrigatório.
- Visão do próprio funcionário.
- Importação automática dos totais do Pontotel para conciliação, se a API expuser apuração.
- Valoração em R$ das horas acima do contrato, se o módulo de RH tiver salário/hora com acesso só do RH.
- Exportação em PDF. Na Fase 3 basta CSS de impressão.

### 3.5 Decisões concretas pedidas

| Tema | Decisão |
|---|---|
| Polling do Pontotel | GitHub Actions a cada **15 min** em dia útil, 07:07–18:52 BRT, nos minutos 7, 22, 37 e 52 (fora da virada da hora e dos :05/:35 do Omie). Sábado a cada 30 min, 07:07–13:37. Noturno às 05:50 BRT. Botão **"Atualizar agora"** (RH/líder) com trava de 3 min. Se a cota do Actions apertar, cai para 30 min (:07/:37). Orçamento estimado: ~1.150 min/mês; conferir o uso atual antes. |
| Realtime | **Não.** Hoje e TV refazem a consulta a cada **60 s** com a aba visível. As outras telas refazem ao ganhar foco. A linha do "agora" anda no cliente a cada 30 s. Toda tela mostra "dados de HH:MM (há X min)". |
| Alerta de dado velho | Último sync OK há mais de 45 min em horário comercial → faixa vermelha no topo do módulo. |
| Tolerância | Só em dia com exatamente 4 batidas (após dedup) e previsto > 0. `desvio_i = abs(real_i − esperado_i)` nos 4 slots; o esperado já considera a troca aprovada. Se todos os `desvio_i ≤ 5` **e** `Σ desvio_i ≤ 10`, então `trabalhado = previsto` (variação desprezada). Senão, `trabalhado = bruto` (variação inteira, Súmula 366). Com 2 ou ≥ 6 batidas, `trabalhado = bruto`. Os parâmetros ficam em `regra` com vigência e **devem ser iguais aos do Pontotel**. |
| Intervalo | `< 55` = `intervalo_curto`, crítico. De 55 a 59 = `intervalo_reduzido_tolerado`, informativo, e atenção se ocorrer 3 ou mais vezes na competência. `> 120` = `intervalo_longo`, atenção. 1 par com mais de 360 min = `sem_intervalo`, crítico. |
| Teto diário | `trabalhado_bruto > 600` = `jornada_acima_10h`, crítico. Qualquer extra não tolerada = flag `extra_dia` (informativa), contada para medir habitualidade (Súmula 85 IV). |
| Virada do dia | `data_ref = ((data_hora at time zone 'America/Sao_Paulo') - interval '4 hours')::date`, calculada no insert e gravada em coluna. |
| Dedup de batidas | Mesmo funcionário, batidas consecutivas com Δ ≤ 120 s: fica a primeira. A descartada vai para `dia.descartadas` com a flag `batida_duplicada` (informativa). O sistema não altera o Pontotel; se o dedup mudar a paridade, gera exceção para o RH ajustar na fonte. |
| Dedup AFD × API | Mesmo funcionário e mesmo minuto truncado: prevalece a API, e a linha AFD fica `desconsiderada` com o motivo `substituida_api`. |
| Dia ímpar | `status = incompleto`, `trabalhado`/`saldo` nulos e fora das somas. A semana mostra "N dias pendentes". A régua mostra o slot faltante sugerido. |
| Dia "fechado" | `data_ref < hoje (BRT)`. Exceções só nascem para dia fechado. O dia de hoje tem `status = em_andamento`. |
| Perfis | `rh`, `diretoria` (só leitura, mais a concessão de troca para quem é RH ou líder) e `lider` (derivado do vínculo setor→líder do portal). Funcionário sem acesso. |
| Telas da Fase 1 | Hoje, Semana, gaveta do Dia (com "Por que este saldo?") e Saúde/Config (RH). |

---

## 4. Especificação consolidada da versão final

### 4.0 Fase 0: decisões sem código (bloqueiam o resto)

1. **Credenciais da API v4**, uma por CNPJ (NOVA e CASTRO). Confirmar:
   - endpoints de marcações e empregados;
   - paginação, filtro por data e rate limit;
   - se existe **id estável de marcação**;
   - como vêm ajuste e desconsideração;
   - se os horários trazem segundos.
2. **Contador e RH decidem 43h20 × 42h.**
   - Opção 1: aditivo contratual para 43h20 mais acordo escrito de compensação do sábado.
   - Opção 2: escala ajustada para 42h, por exemplo 8h24/dia.
   - Enquanto não decidirem, o sistema mostra o banner e o card "horas acima do contrato".
3. **Pontotel**:
   - jornada com intervalo flexível (mínimo de 60);
   - tolerância parametrizada (5/10) e **anotada**, para replicar em `ponto.regra`;
   - confirmar que o intervalo é batido (4 batidas) e não pré-assinalado (art. 74 §2º). A detecção de troca depende disso.
4. **Período da competência** de fechamento (por exemplo, de 1 a 30 ou de 21 a 20).
5. **Data de início do módulo.** A semana de implantação (23 a 30/11/2026) teve marcações corrigidas à mão e **não serve de base de validação**. As correções foram para 07:30/11:30/12:30/17:30, o que dá 9h/dia, incompatível com a escala. Sugestão: 01/12/2026.
6. **Termo de troca** redigido e validado pelo contador. Ele fica no Storage, em bucket privado.
7. **Cota do GitHub Actions** do repositório conferida (minutos usados/mês).

**Aceite:** uma marcação de teste lida via curl nas duas empresas, e decisões 2 a 5 registradas por escrito.

### 4.1 Schema final (`schema ponto`; extensão `btree_gist`)

Convenções:
- `timestamptz` para instantes e `date` para competência;
- minutos em `int`;
- `empresa text check (empresa in ('NOVA','CASTRO'))`;
- `created_at timestamptz default now()` em tudo;
- RLS ligada em **todas** as tabelas;
- **todas** as views com `with (security_invoker = true)`.

**Cadastro e acesso**

```sql
ponto.papel_usuario (
  user_id uuid primary key references auth.users(id),
  papel text not null check (papel in ('rh','diretoria')),
  concedido_por uuid, concedido_em timestamptz default now()
);

ponto.vinculo (                          -- Pontotel ↔ funcionário do RH existente (sem duplicar cadastro)
  id uuid pk default gen_random_uuid(),
  funcionario_id uuid not null references <rh.funcionario>(id),
  empresa text not null,
  pontotel_empregado_id text not null,
  cpf text not null,                     -- só RH lê; usado no dedup do AFD
  vigencia daterange not null,
  unique (empresa, pontotel_empregado_id),
  exclude using gist (funcionario_id with =, vigencia with &&)
);
```

O líder vem da relação setor→líder que o portal já tem. O setor do funcionário vem do RH, como **snapshot** gravado em `dia.setor_id` no momento do cálculo. Dias de competência fechada são congelados e não mudam de setor depois.

**Marcações (append-only)**

```sql
ponto.marcacao (
  id bigserial pk,
  empresa text not null,
  fonte text not null check (fonte in ('api','afd')),
  chave_origem text not null,            -- api: id Pontotel; afd: 'AFD:'||cnpj||':'||nsr
  versao int not null default 1,
  pontotel_empregado_id text, cpf text,  -- cpf só quando fonte='afd'
  funcionario_id uuid null,              -- null = órfã → exceção 'orfa_sem_vinculo' (RH)
  data_hora timestamptz not null,
  data_ref date not null,                -- (local − 4h)::date, gravado no insert
  coletor text, offline bool,
  ajustada bool not null default false, justificativa text,
  desconsiderada bool not null default false, motivo_desconsideracao text,
  payload jsonb not null, hash text not null,   -- sha256 do payload normalizado
  cron_run_id bigint, importado_em timestamptz default now(),
  unique (empresa, fonte, chave_origem, versao)
);
-- índices: (funcionario_id, data_ref); (empresa, data_ref)
-- trigger: UPDATE/DELETE → exception
-- view ponto.marcacao_vigente (security_invoker): distinct on (empresa,fonte,chave_origem) order by versao desc, where not desconsiderada
```

**Regras e calendário**

```sql
ponto.jornada_modelo (id uuid pk, empresa, nome, carga_contratual_semanal_min int not null /*2520*/, ativo bool);

ponto.jornada_modelo_dia (
  modelo_id uuid references ponto.jornada_modelo on delete cascade,
  isodow smallint check (isodow between 1 and 7),
  entrada time, saida_intervalo time, volta_intervalo time, saida time,
  folga bool not null default false,
  carga_prevista_min int generated always as (case when folga then 0 else
     ((extract(epoch from (saida_intervalo-entrada)) + extract(epoch from (saida-volta_intervalo)))/60)::int end) stored,
  intervalo_previsto_min int generated always as (case when folga then 0 else
     (extract(epoch from (volta_intervalo-saida_intervalo))/60)::int end) stored,
  primary key (modelo_id, isodow),
  check (folga or (entrada < saida_intervalo and saida_intervalo < volta_intervalo and volta_intervalo < saida))
);

ponto.jornada_atribuicao (funcionario_id uuid, modelo_id uuid, vigencia daterange not null,
  exclude using gist (funcionario_id with =, vigencia with &&));

ponto.regra (                            -- espelho da parametrização do Pontotel, com vigência
  id uuid pk, empresa text not null, vigencia daterange not null,
  tolerancia_marcacao_min int default 5, tolerancia_diaria_min int default 10,
  intervalo_minimo_min int default 60, intervalo_tolerancia_min int default 5,
  intervalo_maximo_min int default 120, interjornada_minima_min int default 660,
  jornada_maxima_min int default 600, dedup_seg int default 120,
  corte_virada interval default '4 hours',
  excecao_atraso_min int default 30,     -- atraso/saída antecipada acima disso vira exceção
  conferido_pontotel_em date,            -- quando alguém conferiu que bate com o Pontotel
  exclude using gist (empresa with =, vigencia with &&)
);

ponto.feriado (empresa text, data date, descricao text, tipo text, primary key (empresa, data));

ponto.ocorrencia (
  id uuid pk, funcionario_id uuid not null,
  tipo text check (tipo in ('ferias','atestado','falta_justificada','folga','abono_parcial')),
  periodo daterange not null, minutos_abonados int null,   -- só abono_parcial
  observacao text, registrada_no_pontotel bool not null default false,
  criado_por uuid not null, criado_em timestamptz default now()
);
-- Se o módulo de RH já tem férias: view union em vez de digitar de novo.

ponto.competencia (empresa text, periodo daterange not null,
  status text check (status in ('aberta','fechada')) default 'aberta',
  fechada_por uuid, fechada_em timestamptz,
  exclude using gist (empresa with =, periodo with &&));
```

**Troca e termo**

```sql
ponto.termo_aceite (id uuid pk, funcionario_id uuid not null, versao_termo text not null,
  assinado_em date not null, arquivo_path text not null, registrado_por uuid);

ponto.troca (
  id uuid pk, funcionario_id uuid not null, setor_id uuid not null,   -- snapshot p/ RLS
  tipo text check (tipo in ('pontual','recorrente','periodo')),
  vigencia daterange not null,            -- pontual = [d, d]
  isodows smallint[] null,                -- só recorrente, ex.: {5}
  minutos int not null default 20 check (minutos between 1 and 20),
  status text not null check (status in ('aprovada','revogada','cancelada')),
  origem text not null check (origem in ('pedido','retroativa','rh')),
  motivo text not null,
  termo_aceite_id uuid not null references ponto.termo_aceite(id),
  excecao_id uuid null,                   -- quando nasce de 'troca_sem_aprovacao'
  concedida_por uuid not null, concedida_em timestamptz default now(),
  revogada_por uuid, revogada_em timestamptz, revogada_a_partir date, motivo_revogacao text
);
-- "vigente em d" = status='aprovada' (ou 'revogada' com d < revogada_a_partir) and d <@ vigencia
--                 and (isodows is null or extract(isodow from d) = any(isodows))
-- "expirada" é derivada: upper(vigencia) <= hoje
```

**Resultado e governança**

```sql
ponto.dia (
  funcionario_id uuid, data date, primary key (funcionario_id, data),
  empresa text not null, setor_id uuid not null, modelo_id uuid, regra_id uuid,
  troca_id uuid null, ocorrencia_id uuid null, feriado bool default false,
  previsto_min int not null,
  marcacoes timestamptz[] not null default '{}', descartadas jsonb default '[]',
  pares jsonb not null default '[]',      -- [{ini,fim,min}]
  slots jsonb,                            -- {E1:{esperado,real,desvio},S1:…,E2:…,S2:…,faltante_sugerido}
  primeira_entrada timestamptz, ultima_saida timestamptz,
  intervalo_min int, trabalhado_bruto_min int,
  trabalhado_min int null, abonado_min int default 0, saldo_min int null,   -- null se incompleto
  atraso_min int default 0, saida_antecipada_min int default 0, extra_min int default 0,
  tolerado bool default false, troca_detectada bool default false,
  status text not null check (status in ('ok','atencao','critico','incompleto','em_andamento','folga','ausencia')),
  flags text[] not null default '{}',
  explicacao jsonb not null default '[]', -- passos legíveis do "Por que este saldo?"
  hash_entrada text not null, versao_motor int not null,
  congelado bool not null default false,  -- competência fechada
  calculado_em timestamptz default now()
);
-- índices: (setor_id, data); (data) where status in ('atencao','critico','incompleto'); gin(flags)

ponto.excecao (
  id uuid pk, funcionario_id uuid, data date, tipo text not null,
  unique (funcionario_id, data, tipo),
  setor_id uuid not null, severidade text check (severidade in ('info','atencao','critica')),
  dono text check (dono in ('lider','rh')),
  status text check (status in ('aberta','resolvida','ignorada')) default 'aberta',
  auto_resolvida bool default false, detalhe jsonb,
  prazo date,                              -- data + 2 dias úteis; "atrasada" é derivada
  acao text null,                          -- 'troca_retroativa'|'nao_autorizada'|'ajustar_no_pontotel'|'conferido'|'ocorrencia'
  resolvido_por uuid, resolvido_em timestamptz, resolucao text
);

ponto.dia_sujo (funcionario_id uuid, data date, motivo text, em timestamptz default now(),
  primary key (funcionario_id, data));

ponto.auditoria (id bigserial, tabela text, registro_id text, acao text, antes jsonb, depois jsonb,
  user_id uuid, em timestamptz default now());   -- append-only; trigger genérica em troca, excecao,
                                                 -- regra, jornada_*, vinculo, ocorrencia, competencia, termo_aceite, papel_usuario
```

**Views (todas `security_invoker = true`)**

- `ponto.v_semana`, por funcionário e semana ISO:
  - previsto: Σ `previsto_min`;
  - trabalhado: Σ `trabalhado_min` não nulo;
  - `dias_pendentes`: contagem de incompletos;
  - saldo;
  - `contrato_proporcional_min` = 504 × dias com previsto > 0, onde 504 = 2520/5;
  - `acima_contrato_min = trabalhado − contrato_proporcional`;
  - `projecao_min` = trabalhado dos dias fechados + Σ previsto dos dias restantes, incluindo hoje;
  - `texto_projecao`.
- `ponto.v_divergencia_escala`, por modelo: carga da escala semanal (2600), contratual (2520) e delta (+80).
- `ponto.v_competencia_funcionario`, para a página do funcionário e o painel da diretoria:
  - saldo acumulado;
  - minutos acima do contrato;
  - nº de dias com `extra_dia`;
  - nº de flags críticas;
  - nº de `intervalo_reduzido_tolerado`.
- `ponto.v_setor_dia`, agregada por setor e dia.

As telas que passariam de 1.000 linhas leem via RPC que devolve `jsonb` agregado (`ponto.rpc_heatmap(empresa, de, ate)`, `ponto.rpc_chegadas(setor, de, ate)`).

### 4.2 Motor de cálculo

**Estrutura**

1. **`ponto.calc_dia(p jsonb) returns jsonb`**: IMMUTABLE e **pura**, sem acesso a tabelas. Entrada:
   - `data`;
   - `escala_dia` (4 horários ou folga, carga e intervalo previstos);
   - `feriado`;
   - `ocorrencia` (tipo e minutos abonados);
   - `troca` (minutos, ou null);
   - `regra`;
   - `marcacoes` (array ordenado de timestamptz vigentes);
   - `ultima_saida_dia_anterior`;
   - `agora`.

   Saída: todas as colunas de `dia` mais a lista de exceções desejadas.
2. **`ponto.calcular_dia(func uuid, data date)`**: SECURITY DEFINER, `set search_path = ''`. Monta o jsonb de entrada, chama `calc_dia` e calcula o `hash_entrada` do jsonb. O resto depende do estado:
   - se `congelado`, não faz nada;
   - se o hash e a versão do motor forem iguais, não faz nada;
   - senão, faz upsert em `dia` e sincroniza as exceções.
3. **`ponto.recalcular(func uuid null, de date, ate date)`**: limita a até 7 dias com `func` nulo ou até 62 dias com um funcionário (por causa do timeout de 8 s). Chama `calcular_dia` em loop e remove os itens correspondentes de `dia_sujo`.
4. **`ponto.materializar(de date, ate date)`**: garante uma linha em `dia` para todo par (funcionário com vínculo vigente e atribuição de jornada) × data. É o que faz a falta aparecer.
5. **Testes:** `sql/tests/ponto_calc.sql` chama `calc_dia` com jsonb literal e compara a saída esperada (`assert`/`raise exception`). Como a função é pura, o CI só precisa de um container Postgres vazio, sem Supabase. São 25 casos ou mais, todos da lista da seção 4.2.1. Também é obrigatório `sql/tests/ponto_rls.sql` (veja a seção 4.5).

**Algoritmo de `calc_dia`** (as constantes vêm de `regra`)

1. **Previsto e slots esperados**
   - `previsto = 0` se: folga na escala, feriado ou ocorrência de dia inteiro (férias, atestado, falta justificada, folga). O status passa a `folga` ou `ausencia`.
   - Senão, `previsto` = carga do dia (520).
   - `abonado = minutos_abonados` (só `abono_parcial`).
   - Slots esperados: `E1 = entrada`, `S1 = saida_intervalo`, `E2 = volta_intervalo − troca.minutos`, `S2 = saida − troca.minutos`. Sem troca, `minutos = 0`.
2. **Dedup**
   - Percorre as marcações em ordem.
   - Descarta a batida se `batida − última_mantida ≤ dedup_seg`.
   - Registra a descartada em `descartadas` e põe a flag `batida_duplicada`.
3. **Pareamento** (`n` = número de batidas mantidas)
   - `n = 0`:
     - se `previsto > 0`, dia fechado e sem ocorrência → flag `sem_marcacao`, status `critico`, trabalhado = 0, saldo = −previsto;
     - se o dia não está fechado → `em_andamento`.
   - `n` par: pares sequenciais (1,2), (3,4)… O intervalo é a **maior** lacuna entre pares; as demais lacunas viram `pausas_extras` no `explicacao`.
   - `n` ímpar:
     - status `incompleto`, `trabalhado_min = null`, `saldo_min = null`, flag `marcacao_impar`.
     - Com `n = 3`, testa a inserção do horário esperado em cada uma das 4 posições (E1, S1, E2, S2), respeitando a ordem cronológica. Escolhe a de menor `Σ|real − esperado|` e grava `slots.faltante_sugerido`.
     - Se a segunda melhor opção tiver custo até 30 min maior que a primeira, grava `faltante_sugerido = 'ambiguo'`.
     - Se o dia não está fechado (hoje), o último par fica "aberto até agora" só para a régua, e o status é `em_andamento`.
4. **Bruto**: `trabalhado_bruto` = Σ dos pares fechados. Em dia ímpar, serve só para exibição.
5. **Tolerância** (só com `n = 4` e `previsto > 0`)
   - `desvio = |real − esperado|` em E1, S1, E2 e S2.
   - Se `max(desvio) ≤ tolerancia_marcacao` e `Σ desvio ≤ tolerancia_diaria`, então `trabalhado = previsto`, `tolerado = true` e um passo explicativo vai para `explicacao`.
   - Senão, `trabalhado = trabalhado_bruto`.
   - Com `n = 2` ou `n ≥ 6`, `trabalhado = trabalhado_bruto`.
6. **Saldo e decomposição**
   - `saldo = trabalhado + abonado − previsto`.
   - Se não é tolerado: `atraso = max(0, primeira_entrada − E1)`, `saida_antecipada = max(0, S2 − ultima_saida)` e `extra = max(0, saldo)`.
   - Com `previsto = 0` e batidas presentes: `extra = trabalhado_bruto` e flag `trabalho_em_folga`.
7. **Detecção reversa** (sem troca vigente, dia fechado, `n = 4`, `previsto > 0`). Calcula:
   - `reducao_intervalo = intervalo_previsto − intervalo_real`, que deve ficar entre 10 e 25 (intervalo de 55 a 70);
   - `antecipacao = S2 − ultima_saida`, que deve ficar entre 10 e 30;
   - `|trabalhado_bruto − previsto|`, que deve ser ≤ `tolerancia_diaria`.

   Se as três condições valem:
   - flag `troca_sem_aprovacao`, `troca_detectada = true`;
   - essa flag **suprime** `saida_antecipada` e `atraso` naquele dia, para não gerar pendência dupla.
8. **Troca não usada**: com troca vigente, se `ultima_saida ≥ saida_original − 5` e o intervalo for ≥ `intervalo_previsto − 5`, a flag é `troca_nao_usada` (informativa).
9. **Flags**

   | flag | condição | severidade | exceção? (dono) |
   |---|---|---|---|
   | `marcacao_impar` | n ímpar, dia fechado | crítica | sim (RH; o líder vê e comenta) |
   | `sem_marcacao` | n = 0, previsto > 0, sem ocorrência, fechado | crítica | sim (RH) |
   | `intervalo_curto` | intervalo < 60 − 5 = **< 55** e trabalhado bruto > 360 | crítica | sim (RH) |
   | `intervalo_reduzido_tolerado` | 55 ≤ intervalo < 60 | info; atenção se ≥ 3 na competência | não (aparece no painel da diretoria) |
   | `intervalo_longo` | intervalo > 120 | atenção | não |
   | `sem_intervalo` | 1 par só, com mais de 360 min | crítica | sim (RH) |
   | `interjornada_curta` | primeira_entrada − ultima_saida_dia_anterior < 660 | crítica | sim (RH) |
   | `jornada_acima_10h` | trabalhado_bruto > 600 | crítica | sim (RH) |
   | `extra_dia` | extra > 0 e não tolerado | info | não (conta habitualidade) |
   | `atraso` | atraso > tolerância_marcacao | atenção | só se > 30 (líder) |
   | `saida_antecipada` | saída antecipada > tolerância, sem troca e sem detecção | atenção | só se > 30 (líder) |
   | `troca_sem_aprovacao` | passo 7 | atenção | sim (líder) |
   | `troca_nao_usada` | passo 8 | info | não |
   | `trabalho_em_folga` | previsto = 0 e n > 0 | atenção | sim (RH) |
   | `batida_duplicada` | dedup aplicado | info; vira exceção RH se mudou a paridade | condicional |
   | `marcacao_ajustada` | alguma batida com `ajustada` | info | não |

   O status do dia é a pior severidade presente (`critico` > `atencao` > `ok`), sem sobrescrever `incompleto`, `em_andamento`, `folga` ou `ausencia`, que têm precedência.
10. **Explicação**: um array de passos em português, por exemplo:
    - "Previsto 8h40 (escala Padrão, quarta)";
    - "Troca aprovada −20 min: volta 12:30, saída 17:10";
    - "Desvios 3+2+0+4 = 9 ≤ 10 → variação desprezada (art. 58 §1º)";
    - "Saldo 0".
11. **Sincronização de exceções** (em `calcular_dia`, nunca em `calc_dia`):
    - condição presente e sem linha → insere `aberta` com `prazo = data + 2 dias úteis`;
    - condição presente e linha existente → atualiza só `detalhe`;
    - condição ausente e linha `aberta` → `resolvida`, `auto_resolvida = true`, resolução "condição desapareceu";
    - condição ausente e linha resolvida ou ignorada por humano → não mexe.

**Gatilhos de recálculo**

- **Sync**: recalcula na hora os (funcionário, data) tocados e, em seguida, drena `dia_sujo` (no máximo 200 por execução).
- **RPCs de troca, ocorrência, feriado, jornada e regra**: marcam `dia_sujo` para o período afetado, limitado a [início da competência aberta, hoje]. Se forem até 140 dias-funcionário, recalculam inline; senão, o sync drena.
- **Noturno**: `materializar(hoje − 40, hoje − 1)` mais `recalcular` em lotes semanais.
- **Subir `versao_motor`**: marca sujos todos os dias das competências abertas; o noturno e os syncs drenam.
- **Fechar a competência**: marca `congelado = true` nos dias do período. Reabrir é só para o RH, com motivo, e fica auditado.

#### 4.2.1 Casos de teste obrigatórios (`calc_dia`)

1. Dia perfeito, 4 batidas exatas → saldo 0, ok.
2. Atraso de 4 min → tolerado, saldo 0.
3. Atraso de 6 min → bruto, saldo −6, flag `atraso`.
4. 07:25 e 17:35 → Σ 10 → tolerado, saldo 0.
5. 07:24 e 17:35 → desvio 6 > 5 → bruto, saldo +11, flag `extra_dia`.
6. Desvios 3+3+3+3 = 12 → bruto.
7. Troca aprovada com 07:30, 11:30, 12:30 e 17:10 → ok, saldo 0.
8. Troca aprovada com volta às 12:28 → intervalo 58 → tolerado, mais a flag informativa `intervalo_reduzido_tolerado`, sem crítico.
9. Sem troca, com 07:30, 11:30, 12:30 e 17:10 → `troca_sem_aprovacao`, sem `saida_antecipada`.
10. Sem troca, saída às 17:00 com intervalo de 80 → `saida_antecipada` de 30, sem detecção (a carga não bate).
11. Troca aprovada, mas o dia foi normal (12:50/17:30) → `troca_nao_usada`, saldo 0.
12. Batidas 11:30, 12:50 e 17:30 → incompleto, faltante sugerido E1, trabalhado nulo.
13. Batidas 07:30, 11:30 e 17:30 → incompleto, faltante sugerido E2 (custo 0 contra 80 de S1, não ambíguo).
13b. Batidas 07:30, 12:10 e 17:30 → incompleto, `faltante_sugerido = 'ambiguo'` (S1 e E2 com custos próximos).
14. Duplicata no PIN (07:30:10 e 07:31:00) → dedup, 4 mantidas, ok.
15. Intervalo de 50 min → `intervalo_curto`, crítico.
16. Intervalo de 130 min → `intervalo_longo`.
17. 1 par de 07:30 a 16:00 → `sem_intervalo`, crítico.
18. Saída às 01:30 do dia seguinte → pertence a D (virada às 04:00); `jornada_acima_10h`; interjornada de D+1 curta.
19. Feriado sem batida → folga, saldo 0.
20. Feriado com batidas → `trabalho_em_folga`, extra = bruto.
21. Férias → ausência.
22. Abono parcial de 120 → saldo considera o abono.
23. Dia útil sem batida e fechado → `sem_marcacao`.
24. Hoje às 10:00 com 1 batida → `em_andamento`, sem exceção.
25. Seis batidas com pausa de café → bruto, maior lacuna = intervalo.
26. Jornada de 10h05 → `jornada_acima_10h`.

### 4.3 Sync com o Pontotel

- **Rota:** `POST /api/ponto/cron/sync?modo=dia|noite`.
  - Bearer `CRON_SECRET`, **fail-closed** (secret ausente no ambiente → 500; header errado → 401).
  - Usa `comCronRun('ponto-sync-NOVA')` e `comCronRun('ponto-sync-CASTRO')` em sequência, com trava: se há um run aberto, pula.
  - É **síncrona**: só responde ao terminar, com `{lidas, novas, versoes, desconsideradas, orfas, dias_recalculados, duracao_ms}`.
  - O workflow faz `curl --fail-with-body --max-time 240`. Nada de fire-and-forget.
- **Token OAuth:** cache em memória por empresa, renovado com 5 min de folga. Um 401 renova uma vez.
- **Janela:** `modo=dia` relê de D−3 a hoje; `modo=noite` relê de D−40 a hoje. Não há cursor. A "idade do dado" vem de `cron_runs`.
- **Para cada marcação**, normaliza o payload (ordena chaves e remove campos voláteis) e calcula `hash`:
  - não existe → `versao = 1`;
  - existe com o mesmo hash → ignora;
  - existe com hash diferente → `versao + 1`, com `ajustada` e `desconsiderada` vindas do payload;
  - em seguida resolve `funcionario_id` pelo `vinculo` vigente em `data_ref`. Se não resolver, fica `null` e gera a exceção `orfa_sem_vinculo` (RH), com chave por (empregado, data).
- **Marcação que sumiu:** só se a janela foi lida **inteira** (todas as páginas 2xx e total conferido) e uma marcação vigente da janela não veio. Nesse caso, insere uma versão `desconsiderada = true` com o motivo `sumiu_da_api`.
- **Erros:** 429 ou 5xx têm backoff de 3 tentativas e o run falha. Run falho não toca em marcações já gravadas nem recalcula.
- **Pós-import:**
  - `calcular_dia` dos pares tocados;
  - drena `dia_sujo` (até 200);
  - no modo noite, também `materializar(D−40, D−1)` e recálculo em lotes de 7 dias;
  - no modo noite, também atualiza vínculos sugeridos (lista empregados da API) para a tela de Vínculos.
- **Agenda (Actions, UTC):**
  - dias úteis: `7,22,37,52 10-21 * * 1-5` (07:07–18:52 BRT), modo dia;
  - sábado: `7,37 10-16 * * 6`, modo dia;
  - noturno: `50 8 * * *` (05:50 BRT), modo noite, fora do bloco pesado do Omie das 02 às 05 BRT.
- **"Atualizar agora":** `POST /api/ponto/sync-agora`.
  - Autentica o JWT do usuário no servidor e exige papel `rh` ou líder.
  - Recusa se o último run começou há menos de 3 min.
  - Chama a mesma função do cron, com modo dia.
  - Fora a rota de cron, **nenhuma rota `/api/ponto/*` usa service role para ler dados de usuário**.
- **AFD (contingência):**
  - upload na tela de Saúde (RH);
  - o parser lê o **registro tipo 7** (REP-P), com CPF, data/hora com minuto, coletor e flag online/offline;
  - `chave_origem = 'AFD:'||cnpj||':'||nsr`;
  - o funcionário é resolvido pelo CPF do vínculo;
  - se já existe marcação da API para o mesmo funcionário no mesmo minuto truncado, a linha AFD entra como `desconsiderada` com o motivo `substituida_api`;
  - **se a credencial da API atrasar, a Fase 1 começa por AFD** e a API vira um incremento.
- **Saúde:** o último run OK há mais de 45 min em horário comercial gera uma faixa vermelha. Também aparecem os runs das últimas 24h, as órfãs e as divergências de dedup.

### 4.4 Fluxo da troca

**Premissas**
- O previsto do dia não muda (520).
- O intervalo alvo é ≥ 60.
- A troca só pode ser concedida se existir um `termo_aceite` do funcionário. Sem ele, o botão fica "Termo pendente — RH", e o RH pode anexar o termo ali mesmo.

**Estados gravados:** `aprovada → revogada | cancelada`. `expirada` é derivada. Não há `solicitada`: o funcionário não tem login, o pedido é verbal e o líder concede numa ação só.

| Ação | Quem | RPC | Efeito |
|---|---|---|---|
| Conceder (pontual, recorrente ou período) | líder do setor do funcionário na data, ou RH | `ponto.troca_conceder(func, tipo, vigencia, isodows, minutos, motivo)` | valida termo, não sobreposição com outra aprovada, competência aberta e "não a si mesmo"; status `aprovada`, `origem='pedido'` (ou `'rh'`); marca sujos e recalcula |
| Aprovar retroativa | líder ou RH, a partir da exceção `troca_sem_aprovacao` | `ponto.excecao_decidir_troca(excecao_id, 'aprovar', motivo)` | cria troca pontual `aprovada`, `origem='retroativa'`, `excecao_id`; recalcula o dia; a exceção se auto-resolve com `acao='troca_retroativa'` |
| Não autorizar | líder ou RH | `ponto.excecao_decidir_troca(excecao_id, 'nao_autorizar', motivo)` | resolve a exceção com `acao='nao_autorizada'`; o dia mantém saída antecipada e saldo real; gera item informativo ao RH "tratar no Pontotel (desconto/advertência a critério)" |
| Revogar | líder ou RH | `ponto.troca_revogar(id, a_partir date >= hoje, motivo)` | `revogada`, `revogada_a_partir`; o passado continua aprovado |
| Cancelar (antes de começar) | líder ou RH | `ponto.troca_cancelar(id, motivo)` | só se `lower(vigencia) > hoje` |

**Regras**
- **Retroatividade:** livre dentro da competência aberta. Com a competência fechada, só o RH, com motivo, e exige reabrir (auditado).
- **Auto-concessão proibida:** a RPC mapeia `auth.uid()` → funcionário via RH. Troca de quem é líder ou RH só pode ser concedida por outro RH ou pela diretoria. É a **única** escrita da diretoria.
- **Sobreposição:** não pode haver duas trocas aprovadas para o mesmo funcionário e o mesmo dia. A RPC valida expandindo os dias da vigência ∩ `isodows`.
- **Notificação:** um badge no menu com o contador de exceções abertas cujo dono é o usuário, mais a tela Pendências. Sem e-mail, push ou WhatsApp na fase 2.
- **Auditoria:** cada RPC grava em `ponto.auditoria` (via trigger) e o motivo é obrigatório em todas.

### 4.5 Perfis e RLS

| Perfil | Origem | Lê | Escreve (só via RPC) |
|---|---|---|---|
| `rh` | `ponto.papel_usuario` | tudo, incluindo `marcacao`, `vinculo` (CPF) e `auditoria` | tudo: regra, jornada, feriado, ocorrência, vínculo, termo, competência, trocas, exceções, recalcular, AFD |
| `diretoria` | `ponto.papel_usuario` | `dia`, `excecao`, `troca`, `ocorrencia` e views (as duas empresas); TV | conceder troca só para quem é líder ou RH |
| `lider` | vínculo setor→líder já existente no portal | `dia`, `excecao`, `troca` e `ocorrencia` onde `setor_id ∈ setores_liderados()` | trocas e exceções com dono líder do próprio setor; comentar exceções de RH do setor |
| funcionário | — | nada | nada |

A visibilidade das telas no menu continua no sistema de permissões do portal. O **escopo de dados** é só da RLS.

**Helpers**
- `ponto.papel()` e `ponto.setores_liderados() returns uuid[]` são `stable security definer set search_path = ''`.
- Nas policies, use sempre a forma `(select ponto.papel())`, que é avaliada uma vez (initplan).

**Policies**
- SELECT em `dia`, `excecao`, `troca` e `ocorrencia`: `(select ponto.papel()) in ('rh','diretoria') or setor_id = any((select ponto.setores_liderados()))`. `ocorrencia` recebe `setor_id` como snapshot.
- SELECT em `marcacao`, `vinculo`, `auditoria`, `regra`, `papel_usuario` e `competencia`: só `rh`. Exceção: `regra`, `feriado` e `competencia` são legíveis por todos os autenticados do módulo, porque são necessárias para o banner e as telas.
- **Nenhuma** policy de INSERT, UPDATE ou DELETE para `authenticated`.
- RPCs:
  - `security definer`, `set search_path = ''`;
  - checagem de papel na primeira linha;
  - `revoke execute … from public, anon`;
  - `grant` para `authenticated` só nas RPCs de usuário;
  - as funções de sync, `materializar` e recálculo em massa só para `service_role`.
- As views do schema `ponto` têm `security_invoker = true`. O schema é exposto no PostgREST com `grant usage` e `select` só onde há policy.

**Teste obrigatório** (`sql/tests/ponto_rls.sql`): com `set local role authenticated` e `set local request.jwt.claims` para 4 usuários (RH, diretoria, líder A e líder B), verificar contagens em `dia`, `v_semana`, `excecao` e `marcacao`. O líder A vê 0 linhas do setor B e 0 linhas de `marcacao`/`vinculo`. Também chama cada RPC de escrita como líder de outro setor e espera erro.

### 4.6 Telas por fase

Regras visuais gerais:
- todo número escrito junto da marca (sem depender de hover);
- fonte grande nos KPIs;
- banner fixo "Escala soma 43h20/semana · contrato 42h · +1h20 por pessoa" enquanto `delta ≠ 0`;
- carimbo "dados de HH:MM (há X min) · Atualizar agora";
- gráficos em SVG próprio ou na lib que o portal já usa;
- CSS transitions (300 ms) quando os dados mudam.

**Fase 1**
1. **Hoje** (`/ponto`; RH, diretoria e líder no próprio setor):
   - 4 KPIs: Dentro agora X/Y, No almoço, Já saíram e **Sem batida até 07:45**.
   - Régua do dia por setor:
     - faixa de 06:00 a 19:00;
     - escala-sombra tracejada;
     - blocos verdes;
     - roxo nos 20 min trocados;
     - vermelho para par aberto ou ímpar;
     - linha "agora" no cliente;
     - horário escrito nas pontas de cada bloco.
   - Curva "pessoas dentro" (área em degraus), com rótulo no pico e no vale do almoço.
   - Refetch a cada 60 s.
2. **Semana** (`/ponto/semana`):
   - uma linha por funcionário, com uma barra-bala horizontal: trabalhado, marcador em 42h (contrato) e marcador em 43h20 (escala), números escritos;
   - 5 células por dia com o saldo do dia (cor divergente e número);
   - selo "N pendentes" quando há dias ímpares;
   - texto de projeção com as duas referências;
   - card de equipe no topo: trabalhado × previsto × contrato.
3. **Gaveta do Dia** (clique em qualquer dia, em qualquer tela):
   - régua do dia;
   - tabela de slots (esperado, real, desvio);
   - batidas descartadas;
   - **"Por que este saldo?"** (`explicacao`).
4. **Saúde e Configuração** (RH):
   - runs, idade do dado e órfãs;
   - Vínculos (sugestão por CPF, depois por nome sem acento; RH confirma);
   - editor de jornada com total semanal ao vivo e alerta de divergência;
   - regra com vigência e data de conferência com o Pontotel;
   - feriados e ocorrências;
   - "Recalcular período" em lotes;
   - upload de AFD.

**Fase 2**

5. **Pendências** (líder e RH):
   - agrupada por severidade e por dia;
   - cartão com mini-régua, explicação em uma linha e botões grandes (Aprovar retroativa / Não autorizar / Conferido / Registrar ocorrência / Ajustar no Pontotel, que abre um checklist);
   - prazo como barra, destacada quando atrasada;
   - estado vazio "Tudo em dia no setor";
   - badge no menu.
6. **Trocas**: lista, criação (pontual, recorrente ou período), revogação, termos.
7. **Competência** (RH): fechar e reabrir, mais o relatório de conciliação. Para cada funcionário, o total do portal ao lado do total do espelho Pontotel (lançado à mão ou via CSV na Fase 2) e a diferença.

**Fase 3**

8. **Mês / heatmap**: funcionário × dia, cor divergente pelo saldo, **número na célula** e ícone nas críticas, com totais na linha e na coluna. Lê via `rpc_heatmap`.
9. **Setores**:
   - **dot plot de chegada**: um ponto por entrada no mês, empilhado por minuto, eixo de 07:00 a 08:00, linha em 07:30, faixa de tolerância sombreada, mediana anotada e "% dentro da tolerância" escrito;
   - ranking de pontualidade em barras com valor.
10. **Diretoria / Risco CLT**:
    - contadores grandes por flag crítica na competência, comparados à anterior;
    - "horas acima do contrato" acumuladas por empresa e por pessoa (potencial HE, com nota "validar com o contador");
    - dias com extra por pessoa (habitualidade);
    - reincidência de `intervalo_reduzido_tolerado`;
    - CSS de impressão para reunião.
11. **Funcionário**: anel duplo (externo = trabalhado/escala, interno = trabalhado/contrato, números no centro), régua da semana com 5 faixas, linha do saldo acumulado da competência, trocas e ocorrências.
12. **Modo TV** (`/ponto/tv`): usuário normal com papel `diretoria`, logado no navegador da TV. Rotação de 20 s entre KPIs, régua por setor e cards de setor. **Sem saldo individual.** Refetch a cada 60 s.

**Fase 4 (opcional)**: tudo o que está listado na seção 3.4.

### 4.7 Fases e critérios de aceite

**Fase 0**: como na seção 4.0.

**Fase 1: dados, motor e primeiro valor**

Conteúdo:
- migrations (`schema`, RLS, helpers, views com invoker);
- vínculos;
- sync (rota, workflows e "Atualizar agora");
- AFD se a API atrasar;
- `calc_dia`, `calcular_dia`, `recalcular`, `materializar`;
- ocorrência mínima;
- telas Hoje, Semana, gaveta do Dia e Saúde/Config.

Aceite:
- Duas execuções seguidas do sync → 0 linhas novas.
- Uma marcação ajustada no Pontotel → `versao = 2` e o dia recalculado.
- Um deploy no meio do sync → o run seguinte completa sem duplicar nada.
- Zero órfãs após o mapeamento.
- Os 27 casos de `ponto_calc.sql` verdes no CI.
- `ponto_rls.sql` verde: o líder A não vê o setor B e não vê `marcacao`.
- `v_divergencia_escala` retorna `2600 / 2520 / +80`, e o banner aparece.
- Um dia útil sem batida de alguém sem ocorrência aparece como `sem_marcacao` no dia seguinte.
- **2 semanas de 3 funcionários batem com o espelho do Pontotel ao minuto.** Toda diferença é explicada e corrigida (regra ou motor).
- Hoje e Semana carregam em menos de 1 s e mostram a idade do dado.

**Fase 2: trocas e gestão por exceção**

Conteúdo: termo, RPCs de troca, detecção reversa, Pendências, badge, Trocas, Competência (fechar/reabrir/conciliar).

Aceite:
- Troca aprovada faz o dia 07:30/11:30/12:30/17:10 ficar `ok`, saldo 0.
- O mesmo dia sem troca gera pendência para o líder no primeiro sync após D+1 (ou no noturno).
- "Aprovar retroativa" resolve a exceção sozinha.
- "Não autorizar" mantém o saldo real.
- Sem termo não há concessão.
- O líder não concede a si mesmo.
- Com a competência fechada, só o RH altera, e só reabrindo.
- Toda ação aparece em `auditoria`.
- A inbox de um setor de teste tem menos de 10 itens por semana (prova de que atraso ≤ 30 não vira pendência).
- 1 competência inteira conciliada com o Pontotel com diferença 0 ou explicada.

**Fase 3: camada gerencial "uau"**

Conteúdo: Mês/heatmap, Setores (dot plot e ranking), Diretoria/Risco CLT, Funcionário (anel duplo), Modo TV.

Aceite:
- Todos os valores visíveis sem hover.
- Heatmap de 3 meses carrega em menos de 1,5 s sem truncar em 1.000 linhas.
- A TV roda um dia inteiro sem recarregar à mão.
- Nenhuma tela expõe CPF.
- O chefe consegue responder sem ajuda, em menos de 10 s cada: "quem mais atrasou no mês", "quanto passamos do contrato" e "quantas trocas não autorizadas".

**Fase 4**: opcional (seção 3.4), só depois de 1 competência fechada com conciliação zero.

### 4.8 Riscos remanescentes

| risco | mitigação |
|---|---|
| Duas verdades sobre a folha | O portal se rotula como "análise gerencial; a folha é a do Pontotel". `regra` espelha o Pontotel, com `conferido_pontotel_em`. Conciliação mensal obrigatória. Ocorrência e abono mostram "registre também no Pontotel". |
| 43h20 × 42h sem decisão | Banner permanente e card de "horas acima do contrato" na tela da diretoria. É item da Fase 0. |
| Falso positivo na detecção reversa | Faixas da seção 4.2, passo 7. O líder decide. Revisar os limiares após 4 semanas, usando a taxa de "não autorizar". |
| Actions atrasando ou descartando runs | Releitura de janela, idade do dado visível, "Atualizar agora" e alerta de mais de 45 min. |
| Timeout de 8 s e limite de 1.000 linhas | Recálculo em lotes e RPCs agregadas. |
| Mantenedor sem tempo | Função pura com testes literais, zero libs novas, zero Realtime, zero fila externa, 2 workflows (dia e noite). |
