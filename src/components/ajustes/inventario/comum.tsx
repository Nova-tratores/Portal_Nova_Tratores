'use client';
// Peças comuns das telas do inventário: faixa com guias Chrome, pessoa com foto,
// selo da etapa, chamada à API e formatação.
import Link from 'next/link';
import { useRotaInterna } from '@/lib/rotas/useRotaInterna';
import { useEffect, useState } from 'react';
import { RefreshCw, ClipboardList, ListChecks, CalendarClock } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import { ETAPA_INFO, type Etapa } from '@/lib/ajustes/inventario-programado/regras';
import './inventario.css';

export async function api<T = any>(url: string, corpo?: unknown): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetchAuth(url, corpo === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.ok === false) throw Object.assign(new Error(j?.erro || `Erro ${r.status}`), { migracao: !!j?.migracaoFaltando, status: r.status });
  return j as T;
}
export async function apiMetodo<T = any>(url: string, metodo: 'PATCH' | 'PUT', corpo: unknown): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetchAuth(url, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.ok === false) throw new Error(j?.erro || `Erro ${r.status}`);
  return j as T;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmtBRL = (n: number | null | undefined) => (n == null || isNaN(Number(n)) ? '—' : brl.format(Number(n)));
export const fmtNum = (n: number | null | undefined) => (n == null || isNaN(Number(n)) ? '—' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 }));
export const fmtData = (iso?: string | null) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'; };
export const fmtDataHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export function Pessoa({ nome, foto, papel }: { nome?: string | null; foto?: string | null; papel?: string }) {
  const iniciais = String(nome || '?').split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return (
    <span className="inv-pessoa" title={papel ? `${papel}: ${nome || ''}` : nome || ''}>
      {foto ? <img className="inv-avatar" src={foto} alt="" /> : <span className="inv-avatar" aria-hidden>{iniciais}</span>}
      <span>{nome || '—'}</span>
    </span>
  );
}

export function SeloEtapa({ etapa }: { etapa: Etapa }) {
  const e = ETAPA_INFO[etapa] || ETAPA_INFO.contando;
  return <span className={`nt-badge nt-badge--${e.tom}`}>{e.rotulo}</span>;
}

/** Quantas rodadas estão esperando por mim (para o número na guia). */
function useMinhas(): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    api<{ rodadas: unknown[] }>('/api/ajustes/inventario/rodadas?minhas=1')
      .then((j) => { if (vivo) setN(j.rodadas.length); })
      .catch(() => { if (vivo) setN(null); });
    return () => { vivo = false; };
  }, []);
  return n;
}

/** Faixa do inventário: Rotativo (ABC) · Inventários · Contagem. */
export function InventarioAbas({ acoes, podeRotativo = true, podeContagem = true }: { acoes?: React.ReactNode; podeRotativo?: boolean; podeContagem?: boolean }) {
  const pathname = useRotaInterna(); // sem o prefixo do setor (/pecas/ajustes/... → /ajustes/...)
  const minhas = useMinhas();
  const emProg = pathname.startsWith('/ajustes/inventario/programados');
  const emCont = pathname.startsWith('/ajustes/inventario/contagem');
  const guias = [
    podeRotativo && { href: '/ajustes/inventario', ativo: !emProg && !emCont, titulo: 'Rotativo (ABC)', icone: <RefreshCw size="1em" />, n: null, dica: 'Peças contadas pela curva ABC, todo dia um pouco' },
    { href: '/ajustes/inventario/programados', ativo: emProg, titulo: 'Inventários', icone: <CalendarClock size="1em" />, n: minhas, dica: 'Contagens de produtos ou famílias escolhidos, com aprovação antes de corrigir a Omie' },
    podeContagem && { href: '/ajustes/inventario/contagem', ativo: emCont, titulo: 'Contagem', icone: <ListChecks size="1em" />, n: null, dica: 'Tela de contar do rotativo (celular)' },
  ].filter(Boolean) as { href: string; ativo: boolean; titulo: string; icone: React.ReactNode; n: number | null; dica: string }[];
  return (
    <div className="inv-faixa">
      <nav className="inv-guias" role="tablist" aria-label="Inventário">
        {guias.map((g) => (
          <Link key={g.href} href={g.href} role="tab" aria-selected={g.ativo} title={g.dica} className={`inv-guia${g.ativo ? ' inv-guia--ativa' : ''}`}>
            {g.icone} {g.titulo}
            {g.n != null && g.n > 0 && <span className="inv-guia__n" aria-label={`${g.n} esperando você`}>{g.n}</span>}
          </Link>
        ))}
      </nav>
      {acoes && <div className="inv-faixa__acoes">{acoes}</div>}
    </div>
  );
}

export function ComoLer({ children }: { children: React.ReactNode }) {
  return (
    <details className="inv-ajuda">
      <summary><ClipboardList size="1em" aria-hidden /> Como ler esta tela</summary>
      {children}
    </details>
  );
}
