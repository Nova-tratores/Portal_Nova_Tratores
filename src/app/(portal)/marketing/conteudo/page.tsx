'use client';
// Conteúdo e publicar → Calendário (José, 12/11/2026): "um calendário de conteúdo, pronto para no mínimo 1 mês
// adiantado" e "publicar do portal para essas redes, escolhendo onde a publicação sai, se é só em uma ou em todas".
// Tudo pelo endereço: ?mes=AAAA-MM · ?post=<id> · ?novo=AAAA-MM-DD · ?da_promocao=<id>.
// Etapa 1: o post fica pronto (artes, texto, dia, redes) e sai "pelo celular em 1 clique" (compartilhar o arquivo para
// o app + texto copiado + "Já postei"). Etapa 2: Instagram e Facebook saem sozinhos pela conta ligada (robô).
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAuth } from '@/lib/auth/client';
import { Aviso, tela } from '@/components/marketing/redes/ui';
import SubAbas from '@/components/marketing/redes/SubAbas';
import { ABAS_CONTEUDO } from '@/components/marketing/redes/abasConteudo';
import { ArtesDasRedes, EscolherRedes, IconeRede, LegendaRedes } from '@/components/marketing/redes/Artes';
import { REDE, STATUS_POST, STORIES, situacaoPost, oQueFalta, SITUACAO_IDEIA, chaveStories, storiesDe, faltas, type Arte, type ChaveStories, type Midia, type RedeId, type RedeStories, type StatusPost } from '@/lib/marketing/redes/redes';
import { COR_PRIOR, NOME_PRIOR, DATAS_AGRO, datasDoDia, guiaDe, temporadasDoMes, type DataAgro } from '@/lib/marketing/redes/datasAgro';
import { ATENCAO, AZUL, BOM, Campo, MARCA, NEUTRO, SUP2, Secao, T1, T2, T3, Voltar, bt, campoNP, cartaoNP, grade, ic } from '@/components/marketing/redes/np';
import ReferenciasDaData from '@/components/marketing/redes/ReferenciasDaData';
import MaquinasEstoque from '@/components/marketing/redes/MaquinasEstoque';
import Aprovacoes from '@/components/marketing/redes/Aprovacoes';
import EnviarFoto from '@/components/marketing/redes/EnviarFoto';
import BibliotecaPontos from '@/components/marketing/redes/BibliotecaPontos';
import RevisaoDesigner from '@/components/marketing/redes/RevisaoDesigner';
import SemanaConteudo from '@/components/marketing/redes/SemanaConteudo';
import GavetaConteudo, { type AbaGaveta } from '@/components/marketing/redes/GavetaConteudo';
import { APROVACAO_DESLIGADA_ATE, MIN_APROVACOES, aprovacaoDesligada, faltamDoPost, quemAprovou } from '@/lib/marketing/redes/aprovacao';
import CriarPost, { type InicioCriar } from '@/components/marketing/redes/CriarPost';
import { TIPOS_POST, FORMATOS_POST, GANCHOS, etiquetasFaltando, linkWhatsDoPost, linkSiteDoPost } from '@/lib/marketing/redes/etiquetas';
import { LogoRede } from '@/components/marketing/redes/LogoRede';
import CalendarioFaixas from '@/components/marketing/redes/CalendarioFaixas';
import PreviaCelular from '@/components/marketing/redes/PreviaCelular';
import EditarArte from '@/components/marketing/redes/EditarArte';
import type { Camadas } from '@/lib/marketing/robo/paletas';

// 25/11/2026 (José: "quero que fique tudo o mais dinâmico, moderno, prático, fácil de entender"):
// dia vazio mostra "+ criar post" no mouse, o dia que recebe o post arrastado acende, "hoje" pulsa.
const ESTILO_CAL = `
.cal-dia { transition: background .15s ease, box-shadow .15s ease; }
.cal-dia.cal-pode:hover { background: color-mix(in srgb, var(--nt-atencao, #B7791F) 6%, var(--portal-bg-secondary, #ffffff)) !important; }
.cal-dia .cal-mais { opacity: 0; transition: opacity .15s ease; }
.cal-dia:hover .cal-mais { opacity: 1; }
@media (hover: none) { .cal-dia .cal-mais { opacity: .8; } }
.cal-alvo { background: color-mix(in srgb, var(--nt-bom, #2E7D4F) 12%, var(--portal-bg-secondary, #ffffff)) !important; box-shadow: inset 0 0 0 2px var(--nt-bom, #2E7D4F) !important; }
@keyframes calPulsa { 0%, 100% { box-shadow: 0 0 0 0 rgba(217,119,6,.45); } 50% { box-shadow: 0 0 0 6px rgba(217,119,6,0); } }
.cal-hoje { animation: calPulsa 2s ease-in-out infinite; }
.cal-chip[draggable="true"] { cursor: grab; }
.cal-chip[draggable="true"]:active { cursor: grabbing; }
@media (prefers-reduced-motion: reduce) { .cal-hoje { animation: none; } }
`;
const ehVideo = (u: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(u);

type Resultado = Partial<Record<RedeId | ChaveStories, { ok: boolean; link?: string | null; em?: string; manual?: boolean; erro?: string | null }>>;
type Post = {
  id: string; titulo: string; legenda: string | null; redes: RedeId[]; formato: string; midia: Midia; quando: string | null
  status: StatusPost; promocao_id: string | null; resultado: Resultado; notas: string | null; criado_por: string | null; atualizado_por: string | null
} & Etq & { codigo?: string | null; contatos?: number };
/** Fase 4 (23/11/2026): etiquetas de seleção rápida (lib/marketing/redes/etiquetas.ts) */
type Etq = { etiqueta_tipo?: string | null; gente_real?: boolean | null; maquina?: string | null; gancho?: string | null;
  /** Fase 3.2: texto por rede (vazio = o texto único), primeiro comentário, hashtags, título do YouTube */
  textos?: Partial<Record<RedeId, string>>; primeiro_comentario?: string | null; hashtags?: string | null; titulo_youtube?: string | null;
  /** Fase 3.5: aprovação de post de preço */
  aprovado_por?: string | null; aprovado_em?: string | null; arte?: Camadas | null;
  /** 04/12/2026: aprovação por mais de uma pessoa (lib/marketing/redes/aprovacao.ts) */
  aprovacoes?: unknown; origem_ref?: string | null;
  /** 07/12/2026 (Fase 3): pauta do robô; a arte sai 2 dias antes (lib/marketing/robo/robo.ts, arteDasPautas) */
  pauta?: unknown };
type Rascunho = { id?: string; titulo: string; legenda: string; redes: RedeId[]; formato: string; midia: Midia; data: string; hora: string; notas: string; promocao_id: string | null; status: StatusPost; resultado: Resultado; chave: string } & Etq & { codigo?: string | null; contatos?: number; arte?: Camadas | null };
type Conta = { rede: RedeId; nome: string | null };

const SOCIAIS: RedeId[] = ['instagram', 'facebook', 'tiktok', 'youtube'];
/** Anotações iniciais de um post criado a partir de uma data do agro: a ideia, as sugestões e o que preparar. */
const notasDe = (t: DataAgro) => {
  const g = guiaDe(t);
  return [`Ideia: ${t.ideia}`, ...(g ? g.ideias.map((i) => `- ${i}`) : []), g?.preparar ? `Preparar: ${g.preparar}` : ''].filter(Boolean).join(String.fromCharCode(10)).slice(0, 1000);
};
const FUSO = 'America/Sao_Paulo';
const diaDe = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO });
const horaDe = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
const somaDias = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const nomeDia = (d: string, op: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...op });
const nomeMes = (m: string) => nomeDia(`${m}-01`, { month: 'long', year: 'numeric' });

function useLargo(min: number) {
  const [l, setL] = useState(true);
  useEffect(() => {
    const q = window.matchMedia(`(min-width: ${min}px)`);
    const f = () => setL(q.matches);
    f(); q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, [min]);
  return l;
}

/** Situação calculada: sem data = ideia; com data e arte para tudo = pronto; o que já saiu manda. */
/** Fase 3.2: o texto que vai para a rede — o ajustado dela, senão o texto único — com as hashtags no fim. */
function textoDaRede(r: Pick<Rascunho, 'legenda' | 'textos' | 'hashtags'>, rede: RedeId): string {
  const base = (r.textos?.[rede] || r.legenda || '').trim();
  return r.hashtags ? base + String.fromCharCode(10, 10) + r.hashtags : base;
}

function statusDe(r: Pick<Rascunho, 'data' | 'redes' | 'midia' | 'resultado'>): StatusPost {
  // 01/12/2026: os Stories escolhidos contam como destinos também
  const alvos: (RedeId | ChaveStories)[] = [...r.redes, ...storiesDe(r.midia).map(chaveStories)];
  const saiu = alvos.filter((x) => r.resultado[x]?.ok).length;
  if (saiu && saiu === alvos.length) return 'publicado';
  if (saiu) return 'parcial';
  if (!r.data || !alvos.length || faltas(r.redes, r.midia).length) return 'ideia';
  return 'pronto';
}

export default function CalendarioRedes() {
  const largo = useLargo(760);
  // 07/12/2026 (redesign, Etapa 1): ?legacy=1 mostra a tela antiga até o fim do redesign
  const [legado, setLegado] = useState(false);
  const [abaGaveta, setAbaGaveta] = useState<AbaGaveta>('ideias');
  const [gavetaAberta, setGavetaAberta] = useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const u = new URLSearchParams(window.location.search); setLegado(u.get('legacy') === '1'); }, []);   // 08/12/2026: tela nova é a padrão; a antiga fica em ?legacy=1 por uns dias
  const duasColunas = useLargo(1100);   // 27/11/2026: editor do post em 2 colunas (artes | texto e postar)
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [ideias, setIdeias] = useState<Post[]>([]);
  // 03/12/2026 (guia do Conteúdo, Fase 2): painel "Criar post" com a IA (null = fechado)
  const [criar, setCriar] = useState<InicioCriar | null>(null);
  const [eventos, setEventos] = useState<DataAgro[]>([]);
  const [detalhe, setDetalhe] = useState<DataAgro | null>(null);
  useEffect(() => {
    fetchAuth('/api/marketing/acoes').then((x) => x.json()).then((j) => {
      const tipoNome: Record<string, string> = { feira: 'Feira', dia_de_campo: 'Dia de campo', acao_loja: 'Ação na loja', evento_interno: 'Evento da equipe', patrocinio: 'Patrocínio' };
      setEventos(((j.acoes || []) as { nome: string; tipo: string; status: string; data_inicio: string | null; data_fim: string | null; descricao: string | null; objetivo: string | null; cidade: string | null }[])
        .filter((a) => a.data_inicio && a.nome && a.status !== 'cancelada' && a.status !== 'realizada' && a.tipo !== 'campanha' && a.tipo !== 'midia' && a.tipo !== 'brinde')
        .map((a) => {
          const d = a.data_inicio!.slice(0, 10), fim = a.data_fim?.slice(0, 10);
          const ideia = [tipoNome[a.tipo], a.cidade, a.descricao || a.objetivo].filter(Boolean).join(' · ') || 'Evento da Nova';
          return { d, ate: fim && fim > d ? fim : undefined, nome: a.nome, prior: 3 as const, ideia, formato: 'feed' as const, evento: true };
        }));
    }).catch(() => {});
  }, []);
  const [contas, setContas] = useState<Conta[]>([]);
  const [podeEditar, setPodeEditar] = useState(false);
  const [erro, setErro] = useState('');
  const [r, setR] = useState<Rascunho | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState('');
  const [copiado, setCopiado] = useState('');

  // ---- endereço
  const [rota, setRota] = useState<{ mes: string; post: string | null; novo: string | null; promo: string | null; ano: boolean }>({ mes: hoje().slice(0, 7), post: null, novo: null, promo: null, ano: false });
  const abriuAqui = useRef(false);
  useEffect(() => {
    const ler = () => {
      const q = new URLSearchParams(window.location.search);
      const mes = q.get('mes');
      setRota({ mes: mes && /^\d{4}-\d{2}$/.test(mes) ? mes : hoje().slice(0, 7), post: q.get('post'), novo: q.get('novo'), promo: q.get('da_promocao'), ano: q.get('ver') === 'ano' });
    };
    ler();
    const voltou = () => { abriuAqui.current = false; ler(); };
    window.addEventListener('popstate', voltou);
    return () => window.removeEventListener('popstate', voltou);
  }, []);
  const ir = useCallback((novo: Partial<typeof rota>, trocar = false) => {
    setRota((a) => {
      const u = { ...a, ...novo };
      const q = new URLSearchParams();
      if (u.ano) q.set('ver', 'ano');
      for (const k of ['tela', 'legacy', 'view', 'rede', 'tipo', 'st', 'q']) { const v = new URLSearchParams(window.location.search).get(k); if (v) q.set(k, v); }   // redesign: mantém a tela e os filtros
      if (u.mes !== hoje().slice(0, 7)) q.set('mes', u.mes);
      if (u.post) q.set('post', u.post); else if (u.novo) q.set('novo', u.novo); else if (u.promo) q.set('da_promocao', u.promo);
      const destino = `${window.location.pathname}${q.toString() ? `?${q}` : ''}`;
      if (destino !== `${window.location.pathname}${window.location.search}`) window.history[trocar ? 'replaceState' : 'pushState'](null, '', destino);
      return u;
    });
  }, []);
  // 19/11/2026 (José): a tela abre na SEMANA; o mês inteiro abre num modal, se a pessoa quiser.
  const segundaDe = (d: string) => somaDias(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
  const [semana, setSemana] = useState(() => segundaDe(hoje()));
  const [mesAberto, setMesAberto] = useState(false);
  const [podeAprovar, setPodeAprovar] = useState(false);   // Fase 3.5
  const [eu, setEu] = useState<string | null>(null);   // 04/12: id de quem está logado (aprovações)
  const [previaArte, setPreviaArte] = useState<{ url: string | null; carregando: boolean }>({ url: null, carregando: false });   // 04/12: prévia do Editar arte no celular
  const [ajustar, setAjustar] = useState<RedeId | null>(null);   // Fase 3.2: rede com texto próprio aberta
  const [whats, setWhats] = useState<string | null>(null);   // WhatsApp da empresa (link do post)
  const [siteUrl, setSiteUrl] = useState('');
  const [linkPara, setLinkPara] = useState<RedeId | null>(null);   // 'Já postei' pedindo o link do post
  const [linkPost, setLinkPost] = useState('');
  // o mês da tela acompanha a semana (pela quinta-feira, que decide de que mês a semana "é") —
  // é ele que define o que o carregar() busca e as temporadas mostradas
  const irSemana = (seg: string) => { setSemana(seg); ir({ mes: somaDias(seg, 3).slice(0, 7) }, true); };
  const fecharMes = () => { setMesAberto(false); ir({ mes: somaDias(semana, 3).slice(0, 7) }, true); };
  const abrirPost = (p: Post) => { setMesAberto(false); abriuAqui.current = true; ir({ post: p.id, novo: null, promo: null }); window.scrollTo({ top: 0 }); };
  const tema = useRef<DataAgro | null>(null);
  // 02/12/2026: vaga do "Hoje" já abre com a hora e, se for de stories, só com os Stories ligados
  const preset = useRef<{ hora: string; stories: boolean } | null>(null);
  const novoPost = (dia: string, t: DataAgro | null = null, p: { hora: string; stories: boolean } | null = null) => { setMesAberto(false); tema.current = t; preset.current = p; abriuAqui.current = true; ir({ post: null, novo: dia || 'sem-data', promo: null }); window.scrollTo({ top: 0 }); };
  const [abertoHoje, setAbertoHoje] = useState<string | null>(null);
  const [diaVisto, setDiaVisto] = useState(() => hoje());
  // 02/12/2026 (José: "tá aparecendo dois calendários"): o dia por horas é uma vista do calendário (Dia | Semana | Ano)
  const [vistaDia, setVistaDia] = useState(true);   // 02/12/2026: o "Hoje" navega para ontem/amanhã
  const fechar = () => { if (abriuAqui.current) { abriuAqui.current = false; window.history.back(); } else ir({ post: null, novo: null, promo: null }, true); };

  // ---- dados: o mês da tela + os próximos 31 dias (para a conta do "1 mês adiantado")
  const inicioGrade = useMemo(() => { const p = `${rota.mes}-01`; const dow = (new Date(`${p}T12:00:00Z`).getUTCDay() + 6) % 7; return somaDias(p, -dow); }, [rota.mes]);
  const carregar = useCallback(async () => {
    const de = [inicioGrade, hoje()].sort()[0];
    const ate = [somaDias(inicioGrade, 41), somaDias(hoje(), rota.ano ? 400 : 62)].sort()[1];
    const res = await fetchAuth(`/api/marketing/posts?de=${de}&ate=${ate}`);
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) { setErro(j.erro || 'Não consegui carregar o calendário.'); setPosts([]); return; }
    setErro(''); setPosts(j.posts); setIdeias(j.ideias); setContas(j.contas || []); setPodeEditar(!!j.podeEditar);
    setWhats(j.whatsapp || null); setSiteUrl(j.siteUrl || ''); setPodeAprovar(!!j.podeAprovar); setEu(j.eu || null);
  }, [inicioGrade, rota.ano]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(); }, [carregar]);



  // Arrastar um post para outro dia (mantém a hora). Post que já saiu não se arrasta.
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  async function mover(id: string, dia: string) {
    const p = (posts || []).find((x) => x.id === id);
    if (!p?.quando || diaDe(p.quando) === dia || dia < hoje()) return;
    const quando = `${dia}T${horaDe(p.quando)}:00-03:00`;
    setPosts((l) => (l || []).map((x) => (x.id === id ? { ...x, quando: new Date(quando).toISOString() } : x)));   // já mostra no dia novo
    const res = await fetchAuth('/api/marketing/posts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, quando }) });
    const j = await res.json().catch(() => ({}));
    await carregar();   // volta o post para onde ele está de verdade (o carregar limpa o aviso; por isso o aviso vem depois)
    if (!res.ok || !j.ok) setErro(`Não consegui mudar o dia de "${p.titulo}": ${j.erro || 'erro ao gravar'}. Abra o post e mude a data por lá.`);
  }

  // ---- editor segue o endereço
  const chave = rota.post || (rota.novo ? `novo:${rota.novo}` : rota.promo ? `promo:${rota.promo}` : null);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!chave) { setR(null); return; }
    if (r?.chave === chave) return;
    setErroForm('');
    if (rota.post) {
      if (!posts) return;
      const p = [...posts, ...ideias].find((x) => x.id === rota.post);
      if (!p) {
        // post fora do mês carregado: busca direto
        fetchAuth(`/api/marketing/posts?de=2000-01-01&ate=2100-01-01`).then((x) => x.json()).then((j) => {
          const q = (j.posts || []).find((x: Post) => x.id === rota.post);
          if (q) setR(rascunhoDe(q, chave)); else ir({ post: null }, true);
        });
        return;
      }
      setR(rascunhoDe(p, chave));
    } else if (rota.promo) {
      fetchAuth('/api/marketing/promocoes').then((x) => x.json()).then((j) => {
        const p = (j.promocoes || []).find((x: { id: string }) => x.id === rota.promo);
        if (!p) { ir({ promo: null }, true); return; }
        setR({ chave, titulo: p.titulo, legenda: p.legenda || [p.titulo, p.texto].filter(Boolean).join('\n'), redes: (p.redes || []).filter((x: RedeId) => x !== 'site'),
          formato: p.video ? 'reels' : 'feed', midia: { feed: p.arte_feed, vertical: p.arte_vertical, video: p.video }, data: somaDias(hoje(), 1), hora: '09:00', notas: '',
          promocao_id: p.id, status: 'ideia', resultado: {} });
      });
    } else {
      // veio de uma data do agro: já entra com o tema, a ideia e o formato sugeridos
      const t = tema.current; tema.current = null;
      const pr = preset.current; preset.current = null;
      setR({ chave, titulo: t ? t.nome : '', legenda: '', redes: pr?.stories ? [] : [...SOCIAIS], formato: t?.formato || 'feed', midia: pr?.stories ? { stories: 'instagram,facebook' } : {},
        data: rota.novo === 'sem-data' ? '' : rota.novo || '', hora: pr?.hora || '09:00',
        notas: t ? notasDe(t) : '', promocao_id: null, status: 'ideia', resultado: {} });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, posts, ideias]);

  function rascunhoDe(p: Post, k: string): Rascunho {
    return { id: p.id, chave: k, titulo: p.titulo, legenda: p.legenda || '', redes: p.redes || [], formato: p.formato, midia: p.midia || {}, data: p.quando ? diaDe(p.quando) : '',
      hora: p.quando ? horaDe(p.quando) : '09:00', notas: p.notas || '', promocao_id: p.promocao_id, status: p.status, resultado: p.resultado || {},
      etiqueta_tipo: p.etiqueta_tipo ?? null, gente_real: p.gente_real ?? null, maquina: p.maquina ?? null, gancho: p.gancho ?? null, codigo: p.codigo ?? null, contatos: p.contatos,
      textos: p.textos || {}, primeiro_comentario: p.primeiro_comentario ?? null, hashtags: p.hashtags ?? null, titulo_youtube: p.titulo_youtube ?? null,
      aprovado_por: p.aprovado_por ?? null, aprovado_em: p.aprovado_em ?? null, arte: p.arte ?? null, aprovacoes: p.aprovacoes, origem_ref: p.origem_ref ?? null };
  }

  async function chamar(metodo: string, corpo?: unknown, q = '') {
    setSalvando(true); setErroForm('');
    const res = await fetchAuth(`/api/marketing/posts${q}`, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo ? JSON.stringify(corpo) : undefined });
    const j = await res.json().catch(() => ({}));
    setSalvando(false);
    if (!res.ok || !j.ok) { setErroForm(j.erro || 'Não consegui gravar.'); return null; }
    return j;
  }
  function corpoDe(x: Rascunho) {
    return { id: x.id, titulo: x.titulo, legenda: x.legenda, redes: x.redes, formato: x.formato, midia: x.midia, notas: x.notas, promocao_id: x.promocao_id,
      quando: x.data ? `${x.data}T${x.hora || '09:00'}:00-03:00` : null, status: statusDe(x), resultado: x.resultado,
      etiqueta_tipo: x.etiqueta_tipo ?? null, gente_real: x.gente_real ?? null, maquina: x.maquina ?? null, gancho: x.gancho ?? null,
      textos: x.textos || {}, primeiro_comentario: x.primeiro_comentario ?? null, hashtags: x.hashtags ?? null, titulo_youtube: x.titulo_youtube ?? null };
  }
  async function salvar(fecharDepois = true) {
    if (!r) return null;
    if (!r.titulo.trim()) { setErroForm('Escreva do que é o post.'); return null; }
    const j = await chamar(r.id ? 'PATCH' : 'POST', corpoDe(r));
    if (!j) return null;
    carregar();
    if (fecharDepois) fechar();
    else { setR({ ...r, id: j.post.id, aprovacoes: j.post.aprovacoes }); }
    return j.post as Post;
  }
  /** 30/11/2026 (José: "deixa um botão para postar imediatamente"): grava o que está na tela e publica na hora pela
   *  conta da Meta ligada (lib/marketing/redes/publicar.ts). */
  const [postando, setPostando] = useState<RedeId | ChaveStories | null>(null);
  async function postarAgora(rede: RedeId | ChaveStories) {
    if (!r || postando) return;
    const nomeAlvo = rede.endsWith('_stories') ? `Stories do ${REDE[rede.replace('_stories', '') as RedeId].nome}` : REDE[rede as RedeId].nome;
    if (!confirm(`Postar agora no ${nomeAlvo}? Sai na hora, na conta da Nova.`)) return;
    setPostando(rede); setErroForm('');
    try {
      const salvo = await salvar(false);
      if (!salvo) return;
      const res = await fetchAuth('/api/marketing/posts/publicar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: salvo.id, redes: [rede] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setErroForm(j.erro || 'Não consegui postar.'); return; }
      const rs = j.resultado?.[rede];
      if (rs && !rs.ok) setErroForm(`O ${nomeAlvo} recusou: ${rs.erro || 'erro desconhecido'}`);
      setR((x) => (x ? { ...x, id: salvo.id, resultado: j.resultado || x.resultado, status: j.status || x.status } : x));
      carregar();
    } finally { setPostando(null); }
  }
  async function apagar() {
    if (!r?.id || !confirm('Apagar este post do calendário? (O que já saiu nas redes continua lá.)')) return;
    if (await chamar('DELETE', undefined, `?id=${r.id}`)) { carregar(); fechar(); }
  }
  /** 04/12/2026: aprovação nova (painel Aprovação): atualiza o post aberto e o calendário. */
  function mudouAprovacoes(lista: unknown) {
    setR((x) => (x ? { ...x, aprovacoes: lista } : x));
    carregar();
  }
  /** Fase 3.5: aprovar (ou desfazer) post de preço/condição. */
  async function aprovar(sim: boolean) {
    if (!r?.id) return;
    const j = await chamar('PATCH', { id: r.id, aprovar: sim });
    if (j?.post) { setR({ ...r, aprovado_por: j.post.aprovado_por ?? null, aprovado_em: j.post.aprovado_em ?? null }); carregar(); }
  }

  async function marcar(rede: RedeId, ok: boolean, link?: string) {
    if (!r) return;
    const resultado = { ...r.resultado };
    // Fase 3.1: guarda o link do post (com ele dá para puxar as métricas quando a Meta for ligada)
    if (ok) resultado[rede] = { ok: true, manual: true, em: new Date().toISOString(), link: (link || '').startsWith('https://') ? link : null }; else delete resultado[rede];
    setLinkPara(null); setLinkPost('');
    const novo = { ...r, resultado };
    setR(novo);
    if (novo.id) { await chamar('PATCH', corpoDe(novo)); carregar(); }
  }

  /** Abre o "compartilhar" do celular com o arquivo do post (o app do TikTok/YouTube/Insta aparece na lista). */
  async function compartilhar(rede: RedeId) {
    if (!r) return;
    const url = REDE[rede].artes.map((a) => r.midia[a]).find(Boolean);
    if (!url) return;
    const texto = textoDaRede(r, rede);   // Fase 3.2: o texto daquela rede + hashtags
    try { await navigator.clipboard.writeText(texto); setCopiado(rede); } catch { /* sem permissão de copiar */ }
    try {
      const blob = await (await fetch(url)).blob();
      const nome = `nova-tratores-${rede}.${blob.type.includes('mp4') ? 'mp4' : blob.type.includes('quicktime') ? 'mov' : blob.type.includes('png') ? 'png' : 'jpg'}`;
      const arq = new File([blob], nome, { type: blob.type });
      if (navigator.canShare?.({ files: [arq] })) { await navigator.share({ files: [arq], text: texto }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
    } catch { /* cancelou */ }
  }

  // ---- contas e números
  const todos = useMemo(() => [...(posts || [])], [posts]);
  const porDia = useMemo(() => {
    const m = new Map<string, Post[]>();
    // 02/12/2026 (José): rascunho de dia que já passou não aparece (não vai sair mais)
    for (const p of todos) if (p.quando) { const d = diaDe(p.quando); if (p.status === 'ideia' && d < hoje()) continue; m.set(d, [...(m.get(d) || []), p]); }
    return m;
  }, [todos]);
  const prox30 = useMemo(() => Array.from({ length: 30 }, (_, i) => somaDias(hoje(), i)), []);
  const vazios = prox30.filter((d) => !porDia.get(d)?.length);

  // datas do agro importantes (obrigatória e boa) dos próximos 60 dias (as sem post viram o cartão "Próxima data do agro")
  // 07/12/2026 (José): evento criado em Ações já aparece aqui para mandar as fotos; some quando acaba ("já foram")
  const proximasAgro = [
    ...DATAS_AGRO.filter((x) => x.prior >= 2 && (x.ate || x.d) >= hoje() && x.d <= somaDias(hoje(), 60)),
    ...eventos.filter((x) => (x.ate || x.d) >= hoje() && x.d <= somaDias(hoje(), 60)),
  ].sort((a, b) => a.d.localeCompare(b.d));

  // ---------------------------------------------------------------- peças
  /** Ideias da data (arquivo do José, seção 8): o que fazer, o que as marcas fizeram e o que preparar antes. */
  const guia = (x: DataAgro) => {
    const g = guiaDe(x);
    if (!g) return null;
    // 07/12/2026 (José: "cores ruins, muita coisa em pouco espaço"): título pequeno em maiúscula, texto escuro, pontinho, mais respiro
    const lista = (titulo: string, itens: string[]) => itens.length > 0 && (
      <div style={{ display: 'grid', gap: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', color: T2 }}>{titulo}</span>
        {itens.map((t, i) => <span key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: T1, lineHeight: 1.5 }}><span style={{ flex: 'none', width: 5, height: 5, marginTop: 8, borderRadius: 99, background: 'var(--border-strong, #C4C4C8)' }} />{t}</span>)}
      </div>
    );
    return (
      <div style={{ display: 'grid', gap: 14 }}>
        {lista('Ideias para a Nova', g.ideias)}
        {lista('O que as marcas fizeram', g.fizeram)}
        {g.preparar && (
          <div style={{ display: 'grid', gap: 4, padding: '8px 10px', borderRadius: 10, background: 'var(--surface-2, #F6F6F7)' }}>
            <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', color: T2 }}>Preparar antes</span>
            <span style={{ fontSize: 13, color: T1, lineHeight: 1.5 }}>{g.preparar}</span>
          </div>
        )}
      </div>
    );
  };
  const chipAgro = (x: DataAgro, d: string, compacto: boolean) => {
    const cor = COR_PRIOR[x.prior];
    const pode = podeEditar && d >= hoje();
    return (
      <button key={x.nome} type="button" disabled={!pode} title={`${x.nome} (${NOME_PRIOR[x.prior]}): ${x.ideia}`}
        onClick={(e) => { e.stopPropagation(); if (pode) setCriar({ origem: 'data', data: x }); }}
        style={{ display: 'flex', gap: 6, alignItems: 'flex-start', width: '100%', textAlign: 'left', font: 'inherit', cursor: pode ? 'pointer' : 'default', minWidth: 0,
          padding: compacto ? '4px 7px' : '6px 10px', border: `1px solid color-mix(in srgb, ${cor} ${x.prior === 1 ? 20 : 30}%, transparent)`, borderRadius: 8,
          background: `color-mix(in srgb, ${cor} ${x.prior === 1 ? 5 : 9}%, var(--surface))`, color: x.prior === 1 ? T2 : cor, fontSize: compacto ? 12.5 : 13, lineHeight: 1.3 }}>
        <span style={{ flexShrink: 0 }}>{ic('fa-wheat-awn')}</span>
        <span style={{ minWidth: 0, color: x.prior === 1 ? T2 : T1 }}>{x.nome}{x.confirmar ? ' (confirmar)' : ''}</span>
        {!compacto && pode && <span style={{ marginLeft: 'auto', fontSize: 12, whiteSpace: 'nowrap' }}>{ic('fa-plus')} criar post</span>}
      </button>
    );
  };
  // 25/11/2026: o post mostra a miniatura da arte e as logos das redes; dá para arrastar para outro dia
  // 04/12/2026 (José: "coloca selo de aprovação ao lado de cada post"): quantos dos aprovadores já aprovaram.
  // Verde = pode sair; laranja = falta; Chatwoot = não precisa. Sem a coluna (SQL não rodou) ou já publicado: sem selo.
  const seloAprov = (p: Post, so = false) => {
    if (p.aprovacoes === undefined || ['publicado', 'parcial'].includes(p.status)) return null;
    // 07/12/2026: o selo do Chatwoot olha a ORIGEM do post (com a aprovação desligada, dispensaAprovacao vale para todos)
    const chat = String(p.origem_ref || '').startsWith('chatwoot:');
    const livre = !chat && aprovacaoDesligada();
    const quem = quemAprovou(p.aprovacoes);
    const ok = chat || livre || quem.length >= MIN_APROVACOES;
    const cor = ok ? BOM : ATENCAO;
    const texto = chat ? 'Veio do Chatwoot' : livre ? 'Aprovação desligada' : ok ? `Aprovado ${quem.length}/${MIN_APROVACOES}` : `${quem.length}/${MIN_APROVACOES} aprovações`;
    const dica = chat ? 'Pedido pelo Chatwoot: não precisa de aprovação' : livre ? `Aprovação desligada até ${APROVACAO_DESLIGADA_ATE.split('-').reverse().slice(0, 2).join('/')}: sai no horário sem esperar ninguém` : quem.length ? `Aprovado por ${quem.map((a) => a.nome).join(', ')}` : 'Ninguém aprovou ainda';
    const icone = chat ? 'fa-comment-dots' : livre ? 'fa-lock-open' : ok ? 'fa-circle-check' : 'fa-user-clock';
    if (so) return <span key="aprov" title={dica} aria-label={`${texto}. ${dica}`} style={{ color: cor, display: 'inline-flex' }}>{ic(icone)}</span>;
    return (
      <span key="aprov" title={dica} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 11.5, fontWeight: 500, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap',
        color: cor, background: `color-mix(in srgb, ${cor} 11%, transparent)` }}>{ic(icone)}{texto}</span>
    );
  };
  const chipPost = (p: Post, compacto: boolean) => {
    const s = situacaoPost(p);
    // 03/12/2026 (guia do Conteúdo, Fase 1): todo post que não está Pronto diz o que falta
    const falta = oQueFalta(p, etiquetasFaltando(p));
    const arte = [p.midia?.feed, p.midia?.vertical, p.midia?.site, p.midia?.video].find(Boolean) || null;
    const arrasta = podeEditar && !!p.quando && !['publicado', 'parcial'].includes(p.status);
    const lado = 44;
    const miniatura = (estilo: React.CSSProperties) => (
      <span style={{ overflow: 'hidden', display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${s.cor} 14%, transparent)`, color: s.cor, ...estilo }}>
        {arte && !ehVideo(arte)
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={arte} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', display: 'block' }} />
          : <span style={{ display: 'grid', gap: 4, placeItems: 'center', fontSize: 12 }}>{ic(arte ? 'fa-film' : 'fa-image')}{!compacto && !arte && 'sem arte'}</span>}
      </span>
    );
    // etiqueta da situação: o que falta manda (falta arte), senão a situação do post
    const etiqueta = { cor: s.cor, icone: s.icone, nome: s.nome };
    const pilula = (
      <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center', fontSize: 11.5, fontWeight: 500, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap',
        color: etiqueta.cor, background: `color-mix(in srgb, ${etiqueta.cor} 12%, transparent)` }}>{ic(etiqueta.icone)}{etiqueta.nome}</span>
    );
    const comum = {
      type: 'button' as const, className: 'cal-chip np-sobe', draggable: arrasta,
      onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.effectAllowed = 'move'; setArrastando(p.id); },
      onDragEnd: () => { setArrastando(null); setAlvo(null); },
      onClick: (e: React.MouseEvent) => { e.stopPropagation(); abrirPost(p); },
      title: `${p.titulo} · ${etiqueta.nome}${falta.length ? ` · Falta: ${falta.join(', ')}` : ''}${arrasta ? ' · arraste para mudar o dia' : ''}`,
    };
    const base: React.CSSProperties = { width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer', minWidth: 0, color: T1, opacity: arrastando === p.id ? 0.4 : 1,
      border: `1px solid color-mix(in srgb, ${etiqueta.cor} 30%, var(--border))`, background: 'var(--surface)', boxShadow: '0 1px 3px rgba(17, 17, 19, .06)' };
    // mês (compacto): uma linha com a miniatura ao lado
    if (compacto) return (
      <button key={p.id} {...comum} style={{ ...base, display: 'grid', gridTemplateColumns: `${lado}px minmax(0, 1fr)`, gap: 8, alignItems: 'center', padding: 4, paddingRight: 8, borderRadius: 10, borderLeft: `3px solid ${etiqueta.cor}` }}>
        {miniatura({ width: lado, height: lado, borderRadius: 7 })}
        <span style={{ display: 'grid', gap: 3, minWidth: 0 }}>
          <span style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: 11.5, color: etiqueta.cor, minWidth: 0 }}>
            {ic(etiqueta.icone)}<span style={{ color: T2 }}>{p.quando ? horaDe(p.quando) : 'sem data'}</span>{seloAprov(p, true)}
            <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 2 }}>{p.redes.map((id) => <LogoRede key={id} id={id} tam={14} />)}</span>
          </span>
          <span style={{ fontSize: 12.5, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.titulo}</span>
        </span>
      </button>
    );
    // semana: cartão em pé, arte grande em cima
    return (
      <button key={p.id} {...comum} style={{ ...base, display: 'grid', gap: 0, padding: 0, borderRadius: 12, overflow: 'hidden' }}>
        {miniatura({ width: '100%', height: 130 })}
        <span style={{ display: 'grid', gap: 6, padding: '8px 10px 10px', minWidth: 0 }}>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {pilula}{seloAprov(p)}
            <span style={{ fontSize: 12.5, color: T2, marginLeft: 'auto' }}>{ic('fa-clock')} {p.quando ? horaDe(p.quando) : 'sem data'}</span>
          </span>
          <span style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.titulo}</span>
          {falta.length > 0 && <span style={{ fontSize: 12, color: ATENCAO, lineHeight: 1.3 }}>{ic('fa-triangle-exclamation')} Falta: {falta.join(', ')}</span>}
          <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>{p.redes.map((id) => <LogoRede key={id} id={id} tam={18} />)}</span>
        </span>
      </button>
    );
  };

  /** Sem argumento: o mês da tela. Com a segunda-feira: só aquela semana, com os dias mais altos. */
  function grade7(seg?: string) {
    const dias = seg
      ? Array.from({ length: 7 }, (_, i) => somaDias(seg, i))
      : Array.from({ length: 42 }, (_, i) => somaDias(inicioGrade, i));
    const h = hoje();
    // só o mês da tela: dias de outro mês viram espaço vazio e a última semana sem dia do mês sai
    const ultimo = dias.map((d) => d.startsWith(rota.mes)).lastIndexOf(true);
    const visiveis = seg ? dias : dias.slice(0, Math.ceil((ultimo + 1) / 7) * 7);
    // grade de calendário de parede: linhas finas entre os dias (o fundo do quadro aparece no vão de 1px)
    const LINHA = 'color-mix(in srgb, var(--portal-text, var(--nt-texto, #2B1D17)) 16%, transparent)';
    const FUNDO = 'var(--portal-bg-secondary, #ffffff)';
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1, background: LINHA, border: `1px solid ${LINHA}`, borderRadius: 14, overflow: 'hidden' }}>
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => <span key={d} style={{ fontSize: 13, color: T2, padding: '8px 10px', background: 'color-mix(in srgb, var(--portal-text, var(--nt-texto, #2B1D17)) 5%, var(--portal-bg, var(--nt-superficie-2, #F5EEE6)))' }}>{d}</span>)}
        {visiveis.map((d) => {
          if (!seg && !d.startsWith(rota.mes)) return <div key={d} style={{ background: 'color-mix(in srgb, var(--portal-text, var(--nt-texto, #2B1D17)) 3%, var(--portal-bg, var(--nt-superficie-2, #F5EEE6)))' }} />;
          const lista = porDia.get(d) || [];
          const passado = d < h;
          const vazioFuturo = !lista.length && !passado && d <= prox30[29];
          const fimDeSemana = [5, 6].includes(visiveis.indexOf(d) % 7);
          const pode = podeEditar && !passado;
          return (
            <div key={d} onClick={() => pode && novoPost(d)}
              className={`cal-dia${pode ? ' cal-pode' : ''}${alvo === d ? ' cal-alvo' : ''}`}
              onDragOver={(e) => { if (!pode || !arrastando) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (alvo !== d) setAlvo(d); }}
              onDragLeave={() => { if (alvo === d) setAlvo(null); }}
              onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); setAlvo(null); setArrastando(null); if (pode && id) mover(id, d); }}
              style={{ minHeight: seg ? 260 : 118, padding: '8px 10px', display: 'grid', alignContent: 'start', gap: 6, cursor: pode ? 'pointer' : 'default', minWidth: 0,
                boxShadow: d === h ? 'inset 0 0 0 2px var(--nt-atencao, #B7791F)' : 'none',
                background: passado ? 'color-mix(in srgb, var(--portal-text, var(--nt-texto, #2B1D17)) 3%, var(--portal-bg, var(--nt-superficie-2, #F5EEE6)))' : fimDeSemana ? 'color-mix(in srgb, var(--portal-text, var(--nt-texto, #2B1D17)) 1.5%, ' + FUNDO + ')' : FUNDO }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {d === h
                  ? <span className="cal-hoje" style={{ minWidth: 28, height: 28, padding: '0 6px', borderRadius: 999, display: 'grid', placeItems: 'center', background: ATENCAO, color: '#FFFFFF', fontSize: 14, fontWeight: 500 }}>{Number(d.slice(8))}</span>
                  : <span style={{ fontSize: 15, fontWeight: 500, color: passado ? T3 : T1 }}>{Number(d.slice(8))}{seg && d.slice(8) === '01' ? ` ${nomeDia(d, { month: 'short' })}` : ''}</span>}
                {d === h && <span style={{ fontSize: 12.5, color: T1, fontWeight: 600 }}>hoje</span>}
                {vazioFuturo && <span style={{ marginLeft: 'auto', width: 7, height: 7, borderRadius: 99, background: 'color-mix(in srgb, var(--nt-atencao, #B7791F) 55%, transparent)' }} title="Dia sem post" />}
              </span>
              <div style={{ display: 'grid', gap: 6, opacity: passado ? 0.75 : 1 }}>
                {datasDoDia(d).map((x) => chipAgro(x, d, true))}
                {lista.map((p) => chipPost(p, true))}
              </div>
              {pode && (
                <span className="cal-mais" style={{ fontSize: 12.5, color: ATENCAO, display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center', padding: '6px 0', borderRadius: 8, border: '1px dashed color-mix(in srgb, var(--nt-atencao, #B7791F) 50%, transparent)' }}>
                  {ic('fa-plus')}criar post
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  /** Os próximos 12 meses lado a lado: dia com post fica verde, data do agro ganha anel colorido. Tocar no mês abre ele. */
  function anoTodo() {
    const h = hoje();
    const meses = Array.from({ length: 12 }, (_, i) => { const x = new Date(`${h.slice(0, 7)}-15T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + i); return x.toISOString().slice(0, 7); });
    return (
      <div style={grade(260)}>
        {meses.map((m) => {
          const ini = `${m}-01`;
          const dow = (new Date(`${ini}T12:00:00Z`).getUTCDay() + 6) % 7;
          const dias = Array.from({ length: 31 }, (_, i) => somaDias(ini, i)).filter((d) => d.startsWith(m));
          const nPosts = dias.reduce((s, d) => s + (porDia.get(d)?.length || 0), 0);
          const datas = DATAS_AGRO.filter((x) => x.prior >= 2 && x.d.startsWith(m));
          const temp = temporadasDoMes(m);
          return (
            <section key={m} onClick={() => { ir({ mes: m, ano: false }); setMesAberto(true); }} style={{ ...cartaoNP, display: 'grid', gap: 10, alignContent: 'start', cursor: 'pointer' }}>
              <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 16, textTransform: 'capitalize', color: T1, fontWeight: m === h.slice(0, 7) ? 600 : 400 }}>{nomeMes(m)}</span>
                <span style={{ marginLeft: 'auto', fontSize: 12.5, color: nPosts ? BOM : T3 }}>{nPosts ? `${nPosts} post${nPosts > 1 ? 's' : ''}` : 'sem posts'}</span>
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
                {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, i) => <span key={i} style={{ fontSize: 10.5, color: T3, textAlign: 'center' }}>{x}</span>)}
                {Array.from({ length: dow }, (_, i) => <span key={`v${i}`} />)}
                {dias.map((d) => {
                  const tem = !!porDia.get(d)?.length;
                  const ag = datasDoDia(d).filter((x) => x.prior >= 2).sort((a, b) => b.prior - a.prior)[0];
                  return (
                    <span key={d} title={[ag?.nome, tem ? 'tem post' : ''].filter(Boolean).join(' · ') || undefined}
                      style={{ fontSize: 11.5, textAlign: 'center', lineHeight: '22px', borderRadius: 999,
                        background: tem ? BOM : 'transparent', color: tem ? '#FFFFFF' : d < h ? T3 : T1,
                        boxShadow: ag ? `inset 0 0 0 2px ${COR_PRIOR[ag.prior]}` : d === h ? 'inset 0 0 0 1px var(--nt-atencao, #B7791F)' : 'none' }}>
                      {Number(d.slice(8))}
                    </span>
                  );
                })}
              </div>
              {(datas.length > 0 || temp.length > 0) && (
                <div style={{ display: 'grid', gap: 4, fontSize: 12.5 }}>
                  {datas.map((x) => (
                    <span key={x.d + x.nome} style={{ display: 'flex', gap: 6, color: T2 }}>
                      <span style={{ color: COR_PRIOR[x.prior], minWidth: 22 }}>{x.d.slice(8)}</span>
                      <span>{x.nome}{porDia.get(x.d)?.length ? <span style={{ color: BOM }}> {ic('fa-check')}</span> : ''}</span>
                    </span>
                  ))}
                  {temp.map((t) => <span key={t.nome} style={{ color: COR_PRIOR[t.prior] }}>{ic('fa-seedling')} {t.nome}</span>)}
                </div>
              )}
            </section>
          );
        })}
      </div>
    );
  }

  function agenda() {
    const dias = Array.from({ length: 31 }, (_, i) => somaDias(`${rota.mes}-01`, i)).filter((d) => d.startsWith(rota.mes));
    const h = hoje();
    return (
      <div style={{ display: 'grid', gap: 8 }}>
        {dias.map((d) => {
          const lista = porDia.get(d) || [];
          const vazioFuturo = !lista.length && d >= h && d <= prox30[29];
          const agro = datasDoDia(d);
          if (!lista.length && !vazioFuturo && !agro.length) return null;
          return (
            <div key={d} style={{ display: 'grid', gridTemplateColumns: '54px 1fr', gap: 10, alignItems: 'start' }}>
              <span style={{ display: 'grid', justifyItems: 'center', padding: '6px 0', borderRadius: 10, background: d === h ? ATENCAO : 'var(--surface)', color: d === h ? '#FFFFFF' : T1, border: '1px solid var(--border)' }}>
                <span style={{ fontSize: 18 }}>{Number(d.slice(8))}</span>
                <span style={{ fontSize: 11, opacity: 0.8 }}>{nomeDia(d, { weekday: 'short' }).replace('.', '')}</span>
              </span>
              <span style={{ display: 'grid', gap: 6 }}>
                {agro.map((x) => chipAgro(x, d, false))}
                {lista.map((p) => chipPost(p, false))}
                {vazioFuturo && !agro.length && (
                  <button type="button" disabled={!podeEditar} onClick={() => novoPost(d)}
                    style={{ ...bt(NEUTRO), borderStyle: 'dashed', justifyContent: 'flex-start' }}>{ic('fa-plus')}Dia sem post: criar</button>
                )}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  function editor() {
    if (!r) return null;
    const s = situacaoPost({ status: statusDe(r), quando: r.data || null });
    const f = faltas(r.redes, r.midia);
    const conta = (id: RedeId) => contas.find((c) => c.rede === id);
    return (
      <div style={{ display: 'grid', gap: 14 }}>
        <Voltar para="Calendário" atual={r.id ? r.titulo || 'Post' : 'Novo post'} onClick={fechar}
          direita={<span style={{ fontSize: 12.5, padding: '4px 10px', borderRadius: 999, color: s.cor, background: `color-mix(in srgb, ${s.cor} 11%, transparent)` }}>{ic(s.icone)} {s.nome}</span>} />

        {/* 27/11/2026 (José: "deixa as legendas do lado direito"): esquerda = arte; direita = texto, dia e postar */}
        <div style={{ display: 'grid', gap: 14, alignItems: 'start', gridTemplateColumns: duasColunas ? 'minmax(0, 1.15fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
        {/* 27/11/2026: ideia criada pelo radar ("Fazer a nossa versão") traz o post do concorrente como referência */}
        {(r.midia as Record<string, string | null | undefined>).referencia && (
          <Secao icone="fa-binoculars" titulo="Referência × nossa versão" sub="O post do concorrente que inspirou a ideia e a arte que a IA fez. Toque numa delas para comparar em tamanho grande">
            {/* 30/11/2026 (José: "consigo expandir para ver a referência e o que a IA gerou e comparar as duas") */}
            <CompararVersao referencia={(r.midia as Record<string, string>).referencia} nossa={(r.midia as Record<string, string | null | undefined>).feed || null}
              link={(r.notas.match(/https:\/\/www\.instagram\.com\/\S+/) || [])[0] || null} />
            {/* 30/11/2026: a IA faz a nossa versão (arte com Mahindra) em segundo plano; avisa quando ficar pronta */}
            {r.id && !(r.midia as Record<string, string | null | undefined>).feed && <EsperaVersao id={r.id} />}
          </Secao>
        )}

        {/* 04/12/2026 (José: "mostra só a arte no celular lá na esquerda"): o celular é a única prévia; a edição da arte desenha nele */}
        <Secao icone="fa-mobile-screen" cor="var(--nt-texto, #2B1D17)" titulo="Como vai aparecer" sub={previaArte.carregando ? 'Desenhando a prévia…' : previaArte.url ? 'Prévia da arte editada, ainda não guardada' : 'O post como sai no celular. Muda na hora enquanto você escreve'}>
          <div style={{ opacity: previaArte.carregando ? 0.6 : 1, transition: 'opacity .2s' }}>
          <PreviaCelular midia={previaArte.url ? { ...r.midia, feed: previaArte.url } : r.midia} texto={textoDaRede(r, r.redes.includes("instagram") ? "instagram" : r.redes[0] || "instagram")} redes={r.redes}
            nome={conta("instagram")?.nome || "novatratores"}
            quando={r.data ? nomeDia(r.data, { day: "numeric", month: "long" }) : "Agora"} />
          </div>
        </Secao>

        <Secao icone="fa-share-nodes" titulo="Onde vai sair" sub="Toque para ligar ou desligar cada rede. Pode ser uma só ou todas">
          <EscolherRedes so={SOCIAIS} valor={r.redes} onChange={(v) => setR({ ...r, redes: v })} />
          {/* 01/12/2026 (José: "escolher Stories e Feed junto"): Stories usam a arte em pé, sem texto */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
            <span style={{ fontSize: 13, color: T2, minWidth: 60 }}>Stories:</span>
            {STORIES.map((s: RedeStories) => {
              const lista = storiesDe(r.midia), on = lista.includes(s), cor = REDE[s].cor;
              return (
                <button key={s} type="button" aria-pressed={on}
                  onClick={() => setR({ ...r, midia: { ...r.midia, stories: (on ? lista.filter((x) => x !== s) : [...lista, s]).join(',') || null } })}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '7px 14px', borderRadius: 999, font: 'inherit', fontSize: 14, cursor: 'pointer',
                    border: `1px solid ${on ? cor : 'var(--border)'}`, background: on ? `color-mix(in srgb, ${cor} 10%, var(--surface))` : 'var(--surface)', color: on ? T1 : T3 }}>
                  <i className={REDE[s].icone} style={{ color: on ? cor : T3 }} />
                  Stories do {REDE[s].nome}
                  {on && <i className="fa-solid fa-check" style={{ fontWeight: 900, fontSize: 11, color: cor }} />}
                </button>
              );
            })}
          </div>
        </Secao>

        {/* 26/11/2026: post do robô vem em camadas (cena + texto + cor) e dá para editar aqui */}
        {r.id && r.arte?.cena && (
          <Secao icone="fa-layer-group" titulo="Editar arte" sub="Mude o texto, as cores ou a posição. A prévia aparece em 1 segundo, sem custo">
            <EditarArte key={r.id} postId={r.id} arte={r.arte} atual={r.midia.feed || undefined} podeEditar={podeEditar} semImagem onPrevia={setPreviaArte}
              onSalvo={(pecas, arte) => { setR((x) => (x ? { ...x, midia: { ...x.midia, feed: pecas.feed, vertical: pecas.vertical, ...(pecas.video ? { video: pecas.video } : {}) }, arte } : x)); carregar(); }} />
          </Secao>
        )}

        {/* 04/12/2026: nota e dicas do diretor de arte (lib/marketing/robo/diretorArte.ts) */}
        {r.id && r.arte?.cena && <RevisaoDesigner postId={r.id} revisao={r.arte.revisao} podeEditar={podeEditar} onMudou={(arte) => { setR((x) => (x ? { ...x, arte } : x)); carregar(); }} />}

        <Secao icone="fa-images" titulo="Artes" sub="Cada rede usa um tamanho. Os ícones mostram quem usa cada arte">
          <ArtesDasRedes semSite redes={r.redes} midia={r.midia} pasta="posts" onTroca={(a: Arte, u) => setR({ ...r, midia: { ...r.midia, [a]: u } })} />
        </Secao>

        {/* Fase 4 (23/11/2026): etiquetas de seleção rápida — obrigatórias para o post sair; é com elas que
            depois dá para ver "que tipo de post traz contato" */}
        <Secao icone="fa-tags" titulo="Etiquetas" sub="Obrigatórias para o post sair. Servem para descobrir que tipo de post traz cliente">
          {([
            ['Tipo do post', TIPOS_POST, r.etiqueta_tipo, (v: string) => setR({ ...r, etiqueta_tipo: v })],
            ['Formato', FORMATOS_POST, r.formato, (v: string) => setR({ ...r, formato: v })],
            ['Gancho (o começo do post)', GANCHOS, r.gancho, (v: string) => setR({ ...r, gancho: v })],
          ] as const).map(([rot, ops, val, muda]) => (
            <Campo key={rot} rotulo={rot}>
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ops.map((o) => (
                  <button key={o.id} type="button" onClick={() => muda(o.id)}
                    style={{ ...bt(val === o.id ? MARCA : NEUTRO, val === o.id), minHeight: 36, fontSize: 13 }}>{o.label}</button>
                ))}
              </span>
            </Campo>
          ))}
          <div style={grade(220)}>
            <Campo rotulo="Tem gente real? (cliente, técnico, operador)">
              <span style={{ display: 'flex', gap: 6 }}>
                {([[true, 'Sim'], [false, 'Não']] as const).map(([v, t]) => (
                  <button key={t} type="button" onClick={() => setR({ ...r, gente_real: v })} style={{ ...bt(r.gente_real === v ? MARCA : NEUTRO, r.gente_real === v), minHeight: 36 }}>{t}</button>
                ))}
              </span>
            </Campo>
            <Campo rotulo="Máquina (opcional)" ajuda="Ex.: Mahindra 6075. Também vira o começo do código do post.">
              <input style={campoNP} maxLength={120} value={r.maquina || ''} onChange={(e) => setR({ ...r, maquina: e.target.value })} />
            </Campo>
          </div>
        </Secao>

        {/* Fase 4.3: código do post + links que contam quem veio dele */}
        {r.codigo && (
          <Secao icone="fa-link" cor="var(--nt-bom, #2E7D4F)" titulo={`Código do post: ${r.codigo}${typeof r.contatos === "number" ? ` · ${r.contatos} ${r.contatos === 1 ? "contato" : "contatos"} pelo WhatsApp` : ""}`} sub="Use estes links no post: quem chamar por eles conta como contato deste post">
            {(() => {
              const zap = whats ? linkWhatsDoPost(whats, r.codigo!, r.titulo) : null;
              const site = siteUrl ? linkSiteDoPost(siteUrl, r.redes[0] || 'instagram', r.codigo!) : null;
              const linha = (rot: string, url: string | null, falta: string) => (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, color: T2, minWidth: 120 }}>{rot}</span>
                  {url ? <>
                    <code style={{ flex: '1 1 240px', fontSize: 12, padding: '6px 8px', borderRadius: 8, background: 'var(--surface-2, rgba(100,116,139,.08))', overflowWrap: 'anywhere' }}>{url}</code>
                    <button type="button" style={bt(BOM)} onClick={() => navigator.clipboard.writeText(url).catch(() => {})}>{ic('fa-copy')}Copiar</button>
                  </> : <span style={{ fontSize: 12.5, color: T3 }}>{falta}</span>}
                </div>
              );
              return <div style={{ display: 'grid', gap: 8 }}>
                {linha('WhatsApp', zap, 'Falta o WhatsApp da empresa em Textos do site.')}
                {linha(`Site (${r.redes[0] ? REDE[r.redes[0]].nome : 'Instagram'})`, site, 'Endereço do site não configurado.')}
                <span style={{ fontSize: 12, color: T3 }}>No texto do post: “Chama no WhatsApp e fala o código {r.codigo}”. O link do site leva a etiqueta do post para a tela Acessos.</span>
              </div>;
            })()}
          </Secao>
        )}

        </div>

        <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
        {/* 27/11/2026 (José: "antes de agendar, a pessoa vê o post no formato de feed do celular, não num formulário") */}
        {/* 30/11/2026 (José: "o bloco de quando sai fica lá em cima, em cima do texto") */}
        <Secao icone="fa-calendar-days" titulo="Quando sai" sub={r.id && r.data && r.status === 'ideia'
          ? 'Dia sugerido: o primeiro livre no calendário. Já está guardado como rascunho nesse dia; mude se quiser'
          : 'Sem data, fica guardado em Ideias'}>
          <div style={grade(180)}>
            <Campo rotulo="Dia"><input type="date" style={campoNP} value={r.data} onChange={(e) => setR({ ...r, data: e.target.value })} /></Campo>
            <Campo rotulo="Hora" ajuda="Melhores horários no agro: 7h, 12h e 19h."><input type="time" style={campoNP} value={r.hora} onChange={(e) => setR({ ...r, hora: e.target.value })} /></Campo>
          </div>
        </Secao>
        <Secao icone="fa-pen-to-square" titulo="Texto" sub="Do que é o post e o texto que vai junto da arte">
          <Campo rotulo="Do que é (aparece no calendário)" ajuda="Ex.: “Komander K60 pronta entrega”, “Dica de manutenção do 6075”.">
            <input style={campoNP} maxLength={120} value={r.titulo} onChange={(e) => setR({ ...r, titulo: e.target.value })} />
          </Campo>
          <Campo rotulo="Texto do post" ajuda="O mesmo texto vai para todas as redes escolhidas. O contador fica vermelho quando passa do limite da rede.">
            <LegendaRedes valor={r.legenda} onChange={(v) => setR({ ...r, legenda: v })} redes={r.redes} />
          </Campo>
          {/* Fase 3.2 (23/11/2026): texto único é o padrão; cada rede pode ter o seu */}
          {r.redes.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12.5, color: T3 }}>Ajustar o texto para uma rede:</span>
              {r.redes.map((id) => (
                <button key={id} type="button" onClick={() => setAjustar(ajustar === id ? null : id)}
                  style={{ ...bt(r.textos?.[id] ? REDE[id].cor : NEUTRO, ajustar === id), minHeight: 32, fontSize: 12.5 }}>
                  <IconeRede id={id} tam={13} /> {REDE[id].nome}{r.textos?.[id] ? ' · ajustado' : ''}
                </button>
              ))}
            </div>
          )}
          {ajustar && r.redes.includes(ajustar) && (
            <Campo rotulo={`Texto só para o ${REDE[ajustar].nome}`} ajuda="Vazio = usa o texto de cima.">
              <textarea style={{ ...campoNP, minHeight: 90, resize: 'vertical' }} maxLength={5000} value={r.textos?.[ajustar] || ''}
                placeholder={r.legenda} onChange={(e) => setR({ ...r, textos: { ...(r.textos || {}), [ajustar]: e.target.value } })} />
            </Campo>
          )}
          <div style={grade(260)}>
            <Campo rotulo="Hashtags" ajuda="Vão no fim do texto, em todas as redes. Ex.: #mahindra #agro #piraju">
              <input style={campoNP} maxLength={500} value={r.hashtags || ''} onChange={(e) => setR({ ...r, hashtags: e.target.value })} />
            </Campo>
            {r.redes.includes('youtube') && (
              <Campo rotulo="Título no YouTube" ajuda="Até 100 letras. Sem ele, o YouTube usa o começo do texto.">
                <input style={campoNP} maxLength={100} value={r.titulo_youtube || ''} onChange={(e) => setR({ ...r, titulo_youtube: e.target.value })} />
              </Campo>
            )}
          </div>
          <Campo rotulo="Primeiro comentário (opcional)" ajuda="Postar logo depois, como comentário: link, mais hashtags ou o WhatsApp.">
            <textarea style={{ ...campoNP, minHeight: 54, resize: 'vertical' }} maxLength={2200} value={r.primeiro_comentario || ''} onChange={(e) => setR({ ...r, primeiro_comentario: e.target.value })} />
          </Campo>
          <Campo rotulo="Anotações (não vai para as redes)" ajuda="Ideia do post, quem gravar, material que falta.">
            <textarea style={{ ...campoNP, minHeight: 64, resize: 'vertical' }} maxLength={1000} value={r.notas} onChange={(e) => setR({ ...r, notas: e.target.value })} />
          </Campo>
          {r.data && datasDoDia(r.data).map((x) => (
            <div key={x.d + x.nome} style={{ display: 'grid', gap: 2, padding: '10px 12px', borderRadius: 12, background: `color-mix(in srgb, ${COR_PRIOR[x.prior]} 8%, var(--surface))`, border: `1px solid color-mix(in srgb, ${COR_PRIOR[x.prior]} 25%, transparent)` }}>
              <span style={{ fontSize: 13, color: COR_PRIOR[x.prior] }}>{ic('fa-wheat-awn')} {x.nome} · {NOME_PRIOR[x.prior]}{x.confirmar ? ' · confirmar a data' : ''}</span>
              <span style={{ fontSize: 13, color: T2 }}>{x.ideia}</span>
              {guia(x)}
            </div>
          ))}
          <span style={{ fontSize: 12, color: T3 }}>Regra de ouro: mostrar gente real da região (cliente, técnico, operador). Sem material próprio, melhor não postar card genérico. Post de venda termina com o WhatsApp.</span>
        </Secao>

        {/* 04/12/2026: aprovação por mais de uma pessoa, para todo post gravado */}
        {r.id && <Aprovacoes postId={r.id} aprovacoes={r.aprovacoes} eu={eu} onMudou={mudouAprovacoes} doChat={String(r.origem_ref || '').startsWith('chatwoot:')} />}

        {r.redes.length > 0 && (
          <Secao icone="fa-paper-plane" cor="var(--nt-bom, #2E7D4F)" titulo="Postar" sub="Por enquanto pelo celular em 1 toque. Instagram e Facebook vão sair sozinhos quando a conta for ligada">
            <div style={{ display: 'grid', gap: 8 }}>
              {/* Fase 3.5: post de preço/condição só sai depois de aprovado */}
              {r.etiqueta_tipo === 'promocao' && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px', borderRadius: 12,
                  background: r.aprovado_em ? 'color-mix(in srgb, var(--nt-bom, #2E7D4F) 8%, var(--surface))' : 'color-mix(in srgb, var(--nt-atencao, #B7791F) 10%, var(--surface))' }}>
                  <span style={{ flex: '1 1 240px', fontSize: 13.5 }}>
                    {r.aprovado_em
                      ? <>{ic('fa-circle-check')} Aprovado por {r.aprovado_por} em {new Date(r.aprovado_em).toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</>
                      : <>{ic('fa-hourglass-half')} <b style={{ fontWeight: 500 }}>Aguardando aprovação</b>: post de preço ou condição só sai depois de alguém aprovar.{!r.id && ' Grave o post primeiro.'}</>}
                  </span>
                  {podeAprovar && r.id && (r.aprovado_em
                    ? <button type="button" style={bt(NEUTRO)} onClick={() => aprovar(false)}>Desfazer aprovação</button>
                    : <button type="button" style={bt(BOM, true)} onClick={() => aprovar(true)}>{ic('fa-check')}Aprovar</button>)}
                </div>
              )}
              {r.primeiro_comentario && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
                  <span style={{ color: T2 }}>Depois de postar, cole o primeiro comentário:</span>
                  <button type="button" style={bt(NEUTRO)} onClick={() => navigator.clipboard.writeText(r.primeiro_comentario || '').catch(() => {})}>{ic('fa-copy')}Copiar comentário</button>
                </div>
              )}
              {/* 27/11/2026 (José: "melhora os botões de postar"): um cartão por rede, com 1 botão grande e o passo a passo */}
              {r.redes.map((id) => {
                const rs = r.resultado[id];
                const espera = (r.etiqueta_tipo === 'promocao' && !r.aprovado_em) || (r.aprovacoes !== undefined && faltamDoPost(r) > 0);
                // sem arte, ou post de preço ainda não aprovado: não dá para marcar que saiu
                const semArte = f.some((x) => x.rede === id) || espera;
                const sozinho = REDE[id].envio === 'automatico' && !!conta(id);
                const cor = REDE[id].cor;
                const quando = (iso?: string) => new Date(iso || '').toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                // 30/11/2026: "Sai sozinho" agora é de verdade (agendador 'marketing-postar-agendados') + botão "Postar agora"
                const [rotulo, corRot] = rs?.ok ? ['Postado', BOM] : semArte ? [espera ? 'Espera aprovação' : 'Falta a arte', ATENCAO] : rs?.erro ? ['Deu erro', ATENCAO] : sozinho ? ['Sai sozinho', AZUL] : ['Pronto para postar', cor];
                return (
                  <div key={id} style={{ display: 'grid', gap: 10, padding: '12px 14px', borderRadius: 14,
                    border: `1px solid ${rs?.ok ? 'color-mix(in srgb, var(--nt-bom, #2E7D4F) 35%, var(--border))' : 'var(--border)'}`,
                    background: rs?.ok ? 'color-mix(in srgb, var(--nt-bom, #2E7D4F) 6%, var(--surface))' : 'var(--surface)' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <IconeRede id={id} tam={22} />
                      <span style={{ fontSize: 15, fontWeight: 500, flex: 1, minWidth: 0 }}>{REDE[id].nome}</span>
                      <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, color: corRot, background: `color-mix(in srgb, ${corRot} 11%, transparent)`, whiteSpace: 'nowrap' }}>{rotulo}</span>
                    </div>
                    {rs?.ok ? (
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, color: BOM, flex: '1 1 180px' }}>{ic('fa-circle-check')} Saiu {rs.manual ? 'pelo celular' : 'sozinho'} em {quando(rs.em)}</span>
                        {rs.link
                          ? <a href={rs.link} target="_blank" rel="noreferrer" style={{ ...bt(BOM), minHeight: 36 }}>{ic('fa-arrow-up-right-from-square')}Ver o post</a>
                          : <span style={{ fontSize: 12, color: ATENCAO }}>sem link</span>}
                        {podeEditar && <button type="button" style={{ ...bt(NEUTRO), minHeight: 36 }} onClick={() => marcar(id, false)}>{ic('fa-rotate-left')}Desmarcar</button>}
                      </div>
                    ) : semArte ? (
                      <span style={{ fontSize: 13, color: ATENCAO }}>
                        {ic('fa-circle-exclamation')} {espera ? 'Post de preço: alguém precisa aprovar (logo acima) antes de postar.' : 'Falta a arte desta rede. Coloque na parte Artes.'}
                      </span>
                    ) : (
                      <>
                        {sozinho && podeEditar && (
                          <button type="button" disabled={!!postando} onClick={() => postarAgora(id)}
                            style={{ ...bt(cor, true), minHeight: 48, fontSize: 15, width: '100%', justifyContent: 'center' }}>
                            {ic(postando === id ? 'fa-spinner fa-spin' : 'fa-bolt')}{postando === id ? 'Postando…' : `Postar agora no ${REDE[id].nome}`}
                          </button>
                        )}
                        {rs?.erro && <span style={{ fontSize: 12.5, color: ATENCAO }}>{ic('fa-circle-exclamation')} Última tentativa: {rs.erro}</span>}
                        {!sozinho && <button type="button" onClick={() => compartilhar(id)} title="Copia o texto e abre o compartilhar do celular com a arte"
                          style={{ ...bt(cor, true), minHeight: 48, fontSize: 15, width: '100%', justifyContent: 'center' }}>
                          {ic(copiado === id ? 'fa-rotate-right' : 'fa-paper-plane')}{copiado === id ? `Abrir o ${REDE[id].nome} de novo` : `Postar no ${REDE[id].nome}`}
                        </button>}
                        <span style={{ fontSize: 12.5, color: copiado === id ? BOM : T3, lineHeight: 1.45 }}>
                          {copiado === id
                            ? <>{ic('fa-check')} Texto copiado. No app, é só colar. Quando terminar, toque em <b style={{ fontWeight: 500 }}>Já postei</b>.</>
                            : sozinho ? <>Com o post <b style={{ fontWeight: 500 }}>Pronto</b>, sai sozinho no dia e hora marcados, pela conta da Nova. Para sair antes, toque no botão.</>
                            : <>1. Toque no botão: o texto é copiado e o app abre com a arte. 2. Cole o texto e publique. 3. Volte e toque em <b style={{ fontWeight: 500 }}>Já postei</b>.</>}
                        </span>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" style={{ ...bt(NEUTRO), minHeight: 36 }} onClick={() => { navigator.clipboard.writeText(textoDaRede(r, id)).then(() => setCopiado(id)).catch(() => {}); }}>{ic('fa-copy')}Copiar só o texto</button>
                          {podeEditar && <button type="button" style={{ ...bt(BOM, linkPara === id), minHeight: 36 }} onClick={() => { setLinkPara(id); setLinkPost(''); }}>{ic('fa-check')}Já postei</button>}
                        </div>
                      </>
                    )}
                    {/* Fase 3.1: pede o link do post (opcional, mas destacado) — sem ele o histórico manual vira dado morto */}
                    {linkPara === id && !rs?.ok && (
                      <div style={{ display: 'grid', gap: 6, padding: '10px 12px', borderRadius: 10, background: 'color-mix(in srgb, var(--nt-bom, #2E7D4F) 7%, var(--surface))' }}>
                        <span style={{ fontSize: 13 }}>Cole o <b style={{ fontWeight: 500 }}>link do post</b> no {REDE[id].nome}. Com ele, o portal puxa os números do post quando a conta for ligada.</span>
                        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <input autoFocus style={{ ...campoNP, flex: '1 1 220px' }} placeholder="https://www.instagram.com/p/…" value={linkPost} onChange={(e) => setLinkPost(e.target.value.trim())}
                            onKeyDown={(e) => { if (e.key === 'Enter') marcar(id, true, linkPost); }} />
                          <button type="button" style={bt(BOM, true)} disabled={!linkPost.startsWith('https://')} onClick={() => marcar(id, true, linkPost)}>Gravar com o link</button>
                          <button type="button" style={bt(NEUTRO)} onClick={() => marcar(id, true)}>Sem link</button>
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
              {/* 01/12/2026: Stories escolhidos, um cartão curto cada (sai junto, na mesma hora, com a arte em pé) */}
              {storiesDe(r.midia).map((s) => {
                const k = chaveStories(s), rs = r.resultado[k], cor = REDE[s].cor;
                const espera = (r.etiqueta_tipo === 'promocao' && !r.aprovado_em) || (r.aprovacoes !== undefined && faltamDoPost(r) > 0);
                const semArte = !r.midia.vertical && !r.midia.video && !r.midia.feed;
                const sozinho = !!conta(s);
                const quando = (iso?: string) => new Date(iso || '').toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                const [rotulo, corRot] = rs?.ok ? ['Postado', BOM] : semArte ? ['Falta a arte em pé', ATENCAO] : espera ? ['Espera aprovação', ATENCAO] : rs?.erro ? ['Deu erro', ATENCAO] : sozinho ? ['Sai sozinho', AZUL] : ['Conta não ligada', ATENCAO];
                return (
                  <div key={k} style={{ display: 'grid', gap: 10, padding: '12px 14px', borderRadius: 14,
                    border: `1px solid ${rs?.ok ? 'color-mix(in srgb, var(--nt-bom, #2E7D4F) 35%, var(--border))' : 'var(--border)'}`,
                    background: rs?.ok ? 'color-mix(in srgb, var(--nt-bom, #2E7D4F) 6%, var(--surface))' : 'var(--surface)' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <IconeRede id={s} tam={22} />
                      <span style={{ fontSize: 15, fontWeight: 500, flex: 1, minWidth: 0 }}>Stories do {REDE[s].nome}</span>
                      <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, color: corRot, background: `color-mix(in srgb, ${corRot} 11%, transparent)`, whiteSpace: 'nowrap' }}>{rotulo}</span>
                    </div>
                    {rs?.ok ? (
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, color: BOM, flex: '1 1 180px' }}>{ic('fa-circle-check')} Saiu em {quando(rs.em)} (fica 24 horas)</span>
                        {rs.link && <a href={rs.link} target="_blank" rel="noreferrer" style={{ ...bt(BOM), minHeight: 36 }}>{ic('fa-arrow-up-right-from-square')}Ver</a>}
                      </div>
                    ) : (
                      <>
                        {sozinho && podeEditar && !semArte && !espera && (
                          <button type="button" disabled={!!postando} onClick={() => postarAgora(k)}
                            style={{ ...bt(cor, true), minHeight: 44, fontSize: 14.5, width: '100%', justifyContent: 'center' }}>
                            {ic(postando === k ? 'fa-spinner fa-spin' : 'fa-bolt')}{postando === k ? 'Postando…' : `Postar agora nos Stories do ${REDE[s].nome}`}
                          </button>
                        )}
                        {rs?.erro && <span style={{ fontSize: 12.5, color: ATENCAO }}>{ic('fa-circle-exclamation')} Última tentativa: {rs.erro}</span>}
                        <span style={{ fontSize: 12.5, color: T3, lineHeight: 1.45 }}>Usa a arte em pé (story), sem texto. Com o post <b style={{ fontWeight: 500 }}>Pronto</b>, sai junto com o feed no dia e hora marcados.</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </Secao>
        )}
        </div>
        </div>

        {/* barra de baixo grudada no fim da tela: Gravar sempre à mão */}
        <section style={{ ...cartaoNP, position: 'sticky', bottom: 10, zIndex: 5, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center',
          boxShadow: '0 8px 28px rgba(17, 17, 19, .12)' }}>
          {erroForm && <span style={{ flexBasis: '100%', color: MARCA, fontSize: 13 }}>{ic('fa-circle-exclamation')} {erroForm}</span>}
          {podeEditar && <button style={{ ...bt(MARCA, true), minHeight: 46, fontSize: 15, padding: '8px 22px' }} disabled={salvando} onClick={() => salvar()}>{ic('fa-floppy-disk')}{salvando ? 'Gravando…' : r.id ? 'Gravar' : 'Pôr no calendário'}</button>}
          <button style={{ ...bt(NEUTRO), minHeight: 46 }} onClick={fechar}>{ic('fa-arrow-left')}Voltar sem gravar</button>
          {podeEditar && r.id && <button style={{ ...bt(MARCA), minHeight: 46, marginLeft: 'auto' }} onClick={apagar}>{ic('fa-trash')}Apagar</button>}
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------- hoje, por hora
  // 02/12/2026 (José: "deixa o calendário mostrando os posts de hoje por horas e a gente clica para expandir" ·
  // "aumentar a quantidade de post no feed e nos stories diários"): linha do tempo do dia com os posts e as vagas da
  // meta (1 feed às 9h + 5 stories). Vaga vazia vira "+ criar" já com a hora.
  const META_FEED = ['09:00'], META_STORIES = ['10:00', '17:00'];   // 07/12/2026: 2 stories por dia (era 5)
  // 02/12/2026 (José: "tal horário stories estoque e tal horário feed Mahindra… se eu quiser retirar aperto o X e gero
  // um no lugar"): cada vaga tem dono (stories = máquinas do estoque, feed = tratores Mahindra), X apaga, Gerar refaz.
  const [gerandoVaga, setGerandoVaga] = useState<string[]>([]);
  const [erroVaga, setErroVaga] = useState('');
  // 04/12/2026 (José: "precisa ter um botão para regerar os posts, todos ou um só"): post → id da geração em andamento
  const [regerando, setRegerando] = useState<Record<string, string>>({});
  const [etapaRegerar, setEtapaRegerar] = useState<Record<string, { etapa: string; desde: number }>>({});   // id da geração → etapa
  async function regerar(lista: Post[]) {
    setErroVaga('');
    for (const p of lista) {
      const res = await fetchAuth('/api/marketing/gerar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ origem: 'tema', referencia_id: p.id, pedido: { refazer: true } }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setErroVaga(j.erro || 'Não consegui pedir para regerar.'); continue; }
      setRegerando((r) => ({ ...r, [p.id]: j.id }));
    }
  }
  // acompanha as gerações: terminou → recarrega o calendário (o post novo entra no lugar do antigo)
  useEffect(() => {
    const ids = Object.values(regerando);
    if (!ids.length) return;
    const t = setInterval(async () => {
      const res = await fetchAuth(`/api/marketing/gerar?ids=${ids.join(',')}`).catch(() => null);
      const j = await res?.json().catch(() => null);
      const todas = (j?.geracoes || []) as { id: string; status: string; etapa: string; erro_amigavel: string | null }[];
      setEtapaRegerar((e) => { const n = { ...e }; for (const g of todas) if (n[g.id]?.etapa !== g.etapa) n[g.id] = { etapa: g.etapa, desde: Date.now() }; return n; });
      const fim = todas.filter((g) => g.status === 'pronto' || g.status === 'erro');
      if (!fim.length) return;
      const erros = fim.filter((g) => g.status === 'erro').map((g) => g.erro_amigavel).filter(Boolean);
      if (erros.length) setErroVaga(`Não deu para regerar ${erros.length === 1 ? 'um post' : `${erros.length} posts`}: ${[...new Set(erros)].join(' · ')} (o antigo continua).`);
      setRegerando((r) => Object.fromEntries(Object.entries(r).filter(([, g]) => !fim.some((x) => x.id === g))));
      carregar();
    }, 4000);
    return () => clearInterval(t);
  }, [regerando, carregar]);
  // 07/12/2026 (redesign, Etapa 2): gaveta. Guardar ideia = o mesmo post sem dia do editor; agendar = só o dia (9h).
  async function guardarIdeia(titulo: string) {
    const res = await fetchAuth('/api/marketing/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      titulo: titulo.slice(0, 120), legenda: '', redes: ['instagram', 'facebook'], formato: 'feed', midia: {}, quando: null, status: 'ideia', resultado: {} }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) { setErroVaga(j.erro || 'Não consegui guardar a ideia.'); return; }
    await carregar();
  }
  async function agendarIdeia(id: string, dia: string) {
    if (dia < hoje()) return;
    const res = await fetchAuth('/api/marketing/posts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, quando: `${dia}T09:00:00-03:00` }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) { setErroVaga(j.erro || 'Não consegui agendar a ideia.'); return; }
    await carregar();
  }
  // 07/12/2026 (redesign, Etapa 4): a tela nova protege com "Desfazer" (6 s) em vez de perguntar
  async function apagarPost(p: Post) {
    const res = await fetchAuth(`/api/marketing/posts?id=${p.id}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) setErroVaga(j.erro || 'Não consegui apagar.');
    await carregar();
  }
  async function apagarDaLinha(p: Post) {
    if (!confirm(`Tirar "${p.titulo}" do calendário? Depois você pode gerar outro no lugar.`)) return;
    const res = await fetchAuth(`/api/marketing/posts?id=${p.id}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) { setErroVaga(j.erro || 'Não consegui apagar.'); return; }
    setAbertoHoje(null); carregar();
  }
  // 03/12/2026 (José: "precisa ficar se deve postar, editar, substituir ou não postar, ícones ao lado de cada post")
  async function marcarPostar(p: Post) {
    const novo = p.status === 'pronto' ? 'ideia' : 'pronto';   // de novo no mesmo ícone = volta a rascunho
    setErroVaga('');
    const res = await fetchAuth('/api/marketing/posts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id, status: novo }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) {
      // 03/12/2026 (José: "não está funcionando"): o aviso ficava no alto da lista, fora da vista. Agora aparece na hora.
      const erro = j.erro || 'Não consegui mudar.';
      if (/marque/i.test(erro)) { if (confirm(`${erro}\n\nAbrir o post para marcar agora?`)) abrirPost(p); }
      else alert(erro);
      return;
    }
    carregar();
  }
  async function trocarPost(p: Post, dia: string) {
    if (!confirm(`Trocar "${p.titulo}" por outro gerado na hora? Este sai do calendário.`)) return;
    const stories = p.redes.length === 0;
    const res = await fetchAuth(`/api/marketing/posts?id=${p.id}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) { setErroVaga(j.erro || 'Não consegui apagar.'); return; }
    setAbertoHoje(null);
    await gerarNaVaga(dia, { hora: horaDe(p.quando!), stories });
  }
  async function gerarNaVaga(dia: string, v: { hora: string; stories: boolean }) {
    const k = `${dia} ${v.hora} ${v.stories}`;
    setGerandoVaga((g) => [...g, k]); setErroVaga('');
    try {
      const res = await fetchAuth('/api/marketing/maquinas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vaga: { dia, hora: v.hora, tipo: v.stories ? 'story' : 'feed' } }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) setErroVaga(j.erro || 'Não consegui gerar.');
      carregar();
    } finally { setGerandoVaga((g) => g.filter((x) => x !== k)); }
  }
  // 04/12/2026 (José: "um sinal de mais para a gente selecionar um story de algo já pronto, aí abre para editar"):
  // cada arte pronta enviada vira um story (Instagram + Facebook) em rascunho neste dia, na ordem escolhida, de 3 em 3
  // min; o primeiro abre no editor. Continua passando pela aprovação como qualquer post.
  async function storiesProntos(dia: string, urls: string[]) {
    setErroVaga('');
    const agoraMin = (() => { const [h, m] = new Date().toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return h * 60 + m; })();
    const inicio = dia === hoje() ? Math.min(23 * 60 + 30, Math.ceil((agoraMin + 10) / 5) * 5) : 9 * 60;   // hoje: daqui a uns 10 min; outro dia: 9h
    const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
    let primeiro: string | null = null;
    for (const [i, url] of urls.entries()) {
      const res = await fetchAuth('/api/marketing/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        titulo: urls.length > 1 ? `Story pronto ${i + 1}/${urls.length}` : 'Story pronto', legenda: '', redes: [], formato: 'story',
        midia: { vertical: url, stories: 'instagram,facebook' }, quando: `${dia}T${hhmm(Math.min(23 * 60 + 59, inicio + i * 3))}:00-03:00`,
        status: 'ideia', etiqueta_tipo: 'maquina', gancho: 'outro', gente_real: false,   // 'ideia' com data = Rascunho na tela
        notas: urls.length > 1 ? `Sequência de ${urls.length} stories com arte pronta (sai nesta ordem).` : 'Story com arte pronta.',
      }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) { setErroVaga(j.erro || 'Não consegui criar o story.'); break; }
      primeiro = primeiro || String(j.post.id);
    }
    await carregar();
    if (primeiro) { setMesAberto(false); abriuAqui.current = true; ir({ post: primeiro, novo: null, promo: null }); window.scrollTo({ top: 0 }); }
  }
  // 07/12/2026 (José: "pode deixar esses botões menores"): versão compacta para o topo da lista do dia
  const btP = (cor: string, cheio = false): React.CSSProperties => ({ ...bt(cor, cheio), minHeight: 34, padding: '4px 12px', fontSize: 13.5, gap: 6, borderRadius: 9 });
  function hojePorHora() {
    const dia = diaVisto, ehHoje = dia === hoje(), jaFoi = dia < hoje();
    const doDia = (porDia.get(dia) || []).filter((p) => p.quando).sort((a, b) => a.quando!.localeCompare(b.quando!));
    const ehFeed = (p: Post) => p.redes.length > 0, ehStory = (p: Post) => storiesDe(p.midia).length > 0;
    // vagas: as horas da meta que ainda não têm post daquele tipo (a conta é pela quantidade, a hora é sugestão)
    const nFeed = doDia.filter(ehFeed).length, nStory = doDia.filter(ehStory).length;
    const vagas = jaFoi ? [] : [...META_FEED.slice(nFeed).map((h) => ({ hora: h, stories: false })), ...META_STORIES.slice(nStory).map((h) => ({ hora: h, stories: true }))];
    type Linha = { hora: string; p?: Post; vaga?: { hora: string; stories: boolean } };
    const linhas: Linha[] = [...doDia.map((p): Linha => ({ hora: horaDe(p.quando!), p })), ...vagas.map((v): Linha => ({ hora: v.hora, vaga: v }))]
      .sort((a, b) => a.hora.localeCompare(b.hora) || (a.p ? -1 : 1));
    const agoraReal = new Date().toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
    const agora = ehHoje ? agoraReal : jaFoi ? '99:99' : '00:00';   // dia passado: tudo já foi; dia futuro: nada
    const iAgora = ehHoje ? linhas.findIndex((l) => l.hora > agora) : -2;
    const chip = (txt: string, cor: string) => <span style={{ fontSize: 11.5, padding: '2px 8px', borderRadius: 999, color: cor, background: `color-mix(in srgb, ${cor} 10%, transparent)`, whiteSpace: 'nowrap' }}>{txt}</span>;
    const linhaAgora = (
      <div key="agora" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: MARCA, fontWeight: 600 }}>
        <span style={{ width: 52, textAlign: 'right' }}>{agora}</span><span style={{ width: 9, height: 9, borderRadius: '50%', background: MARCA }} /><span style={{ flex: 1, height: 2, background: MARCA, opacity: .5 }} />agora
      </div>
    );
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ display: 'grid', flex: '1 1 220px', minWidth: 0 }}>
        <span style={{ fontSize: 17, fontWeight: 600, color: T1 }}>{`${ehHoje ? 'Hoje' : dia === somaDias(hoje(), -1) ? 'Ontem' : dia === somaDias(hoje(), 1) ? 'Amanhã' : nomeDia(dia, { weekday: 'long' })}, ${nomeDia(dia, { ...(ehHoje || Math.abs(faltamDias(dia)) === 1 ? { weekday: 'long' } : {}), day: '2-digit', month: '2-digit' })}`}</span>
        <span style={{ fontSize: 13, color: T2 }}>{`Feed: ${nFeed} (meta ${META_FEED.length}) · Stories: ${nStory} (meta ${META_STORIES.length}). Toque num post para ver mais`}</span>
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" style={btP(NEUTRO)} onClick={() => { setDiaVisto(somaDias(dia, -1)); setAbertoHoje(null); }}>{ic('fa-chevron-left')}{ehHoje ? 'Ontem' : 'Dia anterior'}</button>
          {!ehHoje && <button type="button" style={btP(MARCA, true)} onClick={() => { setDiaVisto(hoje()); setAbertoHoje(null); }}>{ic('fa-location-crosshairs')}Hoje</button>}
          <button type="button" style={btP(NEUTRO)} onClick={() => { setDiaVisto(somaDias(dia, 1)); setAbertoHoje(null); }}>{ehHoje ? 'Amanhã' : 'Próximo dia'}{ic('fa-chevron-right')}</button>
          {podeEditar && !jaFoi && <EnviarFoto pasta="posts" varias rotulo="Story pronto" icone="fa-plus" cor={MARCA} estilo={btP(NEUTRO)} onEnviada={(urls) => storiesProntos(dia, urls)} />}
          {podeEditar && !jaFoi && (() => {
            const daPraRegerar = doDia.filter((p) => !['publicado', 'parcial'].includes(p.status) && !regerando[p.id] && (!ehHoje || horaDe(p.quando!) > agoraReal));
            const n = Object.keys(regerando).filter((id) => doDia.some((p) => p.id === id)).length;
            return (
              <button type="button" style={btP(AZUL, n > 0)} disabled={!daPraRegerar.length && !n} title="Refaz os posts do dia que ainda não saíram: mesmo assunto, texto e imagem novos (2 por vez)"
                onClick={() => { if (daPraRegerar.length && confirm(`Regerar ${daPraRegerar.length} post${daPraRegerar.length === 1 ? '' : 's'} deste dia? Cada um fica pronto em 2 a 4 min; o antigo só sai quando o novo estiver pronto.`)) regerar(daPraRegerar); }}>
                {ic(n ? 'fa-spinner fa-spin' : 'fa-rotate')}{n ? `Regerando ${n}…` : 'Regerar todos'}
              </button>
            );
          })()}
        </div>
        </div>
        {erroVaga && <span style={{ fontSize: 13, color: ATENCAO }}>{ic('fa-circle-exclamation')} {erroVaga}</span>}
        <div style={{ display: 'grid', gap: 8 }}>
          {!linhas.length && <span style={{ fontSize: 13.5, color: T1, padding: '8px 0' }}>Nenhum post nesse dia.</span>}
          {linhas.map((l, i) => {
            const passou = l.hora < agora;
            const corpo = l.p ? (() => {
              const p = l.p, s = situacaoPost(p), aberto = abertoHoje === p.id;
              const arte = [p.midia?.feed, p.midia?.vertical, p.midia?.video].find(Boolean) || null;
              const destinos = [...p.redes.map((x) => ({ k: x as string, nome: REDE[x]?.nome || x })), ...storiesDe(p.midia).map((x) => ({ k: chaveStories(x) as string, nome: `Stories do ${REDE[x].nome}` }))];
              return (
                <div style={{ flex: 1, minWidth: 0, borderRadius: 14, border: `1px solid ${aberto ? `color-mix(in srgb, ${s.cor} 40%, var(--border))` : 'var(--border)'}`, background: 'var(--surface)', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setAbertoHoje(aberto ? null : p.id)} aria-expanded={aberto}
                    style={{ flex: 1, minWidth: 0, display: 'flex', gap: 10, alignItems: 'center', padding: 8, font: 'inherit', color: T1, textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}>
                    <span style={{ width: 44, height: 44, flex: 'none', borderRadius: 9, overflow: 'hidden', display: 'grid', placeItems: 'center', color: s.cor, background: `color-mix(in srgb, ${s.cor} 12%, transparent)` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {arte && !ehVideo(arte) ? <img src={arte} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : ic(arte ? 'fa-film' : 'fa-image')}
                    </span>
                    <span style={{ display: 'grid', gap: 4, minWidth: 0, flex: 1 }}>
                      <span style={{ fontSize: 14, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.titulo}</span>
                      <span style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                        {ehFeed(p) && chip('Feed', T1)}{ehStory(p) && chip('Stories', '#c13584')}{chip(s.nome, s.cor)}{seloAprov(p)}
                        <span style={{ display: 'inline-flex', gap: 2 }}>{p.redes.map((id) => <LogoRede key={id} id={id} tam={14} />)}</span>
                      </span>
                    </span>
                    {ic(aberto ? 'fa-chevron-up' : 'fa-chevron-down')}
                  </button>
                  {podeEditar && !jaFoi && p.status !== 'publicado' && (() => {
                    const acao = (rotulo: string, dica: string, icone: string, cor: string, faz: () => void, ativo = false) => (
                      <button type="button" aria-label={rotulo} title={dica} onClick={faz}
                        style={{ flex: 'none', width: 38, height: 38, display: 'grid', placeItems: 'center', borderRadius: 10, cursor: 'pointer', font: 'inherit',
                          border: `1px solid ${ativo ? cor : 'var(--border)'}`, background: ativo ? cor : 'var(--surface)', color: ativo ? '#fff' : cor }}>
                        {ic(icone)}
                      </button>
                    );
                    const trocando = gerandoVaga.some((k) => k.startsWith(`${dia} ${horaDe(p.quando!)} `)) || !!regerando[p.id];
                    return (
                      <div style={{ display: 'flex', gap: 6, margin: '0 8px 8px auto', flex: 'none' }}>
                        {acao(p.status === 'pronto' ? 'Vai postar' : 'Postar', p.status === 'pronto' ? `Aprovado: sai às ${horaDe(p.quando!)}. Toque para voltar a rascunho` : `Aprovar: sai às ${horaDe(p.quando!)} sozinho`, 'fa-check', '#16a34a', () => marcarPostar(p), p.status === 'pronto')}
                        {acao('Editar', 'Abrir para editar', 'fa-pen', T1, () => abrirPost(p))}
                        {acao('Regerar', trocando ? 'Regerando… (2 a 4 min)' : 'Regerar: mesmo assunto, texto e imagem novos (2 a 4 min)', trocando ? 'fa-spinner fa-spin' : 'fa-rotate', AZUL, () => { if (!trocando) regerar([p]); })}
                        {acao('Não postar', 'Não postar: tira do calendário', 'fa-xmark', MARCA, () => apagarDaLinha(p))}
                      </div>
                    );
                  })()}
                  </div>
                  {regerando[p.id] && (() => {
                    // 04/12/2026 (José: "enquanto gerar, mostra a barra de carregamento")
                    const g = etapaRegerar[regerando[p.id]]?.etapa || 'fila';
                    const ETAPAS: Record<string, [number, string]> = { fila: [6, 'Na fila…'], texto: [22, 'Escrevendo o texto…'], foto: [40, 'Escolhendo a foto…'], cena: [62, 'Montando a imagem…'], conferindo: [84, 'Diretor de arte conferindo…'], fim: [100, 'Pronto'] };
                    const [pct, rotulo] = ETAPAS[g] || ETAPAS.fila;
                    return (
                      <div style={{ display: 'grid', gap: 6, padding: '0 12px 12px' }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Regerando o post">
                        <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: T2 }}><span>{ic('fa-rotate fa-spin')} {rotulo}</span><span>{pct}%</span></span>
                        <span style={{ display: 'block', height: 8, borderRadius: 999, background: SUP2, overflow: 'hidden' }}>
                          <span style={{ display: 'block', height: '100%', width: `${pct}%`, borderRadius: 999, background: AZUL, transition: 'width .8s ease' }} />
                        </span>
                      </div>
                    );
                  })()}
                  {aberto && (
                    <div className="np-entra" style={{ display: 'grid', gap: 12, padding: '4px 12px 12px', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', alignItems: 'start' }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.midia?.feed && <img src={p.midia.feed} alt="Arte do feed" style={{ width: '55%', aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }} />}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.midia?.vertical && <img src={p.midia.vertical} alt="Arte em pé" style={{ width: '38%', aspectRatio: '9 / 16', objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }} />}
                        {!p.midia?.feed && !p.midia?.vertical && (p.pauta && p.quando
                          ? <span style={{ fontSize: 13, color: AZUL }}>{ic('fa-clipboard-list')} Pauta: a arte sai em {somaDias(diaDe(p.quando), -2).slice(8, 10)}/{somaDias(diaDe(p.quando), -2).slice(5, 7)} (mude o texto até lá)</span>
                          : <span style={{ fontSize: 13, color: ATENCAO }}>{ic('fa-image')} Sem arte ainda</span>)}
                      </div>
                      <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                        {p.legenda && <span style={{ fontSize: 13.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.legenda}</span>}
                        <div style={{ display: 'grid', gap: 4 }}>
                          {destinos.map((d) => {
                            const rs = (p.resultado as Record<string, { ok?: boolean; link?: string | null; erro?: string | null } | undefined>)[d.k];
                            return (
                              <span key={d.k} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                                <span style={{ flex: 1 }}>{d.nome}</span>
                                {rs?.ok ? (rs.link ? <a href={rs.link} target="_blank" rel="noreferrer" style={{ color: BOM }}>{ic('fa-circle-check')} Saiu · ver</a> : <span style={{ color: BOM }}>{ic('fa-circle-check')} Saiu</span>)
                                  : rs?.erro ? <span style={{ color: ATENCAO }} title={rs.erro}>{ic('fa-circle-exclamation')} Deu erro</span>
                                  : <span style={{ color: p.status === 'pronto' ? AZUL : T2 }}>{p.status === 'pronto' ? `Sai às ${l.hora}` : `Rascunho${oQueFalta(p, etiquetasFaltando(p)).length ? ` · falta ${oQueFalta(p, etiquetasFaltando(p)).join(', ')}` : ''}`}</span>}
                              </span>
                            );
                          })}
                        </div>
                        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" style={bt(T1)} onClick={() => abrirPost(p)}>{ic('fa-pen')}Abrir o post</button>
                          {/* 04/12/2026: o antigo "Substituir" (outro assunto na mesma hora) ficou aqui; o 🔄 da linha agora regera o mesmo post */}
                          {podeEditar && !jaFoi && !['publicado', 'parcial'].includes(p.status) && <button type="button" style={bt(NEUTRO)} onClick={() => trocarPost(p, dia)}>{ic('fa-shuffle')}Trocar por outro assunto</button>}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })() : (() => {
              const v = l.vaga!, vai = gerandoVaga.includes(`${dia} ${v.hora} ${v.stories}`);
              return (
                <div style={{ flex: 1, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', minHeight: 48, padding: '6px 8px 6px 12px', borderRadius: 14, border: '1px dashed var(--border)', fontSize: 13.5, color: T1, opacity: passou ? .55 : 1 }}>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center', flex: '1 1 160px' }}>
                    {ic(v.stories ? 'fa-mobile-screen' : 'fa-tractor')}
                    <span style={{ fontWeight: 500 }}>{v.stories ? 'Stories · estoque' : 'Feed · Mahindra'}</span>
                  </span>
                  {podeEditar && (
                    <>
                      <button type="button" disabled={vai} onClick={() => gerarNaVaga(dia, v)} title={v.stories ? 'Faz um story de uma máquina do estoque (1 a 2 min)' : 'Faz um post de feed sobre os tratores Mahindra (1 a 2 min)'}
                        style={{ ...bt(MARCA, true), minHeight: 36 }}>
                        {ic(vai ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles')}{vai ? 'Gerando…' : 'Gerar'}
                      </button>
                      <button type="button" disabled={vai} onClick={() => novoPost(dia, null, v)} style={{ ...bt(NEUTRO), minHeight: 36 }}>{ic('fa-plus')}Criar</button>
                    </>
                  )}
                </div>
              );
            })();
            return (
              <Fragment key={l.p?.id || `vaga-${l.hora}-${l.vaga?.stories}`}>
                {i === iAgora && linhaAgora}
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <span style={{ width: 52, flex: 'none', textAlign: 'right', paddingTop: 14, fontSize: 14, fontWeight: 600, color: passou ? T2 : T1 }}>{l.hora}</span>
                  <span style={{ width: 9, height: 9, flex: 'none', marginTop: 19, borderRadius: '50%', background: l.p ? situacaoPost(l.p).cor : 'var(--border)' }} />
                  {corpo}
                </div>
              </Fragment>
            );
          })}
          {ehHoje && iAgora === -1 && linhaAgora}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- tela
  const mesAnt =() => { const d = new Date(`${rota.mes}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); ir({ mes: d.toISOString().slice(0, 7) }); };
  const mesProx = () => { const d = new Date(`${rota.mes}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); ir({ mes: d.toISOString().slice(0, 7) }); };

  const faltamDias = (d: string) => Math.round((new Date(`${d}T12:00:00Z`).getTime() - new Date(`${hoje()}T12:00:00Z`).getTime()) / 864e5);

  return (
    <div style={{ ...tela, color: T1 }}>
      <style>{ESTILO_CAL}</style>
      {/* 04/12/2026 (José: "deixa esses atalhos só na aba de conteúdo"): com um post aberto, a faixa some */}
      {!r && <SubAbas abas={ABAS_CONTEUDO} />}
      {erro && <Aviso>{erro}</Aviso>}
      {r ? editor() : (
        <>
          {/* 04/12/2026 (José: "remove esses cartões"): saíram os 4 cartões de resumo (semana, dias sem post, data do agro,
              melhor dia). A data do agro e os dias vazios continuam no calendário e no "Novo post". */}
          {/* 07/12/2026 (prompt-redesign-conteudo.md, Etapa 1): tela nova da semana; a antiga continua em ?legacy=1 */}
          {!legado ? (
            <div style={{ display: 'grid', gap: 12, alignItems: 'start', gridTemplateColumns: largo ? (gavetaAberta ? 'minmax(0, 1fr) 330px' : 'minmax(0, 1fr) auto') : '1fr' }}>
            <SemanaConteudo ideias={ideias} apagar={apagarPost} soltarGaveta={(g, dia) => (g.tipo === 'ideia' ? agendarIdeia(g.id, dia) : setCriar({ origem: 'estoque', maquina: g.id, dia }))} posts={posts || []} semana={semana} onSemana={irSemana} datas={proximasAgro} podeEditar={podeEditar} largo={largo}
              metaFeed={META_FEED} metaStories={META_STORIES} gerandoVaga={gerandoVaga} regerando={regerando}
              abrir={abrirPost} aprovar={marcarPostar} regerar={regerar} naoPostar={apagarDaLinha} trocar={trocarPost} gerarVaga={gerarNaVaga}
              doZero={(dia, v) => novoPost(dia || vazios[0] || '', null, v || null)} comIA={(dia) => setCriar({ dia: dia || vazios[0] })} criarData={(x) => setCriar({ origem: 'data', data: x })}
              mover={mover} abrirMes={() => setMesAberto(true)} irDatas={() => { setAbaGaveta('datas'); setGavetaAberta(true); }}
              storyPronto={(dia) => <EnviarFoto pasta="posts" varias rotulo="Story pronto (arte já feita)" icone="fa-mobile-screen" cor={T1} estilo={{ ...bt(T1), justifyContent: 'flex-start', minHeight: 44, width: '100%' }} onEnviada={(urls) => storiesProntos(dia, Array.isArray(urls) ? urls : [urls])} />} />
            <GavetaConteudo aba={abaGaveta} onAba={setAbaGaveta} aberta={gavetaAberta || !largo} onAberta={setGavetaAberta} largo={largo} podeEditar={podeEditar}
              ideias={ideias} datas={proximasAgro} temPostNoDia={(d) => !!porDia.get(d)?.length}
              abrirIdeia={abrirPost} guardarIdeia={guardarIdeia} agendar={agendarIdeia}
              criarEstoque={(chave, dia) => setCriar({ origem: 'estoque', maquina: chave, ...(dia ? { dia } : {}) })}
              abrirPost={(id) => { const x = [...(posts || []), ...ideias].find((y) => y.id === id); if (x) abrirPost(x); else ir({ post: id, novo: null, promo: null }); }}
              criarData={(x) => setCriar({ origem: 'data', data: x })} detalheData={setDetalhe}
              estoqueCompleto={<MaquinasEstoque podeEditar={podeEditar} onGerado={carregar} onCriar={(chave) => setCriar({ origem: 'estoque', maquina: chave })}
                onAbrir={(id) => { const x = [...(posts || []), ...ideias].find((y) => y.id === id); if (x) abrirPost(x); else ir({ post: id, novo: null, promo: null }); }} />} />
            </div>
          ) : (
          <section style={{ ...cartaoNP, display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', padding: 4, borderRadius: 999, gap: 4, background: SUP2 }}>
                {([['dia', 'Dia', 'fa-clock'], ['semana', largo ? 'Semana' : 'Mês', largo ? 'fa-calendar-week' : 'fa-calendar'], ['ano', 'Ano todo', 'fa-calendar-days']] as const).map(([k, nome, icone]) => {
                  const on = k === 'ano' ? !!rota.ano : !rota.ano && (k === 'dia') === vistaDia;
                  return (
                  <button key={nome} type="button" onClick={() => { if (k !== 'ano') setVistaDia(k === 'dia'); ir({ ano: k === 'ano' }); }}
                    style={{ font: 'inherit', fontSize: 14, fontWeight: 500, minHeight: 38, padding: '6px 16px', borderRadius: 9, border: 'none', cursor: 'pointer', display: 'inline-flex', gap: 7, alignItems: 'center',
                      background: on ? 'var(--nt-superficie, #FFFFFF)' : 'transparent', color: on ? T1 : T2, boxShadow: on ? '0 1px 2px rgba(17, 17, 19,.08)' : 'none' }}>{ic(icone)}{nome}</button>
                  );
                })}
              </span>
              {rota.ano ? <span style={{ fontSize: 17 }}>Próximos 12 meses</span> : vistaDia ? null : largo ? (
                <>
                  <button style={bt(NEUTRO)} onClick={() => irSemana(somaDias(semana, -7))} title="Semana anterior">{ic('fa-chevron-left')}Anterior</button>
                  <span style={{ fontSize: 17, minWidth: 210, textAlign: 'center' }}>
                    {nomeDia(semana, { day: 'numeric', month: 'short' })} a {nomeDia(somaDias(semana, 6), { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  <button style={bt(NEUTRO)} onClick={() => irSemana(somaDias(semana, 7))} title="Próxima semana">Próxima{ic('fa-chevron-right')}</button>
                  {semana !== segundaDe(hoje()) && <button style={bt(AZUL, true)} onClick={() => irSemana(segundaDe(hoje()))}>{ic('fa-location-crosshairs')}Voltar para hoje</button>}
                  <button style={bt(NEUTRO)} onClick={() => setMesAberto(true)}>{ic('fa-calendar')}Ver o mês inteiro</button>
                </>
              ) : (
                <>
                  <button style={bt(NEUTRO)} onClick={mesAnt} title="Mês anterior">{ic('fa-chevron-left')}Anterior</button>
                  <span style={{ fontSize: 17, minWidth: 170, textAlign: 'center', textTransform: 'capitalize' }}>{nomeMes(rota.mes)}</span>
                  <button style={bt(NEUTRO)} onClick={mesProx} title="Próximo mês">Próximo{ic('fa-chevron-right')}</button>
                  {rota.mes !== hoje().slice(0, 7) && <button style={bt(AZUL, true)} onClick={() => ir({ mes: hoje().slice(0, 7) })}>{ic('fa-location-crosshairs')}Voltar para hoje</button>}
                </>
              )}
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 13, color: T3, alignItems: 'center' }}>
                {[SITUACAO_IDEIA, STATUS_POST.ideia, STATUS_POST.pronto, STATUS_POST.publicado].map((k) => <span key={k.nome} style={{ color: k.cor, padding: '4px 10px', borderRadius: 999, background: `color-mix(in srgb, ${k.cor} 10%, transparent)` }}>{ic(k.icone)} {k.nome}</span>)}
              </span>
              {podeEditar && <button style={{ ...bt(MARCA, true), minHeight: 46, fontSize: 15, padding: '8px 20px' }} onClick={() => setCriar({ dia: vazios[0] })}>{ic('fa-wand-magic-sparkles')}Novo post</button>}
              {podeEditar && <button style={{ ...bt(NEUTRO), minHeight: 46 }} onClick={() => novoPost(vazios[0] || '')} title="O formulário completo, sem IA">{ic('fa-pen')}À mão</button>}
            </div>
            {!rota.ano && temporadasDoMes(rota.mes).length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {temporadasDoMes(rota.mes).map((t) => (
                  <span key={t.nome} title={t.ideia} style={{ fontSize: 12.5, padding: '4px 10px', borderRadius: 999, color: COR_PRIOR[t.prior], background: `color-mix(in srgb, ${COR_PRIOR[t.prior]} 9%, transparent)` }}>
                    {ic('fa-seedling')} No mês: {t.nome}
                  </span>
                ))}
              </div>
            )}
            {/* 07/12/2026 (José: "coloca esse cronograma ali pra gente ver"): o ritmo da semana e o molde de cada tipo de post */}
            {!rota.ano && (
              <div style={{ display: 'grid', gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', color: T2 }}>{ic('fa-calendar-week')} Ritmo da semana</span>
                <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))' }}>
                  {([
                    ['Segunda', 'Carrossel do manual', 'Capa com foto; lâminas claras com número grande, uma dica por lâmina', 'fa-clone'],
                    ['Quarta', 'Oferta Mahindra', 'Trator trabalhando bem grande + selo da condição', 'fa-tag'],
                    ['Sexta', 'Dica', 'Foto cheia + título curto embaixo, sombra suave, sem bloco', 'fa-lightbulb'],
                    ['Datas e eventos', 'Data / evento / equipe', 'Foto real da equipe, quase sem texto, só uma etiqueta', 'fa-camera'],
                    ['Todo dia 10h e 17h', 'Story do estoque', 'Em pé, foto na tela toda, texto grande no meio, selo "pronta entrega"', 'fa-mobile-screen'],
                  ] as const).map(([dia, tipo, molde, icone]) => (
                    <div key={dia} style={{ display: 'grid', gap: 4, alignContent: 'start', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
                      <span style={{ fontSize: 12, color: T2 }}>{dia}</span>
                      <span style={{ fontSize: 14, fontWeight: 600, color: T1 }}><span style={{ color: MARCA, marginRight: 6 }}>{ic(icone)}</span>{tipo}</span>
                      <span style={{ fontSize: 12.5, color: T2, lineHeight: 1.45 }}>{molde}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {/* 07/12/2026 (plano do gerador, Fase 2: "Aprovar amanhã"): atalho para a lista de amanhã quando tem post esperando */}
            {(() => {
              const amanha = somaDias(hoje(), 1);
              const pend = (porDia.get(amanha) || []).filter((p) => p.status === 'ideia' || (p.status === 'pronto' && p.aprovacoes !== undefined && faltamDoPost(p) > 0));
              if (!podeEditar || !pend.length || (vistaDia && !rota.ano && diaVisto === amanha)) return null;
              return (
                <button type="button" onClick={() => { setVistaDia(true); ir({ ano: false }); setDiaVisto(amanha); setAbertoHoje(null); }}
                  style={{ ...bt(ATENCAO), justifyContent: 'flex-start', width: '100%', marginBottom: 10, borderStyle: 'dashed' }}>
                  {ic('fa-list-check')}<b>Amanhã: {pend.length} post{pend.length > 1 ? 's' : ''} para aprovar</b><span style={{ marginLeft: 'auto', fontSize: 13 }}>Ver amanhã {ic('fa-chevron-right')}</span>
                </button>
              );
            })()}
            {posts === null ? <p>Carregando…</p> : rota.ano ? anoTodo() : vistaDia ? hojePorHora() : largo
              // 27/11/2026 (José): calendário único em faixas (datas do agro, campanhas, promoções e posts), arrasta para mudar a data
              ? <CalendarioFaixas inicio={semana} posts={posts.filter((p) => !(p.status === 'ideia' && p.quando && diaDe(p.quando) < hoje()))} podeEditar={podeEditar}
                  onAbrirPost={(id) => { const p = posts.find((x) => x.id === id); if (p) abrirPost(p); }}
                  onNovoPost={(dia) => novoPost(dia)} onMoverPost={mover}
                  onDataAgro={(dia, nome) => { const x = DATAS_AGRO.find((y) => y.d === dia && y.nome === nome); if (podeEditar && x) setCriar({ origem: 'data', data: x }); }} />
              : agenda()}
            {rota.ano && <span style={{ fontSize: 12, color: T3 }}><span style={{ color: BOM }}>●</span> dia com post · <span style={{ color: MARCA }}>○</span> data obrigatória · <span style={{ color: AZUL }}>○</span> data boa. Toque num mês para abrir.</span>}
          </section>
          )}

          {/* O mês inteiro, num modal por cima da semana */}
          {mesAberto && largo && !rota.ano && (
            <div onClick={fecharMes} onKeyDown={(e) => e.key === 'Escape' && fecharMes()} tabIndex={-1}
              style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17, 17, 19, .45)', display: 'grid', placeItems: 'center', padding: 16 }}>
              <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Calendário do mês"
                style={{ ...cartaoNP, width: 'min(1200px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button style={bt(NEUTRO)} onClick={mesAnt} title="Mês anterior">{ic('fa-chevron-left')}Anterior</button>
                  <span style={{ fontSize: 17, minWidth: 170, textAlign: 'center', textTransform: 'capitalize' }}>{nomeMes(rota.mes)}</span>
                  <button style={bt(NEUTRO)} onClick={mesProx} aria-label="Próximo mês">{ic('fa-chevron-right')}</button>
                  <button style={{ ...bt(NEUTRO), marginLeft: 'auto' }} onClick={fecharMes} aria-label="Fechar">{ic('fa-xmark')}Fechar</button>
                </div>
                {grade7()}
              </div>
            </div>
          )}

          {/* 07/12/2026 (redesign, Etapa 2): Datas, Estoque e Ideias foram para a gaveta; aqui só na tela antiga */}
          {legado && (<>
          <div id="datas-agro" style={{ scrollMarginTop: 80 }} />
          <Secao icone="fa-wheat-awn" cor="var(--nt-marca, #D7262C)" titulo={proximasAgro.length ? `${proximasAgro.filter((x) => !porDia.get(x.d)?.length).length} das ${proximasAgro.length} datas do agro dos próximos 60 dias ainda sem post` : 'Nenhuma data importante nos próximos 60 dias'}
            sub="Obrigatórias: planejar 2 a 3 semanas antes, de preferência com vídeo ou foto própria">
            {/* 07/12/2026 (José: "esse aqui também" está confuso): cartão limpo = data, nome, UMA situação e UM botão;
                ideias, marcas e "confirmar data" ficam em "mais detalhes". Foto real: o botão abre o Criar post, que aceita foto. */}
            <div style={{ ...grade(250), alignItems: 'stretch' }}>
              {(() => {
                const urgente = proximasAgro.find((y) => !(porDia.get(y.d) || []).length)?.d;
                return proximasAgro.map((x, i) => {
                const tem = porDia.get(x.d) || [];
                const faltam = faltamDias(x.d);
                const cor = COR_PRIOR[x.prior];
                const [, mes, dia] = x.d.split('-');
                const mesNome = new Date(Number(x.d.slice(0, 4)), Number(mes) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase();
                const destaque = x.d === urgente;
                const quando = faltam > 1 ? `faltam ${faltam} dias` : faltam === 1 ? 'é amanhã' : faltam === 0 ? 'é hoje' : 'acontecendo agora';
                const sit = tem.length ? { txt: 'Tem post', cor: BOM, ic: 'fa-circle-check' }
                  : faltam <= 21 ? { txt: `Sem post · ${quando}`, cor, ic: 'fa-clock' }
                  : { txt: `Sem post · ${quando}`, cor: T2, ic: 'fa-clock' };
                return (
                  <div key={x.d + x.nome} className="np-entra np-sobe"
                    style={{ ...cartaoNP, display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 16, animationDelay: `${Math.min(i, 8) * 60}ms`,
                      borderColor: destaque ? `color-mix(in srgb, ${cor} 45%, var(--border))` : 'var(--border)', boxShadow: '0 1px 2px rgba(17,17,19,.04), 0 6px 18px rgba(17,17,19,.05)' }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <span style={{ width: 52, flex: 'none', borderRadius: 12, overflow: 'hidden', textAlign: 'center', border: '1px solid var(--border)', background: 'var(--surface)' }}>
                        <span style={{ display: 'block', fontSize: 10.5, fontWeight: 600, letterSpacing: 0.6, padding: '3px 0', color: '#FFFFFF', background: tem.length ? BOM : cor }}>{mesNome}</span>
                        <span style={{ display: 'block', fontSize: 22, fontWeight: 600, lineHeight: 1, padding: '6px 0 7px', color: T1 }}>{dia}</span>
                      </span>
                      <span style={{ display: 'grid', gap: 6, minWidth: 0 }}>
                        <span style={{ fontSize: 15.5, fontWeight: 600, lineHeight: 1.25 }}>{x.nome}{x.evento && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 600, padding: '1px 7px', borderRadius: 999, color: AZUL, background: 'color-mix(in srgb, #2563eb 10%, transparent)', verticalAlign: 'middle' }}>Evento</span>}</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 'fit-content', fontSize: 12.5, fontWeight: 600, padding: '3px 10px', borderRadius: 999, color: sit.cor, background: `color-mix(in srgb, ${sit.cor} 11%, transparent)` }}>{ic(sit.ic)}{sit.txt}</span>
                      </span>
                    </div>

                    <div style={{ marginTop: 'auto', display: 'grid', gap: 6, paddingTop: 2 }}>
                      {tem.length ? tem.map((p) => chipPost(p, true))
                        : podeEditar && (
                          <>
                            <button type="button" onClick={() => setCriar({ origem: 'data', data: x })}
                              style={{ ...bt(destaque ? MARCA : NEUTRO, destaque), justifyContent: 'center', minHeight: 42, borderRadius: 12 }}>{ic('fa-plus')}Criar o post</button>
                          </>
                        )}
                      {/* 07/12/2026 (José: "para de esticar, abre um modal"): detalhes numa janela; foto sempre à mão, mesmo com post */}
                      <div style={{ display: 'flex', gap: 6 }}>
                        {podeEditar && <button type="button" onClick={() => setCriar({ origem: 'data', data: x })} style={{ ...bt(T1), flex: 1, justifyContent: 'center', minHeight: 34, fontSize: 12.5 }}>{ic('fa-camera')}Mandar foto</button>}
                        <button type="button" onClick={() => setDetalhe(x)} style={{ ...bt(T1), flex: 1, justifyContent: 'center', minHeight: 34, fontSize: 12.5 }}>{ic('fa-circle-info')}Detalhes</button>
                      </div>
                    </div>
                  </div>
                );
                });
              })()}
            </div>
          </Secao>
          </>)}

          {legado && (<>
          {/* 02/12/2026 (José): 1 post de cada máquina do estoque */}
          <Secao icone="fa-tractor" cor="var(--nt-marca, #D7262C)" titulo="Máquinas em estoque" sub="Um post para cada modelo, sem preço. O story feito vai para Ideias: escolha o dia e marque Pronto">
            <MaquinasEstoque podeEditar={podeEditar} onGerado={carregar} onCriar={(chave) => setCriar({ origem: 'estoque', maquina: chave })}
              onAbrir={(id) => { const p = [...(posts || []), ...ideias].find((x) => x.id === id); if (p) abrirPost(p); else ir({ post: id, novo: null, promo: null }); }} />
          </Secao>
          </>)}

          {/* 07/12/2026 (José): biblioteca de pontos fortes de cada máquina (dos folders e manuais) + fila de assuntos */}
          {/* 07/12/2026 (redesign, Etapa 3): Pontos fortes virou sub-aba própria; aqui só na tela antiga */}
          {legado && (
          <Secao icone="fa-book-open" cor="var(--nt-marca, #D7262C)" titulo="Pontos fortes das máquinas" sub="Tirados dos folders, fichas técnicas e manuais (com a página). Aprove o que pode ir para anúncio; o robô só usa o aprovado">
            <BibliotecaPontos podeEditar={podeEditar} />
          </Secao>
          )}

          {legado && (<>
          <Secao icone="fa-lightbulb" cor="var(--nt-texto-2, #6B5547)" titulo={`Ideias (${ideias.length})`} sub="Posts sem dia marcado, guardados para quando faltar assunto. Abra e escolha o dia">
            {ideias.length ? (
              <div style={grade(240)}>{ideias.map((p) => chipPost(p, false))}</div>
            ) : <span style={{ fontSize: 13, color: T3 }}>Nenhuma ideia guardada. Em “Novo post”, deixe o dia em branco para guardar aqui.</span>}
            {podeEditar && <button style={{ ...bt(NEUTRO), width: 'fit-content' }} onClick={() => novoPost('')}>{ic('fa-plus')}Guardar uma ideia</button>}
          </Secao>
          </>)}
        </>
      )}
      {detalhe && (() => {
        const x = detalhe;
        const rotulo = { fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase' as const, color: T2 };
        return (
          <div role="dialog" aria-modal="true" onClick={() => setDetalhe(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(17,17,19,.45)', display: 'grid', placeItems: 'center', padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="np-entra"
              style={{ width: 'min(560px, 100%)', maxHeight: '88vh', overflowY: 'auto', background: 'var(--nt-superficie, #FFFFFF)', color: T1, borderRadius: 18, padding: 22, display: 'grid', gap: 18, boxShadow: '0 8px 28px rgba(17,17,19,.2)' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ display: 'grid', gap: 4, flex: 1 }}>
                  <span style={rotulo}>{nomeDia(x.d, { weekday: 'long', day: '2-digit', month: 'long' })}{x.ate ? ` até ${nomeDia(x.ate, { day: '2-digit', month: '2-digit' })}` : ''} · {x.evento ? 'Evento' : NOME_PRIOR[x.prior]}{x.confirmar ? ' · confirmar a data' : ''}</span>
                  <span style={{ fontSize: 19, fontWeight: 600, lineHeight: 1.25 }}>{x.nome}</span>
                </div>
                <button type="button" aria-label="Fechar" onClick={() => setDetalhe(null)} style={{ ...bt(T2), minHeight: 34, padding: '0 10px' }}>{ic('fa-xmark')}</button>
              </div>
              <span style={{ fontSize: 14.5, lineHeight: 1.55 }}>{x.ideia}</span>
              {guiaDe(x) && guia(x)}
              {!x.evento && <ReferenciasDaData dia={x.d} nome={x.nome} podeEditar={podeEditar} discreto />}
              {podeEditar && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
                  <button type="button" onClick={() => { setDetalhe(null); setCriar({ origem: 'data', data: x }); }} style={{ ...bt(MARCA, true), flex: 1, justifyContent: 'center', minHeight: 42 }}>{ic('fa-camera')}Mandar foto</button>
                  <button type="button" onClick={() => { setDetalhe(null); setCriar({ origem: 'data', data: x }); }} style={{ ...bt(T1), flex: 1, justifyContent: 'center', minHeight: 42 }}>{ic('fa-wand-magic-sparkles')}Criar sem foto</button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {criar && <CriarPost inicio={criar} vazios={vazios} datas={proximasAgro} onFechar={() => setCriar(null)} onMudou={carregar}
        onAbrirPost={(id) => { const p = [...(posts || []), ...ideias].find((x) => x.id === id); if (p) abrirPost(p); else ir({ post: id, novo: null, promo: null }); }} />}
    </div>
  );
}

/** 30/11/2026: espera a IA terminar a "nossa versão" (arte com Mahindra, feita em segundo plano). Confere a cada 15 s
 *  e, quando a arte existe, oferece recarregar (não recarrega sozinho para não perder o que a pessoa estiver digitando). */
function EsperaVersao({ id }: { id: string }) {
  const [pronta, setPronta] = useState(false);
  const [desde] = useState(() => Date.now());
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (pronta) return;
    const t = setInterval(async () => {
      setAgora(Date.now());
      const d = hoje();
      const res = await fetchAuth(`/api/marketing/posts?de=${d}&ate=${d}`);
      const j = await res.json().catch(() => ({}));
      const p = [...(j.posts || []), ...(j.ideias || [])].find((x: { id: string }) => x.id === id) as { midia?: Record<string, string> } | undefined;
      if (p?.midia?.feed) setPronta(true);
    }, 15_000);
    return () => clearInterval(t);
  }, [id, pronta]);
  const demorou = agora - desde > 4 * 60_000;
  return (
    <span style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 10, fontSize: 13, padding: '10px 14px', borderRadius: 10,
      background: pronta ? 'var(--nt-bom-suave, #E7F4EC)' : 'var(--nt-info-suave, #E6F0F8)', color: pronta ? 'var(--nt-bom, #2E7D4F)' : 'var(--nt-info, #1F6FA8)' }}>
      {pronta ? (
        <>
          <i className="fa-solid fa-circle-check" /> A nossa versão ficou pronta: arte com trator Mahindra e texto novo.
          <button type="button" onClick={() => window.location.reload()} style={{ ...bt(BOM, true), minHeight: 36 }}>Ver a arte</button>
        </>
      ) : demorou ? (
        <><i className="fa-solid fa-circle-info" /> A IA está demorando. Se não aparecer, use “Editar arte” para fazer à mão.</>
      ) : (
        <><i className="fa-solid fa-spinner fa-spin" /> A IA está fazendo a nossa versão com trator Mahindra (1 a 2 minutos). Pode continuar mexendo; avisamos aqui.</>
      )}
    </span>
  );
}

/** 30/11/2026 (José: "assim que eu clicar para ver a ideia eu preciso conseguir expandir para ver a referência e o que a
 *  IA gerou e comparar as duas"). Miniaturas lado a lado; tocando abre as duas grandes, uma do lado da outra. */
function CompararVersao({ referencia, nossa, link }: { referencia: string; nossa: string | null; link: string | null }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);
  const lado = (rot: string, url: string | null, grande: boolean) => (
    <span style={{ display: 'grid', gap: 6, alignContent: 'start', minWidth: 0 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: grande ? '#fff' : T2 }}>{rot}</span>
      {url
        /* eslint-disable-next-line @next/next/no-img-element */
        ? <img src={url} alt={rot} style={{ width: '100%', maxHeight: grande ? '80vh' : undefined, objectFit: 'contain', borderRadius: 12, display: 'block', background: grande ? 'transparent' : SUP2 }} />
        : <span style={{ aspectRatio: '4 / 5', borderRadius: 12, background: grande ? 'rgba(255,255,255,.08)' : SUP2, display: 'grid', placeItems: 'center', fontSize: 13, color: grande ? '#ddd' : T3, padding: 12, textAlign: 'center' }}>A IA ainda está fazendo a nossa versão</span>}
    </span>
  );
  return (
    <>
      <div style={{ display: 'grid', gap: 10 }}>
        <button type="button" onClick={() => setAberto(true)} title="Comparar em tamanho grande"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: 0, border: 'none', background: 'transparent', cursor: 'zoom-in', textAlign: 'left', font: 'inherit' }}>
          {lado('Referência (concorrente)', referencia, false)}
          {lado('Nossa versão (IA)', nossa, false)}
        </button>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setAberto(true)} style={bt(T1)}>{ic('fa-up-right-and-down-left-from-center')}Comparar grande</button>
          {link && <a href={link} target="_blank" rel="noreferrer" style={{ ...bt(T2), textDecoration: 'none' }}><i className="fa-brands fa-instagram" /> Abrir a referência no Instagram</a>}
        </span>
      </div>
      {aberto && (
        <div role="dialog" aria-modal="true" onClick={() => setAberto(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(11,11,12,.92)', overflowY: 'auto', padding: '16px 12px' }}>
          <div className="np-entra" style={{ maxWidth: 1400, margin: '0 auto', display: 'grid', gap: 12 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ flex: 1, color: '#fff', fontSize: 17, fontWeight: 600 }}>Referência × nossa versão</span>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(false)} style={{ ...bt('#fff'), minHeight: 40, padding: '0 12px', color: '#fff', borderColor: 'rgba(255,255,255,.4)' }}>{ic('fa-xmark')}</button>
            </span>
            <div onClick={(e) => e.stopPropagation()} style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', alignItems: 'start' }}>
              {lado('Referência (concorrente)', referencia, true)}
              {lado('Nossa versão (IA)', nossa, true)}
            </div>
            <span style={{ color: '#bbb', fontSize: 13, textAlign: 'center' }}>Toque fora das imagens ou aperte Esc para fechar.</span>
          </div>
        </div>
      )}
    </>
  );
}
