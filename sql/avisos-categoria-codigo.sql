-- Avisos: categoria (do que se trata) + código por categoria (RH-100, RH-101, FIN-100…)
-- 01/12/2026. Idempotente. Rodar no SQL Editor do Supabase do portal.
--
-- • portal_avisos.categoria = a SIGLA (RH, FIN, PEC…; lista em src/lib/avisos/categorias.ts)
-- • portal_avisos.codigo    = '<SIGLA>-<n>', gerado pelo BANCO no INSERT (cada categoria começa em 100)
-- • O contador fica em portal_avisos_contadores (uma linha por sigla). Excluir um aviso NÃO
--   devolve o número: o próximo continua a sequência (código nunca se repete).
-- • Avisos antigos ficam sem categoria/código.
-- • Junto: política de DELETE que faltava (sem ela o "Excluir" da tela não apagava nada).
--   A tela agora exclui pela rota /api/avisos/[id] (service role + permissão avisos:excluir).

ALTER TABLE portal_avisos ADD COLUMN IF NOT EXISTS categoria text;
ALTER TABLE portal_avisos ADD COLUMN IF NOT EXISTS codigo text;
CREATE UNIQUE INDEX IF NOT EXISTS portal_avisos_codigo_uk ON portal_avisos (codigo) WHERE codigo IS NOT NULL;

CREATE TABLE IF NOT EXISTS portal_avisos_contadores (
  categoria text PRIMARY KEY,
  ultimo    integer NOT NULL
);
ALTER TABLE portal_avisos_contadores ENABLE ROW LEVEL SECURITY;  -- sem policy: só o trigger/service role
REVOKE ALL ON portal_avisos_contadores FROM anon, authenticated;

CREATE OR REPLACE FUNCTION portal_avisos_gerar_codigo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sigla text;
  v_n     integer;
BEGIN
  v_sigla := upper(btrim(coalesce(NEW.categoria, '')));
  IF v_sigla = '' THEN
    NEW.categoria := NULL;
    RETURN NEW;
  END IF;
  NEW.categoria := v_sigla;
  -- O código sempre vem do banco (ignora o que o navegador mandar).
  INSERT INTO portal_avisos_contadores AS c (categoria, ultimo)
  VALUES (v_sigla, 100)
  ON CONFLICT (categoria) DO UPDATE SET ultimo = c.ultimo + 1
  RETURNING c.ultimo INTO v_n;
  NEW.codigo := v_sigla || '-' || v_n;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_portal_avisos_codigo ON portal_avisos;
CREATE TRIGGER tg_portal_avisos_codigo
  BEFORE INSERT ON portal_avisos
  FOR EACH ROW EXECUTE FUNCTION portal_avisos_gerar_codigo();

-- Código não muda depois de criado (nem a categoria de um aviso que já tem código).
CREATE OR REPLACE FUNCTION portal_avisos_travar_codigo()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.codigo := OLD.codigo;
  IF OLD.codigo IS NOT NULL THEN NEW.categoria := OLD.categoria; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_portal_avisos_codigo_trava ON portal_avisos;
CREATE TRIGGER tg_portal_avisos_codigo_trava
  BEFORE UPDATE ON portal_avisos
  FOR EACH ROW EXECUTE FUNCTION portal_avisos_travar_codigo();

NOTIFY pgrst, 'reload schema';
