/* eslint-disable @typescript-eslint/no-explicit-any */
// =============================================================================
// MARKETING — Planta do evento (30/11/2026). Lib PURA (sem React, sem banco).
//
// A planta é o salão visto de cima. Tudo em METROS: uma mesa redonda tem 1,6 m,
// o palco 6 × 3 m. Assim o tamanho na tela é o tamanho de verdade, e dá pra ver
// se cabe. Cada item guarda o CENTRO (x, y), largura, altura e giro em graus.
// Mesas guardam quantos lugares têm e o nome de quem senta em cada um.
// =============================================================================

export type TipoItem =
  | 'mesa_redonda' | 'mesa_retangular' | 'cadeira'
  | 'palco' | 'pista' | 'bar' | 'buffet' | 'som' | 'banheiro' | 'entrada' | 'kids'
  | 'retangulo' | 'circulo';

export interface ItemPlanta {
  id: string;
  tipo: TipoItem;
  nome: string;
  x: number; y: number;        // centro, em metros
  w: number; h: number;        // largura e altura, em metros
  rot: number;                 // giro em graus (0, 45, 90…)
  lugares?: number;            // mesas: quantas cadeiras em volta
  convidados?: string[];       // mesas e cadeira solta: quem senta (um nome por lugar)
  cor?: string;                // formas livres
}

export interface Salao { largura: number; comprimento: number }

/**
 * Base = a planta da loja copiada do Opa (30/11/2026, José: "já pega os setores prontos, só que
 * sem nada, igual ao do Opa"). Só o desenho: áreas, paredes, portas, salas — sem Opas nem cores de
 * departamento. Fica em % (0–100) como no Opa e vira metro na hora de desenhar, então mudar a
 * largura do salão estica a planta inteira junto. É uma CÓPIA: mexer no Opa depois não muda o evento.
 */
export type TipoBase = 'area' | 'parede' | 'porta' | 'janela' | 'corredor' | 'escada' | 'lugar';
export type FormaBase = 'retangulo' | 'circulo' | 'triangulo' | 'L' | 'personalizada';
export interface PecaBase {
  tipo: TipoBase; nome: string;
  x: number; y: number; w: number; h: number;     // % da planta do Opa (canto de cima à esquerda)
  forma: FormaBase; pontos?: { x: number; y: number }[] | null; cor?: string | null;
}
export interface BasePlanta { origem: string; pecas: PecaBase[] }

export interface Planta { salao: Salao; itens: ItemPlanta[]; base?: BasePlanta | null }

/** No Opa a planta é 100 de largura por 80 de altura: comprimento = largura × 0,8. */
export const PROPORCAO_OPA = 0.8;

/** Monta a base a partir de um andar do Opa (blocos do andar + lugares posicionados nele). */
export function baseDoOpa(
  andar: { nome: string; blocos: { tipo?: string; nome?: string; x: number; y: number; w: number; h: number; forma?: string; pontos?: { x: number; y: number }[] | null; cor?: string | null }[] },
  lugares: { nome: string; x: number; y: number; w: number; h: number; forma?: string; pontos?: { x: number; y: number }[] | null }[],
): BasePlanta {
  const pecas: PecaBase[] = [
    // áreas primeiro (ficam por baixo), depois a estrutura e, por cima, as salas/lugares
    ...andar.blocos.filter((b) => (b.tipo || 'area') === 'area'),
    ...andar.blocos.filter((b) => (b.tipo || 'area') !== 'area'),
  ].map((b) => ({ tipo: (b.tipo || 'area') as TipoBase, nome: b.nome || '', x: b.x, y: b.y, w: b.w, h: b.h, forma: (b.forma || 'retangulo') as FormaBase, pontos: b.pontos ?? null, cor: b.cor ?? null }));
  for (const l of lugares) pecas.push({ tipo: 'lugar', nome: l.nome, x: l.x, y: l.y, w: l.w, h: l.h, forma: (l.forma || 'retangulo') as FormaBase, pontos: l.pontos ?? null });
  return { origem: andar.nome, pecas };
}

export const PLANTA_VAZIA: Planta = { salao: { largura: 30, comprimento: 20 }, itens: [] };

/** Catálogo do que dá pra pôr na planta. `forma` decide o desenho (redondo ou retângulo). */
export interface ModeloItem {
  tipo: TipoItem; nome: string; icone: string; w: number; h: number;
  forma: 'circulo' | 'retangulo'; cor: string; lugares?: number; grupo: 'Mesas' | 'Espaços' | 'Formas';
}

export const CATALOGO: ModeloItem[] = [
  { tipo: 'mesa_redonda',    nome: 'Mesa redonda',    icone: 'fa-circle',          w: 1.6, h: 1.6, forma: 'circulo',   cor: '#A16207', lugares: 8, grupo: 'Mesas' },
  { tipo: 'mesa_retangular', nome: 'Mesa retangular', icone: 'fa-square',          w: 2.2, h: 0.9, forma: 'retangulo', cor: '#A16207', lugares: 8, grupo: 'Mesas' },
  { tipo: 'cadeira',         nome: 'Cadeira solta',   icone: 'fa-chair',           w: 0.5, h: 0.5, forma: 'retangulo', cor: '#57534E', lugares: 1, grupo: 'Mesas' },
  { tipo: 'palco',    nome: 'Palco',          icone: 'fa-microphone',      w: 6, h: 3,   forma: 'retangulo', cor: '#7C3AED', grupo: 'Espaços' },
  { tipo: 'pista',    nome: 'Pista de dança', icone: 'fa-music',           w: 6, h: 6,   forma: 'retangulo', cor: '#DB2777', grupo: 'Espaços' },
  { tipo: 'bar',      nome: 'Bar',            icone: 'fa-martini-glass',   w: 3, h: 1,   forma: 'retangulo', cor: '#0891B2', grupo: 'Espaços' },
  { tipo: 'buffet',   nome: 'Buffet',         icone: 'fa-utensils',        w: 4, h: 1,   forma: 'retangulo', cor: '#EA580C', grupo: 'Espaços' },
  { tipo: 'som',      nome: 'Som / DJ',       icone: 'fa-headphones',      w: 2, h: 1.5, forma: 'retangulo', cor: '#4F46E5', grupo: 'Espaços' },
  { tipo: 'banheiro', nome: 'Banheiro',       icone: 'fa-restroom',        w: 3, h: 3,   forma: 'retangulo', cor: '#64748B', grupo: 'Espaços' },
  { tipo: 'entrada',  nome: 'Entrada',        icone: 'fa-door-open',       w: 2, h: 0.5, forma: 'retangulo', cor: '#16A34A', grupo: 'Espaços' },
  { tipo: 'kids',     nome: 'Área kids',      icone: 'fa-child-reaching',  w: 4, h: 4,   forma: 'retangulo', cor: '#CA8A04', grupo: 'Espaços' },
  { tipo: 'retangulo', nome: 'Retângulo', icone: 'fa-square-full',     w: 3, h: 2, forma: 'retangulo', cor: '#0D9488', grupo: 'Formas' },
  { tipo: 'circulo',   nome: 'Círculo',   icone: 'fa-circle',          w: 2, h: 2, forma: 'circulo',   cor: '#0D9488', grupo: 'Formas' },
];

export const CORES_FORMA = ['#0D9488', '#2563EB', '#7C3AED', '#DB2777', '#DC2626', '#EA580C', '#CA8A04', '#16A34A', '#64748B'];

export const modeloDe = (tipo: TipoItem): ModeloItem => CATALOGO.find((m) => m.tipo === tipo) ?? CATALOGO[CATALOGO.length - 2];
export const ehMesa = (it: ItemPlanta) => it.tipo === 'mesa_redonda' || it.tipo === 'mesa_retangular';
/** Tem lugares (mesa ou cadeira solta)? */
export const temLugares = (it: ItemPlanta) => ehMesa(it) || it.tipo === 'cadeira';
export const corDoItem = (it: ItemPlanta) => it.cor || modeloDe(it.tipo).cor;

export const idNovo = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Arredonda para 5 cm (o arrasto "gruda" de leve, sem ficar quebrado). */
export const arred = (n: number) => Math.round(n * 20) / 20;

/** Próximo nome livre: "Mesa 1", "Mesa 2"… (pula os que já existem). */
export function proximoNome(itens: ItemPlanta[], base: string): string {
  const usados = new Set(itens.map((i) => i.nome));
  for (let n = 1; ; n++) if (!usados.has(`${base} ${n}`)) return `${base} ${n}`;
}

/** Item novo do catálogo, no ponto (x, y). */
export function novoItem(tipo: TipoItem, x: number, y: number, itens: ItemPlanta[]): ItemPlanta {
  const m = modeloDe(tipo);
  const nome = ehMesaTipo(tipo) ? proximoNome(itens, 'Mesa') : tipo === 'cadeira' ? proximoNome(itens, 'Cadeira') : m.nome;
  const it: ItemPlanta = { id: idNovo(), tipo, nome, x: arred(x), y: arred(y), w: m.w, h: m.h, rot: 0 };
  if (m.lugares) { it.lugares = m.lugares; it.convidados = Array(m.lugares).fill(''); }
  if (m.grupo === 'Formas') it.cor = m.cor;
  return it;
}
const ehMesaTipo = (t: TipoItem) => t === 'mesa_redonda' || t === 'mesa_retangular';

/**
 * Onde fica cada cadeira de uma mesa, RELATIVO ao centro da mesa (antes do giro).
 * Redonda: em círculo, a 35 cm da borda. Retangular: metade em cima, metade embaixo;
 * se sobrar uma, vai na cabeceira. `ang` = para onde a cadeira "olha" (a mesa).
 */
export function posicoesCadeiras(it: ItemPlanta): { x: number; y: number; ang: number }[] {
  const n = Math.max(0, it.lugares ?? 0);
  if (!n) return [];
  const folga = 0.35;
  if (it.tipo === 'mesa_redonda') {
    const r = it.w / 2 + folga;
    return Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;     // a 1ª fica em cima
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, ang: (a * 180) / Math.PI + 90 };
    });
  }
  // retangular
  const cabeceiras = n % 2 === 1 ? 1 : n > 8 ? 2 : 0;
  const lados = n - cabeceiras;
  const cima = Math.ceil(lados / 2), baixo = lados - cima;
  const fila = (k: number, y: number, ang: number) =>
    Array.from({ length: k }, (_, i) => ({ x: -it.w / 2 + (it.w * (i + 0.5)) / k, y, ang }));
  const out = [...fila(cima, -it.h / 2 - folga, 180), ...fila(baixo, it.h / 2 + folga, 0)];
  if (cabeceiras >= 1) out.push({ x: -it.w / 2 - folga, y: 0, ang: 90 });
  if (cabeceiras >= 2) out.push({ x: it.w / 2 + folga, y: 0, ang: -90 });
  return out;
}

/** Muda o nº de lugares de uma mesa sem perder os nomes já escritos. */
export function comLugares(it: ItemPlanta, n: number): ItemPlanta {
  const lugares = Math.max(1, Math.min(30, Math.round(n)));
  const convidados = Array.from({ length: lugares }, (_, i) => it.convidados?.[i] ?? '');
  return { ...it, lugares, convidados };
}

/** Contas do topo: lugares, ocupados (com nome) e mesas. */
export function contar(p: Planta) {
  let lugares = 0, ocupados = 0, mesas = 0;
  for (const it of p.itens) {
    if (!temLugares(it)) continue;
    if (ehMesa(it)) mesas++;
    lugares += it.lugares ?? 0;
    ocupados += (it.convidados ?? []).filter((c) => c.trim()).length;
  }
  return { lugares, ocupados, mesas };
}

/** Todo mundo que já tem lugar, em ordem alfabética, com a mesa (para a busca "onde fulano senta?"). */
export function listaConvidados(p: Planta): { nome: string; itemId: string; onde: string; lugar: number }[] {
  const out: { nome: string; itemId: string; onde: string; lugar: number }[] = [];
  for (const it of p.itens) {
    (it.convidados ?? []).forEach((c, i) => { if (c.trim()) out.push({ nome: c.trim(), itemId: it.id, onde: it.nome, lugar: i + 1 }); });
  }
  return out.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Confere o JSON que veio do banco (ou do navegador) e devolve uma planta válida. */
export function normalizarPlanta(bruto: unknown): Planta {
  const b = (bruto ?? {}) as Partial<Planta>;
  const num = (v: unknown, padrao: number, min: number, max: number) => {
    const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  };
  const salao: Salao = {
    largura: num(b.salao?.largura, PLANTA_VAZIA.salao.largura, 3, 300),
    comprimento: num(b.salao?.comprimento, PLANTA_VAZIA.salao.comprimento, 3, 300),
  };
  const tipos = new Set(CATALOGO.map((m) => m.tipo));
  const itens: ItemPlanta[] = (Array.isArray(b.itens) ? b.itens : [])
    .filter((it: any) => it && tipos.has(it.tipo))
    .slice(0, 2000)
    .map((it: any) => {
      const m = modeloDe(it.tipo);
      const out: ItemPlanta = {
        id: String(it.id || idNovo()).slice(0, 40), tipo: it.tipo, nome: String(it.nome ?? m.nome).slice(0, 80),
        x: num(it.x, 1, -50, 400), y: num(it.y, 1, -50, 400),
        w: num(it.w, m.w, 0.2, 200), h: num(it.h, m.h, 0.2, 200), rot: num(it.rot, 0, -360, 360),
      };
      if (m.lugares) {
        out.lugares = Math.round(num(it.lugares, m.lugares, 1, 30));
        out.convidados = Array.from({ length: out.lugares }, (_, i) => String(it.convidados?.[i] ?? '').slice(0, 80));
      }
      if (typeof it.cor === 'string' && /^#[0-9a-f]{6}$/i.test(it.cor)) out.cor = it.cor;
      return out;
    });
  return { salao, itens, base: normalizarBase((b as any).base) };
}

const TIPOS_BASE = new Set<TipoBase>(['area', 'parede', 'porta', 'janela', 'corredor', 'escada', 'lugar']);
const FORMAS_BASE = new Set<FormaBase>(['retangulo', 'circulo', 'triangulo', 'L', 'personalizada']);

function normalizarBase(bruto: any): BasePlanta | null {
  if (!bruto || !Array.isArray(bruto.pecas)) return null;
  const pct = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0; };
  const pecas: PecaBase[] = bruto.pecas.slice(0, 1500).filter((p: any) => p && TIPOS_BASE.has(p.tipo)).map((p: any) => ({
    tipo: p.tipo, nome: String(p.nome ?? '').slice(0, 80),
    x: pct(p.x), y: pct(p.y), w: pct(p.w), h: pct(p.h),
    forma: FORMAS_BASE.has(p.forma) ? p.forma : 'retangulo',
    pontos: Array.isArray(p.pontos) ? p.pontos.slice(0, 40).map((q: any) => ({ x: pct(q?.x), y: pct(q?.y) })) : null,
    cor: typeof p.cor === 'string' && /^#[0-9a-f]{6}$/i.test(p.cor) ? p.cor : null,
  }));
  return { origem: String(bruto.origem ?? 'Opa').slice(0, 80), pecas };
}
