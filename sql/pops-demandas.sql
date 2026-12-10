-- POPs — Demandas de redação (10/12/2026)
-- Pedido: cada setor escrever os seus POPs. Decisões do usuário:
--   * quem escreve = o DONO da área (pops_area_papeis papel 'dono'; área com dois donos reveza);
--   * 1 dia (útil) para cada POP, em FILA: o dia do 2º só começa quando o 1º foi feito
--     (feito = enviado para revisão; se o aprovador devolve, volta com 1 dia novo);
--   * carga inicial = os 21 POPs da triagem (docs/organograma-pops-triagem.md).
-- A situação é recalculada pelo portal (lib/pops/demandas-server.ts) a partir das versões do POP;
-- cada demanda em andamento tem um ticket na Central de Trabalho para quem escreve.
-- Escrita só pela service role (rotas /api/pops/demandas e o agendador).

CREATE TABLE IF NOT EXISTS public.pops_demandas (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id            uuid NOT NULL REFERENCES public.pops_areas(id),
  titulo             text NOT NULL CHECK (char_length(titulo) BETWEEN 1 AND 160),
  escritor_id        uuid NOT NULL REFERENCES auth.users(id),
  prioridade         text NOT NULL DEFAULT 'B' CHECK (prioridade IN ('A', 'B', 'R', 'C')),
  ordem              int  NOT NULL DEFAULT 1000,
  situacao           text NOT NULL DEFAULT 'na_fila'
                       CHECK (situacao IN ('na_fila', 'escrevendo', 'em_revisao', 'publicada', 'cancelada')),
  pop_id             uuid REFERENCES public.pops(id) ON DELETE SET NULL,
  modelo_codigo      text,            -- MOD-OFI-002 etc.: o rascunho nasce dele
  origem             text,            -- "Triagem #1" ou "Manual"
  quem_executa       text,            -- informativo (da triagem)
  tarefas            text,            -- tarefas do organograma cobertas
  iniciada_em        timestamptz,     -- quando o dia dela começou (fila andou)
  prazo              timestamptz,     -- iniciada_em + 1 dia útil
  entregue_em        timestamptz,     -- enviada para revisão
  publicada_em       timestamptz,
  devolucoes         int  NOT NULL DEFAULT 0,
  ticket_id          uuid REFERENCES public.tickets(id) ON DELETE SET NULL,
  atraso_avisado_em  timestamptz,
  cancelada_em       timestamptz,
  cancelada_motivo   text,
  criado_por         uuid REFERENCES auth.users(id),
  criado_em          timestamptz NOT NULL DEFAULT now(),
  atualizado_em      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pops_demandas_fila_idx ON public.pops_demandas (escritor_id, situacao, ordem);
CREATE UNIQUE INDEX IF NOT EXISTS pops_demandas_pop_ativo_uk
  ON public.pops_demandas (pop_id) WHERE pop_id IS NOT NULL AND situacao <> 'cancelada';

ALTER TABLE public.pops_demandas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pops_demandas FROM anon, authenticated;

-- Agendador: confere a fila a cada 15 min (abre o próximo, fecha o entregue, avisa atraso).
DO $$
BEGIN
  IF to_regclass('public.agendamentos') IS NOT NULL THEN
    INSERT INTO public.agendamentos (chave, handler, nome, modulo, descricao, tipo, intervalo_min, prioridade, usa_omie, duracao_max_min, ativo)
    VALUES ('pops-demandas', 'pops-demandas', 'Demandas de POP (fila de redação)', 'POPs',
            'Começa o próximo POP de quem entregou o anterior, fecha o ticket do entregue e avisa o atraso.',
            'intervalo', 15, 'rapido', false, 5, true)
    ON CONFLICT (chave) DO NOTHING;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- Conferência:
-- SELECT situacao, count(*) FROM pops_demandas GROUP BY 1;
-- Rollback:
-- DELETE FROM agendamentos WHERE chave = 'pops-demandas';
-- DROP TABLE IF EXISTS pops_demandas;
