'use client';
// Proposta do negócio ligada à demonstração (30/11/2026): busca + escolha (usada na ficha e na Nova demonstração).
// As do mesmo CPF/CNPJ da remessa vêm primeiro; a busca acha por nº, cliente, modelo ou CPF/CNPJ.
import { useEffect, useRef, useState } from 'react';
import { Search, FileSignature, ExternalLink } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';

export interface PropostaDemo {
  id: number; cliente: string; documento: string; cidade: string; maquina: string; valor: number; status: string | null;
  vendedor: string; criadoEm: string | null; deletada: boolean; mesmoCliente: boolean;
}
const brl = (n: number) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Uma linha de proposta (cartão compacto). */
export function LinhaProposta({ p, extra }: { p: PropostaDemo; extra?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13.5 }}>
      <FileSignature size={15} color="var(--mx-fg-red, #b91c1c)" />
      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
        <b>#{p.id}</b> · {p.cliente || '—'}{p.maquina ? ` · ${p.maquina}` : ''}
        <div style={{ fontSize: 12, color: 'var(--text-light)' }}>
          {brl(p.valor)}{p.status ? ` · ${p.status}` : ''}{p.vendedor ? ` · ${p.vendedor}` : ''}{p.cidade ? ` · ${p.cidade}` : ''}
          {!p.mesmoCliente && <span style={{ color: 'var(--mx-fg-amber, #b45309)' }}> · outro CPF/CNPJ ({p.documento || 'sem documento'})</span>}
        </div>
      </div>
      <a href={`/propostas?id=${p.id}`} target="_blank" rel="noreferrer" className="rm-btn peq" style={{ textDecoration: 'none' }}>
        <ExternalLink size={13} /> Abrir
      </a>
      {extra}
    </div>
  );
}

/** Busca e escolhe uma proposta. `doc` = CPF/CNPJ do cliente da demonstração. */
export function EscolherProposta({ doc, onEscolher, ocupado }: { doc: string; onEscolher: (p: PropostaDemo) => void; ocupado?: boolean }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<PropostaDemo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState('');
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetchAuth(`/api/remessas?propostas=${encodeURIComponent(q)}&doc=${encodeURIComponent(doc || '')}`);
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
        if (n === seq.current) { setRes(j.propostas || []); setErro(''); }
      } catch (e) { if (n === seq.current) setErro((e as Error).message); } finally { if (n === seq.current) setBuscando(false); }
    }, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, doc]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ position: 'relative' }}>
        <Search size={15} style={{ position: 'absolute', left: 10, top: 12, opacity: .5 }} />
        <input className="rm-input" style={{ paddingLeft: 32 }} placeholder="Nº da proposta, cliente ou modelo" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {erro && <div className="rm-erro">{erro}</div>}
      {buscando && !res.length && <div style={{ fontSize: 13, color: 'var(--text-light)' }}>Buscando…</div>}
      {!buscando && !res.length && !erro && (
        <div style={{ fontSize: 13, color: 'var(--text-light)' }}>{q ? 'Nenhuma proposta achada.' : 'Nenhuma proposta com este CPF/CNPJ. Busque pelo nº, cliente ou modelo.'}</div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
        {res.map((p) => (
          <div key={p.id} className="rm-card" style={{ padding: 10 }}>
            <LinhaProposta p={p} extra={<button className="rm-btn pri peq" disabled={ocupado} onClick={() => onEscolher(p)}>Ligar esta</button>} />
          </div>
        ))}
      </div>
    </div>
  );
}
