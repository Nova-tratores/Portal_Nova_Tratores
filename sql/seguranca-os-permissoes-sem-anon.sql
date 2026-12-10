-- =============================================================================
-- Segurança (10/12/2026): OS, relatório do técnico e permissões fechados para quem
-- NÃO está logado (chave pública / anon).
--
-- Conferido 10/12/2026 com a chave pública, sem login: as três tabelas devolviam
-- linhas — Ordem_Servico com CPF/CNPJ e endereço do cliente, Ordem_Servico_Tecnicos
-- com o relatório da OS e portal_permissoes com quem é admin e o que cada um acessa.
--
-- Leitores conferidos antes de fechar:
--   portal (telas)        -> navegador LOGADO (authenticated): não muda nada
--   portal (servidor)     -> chave de servidor (service role): não muda nada
--   TV da oficina         -> desde 40afef10 lê por /api/tv-painel (chave de servidor)
--   app dos técnicos      -> telas logadas; rotas com supabaseServidor; o service
--                            worker manda o login do técnico desde 01/12/2026
--   páginas públicas      -> /garantia, /assinar, /cheque usam rotas do servidor
--
-- Idempotente.
-- =============================================================================

revoke all on table public."Ordem_Servico"          from anon;
revoke all on table public."Ordem_Servico_Tecnicos" from anon;
revoke all on table public.portal_permissoes        from anon;

notify pgrst, 'reload schema';

-- ROLLBACK (se algum leitor esquecido aparecer):
--   grant select on table public."Ordem_Servico"          to anon;
--   grant select on table public."Ordem_Servico_Tecnicos" to anon;
--   grant select on table public.portal_permissoes        to anon;
