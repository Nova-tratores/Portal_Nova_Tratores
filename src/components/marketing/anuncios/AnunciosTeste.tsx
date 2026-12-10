'use client';
// PÁGINA DE TESTE dos Anúncios das máquinas (Fase 0, 10/12/2026). Máquinas REAIS do estoque; anúncios de EXEMPLO.
// Nada é gravado: as ações mexem só na memória da tela. O José escolhe entre a Opção 1 e a 2 antes da Fase 1.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import {
  CANAIS_PADRAO, DIAS_SEM_DIVULGACAO, META_PADRAO, alertasDaMaquina, alertasDoAnuncio, kpis, tarefasDoDia,
  type Anuncio, type Canal, type Contexto, type Maquina, type TipoMaquina,
} from '@/lib/marketing/anuncios/regras';
import { gerarExemplos } from '@/lib/marketing/anuncios/exemplos';
import CartoesMaquinas from './CartoesMaquinas';
import FilaDoDia from './FilaDoDia';
import { ComoLer, JanelaMaquina, JanelaRegistrar, Selo, type Acoes } from './kit';
import './anuncios.css';

type Opcao = 'cartoes' | 'fila';
type FiltroKpi = '' | 'anunciadas' | 'sem_divulgacao' | 'pendente_remocao' | 'renovar';

export default function AnunciosTeste() {
  const [opcao, setOpcao] = useState<Opcao>('cartoes');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [atualizado, setAtualizado] = useState<string | null>(null);
  const [hoje, setHoje] = useState(() => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }));
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [anuncios, setAnuncios] = useState<Anuncio[]>([]);
  const [busca, setBusca] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [tipo, setTipo] = useState<'' | TipoMaquina>('');
  const [kpiFiltro, setKpiFiltro] = useState<FiltroKpi>('');
  const [dono, setDono] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const [registrar, setRegistrar] = useState<{ maquinaId?: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lembra a opção escolhida na página de teste
    try { const o = localStorage.getItem('anuncios-teste-opcao'); if (o === 'cartoes' || o === 'fila') setOpcao(o); } catch { /* sem storage */ }
  }, []);
  const escolher = (o: Opcao) => { setOpcao(o); try { localStorage.setItem('anuncios-teste-opcao', o); } catch { /* ok */ } };

  const carregar = useCallback(async () => {
    setCarregando(true); setErro(null);
    try {
      const r = await fetchAuth('/api/marketing/anuncios/maquinas');
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.erro || `HTTP ${r.status}`);
      const ex = gerarExemplos(j.maquinas as Maquina[], j.hoje);
      setMaquinas(ex.maquinas); setAnuncios(ex.anuncios); setAvisos(j.avisos || []); setAtualizado(j.atualizado); setHoje(j.hoje);
    } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const [canais, setCanais] = useState<Canal[]>(CANAIS_PADRAO);
  const ctx: Contexto = useMemo(() => ({ maquinas, anuncios, canais, meta: META_PADRAO, hoje }), [maquinas, anuncios, canais, hoje]);
  const numeros = useMemo(() => kpis(ctx), [ctx]);

  const mudarAnuncio = (id: string, p: Partial<Anuncio>, msg: string) => { setAnuncios((l) => l.map((a) => (a.id === id ? { ...a, ...p } : a))); setToast(msg); };
  const acoes: Acoes = {
    abrirMaquina: (id) => setAberta(id),
    registrar: (maquinaId) => { setAberta(null); setRegistrar({ maquinaId }); },
    renovar: (id) => mudarAnuncio(id, { renovadoEm: hoje }, 'Renovado hoje: o contador voltou a zero'),
    pausar: (id) => mudarAnuncio(id, { status: 'pausado' }, 'Anúncio pausado'),
    reativar: (id) => mudarAnuncio(id, { status: 'ativo', renovadoEm: hoje }, 'Anúncio reativado'),
    remover: (id) => mudarAnuncio(id, { status: 'removido' }, 'Marcado como removido'),
    corrigirPreco: (id) => { const a = anuncios.find((x) => x.id === id); const m = maquinas.find((x) => x.id === a?.maquinaId); mudarAnuncio(id, { preco: m?.preco ?? a?.preco ?? null }, 'Preço do anúncio igual ao da máquina'); },
    definirPreco: (mid, v) => { setMaquinas((l) => l.map((m) => (m.id === mid ? { ...m, preco: v } : m))); setToast('Preço salvo (só nesta tela de teste)'); },
    copiar: (texto, oque) => { void navigator.clipboard?.writeText(texto).then(() => setToast(oque), () => setToast('Não consegui copiar')); },
  };

  const empresas = useMemo(() => [...new Set(maquinas.flatMap((m) => m.empresas))].sort(), [maquinas]);
  const donos = useMemo(() => [...new Set(anuncios.map((a) => a.dono))].sort(), [anuncios]);
  const termo = busca.trim().toLowerCase();

  const lista = useMemo(() => maquinas.filter((m) => {
    if (empresa && !m.empresas.includes(empresa)) return false;
    if (tipo && m.tipo !== tipo) return false;
    if (termo && !`${m.nome} ${m.descricao} ${m.codigos.join(' ')} ${m.marca}`.toLowerCase().includes(termo)) return false;
    if (dono && !anuncios.some((a) => a.maquinaId === m.id && a.dono === dono)) return false;
    if (kpiFiltro === 'anunciadas') return m.status !== 'vendida' && !alertasDaMaquina(m, ctx).includes('sem_divulgacao') && anuncios.some((a) => a.maquinaId === m.id);
    if (kpiFiltro === 'sem_divulgacao') return alertasDaMaquina(m, ctx).includes('sem_divulgacao');
    if (kpiFiltro === 'pendente_remocao') return alertasDaMaquina(m, ctx).includes('pendente_remocao');
    if (kpiFiltro === 'renovar') return anuncios.some((a) => a.maquinaId === m.id && alertasDoAnuncio(a, ctx).includes('renovar'));
    return true;
  }), [maquinas, anuncios, ctx, empresa, tipo, termo, dono, kpiFiltro]);

  const tarefas = useMemo(() => {
    const ids = new Set(lista.map((m) => m.id));
    return tarefasDoDia(ctx).filter((t) => ids.has(t.maquinaId) && (!dono || t.dono === dono || (dono === '__sem' && !t.dono)));
  }, [ctx, lista, dono]);

  const kpi = (chave: FiltroKpi, num: number, rotulo: string, classe = '') => (
    <button type="button" className={`anu-kpi ${classe}`} aria-pressed={kpiFiltro === chave} onClick={() => setKpiFiltro(kpiFiltro === chave ? '' : chave)}>
      <span className="anu-kpi-num">{num}</span><span className="anu-kpi-rot">{rotulo}</span>
    </button>
  );
  const maquinaAberta = maquinas.find((m) => m.id === aberta);

  return (
    <div className="anu">
      <div className="anu-teste" role="note">
        <Selo cor="exemplo">PÁGINA DE TESTE</Selo>
        <span><b>Máquinas reais</b> do estoque (NOVA e CASTRO{atualizado ? `, atualizado ${new Date(atualizado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}); <b>anúncios de exemplo</b>. Nada é gravado: as ações valem só nesta tela.</span>
      </div>

      <div className="anu-opcoes" role="group" aria-label="Escolha a opção de tela">
        <button type="button" className="anu-opcao" aria-pressed={opcao === 'cartoes'} onClick={() => escolher('cartoes')}>Opção 1 · Cartões por máquina</button>
        <button type="button" className="anu-opcao" aria-pressed={opcao === 'fila'} onClick={() => escolher('fila')}>Opção 2 · Fila de tarefas do dia</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="anu-btn" onClick={() => void carregar()} disabled={carregando}><RefreshCw size="1em" /> Atualizar</button>
        <button type="button" className="anu-btn prim" onClick={() => setRegistrar({})} disabled={!maquinas.length}><Plus size="1em" /> Registrar anúncio</button>
      </div>

      <ComoLer chave={opcao} itens={opcao === 'cartoes' ? [
        <>Cada cartão é uma <b>máquina do estoque</b>. Implemento ou trator novo igual vira um cartão só (o anúncio vale para o modelo); <b>usado</b> é um cartão por unidade.</>,
        <>Os selos de canal: <b>verde</b> no ar, <b>amarelo</b> renovar, <b>vermelho piscando</b> remover (máquina vendida), azul pausado, riscado removido, <b>tracejado</b> = canal da meta sem anúncio.</>,
        <>A barra é a <b>meta de canais</b> do tipo de máquina. &quot;Instagram/Facebook (Marketing)&quot; conta sozinho pelos posts reais do robô.</>,
        <>Clique nos números do topo para filtrar e no cartão para ver os anúncios e agir com 1 clique.</>,
      ] : [
        <>A fila mostra <b>o que fazer hoje</b>, do mais urgente ao menos: remover (vendida) → pausar (reservada há muito) → anunciar ({DIAS_SEM_DIVULGACAO}+ dias sem anúncio) → renovar → ficha do usado → preço → conta de quem saiu → meta.</>,
        <>Cada linha tem o botão da ação. No celular o vendedor vê só as dele (filtro &quot;Tarefas de&quot;).</>,
        <>A faixa da esquerda dá a urgência: vermelha = hoje, amarela = logo, azul = rotina.</>,
      ]} />

      <div className="anu-kpis">
        {kpi('', numeros.disponiveis, 'máquinas no estoque')}
        {kpi('anunciadas', numeros.anunciadas, `anunciadas · ${numeros.coberturaMedia}% da meta`, 'ok')}
        {kpi('renovar', numeros.ativos, 'anúncios no ar (clique: a renovar)')}
        {kpi('sem_divulgacao', numeros.semAnuncio, 'sem nenhum anúncio', numeros.semAnuncio ? 'aviso' : '')}
        {kpi('pendente_remocao', numeros.pendentesRemocao, 'pendentes de remoção', numeros.pendentesRemocao ? 'perigo' : '')}
      </div>

      <div className="anu-filtros">
        <input className="anu-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modelo, série, chassi ou marca" aria-label="Buscar máquina" />
        <select className="anu-select" value={empresa} onChange={(e) => setEmpresa(e.target.value)} aria-label="Empresa">
          <option value="">NOVA e CASTRO</option>
          {empresas.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <select className="anu-select" value={tipo} onChange={(e) => setTipo(e.target.value as '' | TipoMaquina)} aria-label="Tipo">
          <option value="">Todos os tipos</option>
          <option value="trator">Trator novo</option>
          <option value="implemento">Implemento novo</option>
          <option value="usado">Usado / seminovo</option>
        </select>
        <select className="anu-select" value={dono} onChange={(e) => setDono(e.target.value)} aria-label={opcao === 'fila' ? 'Tarefas de' : 'Dono do anúncio'}>
          <option value="">{opcao === 'fila' ? 'Tarefas de todos' : 'Todos os donos'}</option>
          {donos.map((d) => <option key={d} value={d}>{d}</option>)}
          {opcao === 'fila' && <option value="__sem">Marketing / responsável</option>}
        </select>
      </div>

      {avisos.map((a) => <div key={a} className="anu-aviso" style={{ marginBottom: 'var(--sp-3)' }}>{a}</div>)}
      {erro && <div className="anu-erro">Não consegui ler as máquinas: {erro}</div>}
      {carregando && !maquinas.length && <div className="anu-vazio">Lendo o estoque…</div>}

      {!carregando || maquinas.length ? (opcao === 'cartoes'
        ? <CartoesMaquinas lista={lista} ctx={ctx} acoes={acoes} />
        : <FilaDoDia tarefas={tarefas} ctx={ctx} acoes={acoes} />) : null}

      {maquinaAberta && <JanelaMaquina key={maquinaAberta.id} m={maquinaAberta} ctx={ctx} acoes={acoes} aoFechar={() => setAberta(null)} />}
      {registrar && (
        <JanelaRegistrar ctx={ctx} maquinaId={registrar.maquinaId} aoFechar={() => setRegistrar(null)} aoNovoCanal={(c) => { setCanais((l) => [...l.filter((x) => !x.automatico), c, ...l.filter((x) => x.automatico)]); setToast(`Canal "${c.nome}" incluído (só nesta tela)`); }} aoSalvar={(novos) => {
          setAnuncios((l) => [...l, ...novos.map((n, i) => {
            const num = 900 + l.length + i;
            return { id: `novo-${num}`, codigo: `A${num}`, maquinaId: n.maquinaId, canalId: n.canalId, link: n.link, conta: n.conta, dono: 'Você (teste)', donoAtivo: true,
              publicadoEm: hoje, renovadoEm: null, preco: maquinas.find((m) => m.id === n.maquinaId)?.preco ?? null, status: 'ativo' as const, observacao: n.motivo };
          })]);
          setRegistrar(null); setToast(`${novos.length} anúncio(s) registrado(s) (só nesta tela)`);
        }} />
      )}
      {toast && <div role="status" style={{ position: 'fixed', bottom: 'var(--sp-5)', left: '50%', transform: 'translateX(-50%)', background: 'var(--c-text)', color: 'var(--c-surface)', padding: 'var(--sp-3) var(--sp-4)', borderRadius: 'var(--radius-md)', zIndex: 9600, boxShadow: 'var(--shadow-2)', fontSize: 'var(--fs-sm)' }}>{toast}</div>}
    </div>
  );
}
