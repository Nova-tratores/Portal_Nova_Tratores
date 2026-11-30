'use client';
// Site → Pedidos do site (José, 10/11/2026): pedidos de proposta que chegam pela página de crédito do site.
// O cliente já foi para o WhatsApp; aqui fica o registro para ninguém esquecer de responder.
// 30/11/2026 (José: "deixa essa aba mais dinâmica e moderna"): kit "branco limpo" — funil em números grandes,
// lista com status em pílula e o detalhe numa gaveta lateral (regra do design: detalhe abre em gaveta).
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { fetchAuth } from '@/lib/auth/client';
import SubAbas, { ABAS_PEDIDOS_CATALOGO } from '@/components/marketing/redes/SubAbas';
import { Aviso, quando, real, tela } from '@/components/marketing/redes/ui';
import { ATENCAO, BOM, BORDA, BORDA_FORTE, FUNDO, INFO, MARCA, SUP2, SUP3, T1, T2, T3, bt, campoNP, ic } from '@/components/marketing/redes/np';

type Pedido = {
  id: string; criado_em: string; nome: string; telefone: string; cidade: string | null; interesse: string | null
  linha: string | null; valor: number | null; usado: boolean; obs: string | null; origem: string | null
  simulacao: { programa?: string; parcela?: number; parcelas?: number; periodo?: string } | null
  status: string; responsavel_nome: string | null; atendido_em: string | null; notas: string | null
};

// cor = significado (vermelho só para "Novo", que pede ação)
const STATUS: { id: string; rotulo: string; cor: string; suave: string; icone: string }[] = [
  { id: 'novo', rotulo: 'Novo', cor: 'var(--nt-marca-texto, #A11A1F)', suave: 'var(--nt-marca-suave, #FDECEC)', icone: 'fa-bell' },
  { id: 'em_contato', rotulo: 'Em contato', cor: ATENCAO, suave: 'var(--nt-atencao-suave, #FDF3E1)', icone: 'fa-comments' },
  { id: 'proposta', rotulo: 'Proposta enviada', cor: INFO, suave: 'var(--nt-info-suave, #E6F0F8)', icone: 'fa-file-signature' },
  { id: 'ganho', rotulo: 'Vendido', cor: BOM, suave: 'var(--nt-bom-suave, #E7F4EC)', icone: 'fa-handshake' },
  { id: 'perdido', rotulo: 'Perdido', cor: T2, suave: SUP2, icone: 'fa-xmark' },
  { id: 'descartado', rotulo: 'Descartado', cor: T3, suave: SUP2, icone: 'fa-trash' },
];
const LINHA: Record<string, string> = {
  pronaf1: 'Pronaf (renda até R$ 150 mil)', pronaf5: 'Pronaf (renda acima de R$ 150 mil)', pronamp: 'Pronamp',
  moderfrota: 'Moderfrota', finame: 'FINAME', consorcio: 'Consórcio Mahindra', 'nao-sei': 'Não sabe a linha',
};
const FILTROS: [string, string][] = [['abertos', 'Em aberto'], ['todos', 'Todos'], ['perdido', 'Perdidos'], ['descartado', 'Descartados']];
const st = (id: string) => STATUS.find((s) => s.id === id) || STATUS[0];
const whats = (tel: string) => { const d = tel.replace(/\D/g, ''); return `https://wa.me/${d.length <= 11 ? `55${d}` : d}`; };
const iniciais = (n: string) => n.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

function Selo({ id }: { id: string }) {
  const s = st(id);
  return <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13, padding: '2px 10px', borderRadius: 999, background: s.suave, color: s.cor, whiteSpace: 'nowrap' }}>{ic(s.icone)}{s.rotulo}</span>;
}

export default function PedidosSitePage() {
  return <Suspense fallback={null}><Pedidos /></Suspense>;
}

function Pedidos() {
  const busca = useSearchParams();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState<string>('abertos');
  const [aberto, setAberto] = useState<string | null>(busca?.get('id') ?? null);
  const [rascunhoNotas, setRascunhoNotas] = useState<{ id: string; txt: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const r = await fetchAuth('/api/marketing/pedidos?dias=365');
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setErro(j.erro || 'Não consegui carregar os pedidos.'); setPedidos([]); return; }
    setErro(''); setPedidos(j.pedidos);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(); const t = setInterval(carregar, 60_000); return () => clearInterval(t); }, [carregar]);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);

  const conta = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of pedidos || []) c[p.status] = (c[p.status] || 0) + 1;
    return c;
  }, [pedidos]);
  const lista = useMemo(() => (pedidos || []).filter((p) =>
    filtro === 'todos' ? true : filtro === 'abertos' ? ['novo', 'em_contato', 'proposta'].includes(p.status) : p.status === filtro,
  ), [pedidos, filtro]);
  const atual = (pedidos || []).find((p) => p.id === aberto) || null;
  const notas = rascunhoNotas && rascunhoNotas.id === atual?.id ? rascunhoNotas.txt : atual?.notas || '';
  const setNotas = (txt: string) => atual && setRascunhoNotas({ id: atual.id, txt });
  const total = pedidos?.length || 0;

  async function mudar(corpo: Record<string, unknown>) {
    if (!atual) return;
    setSalvando(true);
    const r = await fetchAuth('/api/marketing/pedidos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: atual.id, ...corpo }) });
    const j = await r.json().catch(() => ({}));
    setSalvando(false);
    if (!r.ok || !j.ok) { alert(j.erro || 'Não consegui salvar.'); return; }
    setPedidos((ps) => (ps || []).map((p) => (p.id === atual.id ? j.pedido : p)));
  }

  // funil: Novo → Em contato → Proposta → Vendido (toque filtra)
  const etapa = (id: string, legenda: string, k: number) => {
    const n = conta[id] || 0, ativo = filtro === id;
    const pede = id === 'novo' && n > 0;
    return (
      <button key={id} type="button" onClick={() => setFiltro(ativo ? 'abertos' : id)} className="np-entra np-sobe"
        style={{ display: 'grid', gap: 6, alignContent: 'start', textAlign: 'left', font: 'inherit', cursor: 'pointer', padding: '18px 20px', borderRadius: 16, minWidth: 0, position: 'relative',
          background: ativo ? FUNDO : SUP2, border: `1px solid ${ativo ? BORDA_FORTE : 'transparent'}`, color: T1, animationDelay: `${k * 70}ms` }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: T2 }}>
          {pede && <span style={{ width: 8, height: 8, borderRadius: 999, background: MARCA }} />}{legenda}
          {k < 3 && <span style={{ marginLeft: 'auto', color: T3 }}>{ic('fa-arrow-right')}</span>}
        </span>
        <span style={{ fontSize: 40, fontWeight: 600, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', color: pede ? MARCA : T1 }}>{n}</span>
        <span style={{ fontSize: 13, color: T2 }}>{pede ? 'esperando resposta' : total ? `${Math.round((n / total) * 100)}% dos pedidos` : 'nenhum ainda'}</span>
      </button>
    );
  };

  return (
    <div style={{ ...tela, color: T1 }}>
      <SubAbas abas={ABAS_PEDIDOS_CATALOGO} />
      {erro && <Aviso>{erro}</Aviso>}

      <section style={{ display: 'grid', gap: 10 }}>
        <span style={{ fontSize: 13, color: T2 }}>Pedidos de proposta que chegam pelo site, no último ano · toque para filtrar</span>
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))' }}>
          {etapa('novo', 'Novos', 0)}
          {etapa('em_contato', 'Em contato', 1)}
          {etapa('proposta', 'Proposta enviada', 2)}
          {etapa('ganho', 'Vendidos', 3)}
        </div>
      </section>

      <span style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: SUP2, justifySelf: 'start', flexWrap: 'wrap' }}>
        {FILTROS.map(([id, rot]) => {
          const ativo = filtro === id;
          return (
            <button key={id} type="button" onClick={() => setFiltro(id)}
              style={{ font: 'inherit', fontSize: 15, minHeight: 40, padding: '0 16px', borderRadius: 999, border: 'none', cursor: 'pointer',
                background: ativo ? FUNDO : 'transparent', color: ativo ? T1 : T2, fontWeight: ativo ? 600 : 400, boxShadow: ativo ? '0 1px 3px rgba(17,17,19,.12)' : 'none' }}>
              {rot}
            </button>
          );
        })}
      </span>

      {pedidos === null ? (
        <div style={{ display: 'grid', gap: 8 }}>{[0, 1, 2].map((i) => <span key={i} style={{ height: 68, borderRadius: 16, background: SUP2 }} />)}</div>
      ) : !lista.length ? (
        <div style={{ display: 'grid', gap: 8, justifyItems: 'center', textAlign: 'center', padding: '48px 16px', borderRadius: 16, border: `1px dashed ${BORDA_FORTE}` }}>
          <span style={{ width: 48, height: 48, borderRadius: 999, display: 'grid', placeItems: 'center', background: SUP2, color: T2, fontSize: 20 }}>{ic('fa-inbox')}</span>
          <span style={{ fontSize: 17, fontWeight: 600 }}>{filtro === 'abertos' ? 'Nenhum pedido esperando' : 'Nada por aqui'}</span>
          <span style={{ fontSize: 15, color: T2, maxWidth: 460 }}>Os pedidos chegam quando alguém pede proposta na página de crédito do site. Assim que chegar um, ele aparece aqui com o WhatsApp da pessoa.</span>
          {filtro !== 'todos' && total > 0 && <button type="button" style={{ ...bt(T1), marginTop: 6 }} onClick={() => setFiltro('todos')}>Ver todos os {total}</button>}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {lista.map((p, k) => (
            <button key={p.id} type="button" onClick={() => setAberto(p.id)} className="np-entra np-sobe"
              style={{ display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) auto', gap: 14, alignItems: 'center', padding: '12px 16px', borderRadius: 16, border: `1px solid ${aberto === p.id ? BORDA_FORTE : BORDA}`,
                background: FUNDO, color: T1, font: 'inherit', textAlign: 'left', cursor: 'pointer', animationDelay: `${Math.min(k, 10) * 40}ms` }}>
              <span style={{ width: 44, height: 44, borderRadius: 999, display: 'grid', placeItems: 'center', background: st(p.status).suave, color: st(p.status).cor, fontWeight: 600, fontSize: 15 }}>{iniciais(p.nome)}</span>
              <span style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 15, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nome}{p.cidade ? <span style={{ fontWeight: 400, color: T2 }}> · {p.cidade}</span> : ''}</span>
                <span style={{ fontSize: 13, color: T2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {ic('fa-tractor')} {p.interesse || 'Máquina não escolhida'}{p.valor ? ` · ${real(p.valor)}` : ''}{p.responsavel_nome ? ` · com ${p.responsavel_nome}` : ''}
                </span>
              </span>
              <span style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
                <Selo id={p.status} />
                <span style={{ fontSize: 13, color: T3 }}>{quando(p.criado_em)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* detalhe em gaveta lateral */}
      {atual && (
        <div role="dialog" aria-modal="true" onClick={() => setAberto(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.35)', display: 'flex', justifyContent: 'flex-end' }}>
          <div onClick={(e) => e.stopPropagation()} className="np-gaveta"
            style={{ width: 'min(480px, 100%)', height: '100%', overflowY: 'auto', background: FUNDO, borderLeft: `1px solid ${BORDA}`, boxShadow: '0 8px 24px rgba(17,17,19,.10)', padding: 24, display: 'grid', gap: 20, alignContent: 'start', color: T1 }}>
            <style>{`.np-gaveta{animation:npGaveta .25s cubic-bezier(.2,.8,.2,1) both}@keyframes npGaveta{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion: reduce){.np-gaveta{animation:none}}`}</style>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <span style={{ width: 52, height: 52, flex: 'none', borderRadius: 999, display: 'grid', placeItems: 'center', background: st(atual.status).suave, color: st(atual.status).cor, fontWeight: 600, fontSize: 17 }}>{iniciais(atual.nome)}</span>
              <span style={{ display: 'grid', gap: 4, minWidth: 0, flex: 1 }}>
                <span style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.15 }}>{atual.nome}</span>
                <span style={{ fontSize: 13, color: T2 }}>{atual.cidade || 'Cidade não informada'} · pedido {quando(atual.criado_em)}</span>
              </span>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(null)} style={{ ...bt(T2), minHeight: 40, padding: '0 12px' }}>{ic('fa-xmark')}</button>
            </div>

            <a href={whats(atual.telefone)} target="_blank" rel="noopener" style={{ ...bt(BOM, true), textDecoration: 'none', justifyContent: 'center', minHeight: 48 }}>
              <i className="fa-brands fa-whatsapp" /> Chamar no WhatsApp · {atual.telefone}
            </a>

            <div style={{ display: 'grid', gap: 8 }}>
              <span style={{ fontSize: 13, color: T2 }}>Em que pé está</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {STATUS.map((s) => {
                  const ativo = atual.status === s.id;
                  return (
                    <button key={s.id} type="button" disabled={salvando || ativo} onClick={() => mudar({ status: s.id })}
                      style={{ font: 'inherit', fontSize: 13, minHeight: 36, padding: '0 12px', borderRadius: 999, cursor: ativo ? 'default' : 'pointer', opacity: salvando ? 0.6 : 1,
                        border: `1px solid ${ativo ? 'transparent' : BORDA_FORTE}`, background: ativo ? s.suave : 'transparent', color: ativo ? s.cor : T2, fontWeight: ativo ? 600 : 400 }}>
                      {ativo && ic(s.icone)} {s.rotulo}
                    </button>
                  );
                })}
              </div>
              {!atual.responsavel_nome && (
                <button type="button" disabled={salvando} style={{ ...bt(T1), justifySelf: 'start' }} onClick={() => mudar({ assumir: true, status: atual.status === 'novo' ? 'em_contato' : atual.status })}>
                  {ic('fa-hand')} Assumir este pedido
                </button>
              )}
            </div>

            <dl style={{ margin: 0, display: 'grid', gap: 1, gridTemplateColumns: '1fr 1fr', borderRadius: 16, overflow: 'hidden', background: BORDA }}>
              {[
                ['Máquina', atual.interesse || 'Ainda não sabe'],
                ['Linha de crédito', LINHA[atual.linha || ''] || 'Não informou'],
                ['Quer financiar', atual.valor ? real(atual.valor) : 'Não informou'],
                ['Usado na troca', atual.usado ? 'Sim' : 'Não'],
                ['Simulou no site', atual.simulacao?.parcela ? `${atual.simulacao.parcelas}× ${real(atual.simulacao.parcela)} (${atual.simulacao.periodo})` : 'Não'],
                ['Responsável', atual.responsavel_nome || 'Ninguém assumiu'],
              ].map(([k, v]) => (
                <div key={k} style={{ background: SUP2, padding: '12px 14px', display: 'grid', gap: 2 }}>
                  <dt style={{ fontSize: 13, color: T2 }}>{k}</dt><dd style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{v}</dd>
                </div>
              ))}
            </dl>

            {atual.obs && (
              <div style={{ display: 'grid', gap: 6 }}>
                <span style={{ fontSize: 13, color: T2 }}>O que a pessoa escreveu</span>
                <p style={{ margin: 0, padding: '12px 14px', borderRadius: '4px 16px 16px 16px', background: SUP3, fontSize: 15, lineHeight: 1.5 }}>{atual.obs}</p>
              </div>
            )}

            <label style={{ display: 'grid', gap: 6 }}>
              <span style={{ fontSize: 13, color: T2 }}>Anotações internas</span>
              <textarea rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} style={{ ...campoNP, minHeight: 90, resize: 'vertical' }} placeholder="Ex.: liguei, volta a falar na quinta" />
            </label>
            <button type="button" disabled={salvando || notas === (atual.notas || '')} style={{ ...bt(T1), justifySelf: 'start' }} onClick={() => mudar({ notas })}>
              {ic('fa-floppy-disk')} Salvar anotação
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
