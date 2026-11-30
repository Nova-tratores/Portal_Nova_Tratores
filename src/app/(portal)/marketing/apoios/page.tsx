'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// /marketing/apoios — CARTEIRA de apoio de fábrica.
//
// É a tela que justifica o módulo: mostra, numa lista só, quanto a empresa tem
// a receber das fábricas e o que ainda deve entregar em troca. Nada equivalente
// existia no portal, e é dinheiro com prazo.
//
// Ordem: o que venceu primeiro, depois o que vence antes. Quem já recebeu e
// entregou some da fila por padrão.
// 30/11/2026 (José: "deixa mais dinâmico e moderno"): kit "branco limpo" — barra de quanto já entrou, números
// grandes, etapas em pílulas e cada apoio num cartão com a sua barra de recebido.
// =============================================================================
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, CircleDollarSign, UserX, ArrowUpRight } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import { STATUS_APOIO, STATUS_RELATORIO, rotulo, cor } from '@/lib/marketing/tipos';
import type { Apoio } from '@/lib/marketing/tipos';
import { apiGet, apiEnviar, brl, dataBR, diasAte, AvisoMigracao, Erro, CampoReais } from '@/components/marketing/ui';
import { ATENCAO, BOM, BORDA, BORDA_FORTE, EstiloNP, FUNDO, MARCA, SUP2, SUP3, T1, T2, T3, bt, campoNP } from '@/components/marketing/redes/np';

const hojeISO = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);   // dia de Brasília
const SUAVE = { marca: 'var(--nt-marca-suave, #FDECEC)', marcaTxt: 'var(--nt-marca-texto, #A11A1F)', atencao: 'var(--nt-atencao-suave, #FDF3E1)', bom: 'var(--nt-bom-suave, #E7F4EC)' };
const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

function Pilula({ texto, cor: c }: { texto: string; cor: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '2px 10px', borderRadius: 999, background: `color-mix(in srgb, ${c} 12%, transparent)`, color: c, fontWeight: 600, whiteSpace: 'nowrap' }}>
      <span style={{ width: 6, height: 6, borderRadius: 999, background: c }} />{texto}
    </span>
  );
}

function Barra({ valor, cor: c = BOM, alto = 10 }: { valor: number; cor?: string; alto?: number }) {
  return (
    <span style={{ display: 'block', height: alto, borderRadius: 999, background: SUP3, overflow: 'hidden' }}>
      <span className="np-barra" style={{ display: 'block', height: '100%', width: `${Math.max(valor ? 2 : 0, valor)}%`, background: c, borderRadius: 999 }} />
    </span>
  );
}

export default function ApoiosPage() {
  const [apoios, setApoios] = useState<Apoio[]>([]);
  const [acoes, setAcoes] = useState<Record<string, any>>({});
  const [inativos, setInativos] = useState<Set<string>>(new Set());
  const [carregando, setCarregando] = useState(true);
  const [migracao, setMigracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mostrarTudo, setTudo] = useState(false);
  const [fStatus, setFStatus] = useState('');
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);
  const podeEditar = pode('marketing', 'apoios:editar');

  // "Como eu marco que já foi pago?" (24/11/2026) — antes só dava abrindo a campanha → aba Apoio → editar.
  const [recebendo, setRecebendo] = useState<{ id: string; valor: string; data: string } | null>(null);
  const [salvandoReceb, setSalvandoReceb] = useState(false);
  const confirmarRecebido = async () => {
    if (!recebendo) return;
    setSalvandoReceb(true); setErro(null);
    try {
      await apiEnviar('/api/marketing/apoios', 'PATCH', { id: recebendo.id, valor_recebido: recebendo.valor, credito_em: recebendo.data || null, status: 'recebido' });
      setRecebendo(null);
      await carregar();
    } catch (e: any) { setErro(e?.message || 'Não foi possível marcar como recebido.'); }
    finally { setSalvandoReceb(false); }
  };

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await apiGet<any>(`/api/marketing/apoios${mostrarTudo ? '?todos=1' : ''}`);
      setApoios(r.itens ?? []);
      setAcoes(r.acoes ?? {});
      setInativos(new Set(r.inativos ?? []));
    } catch (e: any) {
      if (e?.corpo?.migracaoFaltando) setMigracao(true);
      else setErro(e?.message || 'Não foi possível carregar os apoios.');
    } finally {
      setCarregando(false);
    }
  }, [mostrarTudo]);

  useEffect(() => { carregar(); }, [carregar]);

  const lista = useMemo(() => {
    const filtrada = fStatus ? apoios.filter((a) => a.status === fStatus) : apoios;
    // Vencido primeiro, depois por prazo mais próximo, depois sem prazo.
    return [...filtrada].sort((a, b) => {
      const da = diasAte(a.contrapartida_prazo);
      const db = diasAte(b.contrapartida_prazo);
      if (da === null && db === null) return 0;
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });
  }, [apoios, fStatus]);

  const totais = useMemo(() => {
    let aprovado = 0, recebido = 0, devendo = 0, vencidos = 0;
    for (const a of apoios) {
      aprovado += Number(a.valor_aprovado ?? 0);
      recebido += Number(a.valor_recebido ?? 0);
      if (a.relatorio_status === 'pendente' || a.relatorio_status === 'em_elaboracao') {
        devendo += 1;
        const d = diasAte(a.contrapartida_prazo);
        if (d !== null && d < 0) vencidos += 1;
      }
    }
    return { aprovado, recebido, aReceber: Math.max(aprovado - recebido, 0), devendo, vencidos };
  }, [apoios]);

  if (migracao) return <AvisoMigracao />;

  const pilula = (ativo: boolean): CSSProperties => ({ font: 'inherit', fontSize: 15, minHeight: 40, padding: '0 14px', borderRadius: 999, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    background: ativo ? FUNDO : 'transparent', color: ativo ? T1 : T2, fontWeight: ativo ? 600 : 400, boxShadow: ativo ? '0 1px 3px rgba(17,17,19,.12)' : 'none' });
  let ordem = 0;
  const kpi = (legenda: string, valor: string, contexto: ReactNode, corValor: string = T1) => (
    <div className="np-entra" style={{ display: 'grid', gap: 6, alignContent: 'start', padding: '18px 20px', borderRadius: 16, background: SUP2, minWidth: 0, animationDelay: `${ordem++ * 70}ms` }}>
      <span style={{ fontSize: 13, color: T2 }}>{legenda}</span>
      <span style={{ fontSize: 'clamp(28px, 3.4vw, 40px)', fontWeight: 600, lineHeight: 1.05, letterSpacing: '-0.02em', color: corValor, overflowWrap: 'anywhere' }}>{valor}</span>
      <span style={{ fontSize: 13, color: T2 }}>{contexto}</span>
    </div>
  );
  const recebidoPct = pct(totais.recebido, totais.aprovado);

  return (
    <div style={{ padding: '20px 16px 32px', maxWidth: 1400, margin: '0 auto', display: 'grid', gap: 24, color: T1, fontVariantNumeric: 'tabular-nums' }}>
      <EstiloNP />

      <span style={{ display: 'grid', gap: 2 }}>
        <span style={{ fontSize: 24, fontWeight: 600 }}>Apoio de fábrica</span>
        <span style={{ fontSize: 13, color: T2 }}>Verba que as fábricas aprovaram, o que já entrou e o relatório que a Nova deve em troca.</span>
      </span>

      {apoios.length > 0 && (
        <>
          {/* quanto do aprovado já virou dinheiro */}
          <section className="np-entra" style={{ display: 'grid', gap: 12, padding: '20px 22px', borderRadius: 16, border: `1px solid ${BORDA}`, background: FUNDO }}>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'clamp(28px, 3.4vw, 40px)', fontWeight: 600, letterSpacing: '-0.02em', color: totais.recebido > 0 ? BOM : T1 }}>{brl(totais.recebido)}</span>
              <span style={{ fontSize: 15, color: T2 }}>já entrou, de {brl(totais.aprovado)} aprovados</span>
              <span style={{ marginLeft: 'auto', fontSize: 15, fontWeight: 600, padding: '2px 12px', borderRadius: 999, background: recebidoPct === 100 ? SUAVE.bom : SUP2, color: recebidoPct === 100 ? BOM : T1 }}>{recebidoPct}%</span>
            </span>
            <Barra valor={recebidoPct} alto={14} />
          </section>

          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))' }}>
            {kpi('A receber', brl(totais.aReceber), totais.aReceber > 0 ? 'aprovado que ainda não caiu' : 'nada esperando', totais.aReceber > 0 ? ATENCAO : T1)}
            {kpi('Relatórios devidos', String(totais.devendo), totais.devendo ? 'contrapartida para entregar à fábrica' : 'tudo entregue', totais.devendo ? ATENCAO : T1)}
            {kpi('Prazos vencidos', String(totais.vencidos), totais.vencidos ? 'a fábrica pode cortar a verba' : 'nenhum vencido', totais.vencidos ? MARCA : T1)}
          </div>
        </>
      )}

      {/* etapas */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: SUP2, overflowX: 'auto', maxWidth: '100%' }}>
          <button type="button" style={pilula(!fStatus)} onClick={() => setFStatus('')}>Todas</button>
          {STATUS_APOIO.filter((s) => mostrarTudo || (s.id !== 'recusado' && s.id !== 'cancelado')).map((s) => (
            <button key={s.id} type="button" style={pilula(fStatus === s.id)} onClick={() => setFStatus(fStatus === s.id ? '' : s.id)}>{s.label}</button>
          ))}
        </span>
        <button type="button" onClick={() => setTudo((v) => !v)}
          style={{ font: 'inherit', fontSize: 13, color: T2, background: 'transparent', border: 'none', cursor: 'pointer', padding: '8px 4px', textDecoration: 'underline', textUnderlineOffset: 3 }}>
          {mostrarTudo ? 'Esconder recusados e cancelados' : 'Mostrar recusados e cancelados'}
        </button>
      </div>

      {erro && <Erro>{erro}</Erro>}

      {carregando && !apoios.length ? (
        <div style={{ display: 'grid', gap: 10 }}>{[0, 1].map((i) => <span key={i} style={{ height: 120, borderRadius: 16, background: SUP2 }} />)}</div>
      ) : lista.length === 0 ? (
        <div style={{ display: 'grid', gap: 8, justifyItems: 'center', textAlign: 'center', padding: '48px 16px', borderRadius: 16, border: `1px dashed ${BORDA_FORTE}` }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>{fStatus ? 'Nenhum apoio nessa etapa' : 'Nenhum apoio de fábrica ainda'}</span>
          <span style={{ fontSize: 15, color: T2, maxWidth: 440 }}>O apoio é cadastrado dentro da campanha, na parte de Dinheiro. Ele aparece aqui para ninguém perder o prazo do relatório.</span>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {lista.map((a, k) => {
            const acao = acoes[a.acao_id];
            const dias = diasAte(a.contrapartida_prazo);
            const devendo = a.relatorio_status === 'pendente' || a.relatorio_status === 'em_elaboracao';
            const vencido = devendo && dias !== null && dias < 0;
            const semDono = !!a.responsavel_id && inativos.has(a.responsavel_id);
            const acaoSemDono = !!acao?.responsavel_id && inativos.has(acao.responsavel_id);
            const aprovado = Number(a.valor_aprovado ?? 0), recebido = Number(a.valor_recebido ?? 0);
            const p = pct(recebido, aprovado);
            const podeReceber = podeEditar && a.status !== 'recebido' && a.status !== 'recusado' && a.status !== 'cancelado' && recebendo?.id !== a.id;

            return (
              <div key={a.id} className="np-entra np-sobe"
                style={{ display: 'grid', gap: 14, padding: '18px 20px', borderRadius: 16, border: `1px solid ${vencido ? 'var(--nt-marca, #D7262C)' : BORDA}`, background: FUNDO, animationDelay: `${Math.min(k, 8) * 50}ms` }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
                  <span style={{ width: 44, height: 44, flex: 'none', borderRadius: 12, display: 'grid', placeItems: 'center', background: SUP2, fontWeight: 600, fontSize: 17 }}>{(a.apoiador || '?').trim()[0]?.toUpperCase()}</span>
                  <span style={{ display: 'grid', gap: 2, minWidth: 0, flex: '1 1 220px' }}>
                    <span style={{ fontSize: 17, fontWeight: 600 }}>{a.apoiador}</span>
                    <Link href={`/marketing/${a.acao_id}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, color: T2, textDecoration: 'none' }}>
                      {acao?.nome ?? 'campanha'} <ArrowUpRight size={13} />
                    </Link>
                  </span>
                  <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Pilula texto={rotulo(STATUS_APOIO, a.status)} cor={cor(STATUS_APOIO, a.status)} />
                    <Pilula texto={`Relatório: ${rotulo(STATUS_RELATORIO, a.relatorio_status)}`} cor={cor(STATUS_RELATORIO, a.relatorio_status)} />
                  </span>
                </div>

                <div style={{ display: 'grid', gap: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', fontSize: 15 }}>
                    <b style={{ fontSize: 24, fontWeight: 600, color: recebido > 0 ? BOM : T1 }}>{brl(recebido)}</b>
                    <span style={{ color: T2 }}>recebido de {brl(aprovado)} aprovado</span>
                    {a.documento_tipo && <span style={{ color: T2 }}>· {a.documento_tipo} {a.documento_numero || 'sem número'}</span>}
                    {podeReceber && (
                      <button type="button" onClick={() => setRecebendo({ id: a.id, valor: String(Number(a.valor_aprovado ?? a.valor_previsto ?? 0) || ''), data: hojeISO() })}
                        style={{ ...bt(BOM), marginLeft: 'auto', minHeight: 40 }}>
                        <CircleDollarSign size={15} /> Marcar como recebido
                      </button>
                    )}
                  </span>
                  <Barra valor={p} />
                </div>

                {recebendo?.id === a.id && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12, padding: 16, borderRadius: 12, background: SUP2 }}>
                    <label style={{ display: 'grid', gap: 6, fontSize: 13, color: T2 }}>
                      Quanto entrou (R$)
                      <CampoReais autoFocus style={{ ...campoNP, width: 180 }} value={recebendo.valor} onChange={(v) => setRecebendo({ ...recebendo, valor: v })} />
                    </label>
                    <label style={{ display: 'grid', gap: 6, fontSize: 13, color: T2 }}>
                      Dia que caiu
                      <input type="date" style={{ ...campoNP, width: 180 }} value={recebendo.data} onChange={(e) => setRecebendo({ ...recebendo, data: e.target.value })} />
                    </label>
                    <button type="button" style={bt(BOM, true)} onClick={confirmarRecebido} disabled={salvandoReceb || !recebendo.valor}>{salvandoReceb ? 'Salvando…' : 'Confirmar'}</button>
                    <button type="button" style={bt(T2)} onClick={() => setRecebendo(null)}>Cancelar</button>
                    <span style={{ flexBasis: '100%', fontSize: 13, color: T2 }}>O apoio passa para “Recebido”. O relatório de contrapartida continua cobrado à parte.</span>
                  </div>
                )}

                {devendo && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: vencido ? SUAVE.marcaTxt : ATENCAO, background: vencido ? SUAVE.marca : SUAVE.atencao }}>
                    <AlertTriangle size={15} />
                    {a.contrapartida_prazo
                      ? vencido
                        ? `Relatório de contrapartida venceu em ${dataBR(a.contrapartida_prazo)}, há ${Math.abs(dias!)} dia(s)`
                        : `Relatório de contrapartida vence em ${dataBR(a.contrapartida_prazo)}, faltam ${dias} dia(s)`
                      : 'Relatório de contrapartida pendente, sem prazo registrado'}
                  </span>
                )}
                {(semDono || acaoSemDono) && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600, color: SUAVE.marcaTxt, background: SUAVE.marca }}>
                    <UserX size={15} /> Responsável não está mais ativo no portal, reatribuir
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <span style={{ fontSize: 13, color: T3 }}>Ordem: o que venceu primeiro, depois o que vence antes.</span>
    </div>
  );
}
