-- Inventário em DUPLA (inventário anual de peças): um conta na prateleira, outro digita no notebook.
-- A dupla conta pelo depósito e grava ONDE achou cada peça (a locação sai corrigida).
-- Só acrescenta colunas; sem ela o modo dupla avisa e o inventário comum segue igual.
-- Rodar no SQL Editor do Supabase.

alter table public.inv_rodada_itens
  -- locação cadastrada na abertura (#PRATELEIRA/#ANDAR/#CAIXA): {prat, andar, caixa}
  add column if not exists locacao_cadastro jsonb,
  -- onde a dupla achou a peça: [{prat, andar, caixa, qtd, por, em}]; qtd_contada = soma
  add column if not exists locais_achados jsonb,
  -- contagem cega: 1ª contagem quando a diferença foi alta e pediram para contar de novo
  add column if not exists qtd_contagem1 numeric,
  -- peça achada no depósito que não estava na lista
  add column if not exists incluido_na_contagem boolean not null default false,
  -- locação gravada na Omie com o local achado
  add column if not exists locacao_aplicada_em timestamptz,
  add column if not exists locacao_erro text;

notify pgrst, 'reload schema';
