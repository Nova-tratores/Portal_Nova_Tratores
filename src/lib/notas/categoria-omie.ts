// Categoria da Omie (plano de contas: "2.01.97 Compras de Peças para Revenda") de
// cada nota, para a coluna "Categoria" de /financeiro/notas e /estoque/recebimentos.
// Regras PURAS aqui; a leitura do banco fica em categoria-omie-server.ts.
//
// De onde vem (medido em 01/12/2026):
//   saída (NF-e e NFS-e) → conta a receber da nota (numero_documento_fiscal):
//     a NF-e grava com 8 dígitos ("00003832"), a NFS-e sem zeros ("124");
//   entrada (NF-e)       → notas_entrada.categoria (nome) e, sem ela, a conta a pagar;
//   CT-e / Recebimentos  → recebimentos_nfe.dados_raw.infoAdicionais.cCategCompra (código).
// Nome do código pela tabela `categoria` (espelho do plano de contas da Omie).

export interface CategoriaOmie { codigo: string | null; nome: string | null }

/**
 * Nº da nota de SAÍDA como a conta a receber guarda em numero_documento_fiscal:
 * NF-e com 8 dígitos ("00003832"), NFS-e sem zeros ("124"). Entrada/outros = null
 * (o nº de nota de entrada se repete entre fornecedores, não serve de chave).
 */
export function numeroNaConta(tipo: string, numero: string | number | null | undefined): string | null {
  const dig = String(numero ?? '').replace(/\D/g, '');
  if (!dig) return null;
  const semZeros = dig.replace(/^0+/, '') || '0';
  if (tipo === 'saida_produto') return semZeros.padStart(8, '0');
  if (tipo === 'saida_servico') return semZeros;
  return null;
}

/** Texto curto da coluna: "2.01.97 · Compras de Peças para Revenda", só o nome ou só o código. */
export function rotuloCategoriaOmie(c: CategoriaOmie | null | undefined): string {
  if (!c) return '';
  const cod = (c.codigo || '').trim();
  const nome = (c.nome || '').trim();
  if (cod && nome) return `${cod} · ${nome}`;
  return nome || cod;
}

/** Completa código ↔ nome pelo plano de contas (só preenche o que falta). */
export function completarCategoria(
  c: CategoriaOmie,
  nomePorCodigo: Map<string, string>,
  codigoPorNome: Map<string, string>,
): CategoriaOmie {
  const codigo = c.codigo?.trim() || (c.nome ? codigoPorNome.get(chaveNome(c.nome)) || null : null);
  const nome = c.nome?.trim() || (codigo ? nomePorCodigo.get(codigo) || null : null);
  return { codigo: codigo || null, nome: nome || null };
}

/** Nome comparável (o plano de contas e as notas grafam diferente às vezes). */
export function chaveNome(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
}
