// Lista de clientes da Omie para a escolha de cliente da Proposta (FormModal).
// Fonte: o cadastro que o portal sincroniza (portal_nt_clientes_cadastro_omie,
// NOVA + CASTRO), no MESMO formato da tabela antiga Clientes_Omie que a tela usava
// (nome, "cpf/cnpj", "inscricao_estadual/municipal", endereco "RUA X, 150", cidade, bairro).
// Regras PURAS.

export interface LinhaCadastroOmie {
  cod_cli: number | string;
  empresa?: string | null;
  razao_social?: string | null;
  nome_fantasia?: string | null;
  cnpj_cpf?: string | null;
  inscricao_estadual?: string | null;
  inscricao_municipal?: string | null;
  endereco?: string | null;
  endereco_numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  inativo?: string | null;
}

export interface ClienteOmieProposta {
  id: number | string;
  nome: string;
  'cpf/cnpj': string;
  'inscricao_estadual/municipal': string;
  endereco: string;
  cidade: string;
  bairro: string;
}

const t = (v: unknown) => String(v ?? '').trim();

/** "RUA JOSE DE ANDRADE" + "150" → "RUA JOSE DE ANDRADE, 150" (igual à Clientes_Omie). */
export function enderecoComNumero(rua: unknown, numero: unknown): string {
  const r = t(rua);
  const n = t(numero);
  if (!r) return '';
  return n ? `${r}, ${n}` : r;
}

/**
 * O cadastro já tem o número do endereço? (a coluna nasce na migration de 01/12/2026
 * e só se enche no sync seguinte). Enquanto não, a tela segue lendo a Clientes_Omie.
 */
export function cadastroTemNumero(linhas: LinhaCadastroOmie[]): boolean {
  if (!linhas.length || !('endereco_numero' in linhas[0])) return false;
  const comNumero = linhas.filter((l) => t(l.endereco_numero)).length;
  return comNumero >= linhas.length * 0.5;
}

/** Converte e junta NOVA + CASTRO (o mesmo CPF/CNPJ aparece nas duas; vence a NOVA). Inativos saem. */
export function clientesDoCadastro(linhas: LinhaCadastroOmie[]): ClienteOmieProposta[] {
  const ordem = [...linhas].sort((a, b) => (t(a.empresa).startsWith('Nova') ? 0 : 1) - (t(b.empresa).startsWith('Nova') ? 0 : 1));
  const vistos = new Set<string>();
  const out: ClienteOmieProposta[] = [];
  for (const l of ordem) {
    if (t(l.inativo).toUpperCase() === 'S') continue;
    const nome = t(l.razao_social) || t(l.nome_fantasia);
    if (!nome) continue;
    const dig = t(l.cnpj_cpf).replace(/\D/g, '');
    const chave = dig || `cod:${l.cod_cli}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    out.push({
      id: l.cod_cli,
      nome,
      'cpf/cnpj': t(l.cnpj_cpf),
      'inscricao_estadual/municipal': t(l.inscricao_estadual) || t(l.inscricao_municipal),
      endereco: enderecoComNumero(l.endereco, l.endereco_numero),
      cidade: t(l.cidade),
      bairro: t(l.bairro),
    });
  }
  return out;
}
