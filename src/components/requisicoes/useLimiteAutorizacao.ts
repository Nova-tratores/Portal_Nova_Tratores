'use client';
// Limite da autorização do Diretor, lido do banco (portal_autorizacao_regras), o mesmo que o gatilho usa.
// Antes estava fixo em R$ 200 na tela; o Henri mudou para R$ 500 na aba Autorizações e a tela não acompanhou (08/12/2026).
// Enquanto não carrega, usa LIMITE_AUTORIZACAO (o banco confere de novo ao salvar).
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LIMITE_AUTORIZACAO } from '@/lib/requisicoes/autorizacao-requisitos';

let cache: Promise<number> | null = null;

export function carregarLimiteAutorizacao(): Promise<number> {
  if (!cache) {
    cache = Promise.resolve(
      supabase.from('portal_autorizacao_regras').select('limite, ativo').eq('assunto', 'requisicao_compra').maybeSingle(),
    ).then(({ data }) => {
      if (!data) return LIMITE_AUTORIZACAO;
      if (data.ativo === false) return Infinity; // regra desligada: nada precisa de autorização
      const n = Number(data.limite);
      return Number.isFinite(n) && n > 0 ? n : Infinity;
    }).catch(() => { cache = null; return LIMITE_AUTORIZACAO; });
  }
  return cache;
}

export function useLimiteAutorizacao(): number {
  const [limite, setLimite] = useState(LIMITE_AUTORIZACAO);
  useEffect(() => { let vivo = true; carregarLimiteAutorizacao().then((l) => { if (vivo) setLimite(l); }); return () => { vivo = false; }; }, []);
  return limite;
}

/** "R$ 500" (sem centavos quando é redondo) */
export const textoLimite = (l: number): string =>
  Number.isFinite(l) ? l.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: Number.isInteger(l) ? 0 : 2 }) : textoLimite(LIMITE_AUTORIZACAO);
