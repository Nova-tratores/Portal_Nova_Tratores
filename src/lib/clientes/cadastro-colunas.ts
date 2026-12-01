/* eslint-disable @typescript-eslint/no-explicit-any */
// Gravação do cadastro Omie do portal (portal_nt_clientes_cadastro_omie) com as
// colunas de sql/clientes-cadastro-endereco-numero.sql. Sem a migration, regrava
// sem elas (o resto do cadastro não pode parar por causa delas).

/** Colunas que vêm da migration de 01/12/2026. */
export const COLUNAS_ENDERECO_EXTRA = ['endereco_numero', 'complemento', 'inscricao_municipal'] as const;

/** Campos extras a partir do cadastro da Omie (ListarClientes / ConsultarCliente / parâmetro do Incluir/Alterar). */
export function camposEnderecoExtra(c: Record<string, any>): Record<string, string | null> {
  const t = (v: unknown) => (v == null || String(v).trim() === '' ? null : String(v).trim());
  return {
    endereco_numero: t(c.endereco_numero),
    complemento: t(c.complemento),
    inscricao_municipal: t(c.inscricao_municipal),
  };
}

/** O erro é de coluna que ainda não existe? */
export function faltaColunaExtra(msg: string | undefined | null): boolean {
  return !!msg && COLUNAS_ENDERECO_EXTRA.some((c) => msg.includes(c));
}

/** Tira as colunas extras de cada linha. */
export function semColunasExtra<T extends Record<string, any>>(linhas: T[]): T[] {
  return linhas.map((l) => {
    const c = { ...l };
    for (const k of COLUNAS_ENDERECO_EXTRA) delete c[k];
    return c;
  });
}

/** Upsert em cod_cli+empresa; sem a migration, tenta de novo sem as colunas extras. */
export async function upsertCadastroOmie(sb: any, linhas: Record<string, any>[]): Promise<{ error: { message: string } | null }> {
  const r = await sb.from('portal_nt_clientes_cadastro_omie').upsert(linhas, { onConflict: 'cod_cli,empresa' });
  if (r.error && faltaColunaExtra(r.error.message)) {
    return sb.from('portal_nt_clientes_cadastro_omie').upsert(semColunasExtra(linhas), { onConflict: 'cod_cli,empresa' });
  }
  return r;
}
