-- Inventários programados: máquinas em DEMONSTRAÇÃO entram na contagem (08/12/2026).
-- A remessa de demonstração (5.912/6.912) tira a máquina do estoque da Omie (saldo 0),
-- então ela não aparecia no inventário. Agora o inventário pode incluir as demonstrações
-- abertas (módulo /remessas) como itens próprios: quem conta confirma se a máquina está
-- no cliente. Esses itens NUNCA geram ajuste na Omie (o saldo 0 está certo enquanto a
-- máquina está fora; a volta é registrada em /remessas).
--
-- Idempotente. Sem ela: inventário com "Incluir máquinas em demonstração" não abre
-- (avisa "falta aplicar"); o resto segue igual.

alter table public.inv_rodada_itens
  add column if not exists origem text not null default 'estoque',
  add column if not exists demo   jsonb;   -- { id_remessa, numero, destinatario, emissao, prazo, situacao }

do $$ begin
  alter table public.inv_rodada_itens
    add constraint inv_rodada_itens_origem_ck check (origem in ('estoque', 'demo'));
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
