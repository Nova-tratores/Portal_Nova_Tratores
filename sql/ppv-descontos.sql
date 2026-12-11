-- =============================================================================
-- DESCONTO COM MOTIVO NO PPV / OS (11/12/2026) — plano em docs/ppv-preco-motivo-plano.md
--
-- ppv_descontos: o desconto do pedido, UM por PPV, com motivo. É a fonte da verdade:
--   * cortesias = peças dadas ([{codigo, quantidade}]) → o valor delas vira desconto;
--   * valor (R$) e percentual (% sobre o pedido) somam junto;
--   * o portal reparte o total entre as peças (proporcional ao valor) e manda à Omie
--     como desconto de cada item — nenhuma peça vai a zero (a Omie/SEFAZ recusam).
--   pedidos.desconto_percentual continua sendo gravado (calculado daqui) para o que já
--   lê essa coluna (valor do PPV, da OS, conferência com a Omie, relatórios).
--
-- ppv_itens_preco_ajuste: peça com o PREÇO trocado para baixo da tabela (ou do custo),
--   com o motivo. Preço de volta na tabela apaga a linha.
--
-- O histórico de cada mudança fica no logs_ppv e no audit_log.
-- Rodar UMA vez no SQL Editor. Idempotente.
-- =============================================================================

CREATE TABLE IF NOT EXISTS ppv_descontos (
  id_ppv      text PRIMARY KEY,
  cortesias   jsonb   NOT NULL DEFAULT '[]'::jsonb,
  valor       numeric NOT NULL DEFAULT 0,
  percentual  numeric NOT NULL DEFAULT 0,
  motivo      text    NOT NULL,
  por         text,
  em          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ppv_descontos_valores CHECK (valor >= 0 AND percentual >= 0 AND percentual < 100),
  CONSTRAINT ppv_descontos_motivo CHECK (length(btrim(motivo)) >= 3)
);

CREATE TABLE IF NOT EXISTS ppv_itens_preco_ajuste (
  id_ppv         text NOT NULL,
  cod_produto    text NOT NULL,
  preco_tabela   numeric,
  preco_cobrado  numeric NOT NULL,
  custo          numeric,
  motivo         text NOT NULL,
  por            text,
  em             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_ppv, cod_produto),
  CONSTRAINT ppv_itens_preco_ajuste_motivo CHECK (length(btrim(motivo)) >= 3)
);

-- Leitura/escrita só pelas rotas do servidor (service role).
ALTER TABLE ppv_descontos ENABLE ROW LEVEL SECURITY;
ALTER TABLE ppv_itens_preco_ajuste ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ppv_descontos, ppv_itens_preco_ajuste FROM anon, authenticated;

-- Permissão explícita "vender abaixo do custo" (decisão de 11/12/2026): chefes de
-- departamento (Zezo — Gerente de Peças; Larissa — Gerente de Pós-Vendas) e o Dougras.
-- Admin e Dev já podem. Pelo user_id (o e-mail do cadastro antigo da Larissa é outro).
UPDATE portal_permissoes
   SET modulos_permitidos = array_append(coalesce(modulos_permitidos, '{}'), 'ppv:preco_abaixo_custo')
 WHERE user_id IN (
         '32ce3a9b-7eeb-459a-bb7a-9f4c47d40aa5', -- Jose Camargo (Zezo)
         'eb9a36a3-0fa4-4464-a301-f8a36c6361f8', -- Larissa Garcia
         '1e5da490-e62b-46f4-a527-f977f0ecfee7'  -- Dougras Mogrs de Jesus Bonfim
       )
   AND NOT ('ppv:preco_abaixo_custo' = ANY (coalesce(modulos_permitidos, '{}')));

NOTIFY pgrst, 'reload schema';
