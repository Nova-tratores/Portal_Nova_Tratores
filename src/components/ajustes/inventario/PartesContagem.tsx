'use client';
// Contagem em PARTES (inventário anual): cada notebook tem a sua lista.
// O responsável cria as partes (Notebook 1 · CASTRO · prateleiras A a F…); em cada notebook
// a pessoa escolhe "estou nesta parte" e digita local → código → quantidade → Enter.
// As leituras ficam só na lista daquela parte. No fim, "Unificar as partes" soma tudo por peça
// (com os locais e qual parte achou) e às cegas pede a recontagem das diferenças altas.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Layers, Laptop, Lock, MapPin, Plus, RotateCcw, Trash2, Undo2, Unlock, X, Eye, CheckCheck } from 'lucide-react';
import { textoLocal, type LocalPos } from '@/lib/ajustes/inventario-programado/regras';
import { api, fmtBRL, fmtDataHora, fmtNum } from './comum';

export interface Parte {
  id: string; nome: string; conta: string | null; area: string | null; pessoa_id: string | null; status: 'contando' | 'finalizada';
  finalizada_em: string | null; finalizada_por: string | null; leituras: number; pecas: number; possoDigitar: boolean;
}
export interface Dobrada { item_id: string; local: string; partes: string[]; qtds: number[]; codigo: string | null; descricao: string | null; conta: string | null }
export interface InfoPartes {
  migracaoFaltando?: boolean; unificada: boolean; unificada_em?: string | null; unificada_por?: string | null; organizar: boolean;
  partes: Parte[]; lidos: Record<string, { qtd: number; partes: string[] }>; dobradas: Dobrada[];
}
interface Leitura {
  id: number; item_id: string; prat: string | null; andar: string | null; caixa: string | null; qtd: number; por: string | null; em: string;
  desfeita_em: string | null; saldo: number | null; conta: string | null; codigo: string | null; descricao: string | null; fora: boolean;
}
export interface ItemRecontar { id: string; conta: string; codigo: string | null; descricao: string | null; qtd_contada: number | null; saldo_na_contagem: number | null; cmc?: number | null; locais_achados?: LocalPos[] | null }
type Opcoes = Record<string, { prat: string[]; andar: string[]; caixa: string[] }>;
const vazio: LocalPos = { prat: '', andar: '', caixa: '' };

export default function PartesContagem({ rodadaId, info, pessoas, cego, recontar, onMudou }: {
  rodadaId: string; info: InfoPartes; pessoas: Record<string, { nome: string }>; cego: boolean;
  recontar: ItemRecontar[]; onMudou: () => void;
}) {
  const url = `/api/ajustes/inventario/rodadas/${rodadaId}`;
  const chave = `inv-parte-${rodadaId}`;
  const [minha, setMinha] = useState<string>('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [nova, setNova] = useState<{ nome: string; conta: string; area: string; pessoaId: string } | null>(null);
  const [usuarios, setUsuarios] = useState<{ id: string; nome: string }[]>([]);
  const [previa, setPrevia] = useState<null | {
    abertas: string[]; itens: number; lidas: number; naoAchadas: number; foraDaLista: number; emMaisDeUma: number; dobradas: Dobrada[];
  }>(null);
  const [zerar, setZerar] = useState(true);

  useEffect(() => { try { setMinha(localStorage.getItem(chave) || ''); } catch { /* sem storage */ } }, [chave]);
  const escolher = (id: string) => { setMinha(id); try { if (id) localStorage.setItem(chave, id); else localStorage.removeItem(chave); } catch { /* cheio */ } };
  const parteMinha = info.partes.find((p) => p.id === minha) || null;
  // a parte guardada neste notebook sumiu (apagada) ou eu não digito mais nela: esquece
  useEffect(() => { if (minha && info.partes.length && !info.partes.some((p) => p.id === minha)) escolher(''); }, [minha, info.partes]); // eslint-disable-line react-hooks/exhaustive-deps

  const acao = useCallback(async (corpo: Record<string, unknown>) => {
    setOcupado(String(corpo.acao)); setErro('');
    try { return await api<Record<string, unknown>>(url, corpo); } catch (e) { setErro((e as Error).message); return null; } finally { setOcupado(''); }
  }, [url]);

  async function abrirNova() {
    setNova({ nome: `Notebook ${info.partes.length + 1}`, conta: '', area: '', pessoaId: '' });
    if (!usuarios.length) { const j = await acao({ acao: 'parte_usuarios' }); if (j) setUsuarios((j.usuarios as { id: string; nome: string }[]) || []); }
  }
  async function criar() {
    if (!nova) return;
    const j = await acao({ acao: 'parte_criar', ...nova });
    if (j) { setNova(null); onMudou(); }
  }
  async function mudarStatus(p: Parte, status: 'finalizada' | 'contando') {
    if (status === 'finalizada' && !window.confirm(`Finalizar a parte "${p.nome}"? Ela para de receber leituras (o responsável pode reabrir).`)) return;
    const j = status === 'finalizada' && !info.organizar ? await acao({ acao: 'parte_finalizar', parteId: p.id }) : await acao({ acao: 'parte_editar', parteId: p.id, status });
    if (j) onMudou();
  }
  async function remover(p: Parte) {
    if (!window.confirm(`Apagar a parte "${p.nome}"? Ela não tem leituras.`)) return;
    if (await acao({ acao: 'parte_remover', parteId: p.id })) { if (minha === p.id) escolher(''); onMudou(); }
  }
  async function verPrevia() {
    const j = await acao({ acao: 'unificar_previa' });
    if (j) setPrevia(j as never);
  }
  async function unificarAgora() {
    const j = await acao({ acao: 'unificar', zerarNaoAchadas: zerar, forcar: !!previa?.abertas.length });
    if (j) { setPrevia(null); onMudou(); }
  }
  async function desfazerUnificacao() {
    if (!window.confirm('Desfazer a unificação? As partes voltam a receber leituras e, ao unificar de novo, a contagem é refeita a partir das leituras (recontagens feitas depois de unificar se perdem).')) return;
    if (await acao({ acao: 'unificar_desfazer' })) onMudou();
  }

  if (info.migracaoFaltando) {
    return <div className="inv-aviso inv-aviso--atencao">Para contar em partes (um notebook por parte) falta rodar <b>sql/inventario-programado-partes.sql</b> no SQL Editor do Supabase.</div>;
  }
  if (!info.partes.length && !info.organizar) return null;

  const abertas = info.partes.filter((p) => p.status === 'contando').length;
  return (
    <section className="nt-card inv-partes" aria-label="Partes da contagem">
      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <h2 className="inv-secao-titulo" style={{ fontSize: 'var(--fs-md)', margin: 0 }}><Layers size="1em" aria-hidden /> Partes da contagem (uma lista por notebook)</h2>
        {info.unificada
          ? <span className="nt-badge nt-badge--ok">Unificada {fmtDataHora(info.unificada_em)}{info.unificada_por ? ` · ${info.unificada_por}` : ''}</span>
          : <span className="inv-xs">{info.partes.length} parte(s) · {abertas} contando</span>}
      </div>
      {!info.partes.length && (
        <span className="inv-xs">Crie uma parte para cada notebook (ex.: Notebook 1 · CASTRO · prateleiras A a F). Cada um digita na própria lista; no fim você unifica e sai o relatório NOVA × CASTRO.</span>
      )}
      {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}

      <div className="inv-partes__grade">
        {info.partes.map((p) => (
          <div key={p.id} className={`inv-parte${minha === p.id ? ' inv-parte--minha' : ''}`}>
            <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
              <b style={{ overflowWrap: 'anywhere' }}>{p.nome}</b>
              <span className={`nt-badge nt-badge--${p.status === 'finalizada' ? 'ok' : 'info'}`}>{p.status === 'finalizada' ? 'Finalizada' : 'Contando'}</span>
            </div>
            <span className="inv-xs">{p.conta || 'As duas empresas'}{p.area ? ` · ${p.area}` : ''}</span>
            <span className="inv-xs">{p.pessoa_id ? `Digita: ${pessoas[p.pessoa_id]?.nome || '—'}` : 'Digita: o responsável'} · {p.leituras} leitura(s) · {p.pecas} peça(s)</span>
            <div className="inv-linha">
              {p.possoDigitar && (minha === p.id
                ? <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={() => escolher('')}><Laptop size="1em" /> Sair desta parte</button>
                : <button type="button" className="nt-btn nt-btn--primario nt-btn--sm" onClick={() => escolher(p.id)}><Laptop size="1em" /> Digitar nesta parte</button>)}
              {!info.unificada && p.status === 'contando' && (p.possoDigitar || info.organizar) && (
                <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" disabled={!!ocupado} onClick={() => mudarStatus(p, 'finalizada')}><Lock size="1em" /> Finalizar</button>
              )}
              {!info.unificada && p.status === 'finalizada' && info.organizar && (
                <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" disabled={!!ocupado} onClick={() => mudarStatus(p, 'contando')}><Unlock size="1em" /> Reabrir</button>
              )}
              {!info.unificada && info.organizar && p.leituras === 0 && (
                <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" aria-label={`Apagar a parte ${p.nome}`} disabled={!!ocupado} onClick={() => remover(p)}><Trash2 size="1em" /></button>
              )}
            </div>
          </div>
        ))}
      </div>

      {info.organizar && !info.unificada && (
        <div className="inv-linha">
          <button type="button" className="nt-btn nt-btn--secundario" disabled={!!ocupado} onClick={abrirNova}><Plus size="1em" /> Nova parte</button>
          {info.partes.length > 0 && (
            <button type="button" className="nt-btn nt-btn--primario" disabled={!!ocupado} onClick={verPrevia}><CheckCheck size="1em" /> {ocupado === 'unificar_previa' ? 'Conferindo…' : 'Unificar as partes'}</button>
          )}
          {info.dobradas.length > 0 && <span className="nt-badge nt-badge--atencao" title="A mesma peça lida no mesmo local por duas partes">{info.dobradas.length} possível(is) contagem(ns) dobrada(s)</span>}
        </div>
      )}
      {info.organizar && info.unificada && (
        <div className="inv-linha">
          <button type="button" className="nt-btn nt-btn--fantasma" disabled={!!ocupado} onClick={desfazerUnificacao}><RotateCcw size="1em" /> Desfazer unificação</button>
        </div>
      )}

      {parteMinha && parteMinha.possoDigitar && (
        <DigitacaoParte rodadaId={rodadaId} parte={parteMinha} onMudou={onMudou} />
      )}
      {parteMinha && !parteMinha.possoDigitar && (
        <div className="inv-aviso inv-aviso--atencao">A parte “{parteMinha.nome}” {info.unificada ? 'já foi unificada' : 'está finalizada'}: não recebe mais leituras.</div>
      )}

      {info.unificada && cego && recontar.length > 0 && <Recontagem rodadaId={rodadaId} itens={recontar} onMudou={onMudou} />}

      {nova && (
        <div className="inv-fundo" role="dialog" aria-modal="true" aria-label="Nova parte" onClick={(e) => { if (e.target === e.currentTarget) setNova(null); }}>
          <div className="inv-janela" style={{ width: 'min(520px, 100%)' }}>
            <div className="inv-janela__topo"><h2>Nova parte da contagem</h2><button type="button" className="nt-btn nt-btn--fantasma" aria-label="Fechar" onClick={() => setNova(null)}><X size="1.2em" /></button></div>
            <div className="inv-janela__corpo">
              <label className="nt-campo"><span className="nt-rotulo">Nome</span>
                <input className="nt-input" autoFocus maxLength={60} value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></label>
              <div className="nt-campo"><span className="nt-rotulo">Empresa</span>
                <div className="inv-linha">
                  {[['', 'As duas'], ['NOVA', 'NOVA'], ['CASTRO', 'CASTRO']].map(([v, rot]) => (
                    <button key={v} type="button" className={`inv-chip${nova.conta === v ? ' inv-chip--ativo' : ''}`} onClick={() => setNova({ ...nova, conta: v })}>{rot}</button>
                  ))}
                </div>
                <span className="nt-ajuda">Com uma empresa só, o código digitado vai direto para ela (não pergunta NOVA ou CASTRO).</span>
              </div>
              <label className="nt-campo"><span className="nt-rotulo">Onde conta (opcional)</span>
                <input className="nt-input" maxLength={200} placeholder="Ex.: prateleiras A a F, mezanino" value={nova.area} onChange={(e) => setNova({ ...nova, area: e.target.value })} /></label>
              <label className="nt-campo"><span className="nt-rotulo">Quem digita (opcional)</span>
                <select className="nt-input" value={nova.pessoaId} onChange={(e) => setNova({ ...nova, pessoaId: e.target.value })}>
                  <option value="">Eu mesmo (o responsável)</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
                <span className="nt-ajuda">A pessoa escolhida recebe o aviso e entra só para digitar esta parte.</span>
              </label>
            </div>
            <div className="inv-janela__rodape">
              <button type="button" className="nt-btn nt-btn--secundario" onClick={() => setNova(null)}>Voltar</button>
              <button type="button" className="nt-btn nt-btn--primario" disabled={!nova.nome.trim() || !!ocupado} onClick={criar}>Criar parte</button>
            </div>
          </div>
        </div>
      )}

      {previa && (
        <div className="inv-fundo" role="dialog" aria-modal="true" aria-label="Unificar as partes" onClick={(e) => { if (e.target === e.currentTarget) setPrevia(null); }}>
          <div className="inv-janela" style={{ width: 'min(720px, 100%)' }}>
            <div className="inv-janela__topo"><h2>Unificar as partes</h2><button type="button" className="nt-btn nt-btn--fantasma" aria-label="Fechar" onClick={() => setPrevia(null)}><X size="1.2em" /></button></div>
            <div className="inv-janela__corpo">
              {previa.abertas.length > 0 && <div className="inv-aviso inv-aviso--atencao">Ainda contando: <b>{previa.abertas.join(', ')}</b>. Se unificar agora, essas partes param de receber leituras.</div>}
              <div className="inv-kpis">
                <div className="inv-kpi"><span>Peças na lista</span><b>{fmtNum(previa.itens)}</b></div>
                <div className="inv-kpi"><span>Achadas</span><b>{fmtNum(previa.lidas)}</b></div>
                <div className="inv-kpi"><span>Ninguém achou</span><b>{fmtNum(previa.naoAchadas)}</b></div>
                <div className="inv-kpi"><span>Fora da lista</span><b>{fmtNum(previa.foraDaLista)}</b></div>
                <div className="inv-kpi"><span>Em 2+ partes</span><b>{fmtNum(previa.emMaisDeUma)}</b></div>
              </div>
              {previa.dobradas.length > 0 && (
                <div className="inv-aviso inv-aviso--erro" style={{ display: 'grid', gap: 'var(--sp-2)' }}>
                  <span><b>Possível contagem dobrada:</b> a mesma peça foi lida no mesmo local por duas partes. Confira e desfaça a leitura repetida na lista da parte antes de unificar — senão as quantidades somam.</span>
                  <div className="nt-tabela-rolagem">
                    <table className="nt-tabela">
                      <thead><tr><th>Peça</th><th>Local</th><th>Partes (qtd)</th></tr></thead>
                      <tbody>{previa.dobradas.slice(0, 50).map((d) => (
                        <tr key={`${d.item_id}-${d.local}`}><td><span className="inv-mono">{d.codigo}</span> <span className="inv-xs">{d.conta}</span><div className="inv-xs">{d.descricao}</div></td><td className="inv-xs">{d.local}</td>
                          <td className="inv-xs">{d.partes.map((p, i) => `${p} (${fmtNum(d.qtds[i])})`).join(' · ')}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                </div>
              )}
              <label className="inv-linha" style={{ gap: 'var(--sp-2)', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                <input type="checkbox" checked={zerar} onChange={(e) => setZerar(e.target.checked)} style={{ marginTop: '0.3rem' }} />
                <span>Marcar como <b>contado 0</b> as {fmtNum(previa.naoAchadas)} peça(s) que nenhuma parte achou (explicação “Não encontrada na contagem”). Desmarcado, elas ficam sem contagem.</span>
              </label>
              <span className="inv-xs">Cada peça recebe a soma das partes, com os locais e qual parte achou. {cego ? 'Às cegas: depois de unificar, as diferenças altas pedem uma 2ª contagem antes de mostrar o saldo.' : ''} Dá para desfazer enquanto a contagem não for enviada.</span>
            </div>
            <div className="inv-janela__rodape">
              <button type="button" className="nt-btn nt-btn--secundario" onClick={() => setPrevia(null)}>Voltar</button>
              <button type="button" className="nt-btn nt-btn--primario" disabled={!!ocupado} onClick={unificarAgora}>{ocupado === 'unificar' ? 'Unificando…' : 'Unificar'}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** A lista de UM notebook: digitação + as leituras desta parte. */
function DigitacaoParte({ rodadaId, parte, onMudou }: { rodadaId: string; parte: Parte; onMudou: () => void }) {
  const url = `/api/ajustes/inventario/rodadas/${rodadaId}`;
  const chaveLocal = `inv-dupla-local-${rodadaId}-${parte.id}`;
  const [local, setLocal] = useState<LocalPos>(() => {
    try { const l = JSON.parse(localStorage.getItem(chaveLocal) || 'null'); return l ? { ...vazio, ...l } : vazio; } catch { return vazio; }
  });
  const [codigo, setCodigo] = useState('');
  const [qtd, setQtd] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [escolher, setEscolher] = useState<{ id: string; conta: string; codigo: string | null; descricao: string | null }[] | null>(null);
  const [leituras, setLeituras] = useState<Leitura[] | null>(null);
  const [busca, setBusca] = useState('');
  const [verDesfeitas, setVerDesfeitas] = useState(false);
  const [opcoes, setOpcoes] = useState<Opcoes>({});
  const refCodigo = useRef<HTMLInputElement>(null);
  const refQtd = useRef<HTMLInputElement>(null);

  const carregar = useCallback(() => {
    api<{ leituras: Leitura[] }>(url, { acao: 'parte_leituras', parteId: parte.id }).then((j) => setLeituras(j.leituras)).catch((e) => setErro((e as Error).message));
  }, [url, parte.id]);
  useEffect(() => {
    api<{ porEmpresa: Opcoes }>(url, { acao: 'opcoes_locacao' }).then((j) => setOpcoes(j.porEmpresa || {})).catch(() => setOpcoes({}));
    carregar();
  }, [url, chaveLocal, carregar]);
  useEffect(() => { try { localStorage.setItem(chaveLocal, JSON.stringify(local)); } catch { /* cheio */ } }, [local, chaveLocal]);

  const listas = useMemo(() => {
    const u = (k: keyof LocalPos) => [...new Set(Object.entries(opcoes).filter(([c]) => !parte.conta || c === parte.conta).flatMap(([, o]) => o[k] || []))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
    return { prat: u('prat'), andar: u('andar'), caixa: u('caixa') };
  }, [opcoes, parte.conta]);

  const validas = useMemo(() => (leituras || []).filter((l) => !l.desfeita_em), [leituras]);
  const pecas = useMemo(() => new Set(validas.map((l) => l.item_id)).size, [validas]);
  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return (leituras || []).filter((l) => (verDesfeitas || !l.desfeita_em) && (!t || `${l.codigo} ${l.descricao} ${textoLocal(l as never)}`.toLowerCase().includes(t)));
  }, [leituras, busca, verDesfeitas]);
  const totalPorItem = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of validas) m.set(l.item_id, (m.get(l.item_id) || 0) + l.qtd);
    return m;
  }, [validas]);

  const focarCodigo = () => setTimeout(() => refCodigo.current?.focus(), 0);

  async function gravar(extra: Record<string, unknown> = {}) {
    if (!textoLocal(local)) { setErro('Informe o local (prateleira, andar ou caixa) onde vocês estão contando.'); return; }
    if (!codigo.trim() && !extra.itemId) { refCodigo.current?.focus(); return; }
    if (!qtd.trim()) { refQtd.current?.focus(); return; }
    setOcupado(true); setErro('');
    try {
      const j = await api<{ leitura?: Leitura; escolher?: typeof escolher }>(url, { acao: 'contar_dupla', parteId: parte.id, codigo, qtd, local, ...extra });
      if (j.escolher?.length) { setEscolher(j.escolher); return; }
      if (j.leitura) setLeituras((x) => [j.leitura!, ...(x || [])]);
      setEscolher(null); setCodigo(''); setQtd('');
      focarCodigo();
    } catch (e) { setErro((e as Error).message); focarCodigo(); } finally { setOcupado(false); }
  }

  async function desfazer(l: Leitura) {
    setErro('');
    try {
      await api(url, { acao: 'leitura_desfazer', leituraId: l.id });
      setLeituras((x) => (x || []).map((y) => (y.id === l.id ? { ...y, desfeita_em: new Date().toISOString() } : y)));
    } catch (e) { setErro((e as Error).message); }
    focarCodigo();
  }
  async function finalizar() {
    if (!window.confirm(`Finalizar a parte "${parte.nome}"? Ela para de receber leituras.`)) return;
    try { await api(url, { acao: 'parte_finalizar', parteId: parte.id }); onMudou(); } catch (e) { setErro((e as Error).message); }
  }

  const campoLocal = (k: keyof LocalPos, rotulo: string) => (
    <label className="nt-campo inv-dupla__local">
      <span className="nt-rotulo">{rotulo}</span>
      <input className="nt-input" list={`inv-parte-${parte.id}-${k}`} value={local[k]} autoComplete="off"
        onChange={(e) => setLocal((l) => ({ ...l, [k]: e.target.value.toUpperCase() }))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); refCodigo.current?.focus(); } }} />
      <datalist id={`inv-parte-${parte.id}-${k}`}>{listas[k].map((v) => <option key={v} value={v} />)}</datalist>
    </label>
  );

  return (
    <div className="inv-dupla" aria-label={`Digitação da parte ${parte.nome}`}>
      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <b><MapPin size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> Neste notebook: {parte.nome}{parte.conta ? ` · ${parte.conta}` : ''}</b>
        <span className="inv-xs">{validas.length} leitura(s) · {pecas} peça(s) nesta parte</span>
      </div>
      <div className="inv-dupla__linha">
        {campoLocal('prat', 'Prateleira')}
        {campoLocal('andar', 'Andar')}
        {campoLocal('caixa', 'Caixa')}
        <label className="nt-campo inv-dupla__codigo">
          <span className="nt-rotulo">Código da peça</span>
          <input ref={refCodigo} className="nt-input inv-dupla__grande" value={codigo} autoComplete="off" autoFocus disabled={!!escolher}
            onChange={(e) => setCodigo(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (codigo.trim()) refQtd.current?.focus(); } }} />
        </label>
        <label className="nt-campo inv-dupla__qtd">
          <span className="nt-rotulo">Quantidade</span>
          <input ref={refQtd} className="nt-input inv-dupla__grande" inputMode="decimal" value={qtd} autoComplete="off" disabled={!!escolher}
            onChange={(e) => setQtd(e.target.value.replace(/[^\d.,]/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); gravar(); }
              if (e.key === 'Escape') { e.preventDefault(); refCodigo.current?.focus(); }
            }} />
        </label>
        <button type="button" className="nt-btn nt-btn--primario inv-dupla__ok" disabled={ocupado || !!escolher} onClick={() => gravar()}>
          <CornerDownLeft size="1em" /> {ocupado ? 'Gravando…' : 'Gravar'}
        </button>
      </div>
      <span className="inv-xs">
        Local → Enter → código → Enter → quantidade → Enter. Esc volta ao código. As leituras ficam só nesta parte; a soma com as outras partes acontece ao unificar.
        {!textoLocal(local) && <b> Informe o local antes de começar a prateleira.</b>}
      </span>
      {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}
      {escolher && (
        <div className="inv-aviso inv-aviso--atencao" role="alert">
          <span>Este código existe nas duas empresas. De qual é a peça?</span>
          <div className="inv-linha">
            {escolher.map((o) => (
              <button key={o.id} type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={() => gravar({ itemId: o.id })}>{o.conta} · {o.codigo} {o.descricao?.slice(0, 40)}</button>
            ))}
            <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => { setEscolher(null); focarCodigo(); }}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
        <input className="nt-input" style={{ flex: '1 1 14rem', maxWidth: '22rem' }} placeholder="Procurar na lista desta parte…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <label className="inv-linha inv-xs" style={{ gap: 'var(--sp-1)' }}><input type="checkbox" checked={verDesfeitas} onChange={(e) => setVerDesfeitas(e.target.checked)} /> Mostrar desfeitas</label>
        <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={finalizar}><Lock size="1em" /> Terminei esta parte</button>
      </div>
      {leituras == null ? <div className="nt-carregando">Carregando a lista desta parte…</div> : !visiveis.length ? (
        <div className="nt-vazio">{leituras.length ? 'Nada com essa busca.' : 'Nenhuma leitura ainda nesta parte.'}</div>
      ) : (
        <div className="nt-tabela-rolagem" style={{ maxHeight: '28rem', overflowY: 'auto' }}>
          <table className="nt-tabela">
            <thead><tr><th>Hora</th><th>Código</th><th>Descrição</th><th>Local</th><th className="nt-num">Qtd</th><th className="nt-num">Total na parte</th><th /></tr></thead>
            <tbody>
              {visiveis.slice(0, 400).map((l) => (
                <tr key={l.id} style={l.desfeita_em ? { opacity: 0.5, textDecoration: 'line-through' } : undefined}>
                  <td className="inv-xs">{new Date(l.em).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="inv-mono">{l.codigo}{l.conta && !parte.conta ? <span className="inv-xs"> {l.conta}</span> : null}{l.fora && <span className="nt-badge nt-badge--info" style={{ marginLeft: 'var(--sp-1)' }}>Fora da lista</span>}</td>
                  <td style={{ overflowWrap: 'anywhere', minWidth: '10rem' }}>{l.descricao}</td>
                  <td className="inv-xs">{textoLocal(l as never) || '—'}</td>
                  <td className="nt-num">{fmtNum(l.qtd)}</td>
                  <td className="nt-num">{fmtNum(totalPorItem.get(l.item_id) ?? 0)}</td>
                  <td>{!l.desfeita_em && <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => desfazer(l)} title="Tirar esta leitura"><Undo2 size="1em" /> Desfazer</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visiveis.length > 400 && <span className="inv-xs">Mostrando as 400 mais recentes; use a busca para achar as outras.</span>}
        </div>
      )}
    </div>
  );
}

/** Às cegas, depois de unificar: diferenças altas pedem a 2ª contagem; só então o saldo aparece. */
function Recontagem({ rodadaId, itens, onMudou }: { rodadaId: string; itens: ItemRecontar[]; onMudou: () => void }) {
  const [valores, setValores] = useState<Record<string, string>>({});
  const [revelados, setRevelados] = useState<ItemRecontar[]>([]);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState('');
  async function gravar(i: ItemRecontar) {
    const v = valores[i.id];
    if (!v?.trim()) return;
    setOcupado(i.id); setErro('');
    try {
      const j = await api<{ item: ItemRecontar }>(`/api/ajustes/inventario/rodadas/${rodadaId}`, { acao: 'recontar', itemId: i.id, qtd: v });
      setRevelados((x) => [{ ...j.item, qtd_contada: j.item.qtd_contada }, ...x].slice(0, 10));
      onMudou();
    } catch (e) { setErro((e as Error).message); } finally { setOcupado(''); }
  }
  return (
    <div className="inv-aviso inv-aviso--atencao" style={{ display: 'grid', gap: 'var(--sp-2)' }}>
      <span><RotateCcw size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> <b>{itens.length} peça(s) com diferença alta</b>: contem de novo (todas as prateleiras onde a peça está) e digitem a 2ª contagem. O saldo só aparece depois.</span>
      {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}
      <div className="nt-tabela-rolagem" style={{ maxHeight: '22rem', overflowY: 'auto' }}>
        <table className="nt-tabela">
          <thead><tr><th>Peça</th><th>Onde foi achada</th><th className="nt-num">2ª contagem</th></tr></thead>
          <tbody>{itens.map((i) => (
            <tr key={i.id}>
              <td><span className="inv-mono">{i.codigo}</span> <span className="inv-xs">{i.conta}</span><div className="inv-xs" style={{ overflowWrap: 'anywhere' }}>{i.descricao}</div></td>
              <td className="inv-xs">{i.locais_achados?.map((l) => textoLocal(l)).filter(Boolean).join(' · ') || '—'}</td>
              <td className="nt-num">
                <span className="inv-linha" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                  <input className="nt-input inv-qtd" inputMode="decimal" aria-label={`2ª contagem de ${i.codigo}`} value={valores[i.id] || ''}
                    onChange={(e) => setValores((m) => ({ ...m, [i.id]: e.target.value.replace(/[^\d.,]/g, '') }))}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); gravar(i); } }} />
                  <button type="button" className="nt-btn nt-btn--primario nt-btn--sm" disabled={ocupado === i.id || !valores[i.id]?.trim()} onClick={() => gravar(i)}>Gravar</button>
                </span>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {revelados.length > 0 && (
        <div style={{ display: 'grid', gap: 'var(--sp-1)' }}>
          {revelados.map((i) => {
            const dif = Number(i.qtd_contada) - Number(i.saldo_na_contagem || 0);
            return (
              <span key={i.id} className="inv-xs"><Eye size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> <b>{i.codigo}</b> · saldo na Omie {fmtNum(i.saldo_na_contagem)} · 2ª contagem {fmtNum(i.qtd_contada)}
                {dif !== 0 ? <> · diferença <b className={dif > 0 ? 'inv-dif-mais' : 'inv-dif-menos'}>{dif > 0 ? '+' : ''}{fmtNum(dif)}</b> ({fmtBRL(dif * Number(i.cmc || 0))}) — explique na tabela</> : ' · bate'}</span>
            );
          })}
        </div>
      )}
    </div>
  );
}
