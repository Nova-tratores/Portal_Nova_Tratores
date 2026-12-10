'use client';
// Relatório NOVA × CASTRO do inventário: cada código (com/sem RP-, sem zeros) com o sistema e a
// contagem das duas empresas, o total físico × total do sistema e a situação — inclusive a peça
// lançada na empresa errada ("falta numa, sobra na outra"). Pode juntar outro inventário (quando
// cada empresa teve o seu). Gerado no navegador; exporta CSV e imprime.
import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, Search, Link2, X } from 'lucide-react';
import {
  cruzarEmpresas, totaisCruzados, SITUACAO_CRUZADA, numeroRodada,
  type LinhaCruzada, type SituacaoCruzada,
} from '@/lib/ajustes/inventario-programado/regras';
import { api, fmtBRL, fmtNum } from './comum';
import { imprimirHtml } from './folhaImpressao';

export interface ItemCruzar {
  id: string; conta: string; codigo: string | null; descricao: string | null; origem?: string | null;
  saldo_na_contagem: number | null; saldo_abertura: number | null; qtd_contada: number | null; cmc?: number | null;
}
interface OutraRodada { id: string; numero: number; nome: string; contas: string[]; etapa: string }

const TOM: Record<SituacaoCruzada, string> = { ok: 'ok', outra_empresa: 'info', compensa_parte: 'atencao', sobra: 'ok', falta: 'erro', nao_contada: 'neutro' };
const ORDEM_SIT: SituacaoCruzada[] = ['outra_empresa', 'compensa_parte', 'falta', 'sobra', 'nao_contada', 'ok'];

function difTxt(n: number | null | undefined) {
  if (n == null) return '—';
  if (Math.abs(n) < 1e-9) return '0';
  return `${n > 0 ? '+' : ''}${fmtNum(n)}`;
}

export default function RelatorioEmpresas({ rodadaId, numero, nome, itens }: { rodadaId: string; numero: number; nome: string; itens: ItemCruzar[] }) {
  const [outras, setOutras] = useState<OutraRodada[] | null>(null);
  const [juntada, setJuntada] = useState<{ rodada: { id: string; numero: number; nome: string }; itens: ItemCruzar[] } | null>(null);
  const [erro, setErro] = useState('');
  const [sit, setSit] = useState<SituacaoCruzada | 'todas' | 'divergentes'>('divergentes');
  const [soDuas, setSoDuas] = useState(false);
  const [busca, setBusca] = useState('');

  const contasAqui = useMemo(() => [...new Set(itens.map((i) => i.conta))], [itens]);
  const linhas = useMemo(() => cruzarEmpresas([...itens, ...(juntada?.itens || [])]), [itens, juntada]);
  const t = useMemo(() => totaisCruzados(linhas), [linhas]);
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return linhas.filter((l) => {
      if (sit === 'divergentes' && (l.situacao === 'ok' || l.situacao === 'nao_contada')) return false;
      if (sit !== 'todas' && sit !== 'divergentes' && l.situacao !== sit) return false;
      if (soDuas && !l.duas) return false;
      return !q || `${l.codigo} ${l.descricao}`.toLowerCase().includes(q);
    }).sort((a, b) => ORDEM_SIT.indexOf(a.situacao) - ORDEM_SIT.indexOf(b.situacao) || Math.abs(b.valorDif) - Math.abs(a.valorDif));
  }, [linhas, sit, soDuas, busca]);

  useEffect(() => {
    if (contasAqui.length > 1 || outras) return;
    api<{ rodadas: OutraRodada[] }>(`/api/ajustes/inventario/rodadas/${rodadaId}`, { acao: 'cruzar_opcoes' }).then((j) => setOutras(j.rodadas)).catch(() => setOutras([]));
  }, [rodadaId, contasAqui.length, outras]);

  async function juntar(id: string) {
    if (!id) { setJuntada(null); return; }
    setErro('');
    try { setJuntada(await api(`/api/ajustes/inventario/rodadas/${rodadaId}`, { acao: 'cruzar_itens', outraId: id })); }
    catch (e) { setErro((e as Error).message); }
  }

  const titulo = `${numeroRodada(numero)} ${nome}${juntada ? ` + ${numeroRodada(juntada.rodada.numero)} ${juntada.rodada.nome}` : ''}`;
  const linhaCsv = (l: LinhaCruzada) => [
    l.codigo, l.descricao, l.nova?.sistema ?? '', l.nova?.contado ?? '', l.nova?.dif ?? '', l.castro?.sistema ?? '', l.castro?.contado ?? '', l.castro?.dif ?? '',
    l.sistema, l.contado ?? '', l.dif ?? '', Math.round(l.valorDif * 100) / 100, SITUACAO_CRUZADA[l.situacao],
  ];
  function baixarCsv() {
    const cab = ['Código', 'Descrição', 'NOVA sistema', 'NOVA contado', 'NOVA diferença', 'CASTRO sistema', 'CASTRO contado', 'CASTRO diferença', 'Total sistema', 'Total contado', 'Diferença total', 'Diferença R$', 'Situação'];
    const cel = (v: unknown) => { const s = String(v ?? '').replace(/\./g, typeof v === 'number' ? ',' : '.'); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = [cab, ...visiveis.map(linhaCsv)].map((r) => r.map(cel).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }));
    a.download = `inventario-${numeroRodada(numero)}-nova-x-castro.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function imprimir() {
    const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    const n = (v: number | null | undefined) => (v == null ? '' : fmtNum(v));
    const corpo = visiveis.map((l) => `<tr><td class="m">${esc(l.codigo)}</td><td>${esc(l.descricao)}</td>
      <td class="d">${n(l.nova?.sistema)}</td><td class="d">${n(l.nova?.contado)}</td><td class="d">${l.nova ? difTxt(l.nova.dif) : ''}</td>
      <td class="d">${n(l.castro?.sistema)}</td><td class="d">${n(l.castro?.contado)}</td><td class="d">${l.castro ? difTxt(l.castro.dif) : ''}</td>
      <td class="d">${n(l.sistema)}</td><td class="d">${n(l.contado)}</td><td class="d"><b>${difTxt(l.dif)}</b></td><td class="d">${esc(fmtBRL(l.valorDif))}</td><td>${esc(SITUACAO_CRUZADA[l.situacao])}</td></tr>`).join('');
    /* estilo-ok: folha impressa, sempre clara, fora do tema */
    imprimirHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)} — NOVA × CASTRO</title><style>
      @page { size: A4 landscape; margin: 10mm; } body { font-family: Arial, sans-serif; font-size: 8.5pt; color: #111; }
      h1 { font-size: 13pt; margin: 0 0 4px; } .sub { color: #444; margin-bottom: 8px; }
      table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #bbb; padding: 3px 4px; vertical-align: top; }
      th { background: #eee; } .d { text-align: right; white-space: nowrap; } .m { font-family: monospace; white-space: nowrap; }
      thead { display: table-header-group; } tr { page-break-inside: avoid; }
    </style></head><body><h1>Inventário — NOVA × CASTRO</h1>
    <div class="sub">${esc(titulo)} · ${visiveis.length} código(s) · sobra ${esc(fmtBRL(t.valorSobra))} · falta ${esc(fmtBRL(t.valorFalta))} · ${t.porSituacao.outra_empresa} na empresa errada</div>
    <table><thead><tr><th>Código</th><th>Descrição</th><th>NOVA sist.</th><th>NOVA cont.</th><th>NOVA dif.</th><th>CASTRO sist.</th><th>CASTRO cont.</th><th>CASTRO dif.</th><th>Total sist.</th><th>Total cont.</th><th>Dif.</th><th>R$</th><th>Situação</th></tr></thead>
    <tbody>${corpo}</tbody></table></body></html>`);
  }

  return (
    <section className="nt-card inv-relatorio" aria-label="Relatório NOVA × CASTRO">
      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <h2 className="inv-secao-titulo" style={{ fontSize: 'var(--fs-md)', margin: 0 }}>Relatório NOVA × CASTRO</h2>
        <div className="inv-linha">
          <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={baixarCsv} disabled={!visiveis.length}><Download size="1em" /> CSV ({visiveis.length})</button>
          <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={imprimir} disabled={!visiveis.length}><Printer size="1em" /> Imprimir</button>
        </div>
      </div>

      {contasAqui.length < 2 && (
        <div className="inv-aviso inv-aviso--atencao" style={{ display: 'grid', gap: 'var(--sp-2)' }}>
          <span>Este inventário só tem <b>{contasAqui.join(', ') || '—'}</b>. Para cruzar com a outra empresa, junte o inventário dela:</span>
          <div className="inv-linha">
            <Link2 size="1em" aria-hidden />
            <select className="nt-input" style={{ flex: '1 1 16rem', maxWidth: '28rem' }} value={juntada?.rodada.id || ''} onChange={(e) => juntar(e.target.value)}>
              <option value="">{outras == null ? 'Carregando…' : outras.length ? 'Escolha o outro inventário' : 'Nenhum outro inventário em dupla'}</option>
              {(outras || []).map((o) => <option key={o.id} value={o.id}>{numeroRodada(o.numero)} · {o.nome} ({o.contas.join(' + ')})</option>)}
            </select>
            {juntada && <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => setJuntada(null)}><X size="1em" /> Tirar</button>}
          </div>
        </div>
      )}
      {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}

      <div className="inv-kpis">
        <div className="inv-kpi"><span>Códigos</span><b>{fmtNum(t.codigos)}</b><span>{fmtNum(t.duas)} nas duas empresas</span></div>
        <div className="inv-kpi"><span>NOVA (R$)</span><b>{fmtBRL(t.contadoNova)}</b><span>sistema {fmtBRL(t.sistemaNova)}</span></div>
        <div className="inv-kpi"><span>CASTRO (R$)</span><b>{fmtBRL(t.contadoCastro)}</b><span>sistema {fmtBRL(t.sistemaCastro)}</span></div>
        <div className="inv-kpi"><span>Sobra (R$)</span><b className="inv-dif-mais">{fmtBRL(t.valorSobra)}</b></div>
        <div className="inv-kpi"><span>Falta (R$)</span><b className="inv-dif-menos">{fmtBRL(t.valorFalta)}</b></div>
        <div className="inv-kpi"><span>Na empresa errada</span><b>{fmtNum(t.porSituacao.outra_empresa + t.porSituacao.compensa_parte)}</b><span>falta numa, sobra na outra</span></div>
      </div>

      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <div className="inv-filtros">
          <button type="button" className={`inv-chip${sit === 'divergentes' ? ' inv-chip--ativo' : ''}`} onClick={() => setSit('divergentes')}>Com diferença</button>
          {ORDEM_SIT.map((k) => (
            <button key={k} type="button" className={`inv-chip${sit === k ? ' inv-chip--ativo' : ''}`} onClick={() => setSit(k)}>{SITUACAO_CRUZADA[k]} ({t.porSituacao[k]})</button>
          ))}
          <button type="button" className={`inv-chip${sit === 'todas' ? ' inv-chip--ativo' : ''}`} onClick={() => setSit('todas')}>Todas ({t.codigos})</button>
          <label className="inv-linha inv-xs" style={{ gap: 'var(--sp-1)' }}><input type="checkbox" checked={soDuas} onChange={(e) => setSoDuas(e.target.checked)} /> Só cadastradas nas duas</label>
        </div>
        <div style={{ position: 'relative', flex: '0 1 16rem' }}>
          <Search size="1em" style={{ position: 'absolute', left: '0.7rem', top: '0.8rem', color: 'var(--c-text-muted)' }} aria-hidden />
          <input className="nt-input" style={{ paddingLeft: '2.1rem', width: '100%' }} placeholder="Buscar código ou descrição…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      </div>

      <div className="nt-tabela-rolagem" style={{ maxHeight: '36rem', overflowY: 'auto' }}>
        <table className="nt-tabela inv-cruzado">
          <thead>
            <tr><th rowSpan={2}>Código</th><th rowSpan={2}>Descrição</th><th colSpan={3} className="inv-cruzado__grupo">NOVA</th><th colSpan={3} className="inv-cruzado__grupo">CASTRO</th><th colSpan={4} className="inv-cruzado__grupo">Total físico</th><th rowSpan={2}>Situação</th></tr>
            <tr><th className="nt-num">Sistema</th><th className="nt-num">Contado</th><th className="nt-num">Dif.</th><th className="nt-num">Sistema</th><th className="nt-num">Contado</th><th className="nt-num">Dif.</th><th className="nt-num">Sistema</th><th className="nt-num">Contado</th><th className="nt-num">Dif.</th><th className="nt-num">R$</th></tr>
          </thead>
          <tbody>
            {visiveis.slice(0, 1500).map((l) => (
              <tr key={l.chave}>
                <td className="inv-mono">{l.codigo}</td>
                <td style={{ minWidth: '12rem', overflowWrap: 'anywhere' }}>{l.descricao}</td>
                <Lado l={l.nova} />
                <Lado l={l.castro} />
                <td className="nt-num">{fmtNum(l.sistema)}</td>
                <td className="nt-num">{fmtNum(l.contado)}</td>
                <td className="nt-num"><b className={l.dif && l.dif > 0 ? 'inv-dif-mais' : l.dif && l.dif < 0 ? 'inv-dif-menos' : ''}>{difTxt(l.dif)}</b></td>
                <td className="nt-num">{fmtBRL(l.valorDif)}</td>
                <td><span className={`nt-badge nt-badge--${TOM[l.situacao]}`}>{SITUACAO_CRUZADA[l.situacao]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visiveis.length && <div className="nt-vazio">Nenhum código neste filtro.</div>}
        {visiveis.length > 1500 && <span className="inv-xs">Mostrando 1.500 de {visiveis.length}; o CSV e a impressão levam todos.</span>}
      </div>
      <span className="inv-xs">Sistema = saldo da Omie na hora da contagem (antes de contar, o da abertura). R$ pelo custo médio de cada empresa. “Está na outra empresa” = falta numa e sobra na outra na mesma quantidade: a peça existe, foi lançada na empresa errada (transferência, não ajuste).</span>
    </section>
  );
}

function Lado({ l }: { l: LinhaCruzada['nova'] }) {
  if (!l) return <><td className="nt-num inv-xs" colSpan={3}>sem cadastro</td></>;
  return (
    <>
      <td className="nt-num">{fmtNum(l.sistema)}</td>
      <td className="nt-num">{fmtNum(l.contado)}</td>
      <td className="nt-num"><span className={l.dif && l.dif > 0 ? 'inv-dif-mais' : l.dif && l.dif < 0 ? 'inv-dif-menos' : ''}>{difTxt(l.dif)}</span></td>
    </>
  );
}
