# Boletins das fábricas — análise e plano (01/12/2026)

## 1. O que veio no zip

`Downloads/BOLETIM INFORMATIVO PRODUTO-20261201T135843Z-1-001.zip` (16,7 MB) = a pasta do Google Drive onde o pós-vendas guarda os boletins da **Mahindra**:

- **70 PDFs + 1 .docx + 1 .xlsx de formulário** (BPV 014_21) + a planilha **`Boletim Informativo.xlsx`** (índice feito à mão: NOME, DATA, ÁREA AFETADA, MODELO, link do Drive).
- Período: **fev/2020 a mar/2024**. Nada de 2025–2026 — ou a fábrica parou de mandar por essa via, ou ninguém arquivou desde então (perguntar).
- Três séries:
  - **BG** (Boletim de Garantia) — 3 arquivos, 2020. Política/prazo de garantia e uma **campanha de campo obrigatória** (BG 001 Intercooler: a fábrica manda as peças e a concessionária é obrigada a aplicar em todos os tratores).
  - **BS** (Boletim de Serviço) — 3 arquivos, 2020 (custos de revisão, bomba hidráulica, fusíveis).
  - **BPV** (Boletim Informativo de Pós-Vendas) — 61 arquivos, numeração `NNN/AA` reiniciada todo ano.
- **Sobras**: 3 duplicados (`BPV 015_21` ×2, `BPV019_21` ×2, BPV 020 em .docx e .pdf), um "Anexo" do BPV 012_22, `Faixa.pdf` e `Manutenção e óleos 2025.pdf` (só imagem, sem texto — precisa OCR).
- Erros na planilha: BPV 005_23 com data 2024, BPV 007_23 com data 2022, BPV 021_23 com data 2021 → **a data confiável é a do cabeçalho do PDF**, não a da planilha.

### Formato do boletim (igual em quase todos — dá para ler automático)

```
BOLETIM INFORMATIVO DE PÓS-VENDAS
Data: 02 de junho de 2022            BPV 009/22
Referência: Alteração dos valores de mão de obra e deslocamento em garantias
Área afetada: Serviços, Garantias e Peças
MODELO: todos os tratores comercializados…
DESCRIÇÃO: …
Pós-vendas Mahindra do Brasil · (51) 3191-2020 · posvenda@mahindrabrazil.com
```

69 de 70 PDFs têm texto extraível (pypdf). Só o "Manutenção e óleos 2025" é imagem.

### O que tem dentro (por tipo de ação para a Nova)

| Tipo | Exemplos | O que exige da Nova |
|---|---|---|
| **Campanha / retrofit por chassi** | BG 001 Intercooler, BPV 001/20 abraçadeira (até `MDI09553EL0001069`), BPV 017/21 reaperto eixo 6065/6075 (chassis `< MDI07502TM0001744`, "em campo o mais breve possível"), BPV 004/22 cooling linha S (final `N0001992`), BPV 011/21 pesos 8000S | Achar **quais tratores vendidos por nós** estão na faixa e fazer o serviço (OS) |
| **Procedimento técnico** | limpeza EGR, nível de óleo, consumo de diesel/óleo, adição de óleo 6065/6075, alarme de manutenção 6000, painel 6000, lubrificação bomba tandem | Técnicos lerem; vira consulta na OS/revisão |
| **Regra de garantia** | política e prazo, envio de peças à fábrica (sala de guarda — é a origem da nossa "Guarda de peças"), NF de remessa em garantia, certificado de garantia, formulário de SG, **valores de M.O. e deslocamento** (BPV 009/22) | Mudar processo/valores no portal (Garantias, taxa da montadora) |
| **Mudança de peça / intercambialidade** | filtro hidráulico 2025, direção hidráulica 2025, embreagem a cabo linha S, rodas 6075E, filtro 86-110P | Peças: código novo × antigo, estoque |
| **Campanha comercial de peças (com validade)** | BPV 013/22 e 014/22 filtros de sucção (preço por quantidade, até 23/01/23), BPV 017/23 desconto itens Perkins | Peças: comprar no prazo |
| **Comunicado** | inventário anual, novo colaborador, treinamentos Rise Academy, aditivos homologados, cabines não originais | Ciência das áreas |

Ponto principal: **o próprio BPV 009/21 ("Quadro Informativo e Arquivamento BPV") obriga a concessionária a divulgar e arquivar os boletins** — hoje isso é uma pasta do Drive + planilha manual, sem saber quem leu nem se a campanha foi feita.

## 2. Objetivo do módulo

1. **Arquivo único e pesquisável** de boletins de **qualquer fábrica** (Mahindra primeiro; Kuhn, Marchesan, Ventura, Casale… depois).
2. **Leitura automática** ao subir o PDF (número, data, referência, área, modelos, faixa de chassi, peças citadas, validade, se exige ação).
3. **Quem precisa saber fica sabendo** (por área afetada) e o portal registra a **ciência**.
4. **Campanha de campo vira lista de tratores afetados** (cruzando com `tratores` = controle de revisões) e acompanha até cada um ser feito por OS.
5. O boletim **aparece onde a pessoa trabalha**: na OS/ficha do trator (pelo modelo/chassi), na garantia, na peça.

## 3. Plano em entregas

### Entrega 1 — Arquivo + leitura automática + importar o zip
- **Banco** (`sql/boletins-fabrica.sql`):
  - `boletins` (id, `fabrica` texto — Mahindra/Kuhn/…, `serie` BPV|BG|BS|outro, `numero` "009/22", `data_emissao`, `referencia`, `areas` text[], `modelos` text[] (normalizados: 2025, 5050, 6060, 6065, 6075, 6075E, 8000S, 9500S, 86-110P, 6675F…), `modelos_texto` (como veio), `tipo` campanha|procedimento|garantia|peca|comercial|comunicado, `exige_acao` bool, `validade_ate`, `chassi_regra` jsonb (ex. `{ate:"MDI07502TM0001744"}` ou `{depois_final:"N0001992"}`), `pecas` text[], `resumo` (IA), `texto` (extraído, p/ busca), `arquivo_path` (bucket **privado** `boletins`), `anexos` (docx/xlsx/anexos), `substitui_id` (boletim complementar/revisão), `status` rascunho|publicado|arquivado, criado_por…). UNIQUE (fabrica, serie, numero). RLS só leitura para logados, escrita via API.
  - Busca: tsvector `simple` sem acento (igual à base de conhecimento).
- **Leitura**: lib pura `lib/boletins/extrair.ts` (regex do cabeçalho: Data por extenso, `BPV NNN/AA`, Referência, Área afetada, MODELO; chassi `MDI\w{14}` + "até/inferiores/a partir/após"; códigos de peça `RP-…`, `E00…`, `EL0…`; "validade … até"; palavras de obrigação) + IA (`chamarIA`, json) só para `tipo`, `resumo` e o que a regex não pegou. Tudo vira **rascunho para conferir** — nada publica sem humano (mesma regra da base de conhecimento).
- **Tela `/boletins`** (padrão de telas: faixa com abas Chrome, "Como ler"): Lista com filtros (fábrica, série, ano, tipo, área, modelo, "exige ação", "campanha vigente"), busca no texto, visualizador do PDF (`VisualizadorDocumento`), **Subir boletim** (arrasta PDF → prévia preenchida → conferir → publicar).
- **Importação do zip** por script (`scripts/boletins-importar-zip.ts --gravar`): sobe os 70 PDFs, usa a planilha só como apoio, junta duplicados, guarda os anexos no boletim certo, marca o "Manutenção e óleos 2025" para conferir à mão.
- Permissão: módulo `boletins` (grupo Serviços/Pós-Vendas); ações `publicar` e `campanhas`. Ver = quem tem o módulo, POS, Garantias ou Peças.

### Entrega 2 — Ciência por área
- Ao publicar, avisa no sino quem é das áreas marcadas (mapa área do boletim → categoria/módulo do portal: Serviços/Pós-Vendas → POS; Garantias → garantias; Peças → PPV; Vendas/Marketing → Comercial).
- Botão "Li e entendi" (`boletins_ciencia`), painel "quem leu / falta ler" por boletim. Opcional: virar artigo da base de conhecimento / etapa de trilha de treinamento quando é procedimento técnico.

### Entrega 3 — Campanha de campo → tratores afetados
- Para boletim com `exige_acao` + modelo/faixa de chassi: lista os tratores da Nova (`tratores`: chassi, modelo, cliente, cidade, entrega) que caem na regra. Comparação de chassi pelo **número sequencial do final** dentro do mesmo prefixo (`MDI07502TM` + `0001744`); quando o cadastro tem chassi incompleto, usa o final de 7 (como a busca tolerante dos cheques) e marca "conferir".
- Tabela `boletins_campanha_tratores` (boletim × chassi: pendente | agendado | feito (OS nº) | não se aplica (motivo) | cliente não localizado). Botão "Abrir OS" já com o texto do boletim; OS concluída com o boletim vinculado marca "feito".
- Na **ficha do trator / OS / janela da máquina dos Feedbacks**: selo "1 campanha pendente" para o chassi.

### Entrega 4 — Boletim onde se trabalha
- OS do POS: "Boletins deste modelo" (procedimentos do modelo da OS).
- Garantias: boletins de garantia vigentes (ex.: valores de M.O./km) ao lado da taxa da montadora.
- Peças: código citado em boletim de troca/campanha mostra o aviso na busca do PPV/Orçamento; campanha comercial com validade aparece em Peças até vencer.
- Tratorilson interno pode responder "tem boletim sobre borra no motor?" pela busca.

### Depois (se fizer sentido)
- Caixa de e-mail: boletim que chega por e-mail da fábrica (posvenda@mahindrabrazil.com) entra sozinho como rascunho (reaproveitar a leitura da caixa do financeiro/empresa).
- Outras fábricas com formato próprio (a IA cobre o que a regex não pega).

## 4. Riscos / cuidados
- **Faixa de chassi** é texto livre ("até", "inferiores a", "após o final …N0001992", "produzidos a partir de 08/02/2022") → sempre conferência humana antes de gerar a lista de tratores.
- `tratores` tem chassi digitado de jeitos diferentes e só cobre o que a Nova vendeu/revisa — trator que veio de outra concessionária não aparece.
- Arquivo é da fábrica (pode ter preço/condições comerciais) → bucket privado, link assinado.

## 5. Decisões (01/12/2026)
1. Fábricas = as marcas do **catálogo** (`catalogo_modelos.marca`: Mahindra, KUHN, Tatu Marchesan, Ventura, Valtra).
2. Fica no grupo **Serviços** (guia "Boletins" na faixa azul).
3. Os boletins existem **só no zip** (nada de 2024–2026 em outro lugar).
4. Campanha de campo **só lista os tratores** (o cliente não é avisado).
5. Quem confere e publica = **José Ortiz** (ação `boletins:publicar`; ele é Dev, já pode).

## 6. O que foi feito (01/12/2026 — entregas 1 e 3)
- Banco: `sql/boletins-fabrica.sql` (APLICADA 01/12) — `boletins`, `boletins_tratores`, bucket privado `boletins`.
- Regras puras `src/lib/boletins/regras.ts` (15 testes): número/data/referência/área/modelos/chassi de corte/peças/validade/tipo; testada contra os 70 PDFs do zip.
- Servidor `src/lib/boletins/server.ts` (PDF → texto pelo pdfjs, resumo e "o que fazer" pela IA, aviso no sino a quem publica), rotas `/api/boletins` (lista, campanhas, subir), `/[id]` (ler, editar, publicar, arquivar), `/[id]/arquivo` (PDF e anexos), `/[id]/tratores` (lista da campanha e marcar feito/não se aplica).
- Tela `/boletins` (abas Boletins · Campanhas de campo · Para conferir; janela com o PDF, edição e tratores; celular em cartões e janela em tela cheia).
- Quem vê: módulo `boletins` ou POS/Garantias/Revisões/Peças/Gestão PV (`src/lib/boletins/acesso.ts`).
- Importação: `npx tsx --env-file=.env.local scripts/boletins-importar-zip.ts --pasta="<pasta do zip>" --gravar` → 66 rascunhos (BG 001/20 "Política de garantia" entra como "BG 001/20 (2)"; duplicados viram anexo; "Faixa" e "Manutenção e óleos 2025" sem número).
- Falta: entrega 2 (ciência por área) e 4 (boletim dentro da OS/garantia/peça).
