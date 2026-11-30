'use client';
// Kit visual do módulo Site (estilo POS NewPortal: cartão 16px, borda fina, sem faixa lateral, pesos 400/500).
import { useEffect, useState, type ReactNode } from 'react';

// 25/11/2026: --surface e --border só existiam dentro do Pós-Vendas; aqui ficavam vazios e cartões/janelas saíam
// transparentes (a janela do "Todas as redes" aparecia por cima da página sem fundo). A tela agora define os dois.
// 27/11/2026 (docs/design-marketing.md, José: "o estilo parece igual"): a página inteira em creme, com cartões brancos,
// texto café e números alinhados. Sem cinza. As variáveis --nt-* (claro e escuro) vêm do EstiloNP.
export const tela = {
  padding: 'clamp(12px, 2vw, 28px)', display: 'grid', gap: 24, alignContent: 'start', minHeight: '100%',
  background: 'var(--nt-fundo, #FBF7F2)', color: 'var(--nt-texto, #2B1D17)', fontSize: 15, fontVariantNumeric: 'tabular-nums',
  '--surface': 'var(--nt-superficie, #FFFFFF)',
  '--border': 'var(--nt-borda, #E8DCCD)',
} as React.CSSProperties;

export const cartao: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 'clamp(14px, 1.6vw, 20px)', minWidth: 0,
};

export const real = (n: number | null | undefined, centavos = false) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: centavos ? 2 : 0 });

export const quando = (iso: string) => {
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.round(min / 60)} h`;
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export const duracao = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`);

/** Número que conta até o valor (respeita quem pediu menos movimento). */
export function Conta({ valor, formato = (n: number) => n.toLocaleString('pt-BR') }: { valor: number; formato?: (n: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(valor); return; }
    let raf = 0; const t0 = performance.now();
    const passo = (t: number) => { const k = Math.min(1, (t - t0) / 700); setV(valor * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(passo); };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <>{formato(v)}</>;
}

/** Cartão de número: ícone num quadradinho, rótulo e valor. Clicável quando recebe onClick (filtra a lista). */
export function Numero({ icone, cor, rotulo, valor, detalhe, ativo, onClick }: {
  icone: string; cor: string; rotulo: string; valor: ReactNode; detalhe?: ReactNode; ativo?: boolean; onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      style={{
        ...cartao, display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left', font: 'inherit', color: 'inherit',
        cursor: onClick ? 'pointer' : 'default', outline: ativo ? `2px solid ${cor}` : 'none', transition: 'transform .15s',
      }}
      onMouseEnter={(e) => { if (onClick) (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.transform = ''; }}
    >
      <span style={{ flex: 'none', width: 40, height: 40, borderRadius: 10, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${cor} 9%, transparent)`, color: cor }}>
        <i className={`fa-solid ${icone}`} style={{ fontWeight: 900 }} />
      </span>
      <span style={{ display: 'grid', minWidth: 0 }}>
        <span style={{ fontSize: 13, color: 'var(--nt-texto-2, #6B5547)' }}>{rotulo}</span>
        <span style={{ fontSize: 24, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--nt-texto, #2B1D17)' }}>{valor}</span>
        {detalhe && <span style={{ fontSize: 13, color: 'var(--nt-texto-3, #8C7464)' }}>{detalhe}</span>}
      </span>
    </Tag>
  );
}

export function grade(min: number): React.CSSProperties {
  return { display: 'grid', gap: 12, gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` };
}

export function Aviso({ children, tom = 'erro' }: { children: ReactNode; tom?: 'erro' | 'info' }) {
  // par "suave + texto" da mesma cor; erro sempre com ícone de alerta (para não confundir com a marca)
  const [fundo, texto, icone] = tom === 'erro' ? ['var(--nt-marca-suave, #FDECEC)', 'var(--nt-marca-texto, #A11A1F)', 'fa-triangle-exclamation'] : ['var(--nt-info-suave, #E6F0F8)', 'var(--nt-info, #1F6FA8)', 'fa-circle-info'];
  return (
    <div style={{ ...cartao, border: 'none', background: fundo, color: texto, fontSize: 15, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <i className={`fa-solid ${icone}`} style={{ fontWeight: 900, marginTop: 3 }} /><span>{children}</span>
    </div>
  );
}

export const botao = (cor = 'var(--nt-marca, #D7262C)', cheio = true): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '8px 14px', borderRadius: 10,
  border: `1px solid ${cheio ? cor : 'var(--nt-borda-forte, #D6C4B0)'}`, background: cheio ? cor : 'var(--surface)',
  color: cheio ? '#FFFFFF' : 'var(--nt-texto, #2B1D17)', font: 'inherit', fontSize: 15, fontWeight: 400, cursor: 'pointer', textDecoration: 'none',
});

export const campo: React.CSSProperties = {
  width: '100%', minHeight: 44, padding: '8px 12px', borderRadius: 10, border: '1px solid var(--nt-borda-forte, #D6C4B0)',
  background: 'var(--surface)', color: 'var(--nt-texto, #2B1D17)', font: 'inherit', fontSize: 15, boxSizing: 'border-box',
};
