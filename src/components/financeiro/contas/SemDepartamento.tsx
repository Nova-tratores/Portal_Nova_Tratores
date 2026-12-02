'use client';
// Correção de contas › botão "Sem departamento" (José, 02/12/2026; era aba, virou janela). As contas do Omie sem departamento, UMA LINHA POR
// FORNECEDOR/CLIENTE, já com o departamento sugerido (o que esse fornecedor costuma ter; sem histórico,
// o da categoria). Marca as linhas, confere o departamento e "Gravar no Omie" corrige todas de uma vez
// pelo mesmo caminho da Correção de contas (/api/ajustes/contas/corrigir-massa, com auditoria em
// contas_correcoes). Só preenche quem está vazio: nunca troca um departamento que já existe.
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useConta } from '@/components/estoque/ContaProvider';
import { authHeaders } from '@/lib/auth/client';
import { JanelaFin, CampoFin, Segmentado, BotaoFin, Chip, ChipSituacao } from '@/components/ajustes/omie-fin';
import type { GrupoSemDep, LancSemDep } from '@/lib/financeiro/sem-departamento';
import VisualizadorDocumento, { type DocumentoVisualizavel } from '@/components/comum/VisualizadorDocumento';
import { agruparPorContrato } from '@/lib/financeiro/sem-departamento-regras';

/** hoje em Brasília, AAAA-MM-DD (para "paga antes de vencer") */
const hojeISO = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

/** origem do título no Omie, em português */
const ORIGEM: Record<string, string> = { COMP: 'NF de compra', CTEP: 'CT-e (frete)', APIP: 'portal', MANP: 'digitada à mão', RPTP: 'digitada à mão (parcelas)', MANR: 'digitada à mão', RPTR: 'digitada à mão (parcelas)' };
const nomeOrigem = (o?: string | null) => (o ? ORIGEM[o] || o : '-');

/** Nota / anexos de UMA conta: "Ver NF" quando nasceu de nota; senão pergunta ao Omie os anexos (sob demanda). */
function CelulaNota({ l, tipo, empresa, nome, onVer }: { l: LancSemDep; tipo: 'pagar' | 'receber'; empresa: string; nome: string; onVer: (d: DocumentoVisualizavel) => void }) {
  const [estado, setEstado] = useState<'nada' | 'buscando' | 'pronto' | 'erro'>('nada');
  const [anexos, setAnexos] = useState<{ nome: string; url: string | null }[]>([]);
  const [msg, setMsg] = useState('');
  const verNF = () => {
    const num = String(l.numeroDoc || '').split('/')[0].replace(/^0+/, '') || String(l.chaveNfe).slice(25, 34).replace(/^0+/, '');
    onVer({ titulo: `NF ${num} · ${nome}`, url: `/api/financeiro/contas/nota?chave=${l.chaveNfe}&conta=${empresa}`, nome: `NF-${num}-${empresa}` });
  };
  const buscar = async () => {
    setEstado('buscando');
    try {
      const r = await fetch(`/api/financeiro/sem-departamento/anexos?conta=${empresa}&tipo=${tipo}&id=${l.codigoLancamento}`, { headers: await authHeaders() });
      const d = await r.json();
      if (!d.ok) throw new Error(d.erro || 'falha');
      setAnexos(d.anexos || []); setEstado('pronto');
    } catch (e) { setMsg((e as Error).message); setEstado('erro'); }
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {l.chaveNfe && <button type="button" className="ofin-link" onClick={verNF}><i className="fas fa-file-invoice" /> Ver NF</button>}
      {estado === 'nada' && <button type="button" className="ofin-link" onClick={buscar} title="pergunta ao Omie se tem arquivo anexado nesta conta"><i className="fas fa-paperclip" /> Anexos</button>}
      {estado === 'buscando' && <span className="ofin-resumo">procurando no Omie…</span>}
      {estado === 'pronto' && !anexos.length && <span className="ofin-resumo">nenhum anexo no Omie</span>}
      {estado === 'pronto' && anexos.map((a, i) => a.url
        ? <a key={i} className="ofin-link" href={a.url} target="_blank" rel="noopener noreferrer"><i className="fas fa-paperclip" /> {a.nome}</a>
        : <span key={i} className="ofin-resumo">{a.nome} (sem link)</span>)}
      {estado === 'erro' && <span className="ofin-msg erro" title={msg}>erro ao buscar · <button type="button" className="ofin-link" onClick={buscar}>de novo</button></span>}
    </div>
  );
}

type Tipo = 'pagar' | 'receber';
type Periodo = '90d' | 'ano' | 'tudo';
interface Dep { codigo: string | number; descricao: string }
interface Progresso { estado: 'fila' | 'gravando' | 'ok' | 'erro'; feitos: number; falhas: number; msg?: string }

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtBRL = (n: number) => brl.format(Number(n) || 0);
const fmtData = (s?: string | null) => { if (!s) return ''; const m = String(s).slice(0, 10).split('-'); return m.length === 3 ? `${m[2]}/${m[1]}/${m[0]}` : String(s); };
const decode = (s?: string | null) => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const LOTE = 200; // contas por chamada (a rota grava ~1 por 0,7 s e tem 5 min de limite)
/** sugestão FORTE: o departamento ganhou em pelo menos 60% das contas olhadas. Só as fortes entram no
 *  "Marcar as sugestões fortes"; as fracas ficam pré-escolhidas, mas em amarelo, para conferir à mão. */
const forte = (g: GrupoSemDep) => !!g.sugestao && g.sugestao.vezes / Math.max(1, g.sugestao.base) >= 0.6;
const pct = (g: GrupoSemDep) => (g.sugestao ? Math.round((100 * g.sugestao.vezes) / Math.max(1, g.sugestao.base)) : 0);

function desdeDo(p: Periodo): string | null {
  const d = new Date();
  if (p === '90d') { d.setDate(d.getDate() - 90); return d.toISOString().slice(0, 10); }
  if (p === 'ano') return `${d.getFullYear()}-01-01`;
  return null;
}

/** Janela aberta pelo botão da Correção de contas (que já checa a permissão). `onFechar` recebe true se algo foi gravado. */
export default function SemDepartamento({ onFechar }: { onFechar: (gravou: boolean) => void }) {
  const { userProfile } = useAuth();
  const { conta } = useConta();
  const empresa = String(conta || 'NOVA').toUpperCase();

  const [tipo, setTipo] = useState<Tipo>('pagar');
  const [periodo, setPeriodo] = useState<Periodo>('90d');
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [grupos, setGrupos] = useState<GrupoSemDep[]>([]);
  const [deps, setDeps] = useState<Dep[]>([]);
  const [totais, setTotais] = useState({ total: 0, valor: 0 });
  const [escolha, setEscolha] = useState<Record<string, string>>({});   // chave do grupo → código do departamento
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [aberto, setAberto] = useState<string | null>(null);
  const [prog, setProg] = useState<Record<string, Progresso>>({});
  const [gravando, setGravando] = useState(false);
  const [docNota, setDocNota] = useState<DocumentoVisualizavel | null>(null);
  const [aviso, setAviso] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true); setErro(''); setAviso(''); setProg({}); setMarcados(new Set()); setAberto(null);
    try {
      const desde = desdeDo(periodo);
      const r = await fetch(`/api/financeiro/sem-departamento?tipo=${tipo}&conta=${empresa}${desde ? `&desde=${desde}` : ''}`, { headers: await authHeaders() });
      const d = await r.json();
      if (!d.ok) throw new Error(d.erro || 'falha ao carregar');
      setGrupos(d.grupos || []);
      setDeps(d.departamentos || []);
      setTotais({ total: d.total || 0, valor: d.valor || 0 });
      const ini: Record<string, string> = {};
      for (const g of (d.grupos || []) as GrupoSemDep[]) if (g.sugestao) ini[g.chave] = g.sugestao.codigo;
      setEscolha(ini);
    } catch (e) {
      setErro((e as Error).message); setGrupos([]);
    } finally {
      setCarregando(false);
    }
  }, [tipo, periodo, empresa]);

  useEffect(() => { carregar(); }, [carregar]);

  const visiveis = useMemo(() => {
    const t = semAcento(busca.trim());
    return t ? grupos.filter((g) => semAcento(decode(g.nome)).includes(t) || semAcento(g.categoriaPrincipal || '').includes(t)) : grupos;
  }, [grupos, busca]);

  const comSugestao = grupos.filter(forte).length;
  const contasComSugestao = grupos.filter(forte).reduce((s, g) => s + g.n, 0);
  const selecionados = grupos.filter((g) => marcados.has(g.chave) && escolha[g.chave] && prog[g.chave]?.estado !== 'ok');
  const contasSel = selecionados.reduce((s, g) => s + g.n, 0);

  const alternar = (chave: string) => setMarcados((s) => { const n = new Set(s); if (n.has(chave)) n.delete(chave); else n.add(chave); return n; });
  const marcarSugeridos = () => setMarcados(new Set(visiveis.filter((g) => forte(g) && escolha[g.chave] === g.sugestao?.codigo && prog[g.chave]?.estado !== 'ok').map((g) => g.chave)));
  const nomeDep = (cod?: string) => deps.find((d) => String(d.codigo) === String(cod))?.descricao || cod || '';

  const gravar = useCallback(async () => {
    if (!selecionados.length) return;
    const resumo = selecionados.slice(0, 6).map((g) => `• ${decode(g.nome)} → ${nomeDep(escolha[g.chave])} (${g.n})`).join('\n');
    if (!confirm(`Gravar o departamento NO OMIE em ${contasSel} conta(s) de ${selecionados.length} fornecedor(es)/cliente(s)?\n\n${resumo}${selecionados.length > 6 ? '\n…' : ''}\n\nSó preenche quem está sem departamento.`)) return;
    setGravando(true); setAviso('');
    setProg((p) => { const n = { ...p }; for (const g of selecionados) n[g.chave] = { estado: 'fila', feitos: 0, falhas: 0 }; return n; });
    let parouPorBloqueio = false;
    for (const g of selecionados) {
      if (parouPorBloqueio) break;
      setProg((p) => ({ ...p, [g.chave]: { estado: 'gravando', feitos: 0, falhas: 0 } }));
      let feitos = 0, falhas = 0, msg = '';
      for (let i = 0; i < g.lancamentos.length; i += LOTE) {
        try {
          const r = await fetch('/api/ajustes/contas/corrigir-massa', {
            method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
            body: JSON.stringify({
              tipo, codigoCategoria: null, distribuicao: [{ cCodDep: escolha[g.chave], nPerDep: 100 }],
              soCategoriaVazia: false, soDepartamentoVazio: true, criadoPor: userProfile?.nome || 'portal',
              itens: g.lancamentos.slice(i, i + LOTE).map((l) => ({ conta: empresa, codigoLancamento: l.codigoLancamento, temCategoria: true, temDepartamento: false })),
            }),
          });
          const d = await r.json();
          if (!d.ok) { falhas += Math.min(LOTE, g.lancamentos.length - i); msg = d.erro || 'falha'; break; }
          feitos += d.aplicados || 0; falhas += d.falhas || 0;
          const primeiraFalha = (d.resultados || []).find((x: { ok: boolean; erro?: string }) => !x.ok)?.erro;
          if (primeiraFalha) msg = primeiraFalha;
          if (d.bloqueado) { parouPorBloqueio = true; msg = 'o Omie bloqueou por excesso de pedidos: espere uns minutos e grave de novo'; break; }
        } catch (e) {
          falhas += Math.min(LOTE, g.lancamentos.length - i); msg = (e as Error).message; break;
        }
        setProg((p) => ({ ...p, [g.chave]: { estado: 'gravando', feitos, falhas } }));
      }
      setProg((p) => ({ ...p, [g.chave]: { estado: falhas ? 'erro' : 'ok', feitos, falhas, msg } }));
      if (!falhas) setMarcados((s) => { const n = new Set(s); n.delete(g.chave); return n; });
    }
    setGravando(false);
    setAviso(parouPorBloqueio ? 'Parei no meio: o Omie bloqueou por excesso de pedidos. Espere uns minutos e clique em Gravar de novo (o que já foi feito não repete).' : 'Pronto. Clique em Atualizar para tirar da lista o que já foi gravado.');
  }, [selecionados, contasSel, escolha, tipo, empresa, userProfile?.nome]); // eslint-disable-line react-hooks/exhaustive-deps

  const gravouAlgo = Object.values(prog).some((p) => p.feitos > 0);

  return (
    <JanelaFin
      titulo="Contas sem departamento"
      sub={<>Uma linha por {tipo === 'pagar' ? 'fornecedor' : 'cliente'}, com o departamento sugerido · empresa {empresa} · grava direto no Omie</>}
      largura={1180} travado={gravando || !!docNota} onFechar={() => onFechar(gravouAlgo)}
    >
      {/* dentro da janela de propósito: assim a nota abre POR CIMA dela (camadas) e o Esc fecha só a nota */}
      {docNota && <VisualizadorDocumento key={docNota.url} doc={docNota} onClose={() => setDocNota(null)} />}
      <details className="ofin-comoler" style={{ margin: 0 }}>
        <summary><i className="fas fa-circle-question" /> Como funciona</summary>
        <div>
        Sem departamento a conta não entra no resultado de nenhum setor (DRE por setor, margem e ponto de equilíbrio de cada um).<br />
        <b>Sugestão</b>: o departamento que esse {tipo === 'pagar' ? 'fornecedor' : 'cliente'} já costuma ter nas outras contas do Omie
        (&quot;fornecedor 40/42&quot; = em 40 das 42 contas dele com departamento, foi esse). Sem histórico, vale o da categoria.
        Verde = forte (60% ou mais). <b>Amarelo = fraca</b>: vem pré-escolhida, mas confira e marque à mão.<br />
        Marque as linhas, confira o departamento e clique <b>Gravar no Omie</b>. Só preenche quem está vazio, e cada mudança fica registrada na auditoria da Correção de contas.
        Contas novas sem departamento disparam um aviso no sino do T.I. todo dia útil.
        </div>
      </details>
      <div className="ofin-cartao">
        <div className="ofin-filtros">
          <CampoFin titulo="Tipo"><Segmentado<Tipo> valor={tipo} onChange={setTipo} opcoes={[['pagar', 'A pagar'], ['receber', 'A receber']]} /></CampoFin>
          <CampoFin titulo="Emissão"><Segmentado<Periodo> valor={periodo} onChange={setPeriodo} opcoes={[['90d', 'Últimos 90 dias'], ['ano', 'Este ano'], ['tudo', 'Tudo']]} /></CampoFin>
          <CampoFin titulo="Procurar" style={{ flex: '1 1 220px' }}>
            <input className="ofin-inp" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="fornecedor, cliente ou categoria" />
          </CampoFin>
          <div style={{ marginLeft: 'auto' }}><BotaoFin icone="fa-rotate" onClick={carregar} disabled={carregando || gravando}>Atualizar</BotaoFin></div>
        </div>
      </div>

      <div className="ofin-kpis">
        <div className="ofin-kpi destaque"><span>Contas sem departamento</span><b>{carregando ? '…' : totais.total.toLocaleString('pt-BR')}</b><small>{fmtBRL(totais.valor)}</small></div>
        <div className="ofin-kpi"><span>{tipo === 'pagar' ? 'Fornecedores' : 'Clientes'}</span><b>{carregando ? '…' : grupos.length}</b><small>uma gravação por linha</small></div>
        <div className="ofin-kpi"><span>Com sugestão forte (60% ou mais)</span><b>{carregando ? '…' : `${comSugestao} de ${grupos.length}`}</b><small>{contasComSugestao.toLocaleString('pt-BR')} contas</small></div>
      </div>

      {erro && <div className="ofin-aviso erro" style={{ marginBottom: 14 }}><div>{erro}</div></div>}
      {aviso && <div className="ofin-aviso info" style={{ marginBottom: 14 }}><div>{aviso}</div></div>}

      <div className="ofin-cartao">
        <div className="ofin-grade-cab">
          <h2>{visiveis.length} {tipo === 'pagar' ? 'fornecedor(es)' : 'cliente(s)'}</h2>
          <span className="ofin-sub">{selecionados.length ? `${selecionados.length} marcado(s) · ${contasSel} conta(s)` : 'marque as linhas que quer gravar'}</span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <BotaoFin mini variante="neutro" icone="fa-wand-magic-sparkles" onClick={marcarSugeridos} disabled={gravando || carregando}>Marcar as sugestões fortes</BotaoFin>
            <BotaoFin mini variante="neutro" onClick={() => setMarcados(new Set())} disabled={gravando || !marcados.size}>Desmarcar</BotaoFin>
            <BotaoFin variante="prim" icone="fa-cloud-arrow-up" onClick={gravar} disabled={gravando || !selecionados.length}>
              {gravando ? 'Gravando…' : `Gravar no Omie${contasSel ? ` (${contasSel})` : ''}`}
            </BotaoFin>
          </div>
        </div>
        <div className="ofin-grade-caixa">
          <table className="ofin-grade fixo">
            <thead>
              <tr>
                <th className="centro" style={{ width: 34 }} />
                <th>{tipo === 'pagar' ? 'Fornecedor' : 'Cliente'}</th>
                <th className="num">Contas</th>
                <th className="num">Valor</th>
                <th style={{ minWidth: 260 }}>Departamento</th>
                <th style={{ width: 150 }}>Situação</th>
                <th style={{ width: 60 }} />
              </tr>
            </thead>
            <tbody>
              {carregando && <tr><td colSpan={7} className="vazio">carregando… (lê as contas e o histórico de cada {tipo === 'pagar' ? 'fornecedor' : 'cliente'})</td></tr>}
              {!carregando && !visiveis.length && <tr><td colSpan={7} className="vazio">{erro ? '—' : 'Nenhuma conta sem departamento neste filtro. 🎉'}</td></tr>}
              {!carregando && visiveis.map((g) => {
                const p = prog[g.chave];
                const ok = p?.estado === 'ok';
                const dep = escolha[g.chave] || '';
                const trocou = g.sugestao && dep && dep !== g.sugestao.codigo;
                return (
                  <Fragment key={g.chave}>
                    <tr className={marcados.has(g.chave) ? 'sel' : ''} style={ok ? { opacity: 0.55 } : undefined}>
                      <td className="centro">
                        <input type="checkbox" checked={marcados.has(g.chave)} disabled={gravando || ok || !dep} onChange={() => alternar(g.chave)} title={dep ? '' : 'escolha o departamento primeiro'} />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{decode(g.nome)}</div>
                        <div className="ofin-resumo">{g.categoriaPrincipal || 'sem categoria'}</div>
                        <div style={{ marginTop: 3 }}>
                          {g.comNota
                            ? <Chip cor={g.comNota === g.n ? 'verde' : 'ambar'} title="contas que nasceram de uma nota fiscal ou CT-e (abre o PDF em ver)">{g.comNota} de {g.n} com nota</Chip>
                            : <Chip cor="vermelho" title="nenhuma conta deste grupo nasceu de nota: foram digitadas à mão no Omie. Em ver, o botão Anexos procura arquivos anexados no Omie">sem nota (digitadas à mão)</Chip>}
                          {(() => {
                            const cs = agruparPorContrato(g.lancamentos, hojeISO);
                            const rep = cs.reduce((s, c) => s + c.repetidas, 0);
                            const antes = cs.reduce((s, c) => s + c.pagasAntes, 0);
                            return <>
                              {cs.length > 1 && <> <Chip cor="cinza" title="documentos/contratos diferentes deste fornecedor">{cs.length} documentos</Chip></>}
                              {rep > 0 && <> <Chip cor="vermelho" title="parcela lançada mais de uma vez no Omie: confira em ver antes de gravar">{rep} parcela(s) repetida(s)</Chip></>}
                              {antes > 0 && <> <Chip cor="ambar" title="pagas com vencimento no futuro">{antes} paga(s) antes de vencer</Chip></>}
                            </>;
                          })()}
                        </div>
                      </td>
                      <td className="num">
                        <b>{g.n}</b>
                        <div className="ofin-resumo">{g.abertos} abertas · {g.quitados} {tipo === 'pagar' ? 'pagas' : 'recebidas'}</div>
                      </td>
                      <td className="num">{fmtBRL(g.total)}</td>
                      <td>
                        <select className={`ofin-inp${trocou ? ' mudou' : ''}`} value={dep} disabled={gravando || ok}
                          onChange={(e) => { const v = e.target.value; setEscolha((s) => ({ ...s, [g.chave]: v })); if (v) setMarcados((s) => new Set(s).add(g.chave)); }}>
                          <option value="">— escolher —</option>
                          {deps.map((d) => <option key={String(d.codigo)} value={String(d.codigo)}>{d.descricao}</option>)}
                        </select>
                        <div style={{ marginTop: 4 }}>
                          {g.sugestao
                            ? <Chip cor={forte(g) ? 'teal' : 'ambar'} title={`${g.sugestao.descricao}: escolhido em ${g.sugestao.vezes} de ${g.sugestao.base} contas ${g.sugestao.origem === 'fornecedor' ? 'deste ' + (tipo === 'pagar' ? 'fornecedor' : 'cliente') : 'da categoria ' + (g.categoriaPrincipal || '')} que têm departamento`}>
                                {forte(g) ? 'sugestão' : 'sugestão fraca, confira'} · {g.sugestao.origem === 'fornecedor' ? (tipo === 'pagar' ? 'fornecedor' : 'cliente') : 'categoria'} {g.sugestao.vezes}/{g.sugestao.base} ({pct(g)}%)
                              </Chip>
                            : <Chip cor="cinza">sem histórico: escolha</Chip>}
                        </div>
                      </td>
                      <td>
                        {!p && <span className="ofin-resumo">—</span>}
                        {p?.estado === 'fila' && <Chip cor="cinza">na fila</Chip>}
                        {p?.estado === 'gravando' && <Chip cor="azul">gravando {p.feitos}/{g.n}</Chip>}
                        {p?.estado === 'ok' && <Chip cor="verde">gravado ({p.feitos})</Chip>}
                        {p?.estado === 'erro' && <span title={p.msg}><Chip cor="vermelho">{p.feitos} ok · {p.falhas} falha(s)</Chip></span>}
                        {p?.estado === 'erro' && p.msg && <div className="ofin-resumo" style={{ marginTop: 3, maxWidth: 220 }}>{p.msg}</div>}
                      </td>
                      <td className="centro"><button type="button" className="ofin-link" onClick={() => setAberto(aberto === g.chave ? null : g.chave)}>{aberto === g.chave ? 'fechar' : 'ver'}</button></td>
                    </tr>
                    {aberto === g.chave && (
                      <tr>
                        <td />
                        <td colSpan={6} style={{ background: 'var(--ofin-cinza)' }}>
                          <table className="ofin-grade compacta">
                            <thead><tr><th>Parcela</th><th>Vencimento</th><th>Emissão</th><th>Origem</th><th>Categoria</th><th>Situação</th><th className="num">Valor</th><th>Nota / anexo</th></tr></thead>
                            <tbody>
                              {agruparPorContrato(g.lancamentos, hojeISO).map((c) => (
                                <Fragment key={c.doc}>
                                  <tr>
                                    <td colSpan={8} style={{ background: 'var(--ofin-sup)', borderTop: '2px solid var(--ofin-borda)' }}>
                                      <b>{c.doc === '(sem documento)' ? 'Sem número de documento' : `Documento / contrato ${c.doc}`}</b>
                                      <span className="ofin-resumo"> · {c.itens.length} conta(s) · {fmtBRL(c.total)}</span>
                                      {c.repetidas > 0 && <> <Chip cor="vermelho" title="a mesma parcela deste documento aparece mais de uma vez: pode ser lançamento em dobro no Omie">{c.repetidas} parcela(s) repetida(s)</Chip></>}
                                      {c.pagasAntes > 0 && <> <Chip cor="ambar" title="marcadas como pagas, mas o vencimento ainda não chegou (quitação antecipada ou baixa errada)">{c.pagasAntes} paga(s) antes de vencer</Chip></>}
                                    </td>
                                  </tr>
                                  {c.itens.map((l) => (
                                    <tr key={l.codigoLancamento} style={l.repetida ? { background: 'var(--c-danger-bg)' } : undefined}>
                                      <td className="nowrap">
                                        {l.parcela || '-'}
                                        {l.repetida && <div><Chip cor="vermelho">repetida</Chip></div>}
                                      </td>
                                      <td className="nowrap">
                                        {fmtData(l.vencimento)}
                                        {l.pagaAntes && <div><Chip cor="ambar">paga antes de vencer</Chip></div>}
                                      </td>
                                      <td className="nowrap apagado">{fmtData(l.emissao)}</td>
                                      <td className="apagado nowrap">{nomeOrigem(l.origem)}</td>
                                      <td className="apagado">
                                        {l.categoria || '-'}
                                        {l.observacao && <div className="ofin-resumo" style={{ maxWidth: 260 }} title={l.observacao}>{l.observacao.length > 90 ? l.observacao.slice(0, 90) + '…' : l.observacao}</div>}
                                      </td>
                                      <td><ChipSituacao s={l.status} /></td><td className="num">{fmtBRL(l.valor)}</td>
                                      <td><CelulaNota l={l} tipo={tipo} empresa={empresa} nome={decode(g.nome)} onVer={setDocNota} /></td>
                                    </tr>
                                  ))}
                                </Fragment>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </JanelaFin>
  );
}
