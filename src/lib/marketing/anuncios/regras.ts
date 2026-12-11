// =============================================================================
// Anúncios das máquinas (Marketing, 10/12/2026): regras PURAS (sem banco), usadas na tela e no servidor.
//
// Decisões do José (11 rodadas, plano "Anúncios de máquinas"):
// - a máquina vem do ESTOQUE REAL (empresa_painel área 'maquinas', o mesmo do Pátio), NOVA e CASTRO juntas;
// - novo e implemento iguais = anúncio do MODELO; usado/seminovo = anúncio da UNIDADE (cada um é único);
// - Reservada = Pedido de Máquinas aberto; Vendida = faturado/saiu do estoque → anúncio Ativo vira "Pendente de remoção";
// - "Sem divulgação" = 3 dias no estoque sem anúncio ativo; renovação com prazo POR CANAL; meta de canais POR TIPO;
// - usado só anuncia com ficha + fotos reais; preço é um por máquina (digitado); diferença = alerta na tela.
// =============================================================================

export type TipoMaquina = 'trator' | 'implemento' | 'usado';
export type StatusMaquina = 'disponivel' | 'reservada' | 'vendida';
export type StatusAnuncio = 'ativo' | 'pausado' | 'expirado' | 'pendente_remocao' | 'removido';
export type TipoCanal = 'gratuito' | 'pago' | 'grupo';

export const ROTULO_TIPO: Record<TipoMaquina, string> = { trator: 'Trator novo', implemento: 'Implemento novo', usado: 'Usado / seminovo' };
export const ROTULO_STATUS: Record<StatusAnuncio, string> = {
  ativo: 'Ativo', pausado: 'Pausado', expirado: 'Expirado', pendente_remocao: 'Pendente de remoção', removido: 'Removido',
};
export const ROTULO_STATUS_MAQUINA: Record<StatusMaquina, string> = { disponivel: 'Disponível', reservada: 'Reservada', vendida: 'Vendida' };

/** Dias no estoque sem anúncio ativo até virar "Sem divulgação". */
export const DIAS_SEM_DIVULGACAO = 3;
/** Reservada há mais que isto → "pausar anúncios" para os donos (configurável na Fase 1). */
export const DIAS_RESERVA_LONGA = 7;

export interface Canal {
  id: string;
  nome: string;
  tipo: TipoCanal;
  /** depois de tantos dias sem renovar, pede "Renovar" */
  renovarDias: number;
  /** o robô consegue abrir o link sem login (OLX, Mercado Livre) */
  confereLink: boolean;
  /** entra sozinho (posts do Marketing): não se registra à mão */
  automatico?: boolean;
}

/** Lista inicial (a mesma do seed do sql/marketing-anuncios.sql). Os grupos do Facebook entram pela tela. */
export const CANAIS_PADRAO: Canal[] = [
  { id: 'olx', nome: 'OLX', tipo: 'gratuito', renovarDias: 15, confereLink: true },
  { id: 'mercadolivre', nome: 'Mercado Livre', tipo: 'pago', renovarDias: 30, confereLink: true },
  { id: 'fb-marketplace', nome: 'Facebook Marketplace', tipo: 'gratuito', renovarDias: 7, confereLink: false },
  { id: 'wa-status', nome: 'WhatsApp · status', tipo: 'gratuito', renovarDias: 3, confereLink: false },
  { id: 'wa-grupos', nome: 'WhatsApp · grupos de clientes', tipo: 'grupo', renovarDias: 7, confereLink: false },
  { id: 'marketing', nome: 'Instagram/Facebook (Marketing)', tipo: 'gratuito', renovarDias: 30, confereLink: false, automatico: true },
];

/** Canais obrigatórios por tipo de máquina (configurável na Fase 1). */
export const META_PADRAO: Record<TipoMaquina, string[]> = {
  trator: ['olx', 'mercadolivre', 'fb-marketplace', 'wa-status'],
  implemento: ['olx', 'fb-marketplace', 'wa-status'],
  usado: ['olx', 'mercadolivre', 'fb-marketplace', 'wa-status'],
};

/** Números configuráveis (mkt_anuncio_config). */
export interface Limites { diasSemDivulgacao: number; diasReservaLonga: number }
export const LIMITES_PADRAO: Limites = { diasSemDivulgacao: DIAS_SEM_DIVULGACAO, diasReservaLonga: DIAS_RESERVA_LONGA };

/** Item do estoque como sai do servidor (uma linha por produto da Omie). */
export interface ItemEstoque {
  codigo: string;          // SKU (máquina é cadastrada por chassi/série)
  codigoProduto: number;   // id na Omie
  conta: string;           // 'nova' | 'castro'
  descricao: string;
  familia: string;
  marca: string;
  estoque: number;
  dias: number;            // dias em estoque
  foto: string | null;
  valorOmie: number;
  /** nome do modelo sem série/chassi (termoFoto do servidor) */
  modelo: string;
}

export interface Maquina {
  id: string;
  unidade: 'modelo' | 'unidade';
  nome: string;
  descricao: string;
  tipo: TipoMaquina;
  marca: string;
  empresas: string[];
  qtd: number;
  dias: number;
  foto: string | null;
  codigos: string[];
  status: StatusMaquina;
  /** dias desde que a reserva começou (null = não reservada) */
  reservadaDias: number | null;
  /** pedido de máquina que reservou / vendeu (PVM-0001) */
  pedido: string | null;
  /** valor de venda na Omie (só referência: o preço anunciado é digitado no módulo) */
  valorOmie: number;
  /** preço anunciado (digitado; null = falta preço) */
  preco: number | null;
  /** usado: ficha preenchida e fotos do roteiro */
  ficha: { completa: boolean; fotos: number } | null;
  /** posts do Marketing (Instagram/Facebook) nos últimos 30 dias */
  postsMarketing: number;
  /** saiu do estoque, mas há compra para o estoque a caminho na SC (ex.: "SC #36"): não conta como vendida */
  aCaminho?: string | null;
}

export interface Anuncio {
  id: string;
  codigo: string;          // código curto do link do WhatsApp (A123)
  maquinaId: string;
  canalId: string;
  link: string;
  conta: string;           // "Conta da Nova" ou "Perfil de Fulano"
  dono: string;
  donoId?: string | null;
  donoAtivo: boolean;
  publicadoEm: string;     // AAAA-MM-DD
  renovadoEm: string | null;
  preco: number | null;
  status: StatusAnuncio;
  observacao?: string;
  /** pago: valor e período */
  custo?: number | null;
  /** última conferência do link pelo robô (OLX e Mercado Livre) */
  conferencia?: { situacao: SituacaoLink; em: string; detalhe: string | null } | null;
}

/** Roteiro fixo das fotos do usado (falta foto = não anuncia). */
export const ROTEIRO_FOTOS_USADO = ['Frente', 'Traseira', 'Lateral esquerda', 'Lateral direita', 'Painel com horímetro', 'Pneus / rodado', 'Motor'];

// ------------------------------------------------------------------ nomes e tipo

const semAcento = (s: unknown) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '');

/** chave do modelo: "ROCADEIRA KDD 150 S" → "ROCADEIRA KDD 150 S" (sem acento, só letras/números) */
export function chaveModelo(modelo: string): string {
  return semAcento(modelo).toUpperCase().replace(/\bANO\b.*$/, '').replace(/[^A-Z0-9]+/g, ' ').trim().slice(0, 60);
}

/** "ROCADEIRA KD 132 (RMB)" → "Roçadeira KD 132 (RMB)" (igual ao robô do Marketing, para casar com site_posts.maquina) */
export function nomeBonito(s: string): string {
  return String(s || '').toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
    .replace(/\b(Kd|Kdd|Hd|Ii|Atv|Utv|Lts|Gat|Arbo)\b/g, (x) => x.toUpperCase())
    .replace(/Rocadeira/g, 'Roçadeira');
}

/** Usado = família "Seminovo/Usado" ou código "USA-…"; trator = família de trator ou modelo Mahindra; resto = implemento. */
export function classificarTipo(i: Pick<ItemEstoque, 'familia' | 'descricao' | 'codigo' | 'modelo'>): TipoMaquina {
  const fam = semAcento(i.familia).toLowerCase();
  if (/seminov|usad/.test(fam) || /^USA-/i.test(i.codigo)) return 'usado';
  if (fam.includes('trator') || /^(trator\s+)?mahindra\b|^(JIVO|[4-9]\d{3}E?)\b/i.test(i.modelo.trim())) return 'trator';
  return 'implemento';
}

// ------------------------------------------------------------------ agrupamento

export interface Reserva { codigo?: string; codigoProduto?: number; desde: string; pedido: string }

/**
 * Itens do estoque → máquinas do módulo. Usado = uma por unidade; novo = uma por modelo (soma as unidades,
 * junta as empresas). Modelo só fica Reservado quando TODAS as unidades estão reservadas.
 */
export function agruparMaquinas(itens: ItemEstoque[], reservas: Reserva[], hoje: string): Maquina[] {
  const reservaDe = (i: ItemEstoque) => reservas.find((r) => (r.codigo && r.codigo === i.codigo) || (r.codigoProduto && r.codigoProduto === i.codigoProduto)) || null;
  const out = new Map<string, Maquina & { _reservadas: number; _reserva: Reserva | null }>();
  for (const it of itens) {
    const tipo = classificarTipo(it);
    const usado = tipo === 'usado';
    const chave = chaveModelo(it.modelo || it.descricao);
    if (!chave) continue;
    const id = usado ? `u:${it.conta}:${it.codigo}` : `m:${chave}`;
    const r = reservaDe(it);
    const qtd = Math.max(1, Number(it.estoque) || 1);
    const empresa = String(it.conta || '').toUpperCase();
    const atual = out.get(id);
    if (atual) {
      atual.qtd += qtd;
      atual.dias = Math.max(atual.dias, it.dias || 0);
      if (!atual.empresas.includes(empresa)) atual.empresas.push(empresa);
      atual.codigos.push(it.codigo);
      if (!atual.foto && it.foto) atual.foto = it.foto;
      if (r) { atual._reservadas += qtd; atual._reserva = atual._reserva && atual._reserva.desde < r.desde ? atual._reserva : r; }
      continue;
    }
    out.set(id, {
      id, unidade: usado ? 'unidade' : 'modelo', nome: nomeBonito(it.modelo || it.descricao), descricao: it.descricao, tipo,
      marca: it.marca || '', empresas: [empresa], qtd, dias: it.dias || 0, foto: it.foto || null, codigos: [it.codigo],
      status: 'disponivel', reservadaDias: null, pedido: null, valorOmie: Number(it.valorOmie) || 0, preco: null,
      ficha: usado ? { completa: false, fotos: 0 } : null, postsMarketing: 0,
      _reservadas: r ? qtd : 0, _reserva: r,
    });
  }
  return [...out.values()].map(({ _reservadas, _reserva, ...m }) => {
    if (_reserva && _reservadas >= m.qtd) {
      return { ...m, status: 'reservada' as const, reservadaDias: diasEntre(_reserva.desde, hoje), pedido: _reserva.pedido };
    }
    return m;
  });
}

// ------------------------------------------------------------------ datas

/** dias inteiros entre duas datas (AAAA-MM-DD ou ISO); nunca negativo */
export function diasEntre(de: string, ate: string): number {
  const a = Date.parse(`${de.slice(0, 10)}T12:00:00Z`), b = Date.parse(`${ate.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 864e5));
}

export function somarDias(dia: string, n: number): string {
  return new Date(Date.parse(`${dia.slice(0, 10)}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
}

// ------------------------------------------------------------------ status e alertas

/** Máquina vendida derruba o anúncio ativo para "Pendente de remoção" (vale na leitura, sem esperar gravar). */
export function statusEfetivo(a: Pick<Anuncio, 'status'>, m: Pick<Maquina, 'status'> | undefined): StatusAnuncio {
  if (m?.status === 'vendida' && (a.status === 'ativo' || a.status === 'pausado')) return 'pendente_remocao';
  return a.status;
}

/** dias desde a última vez que o anúncio subiu (renovado ou publicado) */
export function diasSemRenovar(a: Pick<Anuncio, 'publicadoEm' | 'renovadoEm'>, hoje: string): number {
  return diasEntre(a.renovadoEm || a.publicadoEm, hoje);
}

export function precisaRenovar(a: Anuncio, canal: Canal | undefined, m: Maquina | undefined, hoje: string): boolean {
  if (!canal || canal.automatico) return false;
  return statusEfetivo(a, m) === 'ativo' && diasSemRenovar(a, hoje) > canal.renovarDias;
}

/** O anúncio está no ar (conta como divulgação)? */
export function estaNoAr(a: Anuncio, m: Maquina | undefined): boolean {
  const s = statusEfetivo(a, m);
  return s === 'ativo';
}

export type AlertaAnuncio = 'renovar' | 'pendente_remocao' | 'conta_saiu' | 'preco_diferente' | 'duplicado' | 'pausar_reserva';
export type AlertaMaquina = 'sem_divulgacao' | 'falta_preco' | 'falta_ficha' | 'reservada_longa' | 'pendente_remocao' | 'abaixo_meta';

export const ROTULO_ALERTA: Record<AlertaAnuncio | AlertaMaquina, string> = {
  renovar: 'Renovar', pendente_remocao: 'Pendente de remoção', conta_saiu: 'Conta de quem saiu', preco_diferente: 'Preço diferente',
  duplicado: 'Duplicado', pausar_reserva: 'Pausar (reservada)', sem_divulgacao: 'Sem divulgação', falta_preco: 'Falta preço',
  falta_ficha: 'Falta ficha/fotos', reservada_longa: 'Reservada há muito tempo', abaixo_meta: 'Abaixo da meta',
};

export interface Contexto {
  maquinas: Maquina[];
  anuncios: Anuncio[];
  canais: Canal[];
  meta: Record<TipoMaquina, string[]>;
  hoje: string;
  limites?: Limites;
}

const lim = (ctx: Pick<Contexto, 'limites'>) => ctx.limites || LIMITES_PADRAO;

const mapa = <T extends { id: string }>(l: T[]) => new Map(l.map((x) => [x.id, x]));

export function alertasDoAnuncio(a: Anuncio, ctx: Contexto): AlertaAnuncio[] {
  const m = ctx.maquinas.find((x) => x.id === a.maquinaId);
  const canal = ctx.canais.find((c) => c.id === a.canalId);
  const s = statusEfetivo(a, m);
  const out: AlertaAnuncio[] = [];
  if (s === 'pendente_remocao') out.push('pendente_remocao');
  if (precisaRenovar(a, canal, m, ctx.hoje)) out.push('renovar');
  if (s === 'ativo' && !a.donoAtivo) out.push('conta_saiu');
  if (s === 'ativo' && m?.preco != null && a.preco != null && Math.abs(m.preco - a.preco) >= 0.01) out.push('preco_diferente');
  if (s === 'ativo' && m?.status === 'reservada' && (m.reservadaDias ?? 0) > lim(ctx).diasReservaLonga) out.push('pausar_reserva');
  if (s === 'ativo' && ctx.anuncios.some((b) => b.id !== a.id && b.maquinaId === a.maquinaId && b.canalId === a.canalId && statusEfetivo(b, m) === 'ativo')) out.push('duplicado');
  return out;
}

/** Cobertura da meta: canais obrigatórios do tipo com anúncio no ar (o canal automático do Marketing conta pelos posts). */
export function cobertura(m: Maquina, ctx: Contexto): { meta: string[]; feitos: string[]; faltam: string[]; pct: number } {
  const meta = ctx.meta[m.tipo] || [];
  const noAr = new Set(ctx.anuncios.filter((a) => a.maquinaId === m.id && estaNoAr(a, m)).map((a) => a.canalId));
  if (m.postsMarketing > 0) noAr.add('marketing');
  const feitos = meta.filter((c) => noAr.has(c));
  const faltam = meta.filter((c) => !noAr.has(c));
  return { meta, feitos, faltam, pct: meta.length ? Math.round((feitos.length / meta.length) * 100) : 100 };
}

/** anúncios no ar da máquina (inclui os posts do Marketing como 1) */
export function ativosDaMaquina(m: Maquina, ctx: Contexto): number {
  return ctx.anuncios.filter((a) => a.maquinaId === m.id && estaNoAr(a, m)).length + (m.postsMarketing > 0 ? 1 : 0);
}

export function alertasDaMaquina(m: Maquina, ctx: Contexto): AlertaMaquina[] {
  const out: AlertaMaquina[] = [];
  const dela = ctx.anuncios.filter((a) => a.maquinaId === m.id);
  if (dela.some((a) => statusEfetivo(a, m) === 'pendente_remocao')) out.push('pendente_remocao');
  if (m.status === 'vendida') return out;
  // sem unidade no estoque esperando a compra (SC): não cobra anunciar nem a meta
  const esperando = m.qtd === 0 && !!m.aCaminho;
  if (!esperando && ativosDaMaquina(m, ctx) === 0 && m.dias >= lim(ctx).diasSemDivulgacao) out.push('sem_divulgacao');
  if (m.preco == null) out.push('falta_preco');
  if (m.tipo === 'usado' && !m.ficha?.completa) out.push('falta_ficha');
  if (m.status === 'reservada' && (m.reservadaDias ?? 0) > lim(ctx).diasReservaLonga) out.push('reservada_longa');
  const c = cobertura(m, ctx);
  if (!esperando && c.faltam.length && ativosDaMaquina(m, ctx) > 0) out.push('abaixo_meta');
  return out;
}

/** Pode registrar anúncio desta máquina? (usado sem ficha/fotos não anuncia; vendida não anuncia) */
export function podeAnunciar(m: Maquina): { ok: boolean; motivo?: string } {
  if (m.status === 'vendida') return { ok: false, motivo: 'Máquina vendida' };
  if (m.tipo === 'usado' && !m.ficha?.completa) return { ok: false, motivo: `Falta a ficha e as ${ROTEIRO_FOTOS_USADO.length} fotos do roteiro` };
  return { ok: true };
}

/** Duplicado: mesma máquina e canal já no ar (devolve quem anunciou, para a tela pedir o motivo). */
export function duplicadoDe(maquinaId: string, canalId: string, ctx: Contexto): Anuncio | null {
  const m = ctx.maquinas.find((x) => x.id === maquinaId);
  return ctx.anuncios.find((a) => a.maquinaId === maquinaId && a.canalId === canalId && statusEfetivo(a, m) === 'ativo') || null;
}

// ------------------------------------------------------------------ fila de tarefas do dia

export type TipoTarefa = 'remover' | 'pausar' | 'anunciar' | 'renovar' | 'completar_ficha' | 'definir_preco' | 'trocar_conta' | 'corrigir_preco' | 'completar_meta';

export interface Tarefa {
  id: string;
  tipo: TipoTarefa;
  /** 1 = mais urgente */
  urgencia: number;
  maquinaId: string;
  anuncioId?: string;
  canalId?: string;
  titulo: string;
  detalhe: string;
  /** de quem é a tarefa (dono do anúncio; null = Marketing/responsável da configuração) */
  dono: string | null;
  donoId?: string | null;
}

export const ROTULO_TAREFA: Record<TipoTarefa, string> = {
  remover: 'Remover anúncio', pausar: 'Pausar anúncio', anunciar: 'Anunciar', renovar: 'Renovar', completar_ficha: 'Completar ficha e fotos',
  definir_preco: 'Definir preço', trocar_conta: 'Passar para outra conta', corrigir_preco: 'Corrigir o preço', completar_meta: 'Completar a meta',
};

/** O que fazer hoje, do mais urgente ao menos: remover > pausar > anunciar > renovar > ficha > preço > conta > meta. */
export function tarefasDoDia(ctx: Contexto): Tarefa[] {
  const ms = mapa(ctx.maquinas), cs = mapa(ctx.canais);
  const out: Tarefa[] = [];
  for (const a of ctx.anuncios) {
    const m = ms.get(a.maquinaId), canal = cs.get(a.canalId);
    if (!m) continue;
    const al = alertasDoAnuncio(a, ctx);
    const onde = canal?.nome || a.canalId;
    if (al.includes('pendente_remocao')) out.push({ id: `rem:${a.id}`, tipo: 'remover', urgencia: 1, maquinaId: m.id, anuncioId: a.id, canalId: a.canalId, titulo: `Remover de ${onde}`, detalhe: `${m.nome} foi vendida${m.pedido ? ` (${m.pedido})` : ''}`, dono: a.dono, donoId: a.donoId });
    else if (al.includes('pausar_reserva')) out.push({ id: `pau:${a.id}`, tipo: 'pausar', urgencia: 2, maquinaId: m.id, anuncioId: a.id, canalId: a.canalId, titulo: `Pausar em ${onde}`, detalhe: `Reservada há ${m.reservadaDias} dias${m.pedido ? ` (${m.pedido})` : ''}`, dono: a.dono, donoId: a.donoId });
    if (al.includes('renovar')) out.push({ id: `ren:${a.id}`, tipo: 'renovar', urgencia: 4, maquinaId: m.id, anuncioId: a.id, canalId: a.canalId, titulo: `Renovar em ${onde}`, detalhe: `${diasSemRenovar(a, ctx.hoje)} dias sem subir (prazo do canal: ${canal?.renovarDias} dias)`, dono: a.dono, donoId: a.donoId });
    if (al.includes('conta_saiu')) out.push({ id: `con:${a.id}`, tipo: 'trocar_conta', urgencia: 6, maquinaId: m.id, anuncioId: a.id, canalId: a.canalId, titulo: `Anúncio em conta de quem saiu (${onde})`, detalhe: `${a.conta}: tire do ar e anuncie numa conta da Nova`, dono: null });
    if (al.includes('preco_diferente')) out.push({ id: `pre:${a.id}`, tipo: 'corrigir_preco', urgencia: 7, maquinaId: m.id, anuncioId: a.id, canalId: a.canalId, titulo: `Preço diferente em ${onde}`, detalhe: `Anúncio ${moeda(a.preco)} · máquina ${moeda(m.preco)}`, dono: a.dono, donoId: a.donoId });
  }
  for (const m of ctx.maquinas) {
    const al = alertasDaMaquina(m, ctx);
    if (al.includes('sem_divulgacao')) out.push({ id: `anu:${m.id}`, tipo: 'anunciar', urgencia: 3, maquinaId: m.id, titulo: 'Anunciar', detalhe: `${m.dias} dias no estoque sem nenhum anúncio`, dono: null });
    if (al.includes('falta_ficha')) out.push({ id: `fic:${m.id}`, tipo: 'completar_ficha', urgencia: 5, maquinaId: m.id, titulo: 'Completar ficha e fotos', detalhe: `Usado só anuncia com a ficha e as ${ROTEIRO_FOTOS_USADO.length} fotos do roteiro`, dono: null });
    if (al.includes('falta_preco')) out.push({ id: `prc:${m.id}`, tipo: 'definir_preco', urgencia: 5, maquinaId: m.id, titulo: 'Definir preço', detalhe: m.valorOmie ? `Na Omie: ${moeda(m.valorOmie)} (só referência)` : 'Sem preço na Omie', dono: null });
    if (al.includes('abaixo_meta')) {
      const c = cobertura(m, ctx);
      out.push({ id: `met:${m.id}`, tipo: 'completar_meta', urgencia: 8, maquinaId: m.id, titulo: `Faltam ${c.faltam.length} canal(is) da meta`, detalhe: c.faltam.map((id) => cs.get(id)?.nome || id).join(' · '), dono: null });
    }
  }
  return out.sort((a, b) => a.urgencia - b.urgencia || a.titulo.localeCompare(b.titulo));
}

// ------------------------------------------------------------------ números do topo

export interface Kpis {
  disponiveis: number;
  anunciadas: number;
  ativos: number;
  semAnuncio: number;
  pendentesRemocao: number;
  coberturaMedia: number;
}

export function kpis(ctx: Contexto): Kpis {
  const vivas = ctx.maquinas.filter((m) => m.status !== 'vendida');
  const anunciadas = vivas.filter((m) => ativosDaMaquina(m, ctx) > 0);
  const ms = mapa(ctx.maquinas);
  const ativos = ctx.anuncios.filter((a) => estaNoAr(a, ms.get(a.maquinaId))).length;
  const pend = ctx.anuncios.filter((a) => statusEfetivo(a, ms.get(a.maquinaId)) === 'pendente_remocao').length;
  const cob = vivas.length ? Math.round(vivas.reduce((s, m) => s + cobertura(m, ctx).pct, 0) / vivas.length) : 0;
  return {
    disponiveis: vivas.length, anunciadas: anunciadas.length, ativos,
    semAnuncio: vivas.filter((m) => alertasDaMaquina(m, ctx).includes('sem_divulgacao')).length,
    pendentesRemocao: pend, coberturaMedia: cob,
  };
}

// ------------------------------------------------------------------ canal pelo link (carga por links colados)

/** Reconhece o canal pelo endereço colado (null = não sei: a pessoa escolhe). */
export function canalDoLink(url: string): string | null {
  const u = String(url || '').toLowerCase();
  if (/(^|\.|\/\/)olx\.com\.br/.test(u)) return 'olx';
  if (/mercadolivre\.com\.br|mercadolibre\.com|produto\.mercadolivre/.test(u)) return 'mercadolivre';
  if (/facebook\.com\/marketplace|fb\.com\/marketplace/.test(u)) return 'fb-marketplace';
  if (/facebook\.com\/groups\//.test(u)) return 'fb-grupo';
  if (/wa\.me|whatsapp\.com/.test(u)) return 'wa-grupos';
  return null;
}

// ------------------------------------------------------------------ usado: ficha + fotos

export interface Ficha { ano?: string; horimetro?: string; estado?: string; pneus?: string; opcionais?: string; observacoes?: string }
/** Campos obrigatórios da ficha (opcionais e observações podem ficar vazios). */
export const CAMPOS_FICHA: { id: keyof Ficha; rotulo: string; obrigatorio: boolean }[] = [
  { id: 'ano', rotulo: 'Ano', obrigatorio: true },
  { id: 'horimetro', rotulo: 'Horímetro (horas)', obrigatorio: true },
  { id: 'estado', rotulo: 'Estado geral', obrigatorio: true },
  { id: 'pneus', rotulo: 'Pneus / rodado', obrigatorio: true },
  { id: 'opcionais', rotulo: 'Opcionais', obrigatorio: false },
  { id: 'observacoes', rotulo: 'Observações', obrigatorio: false },
];
export const ESTADOS_USADO = ['Ótimo', 'Bom', 'Regular', 'Precisa de reforma'];

/** O que falta para o usado poder anunciar (vazio = completa). */
export function faltasDaFicha(ficha: Ficha | null | undefined, posicoesComFoto: number[]): string[] {
  const out: string[] = [];
  for (const c of CAMPOS_FICHA) if (c.obrigatorio && !String(ficha?.[c.id] ?? '').trim()) out.push(c.rotulo);
  ROTEIRO_FOTOS_USADO.forEach((r, i) => { if (!posicoesComFoto.includes(i)) out.push(`Foto: ${r}`); });
  return out;
}

// ------------------------------------------------------------------ saída do estoque = vendida

/**
 * A máquina sumiu do estoque: está vendida? Usado (unidade única) = na hora. Modelo novo = só depois de
 * `esperaHoras` (pode chegar outra unidade ou o estoque ser recalculado), para não pedir remoção à toa.
 */
export function vendidaPelaSaida(unidade: Maquina['unidade'], saiuEm: string | null, agoraMs: number, esperaHoras = 24): boolean {
  if (!saiuEm) return false;
  if (unidade === 'unidade') return true;
  const t = Date.parse(saiuEm);
  return Number.isFinite(t) && agoraMs - t >= esperaHoras * 36e5;
}

// ------------------------------------------------------------------ carga por links: máquina pelo título

const palavras = (s: string) => semAcento(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2);

/** Sugere a máquina pelo título do anúncio (OLX/ML): mais palavras do modelo dentro do título. null = não sei. */
export function sugerirMaquina(titulo: string, maquinas: Pick<Maquina, 'id' | 'nome' | 'status'>[]): string | null {
  const t = new Set(palavras(titulo));
  if (!t.size) return null;
  let melhor: { id: string; nota: number } | null = null;
  for (const m of maquinas) {
    if (m.status === 'vendida') continue;
    const ws = palavras(m.nome);
    if (!ws.length) continue;
    const casadas = ws.filter((w) => t.has(w));
    // número do modelo (ex.: 6075, 150) pesa mais: é o que diferencia
    const nota = casadas.reduce((s, w) => s + (/\d/.test(w) ? 3 : 1), 0) / ws.reduce((s, w) => s + (/\d/.test(w) ? 3 : 1), 0);
    if (nota >= 0.6 && (!melhor || nota > melhor.nota)) melhor = { id: m.id, nota };
  }
  return melhor?.id || null;
}

/** Link de WhatsApp da loja com o código do anúncio (o Tratorilson reconhece "A123" na Fase 3).
 *  ⚠️ O número padrão é o do Pós-Vendas ((14) 3351-6049): confirmar o número do NovaZap na Fase 3. */
export function linkWhatsApp(codigo: string, numeroLoja = '551433516049'): string {
  return `https://wa.me/${numeroLoja}?text=${encodeURIComponent(`Olá! Vi o anúncio ${codigo} e quero saber mais.`)}`;
}

export function moeda(v: number | null | undefined): string {
  return v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}


// =============================================================================
// Fase 2 (11/12/2026): robôs — conferência dos links, compra a caminho na SC e resumo da manhã.
// =============================================================================

// ------------------------------------------------------------------ conferência do link

export type SituacaoLink = 'no_ar' | 'fora' | 'incerto';
export const ROTULO_SITUACAO_LINK: Record<SituacaoLink, string> = { no_ar: 'Link no ar', fora: 'Link fora do ar', incerto: 'Robô não conseguiu conferir' };

/** Frases que OLX e Mercado Livre mostram quando o anúncio acabou (a página às vezes responde 200). */
const FORA_DO_AR = [
  /an[uú]ncio\s+(n[aã]o\s+est[aá]\s+mais\s+dispon[ií]vel|foi\s+(removido|exclu[ií]do|desativado)|expirou|inativo)/i,
  /este\s+an[uú]ncio\s+(j[aá]\s+)?(foi\s+vendido|n[aã]o\s+existe)/i,
  /publica[cç][aã]o\s+(finalizada|pausada|encerrada|inativa)/i,
  /an[uú]ncio\s+pausado/i,
  /item\s+(n[aã]o\s+(est[aá]\s+)?dispon[ií]vel|finalizado)/i,
  /p[aá]gina\s+n[aã]o\s+encontrada/i,
];

export interface RespostaLink { status: number; urlFinal: string; html: string }

/**
 * Lê a resposta do link e diz se o anúncio está no ar. Conservador: na dúvida (bloqueio, erro do servidor,
 * página sem o anúncio mas sem a frase de "acabou") devolve 'incerto' e o robô não mexe em nada.
 */
export function situacaoDoLink(canalId: string, linkOriginal: string, r: RespostaLink | null): { situacao: SituacaoLink; motivo: string } {
  if (!r) return { situacao: 'incerto', motivo: 'sem resposta (tempo esgotado ou rede)' };
  if (r.status === 404 || r.status === 410) return { situacao: 'fora', motivo: `a página respondeu ${r.status} (não existe)` };
  if (r.status === 401 || r.status === 403 || r.status === 429) return { situacao: 'incerto', motivo: `o site bloqueou o robô (${r.status})` };
  if (r.status >= 500) return { situacao: 'incerto', motivo: `o site estava fora (${r.status})` };
  if (r.status < 200 || r.status >= 400) return { situacao: 'incerto', motivo: `resposta ${r.status}` };
  const html = r.html.slice(0, 400_000);
  if (/captcha|cf-challenge|access denied|robot check/i.test(html) && !/og:title/i.test(html)) return { situacao: 'incerto', motivo: 'o site pediu verificação (captcha)' };
  const frase = FORA_DO_AR.find((rx) => rx.test(html));
  if (frase) return { situacao: 'fora', motivo: `a página diz "${(html.match(frase)?.[0] || '').slice(0, 60)}"` };
  // anúncio da OLX/ML que acabou costuma redirecionar para a busca/lista: o endereço final perde o id do anúncio
  const id = idDoAnuncio(canalId, linkOriginal);
  if (id && !r.urlFinal.includes(id) && idDoAnuncio(canalId, r.urlFinal) == null) return { situacao: 'fora', motivo: 'o link voltou para a lista de anúncios (o anúncio sumiu)' };
  return { situacao: 'no_ar', motivo: 'a página do anúncio abriu' };
}

/** Número do anúncio no endereço (OLX: "-1234567890"; ML: "MLB-1234567890" ou "MLB1234567890"). */
export function idDoAnuncio(canalId: string, url: string): string | null {
  const u = String(url || '');
  if (canalId === 'mercadolivre') return u.match(/MLB-?(\d{6,})/i)?.[1] || null;
  if (canalId === 'olx') return u.match(/-(\d{8,})(?:[/?#]|$)/)?.[1] || null;
  return null;
}

/**
 * O que fazer com o resultado: 'fora' só age depois de 2 conferências seguidas (ou na hora quando a página
 * não existe: 404/410), para um tropeço do site não derrubar um anúncio que está no ar.
 */
export function decidirLink(situacao: SituacaoLink, motivo: string, foraVezesAntes: number): { foraVezes: number; agir: boolean } {
  if (situacao === 'no_ar') return { foraVezes: 0, agir: false };
  if (situacao === 'incerto') return { foraVezes: foraVezesAntes, agir: false };
  const foraVezes = foraVezesAntes + 1;
  return { foraVezes, agir: foraVezes >= 2 || /respondeu 4(04|10)/.test(motivo) };
}

// ------------------------------------------------------------------ compra a caminho (SC para o estoque)

export interface ScEmAndamento { numero: number; produto: string; modelo?: string | null; marca?: string | null }

/**
 * O modelo saiu do estoque, mas há SC "Compra para estoque" desse modelo em andamento (ou com PC emitido há
 * pouco): outra unidade vem aí, então os anúncios do modelo continuam. Só vale para MODELO (usado é único).
 */
export function compraACaminho(maquinaNome: string, scs: ScEmAndamento[]): ScEmAndamento | null {
  const alvo = palavras(maquinaNome);
  if (!alvo.length) return null;
  const peso = (w: string) => (/\d/.test(w) ? 3 : 1);
  const total = alvo.reduce((s, w) => s + peso(w), 0);
  let melhor: { sc: ScEmAndamento; nota: number } | null = null;
  for (const sc of scs) {
    const t = new Set(palavras(`${sc.produto} ${sc.marca || ''} ${sc.modelo || ''}`));
    const nota = alvo.filter((w) => t.has(w)).reduce((s, w) => s + peso(w), 0) / total;
    // o número do modelo (6075, 150…) tem de bater: "Roçadeira 150" não é "Roçadeira 180"
    const numeros = alvo.filter((w) => /\d/.test(w));
    if (numeros.length && !numeros.every((w) => t.has(w))) continue;
    if (nota >= 0.6 && (!melhor || nota > melhor.nota)) melhor = { sc, nota };
  }
  return melhor?.sc || null;
}

// ------------------------------------------------------------------ resumo da manhã

export interface PessoasResumo {
  /** tarefas gerais (anunciar, definir preço, completar a meta, conta de quem saiu) */
  resumoPara: string[];
  /** ficha e fotos do usado */
  responsavelUsado: string | null;
}

/** Tarefas do dia → por pessoa (id do usuário). Tarefa do dono vai para ele; as gerais para as pessoas do resumo. */
export function tarefasPorPessoa(tarefas: Tarefa[], pessoas: PessoasResumo): Map<string, Tarefa[]> {
  const out = new Map<string, Tarefa[]>();
  const add = (id: string | null | undefined, t: Tarefa) => { if (id) out.set(id, [...(out.get(id) || []), t]); };
  for (const t of tarefas) {
    if (t.donoId) { add(t.donoId, t); continue; }
    if (t.tipo === 'completar_ficha' && pessoas.responsavelUsado) { add(pessoas.responsavelUsado, t); continue; }
    for (const id of pessoas.resumoPara) add(id, t);
  }
  return out;
}

const ORDEM_RESUMO: TipoTarefa[] = ['remover', 'pausar', 'anunciar', 'renovar', 'completar_ficha', 'definir_preco', 'trocar_conta', 'corrigir_preco', 'completar_meta'];
const FRASE_RESUMO: Record<TipoTarefa, [string, string]> = {
  remover: ['para tirar do ar', 'para tirar do ar'], pausar: ['para pausar', 'para pausar'], anunciar: ['máquina sem anúncio', 'máquinas sem anúncio'],
  renovar: ['para renovar', 'para renovar'], completar_ficha: ['usado sem ficha/fotos', 'usados sem ficha/fotos'], definir_preco: ['sem preço', 'sem preço'],
  trocar_conta: ['em conta de quem saiu', 'em conta de quem saiu'], corrigir_preco: ['com preço diferente', 'com preço diferente'],
  completar_meta: ['abaixo da meta', 'abaixo da meta'],
};

/** "2 para tirar do ar · 3 para renovar" (na ordem de urgência). Vazio = nada a fazer. */
export function textoResumo(tarefas: Tarefa[]): string {
  const n = new Map<TipoTarefa, number>();
  for (const t of tarefas) n.set(t.tipo, (n.get(t.tipo) || 0) + 1);
  return ORDEM_RESUMO.filter((t) => n.get(t)).map((t) => { const q = n.get(t)!; return `${q} ${FRASE_RESUMO[t][q === 1 ? 0 : 1]}`; }).join(' · ');
}
