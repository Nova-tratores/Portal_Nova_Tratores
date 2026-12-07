-- Histórico COMPLETO do POS (Ordem_Servico) e do PPV (pedidos) — 07/12/2026. Proposta, ainda NÃO rodado.
--
-- Por quê (mapa de 07/12): o histórico do POS (logs_ppo) e do PPV (logs_ppv) é gravado pelo servidor,
-- mas cada rota/robô precisa LEMBRAR de gravar, e vários não gravam:
--   POS: o salvar grava ~35 colunas e o log cobre 7 (sem os valores); o gatilho trg_relatorio_atualizado
--        muda a fase sem rastro; Tratorilson, importar orçamento, alimentação, valor total, vínculo com PPV.
--   PPV: Omie marcando "Concluída", criar PPV pela OS, alinhar cliente/técnico com a OS, valor total.
-- Mesma ideia do sql/requisicao-historico.sql (git): o BANCO compara antes/depois campo a campo.
--
-- UMA tabela e UM gatilho genéricos (servem para outros módulos depois):
--   tg ... execute function historico_campos_trg('<processo>', '<coluna id>', '<ignorar1>', '<ignorar2>', ...)
-- Quem fez: aqui quase tudo é gravado pelo SERVIDOR (chave de serviço), então o banco não sabe a pessoa
-- (fica sistema = true). A tela junta com o logs_ppo/logs_ppv do mesmo momento para mostrar o nome.
-- Valores muito grandes (JSON) são cortados em 2.000 caracteres. Nunca trava a gravação (exception → segue).

create table if not exists public.historico_alteracoes (
  id            bigserial primary key,
  processo      text        not null,      -- 'pos' | 'ppv' | ...
  caso          text        not null,      -- Id_Ordem / id_pedido
  em            timestamptz not null default now(),
  operacao      text        not null,      -- 'criou' | 'alterou' | 'apagou'
  campo         text,
  de            text,
  para          text,
  usuario_id    uuid,
  usuario_email text,
  sistema       boolean     not null default false
);
create index if not exists historico_alteracoes_caso on public.historico_alteracoes (processo, caso, em desc);

alter table public.historico_alteracoes enable row level security;
-- sem policy: o navegador não lê direto; as telas leem por rota do servidor (que confere o acesso
-- ao módulo). Ninguém escreve: só o gatilho (security definer). Ninguém edita o passado.

create or replace function public.historico_campos_trg()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_old jsonb;
  v_new jsonb;
  k text;
  v_caso text;
  v_uid uuid;
  v_email text;
  ignorar text[] := coalesce(tg_argv[2:array_length(tg_argv, 1)], '{}');
  corta int := 2000;
begin
  begin
    begin v_uid := auth.uid(); exception when others then v_uid := null; end;
    begin
      v_email := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
    exception when others then v_email := null; end;

    if tg_op = 'DELETE' then
      v_caso := to_jsonb(old) ->> tg_argv[1];
      insert into historico_alteracoes (processo, caso, operacao, usuario_id, usuario_email, sistema)
      values (tg_argv[0], v_caso, 'apagou', v_uid, v_email, v_uid is null);
      return old;
    end if;

    v_new := to_jsonb(new);
    v_caso := v_new ->> tg_argv[1];

    if tg_op = 'INSERT' then
      insert into historico_alteracoes (processo, caso, operacao, usuario_id, usuario_email, sistema)
      values (tg_argv[0], v_caso, 'criou', v_uid, v_email, v_uid is null);
      return new;
    end if;

    v_old := to_jsonb(old);
    for k in select jsonb_object_keys(v_new) loop
      continue when k = any(ignorar);
      if (v_old -> k) is distinct from (v_new -> k) then
        insert into historico_alteracoes (processo, caso, operacao, campo, de, para, usuario_id, usuario_email, sistema)
        values (tg_argv[0], v_caso, 'alterou', k, left(v_old ->> k, corta), left(v_new ->> k, corta), v_uid, v_email, v_uid is null);
      end if;
    end loop;
  exception when others then
    null; -- histórico nunca trava a gravação do módulo
  end;
  return coalesce(new, old);
end;
$$;

-- POS: ignora espelho/log do Omie e travas técnicas do faturamento (mudam sozinhos, não são ação de ninguém)
drop trigger if exists tg_historico_pos on public."Ordem_Servico";
create trigger tg_historico_pos
  after insert or update or delete on public."Ordem_Servico"
  for each row execute function public.historico_campos_trg(
    'pos', 'Id_Ordem',
    'Omie_Espelho', 'Omie_Envio_Log', 'faturando_desde', 'faturamento_impostos', 'faturamento_anterior',
    'lousa_pendente_em', 'resservico'
  );

-- PPV: ignora carimbo de dias na fase, trava de faturamento e espelhos do Omie/Sefaz
drop trigger if exists tg_historico_ppv on public.pedidos;
create trigger tg_historico_ppv
  after insert or update or delete on public.pedidos
  for each row execute function public.historico_campos_trg(
    'ppv', 'id_pedido',
    'status_desde', 'faturando_desde', 'faturamento_anterior', 'nf_sefaz', 'remessa_omie'
  );

-- conferir depois de rodar:
-- select processo, caso, em, operacao, campo, de, para, sistema from historico_alteracoes order by em desc limit 30;
