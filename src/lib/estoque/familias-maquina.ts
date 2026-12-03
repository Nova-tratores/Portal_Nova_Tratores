// O QUE É MÁQUINA: regra ÚNICA do portal (02/12/2026, José: "se mudar em algum lugar, muda tudo").
//
// A decisão vem da FAMÍLIA do produto no Omie (familia_nome da cópia `produtos`), nunca do nome/tipo.
// Toda tela que mostra "máquinas" usa ESTE arquivo: Pátio, Painel e Showroom do Visual Estoque,
// Diretoria (/empresa → Estoque da loja), Marketing (itens expostos) e Pedidos de máquinas/Proposta.
// Família nova no Omie que NÃO é máquina → acrescentar aqui e pronto.
//
// Sem família (vazio) CONTA como máquina: produto criado no "Dar entrada" às vezes vem sem família
// (13787/26, 27/11/2026) e o vendedor precisa achar. ".Inativo"/"Sem família" escritos são outra coisa.
//
// Arquivo puro (sem banco): pode ser usado no servidor e na tela.

/** Famílias do Omie que NÃO são máquina (comparação ignora maiúscula e acento). */
export const FAMILIAS_NAO_MAQUINA: readonly string[] = [
  'Peças',
  'Agricultura de Precisão',
  '####Requisição####', // material de consumo da loja (diesel, caderno, fita...)
  'KIT REVISÃO',        // kit de peças
  'Ativo Imobilizado',  // bem da empresa, não é para vender
  '.Inativo',
  'Sem família',
];

const normalizar = (s: unknown) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const NAO_MAQUINA = new Set(FAMILIAS_NAO_MAQUINA.map(normalizar));

/** A família é de máquina? (vazio = sim; ver topo) */
export function ehMaquina(familia: unknown): boolean {
  const f = normalizar(familia);
  if (!f) return true;
  // qualquer variação de "requisição" (####Requisição####, Requisicao...) é consumo
  return !NAO_MAQUINA.has(f) && !f.includes('requisi');
}

/** Máquina NOVA (Trator Novo, Implemento Novo): o que o Marketing e a Proposta mostram sem busca. */
export function ehMaquinaNova(familia: unknown): boolean {
  return ehMaquina(familia) && normalizar(familia).includes('novo');
}

/** É a família de peças? (Painel do Visual Estoque separa peças de máquinas) */
export function ehPeca(familia: unknown): boolean {
  return normalizar(familia) === 'pecas';
}

/** Máquinas EM ESTOQUE = saldo do Omie > 0, ativas e de família de máquina. É o que o Pátio mostra. */
export function maquinasEmEstoque<T extends { familia_nome?: string | null; estoque: number; inativo?: boolean }>(lista: T[]): T[] {
  return lista.filter((p) => p.estoque > 0 && !p.inativo && ehMaquina(p.familia_nome));
}
