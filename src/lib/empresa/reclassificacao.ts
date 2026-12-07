// Reclassificação gerencial (03/12/2026) — regras PURAS.
// O Omie não deixa mudar a categoria de contas em meses fechados pela contabilidade. A tabela
// contas_reclassificacao guarda a categoria certa; aqui ela é aplicada por cima dos lançamentos do
// ListarDRE (que não trazem o código da conta), ligando por data de emissão + valor + parcela + nota.
import type { MovDre } from './dre-gerencial'

export interface RegraReclass {
  data_emissao: string | null   // yyyy-mm-dd
  valor: number | string | null
  parcela: string | null
  numero_doc_fiscal: string | null
  categoria_original_nomes: string[]
  categoria_nova_nome: string
  dre_tipo: string | null
  dre_grupo: string | null
  dre_conta: string | null
  /** 07/12/2026: setor escolhido pelo José quando o Omie não aceita mudar o departamento (nome do departamento) */
  departamento_novo?: string | null
  /** 07/12/2026: divide o lançamento entre departamentos (folha, frota). pct soma 100 */
  distribuicao?: Array<{ departamento: string; pct: number }> | null
  /** 07/12/2026: troca só o setor; categoria e linha do DRE continuam as do Omie */
  manter_categoria?: boolean | null
}

type MovOmie = MovDre & { dataMovimento?: string; parcela?: string; numeroDocFiscal?: string; deptoForcado?: boolean }

const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const sem0 = (s: unknown) => String(s ?? '').trim().replace(/^0+/, '')
const centavos = (v: unknown) => Math.round(Math.abs(Number(v) || 0) * 100)
/** dd/mm/aaaa (ListarDRE) ou aaaa-mm-dd (tabela) → aaaa-mm-dd */
export const dataIso = (s: unknown) => { const t = String(s ?? '').trim(); const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : t.slice(0, 10) }
const chave = (data: unknown, valor: unknown, parcela: unknown, doc: unknown) => `${dataIso(data)}|${centavos(valor)}|${String(parcela ?? '').trim()}|${sem0(doc)}`

/**
 * Aplica as regras: troca categoria e linha do DRE; regra sem linha do DRE tira o lançamento do DRE.
 * Com departamento_novo / distribuicao, o lançamento passa a ter o setor escolhido (deptoForcado), dividido
 * em partes quando há distribuicao (a última parte leva a sobra dos centavos).
 */
export function aplicarReclassificacao<T extends MovOmie>(movs: T[], regras: RegraReclass[]): { movs: T[]; aplicadas: number } {
  if (!regras.length) return { movs, aplicadas: 0 }
  // regra sem parcela (espelho sem o dado) liga sem ela
  const mapa = new Map<string, RegraReclass[]>()
  const por = (k: string, r: RegraReclass) => { const l = mapa.get(k); if (l) l.push(r); else mapa.set(k, [r]) }
  for (const r of regras) por(String(r.parcela ?? '').trim() ? chave(r.data_emissao, r.valor, r.parcela, r.numero_doc_fiscal) : 'sp|' + chave(r.data_emissao, r.valor, '', r.numero_doc_fiscal), r)
  let aplicadas = 0
  const out: T[] = []
  for (const m of movs) {
    const cands = [...(mapa.get(chave(m.dataMovimento, m.valor, m.parcela, m.numeroDocFiscal)) || []), ...(mapa.get('sp|' + chave(m.dataMovimento, m.valor, '', m.numeroDocFiscal)) || [])]
    const cat = norm(m.categoria)
    const r = cands?.find((x) => x.categoria_original_nomes.some((n) => norm(n) === cat))
    if (!r) { out.push(m); continue }
    aplicadas++
    let base: T
    if (r.manter_categoria) base = { ...m }
    else {
      if (!r.dre_conta) continue // categoria nova fica fora do DRE (ex.: Retirada de Sócios)
      base = { ...m, categoria: r.categoria_nova_nome, dreTipo: r.dre_tipo || m.dreTipo, dreGrupo: r.dre_grupo || m.dreGrupo, dreConta: r.dre_conta }
    }
    const partes = (r.distribuicao || []).filter((p) => p && p.departamento && Number(p.pct) > 0)
    if (partes.length) {
      const total = Number(m.valor) || 0
      let usado = 0
      partes.forEach((p, i) => {
        const v = i === partes.length - 1 ? Math.round((total - usado) * 100) / 100 : Math.round(total * Number(p.pct)) / 100
        usado += v
        out.push({ ...base, valor: v, departamento: p.departamento, deptoForcado: true })
      })
    } else if (r.departamento_novo) out.push({ ...base, departamento: r.departamento_novo, deptoForcado: true })
    else out.push(base)
  }
  return { movs: out, aplicadas }
}
