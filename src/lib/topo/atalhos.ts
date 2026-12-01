// Atalhos da barra do topo (ao lado da logo) — regras PURAS (client-safe).
// Cada pessoa escolhe (01/12/2026): "mais usados" (calculado) ou "favoritos"
// (lista que ela monta, na ordem dela). A escolha fica no Supabase
// (portal_ui_prefs, chave CHAVE_PREF_ATALHOS) e vale em qualquer computador.

export const CHAVE_PREF_ATALHOS = 'topo-atalhos';
export const MAX_FAVORITOS = 12;
export const MAX_MAIS_USADOS = 7;

export type ModoAtalhos = 'usados' | 'favoritos';
export interface PrefAtalhos { modo: ModoAtalhos; favoritos: string[] }
export const PREF_PADRAO: PrefAtalhos = { modo: 'usados', favoritos: [] };

/** Lê o que veio do banco/localStorage sem confiar no formato. */
export function normalizarPref(v: unknown): PrefAtalhos {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const modo: ModoAtalhos = o.modo === 'favoritos' ? 'favoritos' : 'usados';
  const vistos = new Set<string>();
  const favoritos = (Array.isArray(o.favoritos) ? o.favoritos : [])
    .map((x) => String(x ?? '').trim())
    .filter((x) => x && !vistos.has(x) && (vistos.add(x), true))
    .slice(0, MAX_FAVORITOS);
  return { modo, favoritos };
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

/** Ids que aparecem no topo, na ordem. Favoritos: só os que a pessoa ainda pode ver. */
export function idsDoTopo<T extends ItemRota>(itens: T[], pref: PrefAtalhos, peso: Map<string, number> | Record<string, number>): string[] {
  const pode = new Set(itens.map((i) => i.id));
  if (pref.modo === 'favoritos') return pref.favoritos.filter((id) => pode.has(id));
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
  if (tem) return { ...pref, favoritos: pref.favoritos.filter((x) => x !== id) };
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
