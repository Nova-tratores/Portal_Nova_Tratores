'use client';
// Tratores da campanha de campo: lidos do Controle de Revisões (tabela tratores) pelo modelo e pelo
// chassi de corte do boletim. Só lista — o cliente não é avisado (decisão de 01/12/2026).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import { dataBR, STATUS_TRATOR, type StatusTrator } from '@/lib/boletins/regras';
import type { TratorCampanha } from './tipos';

type Contagem = { total: number; pendentes: number; feitos: number; nao_se_aplica: number; conferir: number };

export default function TratoresCampanha({ boletimId, podeMarcar, numero }: { boletimId: string; podeMarcar: boolean; numero: string }) {
  const [lista, setLista] = useState<TratorCampanha[] | null>(null);
  const [cont, setCont] = useState<Contagem | null>(null);
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState<'todos' | StatusTrator>('pendente');
  const [busca, setBusca] = useState('');
  const [salvando, setSalvando] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const r = await fetchAuth(`/api/boletins/${boletimId}/tratores`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível carregar os tratores.');
      setLista(j.tratores); setCont(j.contagem);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  }, [boletimId]);

  useEffect(() => { void carregar(); }, [carregar]);

  async function marcar(t: TratorCampanha, status: StatusTrator) {
    let os = t.os, obs = t.obs;
    if (status === 'feito') os = window.prompt(`Nº da OS em que o ${t.chassi} foi feito (pode deixar em branco):`, t.os) ?? t.os;
    if (status === 'nao_se_aplica') {
      const m = window.prompt('Por que não se aplica? (ex.: já veio com a peça nova, trator vendido para fora da região)', t.obs);
      if (!m?.trim()) return;
      obs = m;
    }
    setSalvando(t.chassi);
    try {
      const r = await fetchAuth(`/api/boletins/${boletimId}/tratores`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chassi: t.chassi, status, os, obs }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível salvar.');
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setSalvando('');
    }
  }

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (lista || []).filter((t) => (filtro === 'todos' || t.status === filtro)
      && (!q || `${t.chassi} ${t.cliente} ${t.cidade} ${t.modelo}`.toLowerCase().includes(q)));
  }, [lista, filtro, busca]);

  function baixarCsv() {
    const linhas = [['Chassi', 'Modelo', 'Cliente', 'Cidade', 'Entrega', 'Situação', 'OS', 'Observação', 'Conferir']]
      .concat((lista || []).map((t) => [t.chassi, t.modelo, t.cliente, t.cidade, dataBR(t.entrega), STATUS_TRATOR.find((s) => s.id === t.status)?.nome || t.status, t.os, t.obs, t.situacao === 'conferir' ? t.motivo : '']));
    const csv = linhas.map((l) => l.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `tratores-${numero.replace(/[^\w-]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (erro && !lista) return <div className="bol-erro" role="alert">{erro} <button className="bol-btn" onClick={() => void carregar()}>Tentar de novo</button></div>;
  if (!lista || !cont) return <div className="bol-esqueleto" aria-label="Carregando tratores" />;

  return (
    <div>
      {erro && <div className="bol-erro" role="alert">{erro}</div>}
      <div className="bol-kpis" style={{ marginBottom: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <div className="bol-kpi"><b>{cont.total}</b><span>tratores nossos</span></div>
        <div className="bol-kpi"><b>{cont.pendentes}</b><span>pendentes</span></div>
        <div className="bol-kpi"><b>{cont.feitos}</b><span>feitos</span></div>
        <div className="bol-kpi"><b>{cont.nao_se_aplica}</b><span>não se aplica</span></div>
        {cont.conferir > 0 && <div className="bol-kpi"><b>{cont.conferir}</b><span>para conferir o chassi</span></div>}
      </div>
      <div className="bol-filtros">
        <select className="bol-campo" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} aria-label="Situação">
          <option value="todos">Todas as situações</option>
          {STATUS_TRATOR.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <input className="bol-campo bol-busca" placeholder="Chassi, cliente ou cidade" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar trator" />
        <button className="bol-btn" onClick={() => void carregar()}><RefreshCw size="1em" aria-hidden /> Atualizar</button>
        <button className="bol-btn" onClick={baixarCsv} disabled={!lista.length}><Download size="1em" aria-hidden /> Baixar planilha</button>
      </div>
      {!visiveis.length ? (
        <div className="bol-vazio">{lista.length ? 'Nenhum trator nesta situação.' : 'Nenhum trator do Controle de Revisões entra neste boletim (modelo ou chassi).'}</div>
      ) : (
        <div className="bol-cartao bol-tabela-caixa">
          <table className="bol-tabela">
            <thead><tr><th>Chassi</th><th>Modelo</th><th>Cliente</th><th>Cidade</th><th>Entrega</th><th>Situação</th>{podeMarcar && <th>Marcar</th>}</tr></thead>
            <tbody>
              {visiveis.map((t) => (
                <tr key={t.chassi}>
                  <td className="bol-mono">{t.chassi}{t.situacao === 'conferir' && <div><span className="bol-badge bol-badge-warning" title={t.motivo}>Conferir: {t.motivo}</span></div>}</td>
                  <td>{t.modelo}</td>
                  <td>{t.cliente || '—'}</td>
                  <td>{t.cidade || '—'}</td>
                  <td className="bol-num">{dataBR(t.entrega) || '—'}</td>
                  <td>
                    <span className={`bol-badge ${t.status === 'feito' ? 'bol-badge-success' : t.status === 'nao_se_aplica' ? 'bol-badge-neutro' : 'bol-badge-warning'}`}>
                      {STATUS_TRATOR.find((s) => s.id === t.status)?.nome}
                    </span>
                    {(t.os || t.obs) && <div className="bol-muted">{t.os && `OS ${t.os}`}{t.os && t.obs ? ' · ' : ''}{t.obs}</div>}
                    {t.marcado_por && <div className="bol-muted">por {t.marcado_por}</div>}
                  </td>
                  {podeMarcar && (
                    <td>
                      <div style={{ display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap' }}>
                        {t.status !== 'feito' && <button className="bol-btn" disabled={salvando === t.chassi} onClick={() => void marcar(t, 'feito')}>Feito</button>}
                        {t.status !== 'nao_se_aplica' && <button className="bol-btn" disabled={salvando === t.chassi} onClick={() => void marcar(t, 'nao_se_aplica')}>Não se aplica</button>}
                        {t.status !== 'pendente' && <button className="bol-btn bol-btn-fantasma" disabled={salvando === t.chassi} onClick={() => void marcar(t, 'pendente')}>Voltar a pendente</button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
