-- ============================================================================
-- Proposta Comercial — melhorias de 01/12/2026
-- ----------------------------------------------------------------------------
-- 1. tipo_entrega (FOB/CIF): a tela pedia e o valor era jogado fora.
-- 2. Próximo contato: tipo (visita/ligação/whatsapp) e recado. A data já
--    existia (proximo_contato). Ao marcar, o vendedor recebe recado no sino do
--    app de vendas e push no dia (e na véspera).
-- 3. Envio ao cliente: quando e por onde a proposta foi mandada.
-- 4. Recria v_formulario (o f.* da view é "congelado" na criação; sem
--    recriar, as colunas novas não aparecem na tela).
-- Itens (proposta_itens), desconto e margem já existem (propostas-evolucao.sql).
-- Rodar inteiro no SQL Editor:
-- https://supabase.com/dashboard/project/citrhumdkfivdzbmayde/sql/new
-- ============================================================================
BEGIN;

ALTER TABLE "Formulario"
  ADD COLUMN IF NOT EXISTS tipo_entrega          text,
  ADD COLUMN IF NOT EXISTS proximo_contato_tipo  text,
  ADD COLUMN IF NOT EXISTS proximo_contato_obs   text,
  ADD COLUMN IF NOT EXISTS enviada_em            timestamptz,
  ADD COLUMN IF NOT EXISTS enviada_canal         text;

COMMENT ON COLUMN "Formulario".tipo_entrega IS 'FOB (cliente retira) | CIF (entrega na propriedade)';
COMMENT ON COLUMN "Formulario".proximo_contato_tipo IS 'visita | ligacao | whatsapp';
COMMENT ON COLUMN "Formulario".enviada_em IS 'Última vez que a proposta foi enviada ao cliente pelo portal';
COMMENT ON COLUMN "Formulario".enviada_canal IS 'whatsapp | email | pdf';

-- Escrita dos itens pelo navegador (logado). Já estava em propostas-rls-fix.sql;
-- repetido aqui para garantir.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.proposta_itens TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.proposta_itens_id_seq TO authenticated;

-- v_formulario (base: propostas-tags.sql) — só recria para pegar as colunas novas.
DROP VIEW IF EXISTS v_formulario;
CREATE VIEW v_formulario AS
SELECT f.*,
       CASE WHEN f.deleted_at IS NOT NULL THEN 'Lixeira' ELSE f.status END AS status_ui,
       round(extract(epoch from (now() - f.status_desde)) / 86400.0)::int AS dias_na_fase,
       round(extract(epoch from (now() - f.criado_em))   / 86400.0)::int AS dias_total,
       sp.cor_hex, sp.em_aberto, sp.ordem AS status_ordem, sp.probabilidade,
       vend.nome AS vendedor_nome,
       pf.custo AS fabrica_custo,
       pf.id    AS fabrica_pedido_id,
       t.nome   AS tag_nome,
       t.cor    AS tag_cor
  FROM "Formulario" f
  LEFT JOIN status_proposta sp ON sp.nome = f.status
  LEFT JOIN vendedores vend    ON vend.id = f.vendedor_id
  LEFT JOIN "Proposta_Fabrica" pf
    ON pf.id = nullif(f.id_fabrica_ref, '')::bigint AND pf.deleted_at IS NULL
  LEFT JOIN proposta_tags t    ON t.id = f.tag_id;

-- recriar a view apaga as permissões dela: devolve (sem anon, como em permissoes-v2-06)
GRANT SELECT ON public.v_formulario TO authenticated, service_role;
REVOKE ALL ON public.v_formulario FROM anon;

-- ----------------------------------------------------------------------------
-- 5. Pedido de proposta pelo app do vendedor
--    O vendedor pede (máquina do estoque, do catálogo ou escrita à mão); o
--    pedido aparece em Propostas › Pedidos dos vendedores; quem monta a
--    proposta liga o pedido à proposta e o vendedor vê o PDF no app até a
--    proposta ser vendida/perdida. Só o portal (service role) lê/escreve.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.proposta_pedidos (
  id               bigint generated always as identity primary key,
  vendedor_id      bigint references vendedores(id) on delete set null,
  cliente_nome     text not null,
  cliente_cidade   text,
  cliente_telefone text,
  origem           text not null default 'livre' check (origem in ('estoque','catalogo','livre')),
  item_tipo        text,              -- trator | implemento | autopropelido | (estoque: família)
  item_marca       text,
  item_modelo      text not null,
  item_ref         text,              -- estoque: codigo_produto · catálogo: id do cadastro
  qtd              integer not null default 1 check (qtd > 0),
  obs              text,
  status           text not null default 'pedido' check (status in ('pedido','aberta','cancelado')),
  proposta_id      bigint references "Formulario"(id) on delete set null,
  pdf_path         text,              -- bucket propostas-pdf
  aberta_por       text,
  aberta_em        timestamptz,
  cancelado_motivo text,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS ix_proposta_pedidos_vendedor ON public.proposta_pedidos(vendedor_id, criado_em desc);
CREATE INDEX IF NOT EXISTS ix_proposta_pedidos_status   ON public.proposta_pedidos(status);
ALTER TABLE public.proposta_pedidos ENABLE ROW LEVEL SECURITY;  -- sem policy: só pelo portal
REVOKE ALL ON public.proposta_pedidos FROM anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Verificação:
--   SELECT id, tipo_entrega, proximo_contato, proximo_contato_tipo, enviada_em FROM v_formulario LIMIT 3;
