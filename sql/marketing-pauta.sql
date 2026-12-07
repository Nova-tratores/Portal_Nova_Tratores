-- Calendário gera só a pauta (07/12/2026, plano do gerador de posts, Fase 3).
-- O robô de posts escreve com 30 dias de antecedência só o texto + a ideia da arte (esta coluna); a arte (foto, camadas,
-- diretor de arte) é feita 2 dias antes da data por arteDasPautas() (lib/marketing/robo/robo.ts). Até lá a equipe pode
-- mudar o texto à vontade, sem gastar IA de imagem com post que talvez nem saia.
alter table public.site_posts add column if not exists pauta jsonb;
comment on column public.site_posts.pauta is 'Ideia da arte guardada pelo robô (arte_titulo, arte_frase, fotos, cena, vaga); a arte é feita perto da data.';
