'use client';
// Peças comuns das opções novas da tela de Boletins (página de teste, 01/12/2026):
// dados, ícone/cor por tipo, número que sobe contando e "Como ler esta tela".
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle, ClipboardList, GraduationCap, Lightbulb, Megaphone, Package, ShieldCheck, Tag, ChevronDown, ChevronUp,
} from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import { nomeTipo } from '@/lib/boletins/regras';
import type { Boletim, Campanha } from '../tipos';

export interface DadosBoletins {
  boletins: Boletim[] | null;
  campanhas: Campanha[] | null;
  fabricas: string[];
  podePublicar: boolean;
  podeCampanhas: boolean;
  erro: string;
  recarregar: () => void;
  trocar: (b: Boletim | null, id?: string) => void;
}

/** Boletins publicados + campanhas, uma vez só para as opções. */
export function useBoletinsDados(): DadosBoletins {
  const [boletins, setBoletins] = useState<Boletim[] | null>(null);
  const [campanhas, setCampanhas] = useState<Campanha[] | null>(null);
  const [fabricas, setFabricas] = useState<string[]>([]);
  const [podePublicar, setPodePublicar] = useState(false);
  const [podeCampanhas, setPodeCampanhas] = useState(false);
  const [erro, setErro] = useState('');

  const recarregar = useCallback(async () => {
    setErro('');
    try {
      const [r1, r2] = await Promise.all([fetchAuth('/api/boletins'), fetchAuth('/api/boletins?campanhas=1')]);
      const [j1, j2] = await Promise.all([r1.json(), r2.json()]);
      if (!r1.ok) throw new Error(j1.error || 'Não foi possível carregar os boletins.');
      setBoletins(j1.boletins); setFabricas(j1.fabricas); setPodePublicar(j1.podePublicar); setPodeCampanhas(j1.podeCampanhas);
      setCampanhas(r2.ok ? j2.campanhas : []);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      setBoletins((b) => b ?? []); setCampanhas((c) => c ?? []);
    }
  }, []);

  useEffect(() => { void recarregar(); }, [recarregar]);

  const trocar = useCallback((b: Boletim | null, id?: string) => {
    if (!b) { setBoletins((l) => (l || []).filter((x) => x.id !== id)); return; }
    setBoletins((l) => (l || []).map((x) => (x.id === b.id ? { ...x, ...b } : x)));
  }, []);

  return { boletins, campanhas, fabricas, podePublicar, podeCampanhas, erro, recarregar: () => void recarregar(), trocar };
}

// ── tipo: ícone + cor (tokens) ───────────────────────────────────────────────

const ICONE = {
  campanha_campo: AlertTriangle, procedimento: ClipboardList, garantia: ShieldCheck, peca: Package,
  comercial: Tag, treinamento: GraduationCap, comunicado: Megaphone,
} as const;

/** par de tokens fundo/texto por tipo (sempre em par, AA nos dois temas) */
export function tomTipo(tipo: string): { bg: string; fg: string; forte: string } {
  switch (tipo) {
    case 'campanha_campo': return { bg: 'var(--c-danger-bg)', fg: 'var(--c-danger-fg)', forte: 'var(--c-danger)' };
    case 'garantia': return { bg: 'var(--c-info-bg)', fg: 'var(--c-info-fg)', forte: 'var(--c-info)' };
    case 'peca': return { bg: 'var(--c-warning-bg)', fg: 'var(--c-warning-fg)', forte: 'var(--c-warning)' };
    case 'comercial': return { bg: 'var(--c-success-bg)', fg: 'var(--c-success-fg)', forte: 'var(--c-success)' };
    case 'treinamento': return { bg: 'var(--c-info-bg)', fg: 'var(--c-info-fg)', forte: 'var(--c-info)' };
    default: return { bg: 'var(--c-surface-2)', fg: 'var(--c-text)', forte: 'var(--c-text-muted)' };
  }
}

export function IconeTipo({ tipo, tamanho = '1.25em' }: { tipo: string; tamanho?: string }) {
  const I = ICONE[tipo as keyof typeof ICONE] || ClipboardList;
  const t = tomTipo(tipo);
  return (
    <span className="bv-ico" style={{ background: t.bg, color: t.fg }} aria-hidden>
      <I size={tamanho} />
    </span>
  );
}

export function SeloTipo({ tipo }: { tipo: string }) {
  const I = ICONE[tipo as keyof typeof ICONE] || ClipboardList;
  const t = tomTipo(tipo);
  return <span className="bv-selo" style={{ background: t.bg, color: t.fg }}><I size="1em" aria-hidden /> {nomeTipo(tipo)}</span>;
}

// ── número que sobe contando (respeita reduzir movimento) ────────────────────

function useContador(alvo: number, ms = 900): number {
  const [v, setV] = useState(0);
  const de = useRef(0);
  useEffect(() => {
    const reduzir = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzir) { de.current = alvo; const t = requestAnimationFrame(() => setV(alvo)); return () => cancelAnimationFrame(t); }
    const ini = performance.now(), origem = de.current;
    let raf = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - ini) / ms);
      setV(origem + (alvo - origem) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(passo); else de.current = alvo;
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [alvo, ms]);
  return v;
}
export function Conta({ valor }: { valor: number }) {
  return <>{Math.round(useContador(valor)).toLocaleString('pt-BR')}</>;
}

// ── "Como ler esta tela" (aberto na 1ª visita, depois lembra) ────────────────

export function ComoLer({ chave, itens }: { chave: string; itens: ReactNode[] }) {
  const [aberto, setAberto] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lembra se a pessoa já fechou a explicação
    try { if (localStorage.getItem(`bol-comoler-${chave}`) === '0') setAberto(false); } catch { /* sem storage */ }
  }, [chave]);
  const mudar = (v: boolean) => { setAberto(v); try { localStorage.setItem(`bol-comoler-${chave}`, v ? '1' : '0'); } catch { /* ok */ } };
  return (
    <section className="bv-comoler bv-entra">
      <button type="button" className="bv-comoler-btn" onClick={() => mudar(!aberto)} aria-expanded={aberto}>
        <span className="bv-ico" style={{ background: 'var(--c-warning-bg)', color: 'var(--c-warning-fg)' }} aria-hidden><Lightbulb size="1.1em" /></span>
        <b>Como ler esta tela</b>
        {aberto ? <ChevronUp size="1em" aria-hidden /> : <ChevronDown size="1em" aria-hidden />}
      </button>
      {aberto && (
        <div className="bv-comoler-itens">
          {itens.map((t, i) => <div key={i} className="bv-entra" style={{ animationDelay: `${i * 60}ms` }}>{t}</div>)}
        </div>
      )}
    </section>
  );
}

/** "02/06/2022" → { dia: '02', mes: 'jun', ano: '2022' } */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function partesData(iso: string | null): { dia: string; mes: string; ano: string } | null {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? { dia: m[3], mes: MESES[Number(m[2]) - 1], ano: m[1] } : null;
}

/** agrupa por ano (mais novo primeiro; sem data no fim) */
export function porAno<T extends { data_emissao: string | null }>(lista: T[]): [string, T[]][] {
  const g = new Map<string, T[]>();
  for (const b of lista) {
    const k = b.data_emissao?.slice(0, 4) || 'Sem data';
    if (!g.has(k)) g.set(k, []);
    g.get(k)!.push(b);
  }
  return [...g.entries()].sort((a, b) => (a[0] === 'Sem data' ? 1 : b[0] === 'Sem data' ? -1 : b[0].localeCompare(a[0])));
}
