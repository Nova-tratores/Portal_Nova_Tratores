-- Remessa do PPV: CFOP escolhido + dados do frete (tipo, peso, volumes) que vão pro Omie.
-- Formato: {"cfop":"5.910","tipoFrete":"3","pesoLiq":12.5,"pesoBruto":13,"qtdVol":1,"especie":"CAIXA"}
-- Rodar uma vez no SQL Editor do Supabase (projeto do portal).
alter table public.pedidos add column if not exists remessa_omie jsonb;
