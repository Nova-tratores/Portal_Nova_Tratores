'use client';
// /boletins — Boletins das fábricas (grupo Serviços, 01/12/2026).
// Abas: Boletins (arquivo pesquisável) · Campanhas de campo (tratores nossos que precisam do serviço)
//       · Para conferir (rascunhos lidos do PDF; só quem publica).
// Deep-link: ?aba=boletins|campanhas|conferir&id=<boletim>
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileText, Upload, X } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import { dataBR, nomeTipo, TIPOS_BOLETIM } from '@/lib/boletins/regras';
import DetalheBoletim from './DetalheBoletim';
import { corTipo, textoModelos, type Boletim, type Campanha } from './tipos';
import './boletins.css';

type Aba = 'boletins' | 'campanhas' | 'conferir';

export default function BoletinsTela() {
  const router = useRouter();
  const sp = useSearchParams();
  const aba = (['boletins', 'campanhas', 'conferir'].includes(sp.get('aba') || '') ? sp.get('aba') : 'boletins') as Aba;
  const idAberto = sp.get('id');

  const [boletins, setBoletins] = useState<Boletim[] | null>(null);
  const [fabricas, setFabricas] = useState<string[]>([]);
  const [podePublicar, setPodePublicar] = useState(false);
  const [podeCampanhas, setPodeCampanhas] = useState(false);
  const [campanhas, setCampanhas] = useState<Campanha[] | null>(null);
  const [erro, setErro] = useState('');
  const [migracao, setMigracao] = useState(false);
  const [busca, setBusca] = useState('');
  const [buscaServidor, setBuscaServidor] = useState('');
  const [fFab, setFFab] = useState('');
  const [fTipo, setFTipo] = useState('');
  const [fModelo, setFModelo] = useState('');
  const [fAno, setFAno] = useState('');
  const [soAcao, setSoAcao] = useState(false);
  const [subindo, setSubindo] = useState(false);

  const irPara = useCallback((p: { aba?: Aba; id?: string | null }) => {
    const u = new URLSearchParams(sp.toString());
    if (p.aba) u.set('aba', p.aba);
    if (p.id === null) u.delete('id'); else if (p.id) u.set('id', p.id);
    router.replace(`/boletins?${u}`, { scroll: false });
  }, [router, sp]);

  const carregar = useCallback(async (q: string) => {
    setErro('');
    try {
      const r = await fetchAuth(`/api/boletins${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      const j = await r.json();
      if (!r.ok) { setMigracao(!!j.migracaoFaltando); throw new Error(j.error || 'Não foi possível carregar os boletins.'); }
      setBoletins(j.boletins); setFabricas(j.fabricas); setPodePublicar(j.podePublicar); setPodeCampanhas(j.podeCampanhas);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e)); setBoletins((b) => b ?? []);
    }
  }, []);

  const carregarCampanhas = useCallback(async () => {
    try {
      const r = await fetchAuth('/api/boletins?campanhas=1');
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível carregar as campanhas.');
      setCampanhas(j.campanhas);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e)); setCampanhas([]);
    }
  }, []);

  // busca no TEXTO dos boletins vai ao servidor (com uma pausa enquanto digita)
  const relogio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(relogio.current);
    relogio.current = setTimeout(() => setBuscaServidor(busca.trim()), 450);
    return () => clearTimeout(relogio.current);
  }, [busca]);
  useEffect(() => { void carregar(buscaServidor); }, [carregar, buscaServidor]);
  useEffect(() => { if (aba === 'campanhas' && !campanhas) void carregarCampanhas(); }, [aba, campanhas, carregarCampanhas]);

  const publicados = useMemo(() => (boletins || []).filter((b) => b.status === 'publicado'), [boletins]);
  const rascunhos = useMemo(() => (boletins || []).filter((b) => b.status === 'rascunho'), [boletins]);

  const opcoes = useMemo(() => {
    const mod = new Set<string>(), anos = new Set<string>();
    for (const b of publicados) {
      b.modelos.filter((m) => m !== '*').forEach((m) => mod.add(m));
      if (b.data_emissao) anos.add(b.data_emissao.slice(0, 4));
    }
    return { modelos: [...mod].sort(), anos: [...anos].sort().reverse() };
  }, [publicados]);

  const filtrados = useMemo(() => publicados.filter((b) =>
    (!fFab || b.fabrica === fFab) && (!fTipo || b.tipo === fTipo) && (!fAno || b.data_emissao?.startsWith(fAno))
    && (!fModelo || b.modelos.includes(fModelo) || b.modelos.includes('*')) && (!soAcao || b.exige_acao),
  ), [publicados, fFab, fTipo, fAno, fModelo, soAcao]);

  const aberto = useMemo(() => (boletins || []).find((b) => b.id === idAberto) || (campanhas || []).find((b) => b.id === idAberto) || null, [boletins, campanhas, idAberto]);

  function aoMudar(b: Boletim | null) {
    if (!b) { void carregar(buscaServidor); setCampanhas(null); return; }
    setBoletins((lista) => (lista || []).map((x) => (x.id === b.id ? { ...x, ...b } : x)));
    setCampanhas(null);
  }

  const lista = aba === 'conferir' ? rascunhos : filtrados;

  return (
    <div className="bol">
      <div className="bol-topo">
        <div className="bol-guias" role="tablist" aria-label="Boletins">
          <button className="bol-guia" role="tab" aria-selected={aba === 'boletins'} onClick={() => irPara({ aba: 'boletins', id: null })}>Boletins <span className="bol-muted">{publicados.length || ''}</span></button>
          <button className="bol-guia" role="tab" aria-selected={aba === 'campanhas'} onClick={() => irPara({ aba: 'campanhas', id: null })}>Campanhas de campo</button>
          {podePublicar && (
            <button className="bol-guia" role="tab" aria-selected={aba === 'conferir'} onClick={() => irPara({ aba: 'conferir', id: null })}>
              Para conferir {rascunhos.length > 0 && <span className="bol-n">{rascunhos.length}</span>}
            </button>
          )}
        </div>
        {podePublicar && <button className="bol-btn bol-btn-primario" onClick={() => setSubindo(true)}><Upload size="1em" aria-hidden /> Subir boletim</button>}
      </div>

      <details className="bol-ajuda">
        <summary>Como ler esta tela</summary>
        <ul>
          <li><b>Boletins</b>: tudo o que as fábricas mandaram (Mahindra e as outras marcas do catálogo). A busca procura também dentro do texto do PDF.</li>
          <li><b>Exige ação</b> = a fábrica pede um serviço ou mudança de processo; o quadro amarelo diz o que fazer.</li>
          <li><b>Campanhas de campo</b>: para cada boletim que exige serviço, os tratores do <i>Controle de Revisões</i> com o modelo e o chassi que entram. Marque cada um como feito (com a OS) ou não se aplica.</li>
          <li>Chassi com selo <b>Conferir</b>: o portal não conseguiu decidir sozinho (chassi incompleto no cadastro ou outra numeração) — olhe o boletim.</li>
          {podePublicar && <li><b>Para conferir</b>: boletim subido ainda não aparece para ninguém. O portal lê número, data, modelos e chassi do PDF; confira e publique.</li>}
        </ul>
      </details>

      {erro && (
        <div className="bol-erro" role="alert">
          {migracao ? 'O módulo ainda não foi ativado no banco (falta aplicar sql/boletins-fabrica.sql).' : erro}
          {!migracao && <button className="bol-btn" onClick={() => void carregar(buscaServidor)}>Tentar de novo</button>}
        </div>
      )}

      {aba !== 'campanhas' && (
        <>
          {aba === 'boletins' && (
            <div className="bol-filtros">
              <input className="bol-campo bol-busca" type="search" placeholder="Buscar: número, assunto, peça, palavra do texto…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar boletim" />
              <select className="bol-campo" value={fFab} onChange={(e) => setFFab(e.target.value)} aria-label="Fábrica">
                <option value="">Todas as fábricas</option>
                {fabricas.map((f) => <option key={f}>{f}</option>)}
              </select>
              <select className="bol-campo" value={fTipo} onChange={(e) => setFTipo(e.target.value)} aria-label="Tipo">
                <option value="">Todos os tipos</option>
                {TIPOS_BOLETIM.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </select>
              <select className="bol-campo" value={fModelo} onChange={(e) => setFModelo(e.target.value)} aria-label="Modelo">
                <option value="">Todos os modelos</option>
                {opcoes.modelos.map((m) => <option key={m}>{m}</option>)}
              </select>
              <select className="bol-campo" value={fAno} onChange={(e) => setFAno(e.target.value)} aria-label="Ano">
                <option value="">Todos os anos</option>
                {opcoes.anos.map((a) => <option key={a}>{a}</option>)}
              </select>
              <label className="bol-check"><input type="checkbox" checked={soAcao} onChange={(e) => setSoAcao(e.target.checked)} /> Só os que exigem ação</label>
            </div>
          )}

          <div className="bol-cartao">
            {!boletins ? (
              <>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="bol-esqueleto" />)}</>
            ) : !lista.length ? (
              <div className="bol-vazio">
                <FileText size={32} aria-hidden style={{ display: 'block', margin: '0 auto var(--sp-2)' }} />
                {aba === 'conferir' ? 'Nada para conferir. Os boletins subidos aparecem aqui antes de publicar.' : busca || fFab || fTipo || fModelo || fAno || soAcao ? 'Nenhum boletim com esses filtros.' : 'Nenhum boletim publicado ainda.'}
              </div>
            ) : (
              <>
                <div className="bol-tabela-caixa bol-tabela-lista">
                  <table className="bol-tabela">
                    <thead><tr><th>Número</th><th>Data</th><th>Fábrica</th><th>Assunto</th><th>Tipo</th><th>Modelos</th><th>Áreas</th></tr></thead>
                    <tbody>
                      {lista.map((b) => (
                        <tr key={b.id} className="bol-linha" tabIndex={0} onClick={() => irPara({ id: b.id })} onKeyDown={(e) => { if (e.key === 'Enter') irPara({ id: b.id }); }}>
                          <td className="bol-mono">{b.numero || '—'}</td>
                          <td className="bol-num">{dataBR(b.data_emissao) || '—'}</td>
                          <td>{b.fabrica}</td>
                          <td style={{ minWidth: 260 }}>{b.referencia || b.arquivo_nome}{b.exige_acao && <> <span className="bol-badge bol-badge-danger">Exige ação</span></>}</td>
                          <td><span className={`bol-badge bol-badge-${corTipo(b.tipo)}`}>{nomeTipo(b.tipo)}</span></td>
                          <td>{textoModelos(b.modelos)}</td>
                          <td className="bol-muted">{b.areas.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="bol-cards">
                  {lista.map((b) => (
                    <div key={b.id} className="bol-card" role="button" tabIndex={0} onClick={() => irPara({ id: b.id })}>
                      <div className="bol-badges">
                        <span className="bol-mono">{b.numero || '—'}</span>
                        <span className={`bol-badge bol-badge-${corTipo(b.tipo)}`}>{nomeTipo(b.tipo)}</span>
                        {b.exige_acao && <span className="bol-badge bol-badge-danger">Exige ação</span>}
                      </div>
                      <div className="bol-card-titulo">{b.referencia || b.arquivo_nome}</div>
                      <div className="bol-muted">{b.fabrica} · {dataBR(b.data_emissao) || 'sem data'} · {textoModelos(b.modelos)}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          {aba === 'boletins' && boletins && <p className="bol-muted">{filtrados.length} de {publicados.length} boletins</p>}
        </>
      )}

      {aba === 'campanhas' && (
        !campanhas ? <div className="bol-cartao">{[0, 1, 2].map((i) => <div key={i} className="bol-esqueleto" />)}</div>
          : !campanhas.length ? <div className="bol-cartao bol-vazio">Nenhum boletim publicado exige serviço nos tratores.</div>
            : (
              <div className="bol-camps">
                {campanhas.map((c) => {
                  const feitos = c.total - c.pendentes;
                  return (
                    <button key={c.id} className="bol-cartao bol-camp" onClick={() => irPara({ id: c.id })}>
                      <div className="bol-badges"><span className="bol-mono">{c.fabrica} {c.numero}</span><span className="bol-muted">{dataBR(c.data_emissao)}</span></div>
                      <h3>{c.referencia}</h3>
                      <div className="bol-muted">Modelos: {textoModelos(c.modelos)}{c.chassi_corte ? ` · corte ${c.chassi_corte}` : ''}</div>
                      <div className="bol-barra" aria-hidden><span style={{ width: `${c.total ? Math.round((feitos / c.total) * 100) : 0}%` }} /></div>
                      <div className="bol-kpis">
                        <div className="bol-kpi"><b>{c.total}</b><span>tratores nossos</span></div>
                        <div className="bol-kpi"><b>{c.pendentes}</b><span>pendentes</span></div>
                        <div className="bol-kpi"><b>{c.feitos}</b><span>feitos</span></div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
      )}

      {aberto && (
        <DetalheBoletim
          key={aberto.id}
          boletim={aberto}
          fabricas={fabricas}
          podePublicar={podePublicar}
          podeCampanhas={podeCampanhas}
          abrirEdicao={aba === 'conferir'}
          onFechar={() => irPara({ id: null })}
          onMudou={aoMudar}
        />
      )}

      {subindo && (
        <SubirBoletim
          fabricas={fabricas}
          onFechar={() => setSubindo(false)}
          onCriado={(b) => { setBoletins((l) => [b, ...(l || [])]); setSubindo(false); irPara({ aba: 'conferir', id: b.id }); }}
        />
      )}
    </div>
  );
}

function SubirBoletim({ fabricas, onFechar, onCriado }: { fabricas: string[]; onFechar: () => void; onCriado: (b: Boletim) => void }) {
  const [fabrica, setFabrica] = useState(fabricas[0] || 'Mahindra');
  const [arq, setArq] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  async function enviar() {
    if (!arq) { setErro('Escolha o PDF do boletim.'); return; }
    setEnviando(true); setErro('');
    try {
      const fd = new FormData(); fd.append('arquivo', arq); fd.append('fabrica', fabrica);
      const r = await fetchAuth('/api/boletins', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Não foi possível subir o boletim.');
      onCriado(j.boletim);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="bol-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !enviando) onFechar(); }}>
      <div className="bol-modal bol-modal-peq" role="dialog" aria-modal="true" aria-label="Subir boletim">
        <div className="bol-modal-cab">
          <h2 style={{ flex: 1 }}>Subir boletim</h2>
          <button className="bol-btn bol-btn-fantasma" onClick={onFechar} disabled={enviando} aria-label="Fechar"><X size="1.25em" /></button>
        </div>
        <div className="bol-modal-corpo">
          {erro && <div className="bol-erro" role="alert">{erro}</div>}
          <div className="bol-form" style={{ gridTemplateColumns: '1fr' }}>
            <label>Fábrica
              <select className="bol-campo" value={fabrica} onChange={(e) => setFabrica(e.target.value)}>
                {fabricas.map((f) => <option key={f}>{f}</option>)}
              </select>
            </label>
            <label>Arquivo do boletim (PDF)
              <input className="bol-campo" type="file" accept="application/pdf,.pdf" onChange={(e) => setArq(e.target.files?.[0] || null)} />
            </label>
            <p className="bol-dica" style={{ margin: 0 }}>O portal lê número, data, assunto, modelos, chassi de corte e peças do PDF. Você confere na próxima tela antes de publicar.</p>
          </div>
        </div>
        <div className="bol-modal-rodape">
          <button className="bol-btn bol-btn-fantasma" onClick={onFechar} disabled={enviando}>Cancelar</button>
          <button className="bol-btn bol-btn-primario" onClick={() => void enviar()} disabled={enviando || !arq}>{enviando ? 'Lendo o boletim…' : 'Subir e ler'}</button>
        </div>
      </div>
    </div>
  );
}
