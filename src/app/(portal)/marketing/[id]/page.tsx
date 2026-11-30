'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// /marketing/[id] — ficha da campanha de marketing (era "ação" até 18/11/2026).
//
// As abas são estado local, não rotas: o gate do módulo já rodou no layout, e
// abrir uma aba não deve recarregar a ficha inteira nem multiplicar arquivos de
// permissão.
//
// A ficha carrega numa chamada só (/api/marketing/acoes/[id] devolve ação,
// apoios, custos, leads, propostas, equipe, itens, realizadas, concorrentes,
// mídia, avaliações e o ROI já calculado).
// =============================================================================
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Pencil, UserX, CalendarDays, MapPin, UserRound, Tag, Layers } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissoes } from '@/hooks/usePermissoes';
import { gateBtn, estiloSemPermissao } from '@/lib/permissoes/ui';
import { STATUS_ACAO, TIPOS_ACAO, rotulo, cor, ehEventoInterno, mostraBloco } from '@/lib/marketing/tipos';
import AcaoForm from '@/components/marketing/AcaoForm';
import CapaCampanha from '@/components/marketing/CapaCampanha';
import Modal from '@/components/marketing/Modal';
import ResumoAba, { PainelDinheiro, RespostasQuestionario } from '@/components/marketing/abas/ResumoAba';
import LinhaDoTempoAba from '@/components/marketing/abas/LinhaDoTempoAba';
import ApoiosAba from '@/components/marketing/abas/ApoiosAba';
import CustosAba from '@/components/marketing/abas/CustosAba';
import RequisicoesDaCampanha from '@/components/marketing/abas/RequisicoesDaCampanha';
import LeadsAba from '@/components/marketing/abas/LeadsAba';
import PropostasAba from '@/components/marketing/abas/PropostasAba';
import ListaSimples, { SPEC_EQUIPE, SPEC_ITENS, SPEC_REALIZADAS, SPEC_CONCORRENTES, SPEC_MIDIAS } from '@/components/marketing/abas/ListaSimples';
import AvaliacaoAba from '@/components/marketing/abas/AvaliacaoAba';
import QuestionarioAba from '@/components/marketing/abas/QuestionarioAba';
import RelatorioAba from '@/components/marketing/abas/RelatorioAba';
import ConsorcioEvento from '@/components/marketing/consorcio/ConsorcioEvento';
import {
  apiGet, apiEnviar, periodoBR, diasAte, Vazio, AvisoMigracao, Erro, IconeTipoAcao, estiloBotaoContorno,
} from '@/components/marketing/ui';
import { ATENCAO, BOM, BORDA, EstiloNP, FUNDO, INFO, MARCA, SUP2, SUP3, T1, T2, T3, bt } from '@/components/marketing/redes/np';

// 30/11/2026 (José: "dentro das campanhas também, mais dinâmico e moderno"): kit "branco limpo" igual à lista.
const SUAVE = {
  marca: 'var(--nt-marca-suave, #FDECEC)', marcaTxt: 'var(--nt-marca-texto, #A11A1F)',
  atencao: 'var(--nt-atencao-suave, #FDF3E1)', bom: 'var(--nt-bom-suave, #E7F4EC)', info: 'var(--nt-info-suave, #E6F0F8)',
};

/** "em 4 dias" / "acontecendo agora" / "há 3 dias" — mesma etiqueta da lista de campanhas. */
function quandoFoi(a: any): { txt: string; cor: string; fundo: string } | null {
  const ini = diasAte(a.data_inicio), fim = diasAte(a.data_fim || a.data_inicio);
  if (ini === null || a.status === 'cancelada') return null;
  if (ini > 0) return { txt: ini === 1 ? 'amanhã' : `em ${ini} dias`, cor: ini <= 7 ? ATENCAO : T2, fundo: ini <= 7 ? SUAVE.atencao : SUP2 };
  if (fim !== null && fim >= 0) return { txt: ini === 0 ? 'começa hoje' : fim === 0 ? 'último dia' : 'acontecendo agora', cor: BOM, fundo: SUAVE.bom };
  return fim !== null ? { txt: `terminou há ${Math.abs(fim)} dia${Math.abs(fim) === 1 ? '' : 's'}`, cor: T3, fundo: SUP2 } : null;
}

/** Chip neutro do cabeçalho (tipo, período, cidade, responsável). */
function Chip({ icone, children }: { icone: React.ReactNode; children: React.ReactNode }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '4px 10px', borderRadius: 999, background: SUP2, color: T2, minWidth: 0, overflowWrap: 'anywhere' }}>
      {icone}{children}
    </span>
  );
}

/** Esqueleto: barras SUP2 no lugar do "Carregando…". */
function Esqueleto({ linhas = 3, altura = 18 }: { linhas?: number; altura?: number }) {
  return (
    <div style={{ display: 'grid', gap: 10 }} aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="np-entra" style={{ height: altura, borderRadius: 10, background: SUP2, width: `${100 - (i % 3) * 18}%`, animationDelay: `${i * 60}ms` }} />
      ))}
    </div>
  );
}

// Revisão da tela de campanha (23/11/2026): eram 14 abas em duas linhas, quase todas vazias.
// Viraram 5; dentro de cada uma, blocos que aparecem conforme o tipo da campanha.
// 30/11/2026: + Consórcio (só na campanha que tem página de consórcio ligada; saiu da faixa do Marketing).
const ABAS = ['Resumo', 'Dinheiro', 'Vendas', 'Consórcio', 'Execução', 'Fechamento'] as const;
// 30/11/2026: planta do salão (mesas, cadeiras, palco…) é página conectada destes tipos (/marketing/<id>/planta)
const TIPOS_COM_PLANTA = ['evento_interno', 'feira', 'dia_de_campo'];
type Aba = (typeof ABAS)[number];

/** Um bloco dentro de uma aba (ex.: "Investimento" e "Apoio de fábrica" dentro de Dinheiro). */
function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="np-entra" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: T1 }}>{titulo}</h2>
      {children}
    </section>
  );
}

/**
 * "Páginas conectadas" (24/11/2026, José: "sempre deixar páginas conectadas"): tudo que está ligado à campanha
 * fora da ficha — página do consórcio (QR code), roleta e grupo de requisições — com o botão que abre cada um.
 */
function PaginasConectadas({ acaoId, roleta, grupo, acaoNome, podeEditar, onCriouConsorcio, comPlanta }: {
  acaoId: string; roleta: any; grupo: { id: number; nome: string; status: string } | null | undefined
  acaoNome?: string; podeEditar?: boolean; onCriouConsorcio?: () => void; comPlanta?: boolean
}) {
  const [consorcio, setConsorcio] = useState<any[] | null>(null);
  useEffect(() => {
    apiGet<any>(`/api/marketing/acoes/${acaoId}/paginas`).then((r) => setConsorcio(r.consorcio ?? []), () => setConsorcio([]));
  }, [acaoId]);

  const itens: { icone: string; titulo: string; detalhe: string; links: { texto: string; href: string; fora?: boolean }[] }[] = [];
  for (const c of consorcio ?? []) {
    itens.push({
      icone: 'fa-solid fa-tractor',
      titulo: `Página do consórcio · ${c.nome}`,
      detalhe: `${c.inscritos} inscrito(s) no sorteio · ${c.ativo ? 'aceitando cadastros' : 'fechada'}`,
      links: [
        { texto: 'Abrir a página (QR code)', href: `/consorcio/${c.slug}`, fora: true },
        { texto: 'Modo estande', href: `/consorcio/${c.slug}?estande=1`, fora: true },
        { texto: 'Ficha do vendedor', href: `/consorcio/${c.slug}/vendedor`, fora: true },
        { texto: 'Inscritos e sorteio', href: `/marketing/consorcio?evento=${c.id}` },
      ],
    });
  }
  if (comPlanta) {
    itens.push({
      icone: 'fa-solid fa-chair', titulo: 'Planta do evento', detalhe: 'mesas, cadeiras, palco e quem senta onde · imprime em PDF',
      links: [{ texto: 'Abrir a planta', href: `/marketing/${acaoId}/planta` }],
    });
  }
  if (roleta) {
    itens.push({
      icone: 'fa-solid fa-dharmachakra', titulo: 'Roleta do site', detalhe: `${roleta.participantes ?? 0} participante(s)`,
      links: [{ texto: 'Abrir a roleta', href: `/marketing/campanhas?campanha=${encodeURIComponent(roleta.slug)}` }],
    });
  }
  if (grupo) {
    itens.push({
      icone: 'fa-solid fa-layer-group', titulo: `Grupo de requisições · ${grupo.nome}`, detalhe: grupo.status === 'aberto' ? 'aberto: as requisições da campanha entram aqui' : grupo.status,
      links: [{ texto: 'Abrir no quadro', href: `/requisicoes?grupo=${grupo.id}`, fora: true }],
    });
  }

  if (consorcio === null) return <Esqueleto linhas={2} altura={64} />;
  if (!itens.length) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
        <Vazio>Nenhuma página conectada.</Vazio>
        {/* 30/11/2026: o consórcio nasce de dentro da campanha (a guia Consórcio saiu da faixa). */}
        {podeEditar && <button style={estiloBotaoContorno} onClick={async () => {
          const nome = window.prompt('Nome da página do consórcio:', acaoNome || '');
          if (!nome) return;
          try { await apiEnviar<any>('/api/marketing/consorcio', 'POST', { nome, acao_id: acaoId }); onCriouConsorcio?.(); }
          catch (e: any) { alert(e.message); }
        }}>Criar página de consórcio desta campanha</button>}
      </div>
    );
  }
  return (
    <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
      {itens.map((it) => (
        <div key={it.titulo} className="np-sobe" style={{ background: FUNDO, border: `1px solid ${BORDA}`, borderRadius: 16, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ flex: 'none', width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center', background: SUP2, color: T2 }}><i className={it.icone} /></span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: T1, overflowWrap: 'anywhere' }}>{it.titulo}</div>
              <div style={{ fontSize: 13, color: T2 }}>{it.detalhe}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {it.links.map((l) => l.fora
              ? <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" style={{ ...estiloBotaoContorno, padding: '6px 10px', fontSize: 12.5, textDecoration: 'none' }}>{l.texto} ↗</a>
              : <Link key={l.href} href={l.href} style={{ ...estiloBotaoContorno, padding: '6px 10px', fontSize: 12.5, textDecoration: 'none' }}>{l.texto}</Link>)}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function FichaAcaoPage() {
  const params = useParams();
  const id = String(params?.id ?? '');
  // Páginas de consórcio ligadas a esta campanha (decidem se a aba Consórcio aparece).
  const [consorcios, setConsorcios] = useState<any[] | null>(null);
  const [consorcioSel, setConsorcioSel] = useState('');
  const carregarConsorcios = useCallback(() => {
    if (!id) return;
    apiGet<any>(`/api/marketing/acoes/${id}/paginas`).then((r) => setConsorcios(r.consorcio ?? []), () => setConsorcios([]));
  }, [id]);
  useEffect(() => { carregarConsorcios(); }, [carregarConsorcios]);
  const { userProfile } = useAuth();
  const { pode } = usePermissoes(userProfile?.id);
  const podeEditar = pode('marketing', 'acoes:editar');

  const [ficha, setFicha] = useState<any>(null);
  const [carregando, setCarregando] = useState(true);
  const [migracao, setMigracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>('Resumo');
  // 25/11/2026: o aviso de comentário/tarefa abre /marketing/<id>?req=123 → vai direto para Dinheiro
  useEffect(() => { if (new URLSearchParams(window.location.search).get('req')) setAba('Dinheiro'); }, []);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!id) return;
    try {
      const r = await apiGet<any>(`/api/marketing/acoes/${id}`);
      setFicha({ ...r, inativos: new Set(r.inativos ?? []) });
      setErro(null);
    } catch (e: any) {
      if (e?.corpo?.migracaoFaltando) setMigracao(true);
      else setErro(e?.message || 'Não foi possível carregar a campanha.');
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => { carregar(); }, [carregar]);

  const [relatorioAberto, setRelatorioAberto] = useState(false);
  const [avisoRoleta, setAvisoRoleta] = useState<string | null>(null);

  // Grupo de requisições da campanha (24/11/2026): nasce junto; as antigas ganham o botão "Criar grupo"
  const [grupo, setGrupo] = useState<{ id: number; nome: string; status: string } | null | undefined>(undefined);
  const [criandoGrupo, setCriandoGrupo] = useState(false);
  useEffect(() => {
    if (!id) return;
    apiGet<any>(`/api/marketing/acoes/${id}/grupo`).then((r) => setGrupo(r.grupo ?? null), () => setGrupo(null));
  }, [id]);
  const criarGrupo = async () => {
    setCriandoGrupo(true);
    try { const r = await apiEnviar<any>(`/api/marketing/acoes/${id}/grupo`, 'POST'); setGrupo(r.grupo); }
    catch (e: any) { alert(e?.message || 'Não consegui criar o grupo.'); }
    finally { setCriandoGrupo(false); }
  };

  // inscrições da roleta que ainda não viraram lead (o gatilho do banco faz isso sozinho; isto cobre o que ficou para trás)
  const converterRoleta = async () => {
    setAvisoRoleta(null);
    try {
      const r = await apiEnviar<any>('/api/marketing/leads/da-roleta', 'POST', { acao_id: id });
      setAvisoRoleta(r?.criados ? `${r.criados} lead(s) criados a partir da roleta.` : 'Nada novo para converter.');
      carregar();
    } catch (e: any) { setAvisoRoleta(e?.message || 'Não consegui converter.'); }
  };

  const salvarEdicao = async (dados: Record<string, any>) => {
    setSalvando(true);
    setErroForm(null);
    try {
      await apiEnviar(`/api/marketing/acoes/${id}`, 'PATCH', dados);
      setEditando(false);
      carregar();
    } catch (e: any) {
      setErroForm(e?.message || 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  };

  if (migracao) return <AvisoMigracao />;
  if (carregando) {
    return (
      <div style={{ padding: 16, maxWidth: 1400, margin: '0 auto', display: 'grid', gap: 14 }}>
        <EstiloNP />
        <div style={{ height: 96, borderRadius: 16, background: SUP2 }} />
        <Esqueleto linhas={3} altura={22} />
        <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(min(150px, 100%), 1fr))' }}>
          {Array.from({ length: 4 }, (_, i) => <div key={i} style={{ height: 92, borderRadius: 16, background: SUP2 }} />)}
        </div>
      </div>
    );
  }
  if (erro) return <Erro>{erro}</Erro>;
  if (!ficha) return <Vazio>Ação não encontrada.</Vazio>;

  const { acao, roi } = ficha;
  const semDono = !!acao.responsavel_id && ficha.inativos.has(acao.responsavel_id);

  // Revisão da tela (23/11/2026): o TIPO decide o que aparece.
  //   evento interno → sem Vendas; feira/dia de campo → equipe, itens expostos e concorrentes;
  //   apoio de fábrica só se houver apoio ou for feira; relatório da fábrica vira botão quando há apoio.
  const interno = ehEventoInterno(acao.tipo);
  // mapa tipo → blocos (lib/marketing/tipos.ts, mostraBloco): 'dado' = só aparece se já houver registro
  const tipo = acao.tipo;
  const vis = {
    apoio: mostraBloco(tipo, 'apoio', ficha.apoios.length > 0),
    funil: mostraBloco(tipo, 'funil', ficha.leads.length + ficha.propostas.length > 0),
    realizadas: mostraBloco(tipo, 'realizadas', ficha.realizadas.length > 0),
    equipe: mostraBloco(tipo, 'equipe', ficha.equipe.length > 0),
    itens: mostraBloco(tipo, 'itens', ficha.itens.length > 0),
    concorrentes: mostraBloco(tipo, 'concorrentes', ficha.concorrentes.length > 0),
    midia: mostraBloco(tipo, 'midia', ficha.midias.length > 0),
    questionario: mostraBloco(tipo, 'questionario', /^q\d{2}:/m.test(String(acao.observacoes || ''))),
  };
  const mostraApoio = vis.apoio;
  const terminou = !!acao.data_fim && String(acao.data_fim).slice(0, 10) < new Date().toISOString().slice(0, 10);
  // aba sem nenhum bloco some (Resumo, Dinheiro e Fechamento existem sempre)
  // Execução existe sempre: o bloco "Páginas conectadas" (24/11/2026) vale para todo tipo de campanha
  const abasVisiveis = ABAS.filter((a) => a === 'Vendas' ? vis.funil : a === 'Consórcio' ? (consorcios?.length ?? 0) > 0 : true);
  const abaAtual: Aba = abasVisiveis.includes(aba) ? aba : 'Resumo';   // trocou o tipo com uma aba escondida aberta

  // Contador por aba: o número que faz a pessoa saber onde falta preencher.
  const contagem: Partial<Record<Aba, number>> = {
    Dinheiro: ficha.custos.length + (mostraApoio ? ficha.apoios.length : 0),
    Vendas: ficha.leads.length + ficha.propostas.length,
    Execução: (vis.realizadas ? ficha.realizadas.length : 0) + (vis.midia ? ficha.midias.length : 0) + (vis.equipe ? ficha.equipe.length : 0) + (vis.itens ? ficha.itens.length : 0) + (vis.concorrentes ? ficha.concorrentes.length : 0),
    Fechamento: ficha.avaliacoes.length,
    Consórcio: (consorcios ?? []).reduce((s, c) => s + (c.inscritos || 0), 0),
  };

  // "O que falta" no topo do Resumo: cada pendência com o botão que resolve
  type Pend = { texto: string; botao?: string; acao?: () => void; precisaEditar?: boolean };
  const pendencias: Pend[] = [];
  if (acao.status !== 'cancelada') {
    if (!acao.responsavel_id) pendencias.push({ texto: 'Responsável não definido.', botao: 'Definir', acao: () => { setErroForm(null); setEditando(true); }, precisaEditar: true });
    if (ficha.custos.length === 0) pendencias.push({ texto: 'Nenhum custo lançado: sem custo, o retorno não vale nada.', botao: 'Lançar custo', acao: () => setAba('Dinheiro') });
    const naRoleta = ficha.roleta?.participantes ?? 0;
    const daRoleta = ficha.leads.filter((l: any) => l.origem === 'roleta').length;
    if (!interno && naRoleta > daRoleta) pendencias.push({ texto: `${naRoleta - daRoleta} participante(s) da roleta ainda não viraram lead.`, botao: 'Converter em leads', acao: converterRoleta });
    if (!interno && ficha.propostas.length === 0 && acao.status !== 'planejada') pendencias.push({ texto: 'Nenhuma proposta vinculada: é o que liga a campanha à venda.', botao: 'Vincular', acao: () => setAba('Vendas') });
    // alertas do cálculo (apoio parado, relatório da fábrica, orçamento estourado) com o botão que resolve
    for (const al of (roi.alertas ?? []) as { tipo: string; texto: string }[]) {
      if (al.tipo === 'sem_custo_lancado') continue;   // já está acima
      if (al.tipo === 'contrapartida_vencida' || al.tipo === 'contrapartida_proxima') pendencias.push({ texto: al.texto, botao: 'Gerar relatório', acao: () => setRelatorioAberto(true) });
      else if (al.tipo === 'apoio_aprovado_nao_recebido') pendencias.push({ texto: al.texto, botao: 'Ver apoio', acao: () => setAba('Dinheiro') });
      else pendencias.push({ texto: al.texto, botao: 'Ver custos', acao: () => setAba('Dinheiro') });
    }
    if (terminou && ficha.avaliacoes.length === 0) pendencias.push({ texto: 'A campanha terminou e ainda não foi avaliada.', botao: 'Avaliar', acao: () => setAba('Fechamento') });
  }

  const tempo = quandoFoi(acao);
  const corStatus = cor(STATUS_ACAO, acao.status);
  // pílula de aba: fundo SUP2 no trilho, a escolhida em FUNDO com sombra leve (igual ao filtro da lista)
  const pilulaAba = (ativa: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 8, flex: 'none',
    minHeight: 40, padding: '0 16px', borderRadius: 999, border: 'none', cursor: 'pointer',
    font: 'inherit', fontSize: 15, fontWeight: ativa ? 600 : 400, whiteSpace: 'nowrap',
    background: ativa ? FUNDO : 'transparent', color: ativa ? T1 : T2,
    boxShadow: ativa ? '0 1px 3px rgba(17,17,19,.12)' : 'none', transition: 'background .15s ease, color .15s ease',
  });

  return (
    <div style={{ padding: 16, maxWidth: 1400, margin: '0 auto', color: T1 }}>
      <EstiloNP />
      <Link
        href="/marketing"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: T2, textDecoration: 'none', marginBottom: 12 }}
      >
        <ArrowLeft size={15} /> Todas as campanhas
      </Link>

      {/* Cabeçalho */}
      <div
        className="np-entra"
        style={{ background: FUNDO, border: `1px solid ${BORDA}`, borderRadius: 16, marginBottom: 16, overflow: 'hidden' }}
      >
        {/* capa em faixa baixa (revisão 23/11/2026; 30/11 mais baixa ainda): os números ficam logo na primeira dobra */}
        <div style={{ maxHeight: 96, overflow: 'hidden', position: 'relative' }}>
          <CapaCampanha acao={acao} roleta={ficha.roleta} proporcao="16 / 3" />
          {tempo && (
            <span style={{ position: 'absolute', left: 12, top: 12, fontSize: 13, fontWeight: 600, padding: '4px 10px', borderRadius: 999, background: tempo.fundo, color: tempo.cor, boxShadow: '0 1px 3px rgba(17,17,19,.15)' }}>
              {tempo.txt}
            </span>
          )}
          {/* Sem foto: o quadro sozinho não dizia que dá pra pôr uma capa */}
          {!acao.capa_url && !ficha.roleta?.capa && podeEditar && (
            <button
              onClick={() => { setErroForm(null); setEditando(true); }}
              style={{ position: 'absolute', top: 10, right: 10, display: 'inline-flex', alignItems: 'center', gap: 6, font: 'inherit', fontSize: 13, minHeight: 32, padding: '0 12px', borderRadius: 999, border: 'none', cursor: 'pointer', background: 'rgba(255,255,255,.92)', color: '#111113', boxShadow: '0 1px 3px rgba(17,17,19,.2)' }}
            >
              <i className="fa-solid fa-image" /> Colocar capa
            </button>
          )}
        </div>
        <div style={{ padding: '16px 18px 18px', display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0, flex: '1 1 300px' }}>
              <IconeTipoAcao tipo={acao.tipo} cor={corStatus} tamanho={48} />
              <div style={{ minWidth: 0, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, lineHeight: 1.2, letterSpacing: '-.01em', color: T1, overflowWrap: 'anywhere' }}>{acao.nome}</h1>
                  {/* situação em pílula com ponto (igual à lista) */}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '2px 10px', borderRadius: 999, background: `color-mix(in srgb, ${corStatus} 12%, transparent)`, color: corStatus, fontWeight: 600 }}>
                    <span style={{ width: 6, height: 6, borderRadius: 999, background: corStatus }} />{rotulo(STATUS_ACAO, acao.status)}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <Chip icone={<Tag size={14} />}>{rotulo(TIPOS_ACAO, acao.tipo)}</Chip>
                  <Chip icone={<CalendarDays size={14} />}>{periodoBR(acao.data_inicio, acao.data_fim)}</Chip>
                  {(acao.cidade || acao.local_nome) && (
                    <Chip icone={<MapPin size={14} />}>
                      {[acao.cidade ? `${acao.cidade}${acao.uf ? `/${acao.uf}` : ''}` : '', acao.local_nome || ''].filter(Boolean).join(' · ')}
                    </Chip>
                  )}
                  <Chip icone={<UserRound size={14} />}>{acao.responsavel_nome || 'Sem responsável'} · {acao.empresa}</Chip>
                  {acao.projeto_nome && <Chip icone={<i className="fa-solid fa-diagram-project" style={{ fontSize: 12 }} />}>Projeto Omie: {acao.projeto_nome}</Chip>}
                </div>
                {grupo !== undefined && (
                  <div style={{ fontSize: 13, color: T2, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Layers size={14} />
                    {grupo ? (
                      <>Grupo de requisições:{' '}
                        <a href={`/requisicoes?grupo=${grupo.id}`} target="_blank" rel="noopener noreferrer" style={{ color: INFO, textDecoration: 'none', fontWeight: 600 }}>
                          {grupo.nome}{grupo.status !== 'aberto' ? ` (${grupo.status})` : ''} ↗
                        </a>
                      </>
                    ) : (
                      <>Sem grupo de requisições.
                        {podeEditar && (
                          <button onClick={criarGrupo} disabled={criandoGrupo} style={{ ...bt(T2), minHeight: 32, padding: '0 12px', fontSize: 13 }}>
                            {criandoGrupo ? 'Criando…' : 'Criar grupo de requisições'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {/* A roleta do site é uma ferramenta DENTRO da campanha (campanhas.acao_id) */}
              {ficha.roleta && (
                <Link href={`/marketing/campanhas?campanha=${encodeURIComponent(ficha.roleta.slug)}`} style={bt(T2)}>
                  <i className="fa-solid fa-dharmachakra" /> Abrir a roleta
                </Link>
              )}
              {ficha.apoios.length > 0 && (
                <button onClick={() => setRelatorioAberto(true)} style={bt(T2)}>
                  <i className="fa-solid fa-file-lines" /> Relatório para a fábrica
                </button>
              )}
              <button
                onClick={() => { setErroForm(null); setEditando(true); }}
                {...gateBtn(podeEditar)}
                style={{ ...bt(T2), ...estiloSemPermissao(podeEditar) }}
              >
                <Pencil size={15} /> Editar
              </button>
            </div>
          </div>

          {semDono && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 10, background: SUAVE.marca, fontSize: 13, color: SUAVE.marcaTxt }}>
              <UserX size={16} color={MARCA} />
              O responsável desta campanha não está mais ativo no portal. Reatribua antes que o histórico fique sem dono.
            </div>
          )}
        </div>
      </div>

      {/* Abas em pílula (30/11/2026): trilho SUP2, escolhida em branco com sombra; rola na horizontal no celular */}
      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', marginBottom: 16, scrollbarWidth: 'none' }}>
        <div className="mkt-abas" role="tablist" style={{ display: 'inline-flex', gap: 2, padding: 4, borderRadius: 999, background: SUP2 }}>
          {abasVisiveis.map((a) => {
            const ativa = abaAtual === a;
            const n = contagem[a];
            return (
              <button key={a} role="tab" aria-selected={ativa} onClick={() => setAba(a)} style={pilulaAba(ativa)}>
                {a}
                {n !== undefined && n > 0 && (
                  <span style={{ fontSize: 13, minWidth: 22, height: 22, padding: '0 7px', borderRadius: 999, display: 'inline-grid', placeItems: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 400, color: T2, background: ativa ? SUP2 : SUP3 }}>
                    {n}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Revisão da tela (23/11/2026): 14 abas viraram 5; o tipo da campanha decide o que aparece em cada uma */}
      {abaAtual === 'Resumo' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: '3 1 560px', minWidth: 0 }}>
            {pendencias.length > 0 && (
              // "O que falta" como lista de tarefas (30/11/2026): cada linha com ícone e o botão que resolve
              <section className="np-entra" style={{ background: FUNDO, border: `1px solid ${BORDA}`, borderRadius: 16, padding: '14px 16px', display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 17, fontWeight: 600, color: T1 }}>O que falta</span>
                  <span style={{ fontSize: 13, minWidth: 22, height: 22, padding: '0 7px', borderRadius: 999, display: 'inline-grid', placeItems: 'center', fontVariantNumeric: 'tabular-nums', background: SUAVE.atencao, color: ATENCAO, fontWeight: 600 }}>{pendencias.length}</span>
                </div>
                {avisoRoleta && <div style={{ fontSize: 13, color: T2 }}>{avisoRoleta}</div>}
                <div style={{ display: 'grid', gap: 6 }}>
                  {pendencias.map((p, i) => {
                    const icone = ({
                      Definir: 'fa-user-plus', 'Lançar custo': 'fa-wallet', 'Converter em leads': 'fa-users', Vincular: 'fa-link',
                      'Gerar relatório': 'fa-file-lines', 'Ver apoio': 'fa-hand-holding-dollar', 'Ver custos': 'fa-wallet', Avaliar: 'fa-star',
                    } as Record<string, string>)[p.botao || ''] || 'fa-circle-exclamation';
                    return (
                      <div key={p.texto} className="np-entra" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 12px', borderRadius: 10, background: SUAVE.atencao, animationDelay: `${i * 50}ms` }}>
                        <span style={{ flex: 'none', width: 32, height: 32, borderRadius: 10, display: 'grid', placeItems: 'center', background: FUNDO, color: ATENCAO }}>
                          <i className={`fa-solid ${icone}`} style={{ fontSize: 13 }} />
                        </span>
                        <span style={{ flex: '1 1 220px', minWidth: 0, fontSize: 15, color: T1, overflowWrap: 'anywhere' }}>{p.texto}</span>
                        {p.botao && (
                          <button onClick={p.acao} disabled={!podeEditar && p.precisaEditar}
                            style={{ ...bt(ATENCAO), minHeight: 36, padding: '0 14px', fontSize: 13, opacity: !podeEditar && p.precisaEditar ? 0.5 : 1 }}>
                            {p.botao} <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
            <ResumoAba ficha={ficha} roi={roi} onVerFechamento={() => setAba('Fechamento')} />
          </div>
          <section className="np-entra" style={{ flex: '1 1 300px', minWidth: 0, background: FUNDO, border: `1px solid ${BORDA}`, borderRadius: 16, padding: '14px 16px', display: 'grid', gap: 12, animationDelay: '120ms' }}>
            <span style={{ fontSize: 17, fontWeight: 600, color: T1 }}>Linha do tempo</span>
            <LinhaDoTempoAba acaoId={id} limite={5} />
          </section>
        </div>
      )}
      {abaAtual === 'Dinheiro' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <PainelDinheiro ficha={ficha} roi={roi} />
          <Bloco titulo="Investimento"><CustosAba acaoId={id} custos={ficha.custos} onMudou={carregar} /></Bloco>
          {/* 25/11/2026: as requisições do grupo da campanha, com fases, comentários e tarefas */}
          <Bloco titulo="Requisições da campanha"><RequisicoesDaCampanha acaoId={id} onMudou={carregar} /></Bloco>
          {mostraApoio && <Bloco titulo="Apoio de fábrica"><ApoiosAba acaoId={id} apoios={ficha.apoios} inativos={ficha.inativos} onMudou={carregar} /></Bloco>}
        </div>
      )}
      {abaAtual === 'Vendas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* revisão geral (23/11/2026): no IRRIGASHOW os leads ficaram no papel — a tela de captura existe, faltava o caminho */}
          <div className="np-entra" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '12px 14px', borderRadius: 16, background: SUAVE.info, fontSize: 15, color: T1 }}>
            <span style={{ flex: 'none', width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center', background: FUNDO, color: INFO }}><i className="fa-solid fa-mobile-screen" /></span>
            <span style={{ flex: '1 1 260px' }}>No estande, cadastre cada contato pelo celular (nome, telefone, interesse). Funciona sem internet e já entra nesta campanha.</span>
            <Link href={`/lead?acao=${id}`} style={bt(INFO)}>Abrir captura no celular</Link>
            <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/lead?acao=${id}`).catch(() => {})} style={bt(T2)}>Copiar link</button>
          </div>
          <Bloco titulo="Leads"><LeadsAba acaoId={id} leads={ficha.leads} onMudou={carregar} /></Bloco>
          <Bloco titulo="Propostas"><PropostasAba acaoId={id} propostas={ficha.propostas} onMudou={carregar} /></Bloco>
        </div>
      )}
      {abaAtual === 'Execução' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Bloco titulo="Páginas conectadas"><PaginasConectadas acaoId={id} roleta={ficha.roleta} grupo={grupo} acaoNome={acao.nome} podeEditar={podeEditar} onCriouConsorcio={() => { carregarConsorcios(); setAba('Consórcio'); }} comPlanta={TIPOS_COM_PLANTA.includes(tipo)} /></Bloco>
          {vis.realizadas && <Bloco titulo="Ações realizadas"><ListaSimples spec={SPEC_REALIZADAS} acaoId={id} itens={ficha.realizadas} apoios={ficha.apoios} onMudou={carregar} /></Bloco>}
          {vis.midia && <Bloco titulo="Mídia (fotos, vídeos, posts)"><ListaSimples spec={SPEC_MIDIAS} acaoId={id} itens={ficha.midias} apoios={ficha.apoios} onMudou={carregar} /></Bloco>}
          {vis.equipe && <Bloco titulo="Equipe"><ListaSimples spec={SPEC_EQUIPE} acaoId={id} itens={ficha.equipe} onMudou={carregar} /></Bloco>}
          {vis.itens && <Bloco titulo="Itens expostos"><ListaSimples spec={SPEC_ITENS} acaoId={id} itens={ficha.itens} onMudou={carregar} /></Bloco>}
          {vis.concorrentes && <Bloco titulo="Concorrentes"><ListaSimples spec={SPEC_CONCORRENTES} acaoId={id} itens={ficha.concorrentes} onMudou={carregar} /></Bloco>}
        </div>
      )}
      {abaAtual === 'Consórcio' && consorcios && consorcios.length > 0 && (() => {
        const sel = consorcios.find((c) => c.id === consorcioSel) || consorcios[0];
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {consorcios.length > 1 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {consorcios.map((c) => (
                  <button key={c.id} onClick={() => setConsorcioSel(c.id)} style={{ ...bt(T2), ...(c.id === sel.id ? { borderColor: T1, color: T1, background: SUP2, fontWeight: 600 } : {}) }}>{c.nome}</button>
                ))}
              </div>
            )}
            <ConsorcioEvento key={sel.id} eventoInicial={sel.id} embutido />
          </div>
        );
      })()}

      {abaAtual === 'Fechamento' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {!terminou && <div style={{ fontSize: 15, color: T2, padding: '10px 14px', borderRadius: 10, background: SUP2 }}>A campanha ainda não terminou. Use esta parte depois do fim, para registrar o que funcionou.</div>}
          <Bloco titulo="Avaliação"><AvaliacaoAba acaoId={id} avaliacoes={ficha.avaliacoes} onMudou={carregar} /></Bloco>
          <RespostasQuestionario ficha={ficha} />
          {vis.questionario && <Bloco titulo="Pedir para alguém preencher (questionário)"><QuestionarioAba acaoId={id} acaoNome={acao.nome} onMudou={carregar} /></Bloco>}
        </div>
      )}

      <Modal titulo="Relatório para a fábrica" aberto={relatorioAberto} onFechar={() => setRelatorioAberto(false)}>
        <RelatorioAba apoios={ficha.apoios} onMudou={carregar} />
      </Modal>

      <Modal titulo="Editar campanha" aberto={editando} onFechar={() => setEditando(false)}>
        <AcaoForm
          inicial={{ ...acao, responsaveis: ficha.responsaveis ?? [] } as any}
          salvando={salvando}
          erro={erroForm}
          onSalvar={salvarEdicao}
          onCancelar={() => setEditando(false)}
        />
      </Modal>
    </div>
  );
}
