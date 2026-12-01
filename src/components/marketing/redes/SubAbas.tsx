'use client';
import { useRotaInterna } from '@/lib/rotas/useRotaInterna'
// Botões de troca dentro de uma guia do módulo Site (ex.: Pedidos | Catálogo, 12/11/2026). Cada um é um endereço,
// então o Voltar do navegador funciona. 25/11/2026: aba de rede mostra a logo de verdade (LogoRede) e a página
// recebe o EstiloNP (animações das telas de Redes).
import Link from 'next/link';
import type { RedeId } from '@/lib/marketing/redes/redes';
import { LogoRede } from './LogoRede';
import { EstiloNP, SUP2, T1, T2 } from './np';

export type SubAba = { label: string; href: string; icone: string; ativo?: (path: string) => boolean; rede?: RedeId };

export default function SubAbas({ abas }: { abas: SubAba[] }) {
  const path = useRotaInterna() ?? '';
  // 27/11/2026 (docs/design-marketing.md): seletor em pílula — fundo areia, ativo branco com texto café (sem laranja)
  return (
    <nav style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 999, background: SUP2, width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
      <EstiloNP />
      {abas.map((a) => {
        const on = a.ativo ? a.ativo(path) : path === a.href;
        return (
          <Link key={a.href} href={a.href}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '7px 18px', borderRadius: 999, fontSize: 15, fontWeight: on ? 600 : 400, textDecoration: 'none', whiteSpace: 'nowrap',
              background: on ? 'var(--nt-superficie, #FFFFFF)' : 'transparent', color: on ? T1 : T2, boxShadow: on ? '0 1px 3px rgba(17, 17, 19,.12)' : 'none', transition: 'background .18s cubic-bezier(.2,.8,.2,1)' }}>
            {a.rede
              ? <span style={{ display: 'inline-flex', borderRadius: 7, boxShadow: 'none' }}><LogoRede id={a.rede} tam={22} /></span>
              : <i className={a.icone} style={{ fontWeight: a.icone.startsWith('fa-solid') ? 900 : 400, color: on ? T1 : T2 }} />}
            {a.label}
          </Link>
        );
      })}
    </nav>
  );
}

export const ABAS_PEDIDOS_CATALOGO: SubAba[] = [
  { label: 'Pedidos do site', href: '/marketing/pedidos', icone: 'fa-solid fa-inbox' },
  { label: 'Catálogo de máquinas', href: '/marketing/catalogo', icone: 'fa-solid fa-tractor', ativo: (p) => p.startsWith('/marketing/catalogo') },
  { label: 'Promoções', href: '/marketing/promocoes', icone: 'fa-solid fa-tags', ativo: (p) => p.startsWith('/marketing/promocoes') },   // 30/11/2026
];
