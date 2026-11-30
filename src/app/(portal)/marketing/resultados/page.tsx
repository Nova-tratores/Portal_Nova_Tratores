'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// /marketing/resultados — ações lado a lado: custo, apoio, funil e retorno.
//
// É a tela que responde "vale a pena repetir esta feira?". Todo indicador com
// denominador zero mostra travessão, nunca "Infinity" — o cálculo vem da lib
// pura lib/marketing/roi.ts, testada no vitest.
//
// 30/11/2026 (José: "deixa mais dinâmica e moderna"): kit "branco limpo" — no topo, em vez de 8 cartões iguais,
// o SALDO grande com a conta montada (margem + apoio − investido) e o RETORNO ao lado; depois o caminho do dinheiro
// (investido → apoio → custo líquido → receita → margem), o funil leads → vendas e cada campanha num cartão com
// a barra "investido × o que voltou". Só apresentação: totais e ordenação são os mesmos de antes.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarDays, MapPin } from 'lucide-react';
import { TIPOS_ACAO, rotulo } from '@/lib/marketing/tipos';
import RegrasRetorno from '@/components/marketing/RegrasRetorno';
import { apiGet, brl, multiplicador, pct, periodoBR, AvisoMigracao, Erro } from '@/components/marketing/ui';
import { ATENCAO, BOM, BORDA, BORDA_FORTE, EstiloNP, FUNDO, INFO, MARCA, SUP2, SUP3, T1, T2, T3, campoNP } from '@/components/marketing/redes/np';

type Ordem = 'roi' | 'custo' | 'receita' | 'leads' | 'data';

const SUAVE = { marca: 'var(--nt-marca-suave, #FDECEC)', marcaTxt: 'var(--nt-marca-texto, #A11A1F)', atencao: 'var(--nt-atencao-suave, #FDF3E1)', bom: 'var(--nt-bom-suave, #E7F4EC)' };
const NUM_GRANDE: CSSProperties = { fontSize: 'clamp(28px, 3.4vw, 40px)', fontWeight: 600, lineHeight: 1.05, letterSpacing: '-0.02em', overflowWrap: 'anywhere' };
const ORDENS: { id: Ordem; label: string }[] = [
  { id: 'data', label: 'Mais recentes' },
  { id: 'roi', label: 'Maior retorno' },
  { id: 'receita', label: 'Maior receita' },
  { id: 'custo', label: 'Maior custo' },
  { id: 'leads', label: 'Mais leads' },
];

/** Barra horizontal que cresce ao aparecer (np-barra). valor em %. */
function Barra({ valor, cor: c, alto = 10 }: { valor: number; cor: string; alto?: number }) {
  return (
    <span style={{ display: 'block', height: alto, borderRadius: 999, background: SUP3, overflow: 'hidden' }}>
      <span className="np-barra" style={{ display: 'block', height: '100%', width: `${Math.max(valor > 0 ? 2 : 0, Math.min(100, valor))}%`, background: c, borderRadius: 999 }} />
    </span>
  );
}

/** Retorno numa pílula: verde paga a conta, âmbar não pagou, cinza quando não há custo pra dividir. */
function PilulaRetorno({ roi, grande = false }: { roi: number | null; grande?: boolean }) {
  const c = roi === null ? T3 : roi >= 1 ? BOM : ATENCAO;
  const fundo = roi === null ? SUP2 : roi >= 1 ? SUAVE.bom : SUAVE.atencao;
  return (
    <span title={roi === null ? 'Sem custo líquido: não dá pra dividir.' : 'Margem dividida pelo custo líquido.'}
      style={{ display: 'inline-flex', alignItems: 'center', fontSize: grande ? 15 : 13, fontWeight: 600, padding: grande ? '4px 12px' : '2px 10px', borderRadius: 999, background: fundo, color: c, whiteSpace: 'nowrap' }}>
      {roi === null ? 'sem custo' : `${multiplicador(roi)} retorno`}
    </span>
  );
}

/** Um termo da conta do saldo: legenda pequena em cima, valor embaixo. */
function Termo({ legenda, valor, cor: c = T1 }: { legenda: string; valor: string; cor?: string }) {
  return (
    <span style={{ display: 'grid', gap: 2, padding: '8px 12px', borderRadius: 10, background: SUP2, minWidth: 0 }}>
      <span style={{ fontSize: 13, color: T2 }}>{legenda}</span>
      <span style={{ fontSize: 15, fontWeight: 600, color: c, overflowWrap: 'anywhere' }}>{valor}</span>
    </span>
  );
}

const Operador = ({ s }: { s: string }) => <span aria-hidden style={{ fontSize: 17, fontWeight: 600, color: T3 }}>{s}</span>;

export default function ResultadosPage() {
  const [linhas, setLinhas] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [migracao, setMigracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [fAno, setFAno] = useState('');
  const [fTipo, setFTipo] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('data');

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const q = new URLSearchParams();
      if (fAno) q.set('ano', fAno);
      if (fTipo) q.set('tipo', fTipo);
      const r = await apiGet<any>(`/api/marketing/resultados?${q}`);
      setLinhas(r.resultados ?? []);
    } catch (e: any) {
      if (e?.corpo?.migracaoFaltando) setMigracao(true);
      else setErro(e?.message || 'Não foi possível carregar os resultados.');
    } finally {
      setCarregando(false);
    }
  }, [fAno, fTipo]);

  useEffect(() => { carregar(); }, [carregar]);

  const ordenadas = useMemo(() => {
    const v = [...linhas];
    v.sort((a, b) => {
      if (ordem === 'roi') return (b.roi.roi ?? -1) - (a.roi.roi ?? -1);
      if (ordem === 'custo') return b.roi.custoConfirmado - a.roi.custoConfirmado;
      if (ordem === 'receita') return b.roi.receitaAtribuida - a.roi.receitaAtribuida;
      if (ordem === 'leads') return b.roi.leads - a.roi.leads;
      return String(b.acao.data_inicio ?? '').localeCompare(String(a.acao.data_inicio ?? ''));
    });
    return v;
  }, [linhas, ordem]);

  const totais = useMemo(() => {
    let custo = 0, apoio = 0, receita = 0, margem = 0, leads = 0, vendas = 0, estimada = false;
    for (const l of linhas) {
      custo += l.roi.custoConfirmado;
      apoio += l.roi.apoioRecebido;
      receita += l.roi.receitaAtribuida;
      margem += l.roi.margemAtribuida ?? 0;
      estimada = estimada || !!l.roi.margemEstimada;
      leads += l.roi.leads;
      vendas += l.roi.vendasN;
    }
    const liquido = custo - apoio;
    // Retorno pela MARGEM (23/11/2026) — mesma fórmula de lib/marketing/roi.ts
    return { custo, apoio, receita, margem, estimada, leads, vendas, liquido, roi: liquido > 0 ? margem / liquido : null };
  }, [linhas]);

  const anos = useMemo(() => {
    const agora = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, i) => agora + 1 - i);
  }, []);

  if (migracao) return <AvisoMigracao />;

  const saldo = totais.margem + totais.apoio - totais.custo;
  const corSaldo = saldo < 0 ? MARCA : saldo > 0 ? BOM : T1;
  const conversao = totais.leads > 0 ? totais.vendas / totais.leads : null;
  const temDados = !carregando && linhas.length > 0;

  const pilula = (ativo: boolean): CSSProperties => ({ font: 'inherit', fontSize: 15, minHeight: 40, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    background: ativo ? FUNDO : 'transparent', color: ativo ? T1 : T2, fontWeight: ativo ? 600 : 400, boxShadow: ativo ? '0 1px 3px rgba(17,17,19,.12)' : 'none' });

  // Caminho do dinheiro: cada etapa com o sinal da conta, pra ler da esquerda pra direita.
  const etapas: { legenda: string; valor: string; nota: string; cor: string }[] = [
    { legenda: 'Investido', valor: brl(totais.custo), nota: 'o que a campanha custou', cor: T1 },
    { legenda: 'Apoio recebido', valor: brl(totais.apoio), nota: 'a fábrica devolveu', cor: totais.apoio > 0 ? BOM : T1 },
    { legenda: 'Custo líquido', valor: brl(totais.liquido), nota: 'saiu do bolso da casa', cor: T1 },
    { legenda: 'Receita', valor: brl(totais.receita), nota: 'vendas dentro da janela', cor: T1 },
    { legenda: totais.estimada ? 'Margem (estimada)' : 'Margem', valor: brl(totais.margem), nota: totais.estimada ? 'venda sem custo usa o % padrão' : 'venda menos o custo da máquina', cor: totais.margem > 0 ? BOM : T1 },
  ];

  return (
    <div style={{ padding: '20px 16px 32px', maxWidth: 1400, margin: '0 auto', display: 'grid', gap: 24, color: T1, fontVariantNumeric: 'tabular-nums' }}>
      <EstiloNP />
      {/* "Regras do retorno" vem com o botão do kit antigo; aqui ele ganha a cara de bt(T2) sem mexer no componente. */}
      <style>{`
        .res-regras > button { min-height: 44px !important; padding: 8px 16px !important; border-radius: 10px !important; font: inherit !important; font-size: 15px !important;
          font-weight: 400 !important; gap: 8px !important; cursor: pointer; background: ${FUNDO} !important; color: ${T2} !important;
          border: 1px solid color-mix(in srgb, ${T2} 35%, ${BORDA_FORTE}) !important; transition: transform .15s ease, box-shadow .15s ease; }
        .res-regras > button:hover { transform: translateY(-1px); box-shadow: 0 1px 3px rgba(17,17,19,.12); }
      `}</style>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <span style={{ display: 'grid', gap: 2, flex: '1 1 280px' }}>
          <span style={{ fontSize: 24, fontWeight: 600 }}>Resultados</span>
          <span style={{ fontSize: 13, color: T2 }}>Quanto cada campanha custou, o que a fábrica devolveu e quanto voltou em venda.</span>
        </span>
        <span className="res-regras"><RegrasRetorno onSalvo={carregar} /></span>
      </div>

      {erro && <Erro>{erro}</Erro>}

      {carregando && !linhas.length ? (
        <div style={{ display: 'grid', gap: 14 }}>
          <span style={{ height: 180, borderRadius: 16, background: SUP2 }} />
          <span style={{ height: 96, borderRadius: 16, background: SUP2 }} />
          {[0, 1].map((i) => <span key={i} style={{ height: 140, borderRadius: 16, background: SUP2 }} />)}
        </div>
      ) : (
        <>
          {temDados && (
            <>
              {/* HERÓI: saldo com a conta montada + retorno ao lado */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <section className="np-entra" style={{ flex: '2 1 420px', display: 'grid', gap: 14, alignContent: 'start', padding: '20px 22px', borderRadius: 16, border: `1px solid ${saldo < 0 ? SUAVE.marca : BORDA}`, background: FUNDO, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 15, color: T2 }}>Saldo das campanhas</span>
                    <span style={{ fontSize: 13, fontWeight: 600, padding: '2px 10px', borderRadius: 999, background: saldo < 0 ? SUAVE.marca : saldo > 0 ? SUAVE.bom : SUP2, color: saldo < 0 ? SUAVE.marcaTxt : saldo > 0 ? BOM : T2 }}>
                      {saldo < 0 ? 'no prejuízo' : saldo > 0 ? 'no lucro' : 'empatado'}
                    </span>
                  </span>
                  <span style={{ ...NUM_GRANDE, color: corSaldo }}>{brl(saldo)}</span>
                  <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <Termo legenda={totais.estimada ? 'Margem (estimada)' : 'Margem das vendas'} valor={brl(totais.margem)} cor={totais.margem > 0 ? BOM : T1} />
                    <Operador s="+" />
                    <Termo legenda="Apoio recebido" valor={brl(totais.apoio)} cor={totais.apoio > 0 ? BOM : T1} />
                    <Operador s="−" />
                    <Termo legenda="Investido" valor={brl(totais.custo)} />
                    <Operador s="=" />
                    <Termo legenda="Saldo" valor={brl(saldo)} cor={corSaldo} />
                  </span>
                </section>

                <section className="np-entra" style={{ flex: '1 1 260px', display: 'grid', gap: 8, alignContent: 'start', padding: '18px 20px', borderRadius: 16, background: SUP2, minWidth: 0, animationDelay: '70ms' }}>
                  <span style={{ fontSize: 13, color: T2 }}>Retorno</span>
                  <span style={{ ...NUM_GRANDE, color: totais.roi === null ? T3 : totais.roi >= 1 ? BOM : ATENCAO }}>
                    {totais.roi === null ? '0,0x' : multiplicador(totais.roi)}
                  </span>
                  <span style={{ fontSize: 13, color: T2 }}>
                    {totais.roi === null
                      ? 'Sem custo líquido: o apoio cobriu tudo ou não houve gasto.'
                      : `Cada R$ 1 que saiu do bolso voltou ${multiplicador(totais.roi).replace('x', '')} em margem.`}
                    {totais.estimada ? ' Margem estimada.' : ''}
                  </span>
                </section>
              </div>

              {/* CAMINHO DO DINHEIRO */}
              <section className="np-entra" style={{ display: 'grid', gap: 12, padding: '18px 20px', borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, animationDelay: '140ms' }}>
                <span style={{ fontSize: 17, fontWeight: 600 }}>Caminho do dinheiro</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  {etapas.map((e, i) => (
                    <span key={e.legenda} style={{ display: 'contents' }}>
                      {i > 0 && <ArrowRight size={17} style={{ flex: 'none', color: T3 }} aria-hidden />}
                      <span style={{ flex: '1 1 150px', display: 'grid', gap: 2, padding: '10px 14px', borderRadius: 10, background: SUP2, minWidth: 0 }}>
                        <span style={{ fontSize: 13, color: T2 }}>{e.legenda}</span>
                        <span style={{ fontSize: 17, fontWeight: 600, color: e.cor, overflowWrap: 'anywhere' }}>{e.valor}</span>
                        <span style={{ fontSize: 13, color: T3 }}>{e.nota}</span>
                      </span>
                    </span>
                  ))}
                </div>
              </section>

              {/* LEADS → VENDAS */}
              <section className="np-entra" style={{ display: 'grid', gap: 12, padding: '18px 20px', borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, animationDelay: '210ms' }}>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 17, fontWeight: 600 }}>Leads que viraram venda</span>
                  <span style={{ marginLeft: 'auto', fontSize: 15, fontWeight: 600, padding: '2px 12px', borderRadius: 999, background: SUP2, color: conversao ? BOM : T2 }}>
                    {conversao === null ? 'sem leads' : `${pct(conversao, 1)} de conversão`}
                  </span>
                </span>
                <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'auto 1fr', alignItems: 'center' }}>
                  <span style={{ fontSize: 15, color: T2 }}>Leads</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ flex: 1 }}><Barra valor={totais.leads > 0 ? 100 : 0} cor={INFO} alto={14} /></span>
                    <b style={{ fontSize: 24, fontWeight: 600, minWidth: 48, textAlign: 'right' }}>{totais.leads}</b>
                  </span>
                  <span style={{ fontSize: 15, color: T2 }}>Vendas</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ flex: 1 }}><Barra valor={totais.leads > 0 ? (totais.vendas / totais.leads) * 100 : 0} cor={BOM} alto={14} /></span>
                    <b style={{ fontSize: 24, fontWeight: 600, minWidth: 48, textAlign: 'right', color: totais.vendas > 0 ? BOM : T1 }}>{totais.vendas}</b>
                  </span>
                </div>
              </section>
            </>
          )}

          {/* filtros */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select style={{ ...campoNP, width: 'auto', minHeight: 40 }} value={fAno} onChange={(e) => setFAno(e.target.value)} aria-label="Período">
              <option value="">Todo período</option>
              {anos.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select style={{ ...campoNP, width: 'auto', minHeight: 40 }} value={fTipo} onChange={(e) => setFTipo(e.target.value)} aria-label="Tipo de campanha">
              <option value="">Todos os tipos</option>
              {TIPOS_ACAO.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <span style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: SUP2, overflowX: 'auto', maxWidth: '100%' }}>
              {ORDENS.map((o) => (
                <button key={o.id} type="button" style={pilula(ordem === o.id)} onClick={() => setOrdem(o.id)}>{o.label}</button>
              ))}
            </span>
          </div>

          {ordenadas.length === 0 ? (
            <div style={{ display: 'grid', gap: 8, justifyItems: 'center', textAlign: 'center', padding: '48px 16px', borderRadius: 16, border: `1px dashed ${BORDA_FORTE}` }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>{fAno || fTipo ? 'Nenhuma campanha nesse filtro' : 'Nenhuma campanha com resultado ainda'}</span>
              <span style={{ fontSize: 15, color: T2, maxWidth: 460 }}>
                O resultado nasce dos gastos, do apoio e das vendas ligados a cada campanha. Cadastre a campanha e os números aparecem aqui sozinhos.
              </span>
              <Link href="/marketing" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 15, color: T1, fontWeight: 600, textDecoration: 'none', marginTop: 4 }}>
                Ver campanhas <ArrowUpRight size={15} />
              </Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {ordenadas.map(({ acao, roi }, k) => {
                const margem = Number(roi.margemAtribuida) || 0, apoio = Number(roi.apoioRecebido) || 0, custo = Number(roi.custoConfirmado) || 0;
                const s = margem + apoio - custo;
                const voltou = margem + apoio;
                const escala = Math.max(custo, voltou, 1);
                const dado = (rot: string, val: ReactNode, c: string = T1) => (
                  <span style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 13, color: T2 }}>{rot}</span>
                    <span style={{ fontSize: 15, fontWeight: 600, color: c, overflowWrap: 'anywhere' }}>{val}</span>
                  </span>
                );
                return (
                  <div key={acao.id} className="np-entra np-sobe"
                    style={{ display: 'grid', gap: 14, padding: '18px 20px', borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, animationDelay: `${Math.min(k, 8) * 50}ms` }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 14 }}>
                      <span style={{ display: 'grid', gap: 4, minWidth: 0, flex: '1 1 260px' }}>
                        <Link href={`/marketing/${acao.id}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 17, fontWeight: 600, color: T1, textDecoration: 'none' }}>
                          {acao.nome} <ArrowUpRight size={15} style={{ color: T3 }} />
                        </Link>
                        <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', fontSize: 13, color: T2 }}>
                          <span style={{ padding: '2px 10px', borderRadius: 999, background: SUP2, color: T1 }}>{rotulo(TIPOS_ACAO, acao.tipo)}</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><CalendarDays size={13} /> {periodoBR(acao.data_inicio, acao.data_fim)}</span>
                          {acao.cidade && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={13} /> {acao.cidade}</span>}
                        </span>
                      </span>
                      <span style={{ display: 'grid', gap: 6, justifyItems: 'end', textAlign: 'right', marginLeft: 'auto' }}>
                        <span style={{ fontSize: 13, color: T2 }}>Saldo</span>
                        <span style={{ fontSize: 24, fontWeight: 600, color: s < 0 ? MARCA : s > 0 ? BOM : T1, overflowWrap: 'anywhere' }}>{brl(s)}</span>
                        <PilulaRetorno roi={roi.roi} />
                      </span>
                    </div>

                    {/* investido × o que voltou (margem + apoio), na mesma escala */}
                    <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'minmax(90px, auto) 1fr minmax(0, auto)', alignItems: 'center', fontSize: 13 }}>
                      <span style={{ color: T2 }}>Investido</span>
                      <Barra valor={(custo / escala) * 100} cor={T3} />
                      <span style={{ fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{brl(custo)}</span>
                      <span style={{ color: T2 }}>Voltou</span>
                      <Barra valor={(voltou / escala) * 100} cor={voltou >= custo ? BOM : ATENCAO} />
                      <span style={{ fontWeight: 600, textAlign: 'right', color: voltou >= custo && voltou > 0 ? BOM : T1, overflowWrap: 'anywhere' }}>{brl(voltou)}</span>
                    </div>

                    <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(120px, 100%), 1fr))', paddingTop: 12, borderTop: `1px solid ${BORDA}` }}>
                      {dado('Apoio', brl(apoio), apoio > 0 ? BOM : T1)}
                      {dado('Custo líquido', brl(roi.custoLiquido))}
                      {dado('Receita', brl(roi.receitaAtribuida))}
                      {dado('Margem', brl(margem), margem > 0 ? BOM : T1)}
                      {dado('Leads', <>{roi.leads}{roi.metaLeadsPercent !== null && <span style={{ fontWeight: 400, color: T2, fontSize: 13 }}> ({pct(roi.metaLeadsPercent)} da meta)</span>}</>)}
                      {dado('Propostas · Vendas', `${roi.propostasN} · ${roi.vendasN}`)}
                      {dado('Custo por lead', roi.custoPorLead === null ? <span style={{ fontWeight: 400, color: T3 }}>sem leads</span> : brl(roi.custoPorLead))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <span style={{ fontSize: 13, color: T3 }}>Saldo = margem das vendas + apoio recebido − investido. Voltou = margem + apoio.</span>
    </div>
  );
}
