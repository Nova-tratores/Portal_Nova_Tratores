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

/** Desde quando a jornada padrão vale: o maior entre o início do ponto e a admissão. Saiu antes do início → null. */
export function inicioJornada(p: Pick<PessoaPonto, 'admissao' | 'demissao'>): string | null {
  const ini = p.admissao && p.admissao > INICIO_PONTO ? p.admissao : INICIO_PONTO
  if (p.demissao && p.demissao < ini) return null
  return ini
}
