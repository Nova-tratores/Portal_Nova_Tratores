'use client';
// /ajustes/inventario/programados/[id] — uma rodada do inventário.
// Modo de quem conta: digita o contado, explica a diferença, anexa documentos, envia.
// Modo dos aprovadores: decide item a item (aprovar · recusar · recontar) e conclui a etapa.
// O 2º aprovador vê a prévia da Omie e manda corrigir (diferença sobre o saldo do dia).
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Camera, Paperclip, Send, Check, X, RotateCcw, RefreshCw, Eye, Ban, Trash2, FileText, Search, Printer, MapPin, PackageX,
} from 'lucide-react';
import {
  ETAPA_INFO, diferenca, divergente, valorDiferenca, validarEnvio, precisaFoto, ehDemo, pendentesDeDecisao, numeroRodada, rotuloRecorrencia,
  textoLocal, locacaoValida, localPrincipal, locacaoMudou, pedeRecontagem,
  type Decisao, type Etapa, type ItemRegra, type LocalAchado, type LocalPos,
} from '@/lib/ajustes/inventario-programado/regras';
import DigitacaoDupla from './DigitacaoDupla';
import PartesContagem, { type InfoPartes } from './PartesContagem';
import RelatorioEmpresas from './RelatorioEmpresas';
import TabelaFiltravel, { useListaFiltrada, type ColunaTabela } from '@/components/opa/pecas/TabelaFiltravel';
import { htmlFolha, imprimirHtml } from './folhaImpressao';
import { api, ComoLer, fmtBRL, fmtData, fmtDataHora, fmtNum, InventarioAbas, Pessoa, SeloEtapa } from './comum';

interface Item extends ItemRegra {
  id: string; conta: string; codigo_produto: number; codigo: string | null; descricao: string | null; familia: string | null;
  local_nome: string | null; saldo_abertura: number | null; contado_por: string | null; contado_em: string | null;
  motivo_chefe: string | null; motivo_sistema: string | null; ajuste_erro: string | null; aplicado_em: string | null;
  demo?: { id_remessa: number; numero: string; destinatario: string; emissao: string | null; prazo: string | null; situacao: string; situacao_rotulo: string } | null;
  // inventário em dupla
  locais_achados?: LocalAchado[] | null; locacao_cadastro?: Partial<LocalPos> | null; incluido_na_contagem?: boolean;
  qtd_contagem1?: number | null; locacao_aplicada_em?: string | null; locacao_erro?: string | null;
}

/** Locação que falta gravar na Omie: achada num lugar diferente do cadastro. */
const locacaoPendente = (i: Item) => !i.locacao_aplicada_em && locacaoMudou(i.locacao_cadastro, localPrincipal(i.locais_achados));
function LinhaLocacao({ i }: { i: Item }) {
  const cad = textoLocal(locacaoValida(i.locacao_cadastro));
  const achados = (i.locais_achados || []).filter((l) => Number(l.qtd) > 0 || textoLocal(l));
  return (
    <div className="inv-xs">
      <MapPin size="0.9em" style={{ verticalAlign: '-0.1em' }} aria-hidden /> Cadastro: {cad || 'sem locação'}
      {achados.length > 0 && <> · Achado: {achados.map((l) => `${textoLocal(l) || 'local não informado'} (${fmtNum(l.qtd)})`).join(', ')}</>}
      {i.qtd_contagem1 != null && <> · 1ª contagem {fmtNum(i.qtd_contagem1)}</>}
      {i.incluido_na_contagem && <> · <span className="nt-badge nt-badge--info">Fora da lista</span></>}
      {i.locacao_aplicada_em ? <> · <span className="nt-badge nt-badge--ok">Locação gravada na Omie</span></>
        : locacaoPendente(i) ? <> · <span className="nt-badge nt-badge--atencao" title={i.locacao_erro || ''}>{i.locacao_erro ? 'Locação: erro na Omie' : 'Locação mudou'}</span></> : null}
    </div>
  );
}

/** Ficha da demonstração no módulo de remessas (Proposta Comercial › Demonstrações). */
const linkDemo = (i: Item) => (i.demo ? `/propostas?aba=demos&ficha=${i.conta.toLowerCase()}-${i.demo.id_remessa}` : '#');
interface Anexo { id: string; item_id: string | null; nome: string; tipo: string; url: string | null; enviado_por: string; enviado_por_id: string; criado_em: string }
interface Evento { id: number; tipo: string; descricao: string; autor: string; criado_em: string }
interface Dados {
  rodada: {
    id: string; numero: number; etapa: Etapa; nome: string; prazo: string | null; aberta_em: string; enviada_em: string | null;
    chefe_por: string | null; chefe_em: string | null; sistema_por: string | null; sistema_em: string | null; aplicada_em: string | null;
    responsavel_id: string; aprovador1_id: string; aprovador2_id: string; daVez: string | null; cancelada_motivo: string | null;
    resultado: { aplicados?: number; falhas?: { item: string; erro: string }[] } | null;
  };
  programa: { instrucoes: string | null; recorrencia: string; escopo?: { foto_plaqueta?: boolean; dupla?: boolean; cego?: boolean; limite_qtd?: number | null; limite_valor?: number | null } | null } | null;
  partes?: InfoPartes | null;
  itens: Item[]; anexos: Anexo[]; eventos: Evento[];
  resumo: { total: number; contados: number; divergentes: number; valorSobra: number; valorFalta: number; valorLiquido: number; aplicados: number; demos?: number; demosForaDoCliente?: number };
  pessoas: Record<string, { nome: string; avatar_url: string | null }>;
  pode: Record<string, boolean>;
  eu: string;
}
interface LinhaPrevia { itemId: string; conta: string; codigo: string | null; descricao: string | null; local?: string; saldoNaContagem?: number; contado?: number; saldoHoje?: number; novaQtd?: number; mudou?: boolean; erro?: string | null }

type Filtro = 'todos' | 'diferencas' | 'sem' | 'decidir' | 'recusados' | 'fora' | 'locacao';
const ETAPAS_TRILHA: { etapa: Etapa; rotulo: string }[] = [
  { etapa: 'contando', rotulo: '1 · Contagem' }, { etapa: 'com_chefe', rotulo: '2 · Chefe do setor' },
  { etapa: 'com_sistema', rotulo: '3 · Responsável pelo sistema' }, { etapa: 'aplicada', rotulo: '4 · Omie corrigida' },
];
const ORDEM: Etapa[] = ['contando', 'com_chefe', 'com_sistema', 'aplicando', 'aplicada'];

function Dif({ i }: { i: ItemRegra }) {
  const d = diferenca(i);
  if (d == null) return <span className="inv-xs">—</span>;
  if (ehDemo(i)) return d === 0 ? <span className="inv-xs">No cliente</span> : <span className="inv-dif-menos">Não está no cliente</span>;
  if (d === 0) return <span className="inv-xs">OK</span>;
  return (
    <span className={d > 0 ? 'inv-dif-mais' : 'inv-dif-menos'}>
      {d > 0 ? '+' : ''}{fmtNum(d)} <span className="inv-xs">{fmtBRL(valorDiferenca(i))}</span>
    </span>
  );
}

/** Linha da demonstração: cliente, NF, prazo e situação (link para a ficha da remessa). */
function InfoDemo({ i }: { i: Item }) {
  const dm = i.demo;
  if (!dm) return null;
  return (
    <div className="inv-xs">
      Com <b>{dm.destinatario || 'cliente'}</b> · NF {dm.numero}{dm.prazo ? ` · prazo ${fmtData(dm.prazo)}` : ''} · {dm.situacao_rotulo}
      {' · '}<Link href={linkDemo(i)} style={{ color: 'var(--c-info)' }}>ver a demonstração</Link>
      {i.contado_por ? ` · conferiu ${i.contado_por}` : ''}
    </div>
  );
}

function SeloDecisao({ d, motivo, quem }: { d?: Decisao | null; motivo?: string | null; quem: string }) {
  if (!d) return <span className="inv-xs">—</span>;
  const m = { aprovado: ['ok', 'Aprovado'], recusado: ['erro', 'Recusado'], recontar: ['atencao', 'Recontar'] }[d];
  return <span className={`nt-badge nt-badge--${m[0]}`} title={`${quem}${motivo ? `: ${motivo}` : ''}`}>{m[1]}{motivo ? ' *' : ''}</span>;
}

// Colunas da tabela de itens: o que ORDENA (A→Z / Z→A) e o que aparece no FILTRO do cabeçalho
// (mesmo componente do Opa, TabelaFiltravel). O desenho de cada célula entra na tela.
const saldoDoItem = (i: Item) => (i.qtd_contada != null ? i.saldo_na_contagem : i.saldo_abertura);
function situacaoDiferenca(i: Item): string {
  const dif = diferenca(i);
  if (dif == null) return 'Sem contagem';
  if (ehDemo(i)) return dif === 0 ? 'Demonstração: no cliente' : 'Demonstração: não está no cliente';
  return dif === 0 ? 'Sem diferença' : dif > 0 ? 'Sobra' : 'Falta';
}
function situacaoDecisao(i: Item): string {
  if (i.aplicado_em) return 'Corrigido na Omie';
  if (i.ajuste_erro) return 'Falhou na Omie';
  if (i.decisao_chefe === 'recusado' || i.decisao_sistema === 'recusado') return 'Recusado';
  if (i.decisao_chefe === 'recontar' || i.decisao_sistema === 'recontar') return 'Recontar';
  if (i.decisao_chefe === 'aprovado' && i.decisao_sistema === 'aprovado') return 'Aprovado pelos dois';
  if (i.decisao_chefe === 'aprovado') return 'Aprovado pelo chefe';
  return divergente(i) ? 'Aguardando decisão' : '—';
}
const nadaRender = () => null;
const COLUNAS_BASE: ColunaTabela<Item>[] = [
  { chave: 'codigo', titulo: 'Código', ordem: (i) => i.codigo || String(i.codigo_produto), render: nadaRender },
  { chave: 'descricao', titulo: 'Descrição', ordem: (i) => i.descricao, render: nadaRender },
  { chave: 'familia', titulo: 'Família', ordem: (i) => i.familia, render: nadaRender },
  { chave: 'conta', titulo: 'Empresa', ordem: (i) => i.conta, render: nadaRender },
  { chave: 'saldo', titulo: 'Saldo Omie', ordem: (i) => saldoDoItem(i), direita: true, render: nadaRender },
  { chave: 'contado', titulo: 'Contado', ordem: (i) => i.qtd_contada, valores: (i) => [i.qtd_contada == null ? '' : fmtNum(i.qtd_contada)], direita: true, render: nadaRender },
  { chave: 'diferenca', titulo: 'Diferença', ordem: (i) => diferenca(i), valores: (i) => [situacaoDiferenca(i)], direita: true, render: nadaRender },
  { chave: 'explicacao', titulo: 'Explicação', ordem: (i) => i.observacao ?? null, valores: (i) => [(i.observacao || '').trim() ? 'Com explicação' : ''], render: nadaRender },
  { chave: 'docs', titulo: 'Docs', ordem: () => null, semFiltro: true, semOrdem: true, render: nadaRender },
  { chave: 'decisao', titulo: 'Decisão', ordem: (i) => situacaoDecisao(i), render: nadaRender },
];

export default function RodadaTela({ id }: { id: string }) {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [motivoJanela, setMotivoJanela] = useState<{ tipo: 'recusado' | 'recontar' | 'cancelar'; ids: string[] } | null>(null);
  const [previa, setPrevia] = useState<LinhaPrevia[] | null>(null);
  const [rascunho, setRascunho] = useState<Record<string, { qtd?: string; obs?: string }>>({});
  const [vista, setVista] = useState<'itens' | 'relatorio'>('itens');
  const arquivoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const alvoAnexo = useRef<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const j = await api<Dados>(`/api/ajustes/inventario/rodadas/${id}`);
      setD(j); setErro('');
    } catch (e) { setErro((e as Error).message); }
  }, [id]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 6000); return () => clearTimeout(t); }, [msg]);

  const acao = useCallback(async (corpo: Record<string, unknown>, texto?: string) => {
    setOcupado(String(corpo.acao)); setErro('');
    try {
      const j = await api<Record<string, unknown>>(`/api/ajustes/inventario/rodadas/${id}`, corpo);
      if (texto) setMsg(texto);
      return j;
    } catch (e) { setErro((e as Error).message); return null; } finally { setOcupado(''); }
  }, [id]);

  const r = d?.rodada;
  const etapa = r?.etapa || 'contando';
  const pode = d?.pode || {};
  const itens = useMemo(() => d?.itens || [], [d]);
  const anexosDoItem = useMemo(() => {
    const m = new Map<string, Anexo[]>();
    for (const a of d?.anexos || []) if (a.item_id) m.set(a.item_id, [...(m.get(a.item_id) || []), a]);
    return m;
  }, [d]);
  const pendentes = useMemo(() => new Set(pendentesDeDecisao(itens, etapa).map((i) => (i as Item).id)), [itens, etapa]);
  const fotoObrigatoria = d?.programa?.escopo?.foto_plaqueta === true;
  const dupla = d?.programa?.escopo?.dupla === true;
  const cego = dupla && d?.programa?.escopo?.cego === true;
  // contagem em partes (um notebook por parte): a lista única some quando a migration existe
  const partes = dupla ? d?.partes || null : null;
  const usaPartes = !!partes && !partes.migracaoFaltando;
  const lidos = partes?.lidos || {};
  const limites = { cego, unificada: !!partes?.unificada, limiteQtd: d?.programa?.escopo?.limite_qtd, limiteValor: d?.programa?.escopo?.limite_valor };
  const recontar = useMemo(() => (usaPartes ? itens.filter((i) => pedeRecontagem(i, limites)) : []), [itens, usaPartes, limites.cego, limites.unificada, limites.limiteQtd, limites.limiteValor]); // eslint-disable-line react-hooks/exhaustive-deps
  const idsRecontar = useMemo(() => new Set(recontar.map((i) => i.id)), [recontar]);
  // às cegas: enquanto conta, o saldo do que ainda não foi contado (ou espera recontagem) não aparece
  const esconderSaldo = (i: Item) => cego && etapa === 'contando' && (i.qtd_contada == null || idsRecontar.has(i.id));
  const relatorioLiberado = dupla && (!cego || etapa !== 'contando' || !!partes?.unificada);
  const nLocacao = useMemo(() => itens.filter((i) => locacaoPendente(i as Item)).length, [itens]);
  const nFora = useMemo(() => itens.filter((i) => (i as Item).incluido_na_contagem).length, [itens]);
  const fotosPorItem = useMemo(() => {
    const m: Record<string, number> = {};
    for (const a of d?.anexos || []) if (a.item_id && a.tipo.startsWith('image/')) m[a.item_id] = (m[a.item_id] || 0) + 1;
    return m;
  }, [d?.anexos]);
  const faltaFoto = (i: Item) => fotoObrigatoria && precisaFoto(i) && !(fotosPorItem[i.id] > 0);
  const envio = useMemo(() => validarEnvio(itens, { fotoObrigatoria, fotosPorItem }), [itens, fotoObrigatoria, fotosPorItem]);

  const visiveis = itens.filter((i) => {
    if (filtro === 'diferencas' && !divergente(i)) return false;
    if (filtro === 'sem' && i.qtd_contada != null) return false;
    if (filtro === 'decidir' && !pendentes.has(i.id)) return false;
    if (filtro === 'recusados' && i.decisao_chefe !== 'recusado' && i.decisao_sistema !== 'recusado') return false;
    if (filtro === 'fora' && !i.incluido_na_contagem) return false;
    if (filtro === 'locacao' && !locacaoPendente(i)) return false;
    const t = busca.trim().toLowerCase();
    return !t || `${i.codigo} ${i.descricao} ${i.familia}`.toLowerCase().includes(t);
  });
  // cabeçalho filtrável A→Z / Z→A (filtros e ordem lembrados neste navegador)
  const lista = useListaFiltrada<Item>('inv-rodada-itens', visiveis, COLUNAS_BASE);

  // ---- contagem ----
  async function salvarItem(i: Item, campo: 'qtd' | 'observacao', valor: string) {
    const atual = campo === 'qtd' ? (i.qtd_contada == null ? '' : String(i.qtd_contada)) : (i.observacao || '');
    if (valor.trim() === atual.trim()) return;
    const j = await acao({ acao: 'contar', itemId: i.id, [campo]: valor });
    const novo = j?.item as Item | undefined;
    if (novo) {
      setD((x) => x ? { ...x, itens: x.itens.map((y) => (y.id === novo.id ? { ...y, ...novo } : y)) } : x);
      setRascunho((m) => { const n = { ...m }; delete n[i.id]; return n; });
    }
  }

  // ---- dupla ----
  const aoGravarDupla = useCallback((novo: Item) => {
    setD((x) => {
      if (!x) return x;
      const existe = x.itens.some((y) => y.id === novo.id);
      return { ...x, itens: existe ? x.itens.map((y) => (y.id === novo.id ? { ...y, ...novo } : y)) : [...x.itens, novo] };
    });
  }, []);
  const aoRemoverDupla = useCallback((idItem: string) => {
    setD((x) => (x ? { ...x, itens: x.itens.filter((y) => y.id !== idItem) } : x));
  }, []);
  async function zerarNaoEncontradas() {
    const n = itens.filter((i) => i.qtd_contada == null && !ehDemo(i)).length;
    if (!n) return;
    if (!window.confirm(`Marcar as ${n} peça(s) que não foram achadas como contado 0?\n\nCada uma recebe a explicação "Não encontrada na contagem" e o chefe decide item a item. Faça isso só no fim, depois de passar por todas as prateleiras.`)) return;
    const j = await acao({ acao: 'zerar_nao_encontradas', confirmar: true });
    if (j) { setMsg(`${j.marcadas} peça(s) marcada(s) como não encontrada(s).`); carregar(); }
  }
  async function gravarLocacoes() {
    const j = await acao({ acao: 'aplicar_locacoes' });
    if (!j) return;
    const erros = (j.erros as { item: string; erro: string }[]) || [];
    setMsg(`Locação gravada na Omie em ${j.feitos} peça(s)${erros.length ? `; ${erros.length} com erro (${erros.slice(0, 3).map((e) => e.item).join(', ')})` : ''}${Number(j.restantes) ? ` · faltam ${j.restantes}, clique de novo` : ''}.`);
    carregar();
  }

  // ---- anexos ----
  function escolherArquivo(itemId: string | null, camera = false) {
    alvoAnexo.current = itemId;
    (camera ? cameraRef : arquivoRef).current?.click();
  }
  async function enviarArquivos(lista: FileList | null) {
    if (!lista?.length) return;
    setOcupado('anexo'); setErro('');
    try {
      for (const f of Array.from(lista)) {
        const tipo = f.type || (f.name.toLowerCase().endsWith('.xml') ? 'text/xml' : '');
        const u = await api<{ path: string; signedUrl: string }>(`/api/ajustes/inventario/rodadas/${id}`, { acao: 'upload_url', tipo, tamanho: f.size });
        const put = await fetch(u.signedUrl, { method: 'PUT', headers: { 'Content-Type': tipo }, body: f });
        if (!put.ok) throw new Error(`Falha ao enviar "${f.name}"`);
        await api(`/api/ajustes/inventario/rodadas/${id}`, { acao: 'anexo_salvar', path: u.path, nome: f.name, tipo, tamanho: f.size, itemId: alvoAnexo.current });
      }
      setMsg('Anexo enviado.');
      await carregar();
    } catch (e) { setErro((e as Error).message); } finally {
      setOcupado('');
      if (arquivoRef.current) arquivoRef.current.value = '';
      if (cameraRef.current) cameraRef.current.value = '';
    }
  }
  async function removerAnexo(a: Anexo) {
    if (await acao({ acao: 'anexo_remover', anexoId: a.id }, 'Anexo removido.')) carregar();
  }

  // ---- aprovação ----
  async function decidir(ids: string[], decisao: Decisao, motivo = '') {
    if (!ids.length) return;
    if (await acao({ acao: 'decidir', itens: ids, decisao, motivo })) { setSel(new Set()); carregar(); }
  }
  async function concluir() {
    const j = await acao({ acao: 'concluir_etapa' });
    if (!j) return;
    const res = j.resultado as { aplicados: number; falhas: unknown[] } | undefined;
    setMsg(res ? `Omie corrigida: ${res.aplicados} item(ns)${res.falhas.length ? `, ${res.falhas.length} com falha` : ''}.` : 'Etapa concluída.');
    setPrevia(null);
    carregar();
  }
  async function verPrevia() {
    const j = await acao({ acao: 'previa_omie' });
    if (j) setPrevia((j.linhas as LinhaPrevia[]) || []);
  }

  if (erro && !d) return (
    <div><InventarioAbas /><div className="inv-pagina"><div className="inv-aviso inv-aviso--erro">{erro} <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={carregar}>Tentar de novo</button></div></div></div>
  );
  if (!d || !r) return <div><InventarioAbas /><div className="inv-pagina"><div className="nt-carregando">Carregando…</div></div></div>;

  const p = d.pessoas;
  const souChefeDaVez = etapa === 'com_chefe' && pode.decidir;
  const souSistemaDaVez = etapa === 'com_sistema' && pode.decidir;
  const idxEtapa = ORDEM.indexOf(etapa === 'aplicada_parcial' ? 'aplicando' : etapa);
  function imprimirLista() {
    const filtros: string[] = [];
    if (filtro !== 'todos') filtros.push(({ diferencas: 'só diferenças', sem: 'só sem contagem', decidir: 'só a decidir', recusados: 'só recusados', fora: 'só fora da lista', locacao: 'só locação mudou' } as Record<string, string>)[filtro]);
    if (busca.trim()) filtros.push(`busca "${busca.trim()}"`);
    if (lista.ativos > 0) filtros.push('filtros do cabeçalho');
    imprimirHtml(htmlFolha({
      numero: numeroRodada(r!.numero), nome: r!.nome, etapa: ETAPA_INFO[etapa]?.rotulo || etapa,
      aberta: fmtData(r!.aberta_em), prazo: r!.prazo ? fmtData(r!.prazo) : null,
      responsavel: p[r!.responsavel_id]?.nome || '—', chefe: p[r!.aprovador1_id]?.nome || '—', sistema: p[r!.aprovador2_id]?.nome || '—',
      instrucoes: d!.programa?.instrucoes || null, totalItens: itens.length, filtro: filtros.join(' · ') || null,
      semSaldo: cego && etapa === 'contando',
    }, lista.visiveis.map((i) => ({
      conta: i.conta, codigo: i.codigo || String(i.codigo_produto), descricao: i.descricao, familia: i.familia,
      local: ehDemo(i) ? null : dupla ? (textoLocal(locacaoValida(i.locacao_cadastro)) ? `Locação ${textoLocal(locacaoValida(i.locacao_cadastro))}` : 'sem locação') : i.local_nome,
      saldo: saldoDoItem(i), contado: i.qtd_contada ?? null, observacao: i.observacao ?? null, demo: ehDemo(i),
      demoInfo: i.demo ? `com ${i.demo.destinatario || 'cliente'} · NF ${i.demo.numero}${i.demo.prazo ? ` · prazo ${fmtData(i.demo.prazo)}` : ''}` : null,
    }))));
  }
  const pendentesN = pendentes.size;

  const celQtd = (i: Item) => ehDemo(i) ? (
    pode.contar ? (
      <span className="inv-linha" role="group" aria-label={`A máquina ${i.codigo || ''} está no cliente?`}>
        <button type="button" className={`inv-chip${i.qtd_contada === 1 ? ' inv-chip--ativo' : ''}`} onClick={() => salvarItem(i, 'qtd', '1')}>Está no cliente</button>
        <button type="button" className={`inv-chip${i.qtd_contada === 0 ? ' inv-chip--ativo' : ''}`} onClick={() => salvarItem(i, 'qtd', '0')}>Não está</button>
      </span>
    ) : <b>{i.qtd_contada == null ? '—' : i.qtd_contada === 1 ? 'Está no cliente' : 'Não está'}</b>
  ) : usaPartes && etapa === 'contando' && !partes?.unificada ? (
    lidos[i.id] ? <span className="inv-xs" title={`Lido nas partes: ${lidos[i.id].partes.join(', ')} (soma ao unificar)`}>lido {fmtNum(lidos[i.id].qtd)}</span> : <span className="inv-xs">—</span>
  ) : pode.contar ? (
    <input
      className="nt-input inv-qtd" inputMode="decimal" aria-label={`Contado de ${i.codigo}`}
      value={rascunho[i.id]?.qtd ?? (i.qtd_contada == null ? '' : String(i.qtd_contada))}
      onChange={(e) => setRascunho((m) => ({ ...m, [i.id]: { ...m[i.id], qtd: e.target.value } }))}
      onBlur={(e) => salvarItem(i, 'qtd', e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
    />
  ) : <b>{fmtNum(i.qtd_contada)}</b>;
  const celObs = (i: Item) => pode.contar ? (
    <textarea
      className="nt-input inv-obs" aria-label={`Explicação de ${i.codigo}`}
      placeholder={divergente(i) ? (ehDemo(i) ? 'Onde está a máquina? (obrigatório)' : 'Explique a diferença (obrigatório)') : 'Observação (opcional)'}
      value={rascunho[i.id]?.obs ?? (i.observacao || '')}
      onChange={(e) => setRascunho((m) => ({ ...m, [i.id]: { ...m[i.id], obs: e.target.value } }))}
      onBlur={(e) => salvarItem(i, 'observacao', e.target.value)}
      style={divergente(i) && !(i.observacao || '').trim() ? { borderColor: 'var(--c-danger)' } : undefined}
    />
  ) : <span style={{ overflowWrap: 'anywhere' }}>{i.observacao || <span className="inv-xs">—</span>}</span>;
  const celAnexos = (i: Item) => {
    const lista = anexosDoItem.get(i.id) || [];
    return (
      <span className="inv-linha">
        {lista.map((a) => <a key={a.id} href={a.url || '#'} target="_blank" rel="noreferrer" title={a.nome}><FileText size="1.1em" aria-label={a.nome} /></a>)}
        {pode.anexar && <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => escolherArquivo(i.id)} title="Anexar a este item" aria-label="Anexar a este item"><Paperclip size="1em" /></button>}
        {pode.anexar && fotoObrigatoria && <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm inv-so-pc-inline" onClick={() => escolherArquivo(i.id, true)} title="Fotografar a plaqueta" aria-label="Fotografar a plaqueta"><Camera size="1em" /></button>}
        {faltaFoto(i) && <span className="inv-falta-foto">Falta foto da plaqueta</span>}
      </span>
    );
  };
  const celDecisao = (i: Item) => {
    if (pendentes.has(i.id) && pode.decidir) {
      return (
        <span className="inv-decisao inv-decisao--botoes">
          <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={() => decidir([i.id], 'aprovado')} title="Aprovar"><Check size="1em" /> Aprovar</button>
          <button type="button" className="nt-btn nt-btn--perigo nt-btn--sm" onClick={() => setMotivoJanela({ tipo: 'recusado', ids: [i.id] })} title="Recusar (fica sem ajuste)"><X size="1em" /></button>
          <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={() => setMotivoJanela({ tipo: 'recontar', ids: [i.id] })} title="Devolver para recontar"><RotateCcw size="1em" /></button>
        </span>
      );
    }
    if (!i.decisao_chefe && !i.decisao_sistema && !i.aplicado_em && !i.ajuste_erro) return <span className="inv-xs">{divergente(i) ? 'Aguardando' : '—'}</span>;
    return (
      <span className="inv-decisao">
        <SeloDecisao d={i.decisao_chefe} motivo={i.motivo_chefe} quem="Chefe" />
        <SeloDecisao d={i.decisao_sistema} motivo={i.motivo_sistema} quem="Sistema" />
        {i.aplicado_em && <span className="nt-badge nt-badge--ok" title={`Ajuste ${i.ajuste_codigo}`}>Na Omie</span>}
        {i.ajuste_erro && !i.aplicado_em && <span className="nt-badge nt-badge--erro" title={i.ajuste_erro}>Falhou</span>}
      </span>
    );
  };
  const saldoMostrado = saldoDoItem;
  const renderCelula: Record<string, (i: Item) => React.ReactNode> = {
    codigo: (i) => <span className="inv-mono">{i.codigo || i.codigo_produto}</span>,
    descricao: (i) => (
      <div style={{ minWidth: '12rem', overflowWrap: 'anywhere' }}>
        {i.descricao}
        {i.demo ? <InfoDemo i={i} /> : (i.local_nome || i.contado_por) && <div className="inv-xs">{i.local_nome}{i.contado_por ? `${i.local_nome ? ' · ' : ''}contou ${i.contado_por}` : ''}</div>}
        {dupla && !i.demo && <LinhaLocacao i={i} />}
      </div>
    ),
    familia: (i) => <span className="inv-xs">{i.familia || '—'}</span>,
    conta: (i) => <span className="inv-xs">{i.conta}</span>,
    saldo: (i) => ehDemo(i) ? <span className="nt-badge nt-badge--info" title="A remessa tira a máquina do estoque: na Omie o saldo é 0">Em demonstração</span>
      : esconderSaldo(i) ? <span className="inv-xs" title="Contagem às cegas: o saldo aparece depois de contar">oculto</span> : <span className="inv-num">{fmtNum(saldoDoItem(i))}</span>,
    contado: (i) => celQtd(i),
    diferenca: (i) => <Dif i={i} />,
    explicacao: (i) => <div style={{ minWidth: '11rem' }}>{celObs(i)}</div>,
    docs: (i) => celAnexos(i),
    decisao: (i) => <div style={{ minWidth: '10rem' }}>{celDecisao(i)}</div>,
  };

  return (
    <div>
      <InventarioAbas acoes={
        <Link href="/ajustes/inventario/programados" className="inv-faixa__btn"><ArrowLeft size="1em" /> Inventários</Link>
      } />
      <div className="inv-pagina">
        <header className="inv-linha" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: 'var(--sp-1)', minWidth: 0 }}>
            <span className="inv-xs inv-mono">{numeroRodada(r.numero)} · {rotuloRecorrencia(d.programa?.recorrencia)} · aberta {fmtData(r.aberta_em)}{r.prazo ? ` · prazo ${fmtData(r.prazo)}` : ''}</span>
            <h1 style={{ margin: 0, fontSize: 'var(--fs-xl)', overflowWrap: 'anywhere' }}>{r.nome}</h1>
            <div className="inv-linha">
              <Pessoa nome={p[r.responsavel_id]?.nome} foto={p[r.responsavel_id]?.avatar_url} papel="Conta" />
              <span className="inv-xs">→</span>
              <Pessoa nome={p[r.aprovador1_id]?.nome} foto={p[r.aprovador1_id]?.avatar_url} papel="Chefe do setor" />
              <span className="inv-xs">→</span>
              <Pessoa nome={p[r.aprovador2_id]?.nome} foto={p[r.aprovador2_id]?.avatar_url} papel="Responsável pelo sistema" />
            </div>
          </div>
          <SeloEtapa etapa={etapa} />
        </header>

        <nav className="inv-trilha" aria-label="Etapas">
          {ETAPAS_TRILHA.map((t) => {
            const i = ORDEM.indexOf(t.etapa);
            const cls = etapa === 'cancelada' ? '' : i < idxEtapa || etapa === 'aplicada' ? ' inv-trilha__passo--feito' : i === idxEtapa ? ' inv-trilha__passo--atual' : '';
            return <span key={t.etapa} className={`inv-trilha__passo${cls}`}>{t.rotulo}</span>;
          })}
        </nav>

        <ComoLer>
          <ul>
            <li><b>Saldo Omie</b> = o que a Omie tinha quando o item foi contado (antes de contar, o do espelho; “Atualizar saldos” relê ao vivo).</li>
            <li><b>Diferença</b> = contado − saldo, em quantidade e em R$ pelo custo médio. Verde sobrou, vermelho faltou. Toda diferença precisa de explicação.</li>
            <li>Anexe prints, notas e fotos no clipe de cada item ou no quadro “Documentos” (vale para o inventário inteiro).</li>
            <li>Os aprovadores decidem só os itens com diferença: <b>Aprovar</b>, <b>Recusar</b> (não mexe na Omie) ou <b>Recontar</b> (volta para quem conta).</li>
            <li>Na Omie entra a <b>diferença</b> sobre o saldo do dia da correção — venda feita depois da contagem não se perde.</li>
            {dupla && <li><b>Em dupla</b>: informe o local (prateleira · andar · caixa), digite código e quantidade de cada peça e tecle Enter. Peça achada em dois lugares soma; peça fora da lista entra sozinha. No fim, “Não encontradas = 0” fecha o que ninguém achou{cego ? '. Às cegas: diferença alta pede para contar de novo antes de mostrar o saldo' : ''}.</li>}
            {dupla && <li>O responsável pelo sistema pode <b>gravar a locação achada na Omie</b> (o local com mais peças), corrigindo o cadastro.</li>}
          </ul>
        </ComoLer>

        {d.programa?.instrucoes && <div className="inv-aviso inv-aviso--atencao"><b>Instruções:</b> {d.programa.instrucoes}</div>}
        {fotoObrigatoria && (
          <div className="inv-aviso inv-aviso--atencao">
            <span><Camera size="1em" style={{ verticalAlign: '-0.15em' }} aria-hidden /> <b>Foto da plaqueta obrigatória:</b> cada item contado precisa de uma foto anexada a ele (botão de câmera na linha) para enviar à aprovação. Máquinas em demonstração não precisam.
            {envio.semFoto > 0 && <> Faltam <b>{envio.semFoto}</b>.</>}</span>
          </div>
        )}
        {r.cancelada_motivo && <div className="inv-aviso inv-aviso--erro">Cancelado: {r.cancelada_motivo}</div>}
        {msg && <div className="inv-aviso inv-aviso--ok" role="status">{msg}</div>}
        {erro && <div className="inv-aviso inv-aviso--erro" role="alert">{erro}</div>}
        {etapa === 'aplicando' && !ocupado && (
          <div className="inv-aviso inv-aviso--atencao">
            A correção na Omie começou e não terminou (pode estar rodando em outra aba).
            {pode.aplicar && <> <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={async () => { const j = await acao({ acao: 'aplicar' }); if (j) { setMsg('Correção retomada. Confira o resultado.'); carregar(); } }}>Continuar a correção</button></>}
          </div>
        )}
        {etapa === 'aplicada_parcial' && (
          <div className="inv-aviso inv-aviso--erro">
            A Omie recusou parte dos itens: {(r.resultado?.falhas || []).map((f) => `${f.item} (${f.erro})`).join('; ')}.
            {pode.aplicar && <> <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" disabled={!!ocupado} onClick={async () => { const j = await acao({ acao: 'aplicar' }); if (j) { setMsg('Tentativa feita. Confira o resultado.'); carregar(); } }}>Tentar de novo os que faltam</button></>}
          </div>
        )}

        <div className="inv-kpis">
          <div className="inv-kpi"><span>Itens</span><b>{d.resumo.total}</b></div>
          <div className="inv-kpi"><span>Contados</span><b>{d.resumo.contados}</b></div>
          <div className="inv-kpi"><span>Com diferença</span><b>{d.resumo.divergentes}</b></div>
          <div className="inv-kpi"><span>Sobra (R$)</span><b className="inv-dif-mais">{fmtBRL(d.resumo.valorSobra)}</b></div>
          <div className="inv-kpi"><span>Falta (R$)</span><b className="inv-dif-menos">{fmtBRL(d.resumo.valorFalta)}</b></div>
          {(d.resumo.demos ?? 0) > 0 && <div className="inv-kpi"><span>Em demonstração</span><b>{d.resumo.demos}</b>{(d.resumo.demosForaDoCliente ?? 0) > 0 && <span className="inv-dif-menos">{d.resumo.demosForaDoCliente} fora do cliente</span>}</div>}
          {d.resumo.aplicados > 0 && <div className="inv-kpi"><span>Corrigidos na Omie</span><b>{d.resumo.aplicados}</b></div>}
        </div>

        {/* barra de ações da etapa */}
        <div className="inv-linha">
          {pode.atualizar_saldos && (
            <button type="button" className="nt-btn nt-btn--secundario" disabled={!!ocupado} onClick={async () => {
              const j = await acao({ acao: 'atualizar_saldos' });
              if (j) { setMsg(`${j.atualizados} saldo(s) relido(s) da Omie${Number(j.restantes) ? ` · faltam ${j.restantes}, clique de novo` : ''}.`); carregar(); }
            }}><RefreshCw size="1em" /> {ocupado === 'atualizar_saldos' ? 'Lendo a Omie…' : 'Atualizar saldos da Omie'}</button>
          )}
          {dupla && !usaPartes && pode.contar && itens.some((i) => i.qtd_contada == null && !ehDemo(i)) && (
            <button type="button" className="nt-btn nt-btn--secundario" disabled={!!ocupado} onClick={zerarNaoEncontradas}
              title="No fim da contagem: o que ninguém achou vira contado 0">
              <PackageX size="1em" /> Não encontradas = 0 ({itens.filter((i) => i.qtd_contada == null && !ehDemo(i)).length})
            </button>
          )}
          {dupla && pode.locacao && nLocacao > 0 && (
            <button type="button" className="nt-btn nt-btn--secundario" disabled={!!ocupado} onClick={gravarLocacoes}
              title="Grava na Omie a locação onde a peça foi achada (o local com mais peças). Vai de 12 em 12.">
              <MapPin size="1em" /> {ocupado === 'aplicar_locacoes' ? 'Gravando na Omie…' : `Gravar locações na Omie (${nLocacao})`}
            </button>
          )}
          {pode.enviar && (
            <button type="button" className="nt-btn nt-btn--primario" disabled={!!ocupado || !envio.ok} title={envio.mensagem}
              onClick={async () => { if (await acao({ acao: 'enviar' }, 'Enviado para o chefe do setor.')) carregar(); }}>
              <Send size="1em" /> Enviar para aprovação
            </button>
          )}
          {pode.enviar && !envio.ok && <span className="inv-xs">{envio.mensagem}</span>}
          {pode.decidir && pendentesN > 0 && (
            <button type="button" className="nt-btn nt-btn--secundario" disabled={!!ocupado} onClick={() => decidir([...pendentes], 'aprovado')}>
              <Check size="1em" /> Aprovar os {pendentesN} que faltam
            </button>
          )}
          {pode.decidir && sel.size > 0 && (
            <>
              <button type="button" className="nt-btn nt-btn--secundario" onClick={() => decidir([...sel], 'aprovado')}>Aprovar {sel.size} marcados</button>
              <button type="button" className="nt-btn nt-btn--perigo" onClick={() => setMotivoJanela({ tipo: 'recusado', ids: [...sel] })}>Recusar marcados</button>
            </>
          )}
          {pode.previa_omie && etapa === 'com_sistema' && (
            <button type="button" className="nt-btn nt-btn--secundario" disabled={!!ocupado} onClick={verPrevia}><Eye size="1em" /> {ocupado === 'previa_omie' ? 'Lendo a Omie…' : 'Ver prévia da Omie'}</button>
          )}
          {souChefeDaVez && (
            <button type="button" className="nt-btn nt-btn--primario" disabled={!!ocupado || pendentesN > 0} title={pendentesN ? `Falta decidir ${pendentesN}` : ''} onClick={concluir}>
              <Send size="1em" /> Concluir e mandar para o responsável pelo sistema
            </button>
          )}
          {souSistemaDaVez && (
            <button type="button" className="nt-btn nt-btn--primario" disabled={!!ocupado || pendentesN > 0} title={pendentesN ? `Falta decidir ${pendentesN}` : ''} onClick={concluir}>
              <Check size="1em" /> {ocupado === 'concluir_etapa' ? 'Corrigindo na Omie…' : 'Aprovar e corrigir na Omie'}
            </button>
          )}
          <button type="button" className="nt-btn nt-btn--secundario" style={{ marginLeft: 'auto' }} onClick={imprimirLista}
            title="Imprime os itens que estão na lista agora (com os filtros). O que já foi contado sai preenchido; o resto, em branco para anotar.">
            <Printer size="1em" /> Imprimir lista ({lista.visiveis.length})
          </button>
          {pode.cancelar && (
            <button type="button" className="nt-btn nt-btn--fantasma" onClick={() => setMotivoJanela({ tipo: 'cancelar', ids: [] })}><Ban size="1em" /> Cancelar rodada</button>
          )}
        </div>

        {dupla && partes && etapa === 'contando' && (
          <PartesContagem rodadaId={id} info={partes} pessoas={p} cego={cego} recontar={recontar} onMudou={carregar} />
        )}
        {dupla && !usaPartes && pode.contar && (
          <DigitacaoDupla rodadaId={id} cego={cego} itens={itens} onItem={(i) => aoGravarDupla(i as Item)} onRemovido={aoRemoverDupla} />
        )}

        {dupla && (
          <div className="inv-linha" role="tablist" aria-label="Ver">
            <button type="button" role="tab" aria-selected={vista === 'itens'} className={`inv-chip${vista === 'itens' ? ' inv-chip--ativo' : ''}`} onClick={() => setVista('itens')}>Itens da contagem</button>
            <button type="button" role="tab" aria-selected={vista === 'relatorio'} className={`inv-chip${vista === 'relatorio' ? ' inv-chip--ativo' : ''}`} disabled={!relatorioLiberado}
              title={relatorioLiberado ? '' : 'Às cegas: o relatório (com o saldo) sai depois de unificar as partes'} onClick={() => setVista('relatorio')}>Relatório NOVA × CASTRO</button>
            {!relatorioLiberado && <span className="inv-xs">Às cegas, o relatório sai depois de unificar as partes.</span>}
          </div>
        )}
        {dupla && vista === 'relatorio' && relatorioLiberado && (
          <RelatorioEmpresas rodadaId={id} numero={r.numero} nome={r.nome} itens={itens} />
        )}

        <div className="inv-rodada" style={dupla && vista === 'relatorio' && relatorioLiberado ? { display: 'none' } : undefined}>
          <section className="nt-card" style={{ padding: 'var(--sp-3)', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 'var(--sp-3)', minWidth: 0 }}>
            <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
              <div className="inv-filtros">
                {([['todos', `Todos (${itens.length})`], ['diferencas', `Diferenças (${d.resumo.divergentes})`], ['sem', `${dupla ? 'Não achadas ainda' : 'Sem contagem'} (${itens.length - d.resumo.contados})`],
                  ...(pendentesN ? [['decidir', `A decidir (${pendentesN})`]] : []), ['recusados', 'Recusados'],
                  ...(dupla && nFora ? [['fora', `Fora da lista (${nFora})`]] : []), ...(dupla && nLocacao ? [['locacao', `Locação mudou (${nLocacao})`]] : [])] as [Filtro, string][]).map(([v, rot]) => (
                  <button key={v} type="button" className={`inv-chip${filtro === v ? ' inv-chip--ativo' : ''}`} onClick={() => setFiltro(v)}>{rot}</button>
                ))}
              </div>
              <div style={{ position: 'relative', flex: '0 1 16rem' }}>
                <Search size="1em" style={{ position: 'absolute', left: '0.7rem', top: '0.8rem', color: 'var(--c-text-muted)' }} aria-hidden />
                <input className="nt-input" style={{ paddingLeft: '2.1rem', width: '100%' }} placeholder="Buscar item…" value={busca} onChange={(e) => setBusca(e.target.value)} />
              </div>
            </div>

            {/* computador: tabela com cabeçalho filtrável (clique no título da coluna) */}
            <div className="inv-so-pc">
              <TabelaFiltravel<Item>
                cor="#b45309" /* estilo-ok: a TabelaFiltravel mistura a cor com transparência (precisa de hex) */
                todas={visiveis}
                lista={lista}
                chaveLinha={(i) => i.id}
                linhaDestacada={(i) => divergente(i)}
                antes={pode.decidir ? {
                  cabecalho: <span className="inv-xs" aria-label="Marcar">✓</span>,
                  celula: (i) => pendentes.has(i.id) ? <input type="checkbox" aria-label="Marcar" checked={sel.has(i.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(i.id)) n.delete(i.id); else n.add(i.id); return n; })} /> : null,
                } : undefined}
                colunas={COLUNAS_BASE.map((c) => ({ ...c, render: renderCelula[c.chave] || nadaRender }))}
              />
              {lista.ativos > 0 && (
                <div className="inv-linha" style={{ marginTop: 'var(--sp-2)' }}>
                  <span className="inv-xs">{lista.visiveis.length} de {visiveis.length} itens com os filtros do cabeçalho.</span>
                  <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" onClick={lista.limpar}>Limpar filtros</button>
                </div>
              )}
            </div>

            {/* celular: cartões */}
            <div className="inv-so-cel">
              {lista.visiveis.map((i) => (
                <div key={i.id} className={`inv-item-cel${divergente(i) ? ' inv-item-cel--div' : ''}`}>
                  <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
                    <span className="inv-mono">{i.codigo || i.codigo_produto}</span>
                    <span className="inv-xs">{i.conta}</span>
                  </div>
                  <div style={{ overflowWrap: 'anywhere' }}>{i.descricao}</div>
                  {i.demo ? <InfoDemo i={i} /> : <div className="inv-xs">{i.familia}{i.local_nome ? ` · ${i.local_nome}` : ''}</div>}
                  {dupla && !i.demo && <LinhaLocacao i={i} />}
                  <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
                    {ehDemo(i) ? <span className="nt-badge nt-badge--info">Em demonstração</span> : esconderSaldo(i) ? <span className="inv-xs">Saldo oculto (às cegas)</span> : <span>Saldo Omie: <b>{fmtNum(saldoMostrado(i))}</b></span>}
                    <Dif i={i} />
                  </div>
                  {ehDemo(i) ? <div className="nt-campo"><span className="nt-rotulo">Está no cliente?</span>{celQtd(i)}</div>
                    : <label className="nt-campo"><span className="nt-rotulo">Contado</span>{celQtd(i)}</label>}
                  {(pode.contar || i.observacao) && <div className="nt-campo"><span className="nt-rotulo">Explicação</span>{celObs(i)}</div>}
                  <div className="inv-linha" style={{ justifyContent: 'space-between' }}>
                    {celAnexos(i)}
                    {pode.anexar && <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" onClick={() => escolherArquivo(i.id, true)}><Camera size="1em" /> {fotoObrigatoria ? 'Foto da plaqueta' : 'Foto'}</button>}
                  </div>
                  {celDecisao(i)}
                </div>
              ))}
              {!lista.visiveis.length && <div className="nt-vazio">Nenhum item neste filtro.</div>}
            </div>
          </section>

          <aside className="inv-lateral">
            <section className="nt-card" style={{ padding: 'var(--sp-3)', display: 'grid', gap: 'var(--sp-2)' }}>
              <h2 className="inv-secao-titulo" style={{ fontSize: 'var(--fs-md)' }}><Paperclip size="1em" /> Documentos</h2>
              {pode.anexar && (
                <div className="inv-linha">
                  <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" disabled={ocupado === 'anexo'} onClick={() => escolherArquivo(null, true)}><Camera size="1em" /> Tirar foto</button>
                  <button type="button" className="nt-btn nt-btn--secundario nt-btn--sm" disabled={ocupado === 'anexo'} onClick={() => escolherArquivo(null)}><Paperclip size="1em" /> Anexar arquivo</button>
                </div>
              )}
              {ocupado === 'anexo' && <span className="inv-xs">Enviando…</span>}
              <div className="inv-anexos">
                {!d.anexos.length && <span className="inv-xs">Nenhum documento. Prints, notas (PDF/XML) e fotos entram aqui.</span>}
                {d.anexos.map((a) => {
                  const item = a.item_id ? itens.find((i) => i.id === a.item_id) : null;
                  return (
                    <div key={a.id} className="inv-anexo">
                      {a.tipo.startsWith('image/') && a.url ? <img src={a.url} alt="" /> : <FileText size="1.5em" aria-hidden />}
                      <div style={{ minWidth: 0, flex: 1, display: 'grid' }}>
                        <a href={a.url || '#'} target="_blank" rel="noreferrer">{a.nome}</a>
                        <span className="inv-xs">{item ? `${item.codigo} · ` : 'Geral · '}{a.enviado_por} · {fmtDataHora(a.criado_em)}</span>
                      </div>
                      {pode.anexar && a.enviado_por_id === d.eu && (
                        <button type="button" className="nt-btn nt-btn--fantasma nt-btn--sm" aria-label="Remover anexo" onClick={() => removerAnexo(a)}><Trash2 size="1em" /></button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="nt-card" style={{ padding: 'var(--sp-3)', display: 'grid', gap: 'var(--sp-2)' }}>
              <h2 className="inv-secao-titulo" style={{ fontSize: 'var(--fs-md)' }}>Linha do tempo</h2>
              <ul className="inv-tempo" style={{ padding: 0, margin: 0 }}>
                {d.eventos.map((e) => (
                  <li key={e.id}><span className="inv-xs">{fmtDataHora(e.criado_em)} · {e.autor}</span><br />{e.descricao}</li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>

      <input ref={arquivoRef} type="file" hidden multiple accept="image/*,application/pdf,.xml,text/xml" onChange={(e) => enviarArquivos(e.target.files)} />
      <input ref={cameraRef} type="file" hidden accept="image/*" capture="environment" onChange={(e) => enviarArquivos(e.target.files)} />

      {motivoJanela && (
        <JanelaMotivo
          titulo={motivoJanela.tipo === 'cancelar' ? 'Cancelar esta rodada' : motivoJanela.tipo === 'recusado' ? `Recusar ${motivoJanela.ids.length} item(ns)` : `Devolver ${motivoJanela.ids.length} item(ns) para recontar`}
          ajuda={motivoJanela.tipo === 'cancelar' ? 'Nada vai para a Omie. Quem conta e os aprovadores são avisados.' : motivoJanela.tipo === 'recusado' ? 'O item fica sem correção na Omie.' : 'Os itens voltam para quem conta quando você concluir a etapa.'}
          onFechar={() => setMotivoJanela(null)}
          onConfirmar={async (motivo) => {
            const j = motivoJanela;
            setMotivoJanela(null);
            if (j.tipo === 'cancelar') { if (await acao({ acao: 'cancelar', motivo }, 'Rodada cancelada.')) carregar(); }
            else await decidir(j.ids, j.tipo, motivo);
          }}
        />
      )}

      {previa && (
        <div className="inv-fundo" role="dialog" aria-modal="true" aria-label="Prévia da Omie" onClick={(e) => { if (e.target === e.currentTarget) setPrevia(null); }}>
          <div className="inv-janela">
            <div className="inv-janela__topo"><h2>Prévia da correção na Omie</h2><button type="button" className="nt-btn nt-btn--fantasma" aria-label="Fechar" onClick={() => setPrevia(null)}><X size="1.2em" /></button></div>
            <div className="inv-janela__corpo">
              <p className="inv-muted" style={{ margin: 0 }}>Lido agora na Omie. A nova quantidade = saldo de hoje + diferença contada. Itens que você recusar ou devolver não entram.</p>
              {!previa.length ? <div className="nt-vazio">Nenhum item aprovado pelo chefe para corrigir.</div> : (
                <div className="nt-tabela-rolagem">
                  <table className="nt-tabela" style={{ minWidth: 720 }}>
                    <thead><tr><th>Produto</th><th className="nt-num">Saldo na contagem</th><th className="nt-num">Contado</th><th className="nt-num">Saldo hoje</th><th className="nt-num">Fica</th><th>Aviso</th></tr></thead>
                    <tbody>
                      {previa.map((l) => (
                        <tr key={l.itemId}>
                          <td><span className="inv-mono">{l.codigo}</span> {l.descricao}<div className="inv-xs">{l.conta}{l.local ? ` · ${l.local}` : ''}</div></td>
                          <td className="nt-num">{fmtNum(l.saldoNaContagem)}</td>
                          <td className="nt-num">{fmtNum(l.contado)}</td>
                          <td className="nt-num">{fmtNum(l.saldoHoje)}</td>
                          <td className="nt-num"><b>{fmtNum(l.novaQtd)}</b></td>
                          <td>{l.erro ? <span className="nt-badge nt-badge--erro">{l.erro}</span> : l.mudou ? <span className="nt-badge nt-badge--atencao">Saldo mudou desde a contagem</span> : <span className="nt-badge nt-badge--ok">OK</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="inv-janela__rodape"><button type="button" className="nt-btn nt-btn--secundario" onClick={() => setPrevia(null)}>Fechar</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function JanelaMotivo({ titulo, ajuda, onFechar, onConfirmar }: { titulo: string; ajuda: string; onFechar: () => void; onConfirmar: (m: string) => void }) {
  const [m, setM] = useState('');
  return (
    <div className="inv-fundo" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="inv-janela" style={{ width: 'min(480px, 100%)' }}>
        <div className="inv-janela__topo"><h2>{titulo}</h2></div>
        <div className="inv-janela__corpo">
          <div className="nt-campo">
            <label htmlFor="inv-motivo">Motivo</label>
            <textarea id="inv-motivo" className="nt-input" rows={3} autoFocus value={m} onChange={(e) => setM(e.target.value)} />
            <span className="nt-ajuda">{ajuda}</span>
          </div>
        </div>
        <div className="inv-janela__rodape">
          <button type="button" className="nt-btn nt-btn--secundario" onClick={onFechar}>Voltar</button>
          <button type="button" className="nt-btn nt-btn--primario" disabled={m.trim().length < 3} onClick={() => onConfirmar(m.trim())}>Confirmar</button>
        </div>
      </div>
    </div>
  );
}

