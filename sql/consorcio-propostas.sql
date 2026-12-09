-- =============================================================================
-- Consórcio: histórico das propostas + PDF guardado (09/12/2026)
-- Antes: a ficha (consorcio_inscricoes) guardava só a ÚLTIMA proposta de cada cliente e o PDF
-- não era guardado em lugar nenhum (só ia para o WhatsApp).
-- Agora: cada PDF gerado vira uma linha aqui, com os valores daquele momento, e o arquivo
-- fica no bucket PRIVADO consorcio-propostas (lido só por URL assinada pelo servidor).
-- Sem este SQL a ficha continua funcionando igual; só não guarda o histórico nem o PDF.
-- Idempotente: pode rodar de novo.
-- =============================================================================

create table if not exists consorcio_propostas (
  id                  uuid primary key default gen_random_uuid(),
  evento_id           uuid not null references consorcio_eventos(id) on delete cascade,
  inscricao_id        uuid references consorcio_inscricoes(id) on delete set null,
  numero              int,                       -- nº da ficha (número da sorte)
  cliente_nome        text not null,
  telefone            text not null,
  trator              text,
  credito             numeric(12,2),
  parcela             numeric(12,2),
  prazo_meses         int,
  embutido_pct        numeric(6,2),
  lance_livre         numeric(12,2),              -- dinheiro do próprio cliente
  credito_liberado    numeric(12,2),              -- crédito menos o embutido ofertado, na hora da proposta
  prazo_contemplacao  text,
  proposta_obs        text,
  vendedor            text,
  vendedor_id         uuid,
  pdf_path            text,                       -- caminho no bucket consorcio-propostas (null = não deu para guardar)
  enviado_whatsapp    boolean not null default false,
  motivo_nao_enviado  text,
  criado_em           timestamptz not null default now()
);

create index if not exists consorcio_propostas_inscricao_idx on consorcio_propostas (inscricao_id, criado_em desc);
create index if not exists consorcio_propostas_evento_idx    on consorcio_propostas (evento_id, criado_em desc);

-- só o servidor (service role) lê e grava
alter table consorcio_propostas enable row level security;
revoke all on consorcio_propostas from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('consorcio-propostas', 'consorcio-propostas', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
