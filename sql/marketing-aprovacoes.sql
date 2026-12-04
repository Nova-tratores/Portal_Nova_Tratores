-- Aprovação dos posts por mais de uma pessoa (04/12/2026). Código: src/lib/marketing/redes/aprovacao.ts.
-- Cada post guarda quem aprovou e quem olhou: [{ user_id, nome, acao: 'aprovou' | 'olhou', em }].
-- Nada é publicado com menos de 2 aprovações (Henri, Dougras, José, Juliana).
-- site_posts já tem RLS (só o servidor grava); a coluna nova segue a mesma regra.
alter table site_posts add column if not exists aprovacoes jsonb not null default '[]'::jsonb;

-- Rollback: alter table site_posts drop column if exists aprovacoes;
