/* eslint-disable @typescript-eslint/no-explicit-any */
// Contas a pagar/receber SEM DEPARTAMENTO (José, 02/12/2026): "uma tela só com essas pra eu marcar,
// e já fazemos uma trava... quando alguém fizer isso no Omie de novo, o portal manda alerta pro T.I.".
//
// - gruposSemDepartamento: as contas sem departamento AGRUPADAS por fornecedor/cliente, cada grupo com
//   uma SUGESTÃO tirada das próprias contas do Omie que já têm departamento:
//     1º o departamento mais usado com ESSE fornecedor/cliente;
//     2º sem histórico do fornecedor, o mais usado com a CATEGORIA mais comum do grupo.
//   A tela (Caixa › Sem departamento) mostra; quem grava no Omie é /api/ajustes/contas/corrigir-massa.
// - novasSemDepartamento: o que entrou SEM departamento desde uma data (alerta do T.I., tarefa
//   'contas-sem-departamento' do agendador). Diz quem lançou (omie_usuarios) e se foi direto no Omie.
// Só LÊ o espelho (contas_pagar/contas_receber). Não escreve nada.
import { supabase } from '@/lib/ajustes/supabase';
import type { Conta } from '@/lib/ajustes/conta';

export type TipoConta = 'pagar' | 'receber';
const tabela = (t: TipoConta) => (t === 'receber' ? 'contas_receber' : 'contas_pagar');
const colNome = (t: TipoConta) => (t === 'receber' ? 'nome_cliente' : 'nome_fornecedor');
const PAG = 1000;

export interface LancSemDep {
  codigoLancamento: number;
  valor: number;
  emissao: string | null;
  vencimento: string | null;
  status: string | null;
  categoria: string | null;
  numeroDoc: string | null;
  /** "013/048" */
  parcela: string | null;
  /** chave da NF-e (44 dígitos) quando a conta nasceu de uma nota/CT-e: abre o PDF */
  chaveNfe: string | null;
  /** origem no Omie: COMP = NF de compra, CTEP = CT-e, APIP = portal/integração, MANP/RPTP = digitada à mão */
  origem: string | null;
  observacao: string | null;
}
export interface SugestaoDep {
  codigo: string;
  descricao: string;
  /** de onde veio: o mesmo fornecedor/cliente, ou a mesma categoria */
  origem: 'fornecedor' | 'categoria';
  /** em quantas contas (com departamento) esse foi o escolhido, e de quantas olhadas */
  vezes: number;
  base: number;
}
export interface GrupoSemDep {
  chave: string;
  codigoContraparte: number | null;
  nome: string;
  n: number;
  total: number;
  abertos: number;
  quitados: number;
  categoriaPrincipal: string | null;
  /** quantas contas do grupo têm nota (chave NF-e) */
  comNota: number;
  lancamentos: LancSemDep[];
  sugestao: SugestaoDep | null;
}

/** lê tudo paginado (o Supabase corta em 1000 linhas por pedido) */
async function lerTudo(montar: (from: number, to: number) => any): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += PAG) {
    const { data, error } = await montar(from, from + PAG - 1);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < PAG) break;
  }
  return out;
}

/** valor mais frequente de uma lista de chaves */
function maisUsado(contagem: Map<string, { n: number; desc: string }>, base: number) {
  let melhor: { codigo: string; descricao: string; vezes: number; base: number } | null = null;
  for (const [codigo, v] of contagem) if (!melhor || v.n > melhor.vezes) melhor = { codigo, descricao: v.desc, vezes: v.n, base };
  return melhor;
}

const QUITADO = new Set(['PAGO', 'RECEBIDO', 'LIQUIDADO']);

export async function gruposSemDepartamento(tipo: TipoConta, conta: Conta, desde: string | null): Promise<{ grupos: GrupoSemDep[]; total: number; valor: number }> {
  const nome = colNome(tipo);
  const linhas = await lerTudo((a, b) => {
    let q = supabase.from(tabela(tipo))
      .select(`codigo_lancamento, valor_documento, data_emissao, data_vencimento, status_titulo, codigo_categoria, descricao_categoria, codigo_cliente_fornecedor, ${nome}, numero_documento, numero_documento_fiscal, numero_parcela, observacao, chave_nfe:raw->>chave_nfe, origem:raw->>id_origem`)
      .eq('conta_omie', conta).is('codigo_departamento', null).neq('status_titulo', 'CANCELADO')
      .order('id', { ascending: true }).range(a, b);
    if (desde) q = q.gte('data_emissao', desde);
    return q;
  });

  // agrupa por fornecedor/cliente (código do Omie; sem código, pelo nome)
  const mapa = new Map<string, GrupoSemDep & { _cats: Map<string, { n: number; desc: string }> }>();
  for (const r of linhas) {
    const cod = r.codigo_cliente_fornecedor != null ? Number(r.codigo_cliente_fornecedor) : null;
    const chave = cod != null ? `c${cod}` : `n${String(r[nome] || '').trim().toUpperCase()}`;
    let g = mapa.get(chave);
    if (!g) {
      g = { chave, codigoContraparte: cod, nome: String(r[nome] || '(sem nome)'), n: 0, total: 0, abertos: 0, quitados: 0, categoriaPrincipal: null, comNota: 0, lancamentos: [], sugestao: null, _cats: new Map() };
      mapa.set(chave, g);
    }
    const v = Number(r.valor_documento) || 0;
    g.n++; g.total += v;
    if (QUITADO.has(String(r.status_titulo || '').toUpperCase())) g.quitados++; else g.abertos++;
    if (r.codigo_categoria) {
      const c = g._cats.get(String(r.codigo_categoria)) || { n: 0, desc: r.descricao_categoria || String(r.codigo_categoria) };
      c.n++; g._cats.set(String(r.codigo_categoria), c);
    }
    const chaveLimpa = String(r.chave_nfe || '').replace(/\D/g, '');
    const chaveNfe = chaveLimpa.length === 44 ? chaveLimpa : null;
    if (chaveNfe) g.comNota++;
    g.lancamentos.push({
      codigoLancamento: Number(r.codigo_lancamento), valor: v, emissao: r.data_emissao || null, vencimento: r.data_vencimento || null,
      status: r.status_titulo || null, categoria: r.descricao_categoria || null, numeroDoc: r.numero_documento || r.numero_documento_fiscal || null,
      parcela: r.numero_parcela || null, chaveNfe, origem: r.origem || null, observacao: r.observacao || null,
    });
  }
  const grupos = [...mapa.values()];

  // histórico COM departamento dos mesmos fornecedores/clientes e das mesmas categorias (2 anos)
  const doisAnos = new Date(Date.now() - 730 * 86400000).toISOString().slice(0, 10);
  const codsForn = [...new Set(grupos.map((g) => g.codigoContraparte).filter((c): c is number => c != null))];
  const codsCat = [...new Set(grupos.flatMap((g) => [...g._cats.keys()]))];
  const porForn = new Map<number, Map<string, { n: number; desc: string }>>();
  const porCat = new Map<string, Map<string, { n: number; desc: string }>>();
  const somar = (m: Map<any, Map<string, { n: number; desc: string }>>, k: any, r: any) => {
    const dep = String(r.codigo_departamento);
    const mm = m.get(k) || new Map(); const c = mm.get(dep) || { n: 0, desc: r.descricao_departamento || dep };
    c.n++; mm.set(dep, c); m.set(k, mm);
  };
  for (let i = 0; i < codsForn.length; i += 150) {
    const hist = await lerTudo((a, b) => supabase.from(tabela(tipo))
      .select('codigo_cliente_fornecedor, codigo_departamento, descricao_departamento')
      .eq('conta_omie', conta).not('codigo_departamento', 'is', null).gte('data_emissao', doisAnos)
      .in('codigo_cliente_fornecedor', codsForn.slice(i, i + 150)).order('id', { ascending: true }).range(a, b));
    for (const r of hist) somar(porForn, Number(r.codigo_cliente_fornecedor), r);
  }
  for (let i = 0; i < codsCat.length; i += 150) {
    const hist = await lerTudo((a, b) => supabase.from(tabela(tipo))
      .select('codigo_categoria, codigo_departamento, descricao_departamento')
      .eq('conta_omie', conta).not('codigo_departamento', 'is', null).gte('data_emissao', doisAnos)
      .in('codigo_categoria', codsCat.slice(i, i + 150)).order('id', { ascending: true }).range(a, b));
    for (const r of hist) somar(porCat, String(r.codigo_categoria), r);
  }

  let valor = 0;
  const saida: GrupoSemDep[] = grupos.map((g) => {
    valor += g.total;
    const catTop = maisUsado(g._cats, g.n);
    g.categoriaPrincipal = catTop ? catTop.descricao : null;
    const hf = g.codigoContraparte != null ? porForn.get(g.codigoContraparte) : undefined;
    if (hf && hf.size) {
      const base = [...hf.values()].reduce((s, x) => s + x.n, 0);
      const m = maisUsado(hf, base)!;
      g.sugestao = { codigo: m.codigo, descricao: m.descricao, origem: 'fornecedor', vezes: m.vezes, base };
    } else if (catTop && porCat.get(catTop.codigo)?.size) {
      const hc = porCat.get(catTop.codigo)!;
      const base = [...hc.values()].reduce((s, x) => s + x.n, 0);
      const m = maisUsado(hc, base)!;
      g.sugestao = { codigo: m.codigo, descricao: m.descricao, origem: 'categoria', vezes: m.vezes, base };
    }
    // a tela reagrupa por contrato (sem-departamento-regras.ts); aqui só deixa por vencimento
    g.lancamentos.sort((a, b) => String(a.vencimento || '').localeCompare(String(b.vencimento || '')));
    const { _cats, ...limpo } = g; void _cats;
    return limpo;
  }).sort((a, b) => b.n - a.n || b.total - a.total);

  return { grupos: saida, total: linhas.length, valor };
}

export interface NovaSemDep {
  tipo: TipoConta;
  conta: string;
  codigoLancamento: number;
  contraparte: string;
  valor: number;
  incluidoEm: string | null;
  incluidoPor: string;
  /** true = digitada direto no Omie (cImpAPI 'N'); false = veio por integração (portal/API) */
  diretoNoOmie: boolean;
}

export const LINK_SEM_DEPARTAMENTO = '/financeiro/caixa/sem-departamento';

/** Texto do sino do T.I. (puro: testado em __tests__/sem-departamento.test.ts). null = nada a avisar. */
export function montarAlerta(lista: NovaSemDep[], janela: string): { titulo: string; descricao: string } | null {
  if (!lista.length) return null;
  const porPessoa = new Map<string, { n: number; nomes: Map<string, number> }>();
  for (const o of lista) {
    const quem = o.incluidoPor || 'usuário não identificado';
    const p = porPessoa.get(quem) || { n: 0, nomes: new Map() };
    p.n++; p.nomes.set(o.contraparte, (p.nomes.get(o.contraparte) || 0) + 1);
    porPessoa.set(quem, p);
  }
  const linhas = [...porPessoa.entries()].sort((a, b) => b[1].n - a[1].n).map(([quem, p]) => {
    const top = [...p.nomes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, q]) => (q > 1 ? `${n} (${q})` : n));
    return `${quem}: ${p.n} (${top.join(', ')}${p.nomes.size > 3 ? '…' : ''})`;
  });
  const direto = lista.filter((o) => o.diretoNoOmie).length;
  const empresas = [...new Set(lista.map((o) => o.conta))].join(' e ');
  return {
    titulo: `${lista.length} conta(s) lançada(s) sem departamento ${janela} (${empresas})`,
    descricao: `${direto === lista.length ? 'Todas digitadas direto no Omie' : `${direto} digitada(s) direto no Omie`}. Por quem: ${linhas.join(' · ')}. Corrija em Caixa › Sem departamento.`,
  };
}

/** Contas incluídas no Omie desde `desdeISO` (data_inclusao) que continuam sem departamento. */
export async function novasSemDepartamento(desdeISO: string): Promise<NovaSemDep[]> {
  const out: NovaSemDep[] = [];
  for (const tipo of ['pagar', 'receber'] as TipoConta[]) {
    const rows = await lerTudo((a, b) => supabase.from(tabela(tipo))
      .select(`conta_omie, codigo_lancamento, valor_documento, ${colNome(tipo)}, data_inclusao, incluido_por, api:raw->info->>cImpAPI`)
      .is('codigo_departamento', null).neq('status_titulo', 'CANCELADO').gte('data_inclusao', desdeISO)
      .order('id', { ascending: true }).range(a, b));
    for (const r of rows) out.push({
      tipo, conta: r.conta_omie, codigoLancamento: Number(r.codigo_lancamento), contraparte: String(r[colNome(tipo)] || '(sem nome)'),
      valor: Number(r.valor_documento) || 0, incluidoEm: r.data_inclusao || null, incluidoPor: r.incluido_por ? String(r.incluido_por) : '',
      diretoNoOmie: String(r.api || 'N').toUpperCase() !== 'S',
    });
  }
  // código do usuário Omie → nome (omie_usuarios, a mesma tabela que o Monitor usa)
  const cods = [...new Set(out.map((o) => o.incluidoPor).filter(Boolean))];
  if (cods.length) {
    const { data } = await supabase.from('omie_usuarios').select('codigo, nome').in('codigo', cods);
    const nomes = new Map(((data || []) as any[]).map((u) => [String(u.codigo), String(u.nome || u.codigo)]));
    for (const o of out) if (o.incluidoPor) o.incluidoPor = nomes.get(o.incluidoPor) || o.incluidoPor;
  }
  return out;
}
