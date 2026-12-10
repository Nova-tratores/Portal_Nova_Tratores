// =============================================================================
// Anúncios de EXEMPLO para a página de teste (Fase 0, 10/12/2026). A tabela de anúncios ainda não existe:
// as máquinas são as REAIS do estoque, os anúncios são inventados aqui (a tela mostra o selo EXEMPLO).
// Determinístico (mesma máquina = mesmos anúncios em toda abertura) e cobre todos os alertas.
// Sai na Fase 1, quando os anúncios vierem do banco.
// =============================================================================
import { CANAIS_PADRAO, somarDias, type Anuncio, type Maquina } from './regras';

const DONOS = [
  { nome: 'Vendedor 1', ativo: true, conta: 'Perfil do Vendedor 1' },
  { nome: 'Vendedor 2', ativo: true, conta: 'Perfil do Vendedor 2' },
  { nome: 'Marketing', ativo: true, conta: 'Conta da Nova' },
  { nome: 'Ex-vendedor (exemplo)', ativo: false, conta: 'Perfil do ex-vendedor' },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const LINK: Record<string, (n: number) => string> = {
  olx: (n) => `https://sp.olx.com.br/regiao-de-bauru/agro-e-industria/anuncio-exemplo-${n}`,
  mercadolivre: (n) => `https://produto.mercadolivre.com.br/MLB-${3000000000 + n}-exemplo`,
  'fb-marketplace': (n) => `https://www.facebook.com/marketplace/item/${900000000000 + n}`,
  'fb-grupo-1': (n) => `https://www.facebook.com/groups/tratoresimplementossp/posts/${n}`,
  'fb-grupo-2': (n) => `https://www.facebook.com/groups/agropiraju/posts/${n}`,
  'wa-status': () => '',
  'wa-grupos': () => '',
};

/**
 * Preço de exemplo (o valor da Omie) em ~70% das máquinas, ficha completa em metade dos usados e
 * 0 a 4 anúncios por máquina com datas variadas. Garante pelo menos um caso de cada alerta.
 */
export function gerarExemplos(entrada: Maquina[], hoje: string): { maquinas: Maquina[]; anuncios: Anuncio[] } {
  // sem venda real recente: uma máquina vendida de exemplo, para a fila de remoção aparecer
  const maquinas = entrada.some((m) => m.status === 'vendida') || !entrada.length ? entrada
    : [...entrada, { ...entrada[0], id: `${entrada[0].id}:vendida-exemplo`, nome: `${entrada[0].nome} (vendida, exemplo)`, status: 'vendida' as const, qtd: 0, pedido: 'PVM-exemplo' }];
  const canais = CANAIS_PADRAO.filter((c) => !c.automatico);
  const anuncios: Anuncio[] = [];
  let seq = 100;
  const ms = maquinas.map((m, idx) => {
    const h = hash(m.id);
    const preco = m.valorOmie > 0 && h % 10 < 7 ? m.valorOmie : null;
    const ficha = m.tipo === 'usado' ? { completa: h % 2 === 0, fotos: h % 2 === 0 ? 7 : h % 7 } : null;
    const out: Maquina = { ...m, preco, ficha };
    // vendida, reservada há muito ou sem anúncio: os casos que mais importam
    const qtdAnuncios = m.status === 'vendida' ? 2 : idx % 5 === 4 ? 0 : 1 + (h % 4);
    if (m.tipo === 'usado' && !ficha?.completa && m.status !== 'vendida') return out;   // usado sem ficha não anuncia
    for (let k = 0; k < qtdAnuncios; k++) {
      const canal = canais[(h + k * 3) % canais.length];
      const dono = DONOS[(h + k) % DONOS.length];
      const publicado = somarDias(hoje, -(5 + ((h >> (k + 2)) % 40)));
      const renovado = (h >> k) % 3 === 0 ? null : somarDias(hoje, -((h >> (k + 4)) % 22));
      const n = seq++;
      anuncios.push({
        id: `ex-${n}`, codigo: `A${n}`, maquinaId: m.id, canalId: canal.id, link: LINK[canal.id]?.(n) || '',
        conta: dono.conta, dono: dono.nome, donoAtivo: dono.ativo, publicadoEm: publicado,
        renovadoEm: renovado && renovado > publicado ? renovado : null,
        // preço diferente em alguns (anúncio antigo com o preço velho)
        preco: preco != null ? ((h >> k) % 6 === 0 ? Math.round(preco * 1.05) : preco) : null,
        status: (h >> (k + 1)) % 9 === 0 ? 'pausado' : 'ativo',
        custo: canal.tipo === 'pago' ? 89.9 : null,
      });
    }
    return out;
  });
  // um duplicado garantido: repete o 1º anúncio ativo noutra conta
  const primeiro = anuncios.find((a) => a.status === 'ativo' && a.link);
  if (primeiro) {
    const n = seq++;
    anuncios.push({ ...primeiro, id: `ex-${n}`, codigo: `A${n}`, dono: 'Vendedor 2', conta: 'Perfil do Vendedor 2', link: `${primeiro.link}-2`, renovadoEm: null });
  }
  return { maquinas: ms, anuncios };
}
