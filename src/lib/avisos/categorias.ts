// Categoria do aviso (do que ele trata) e o código por categoria: RH-100, RH-101, FIN-100…
// Pura. O número é gerado pelo BANCO no INSERT (sql/avisos-categoria-codigo.sql):
// cada categoria começa em 100 e nunca repete (excluir não devolve o número).
// Para criar categoria nova basta acrescentar aqui (a sigla vira o prefixo do código).

export interface CategoriaAviso { sigla: string; label: string; cor: string; fundo: string }

export const CATEGORIAS_AVISO: CategoriaAviso[] = [
  { sigla: 'RH',  label: 'RH / Pessoas',      cor: '#7C3AED', fundo: '#EDE9FE' },
  { sigla: 'FIN', label: 'Financeiro',        cor: '#15803D', fundo: '#DCFCE7' },
  { sigla: 'PEC', label: 'Peças',             cor: '#C2410C', fundo: '#FFEDD5' },
  { sigla: 'POS', label: 'Pós-Vendas',        cor: '#0369A1', fundo: '#E0F2FE' },
  { sigla: 'COM', label: 'Comercial',         cor: '#BE123C', fundo: '#FFE4E6' },
  { sigla: 'FRO', label: 'Frota',             cor: '#1E40AF', fundo: '#DBEAFE' },
  { sigla: 'TI',  label: 'T.I. / Sistema',    cor: '#0F766E', fundo: '#CCFBF1' },
  { sigla: 'SEG', label: 'Segurança',         cor: '#B91C1C', fundo: '#FEE2E2' },
  { sigla: 'ADM', label: 'Administração',     cor: '#3F3F46', fundo: '#F4F4F5' },
];

export const PRIMEIRO_NUMERO = 100;

export function categoriaAviso(sigla: string | null | undefined): CategoriaAviso | null {
  const s = String(sigla || '').trim().toUpperCase();
  if (!s) return null;
  return CATEGORIAS_AVISO.find((c) => c.sigla === s)
    ?? { sigla: s, label: s, cor: '#3F3F46', fundo: '#F4F4F5' };
}

/** Prévia do código no formulário ("RH-…"); o número real só o banco sabe. */
export function previaCodigo(sigla: string | null | undefined): string {
  const s = String(sigla || '').trim().toUpperCase();
  return s ? `${s}-…` : '';
}

/** "RH-100 · Título" quando há código; só o título nos avisos antigos. */
export function tituloComCodigo(codigo: string | null | undefined, titulo: string): string {
  return codigo ? `${codigo} · ${titulo}` : titulo;
}

/** Erro de coluna inexistente (migration ainda não aplicada). */
export function erroColunaFaltando(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  return e.code === '42703' || e.code === 'PGRST204' || /column .* does not exist|could not find the .* column/i.test(e.message || '');
}
