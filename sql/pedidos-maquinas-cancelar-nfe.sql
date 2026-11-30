-- Pedido de Máquinas: NF-e cancelada libera o pedido para faturar de novo (30/11/2026).
--
-- A trava tg_pedidos_maquinas_faturado (sql/pedidos-maquinas.sql) impedia QUALQUER mudança no
-- vínculo com a Omie depois de faturado. Com a NF-e cancelada, o portal precisa soltar o pedido
-- antigo (status em_montagem, sem pedido Omie, sem NF). A trava continua valendo para tudo o
-- resto: só passa quando a mesma gravação volta para 'em_montagem' e apaga NF e faturamento juntos.
--
-- Rodar no SQL Editor do Supabase. Idempotente.

CREATE OR REPLACE FUNCTION public.trg_pedidos_maquinas_faturado()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.faturado_omie_em IS NOT NULL THEN
    -- NF-e cancelada (botão "Cancelar NF-e" / conferência com a Omie): desvínculo completo permitido
    IF NEW.status = 'em_montagem' AND NEW.faturado_omie_em IS NULL AND NEW.nf_numero IS NULL
       AND NEW.pedido_omie IS NULL AND NEW.omie_codigo_pedido IS NULL THEN
      RETURN NEW;
    END IF;
    NEW.pedido_omie := OLD.pedido_omie;
    NEW.omie_codigo_pedido := OLD.omie_codigo_pedido;
    NEW.faturado_omie_em := OLD.faturado_omie_em;
  END IF;
  RETURN NEW;
END $$;

-- PVM-0003: a NF-e 8618 e o pedido Omie 7953 foram cancelados na Omie em 30/11/2026 09:24.
-- O portal já voltou o status para em_montagem, mas a trava antiga segurou o vínculo. Termina o desvínculo.
UPDATE public.pedidos_maquinas
   SET status = 'em_montagem', pedido_omie = NULL, omie_codigo_pedido = NULL, enviado_omie_em = NULL,
       faturado_omie_em = NULL, faturado_por = NULL, nf_numero = NULL, faturando_desde = NULL
 WHERE id_pedido = 'PVM-0003' AND status = 'em_montagem' AND pedido_omie = '000000000007953';
