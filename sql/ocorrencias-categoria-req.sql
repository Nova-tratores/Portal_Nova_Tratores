-- Ocorrência aberta no cartão da requisição, para qualquer funcionário (José, 08/12/2026).
-- Categoria nova 'req' em tecnico_ocorrencias (lib/ocorrencias/catalogo.ts). Rodar no projeto citrhumdkfivdzbmayde. Idempotente.
alter table tecnico_ocorrencias drop constraint if exists tecnico_ocorrencias_categoria_check;
alter table tecnico_ocorrencias add constraint tecnico_ocorrencias_categoria_check
  check (categoria = any (array['os', 'pv', 'rh', 'frota', 'req', 'legado']));
