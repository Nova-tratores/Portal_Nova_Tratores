// Organograma, modo Livre: onde cada cartão fica na tela e as linhas até o chefe. Pura (client-safe).
// Sem posição salva, o cartão vai para o lugar do desenho automático (o mesmo do modo Automático:
// quem tem equipe lado a lado, quem não tem empilhado numa coluna embaixo do chefe).
import type { NoOrg } from './arvore';

export interface Ponto { x: number; y: number }

export const CARTAO_L = 210;
export const CARTAO_A = 118;
const GAP_X = 24;
const GAP_Y = 52;
const GAP_PILHA = 10;
const MARGEM = 20;

function largura(n: NoOrg, memo: Map<NoOrg, number>): number {
  const ja = memo.get(n);
  if (ja != null) return ja;
  const chefes = n.filhos.filter((f) => f.filhos.length > 0);
  const temFolhas = n.filhos.some((f) => f.filhos.length === 0);
  const blocos = [...chefes.map((c) => largura(c, memo)), ...(temFolhas ? [CARTAO_L] : [])];
  const filhos = blocos.reduce((s, w) => s + w, 0) + GAP_X * Math.max(0, blocos.length - 1);
  const w = Math.max(CARTAO_L, filhos);
  memo.set(n, w);
  return w;
}

/** Desenho automático: posição (canto de cima à esquerda) de cada cartão. */
export function layoutAutomatico(raizes: NoOrg[]): Map<string, Ponto> {
  const memo = new Map<NoOrg, number>();
  const pos = new Map<string, Ponto>();
  const colocar = (n: NoOrg, x0: number, y: number) => {
    const w = largura(n, memo);
    pos.set(n.pessoa.chave, { x: x0 + (w - CARTAO_L) / 2, y });
    const chefes = n.filhos.filter((f) => f.filhos.length > 0);
    const folhas = n.filhos.filter((f) => f.filhos.length === 0);
    const blocos = [...chefes.map((c) => largura(c, memo)), ...(folhas.length ? [CARTAO_L] : [])];
    const total = blocos.reduce((s, b) => s + b, 0) + GAP_X * Math.max(0, blocos.length - 1);
    let x = x0 + (w - total) / 2;
    const yFilhos = y + CARTAO_A + GAP_Y;
    for (const c of chefes) { colocar(c, x, yFilhos); x += largura(c, memo) + GAP_X; }
    folhas.forEach((f, i) => pos.set(f.pessoa.chave, { x, y: yFilhos + i * (CARTAO_A + GAP_PILHA) }));
  };
  let x = MARGEM;
  for (const r of raizes) { colocar(r, x, MARGEM); x += largura(r, memo) + GAP_X * 2; }
  return pos;
}

/** Posição final: a salva vence; sem ela, a do desenho automático. */
export function posicoesFinais(auto: Map<string, Ponto>, salvas: Map<string, Ponto>): Map<string, Ponto> {
  const out = new Map<string, Ponto>();
  for (const [k, p] of auto) out.set(k, salvas.get(k) || p);
  return out;
}

/** Pares chefe → pessoa que precisam de linha (os dois na tela). */
export function ligacoes(raizes: NoOrg[]): Array<{ de: string; para: string }> {
  const out: Array<{ de: string; para: string }> = [];
  const andar = (n: NoOrg) => { for (const f of n.filhos) { out.push({ de: n.pessoa.chave, para: f.pessoa.chave }); andar(f); } };
  raizes.forEach(andar);
  return out;
}

/** Caminho da linha: sai do meio de baixo do chefe e chega no meio de cima da pessoa, em ângulo reto. */
export function caminhoLinha(de: Ponto, para: Ponto): string {
  const x1 = de.x + CARTAO_L / 2, y1 = de.y + CARTAO_A;
  const x2 = para.x + CARTAO_L / 2, y2 = para.y;
  if (y2 > y1 + 8) {
    const meio = y1 + Math.min(GAP_Y / 2, (y2 - y1) / 2);
    return `M${x1},${y1} V${meio} H${x2} V${y2}`;
  }
  // pessoa ao lado ou acima do chefe: liga pelas laterais
  const direita = para.x > de.x;
  const xa = direita ? de.x + CARTAO_L : de.x, ya = de.y + CARTAO_A / 2;
  const xb = direita ? para.x : para.x + CARTAO_L, yb = para.y + CARTAO_A / 2;
  const xm = (xa + xb) / 2;
  return `M${xa},${ya} H${xm} V${yb} H${xb}`;
}

/** Arredonda para a grade de 10 px e não deixa sair pela esquerda/cima. */
export function naGrade(p: Ponto): Ponto {
  return { x: Math.max(0, Math.round(p.x / 10) * 10), y: Math.max(0, Math.round(p.y / 10) * 10) };
}

/** Tamanho da área de desenho. */
export function tamanhoPalco(pos: Map<string, Ponto>): { largura: number; altura: number } {
  let l = 0, a = 0;
  for (const p of pos.values()) { l = Math.max(l, p.x + CARTAO_L); a = Math.max(a, p.y + CARTAO_A); }
  return { largura: l + MARGEM * 2, altura: a + MARGEM * 2 };
}
