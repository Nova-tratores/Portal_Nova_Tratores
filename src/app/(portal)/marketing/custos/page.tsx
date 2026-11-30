'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// /marketing/custos — investimento de marketing consolidado, de todas as ações.
//
// Responde "quanto a empresa gastou com marketing neste ano e em quê", que é a
// pergunta que hoje ninguém consegue responder sem abrir planilha.
//
// 30/11/2026 (José: "deixa mais dinâmica e moderna, e dividindo por mês e ano"): kit "branco limpo".
// Ano em pílulas, gráfico de barras por mês (clicar num mês filtra a lista), lançamentos agrupados
// por mês e recolhíveis, categoria e campanha em barras neutras. Os dados e a API são os mesmos.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { TriangleAlert, ChevronDown, ArrowUpRight, X } from 'lucide-react';
import { CATEGORIAS_CUSTO, ORIGENS_CUSTO, TIPOS_ACAO, rotulo } from '@/lib/marketing/tipos';
import { totaisCusto, rankingCategorias, divergente, parseValorMisto } from '@/lib/marketing/custos';
import { apiGet, brl, dataBR, AvisoMigracao, Erro } from '@/components/marketing/ui';
import { ATENCAO, BORDA, BORDA_FORTE, EstiloNP, FUNDO, MARCA, SUP2, SUP3, T1, T2, T3, bt, campoNP } from '@/components/marketing/redes/np';
import RequisicaoDoCusto from '@/components/marketing/RequisicaoDoCusto';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const SUAVE = { atencao: 'var(--nt-atencao-suave, #FDF3E1)' };
/** Dia de Brasília (AAAA-MM-DD). */
const hojeISO = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
/** Valor que o lançamento pesa (com rateio) — a mesma conta que a tela já fazia. */
const valorDe = (c: any) => parseValorMisto(c.valor) * (Number(c.rateio_percent ?? 100) / 100);
/** "2026-03" -> "Março 2026". */
const nomeMes = (chave: string) => {
  const [a, m] = chave.split('-');
  const i = Number(m) - 1;
  return MESES[i] ? `${MESES[i]} ${a}` : 'Sem data';
};

function Barra({ valor, cor = T1, alto = 8 }: { valor: number; cor?: string; alto?: number }) {
  return (
    <span style={{ display: 'block', height: alto, borderRadius: 999, background: SUP3, overflow: 'hidden' }}>
      <span className="np-barra" style={{ display: 'block', height: '100%', width: `${Math.max(valor ? 2 : 0, Math.min(100, valor))}%`, background: cor, borderRadius: 999 }} />
    </span>
  );
}

export default function CustosGeraisPage() {
  const [custos, setCustos] = useState<any[]>([]);
  const [acoes, setAcoes] = useState<Record<string, any>>({});
  const [carregando, setCarregando] = useState(true);
  const [migracao, setMigracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // null = "automático": o ano de hoje, se tiver lançamento nele; '' = todos os anos.
  const [fAno, setFAno] = useState<string | null>(null);
  const [fMes, setFMes] = useState('');          // "AAAA-MM" escolhido no gráfico ('' = todos)
  const [fCategoria, setFCategoria] = useState('');
  const [fAcao, setFAcao] = useState('');
  const [reqAberta, setReqAberta] = useState<string | null>(null);
  const [foco, setFoco] = useState<string | null>(null);   // coluna do gráfico sob o mouse/dedo
  const [trocados, setTrocados] = useState<Set<string>>(new Set());   // grupos que a pessoa abriu/fechou
  const [hoje] = useState(hojeISO);

  const carregar = useCallback(async () => {
    try {
      const r = await apiGet<any>('/api/marketing/custos');
      setCustos(r.itens ?? []);
      setAcoes(r.acoes ?? {});
    } catch (e: any) {
      if (e?.corpo?.migracaoFaltando) setMigracao(true);
      else setErro(e?.message || 'Não foi possível carregar os custos.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  // Data que vale pro lançamento: a do custo; sem ela, o início da ação; sem ela, quando foi criado.
  const refDe = useCallback((c: any) => String(c.data || acoes[c.acao_id]?.data_inicio || c.criado_em || ''), [acoes]);

  const anos = useMemo(() => {
    const s = new Set<string>();
    for (const c of custos) {
      const ref = refDe(c);
      if (ref) s.add(ref.slice(0, 4));
    }
    return [...s].sort().reverse();
  }, [custos, refDe]);

  const anoAtual = hoje.slice(0, 4);
  const mesAtual = hoje.slice(0, 7);
  const ano = fAno ?? (anos.includes(anoAtual) ? anoAtual : '');

  // Filtro de ano/categoria/ação (o gráfico de meses usa esta, para os outros meses não sumirem).
  const base = useMemo(() => custos.filter((c) => {
    if (fCategoria && c.categoria !== fCategoria) return false;
    if (fAcao && c.acao_id !== fAcao) return false;
    if (ano && refDe(c).slice(0, 4) !== ano) return false;
    return true;
  }), [custos, fCategoria, fAcao, ano, refDe]);

  // + o mês clicado no gráfico.
  const lista = useMemo(() => (fMes ? base.filter((c) => refDe(c).slice(0, 7) === fMes) : base), [base, fMes, refDe]);

  const t = totaisCusto(lista as any);
  const categorias = rankingCategorias(t.porCategoria);
  const maiorCat = categorias[0]?.valor ?? 0;

  // Por ação, da mais cara pra mais barata.
  const porAcao = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of lista) {
      if (c.status === 'cancelado') continue;
      m[c.acao_id] = (m[c.acao_id] ?? 0) + valorDe(c);
    }
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [lista]);
  const somaAcoes = porAcao.reduce((s, [, v]) => s + v, 0);

  // Colunas do gráfico: 12 meses do ano escolhido, ou um por ano quando é "Todos".
  const colunas = useMemo(() => {
    const chaves = ano ? MESES.map((_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`) : [...anos].reverse();
    const m: Record<string, { confirmado: number; previsto: number }> = {};
    for (const k of chaves) m[k] = { confirmado: 0, previsto: 0 };
    for (const c of base) {
      if (c.status === 'cancelado') continue;
      const ref = refDe(c);
      const k = ano ? ref.slice(0, 7) : ref.slice(0, 4);
      if (!m[k]) continue;
      if (c.status === 'previsto') m[k].previsto += valorDe(c);
      else m[k].confirmado += valorDe(c);
    }
    return chaves.map((k) => ({ chave: k, ...m[k], total: m[k].confirmado + m[k].previsto }));
  }, [base, ano, anos, refDe]);
  const maiorCol = Math.max(0, ...colunas.map((c) => c.total));

  // Lançamentos agrupados por mês, do mais recente para o mais antigo.
  const grupos = useMemo(() => {
    const m: Record<string, any[]> = {};
    for (const c of lista) {
      const k = refDe(c).slice(0, 7) || 'sem-data';
      (m[k] ??= []).push(c);
    }
    return Object.entries(m)
      .sort((a, b) => (a[0] === 'sem-data' ? 1 : b[0] === 'sem-data' ? -1 : b[0].localeCompare(a[0])))
      .map(([chave, itens]) => ({
        chave,
        itens: [...itens].sort((a, b) => refDe(b).localeCompare(refDe(a))),
        total: itens.reduce((s, c) => s + (c.status === 'cancelado' ? 0 : valorDe(c)), 0),
      }));
  }, [lista, refDe]);

  if (migracao) return <AvisoMigracao />;

  const pilula = (ativo: boolean): CSSProperties => ({ font: 'inherit', fontSize: 15, minHeight: 40, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    background: ativo ? FUNDO : 'transparent', color: ativo ? T1 : T2, fontWeight: ativo ? 600 : 400, boxShadow: ativo ? '0 1px 3px rgba(17,17,19,.12)' : 'none' });
  const cartao: CSSProperties = { display: 'grid', gap: 16, alignContent: 'start', padding: '18px 20px', borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, minWidth: 0 };
  const tituloSecao = (titulo: string, sub?: ReactNode) => (
    <span style={{ display: 'grid', gap: 2 }}>
      <span style={{ fontSize: 17, fontWeight: 600 }}>{titulo}</span>
      {sub && <span style={{ fontSize: 13, color: T2 }}>{sub}</span>}
    </span>
  );
  let ordem = 0;
  const kpi = (legenda: string, valor: string, contexto: ReactNode, corValor: string = T1) => (
    <div className="np-entra" style={{ display: 'grid', gap: 6, alignContent: 'start', padding: '18px 20px', borderRadius: 16, background: SUP2, minWidth: 0, animationDelay: `${ordem++ * 70}ms` }}>
      <span style={{ fontSize: 13, color: T2 }}>{legenda}</span>
      <span style={{ fontSize: 'clamp(28px, 3.4vw, 40px)', fontWeight: 600, lineHeight: 1.05, letterSpacing: '-0.02em', color: corValor, overflowWrap: 'anywhere' }}>{valor}</span>
      <span style={{ fontSize: 13, color: T2 }}>{contexto}</span>
    </div>
  );

  const escolherAno = (a: string) => { setFAno(a); setFMes(''); setFoco(null); };
  const filtrando = !!(fMes || fCategoria || fAcao);
  const limpar = () => { setFMes(''); setFCategoria(''); setFAcao(''); };
  const periodoTxt = fMes ? `em ${nomeMes(fMes)}` : ano ? `em ${ano}` : 'em todos os anos';

  // Linha acima do gráfico: o que está sob o mouse; senão o mês escolhido; senão o total do período.
  const colFoco = colunas.find((c) => c.chave === (foco ?? fMes));
  const nomeCol = (k: string) => (ano ? nomeMes(k) : k);
  const totalBase = colunas.reduce((s, c) => s + c.total, 0);

  return (
    <div style={{ padding: '20px 16px 32px', maxWidth: 1400, margin: '0 auto', display: 'grid', gap: 24, color: T1, fontVariantNumeric: 'tabular-nums' }}>
      <EstiloNP />

      <span style={{ display: 'grid', gap: 2 }}>
        <span style={{ fontSize: 24, fontWeight: 600 }}>Investimento em marketing</span>
        <span style={{ fontSize: 13, color: T2 }}>Quanto a Nova gastou com marketing, mês a mês, e em quê. Soma os custos lançados em todas as campanhas.</span>
      </span>

      {/* ano + filtros */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: SUP2, overflowX: 'auto', maxWidth: '100%' }}>
          {anos.map((a) => <button key={a} type="button" style={pilula(ano === a)} onClick={() => escolherAno(a)}>{a}</button>)}
          <button type="button" style={pilula(!ano)} onClick={() => escolherAno('')}>Todos</button>
        </span>
        <select aria-label="Categoria" style={{ ...campoNP, flex: '0 1 220px', width: 'auto' }} value={fCategoria} onChange={(e) => setFCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {CATEGORIAS_CUSTO.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select aria-label="Campanha" style={{ ...campoNP, flex: '1 1 240px', width: 'auto', minWidth: 0 }} value={fAcao} onChange={(e) => setFAcao(e.target.value)}>
          <option value="">Todas as campanhas</option>
          {Object.values(acoes).map((a: any) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
        {fMes && (
          <button type="button" onClick={() => setFMes('')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, font: 'inherit', fontSize: 13, fontWeight: 600, minHeight: 36, padding: '0 12px', borderRadius: 999, border: `1px solid ${BORDA_FORTE}`, background: FUNDO, color: T1, cursor: 'pointer' }}>
            Só {nomeMes(fMes)} <X size={14} />
          </button>
        )}
      </div>

      {erro && <Erro>{erro}</Erro>}

      {carregando ? (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))' }}>
            {[0, 1, 2, 3].map((i) => <span key={i} style={{ height: 112, borderRadius: 16, background: SUP2 }} />)}
          </div>
          <span style={{ height: 280, borderRadius: 16, background: SUP2 }} />
        </div>
      ) : custos.length === 0 ? (
        <div style={{ display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center', padding: '48px 16px', borderRadius: 16, border: `1px dashed ${BORDA_FORTE}` }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>Nenhum custo lançado ainda</span>
          <span style={{ fontSize: 15, color: T2, maxWidth: 460 }}>O custo nasce na requisição e é ligado dentro da campanha, na parte de Dinheiro. Assim que houver lançamentos, eles aparecem aqui somados por mês.</span>
          <Link href="/marketing" style={bt(MARCA, true)}>Ver campanhas</Link>
        </div>
      ) : (
        <>
          {/* números grandes */}
          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))' }}>
            {kpi('Total investido', brl(t.total), `confirmado + previsto ${periodoTxt}`)}
            {kpi('Confirmado', brl(t.confirmado), 'é o que entra no ROI')}
            {kpi('Previsto', brl(t.previsto), t.previsto > 0 ? 'ainda não confirmado' : 'nada esperando', t.previsto > 0 ? ATENCAO : T1)}
            {kpi('Lançamentos', String(lista.length), lista.length === 1 ? 'custo no período' : 'custos no período')}
            {kpi('Divergentes', String(t.divergentes), t.divergentes ? 'o documento de origem mudou de valor' : 'tudo bate com a origem', t.divergentes ? ATENCAO : T1)}
          </div>

          {/* por mês (ou por ano) */}
          <section className="np-entra" style={cartao}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between' }}>
              {tituloSecao(ano ? `Por mês em ${ano}` : 'Por ano', ano ? 'Toque numa barra para ver só aquele mês.' : 'Toque num ano para abrir os meses dele.')}
              <span style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13, color: T2 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: T1 }} />Confirmado</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: ATENCAO }} />Previsto</span>
              </span>
            </div>

            {/* linha de leitura */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 12px', minHeight: 30 }}>
              {colFoco ? (
                <>
                  <span style={{ fontSize: 15, color: T2 }}>{nomeCol(colFoco.chave)}</span>
                  <span style={{ fontSize: 24, fontWeight: 600, overflowWrap: 'anywhere' }}>{brl(colFoco.total)}</span>
                  {colFoco.previsto > 0 && <span style={{ fontSize: 13, color: T2 }}>{brl(colFoco.confirmado)} confirmado · <span style={{ color: ATENCAO }}>{brl(colFoco.previsto)} previsto</span></span>}
                </>
              ) : (
                <>
                  <span style={{ fontSize: 15, color: T2 }}>{ano ? `Total de ${ano}` : 'Total de todos os anos'}</span>
                  <span style={{ fontSize: 24, fontWeight: 600, overflowWrap: 'anywhere' }}>{brl(totalBase)}</span>
                  {ano && <span style={{ fontSize: 13, color: T2 }}>média de {brl(totalBase / 12)} por mês</span>}
                </>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(colunas.length, 1)}, minmax(0, 1fr))`, gap: 6, alignItems: 'end' }}
              onMouseLeave={() => setFoco(null)}>
              {colunas.map((c, i) => {
                const atual = ano ? c.chave === mesAtual : c.chave === anoAtual;
                const escolhido = ano ? fMes === c.chave : false;
                const apagado = (fMes && !escolhido) || (foco && foco !== c.chave);
                const alt = maiorCol > 0 ? (c.total / maiorCol) * 100 : 0;
                const hConf = c.total > 0 ? (c.confirmado / c.total) * 100 : 0;
                const rotuloCol = ano ? MESES[i].slice(0, 3).toLowerCase() : c.chave;
                return (
                  <button key={c.chave} type="button" aria-label={`${nomeCol(c.chave)}: ${brl(c.total)}`}
                    onMouseEnter={() => setFoco(c.chave)} onFocus={() => setFoco(c.chave)} onBlur={() => setFoco(null)}
                    onClick={() => (ano ? setFMes(fMes === c.chave ? '' : c.chave) : escolherAno(c.chave))}
                    style={{ display: 'grid', gridTemplateRows: '180px auto', gap: 8, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', font: 'inherit', minWidth: 0 }}>
                    <span style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', height: 180, borderRadius: 10, background: atual || escolhido ? SUP2 : 'transparent' }}>
                      <span className="np-coluna"
                        style={{ display: 'flex', flexDirection: 'column', width: '100%', height: `${Math.max(c.total > 0 ? 3 : 0, alt)}%`, borderRadius: 8, overflow: 'hidden',
                          opacity: apagado ? 0.35 : 1, transition: 'opacity .15s ease', animationDelay: `${i * 35}ms` }}>
                        <span style={{ flex: `0 0 ${100 - hConf}%`, background: ATENCAO }} />
                        <span style={{ flex: `0 0 ${hConf}%`, background: T1 }} />
                      </span>
                      {c.total === 0 && <span style={{ position: 'absolute', left: '15%', right: '15%', bottom: 0, height: 2, borderRadius: 999, background: SUP3 }} />}
                    </span>
                    <span style={{ fontSize: 13, textAlign: 'center', color: atual || escolhido ? T1 : T3, fontWeight: atual || escolhido ? 600 : 400 }}>{rotuloCol}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* categoria + campanha */}
          {lista.length > 0 && (
            <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))', alignItems: 'start' }}>
              <section className="np-entra" style={cartao}>
                {tituloSecao('Por categoria', 'Só o confirmado.')}
                {categorias.length === 0 ? (
                  <span style={{ fontSize: 15, color: T2 }}>Nenhum custo confirmado {periodoTxt}.</span>
                ) : (
                  <div style={{ display: 'grid', gap: 14 }}>
                    {categorias.map((c) => (
                      <div key={c.id} style={{ display: 'grid', gap: 6 }}>
                        <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 10px' }}>
                          <span style={{ flex: '1 1 140px', minWidth: 0, fontSize: 15, overflowWrap: 'anywhere' }}>{c.label}</span>
                          <span style={{ fontSize: 15, fontWeight: 600, overflowWrap: 'anywhere' }}>{brl(c.valor)}</span>
                          <span style={{ fontSize: 13, color: T2, minWidth: 40, textAlign: 'right' }}>{c.percent.toFixed(0)}%</span>
                        </span>
                        <Barra valor={maiorCat > 0 ? (c.valor / maiorCat) * 100 : 0} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="np-entra" style={{ ...cartao, animationDelay: '70ms' }}>
                {tituloSecao('Por campanha', 'Confirmado + previsto, da mais cara para a mais barata.')}
                {porAcao.length === 0 ? (
                  <span style={{ fontSize: 15, color: T2 }}>Nenhum custo {periodoTxt}.</span>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {porAcao.map(([id, valor]) => {
                      const p = somaAcoes > 0 ? (valor / somaAcoes) * 100 : 0;
                      return (
                        <Link key={id} href={`/marketing/${id}`} className="np-sobe"
                          style={{ display: 'grid', gap: 8, padding: '12px 14px', borderRadius: 12, border: `1px solid ${BORDA}`, background: FUNDO, color: T1, textDecoration: 'none' }}>
                          <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 10px' }}>
                            <span style={{ display: 'grid', flex: '1 1 160px', minWidth: 0 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 15, overflowWrap: 'anywhere' }}>{acoes[id]?.nome ?? 'Campanha'} <ArrowUpRight size={14} color={T3} /></span>
                              <span style={{ fontSize: 13, color: T2 }}>{rotulo(TIPOS_ACAO, acoes[id]?.tipo)}</span>
                            </span>
                            <span style={{ fontSize: 15, fontWeight: 600, overflowWrap: 'anywhere' }}>{brl(valor)}</span>
                            <span style={{ fontSize: 13, color: T2, minWidth: 40, textAlign: 'right' }}>{p.toFixed(0)}%</span>
                          </span>
                          <Barra valor={p} alto={6} />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* lançamentos por mês */}
          {lista.length === 0 ? (
            <div style={{ display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center', padding: '40px 16px', borderRadius: 16, border: `1px dashed ${BORDA_FORTE}` }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>Nenhum lançamento {periodoTxt}</span>
              <span style={{ fontSize: 15, color: T2, maxWidth: 440 }}>{filtrando ? 'Os filtros escolhidos não têm custo. Tire algum para ver mais.' : 'Escolha outro ano nas pílulas lá em cima.'}</span>
              {filtrando && <button type="button" style={bt(T2)} onClick={limpar}>Limpar filtros</button>}
            </div>
          ) : (
            <section style={{ display: 'grid', gap: 12 }}>
              {tituloSecao('Lançamentos', 'Agrupados por mês, do mais recente para o mais antigo.')}
              {grupos.map((g, gi) => {
                const aberto = (gi < 2) !== trocados.has(g.chave);
                const trocar = () => setTrocados((s) => { const n = new Set(s); if (n.has(g.chave)) n.delete(g.chave); else n.add(g.chave); return n; });
                return (
                  <div key={g.chave} className="np-entra" style={{ borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO, overflow: 'hidden', animationDelay: `${Math.min(gi, 8) * 50}ms` }}>
                    <button type="button" onClick={trocar} aria-expanded={aberto}
                      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', width: '100%', padding: '14px 18px', border: 'none', background: aberto ? SUP2 : FUNDO, color: T1, font: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                      <ChevronDown size={18} color={T2} style={{ flex: 'none', transform: aberto ? 'none' : 'rotate(-90deg)', transition: 'transform .18s ease' }} />
                      <span style={{ fontSize: 17, fontWeight: 600, flex: '1 1 160px' }}>{g.chave === 'sem-data' ? 'Sem data' : nomeMes(g.chave)}</span>
                      <span style={{ fontSize: 13, color: T2 }}>{g.itens.length} {g.itens.length === 1 ? 'lançamento' : 'lançamentos'}</span>
                      <span style={{ fontSize: 17, fontWeight: 600, overflowWrap: 'anywhere' }}>{brl(g.total)}</span>
                    </button>
                    {aberto && (
                      <div style={{ display: 'grid' }}>
                        {g.itens.map((c) => {
                          const cancelado = c.status === 'cancelado';
                          const previsto = c.status === 'previsto';
                          const div = divergente(c);
                          return (
                            <div key={c.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 16px', padding: '12px 18px', borderTop: `1px solid ${BORDA}`, opacity: cancelado ? 0.55 : 1 }}>
                              <span style={{ display: 'grid', gap: 3, flex: '1 1 300px', minWidth: 0 }}>
                                <span style={{ fontSize: 15, overflowWrap: 'anywhere', textDecoration: cancelado ? 'line-through' : 'none' }}>{c.descricao || rotulo(CATEGORIAS_CUSTO, c.categoria)}</span>
                                <span style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 6px', fontSize: 13, color: T2 }}>
                                  <Link href={`/marketing/${c.acao_id}`} style={{ color: T1, textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: BORDA_FORTE }}>{acoes[c.acao_id]?.nome ?? 'Campanha'}</Link>
                                  <span>· {rotulo(CATEGORIAS_CUSTO, c.categoria)}</span>
                                  {c.fornecedor && <span>· {c.fornecedor}</span>}
                                  {c.req_solicitante && <span>· pedida por {c.req_solicitante}</span>}
                                  <span>· {dataBR(c.data)}</span>
                                  <span>·{' '}
                                    {c.vinculo_tipo === 'requisicao' ? (
                                      <button type="button" onClick={() => setReqAberta(c.vinculo_ref)} title="Ver notas, produtos e o PDF da requisição"
                                        style={{ padding: 0, border: 'none', background: 'none', color: T1, cursor: 'pointer', font: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: BORDA_FORTE }}>
                                        Requisição #{c.vinculo_ref}
                                      </button>
                                    ) : (
                                      <>{rotulo(ORIGENS_CUSTO, c.origem)}{c.vinculo_ref ? ` #${c.vinculo_ref}` : ''}</>
                                    )}
                                  </span>
                                </span>
                              </span>
                              <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginLeft: 'auto', justifyContent: 'flex-end' }}>
                                {div && (
                                  <span title={`A origem está em ${brl(parseValorMisto(c.valor_fonte))}`}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600, padding: '2px 10px', borderRadius: 999, background: SUAVE.atencao, color: ATENCAO }}>
                                    <TriangleAlert size={13} /> Origem: {brl(parseValorMisto(c.valor_fonte))}
                                  </span>
                                )}
                                {previsto && <span style={{ fontSize: 13, fontWeight: 600, padding: '2px 10px', borderRadius: 999, background: SUAVE.atencao, color: ATENCAO }}>Previsto</span>}
                                {cancelado && <span style={{ fontSize: 13, fontWeight: 600, padding: '2px 10px', borderRadius: 999, background: SUP2, color: T2 }}>Cancelado</span>}
                                <span style={{ fontSize: 17, fontWeight: 600, overflowWrap: 'anywhere', textAlign: 'right' }}>{brl(valorDe(c))}</span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}
      <RequisicaoDoCusto reqId={reqAberta} onFechar={() => setReqAberta(null)} />
    </div>
  );
}
