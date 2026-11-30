'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// /marketing — lista das CAMPANHAS de marketing (Black Friday, feiras, dias de campo, mídia...).
// 18/11/2026 (José): "a ação vira campanha, entra da mais antiga para a mais nova e coloca capa".
// 30/11/2026 (José: "deixa mais dinâmico e moderno"): kit "branco limpo" do Marketing — números grandes no topo,
// faixa "precisa de atenção", filtro de situação em pílulas, cartões com contagem de dias e encerradas recolhidas.
//
// A lista existe pra responder três perguntas de relance:
//   1. que ação está devendo relatório de contrapartida pra fábrica (dinheiro
//      preso), e há quantos dias;
//   2. qual ação ficou sem dono (o responsável saiu da empresa);
//   3. quanto custou e o que voltou.
// =============================================================================
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, AlertTriangle, UserX, Trash2, RotateCcw, CalendarDays, UserRound, MapPin, ChevronDown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import { gateBtn, estiloSemPermissao } from '@/lib/permissoes/ui';
import { STATUS_ACAO, TIPOS_ACAO, rotulo, cor, ehEventoInterno } from '@/lib/marketing/tipos';
import type { Acao, RoletaLigada } from '@/lib/marketing/tipos';
import CapaCampanha from '@/components/marketing/CapaCampanha';
import AcaoForm from '@/components/marketing/AcaoForm';
import Modal from '@/components/marketing/Modal';
import { apiGet, apiEnviar, brl, periodoBR, diasAte, AvisoMigracao, Erro } from '@/components/marketing/ui';
import { ATENCAO, BOM, BORDA, BORDA_FORTE, EstiloNP, FUNDO, MARCA, SUP2, T1, T2, T3, bt, campoNP } from '@/components/marketing/redes/np';

interface Resumo {
  custo: number; apoioAprovado: number; apoioRecebido: number;
  leads: number; propostas: number; apoioPendente: number; prazoMaisProximo: string | null;
}

const SUAVE = { marca: 'var(--nt-marca-suave, #FDECEC)', marcaTxt: 'var(--nt-marca-texto, #A11A1F)', atencao: 'var(--nt-atencao-suave, #FDF3E1)', bom: 'var(--nt-bom-suave, #E7F4EC)' };

/** "em 12 dias" / "hoje" / "acontecendo" / "há 3 dias" — o tempo até a campanha, em uma olhada. */
function quandoFoi(a: Acao): { txt: string; cor: string; fundo: string } | null {
  const ini = diasAte(a.data_inicio), fim = diasAte(a.data_fim || a.data_inicio);
  if (ini === null) return null;
  if (a.status === 'cancelada') return null;
  if (ini > 0) return { txt: ini === 1 ? 'amanhã' : `em ${ini} dias`, cor: ini <= 7 ? ATENCAO : T2, fundo: ini <= 7 ? SUAVE.atencao : SUP2 };
  if (fim !== null && fim >= 0) return { txt: ini === 0 ? 'começa hoje' : 'acontecendo agora', cor: BOM, fundo: SUAVE.bom };
  return fim !== null ? { txt: `há ${Math.abs(fim)} dia${Math.abs(fim) === 1 ? '' : 's'}`, cor: T3, fundo: SUP2 } : null;
}

export default function MarketingPage() {
  const router = useRouter();
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);
  const podeCriar = pode('marketing', 'acoes:criar');
  const podeExcluir = pode('marketing', 'acoes:excluir');

  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [resumos, setResumos] = useState<Record<string, Resumo>>({});
  const [inativos, setInativos] = useState<Set<string>>(new Set());
  const [roletas, setRoletas] = useState<Record<string, RoletaLigada>>({});
  const [carregando, setCarregando] = useState(true);
  const [migracaoFaltando, setMigracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [busca, setBusca] = useState('');
  const [fTipo, setFTipo] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fAno, setFAno] = useState('');
  const [lixeira, setLixeira] = useState(false);
  const [verEncerradas, setVerEncerradas] = useState(false);

  const [modalAberto, setModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const q = new URLSearchParams();
      if (busca.trim()) q.set('q', busca.trim());
      if (fTipo) q.set('tipo', fTipo);
      if (fStatus) q.set('status', fStatus);
      if (fAno) q.set('ano', fAno);
      if (lixeira) q.set('lixeira', '1');
      const r = await apiGet<any>(`/api/marketing/acoes?${q}`);
      setAcoes(r.acoes ?? []);
      setResumos(r.resumos ?? {});
      setInativos(new Set(r.inativos ?? []));
      setRoletas(r.roletas ?? {});
      setMigracao(!!r.migracaoFaltando);
    } catch (e: any) {
      if (e?.corpo?.migracaoFaltando) setMigracao(true);
      else setErro(e?.message || 'Não foi possível carregar as campanhas.');
    } finally {
      setCarregando(false);
    }
  }, [busca, fTipo, fStatus, fAno, lixeira]);

  useEffect(() => {
    const t = setTimeout(carregar, 250);
    return () => clearTimeout(t);
  }, [carregar]);

  const criar = async (dados: Record<string, any>) => {
    setSalvando(true);
    setErroForm(null);
    try {
      const r = await apiEnviar<any>('/api/marketing/acoes', 'POST', dados);
      setModal(false);
      router.push(`/marketing/${r.acao.id}`);
    } catch (e: any) {
      setErroForm(e?.message || 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  };

  const mandarPraLixeira = async (a: Acao, restaurar: boolean) => {
    const msg = restaurar
      ? `Restaurar "${a.nome}"?`
      : `Mandar "${a.nome}" pra lixeira? Nada é apagado — dá pra restaurar depois.`;
    if (!window.confirm(msg)) return;
    try {
      await apiEnviar(`/api/marketing/acoes/${a.id}${restaurar ? '?restaurar=1' : ''}`, 'DELETE');
      carregar();
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível concluir.');
    }
  };

  // Totais da lista filtrada — a régua do ano.
  const totais = useMemo(() => {
    let custo = 0, apoio = 0, leads = 0, pendentes = 0, vencidos = 0, propostas = 0;
    for (const a of acoes) {
      const r = resumos[a.id];
      if (!r) continue;
      custo += r.custo;
      apoio += r.apoioRecebido;
      leads += r.leads;
      propostas += r.propostas;
      pendentes += r.apoioPendente;
      const d = diasAte(r.prazoMaisProximo);
      if (d !== null && d < 0) vencidos += 1;
    }
    return { custo, apoio, leads, pendentes, vencidos, propostas };
  }, [acoes, resumos]);

  // o que precisa de alguém hoje: relatório de contrapartida vencendo/vencido e campanha sem dono
  const atencao = useMemo(() => acoes.filter((a) => !(a as any).privada_oculta).flatMap((a) => {
    const r = resumos[a.id], dias = diasAte(r?.prazoMaisProximo), l: { a: Acao; txt: string; grave: boolean }[] = [];
    if ((r?.apoioPendente ?? 0) > 0) l.push({ a, grave: dias !== null && dias < 0, txt: dias === null ? `${r!.apoioPendente} relatório(s) para a fábrica` : dias < 0 ? `relatório venceu há ${Math.abs(dias)} dia(s)` : `relatório vence em ${dias} dia(s)` });
    if (a.responsavel_id && inativos.has(a.responsavel_id)) l.push({ a, grave: true, txt: 'responsável saiu, reatribuir' });
    return l;
  }).sort((x, y) => Number(y.grave) - Number(x.grave)), [acoes, resumos, inativos]);

  const anos = useMemo(() => {
    const s = new Set<number>();
    const agora = new Date().getFullYear();
    for (let a = agora + 1; a >= agora - 4; a--) s.add(a);
    return [...s];
  }, []);

  if (migracaoFaltando) return <AvisoMigracao />;

  const abertas = acoes.filter((a) => a.status !== 'realizada' && a.status !== 'cancelada');
  const encerradas = acoes.filter((a) => a.status === 'realizada' || a.status === 'cancelada');
  const pilula = (ativo: boolean): CSSProperties => ({ font: 'inherit', fontSize: 15, minHeight: 40, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    background: ativo ? FUNDO : 'transparent', color: ativo ? T1 : T2, fontWeight: ativo ? 600 : 400, boxShadow: ativo ? '0 1px 3px rgba(17,17,19,.12)' : 'none' });
  let ordem = 0;
  const kpi = (legenda: string, valor: string, contexto: ReactNode, corValor: string = T1) => (
    <div className="np-entra" style={{ display: 'grid', gap: 6, alignContent: 'start', padding: '18px 20px', borderRadius: 16, background: SUP2, minWidth: 0, animationDelay: `${ordem++ * 70}ms` }}>
      <span style={{ fontSize: 13, color: T2 }}>{legenda}</span>
      <span style={{ fontSize: 'clamp(28px, 3.4vw, 40px)', fontWeight: 600, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em', color: corValor, overflowWrap: 'anywhere' }}>{valor}</span>
      <span style={{ fontSize: 13, color: T2 }}>{contexto}</span>
    </div>
  );

  const cartao = (a: Acao, k: number) => {
    // 25/11/2026 (José): privada sem acesso → mostra que existe uma campanha, mas não qual é.
    if ((a as any).privada_oculta) {
      return (
        <div key={a.id} style={{ border: `1px dashed ${BORDA_FORTE}`, borderRadius: 16, display: 'grid', placeItems: 'center', gap: 8, minHeight: 200, color: T2, textAlign: 'center', padding: 18 }}>
          <span style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            <span style={{ fontSize: 15, fontWeight: 600, color: T1 }}>Campanha privada</span>
            <span style={{ fontSize: 13 }}>Só os responsáveis dela têm acesso.</span>
          </span>
        </div>
      );
    }
    const r = resumos[a.id];
    const dias = diasAte(r?.prazoMaisProximo);
    const semDono = !!a.responsavel_id && inativos.has(a.responsavel_id);
    const vencido = dias !== null && dias < 0;
    const corStatus = cor(STATUS_ACAO, a.status);
    const tempo = quandoFoi(a);
    const interno = ehEventoInterno(a.tipo);
    const numeros: [string, string][] = interno
      ? [['Investido', brl(r?.custo ?? 0)], ['Convidados', String((a as { publico_total_evento?: number | null }).publico_total_evento ?? 0)]]
      : [['Investido', brl(r?.custo ?? 0)], ['Apoio', brl(r?.apoioRecebido ?? 0)], ['Leads', String(r?.leads ?? 0)], ['Propostas', String(r?.propostas ?? 0)]];
    return (
      <div key={a.id} className="np-entra np-sobe"
        style={{ background: FUNDO, border: `1px solid ${BORDA}`, borderRadius: 16, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', animationDelay: `${Math.min(k, 8) * 50}ms`, opacity: a.status === 'cancelada' ? 0.7 : 1 }}>
        <Link href={`/marketing/${a.id}`} aria-hidden tabIndex={-1} style={{ display: 'block', position: 'relative' }}>
          <CapaCampanha acao={a} roleta={roletas[a.id]} />
          {tempo && (
            <span style={{ position: 'absolute', left: 12, top: 12, fontSize: 13, fontWeight: 600, padding: '4px 10px', borderRadius: 999, background: tempo.fundo, color: tempo.cor, boxShadow: '0 1px 3px rgba(17,17,19,.15)' }}>
              {tempo.txt}
            </span>
          )}
        </Link>
        <Link href={`/marketing/${a.id}`} style={{ display: 'grid', gap: 10, padding: '14px 18px 16px', textDecoration: 'none', color: T1, flex: 1, alignContent: 'start' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: T2 }}>{rotulo(TIPOS_ACAO, a.tipo)}</span>
            <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '2px 10px', borderRadius: 999, background: `color-mix(in srgb, ${corStatus} 12%, transparent)`, color: corStatus, fontWeight: 600 }}>
              <span style={{ width: 6, height: 6, borderRadius: 999, background: corStatus }} />{rotulo(STATUS_ACAO, a.status)}
            </span>
          </span>
          <span style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>{a.nome}</span>
          <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 13, color: T2 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><CalendarDays size={14} />{periodoBR(a.data_inicio, a.data_fim)}</span>
            {a.cidade && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MapPin size={14} />{a.cidade}{a.uf ? `/${a.uf}` : ''}</span>}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><UserRound size={14} />{a.responsavel_nome || 'Sem responsável'} · {a.empresa}</span>
          </span>

          {/* os dois alertas que a lista precisa gritar sozinha */}
          {(r?.apoioPendente ?? 0) > 0 && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: vencido ? SUAVE.marcaTxt : ATENCAO, background: vencido ? SUAVE.marca : SUAVE.atencao }}>
              <AlertTriangle size={14} />
              {vencido ? `Relatório de contrapartida venceu há ${Math.abs(dias!)} dia(s)` : dias !== null ? `Relatório de contrapartida vence em ${dias} dia(s)` : `${r!.apoioPendente} relatório(s) de contrapartida pendente(s)`}
            </span>
          )}
          {semDono && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: SUAVE.marcaTxt, background: SUAVE.marca }}>
              <UserX size={14} /> Responsável não está mais ativo, reatribuir
            </span>
          )}

          {/* 30/11/2026 (José: "os valores não podem ficar comidos"): 2 por linha, e o valor quebra em vez de cortar */}
          <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, borderRadius: 12, overflow: 'hidden', background: BORDA, marginTop: 2 }}>
            {numeros.map(([rot, v]) => (
              <span key={rot} style={{ display: 'grid', gap: 2, padding: '8px 12px', background: SUP2, minWidth: 0 }}>
                <span style={{ fontSize: 13, color: T2 }}>{rot}</span>
                <span style={{ fontSize: 17, fontWeight: 600, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere', lineHeight: 1.25 }}>{v}</span>
              </span>
            ))}
          </span>
        </Link>

        {podeExcluir && (
          <button type="button" onClick={() => mandarPraLixeira(a, !!a.deleted_at)} title={a.deleted_at ? 'Restaurar' : 'Mandar pra lixeira'} className="mkt-lixo"
            style={{ position: 'absolute', right: 10, top: 10, display: 'inline-flex', alignItems: 'center', gap: 6, font: 'inherit', fontSize: 13, minHeight: 32, padding: '0 10px', borderRadius: 999, border: 'none', cursor: 'pointer', background: 'rgba(255,255,255,.92)', color: T1, boxShadow: '0 1px 3px rgba(17,17,19,.2)' }}>
            {a.deleted_at ? <><RotateCcw size={13} /> Restaurar</> : <Trash2 size={14} />}
          </button>
        )}
      </div>
    );
  };

  const grade = (l: Acao[]) => (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))' }}>{l.map(cartao)}</div>
  );

  return (
    <div style={{ padding: '20px 16px 32px', maxWidth: 1400, margin: '0 auto', display: 'grid', gap: 24, color: T1, fontVariantNumeric: 'tabular-nums' }}>
      <EstiloNP />
      <style>{`.mkt-lixo{opacity:0;transition:opacity .18s}.np-sobe:hover .mkt-lixo,.mkt-lixo:focus-visible{opacity:1}@media (hover:none){.mkt-lixo{opacity:1}}`}</style>

      {/* topo: título + 1 botão principal */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ display: 'grid', gap: 2 }}>
          <span style={{ fontSize: 24, fontWeight: 600 }}>{lixeira ? 'Lixeira de campanhas' : 'Campanhas'}</span>
          <span style={{ fontSize: 13, color: T2 }}>{lixeira ? 'Nada é apagado: dá para restaurar.' : `${abertas.length} em aberto · ${encerradas.length} encerrada${encerradas.length === 1 ? '' : 's'}`}</span>
        </span>
        <button type="button" onClick={() => { setErroForm(null); setModal(true); }} {...gateBtn(podeCriar)}
          style={{ ...bt(MARCA, true), marginLeft: 'auto', minHeight: 44, ...estiloSemPermissao(podeCriar) }}>
          <Plus size={16} /> Nova campanha
        </button>
      </div>

      {/* números do período */}
      {acoes.length > 0 && !lixeira && (
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))' }}>
          {kpi('Investido', brl(totais.custo), `em ${acoes.length} campanha${acoes.length === 1 ? '' : 's'}`)}
          {kpi('Apoio de fábrica recebido', brl(totais.apoio), totais.custo ? `${Math.round((totais.apoio / totais.custo) * 100)}% do investido voltou` : 'verba que já entrou', totais.apoio > 0 ? BOM : T1)}
          {kpi('Leads', String(totais.leads), `${totais.propostas} viraram proposta`)}
          {kpi('Relatórios devidos', String(totais.pendentes), totais.vencidos ? `${totais.vencidos} já venceu` : totais.pendentes ? 'dentro do prazo' : 'nada devendo', totais.vencidos ? MARCA : totais.pendentes ? ATENCAO : T1)}
        </div>
      )}

      {/* precisa de atenção */}
      {atencao.length > 0 && !lixeira && (
        <section style={{ display: 'grid', gap: 10 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 600 }}><AlertTriangle size={17} color={atencao.some((x) => x.grave) ? MARCA : ATENCAO} /> Precisa de atenção</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {atencao.slice(0, 8).map((x, i) => (
              <Link key={`${x.a.id}-${i}`} href={`/marketing/${x.a.id}`}
                style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontSize: 13, padding: '8px 12px', borderRadius: 999, textDecoration: 'none', background: x.grave ? SUAVE.marca : SUAVE.atencao, color: x.grave ? SUAVE.marcaTxt : ATENCAO }}>
                <b style={{ fontWeight: 600 }}>{x.a.nome}</b> · {x.txt}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* filtros */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: SUP2, overflowX: 'auto', maxWidth: '100%' }}>
          <button type="button" style={pilula(!fStatus)} onClick={() => setFStatus('')}>Todas</button>
          {STATUS_ACAO.map((s) => <button key={s.id} type="button" style={pilula(fStatus === s.id)} onClick={() => setFStatus(fStatus === s.id ? '' : s.id)}>{s.label}</button>)}
        </span>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: 14, color: T3 }} />
          <input style={{ ...campoNP, paddingLeft: 34 }} placeholder="Buscar por nome, cidade, responsável…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select style={{ ...campoNP, flex: '0 1 170px' }} value={fTipo} onChange={(e) => setFTipo(e.target.value)} aria-label="Tipo">
          <option value="">Todos os tipos</option>
          {TIPOS_ACAO.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <select style={{ ...campoNP, flex: '0 1 130px' }} value={fAno} onChange={(e) => setFAno(e.target.value)} aria-label="Ano">
          <option value="">Todo período</option>
          {anos.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <button type="button" onClick={() => setLixeira((v) => !v)} title="Campanhas mandadas pra lixeira"
          style={{ ...bt(lixeira ? T1 : T2, lixeira), minHeight: 44 }}>
          <Trash2 size={14} /> {lixeira ? 'Sair da lixeira' : 'Lixeira'}
        </button>
      </div>

      {erro && <Erro>{erro}</Erro>}

      {carregando && !acoes.length ? (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))' }}>
          {[0, 1, 2].map((i) => <span key={i} style={{ height: 340, borderRadius: 16, background: SUP2 }} />)}
        </div>
      ) : acoes.length === 0 ? (
        <div style={{ display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center', padding: '48px 16px', borderRadius: 16, border: `1px dashed ${BORDA_FORTE}` }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>{lixeira ? 'A lixeira está vazia' : busca || fTipo || fStatus || fAno ? 'Nenhuma campanha com esse filtro' : 'Nenhuma campanha ainda'}</span>
          <span style={{ fontSize: 15, color: T2, maxWidth: 440 }}>{lixeira ? 'Campanhas mandadas para a lixeira aparecem aqui.' : 'Feira, ação de loja, campanha de vendas, dia de campo: tudo começa aqui.'}</span>
          {!lixeira && podeCriar && <button type="button" style={bt(MARCA, true)} onClick={() => { setErroForm(null); setModal(true); }}><Plus size={16} /> Nova campanha</button>}
        </div>
      ) : (
        // 19/11/2026 (José): as que ainda estão rolando vêm primeiro; realizada e cancelada vão para "Encerradas"
        <>
          {abertas.length > 0 && (
            <section style={{ display: 'grid', gap: 12 }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>Em aberto <span style={{ fontSize: 13, fontWeight: 400, color: T2 }}>· {abertas.length}</span></span>
              {grade(abertas)}
            </section>
          )}
          {encerradas.length > 0 && (
            <section style={{ display: 'grid', gap: 12 }}>
              <button type="button" onClick={() => setVerEncerradas((v) => !v)}
                style={{ justifySelf: 'start', display: 'inline-flex', alignItems: 'center', gap: 8, font: 'inherit', fontSize: 17, fontWeight: 600, color: T1, background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}>
                Encerradas <span style={{ fontSize: 13, fontWeight: 400, color: T2 }}>· {encerradas.length}</span>
                <ChevronDown size={18} style={{ transform: verEncerradas || !abertas.length ? 'rotate(180deg)' : 'none', transition: 'transform .18s' }} />
              </button>
              {(verEncerradas || !abertas.length) && grade(encerradas)}
            </section>
          )}
        </>
      )}

      <Modal titulo="Nova campanha" aberto={modalAberto} onFechar={() => setModal(false)}>
        <AcaoForm salvando={salvando} erro={erroForm} onSalvar={criar} onCancelar={() => setModal(false)} />
      </Modal>

      <span style={{ fontSize: 13, color: T3 }}>
        Campanha de vendas (com ou sem roleta), feira, dia de campo, ação de loja, patrocínio, mídia e brinde ficam todas aqui: o tipo é que muda.
      </span>
    </div>
  );
}
