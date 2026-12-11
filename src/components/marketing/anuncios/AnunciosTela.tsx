'use client';
// Anúncios das máquinas (Fase 1, 10/12/2026). Duas vistas (José: "quero manter as duas opções"):
// Cartões por máquina e Fila de tarefas do dia. `modo='vendedor'` = tela /anuncios do satélite: abre na Fila,
// já filtrada nas tarefas da pessoa, com o botão grande "Registrar anúncio".
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link2, Plus, RefreshCw, Settings } from 'lucide-react';
import { fetchAuth } from '@/lib/auth/client';
import { comprimir } from '@/lib/opa-pecas/fotos';
import {
  CANAIS_PADRAO, LIMITES_PADRAO, META_PADRAO, alertasDaMaquina, alertasDoAnuncio, kpis, tarefasDoDia,
  type Anuncio, type Canal, type Contexto, type Ficha, type Limites, type Maquina, type TipoMaquina,
} from '@/lib/marketing/anuncios/regras';
import CartoesMaquinas from './CartoesMaquinas';
import FilaDoDia from './FilaDoDia';
import { ComoLer, JanelaMaquina, type Acoes, type Detalhe, type Poderes } from './kit';
import { JanelaCarga, JanelaConfig, JanelaFicha, JanelaRegistrar, type ConfigTela, type NovoAnuncioTela } from './janelas';
import './anuncios.css';

type Opcao = 'cartoes' | 'fila';
type FiltroKpi = '' | 'anunciadas' | 'sem_divulgacao' | 'pendente_remocao' | 'renovar';
type ConfigBanco = { meta: Record<TipoMaquina, string[]>; dias_sem_divulgacao: number; dias_reserva_longa: number; dias_escalar_remocao: number; avisar_remocao: string[]; responsavel_usado_id: string | null; resumo_para?: string[] };
interface Painel {
  hoje: string; atualizado: string | null; avisos: string[]; migracaoFaltando: boolean;
  maquinas: Maquina[]; anuncios: Anuncio[]; canais: Canal[]; canaisConfig: (Canal & { ativo: boolean; ordem: number })[];
  meta: Record<TipoMaquina, string[]>; limites: Limites; config: ConfigBanco; usuarios: { id: string; nome: string }[];
  poderes: Poderes; eu: { id: string; nome: string };
}

const SEM_PODER: Poderes = { todos: false, preco: false, config: false };

async function api<T = Record<string, unknown>>(corpo: Record<string, unknown>): Promise<T> {
  const r = await fetchAuth('/api/marketing/anuncios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.erro || `HTTP ${r.status}`);
  return j as T;
}

export default function AnunciosTela({ modo = 'marketing' }: { modo?: 'marketing' | 'vendedor' }) {
  const vendedor = modo === 'vendedor';
  const [opcao, setOpcao] = useState<Opcao>(vendedor ? 'fila' : 'cartoes');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [p, setP] = useState<Painel | null>(null);
  const [busca, setBusca] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [tipo, setTipo] = useState<'' | TipoMaquina>('');
  const [kpiFiltro, setKpiFiltro] = useState<FiltroKpi>('');
  const [dono, setDono] = useState(vendedor ? '__eu' : '');
  const [aberta, setAberta] = useState<string | null>(null);
  const [registrar, setRegistrar] = useState<{ maquinaId?: string } | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const [carga, setCarga] = useState(false);
  const [config, setConfig] = useState(false);
  const [toast, setToast] = useState<{ txt: string; erro?: boolean } | null>(null);
  const chaveOpcao = `anuncios-opcao-${modo}`;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lembra a vista escolhida
    try { const o = localStorage.getItem(chaveOpcao); if (o === 'cartoes' || o === 'fila') setOpcao(o); } catch { /* sem storage */ }
  }, [chaveOpcao]);
  const escolher = (o: Opcao) => { setOpcao(o); try { localStorage.setItem(chaveOpcao, o); } catch { /* ok */ } };

  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true);
    setErro(null);
    try {
      const r = await fetchAuth('/api/marketing/anuncios');
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.erro || `HTTP ${r.status}`);
      setP(j as Painel);
    } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toast]);

  const avisar = (txt: string, e = false) => setToast({ txt, erro: e });
  /** roda a escrita, avisa e relê o painel; devolve se deu certo */
  const fazer = useCallback(async (corpo: Record<string, unknown>, ok: string): Promise<boolean> => {
    try { await api(corpo); setToast({ txt: ok }); await carregar(true); return true; } catch (e) { setToast({ txt: (e as Error).message, erro: true }); return false; }
  }, [carregar]);

  const ctx: Contexto = useMemo(() => ({
    maquinas: p?.maquinas || [], anuncios: p?.anuncios || [], canais: p?.canais || CANAIS_PADRAO,
    meta: p?.meta || META_PADRAO, hoje: p?.hoje || new Date().toISOString().slice(0, 10), limites: p?.limites || LIMITES_PADRAO,
  }), [p]);
  const numeros = useMemo(() => kpis(ctx), [ctx]);
  const eu = p?.eu.id || '';

  const carregarDetalhe = useCallback(async (id: string): Promise<Detalhe | null> => {
    try {
      const r = await fetchAuth(`/api/marketing/anuncios/maquina?id=${encodeURIComponent(id)}`);
      const j = await r.json();
      return r.ok && j.ok ? (j as Detalhe) : null;
    } catch { return null; }
  }, []);

  const acoes: Acoes = useMemo(() => ({
    poderes: p?.poderes || SEM_PODER, euId: eu,
    abrirMaquina: (id) => setAberta(id),
    registrar: (maquinaId) => { setAberta(null); setRegistrar({ maquinaId }); },
    abrirFicha: (id) => { setAberta(null); setFicha(id); },
    renovar: (id) => void fazer({ acao: 'anuncio', id, oque: 'renovar' }, 'Renovado hoje: o contador voltou a zero'),
    pausar: (id) => void fazer({ acao: 'anuncio', id, oque: 'pausar' }, 'Anúncio pausado'),
    reativar: (id) => void fazer({ acao: 'anuncio', id, oque: 'reativar' }, 'Anúncio reativado'),
    remover: (id) => void fazer({ acao: 'anuncio', id, oque: 'remover' }, 'Marcado como removido'),
    corrigirPreco: (id) => void fazer({ acao: 'anuncio', id, oque: 'corrigir_preco' }, 'Preço do anúncio igual ao da máquina'),
    definirPreco: (maquinaId, valor) => void fazer({ acao: 'preco', maquinaId, valor }, 'Preço salvo'),
    copiar: (texto, oque) => { void navigator.clipboard?.writeText(texto).then(() => avisar(oque), () => avisar('Não consegui copiar', true)); },
    carregarDetalhe,
  }), [p?.poderes, eu, fazer, carregarDetalhe]);

  const novoCanal = async (nome: string, tipoCanal: Canal['tipo']): Promise<Canal | null> => {
    try { const j = await api<{ canal: Canal }>({ acao: 'canal_novo', canal: { nome, tipo: tipoCanal } }); avisar(`Canal "${j.canal.nome}" incluído`); await carregar(true); return j.canal; }
    catch (e) { avisar((e as Error).message, true); return null; }
  };
  const salvarAnuncios = async (novos: NovoAnuncioTela[]) => {
    try { const j = await api<{ codigos: string[] }>({ acao: 'registrar', anuncios: novos }); avisar(`${j.codigos.length} anúncio(s) registrado(s): ${j.codigos.join(', ')}`); await carregar(true); return true; }
    catch (e) { avisar((e as Error).message, true); return false; }
  };

  const empresas = useMemo(() => [...new Set(ctx.maquinas.flatMap((m) => m.empresas))].sort(), [ctx.maquinas]);
  const donos = useMemo(() => [...new Map(ctx.anuncios.map((a) => [a.donoId || a.dono, a.dono])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [ctx.anuncios]);
  const termo = busca.trim().toLowerCase();
  const doDono = useCallback((a: Pick<Anuncio, 'donoId' | 'dono'>) => (dono === '__eu' ? a.donoId === eu : (a.donoId || a.dono) === dono), [dono, eu]);

  const lista = useMemo(() => ctx.maquinas.filter((m) => {
    if (empresa && !m.empresas.includes(empresa)) return false;
    if (tipo && m.tipo !== tipo) return false;
    if (termo && !`${m.nome} ${m.descricao} ${m.codigos.join(' ')} ${m.marca}`.toLowerCase().includes(termo)) return false;
    if (dono && dono !== '__sem' && opcao === 'cartoes' && !ctx.anuncios.some((a) => a.maquinaId === m.id && doDono(a))) return false;
    if (kpiFiltro === 'anunciadas') return m.status !== 'vendida' && ctx.anuncios.some((a) => a.maquinaId === m.id) && !alertasDaMaquina(m, ctx).includes('sem_divulgacao');
    if (kpiFiltro === 'sem_divulgacao') return alertasDaMaquina(m, ctx).includes('sem_divulgacao');
    if (kpiFiltro === 'pendente_remocao') return alertasDaMaquina(m, ctx).includes('pendente_remocao');
    if (kpiFiltro === 'renovar') return ctx.anuncios.some((a) => a.maquinaId === m.id && alertasDoAnuncio(a, ctx).includes('renovar'));
    return true;
  }), [ctx, empresa, tipo, termo, dono, kpiFiltro, opcao, doDono]);

  const tarefas = useMemo(() => {
    const ids = new Set(lista.map((m) => m.id));
    return tarefasDoDia(ctx).filter((t) => ids.has(t.maquinaId) && (!dono
      || (dono === '__sem' ? !t.donoId : dono === '__eu' ? t.donoId === eu || (vendedor && !t.donoId && (t.tipo === 'anunciar' || t.tipo === 'completar_meta')) : (t.donoId || t.dono) === dono)));
  }, [ctx, lista, dono, eu, vendedor]);

  const kpi = (chave: FiltroKpi, num: number, rotulo: string, classe = '') => (
    <button type="button" className={`anu-kpi ${classe}`} aria-pressed={kpiFiltro === chave} onClick={() => setKpiFiltro(kpiFiltro === chave ? '' : chave)}>
      <span className="anu-kpi-num">{num}</span><span className="anu-kpi-rot">{rotulo}</span>
    </button>
  );
  const maquinaAberta = ctx.maquinas.find((m) => m.id === aberta);
  const maquinaFicha = ctx.maquinas.find((m) => m.id === ficha);
  const cfgTela: ConfigTela | null = p ? {
    canais: p.canaisConfig.length ? p.canaisConfig : p.canais.map((c, i) => ({ ...c, ativo: true, ordem: i * 10 })),
    meta: p.config.meta, diasSemDivulgacao: p.config.dias_sem_divulgacao, diasReservaLonga: p.config.dias_reserva_longa,
    diasEscalarRemocao: p.config.dias_escalar_remocao, avisarRemocao: p.config.avisar_remocao, responsavelUsadoId: p.config.responsavel_usado_id,
    resumoPara: p.config.resumo_para || [],
  } : null;
  const lim = ctx.limites || LIMITES_PADRAO;

  return (
    <div className={`anu${vendedor ? ' anu-vendedor' : ''}`}>
      {vendedor && <h1 className="anu-titulo">Meus anúncios</h1>}
      {p?.migracaoFaltando && <div className="anu-erro" style={{ marginBottom: 'var(--sp-3)' }}>Falta aplicar <b>sql/marketing-anuncios.sql</b> no Supabase. As máquinas aparecem, mas registrar, preço e ficha ficam travados.</div>}

      <div className="anu-opcoes" role="group" aria-label="Vista">
        <button type="button" className="anu-opcao" aria-pressed={opcao === 'cartoes'} onClick={() => escolher('cartoes')}>Cartões por máquina</button>
        <button type="button" className="anu-opcao" aria-pressed={opcao === 'fila'} onClick={() => escolher('fila')}>Tarefas do dia{tarefas.length ? ` (${tarefas.length})` : ''}</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="anu-btn" onClick={() => void carregar()} disabled={carregando} aria-label="Atualizar"><RefreshCw size="1em" /> {vendedor ? '' : 'Atualizar'}</button>
        {!vendedor && p?.poderes.todos && <button type="button" className="anu-btn" onClick={() => setCarga(true)} disabled={!ctx.maquinas.length}><Link2 size="1em" /> Colar links</button>}
        {!vendedor && p?.poderes.config && <button type="button" className="anu-btn" onClick={() => setConfig(true)}><Settings size="1em" /> Configurar</button>}
        <button type="button" className="anu-btn prim anu-registrar" onClick={() => setRegistrar({})} disabled={!ctx.maquinas.length}><Plus size="1em" /> Registrar anúncio</button>
      </div>

      <ComoLer chave={`${modo}-${opcao}`} itens={opcao === 'cartoes' ? [
        <>Cada cartão é uma <b>máquina do estoque</b> (NOVA e CASTRO). Trator ou implemento novo igual vira um cartão só (o anúncio vale para o modelo); <b>usado</b> é um cartão por unidade e só anuncia com ficha e fotos.</>,
        <>Selos de canal: <b>verde</b> no ar, <b>amarelo</b> renovar, <b>vermelho piscando</b> remover (máquina vendida), azul pausado, riscado removido, <b>tracejado</b> = canal da meta sem anúncio.</>,
        <>A barra é a <b>meta de canais</b> do tipo. &quot;Instagram/Facebook (Marketing)&quot; conta sozinho pelos posts do robô.</>,
        <>Máquina vendida (pedido faturado ou saiu do estoque) põe os anúncios em <b>Pendente de remoção</b> e avisa o dono no sino. Se há <b>compra para o estoque a caminho</b> na SC, o modelo continua anunciado.</>,
        <>Todo dia cedo o robô abre os links da <b>OLX e do Mercado Livre</b>: o que saiu do ar vira Expirado (ou confirma a remoção da vendida). Às 07:15 cada pessoa recebe no sino o <b>resumo</b> do que fazer.</>,
      ] : [
        <>O que fazer hoje, do mais urgente ao menos: remover (vendida) → pausar (reservada há mais de {lim.diasReservaLonga} dias) → anunciar ({lim.diasSemDivulgacao}+ dias sem anúncio) → renovar → ficha do usado → preço → conta de quem saiu → meta.</>,
        <>Cada linha tem o botão da ação. {vendedor ? 'Aqui aparecem as suas tarefas e as máquinas sem anúncio.' : 'Use "Tarefas de" para ver as de cada pessoa.'}</>,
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
          <option value="__eu">{opcao === 'fila' ? 'Minhas tarefas' : 'Meus anúncios'}</option>
          {donos.filter(([k]) => k !== eu).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
          {opcao === 'fila' && <option value="__sem">Marketing / responsável</option>}
        </select>
      </div>

      {p?.avisos.map((a) => <div key={a} className="anu-aviso" style={{ marginBottom: 'var(--sp-3)' }}>{a}</div>)}
      {erro && <div className="anu-erro">Não consegui ler os anúncios: {erro}</div>}
      {carregando && !p && <div className="anu-vazio">Lendo o estoque e os anúncios…</div>}
      {p && (opcao === 'cartoes'
        ? <CartoesMaquinas lista={lista} ctx={ctx} acoes={acoes} />
        : <FilaDoDia tarefas={tarefas} ctx={ctx} acoes={acoes} />)}
      {p?.atualizado && <p className="anu-sub" style={{ marginTop: 'var(--sp-4)' }}>Estoque das máquinas atualizado em {new Date(p.atualizado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.</p>}

      {maquinaAberta && <JanelaMaquina key={maquinaAberta.id} m={maquinaAberta} ctx={ctx} acoes={acoes} aoFechar={() => setAberta(null)} />}
      {registrar && p && <JanelaRegistrar ctx={ctx} maquinaId={registrar.maquinaId} euNome={p.eu.nome} aoFechar={() => setRegistrar(null)} aoSalvar={salvarAnuncios} aoNovoCanal={novoCanal} />}
      {carga && <JanelaCarga ctx={ctx} aoFechar={() => setCarga(false)} aoSalvar={salvarAnuncios}
        lerTitulos={async (links) => { try { return (await api<{ titulos: { link: string; titulo: string | null }[] }>({ acao: 'titulos', links })).titulos; } catch { return []; } }} />}
      {maquinaFicha && <JanelaFicha nome={maquinaFicha.nome} maquinaId={maquinaFicha.id} carregar={carregarDetalhe} aoFechar={() => { setFicha(null); void carregar(true); }}
        aoSalvarFicha={(f: Ficha) => fazer({ acao: 'ficha', maquinaId: maquinaFicha.id, ficha: f }, 'Ficha salva')}
        aoFoto={async (posicao, arquivo) => {
          try {
            const { grande } = await comprimir(arquivo);
            const fd = new FormData();
            fd.set('maquinaId', maquinaFicha.id); fd.set('posicao', String(posicao)); fd.set('foto', grande, 'foto.jpg');
            const r = await fetchAuth('/api/marketing/anuncios/fotos', { method: 'POST', body: fd });
            const j = await r.json().catch(() => ({}));
            if (!r.ok || !j.ok) throw new Error(j.erro || `HTTP ${r.status}`);
            avisar('Foto salva'); return true;
          } catch (e) { avisar((e as Error).message, true); return false; }
        }} />}
      {config && cfgTela && p && <JanelaConfig inicial={cfgTela} usuarios={p.usuarios} aoFechar={() => setConfig(false)} aoNovoCanal={novoCanal}
        aoSalvar={async (c) => {
          try {
            await api({ acao: 'canais', canais: c.canais.filter((x) => !x.automatico).map((x) => ({ id: x.id, nome: x.nome, tipo: x.tipo, renovarDias: x.renovarDias, ativo: x.ativo, ordem: x.ordem })) });
            await api({ acao: 'config', config: { meta: c.meta, diasSemDivulgacao: c.diasSemDivulgacao, diasReservaLonga: c.diasReservaLonga, diasEscalarRemocao: c.diasEscalarRemocao, avisarRemocao: c.avisarRemocao, responsavelUsadoId: c.responsavelUsadoId, resumoPara: c.resumoPara } });
            avisar('Configuração salva'); await carregar(true); return true;
          } catch (e) { avisar((e as Error).message, true); return false; }
        }} />}
      {toast && <div role="status" className={`anu-toast${toast.erro ? ' erro' : ''}`}>{toast.txt}</div>}
    </div>
  );
}
