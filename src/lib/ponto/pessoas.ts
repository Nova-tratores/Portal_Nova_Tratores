// ============================================================================
// Ponto: funcionário do RH → linha do espelho `ponto_pessoa` (regra PURA, testável).
// Decisões: docs/ponto/DECISOES.md (D1 espelho, D4 empresa do ponto × do contrato).
// ============================================================================
import { normalizarSetor, SETORES_PADRAO } from '@/lib/setores/setores'

/** Primeiro dia do ponto no portal (José, 08/12/2026). Nada antes disso é calculado. */
export const INICIO_PONTO = '2026-12-01'

export type EmpresaPonto = 'NOVA' | 'CASTRO'
export type EmpresaContrato = EmpresaPonto | 'LEONARDO'

export interface FuncionarioParaPonto {
  id: string
  nome: string
  cpf: string | null
  empresa: string | null
  departamento: string | null
  portal_user_id: string | null
  status: string | null
  data_admissao: string | null
  data_demissao: string | null
}

export interface PessoaPonto {
  id: string
  nome: string
  cpf: string | null
  empresa_contrato: EmpresaContrato
  empresa_ponto: EmpresaPonto
  setor: string | null
  portal_user_id: string | null
  status: string
  admissao: string | null
  demissao: string | null
}

/** "123.456.789-09" → "12345678909"; vazio ou tamanho errado → null. */
export function soDigitosCpf(cpf: string | null | undefined): string | null {
  const d = (cpf || '').replace(/\D/g, '')
  return d.length === 11 ? d : null
}

/** LEONARDO é só a empresa do contrato: bate o ponto na CASTRO (José, 08/12). */
export function empresaDoPonto(contrato: EmpresaContrato): EmpresaPonto {
  return contrato === 'NOVA' ? 'NOVA' : 'CASTRO'
}

/** Converte; empresa fora de NOVA/CASTRO/LEONARDO → null (não entra no ponto). */
export function paraPessoaPonto(f: FuncionarioParaPonto): PessoaPonto | null {
  const emp = (f.empresa || '').trim().toUpperCase()
  if (emp !== 'NOVA' && emp !== 'CASTRO' && emp !== 'LEONARDO') return null
  const contrato = emp as EmpresaContrato
  return {
    id: f.id,
    nome: (f.nome || '').trim(),
    cpf: soDigitosCpf(f.cpf),
    empresa_contrato: contrato,
    empresa_ponto: empresaDoPonto(contrato),
    setor: normalizarSetor(f.departamento, SETORES_PADRAO),
    portal_user_id: f.portal_user_id || null,
    status: (f.status || 'ativo').trim().toLowerCase(),
    admissao: f.data_admissao || null,
    demissao: f.data_demissao || null,
  }
}

/** Status do RH que querem dizer "não trabalha mais aqui" (José, 08/12: tem demitido sem data de saída). */
const FORA = new Set(['demitido', 'demitida', 'inativo', 'inativa', 'desligado', 'desligada'])
export const saiuDaEmpresa = (p: Pick<PessoaPonto, 'status' | 'demissao'>) => FORA.has(p.status) || !!p.demissao

function diaSeguinte(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/**
 * A partir de que dia a pessoa NÃO tem mais jornada no ponto. null = continua trabalhando.
 * Com data de saída: o dia seguinte a ela. Demitido/inativo sem data: desde o início do ponto.
 */
export function foraDesde(p: Pick<PessoaPonto, 'status' | 'demissao'>): string | null {
  if (p.demissao) return diaSeguinte(p.demissao) > INICIO_PONTO ? diaSeguinte(p.demissao) : INICIO_PONTO
  return FORA.has(p.status) ? INICIO_PONTO : null
}

/** Desde quando a jornada padrão vale: o maior entre o início do ponto e a admissão. Já saiu → null. */
export function inicioJornada(p: Pick<PessoaPonto, 'admissao' | 'demissao'> & Partial<Pick<PessoaPonto, 'status'>>): string | null {
  const ini = p.admissao && p.admissao > INICIO_PONTO ? p.admissao : INICIO_PONTO
  const fora = foraDesde({ status: p.status ?? 'ativo', demissao: p.demissao })
  if (fora && fora <= ini) return null
  return ini
}

const PALAVRAS_VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])
const palavras = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter((w) => w && !PALAVRAS_VAZIAS.has(w))

/**
 * Login do portal pelo nome, quando o RH não preencheu: todas as palavras do nome do portal
 * ("Danilo Correa") aparecem no nome do RH ("DANILO CORREA DE MEDEIROS"), com pelo menos 2 palavras
 * e UM só candidato. Na dúvida, não liga.
 */
export function loginPeloNome(nomeRH: string, usuarios: { id: string; nome: string | null }[]): string | null {
  const rh = new Set(palavras(nomeRH))
  const achados = usuarios.filter((u) => {
    const p = palavras(u.nome || '')
    return p.length >= 2 && p.every((w) => rh.has(w))
  })
  return achados.length === 1 ? achados[0].id : null
}
