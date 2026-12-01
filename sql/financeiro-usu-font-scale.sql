-- =====================================================================
-- Tamanho da fonte escolhido pelo usuário (A− / A / A+) — 01/12/2026
-- =====================================================================
-- Guarda o nível no perfil para valer em qualquer computador/celular.
-- 1 Pequena · 2 Padrão · 3 Grande · 4 Maior · 5 Máxima (src/lib/fonte/escala.ts).
--
-- RLS: nada novo. A política financeiro_usu_update (sql/p1-rls-financeiro-usu.sql)
-- já deixa cada usuário alterar SÓ a própria linha — é o mesmo caminho do "tema".
--
-- Sem esta migration o portal funciona: o nível fica só no navegador
-- (localStorage 'nt.fontScale') e a gravação no banco é pulada em silêncio.
-- Idempotente. Pode rodar antes ou depois do deploy.
-- =====================================================================

ALTER TABLE financeiro_usu
  ADD COLUMN IF NOT EXISTS font_scale smallint NOT NULL DEFAULT 2;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'financeiro_usu_font_scale_chk'
  ) THEN
    ALTER TABLE financeiro_usu
      ADD CONSTRAINT financeiro_usu_font_scale_chk CHECK (font_scale BETWEEN 1 AND 5);
  END IF;
END $$;

COMMENT ON COLUMN financeiro_usu.font_scale IS
  'Tamanho da fonte do portal: 1 Pequena, 2 Padrão, 3 Grande, 4 Maior, 5 Máxima';

NOTIFY pgrst, 'reload schema';
