'use client';
// Tela /boletins (Opção 2 · Painel, escolhida em 01/12/2026): números que filtram, campanhas em aberto
// numa faixa e os boletins em cartões por ano. Quem publica tem "Subir boletim" e "Para conferir".
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ClipboardCheck, FileText, Search, Tractor, Upload, Wrench } from 'lucide-react';
import { dataBR, nomeTipo, TIPOS_BOLETIM } from '@/lib/boletins/regras';
import DetalheBoletim from '../DetalheBoletim';
import SubirBoletim from '../SubirBoletim';
import { textoModelos, type Boletim } from '../tipos';
import { ComoLer, Conta, IconeTipo, porAno, SeloTipo, type DadosBoletins } from './kit';

type Foco = 'todos' | 'acao' | 'campanhas' | 'conferir';

/** inicialId / inicialConferir vêm do link (?id=, ?aba=conferir) — os avisos do sino abrem o boletim certo. */
export default function Painel({ dados, inicialId, inicialConferir }: { dados: DadosBoletins; inicialId?: string | null; inicialConferir?: boolean }) {
  const { boletins, campanhas, fabricas, podePublicar, podeCampanhas } = dados;
  const [foco, setFoco] = useState<Foco>(inicialConferir ? 'conferir' : 'todos');
  const [tipo, setTipo] = useState('');
  const [modelo, setModelo] = useState('');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<Boletim | null>(null);
  const [editando, setEditando] = useState(false);
  const [subindo, setSubindo] = useState(false);
  const [linkUsado, setLinkUsado] = useState(false);

  const publicados = useMemo(() => (boletins || []).filter((b) => b.status === 'publicado'), [boletins]);
  const rascunhos = useMemo(() => (boletins || []).filter((b) => b.status === 'rascunho'), [boletins]);

  // link direto (?id=) abre o boletim uma vez, quando a lista chegar
  useEffect(() => {
    if (linkUsado || !inicialId || !boletins) return;
    const b = boletins.find((x) => x.id === inicialId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abre o boletim do link uma vez só
    setLinkUsado(true);
    if (b) { setAberto(b); setEditando(b.status === 'rascunho'); }
  }, [boletins, inicialId, linkUsado]);
  const abrir = (b: Boletim, editar = false) => { setAberto(b); setEditando(editar); };
  const camps = useMemo(() => (campanhas || []).filter((c) => c.pendentes > 0).sort((a, b) => b.pendentes - a.pendentes), [campanhas]);
  const tratoresPendentes = camps.reduce((s, c) => s + c.pendentes, 0);

  const contaTipo = useMemo(() => {
    const m = new Map<string, number>();
    publicados.forEach((b) => m.set(b.tipo, (m.get(b.tipo) || 0) + 1));
    return m;
  }, [publicados]);
  const modelos = useMemo(() => {
    const m = new Map<string, number>();
    publicados.forEach((b) => b.modelos.filter((x) => x !== '*').forEach((x) => m.set(x, (m.get(x) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [publicados]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return publicados.filter((b) =>
      (foco !== 'acao' || b.exige_acao)
      && (!tipo || b.tipo === tipo)
      && (!modelo || b.modelos.includes(modelo) || b.modelos.includes('*'))
      && (!q || `${b.numero} ${b.referencia} ${b.resumo || ''} ${b.pecas.join(' ')} ${b.modelos_texto || ''}`.toLowerCase().includes(q)));
  }, [publicados, foco, tipo, modelo, busca]);

  const abrirCampanha = (id: string) => { const b = (boletins || []).find((x) => x.id === id) || (campanhas || []).find((x) => x.id === id); if (b) abrir(b); };

  if (!boletins) {
    return <div className="bv-grade">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="bv-esq" />)}</div>;
  }

  return (
    <div>
      {podePublicar && (
        <div className="bv-linha" style={{ justifyContent: 'flex-end', marginBottom: 'var(--sp-3)' }}>
          {rascunhos.length > 0 && (
            <button type="button" className="bv-filtro" aria-pressed={foco === 'conferir'} onClick={() => setFoco(foco === 'conferir' ? 'todos' : 'conferir')}>
              <ClipboardCheck size="1em" aria-hidden /> Para conferir <span className="bv-n">{rascunhos.length}</span>
            </button>
          )}
          <button type="button" className="bv-btn bv-btn-primario" onClick={() => setSubindo(true)}><Upload size="1em" aria-hidden /> Subir boletim</button>
        </div>
      )}

      <ComoLer chave="painel" itens={[
        <>Os <b>números de cima</b> também são filtros: toque em &ldquo;Exigem ação&rdquo; para ver só o que pede serviço.</>,
        <><b>Campanhas em aberto</b>: os serviços da fábrica que ainda faltam fazer nos tratores que vendemos. A barra verde é quanto já foi feito.</>,
        <>Cada <b>cartão</b> é um boletim. A cor e o ícone dizem o tipo; o quadro amarelo diz o que fazer. Toque para ler tudo e abrir o PDF.</>,
        <>Use os <b>modelos</b> para ver só os boletins do trator que está na oficina.</>,
        ...(podePublicar ? [<><b>Subir boletim</b>: o portal lê o PDF e o Claude escreve o resumo. Ele fica em <b>Para conferir</b> até alguém revisar e publicar.</>] : []),
      ]} />

      <div className="bv-kpis">
        <button type="button" className="bv-kpi bv-entra" aria-pressed={foco === 'todos'} onClick={() => setFoco('todos')}>
          <span className="bv-ico" style={{ background: 'var(--c-surface-2)', color: 'var(--c-text)' }} aria-hidden><FileText size="1.2em" /></span>
          <span><span className="bv-kpi-rot">Boletins</span><br /><span className="bv-kpi-val"><Conta valor={publicados.length} /></span></span>
        </button>
        <button type="button" className="bv-kpi bv-entra" style={{ animationDelay: '60ms' }} aria-pressed={foco === 'acao'} onClick={() => setFoco(foco === 'acao' ? 'todos' : 'acao')}>
          <span className="bv-ico" style={{ background: 'var(--c-warning-bg)', color: 'var(--c-warning-fg)' }} aria-hidden><Wrench size="1.2em" /></span>
          <span><span className="bv-kpi-rot">Exigem ação</span><br /><span className="bv-kpi-val"><Conta valor={publicados.filter((b) => b.exige_acao).length} /></span></span>
        </button>
        <button type="button" className="bv-kpi bv-entra" style={{ animationDelay: '120ms' }} aria-pressed={foco === 'campanhas'} onClick={() => setFoco(foco === 'campanhas' ? 'todos' : 'campanhas')}>
          <span className="bv-ico" style={{ background: 'var(--c-danger-bg)', color: 'var(--c-danger-fg)' }} aria-hidden><AlertTriangle size="1.2em" /></span>
          <span><span className="bv-kpi-rot">Campanhas em aberto</span><br /><span className="bv-kpi-val"><Conta valor={camps.length} /></span></span>
        </button>
        <button type="button" className="bv-kpi bv-entra" style={{ animationDelay: '180ms' }} aria-pressed={foco === 'campanhas'} onClick={() => setFoco('campanhas')}>
          <span className="bv-ico" style={{ background: 'var(--c-info-bg)', color: 'var(--c-info-fg)' }} aria-hidden><Tractor size="1.2em" /></span>
          <span><span className="bv-kpi-rot">Tratores pendentes</span><br /><span className="bv-kpi-val"><Conta valor={tratoresPendentes} /></span></span>
        </button>
      </div>

      {camps.length > 0 && (
        <section aria-label="Campanhas em aberto">
          <div className="bv-ano"><h3>Campanhas em aberto</h3><span className="bv-mudo">tratores nossos que ainda precisam do serviço</span></div>
          <div className="bv-camps">
            {camps.map((c, i) => {
              const feitos = c.total - c.pendentes;
              const pct = c.total ? Math.round((feitos / c.total) * 100) : 0;
              return (
                <button key={c.id} type="button" className="bv-camp bv-entra" style={{ animationDelay: `${i * 50}ms` }} onClick={() => abrirCampanha(c.id)}>
                  <div className="bv-linha"><IconeTipo tipo="campanha_campo" /><span className="bv-mono">{c.numero}</span><span className="bv-mudo">{dataBR(c.data_emissao)}</span></div>
                  <h4>{c.referencia}</h4>
                  <div className="bv-mudo">Modelos: {textoModelos(c.modelos)}</div>
                  <div className="bv-barra" aria-hidden><span style={{ width: `${pct}%` }} /></div>
                  <div className="bv-linha" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 'var(--fs-sm)' }}><b>{c.pendentes}</b> pendentes</span>
                    <span className="bv-mudo">{feitos} de {c.total} feitos</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {foco === 'conferir' && (
        <section aria-label="Para conferir">
          <div className="bv-ano"><h3>Para conferir</h3><span className="bv-mudo">ninguém vê estes boletins até serem publicados</span></div>
          {!rascunhos.length ? <div className="bv-vazio">Nada para conferir.</div> : (
            <div className="bv-grade">
              {rascunhos.map((b, i) => (
                <button key={b.id} type="button" className="bv-card bv-entra" style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }} onClick={() => abrir(b, true)}>
                  <div className="bv-linha" style={{ justifyContent: 'space-between' }}>
                    <span className="bv-selo" style={{ background: 'var(--c-warning-bg)', color: 'var(--c-warning-fg)' }}>Rascunho</span>
                    <span className="bv-mudo">{dataBR(b.data_emissao) || 'sem data'}</span>
                  </div>
                  <div className="bv-linha"><span className="bv-mono">{b.numero || 'Sem número'}</span><span className="bv-mudo">· {b.fabrica}</span></div>
                  <h4>{b.referencia || b.arquivo_nome}</h4>
                  {b.resumo && <p>{b.resumo}</p>}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {foco !== 'campanhas' && foco !== 'conferir' && (
        <>
          <div className="bv-filtros">
            <label style={{ position: 'relative', display: 'block' }}>
              <span className="sr-only" style={{ position: 'absolute', left: -9999 }}>Buscar boletim</span>
              <Search size="1em" aria-hidden style={{ position: 'absolute', left: 'var(--sp-3)', top: '50%', transform: 'translateY(-50%)', color: 'var(--c-text-muted)' }} />
              <input className="bv-campo" style={{ paddingLeft: 'var(--sp-7)' }} type="search" placeholder="Buscar por número, assunto, peça ou palavra do resumo" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
            <div className="bv-chips" role="group" aria-label="Tipo">
              <button type="button" className="bv-filtro" aria-pressed={!tipo} onClick={() => setTipo('')}>Todos os tipos</button>
              {TIPOS_BOLETIM.filter((t) => contaTipo.get(t.id)).map((t) => (
                <button key={t.id} type="button" className="bv-filtro" aria-pressed={tipo === t.id} title={t.frase} onClick={() => setTipo(tipo === t.id ? '' : t.id)}>
                  {t.nome} <span className="bv-n">{contaTipo.get(t.id)}</span>
                </button>
              ))}
            </div>
            <div className="bv-chips" role="group" aria-label="Modelo">
              <button type="button" className="bv-filtro" aria-pressed={!modelo} onClick={() => setModelo('')}>Todos os modelos</button>
              {modelos.map(([m, n]) => (
                <button key={m} type="button" className="bv-filtro" aria-pressed={modelo === m} onClick={() => setModelo(modelo === m ? '' : m)}>{m} <span className="bv-n">{n}</span></button>
              ))}
            </div>
          </div>

          {!filtrados.length ? (
            <div className="bv-vazio">Nenhum boletim com esses filtros.</div>
          ) : porAno(filtrados).map(([ano, lista]) => (
            <section key={ano}>
              <div className="bv-ano"><h3>{ano}</h3><span className="bv-mudo">{lista.length} {lista.length === 1 ? 'boletim' : 'boletins'}</span></div>
              <div className="bv-grade">
                {lista.map((b, i) => (
                  <button key={b.id} type="button" className="bv-card bv-entra" style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }} onClick={() => abrir(b)}>
                    <div className="bv-linha" style={{ justifyContent: 'space-between' }}>
                      <SeloTipo tipo={b.tipo} />
                      <span className="bv-mudo">{dataBR(b.data_emissao)}</span>
                    </div>
                    <div className="bv-linha"><span className="bv-mono">{b.numero || 'Sem número'}</span>{fabricas.length > 1 && <span className="bv-mudo">· {b.fabrica}</span>}</div>
                    <h4>{b.referencia || b.arquivo_nome}</h4>
                    {b.resumo && <p>{b.resumo}</p>}
                    {b.exige_acao && b.acao && <div className="bv-acao"><Wrench size="1em" aria-hidden style={{ flex: 'none', marginTop: 2 }} /><span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{b.acao}</span></div>}
                    <div className="bv-card-pe">
                      {(b.modelos.includes('*') ? ['Todos os modelos'] : b.modelos).slice(0, 6).map((m) => <span key={m} className="bv-chip">{m}</span>)}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <p className="bv-mudo" style={{ marginTop: 'var(--sp-4)' }}>{filtrados.length} de {publicados.length} boletins{tipo ? ` · ${nomeTipo(tipo)}` : ''}{modelo ? ` · ${modelo}` : ''}</p>
        </>
      )}

      {aberto && (
        <DetalheBoletim key={aberto.id} boletim={aberto} fabricas={fabricas} podePublicar={podePublicar} podeCampanhas={podeCampanhas} abrirEdicao={editando}
          onFechar={() => setAberto(null)} onMudou={(b) => { dados.trocar(b, aberto.id); if (!b) setAberto(null); else dados.recarregar(); }} />
      )}

      {subindo && (
        <SubirBoletim fabricas={fabricas} onFechar={() => setSubindo(false)}
          onCriado={(b) => { setSubindo(false); dados.recarregar(); setFoco('conferir'); abrir(b, true); }} />
      )}
    </div>
  );
}
