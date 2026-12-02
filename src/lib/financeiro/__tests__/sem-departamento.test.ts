// Alerta do T.I. para contas lançadas sem departamento (02/12/2026): só a montagem do texto (pura).
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/ajustes/supabase', () => ({ supabase: {} }))
import { montarAlerta, type NovaSemDep } from '@/lib/financeiro/sem-departamento'

const conta = (o: Partial<NovaSemDep>): NovaSemDep => ({
  tipo: 'pagar', conta: 'NOVA', codigoLancamento: 1, contraparte: 'BANCO INTER', valor: 10,
  incluidoEm: '2026-12-01 10:00:00', incluidoPor: 'Ana', diretoNoOmie: true, ...o,
})

describe('montarAlerta (sem departamento)', () => {
  it('nada novo, nada de aviso', () => {
    expect(montarAlerta([], 'nas últimas 24 h')).toBeNull()
  })

  it('agrupa por quem lançou, mais lançamentos primeiro, e diz se foi direto no Omie', () => {
    const a = montarAlerta([
      conta({ incluidoPor: 'Ana', contraparte: 'BANCO INTER' }),
      conta({ incluidoPor: 'Ana', contraparte: 'BANCO INTER' }),
      conta({ incluidoPor: 'Bia', contraparte: 'PNEUMAC', conta: 'CASTRO', diretoNoOmie: false }),
      conta({ incluidoPor: 'Ana', contraparte: 'BRADESCO' }),
    ], 'nas últimas 24 h')!
    expect(a.titulo).toBe('4 conta(s) lançada(s) sem departamento nas últimas 24 h (NOVA e CASTRO)')
    expect(a.descricao).toContain('3 digitada(s) direto no Omie')
    expect(a.descricao).toContain('Ana: 3 (BANCO INTER (2), BRADESCO) · Bia: 1 (PNEUMAC)')
  })

  it('quem não foi identificado aparece assim, sem quebrar', () => {
    const a = montarAlerta([conta({ incluidoPor: '' })], 'hoje')!
    expect(a.descricao).toContain('Todas digitadas direto no Omie')
    expect(a.descricao).toContain('usuário não identificado: 1')
  })
})
