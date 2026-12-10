/* eslint-disable @typescript-eslint/no-explicit-any */
// Leitura do banco para a coluna "Categoria" (regras em categoria-omie.ts).
// Tudo só leitura e por lote; qualquer erro devolve sem categoria (a tela mostra "—").
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { emLotes } from '@/lib/db/paginar';
import { omieRequest } from '@/lib/estoque/omie';
import type { Conta } from '@/lib/estoque/conta';
import { chaveNome, completarCategoria, numeroNaConta, rotuloCategoriaOmie, type CategoriaOmie } from './categoria-omie';

let cachePlano: { em: number; nomePorCodigo: Map<string, string>; codigoPorNome: Map<string, string> } | null = null;

// A tabela `categoria` foi importada uma vez por script; sem isto, nome trocado na Omie
// nunca chegava ao portal. Relê o plano de contas da NOVA (1 chamada) a cada 6 h, em
// segundo plano — a tela não espera a Omie. Só acrescenta/atualiza, nunca apaga.
const REFRESCO_PLANO_MS = 6 * 3600_000;
let planoRelidoEm = 0;
let relendoPlano = false;

export async function atualizarPlanoDaOmie(): Promise<{ gravadas: number } | { erro: string }> {
  try {
    const linhas: Array<{ codigo: string; descricao: string; totalizadora: boolean; inativa: boolean }> = [];
    for (let pag = 1; pag <= 10; pag++) {
      const r: any = await omieRequest('/geral/categorias/', 'ListarCategorias', { pagina: pag, registros_por_pagina: 500 }, { conta: 'NOVA' as Conta });
      if (r?.faultstring) return { erro: String(r.faultstring) };
      for (const c of (r?.categoria_cadastro || []) as any[]) {
        if (!c.codigo) continue;
        linhas.push({
          codigo: String(c.codigo),
          descricao: String(c.descricao || c.descricao_padrao || ''),
          totalizadora: c.totalizadora === true || c.totalizadora === 'S',
          inativa: c.conta_inativa === true || c.conta_inativa === 'S',
        });
      }
      if (pag >= Number(r?.total_de_paginas || 1)) break;
    }
    if (!linhas.length) return { erro: 'a Omie não devolveu categorias' };
    const { error } = await supabaseAdmin.from('categoria').upsert(linhas, { onConflict: 'codigo' });
    if (error) return { erro: error.message };
    cachePlano = null; // próxima leitura já pega os nomes novos
    return { gravadas: linhas.length };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

function relerPlanoSeVelho() {
  if (relendoPlano || Date.now() - planoRelidoEm < REFRESCO_PLANO_MS) return;
  if (process.env.NODE_ENV !== 'production' && process.env.CATEGORIAS_OMIE !== 'on') return;
  if (process.env.CATEGORIAS_OMIE === 'off') return;
  relendoPlano = true;
  planoRelidoEm = Date.now();
  atualizarPlanoDaOmie()
    .then((r) => { if ('erro' in r) console.warn('[notas] plano de contas Omie:', r.erro); })
    .finally(() => { relendoPlano = false; });
}

/** Plano de contas da Omie (tabela `categoria`), 1 h no processo. */
export async function planoDeContas(): Promise<{ nomePorCodigo: Map<string, string>; codigoPorNome: Map<string, string> }> {
  relerPlanoSeVelho();
  if (cachePlano && Date.now() - cachePlano.em < 3600_000) return cachePlano;
  const nomePorCodigo = new Map<string, string>();
  const codigoPorNome = new Map<string, string>();
  try {
    const { data } = await supabaseAdmin.from('categoria').select('codigo,descricao').limit(5000);
    const repetidos = new Set<string>();
    for (const c of (data || []) as any[]) {
      if (!c.codigo || !c.descricao) continue;
      nomePorCodigo.set(String(c.codigo), String(c.descricao));
      const k = chaveNome(String(c.descricao));
      if (codigoPorNome.has(k)) repetidos.add(k);
      else codigoPorNome.set(k, String(c.codigo));
    }
    // nome usado por 2+ códigos (ex.: "Compras de Peças para Revenda" = 2.01.01 e 2.01.97):
    // não dá para saber qual — a nota que só traz o nome fica só com o nome.
    for (const k of repetidos) codigoPorNome.delete(k);
    cachePlano = { em: Date.now(), nomePorCodigo, codigoPorNome };
  } catch { /* sem plano: mostra só o que a nota trouxer */ }
  return { nomePorCodigo, codigoPorNome };
}

/** Rótulo da categoria a partir do código (Recebimentos). */
export async function rotulosPorCodigo(codigos: Array<string | null | undefined>): Promise<Map<string, string>> {
  const { nomePorCodigo, codigoPorNome } = await planoDeContas();
  const out = new Map<string, string>();
  for (const cod of new Set(codigos.filter(Boolean) as string[])) {
    out.set(cod, rotuloCategoriaOmie(completarCategoria({ codigo: cod, nome: null }, nomePorCodigo, codigoPorNome)));
  }
  return out;
}

interface DocMin { id: number; conta_omie: string; tipo: string; numero: string | null }

/**
 * Categoria de cada nota da página de /financeiro/notas (id → rótulo).
 * Saída → conta a receber; entrada → notas_entrada e conta a pagar; CT-e → recebimento.
 */
export async function categoriasDasNotas(docs: DocMin[]): Promise<Map<number, string>> {
  const res = new Map<number, string>();
  if (!docs.length) return res;
  try {
    const plano = await planoDeContas();
    const achadas = new Map<number, CategoriaOmie>();

    // origem de cada nota (a lista não traz origem_tabela/origem_id)
    const { data: origens } = await emLotes(docs.map((d) => d.id), (ids) =>
      supabaseAdmin.from('notas_fiscais_docs').select('id,origem_tabela,origem_id').in('id', ids));
    const origem = new Map<number, { tab: string; id: string }>();
    for (const o of (origens || []) as any[]) origem.set(Number(o.id), { tab: String(o.origem_tabela || ''), id: String(o.origem_id || '') });

    // 1) CT-e (e qualquer nota vinda do Recebimento): código gravado no próprio recebimento
    const deReceb = docs.filter((d) => origem.get(d.id)?.tab === 'recebimentos_nfe');
    if (deReceb.length) {
      const ids = [...new Set(deReceb.map((d) => Number(origem.get(d.id)!.id)).filter(Number.isFinite))];
      const { data } = await emLotes(ids, (p) =>
        supabaseAdmin.from('recebimentos_nfe').select('id_receb,conta_omie,cat:dados_raw->infoAdicionais->>cCategCompra').in('id_receb', p));
      const porId = new Map<string, string>();
      for (const r of (data || []) as any[]) if (r.cat) porId.set(`${String(r.conta_omie).toUpperCase()}|${r.id_receb}`, r.cat);
      for (const d of deReceb) {
        const cod = porId.get(`${d.conta_omie.toUpperCase()}|${origem.get(d.id)!.id}`);
        if (cod) achadas.set(d.id, { codigo: cod, nome: null });
      }
    }

    // 2) Entrada: notas_entrada.categoria (nome)
    const deEntrada = docs.filter((d) => origem.get(d.id)?.tab === 'notas_entrada');
    if (deEntrada.length) {
      const ids = [...new Set(deEntrada.map((d) => Number(origem.get(d.id)!.id)).filter(Number.isFinite))];
      const { data } = await emLotes(ids, (p) => supabaseAdmin.from('notas_entrada').select('id,categoria').in('id', p));
      const porId = new Map<string, string>();
      for (const r of (data || []) as any[]) if (r.categoria) porId.set(String(r.id), String(r.categoria));
      for (const d of deEntrada) {
        const nome = porId.get(origem.get(d.id)!.id);
        if (nome) achadas.set(d.id, { codigo: null, nome });
      }
    }

    // 3) Saída: conta a receber pelo nº da nota, na grafia de cada tipo (a NF-e grava
    //    "00003832", a NFS-e "124" — assim uma não pega a categoria da outra).
    //    Entrada NÃO vai à conta a pagar: o nº se repete entre fornecedores.
    const faltam = docs.filter((d) => !achadas.has(d.id) && d.numero && d.tipo !== 'entrada');
    for (const conta of new Set(faltam.map((d) => d.conta_omie))) {
      const daConta = faltam.filter((d) => d.conta_omie === conta);
      const grafia = (d: DocMin) => numeroNaConta(d.tipo, d.numero);
      const nums = [...new Set(daConta.map(grafia).filter(Boolean) as string[])];
      const { data } = await emLotes(nums, (p) =>
        supabaseAdmin.from('contas_receber').select('numero_documento_fiscal,codigo_categoria,descricao_categoria')
          .eq('conta_omie', conta).in('numero_documento_fiscal', p));
      const porNumero = new Map<string, CategoriaOmie>();
      for (const r of (data || []) as any[]) {
        const k = String(r.numero_documento_fiscal || '');
        if (k && !porNumero.has(k) && (r.codigo_categoria || r.descricao_categoria)) {
          porNumero.set(k, { codigo: r.codigo_categoria || null, nome: r.descricao_categoria || null });
        }
      }
      for (const d of daConta) {
        const c = porNumero.get(grafia(d) || '');
        if (c) achadas.set(d.id, c);
      }
    }

    for (const [id, c] of achadas) {
      const rot = rotuloCategoriaOmie(completarCategoria(c, plano.nomePorCodigo, plano.codigoPorNome));
      if (rot) res.set(id, rot);
    }
  } catch (e) {
    console.warn('[notas] categoria Omie:', (e as Error).message);
  }
  return res;
}
