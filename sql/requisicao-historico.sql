-- Histórico COMPLETO da requisição (07/12/2026) — proposta, ainda NÃO rodado.
--
-- Por quê: o histórico de hoje é gravado pelo NAVEGADOR (tela → /api/audit/log). Tudo o que muda
-- por outro caminho não aparece: robô que manda ao financeiro, alimentação criada pela OS,
-- confirmação de nota do Omie, aprovar compra, app do técnico, aba fechada no meio…
-- Medido nos últimos 30 dias: 184 criadas, só 62 com "Criou"; 113 foram ao financeiro, só 74 com
-- o registro; 47 sem NENHUMA linha (41 delas = alimentação da OS).
--
-- Como funciona (mesma ideia do histórico de arquivos do git): o BANCO compara a linha de antes
-- com a de depois, a cada gravação, venha de onde vier, e guarda campo por campo "de → para",
-- com quem fez (usuário logado) ou "sistema" (servidor/robô). Não depende da tela lembrar.
-- Modelo: processos_status_hist_trg (já roda nesta tabela, mas só guarda a fase).
-- Nunca derruba a gravação da requisição por causa do histórico (exception → segue).

create table if not exists public.requisicao_historico (
  id          bigserial primary key,
  req_id      bigint      not null,
  em          timestamptz not null default now(),
  operacao    text        not null,          -- 'criou' | 'alterou' | 'apagou'
  campo       text,                          -- coluna que mudou (null em criou/apagou)
  de          text,
  para        text,
  usuario_id  uuid,
  usuario_email text,
  sistema     boolean     not null default false  -- sem pessoa logada: servidor/robô
);
create index if not exists requisicao_historico_req_em on public.requisicao_historico (req_id, em desc);

alter table public.requisicao_historico enable row level security;
drop policy if exists requisicao_historico_ler on public.requisicao_historico;
create policy requisicao_historico_ler on public.requisicao_historico
  for select to authenticated using (true);
-- sem policy de insert/update/delete: só o gatilho (security definer) escreve; ninguém edita o passado

create or replace function public.requisicao_historico_trg()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_old jsonb;
  v_new jsonb;
  k text;
  v_uid uuid;
  v_email text;
  ignorar text[] := array['updated_at'];
begin
  begin
    begin v_uid := auth.uid(); exception when others then v_uid := null; end;
    begin
      v_email := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
    exception when others then v_email := null; end;

    if tg_op = 'INSERT' then
      insert into requisicao_historico (req_id, operacao, para, usuario_id, usuario_email, sistema)
      values (new.id, 'criou', new.status, v_uid, v_email, v_uid is null);
      return new;
    end if;

    if tg_op = 'DELETE' then
      insert into requisicao_historico (req_id, operacao, de, usuario_id, usuario_email, sistema)
      values (old.id, 'apagou', old.status, v_uid, v_email, v_uid is null);
      return old;
    end if;

    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    for k in select jsonb_object_keys(v_new) loop
      continue when k = any(ignorar);
      if (v_old -> k) is distinct from (v_new -> k) then
        insert into requisicao_historico (req_id, operacao, campo, de, para, usuario_id, usuario_email, sistema)
        values (new.id, 'alterou', k, v_old ->> k, v_new ->> k, v_uid, v_email, v_uid is null);
      end if;
    end loop;
  exception when others then
    null; -- histórico nunca trava a requisição
  end;
  return coalesce(new, old);
end;
$$;

drop trigger if exists tg_requisicao_historico on public."Requisicao";
create trigger tg_requisicao_historico
  after insert or update or delete on public."Requisicao"
  for each row execute function public.requisicao_historico_trg();

-- conferir depois de rodar:
-- select * from requisicao_historico order by em desc limit 20;
