// Atalhos da barra do topo (ao lado da logo) — regras PURAS (client-safe).
// Cada pessoa escolhe (01/12/2026): "mais usados" (calculado) ou "favoritos"
// (lista que ela monta, na ordem dela). A escolha fica no Supabase
// (portal_ui_prefs, chave CHAVE_PREF_ATALHOS) e vale em qualquer computador.

export const CHAVE_PREF_ATALHOS = 'topo-atalhos';
export const MAX_FAVORITOS = 12;
export const MAX_MAIS_USADOS = 7;

export type ModoAtalhos = 'usados' | 'favoritos';
/** favoritos: id do módulo ('pos') OU uma tela qualquer, 'url:<endereço interno com ?query>' (10/12/2026).
 *  nomes: nome que a pessoa deu a um favorito de tela (só para ids 'url:'). */
export interface PrefAtalhos { modo: ModoAtalhos; favoritos: string[]; nomes?: Record<string, string> }
export const PREF_PADRAO: PrefAtalhos = { modo: 'usados', favoritos: [] };

// ── Favorito de uma tela qualquer (não só o módulo) ──
export const PREFIXO_URL = 'url:';
export const MAX_URL = 400;
export const MAX_NOME = 60;
export const ehFavUrl = (id: string) => id.startsWith(PREFIXO_URL);
export const hrefDoFav = (id: string) => id.slice(PREFIXO_URL.length);
const caminhoDe = (href: string) => href.split(/[?#]/)[0].replace(/\/+$/, '') || '/';

/** Endereço interno (/garantias?aba=finalizadas) → id do favorito. Tira o #, o ? vazio e a barra do fim. */
export function favDaUrl(href: string): string {
  const semHash = href.split('#')[0];
  const [cam, q = ''] = semHash.split('?');
  return PREFIXO_URL + caminhoDe(cam) + (q ? `?${q}` : '');
}

/** Item do menu (já com endereço interno) mais específico que contém o caminho. */
export function navDoCaminho<T extends { id: string; href: string }>(href: string, nav: T[]): T | undefined {
  const cam = caminhoDe(href);
  return nav
    .filter((i) => i.href !== '/dashboard' && (cam === caminhoDe(i.href) || cam.startsWith(caminhoDe(i.href) + '/')))
    .sort((a, b) => caminhoDe(b.href).length - caminhoDe(a.href).length)[0];
}

/**
 * Favorito de tela: a pessoa ainda pode abrir? A tela do catálogo (endereço igual, com ?query) decide
 * quando existe; senão o módulo do menu que contém o caminho; tela fora de tudo = a própria página barra.
 */
export function podeAbrirUrl(
  href: string,
  nav: { id: string; href: string }[],
  navPermitidos: Set<string>,
  telas: { href: string; permitida: boolean }[],
): boolean {
  const alvo = hrefDoFav(favDaUrl(href));
  const tela = telas.find((t) => hrefDoFav(favDaUrl(t.href)) === alvo);
  if (tela) return tela.permitida;
  const modulo = navDoCaminho(alvo, nav);
  return !modulo || navPermitidos.has(modulo.id);
}

/** Dá nome a um favorito de tela (vazio = volta ao nome automático). */
export function renomearFavorito(pref: PrefAtalhos, id: string, nome: string): PrefAtalhos {
  const nomes = { ...(pref.nomes || {}) };
  const n = nome.trim().slice(0, MAX_NOME);
  if (n) nomes[id] = n; else delete nomes[id];
  return { ...pref, nomes };
}

/** Lê o que veio do banco/localStorage sem confiar no formato. */
export function normalizarPref(v: unknown): PrefAtalhos {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const modo: ModoAtalhos = o.modo === 'favoritos' ? 'favoritos' : 'usados';
  const vistos = new Set<string>();
  const favoritos = (Array.isArray(o.favoritos) ? o.favoritos : [])
    .map((x) => String(x ?? '').trim())
    .filter((x) => x && !vistos.has(x) && (vistos.add(x), true))
    .filter((x) => !ehFavUrl(x) || (x.length <= MAX_URL + PREFIXO_URL.length && hrefDoFav(x).startsWith('/')))
    .slice(0, MAX_FAVORITOS);
  const nomesBrutos = (o.nomes && typeof o.nomes === 'object' ? o.nomes : {}) as Record<string, unknown>;
  const nomes: Record<string, string> = {};
  for (const id of favoritos) {
    const n = typeof nomesBrutos[id] === 'string' ? (nomesBrutos[id] as string).trim().slice(0, MAX_NOME) : '';
    if (ehFavUrl(id) && n) nomes[id] = n;
  }
  return Object.keys(nomes).length ? { modo, favoritos, nomes } : { modo, favoritos };
}

export interface ItemRota { id: string; href: string }

/** Peso por item a partir das rotas que a pessoa abriu (servidor: /api/uso/meus-atalhos).
 *  Cada rota vai para o item de href mais específico que a contém. */
export function pesoPorItem(rotas: { rota: string; peso: number }[], itens: ItemRota[]): Map<string, number> {
  const peso = new Map<string, number>();
  const caminho = (h: string) => h.split('?')[0];
  for (const { rota, peso: p } of rotas) {
    const alvo = itens
      .filter((i) => i.href !== '/dashboard' && (rota === caminho(i.href) || rota.startsWith(caminho(i.href) + '/')))
      .sort((a, b) => caminho(b.href).length - caminho(a.href).length)[0];
    if (alvo) peso.set(alvo.id, (peso.get(alvo.id) || 0) + (Number(p) || 0));
  }
  return peso;
}

/** Ids que aparecem no topo, na ordem. Favoritos: só os que a pessoa ainda pode ver
 *  (módulo na lista `itens`; tela 'url:' pelo `podeUrl`, quando informado). */
export function idsDoTopo<T extends ItemRota>(itens: T[], pref: PrefAtalhos, peso: Map<string, number> | Record<string, number>, podeUrl?: (id: string) => boolean): string[] {
  const pode = new Set(itens.map((i) => i.id));
  if (pref.modo === 'favoritos') return pref.favoritos.filter((id) => (ehFavUrl(id) ? (podeUrl ? podeUrl(id) : false) : pode.has(id)));
  const p = (id: string) => (peso instanceof Map ? peso.get(id) : peso[id]) || 0;
  return itens
    .filter((i) => i.id !== 'dashboard' && p(i.id) > 0)
    .sort((a, b) => p(b.id) - p(a.id))
    .slice(0, MAX_MAIS_USADOS)
    .map((i) => i.id);
}

/** Liga/desliga um favorito (novo entra no fim). */
export function alternarFavorito(pref: PrefAtalhos, id: string): PrefAtalhos {
  const tem = pref.favoritos.includes(id);
  if (tem) {
    const nomes = { ...(pref.nomes || {}) };
    delete nomes[id];
    const favoritos = pref.favoritos.filter((x) => x !== id);
    return Object.keys(nomes).length ? { modo: pref.modo, favoritos, nomes } : { modo: pref.modo, favoritos };
  }
  if (pref.favoritos.length >= MAX_FAVORITOS) return pref;
  return { ...pref, favoritos: [...pref.favoritos, id] };
}

/** Move um favorito uma posição (-1 = para a esquerda, +1 = para a direita). */
export function moverFavorito(pref: PrefAtalhos, id: string, dir: -1 | 1): PrefAtalhos {
  const l = [...pref.favoritos];
  const i = l.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= l.length) return pref;
  [l[i], l[j]] = [l[j], l[i]];
  return { ...pref, favoritos: l };
}
