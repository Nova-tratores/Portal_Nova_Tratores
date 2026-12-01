-- =====================================================================
-- Histórico de fase genérico para o fluxograma de processos (/atividades?tab=processos)
-- =====================================================================
-- Requisições, os quadros do Financeiro (cobranças = "Chamado_NF", contas a pagar =
-- finan_pagar), Remessas, Orçamentos, Ocorrências do Opa e negócios do CRM não guardavam QUANDO cada card mudou de fase — só o status atual. O
-- registro de atividades (audit_log) pega parte dos movimentos do Financeiro e quase nada
-- das Requisições. Este trigger grava TODA troca de status, venha de onde vier (tela,
-- rota do servidor, robô), com o usuário do login quando a gravação vem do navegador.
--
-- Seguro: o trigger NUNCA derruba a gravação do módulo (qualquer erro dentro dele é
-- engolido). Sem esta migration o portal funciona igual; a aba Processos só mostra os
-- movimentos que o audit_log guardou e avisa.
--
-- Idempotente: pode rodar de novo.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.processos_status_hist (
  id             bigserial PRIMARY KEY,
  processo       text NOT NULL,          -- requisicoes | financeiro-receber | financeiro-pagar | remessas | orcamentos | opas | crm-negocios
  caso           text NOT NULL,          -- id do registro (texto: cada tabela tem seu tipo)
  status_de      text,                   -- NULL = criação
  status_para    text NOT NULL,
  usuario_id     uuid,                   -- auth.uid() quando veio do navegador; NULL = servidor/robô
  usuario_email  text,
  criado_em      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_processos_status_hist_proc ON public.processos_status_hist (processo, id);
CREATE INDEX IF NOT EXISTS ix_processos_status_hist_caso ON public.processos_status_hist (processo, caso, criado_em);

ALTER TABLE public.processos_status_hist ENABLE ROW LEVEL SECURITY;
-- Sem policies: só o service role lê (rota /api/processos/[processo]).
REVOKE ALL ON public.processos_status_hist FROM anon, authenticated;

-- Argumentos do trigger: (processo, coluna do id, coluna do status)
CREATE OR REPLACE FUNCTION public.processos_status_hist_trg()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_novo  jsonb := to_jsonb(NEW);
  v_de    text;
  v_para  text;
  v_uid   uuid;
  v_email text;
BEGIN
  BEGIN
    v_para := v_novo ->> TG_ARGV[2];
    IF TG_OP = 'UPDATE' THEN
      v_de := to_jsonb(OLD) ->> TG_ARGV[2];
      IF v_de IS NOT DISTINCT FROM v_para THEN RETURN NEW; END IF;
    END IF;
    IF v_para IS NULL OR v_para = '' THEN RETURN NEW; END IF;

    BEGIN v_uid := auth.uid(); EXCEPTION WHEN others THEN v_uid := NULL; END;
    BEGIN
      v_email := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
    EXCEPTION WHEN others THEN v_email := NULL; END;

    INSERT INTO public.processos_status_hist (processo, caso, status_de, status_para, usuario_id, usuario_email)
    VALUES (TG_ARGV[0], v_novo ->> TG_ARGV[1], v_de, v_para, v_uid, v_email);
  EXCEPTION WHEN others THEN
    -- nunca derruba a gravação do módulo por causa do histórico
    NULL;
  END;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.processos_status_hist_trg() FROM anon, authenticated;

-- Requisições
DROP TRIGGER IF EXISTS tg_processos_hist_requisicao ON public."Requisicao";
CREATE TRIGGER tg_processos_hist_requisicao
  AFTER INSERT OR UPDATE OF status ON public."Requisicao"
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('requisicoes', 'id', 'status');

-- Financeiro: cobranças (a receber)
DROP TRIGGER IF EXISTS tg_processos_hist_chamado_nf ON public."Chamado_NF";
CREATE TRIGGER tg_processos_hist_chamado_nf
  AFTER INSERT OR UPDATE OF status ON public."Chamado_NF"
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('financeiro-receber', 'id', 'status');

-- Financeiro: contas a pagar
DROP TRIGGER IF EXISTS tg_processos_hist_finan_pagar ON public.finan_pagar;
CREATE TRIGGER tg_processos_hist_finan_pagar
  AFTER INSERT OR UPDATE OF status ON public.finan_pagar
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('financeiro-pagar', 'id', 'status');

-- Remessas (espelho da Omie: a troca vem do sync)
DROP TRIGGER IF EXISTS tg_processos_hist_remessas ON public.remessas;
CREATE TRIGGER tg_processos_hist_remessas
  AFTER INSERT OR UPDATE OF status ON public.remessas
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('remessas', 'id_remessa', 'status');

-- Orçamentos
DROP TRIGGER IF EXISTS tg_processos_hist_orcamentos ON public.orcamentos;
CREATE TRIGGER tg_processos_hist_orcamentos
  AFTER INSERT OR UPDATE OF status ON public.orcamentos
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('orcamentos', 'id', 'status');

-- Ocorrências do Opa
DROP TRIGGER IF EXISTS tg_processos_hist_opas ON public.portal_opas;
CREATE TRIGGER tg_processos_hist_opas
  AFTER INSERT OR UPDATE OF status ON public.portal_opas
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('opas', 'id', 'status');

-- Negócios do CRM de vendas (app dos vendedores)
DROP TRIGGER IF EXISTS tg_processos_hist_negocios ON public.negocios;
CREATE TRIGGER tg_processos_hist_negocios
  AFTER INSERT OR UPDATE OF status ON public.negocios
  FOR EACH ROW EXECUTE FUNCTION public.processos_status_hist_trg('crm-negocios', 'id', 'status');

NOTIFY pgrst, 'reload schema';

-- Conferência:
--   SELECT processo, count(*) FROM processos_status_hist GROUP BY 1;
--   SELECT * FROM processos_status_hist ORDER BY id DESC LIMIT 20;
