-- Organograma: posição livre do cartão (modo "Livre" da Árvore, 01/12/2026).
-- Admin arrasta o cartão para qualquer lugar; a linha até o chefe acompanha.
-- Vazio = o cartão fica onde o desenho automático o põe.
-- Sem esta migration o modo Livre só mostra o desenho automático e não salva.

alter table public.org_pessoas add column if not exists pos_x numeric;
alter table public.org_pessoas add column if not exists pos_y numeric;

notify pgrst, 'reload schema';
