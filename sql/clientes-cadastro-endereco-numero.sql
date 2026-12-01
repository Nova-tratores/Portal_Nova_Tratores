-- =====================================================================
-- Cadastro Omie do portal: número do endereço, complemento e inscrição municipal
-- 01/12/2026
-- =====================================================================
-- A escolha de cliente da Proposta lia a tabela antiga Clientes_Omie (alimentada
-- por um Google Apps Script, desligado em 26/11), porque o endereço de entrega
-- sai com o número da casa e a inscrição municipal — e o cadastro do portal
-- (portal_nt_clientes_cadastro_omie) só guardava a rua e a IE.
-- Depois desta migration o sync da Omie (22:30) e o webhook de cliente passam a
-- gravar as três colunas; a Proposta troca de tabela sozinha quando elas estiverem
-- preenchidas (até lá continua lendo a Clientes_Omie).
-- Idempotente. Rodar no SQL Editor. Sem ela o sync grava como antes.
-- =====================================================================

alter table public.portal_nt_clientes_cadastro_omie
  add column if not exists endereco_numero text,
  add column if not exists complemento text,
  add column if not exists inscricao_municipal text;

notify pgrst, 'reload schema';

-- Para preencher na hora, sem esperar a noite: botão "Sincronizar" da Pasta Clientes
-- (o mesmo sync completo) ou POST /api/clientes/sync.
-- Conferência:
-- select count(*) filter (where endereco_numero is not null) as com_numero, count(*) from portal_nt_clientes_cadastro_omie;
