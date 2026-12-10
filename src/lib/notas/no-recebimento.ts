// "Onde está esta nota?" (10/12/2026) — ponte entre /financeiro/notas e /estoque/recebimentos.
// A nota de fornecedor passa por fases e cada tela mostra uma: Recebimentos = até a entrada
// (espelho recebimentos_nfe, status Faturada); Notas = depois da entrada (notas_entrada vem do
// ListarNF da Omie, que só devolve entrada CONCLUÍDA). Quando a busca de uma tela não acha,
// ela pergunta à outra. Regras PURAS (sem banco), usadas pelas rotas e pelas telas.

/** O que o usuário digitou serve para procurar nota? Só número (3+ dígitos) ou a chave de 44. */
export function termoDeNota(q: string | null | undefined): { tipo: 'chave' | 'numero'; valor: string } | null {
  const s = String(q || '').trim();
  if (!s || /[a-zA-ZÀ-ÿ]/.test(s)) return null; // texto = fornecedor/cliente: não é nº de nota
  const dig = s.replace(/\D/g, '');
  if (dig.length === 44) return { tipo: 'chave', valor: dig };
  if (dig.length < 3 || dig.length > 15) return null;
  return { tipo: 'numero', valor: dig.replace(/^0+(?=\d)/, '') };
}

/** O nº gravado (com zeros, às vezes com pontos) é o mesmo do termo? */
export function mesmoNumero(numeroGravado: string | null | undefined, termoSemZeros: string): boolean {
  const n = String(numeroGravado || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return !!n && n === termoSemZeros;
}

export type SituacaoNoRecebimento =
  | 'pendente'        // chegou e ainda não deu entrada (Faturada)
  | 'cancelada'       // cancelada no Recebimento da Omie
  | 'recebida_aqui'   // já deu entrada e JÁ está em Notas (os filtros/aba/empresa escondem)
  | 'recebida_atraso'; // já deu entrada mas ainda não chegou em Notas (atualiza à noite)

export interface LinhaRecebimento {
  id_receb: number | string;
  conta_omie?: string | null;
  chave_nfe?: string | null;
  numero_nfe?: string | null;
  serie_nfe?: string | null;
  fornecedor?: string | null;
  fornecedor_razao?: string | null;
  emissao_nfe?: string | null;
  status?: string | null;
  total_nfe?: number | string | null;
  recebido_em?: string | null;
}

export interface NotaNoRecebimento {
  idReceb: string;
  conta: string;          // 'NOVA' | 'CASTRO'
  numero: string;         // sem zeros à esquerda
  serie: string;
  fornecedor: string;
  valor: number;
  emissao: string;        // DD/MM/AAAA
  dias: number | null;    // dias desde a emissão (só pendente)
  recebidoEm: string;     // DD/MM/AAAA (recebidas)
  situacao: SituacaoNoRecebimento;
  /** Notas: em qual empresa a nota está guardada (quando é recebida_aqui). */
  contaEmNotas: string | null;
}

function dataBR(v: string | null | undefined): string {
  const s = String(v || '').trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : s;
}

function diasEntre(emissao: string | null | undefined, hoje: Date): number | null {
  const m = String(emissao || '').match(/^(\d{4})-(\d{2})-(\d{2})/) || String(emissao || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return null;
  const [a, b, c] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const t = Date.UTC(Number(a), Number(b) - 1, Number(c));
  const h = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.max(0, Math.round((h - t) / 86400000));
}

/**
 * Linhas do espelho recebimentos_nfe → avisos para a tela de Notas.
 * `chavesEmNotas` = chave → conta (MAIÚSCULA) das que já estão em notas_fiscais_docs.
 * Pendentes primeiro (o caso que mais confunde), depois recebidas, canceladas no fim.
 */
export function avisosDoRecebimento(linhas: LinhaRecebimento[], chavesEmNotas: Map<string, string>, hoje = new Date()): NotaNoRecebimento[] {
  const ordem: Record<SituacaoNoRecebimento, number> = { pendente: 0, recebida_atraso: 1, recebida_aqui: 2, cancelada: 3 };
  return linhas
    .map((l): NotaNoRecebimento => {
      const st = String(l.status || '');
      const chave = String(l.chave_nfe || '');
      const emNotas = chave ? chavesEmNotas.get(chave) || null : null;
      const situacao: SituacaoNoRecebimento = /cancel/i.test(st) ? 'cancelada'
        : /receb/i.test(st) ? (emNotas ? 'recebida_aqui' : 'recebida_atraso')
        : 'pendente';
      return {
        idReceb: String(l.id_receb),
        conta: String(l.conta_omie || '').toUpperCase(),
        numero: String(l.numero_nfe || '').replace(/^0+(?=\d)/, ''),
        serie: String(l.serie_nfe || ''),
        fornecedor: String(l.fornecedor || l.fornecedor_razao || '').trim() || '(fornecedor não informado)',
        valor: parseFloat(String(l.total_nfe ?? 0)) || 0,
        emissao: dataBR(l.emissao_nfe),
        dias: situacao === 'pendente' ? diasEntre(l.emissao_nfe, hoje) : null,
        recebidoEm: dataBR(l.recebido_em),
        situacao,
        contaEmNotas: emNotas,
      };
    })
    .sort((a, b) => ordem[a.situacao] - ordem[b.situacao]);
}

/** Endereço de Recebimentos que já abre a nota (pendente) ou procura por ela (as outras). */
export function linkRecebimentos(n: Pick<NotaNoRecebimento, 'conta' | 'idReceb' | 'numero' | 'situacao'>): string {
  const p = new URLSearchParams({ conta: n.conta, q: n.numero });
  if (n.situacao === 'pendente') p.set('nota', n.idReceb);
  else if (n.situacao !== 'cancelada') p.set('aba', 'concluidos');
  return `/estoque/recebimentos?${p.toString()}`;
}

/** Endereço de Notas já procurando a nota, na empresa certa. */
export function linkNotas(conta: string, numero: string): string {
  const p = new URLSearchParams({ q: numero, campo: 'nota', tipo: 'entrada', empresa: String(conta).toLowerCase() });
  return `/financeiro/notas?${p.toString()}`;
}
