import { describe, expect, it } from 'vitest'
import { conferirSenha, gerarHashSenha } from '@/lib/parceiros-app/auth/senha'
import { hashToken, novoToken } from '@/lib/parceiros-app/auth/token'

describe('senha', () => {
  it('confere a senha certa e recusa a errada', async () => {
    const h = await gerarHashSenha('trator-6075-azul')
    expect(h.startsWith('scrypt$')).toBe(true)
    expect(h).not.toContain('trator-6075-azul')
    expect(await conferirSenha('trator-6075-azul', h)).toBe(true)
    expect(await conferirSenha('trator-6075-azuL', h)).toBe(false)
  })

  it('duas vezes a mesma senha geram hashes diferentes (sal)', async () => {
    expect(await gerarHashSenha('mesma-senha-123')).not.toBe(await gerarHashSenha('mesma-senha-123'))
  })

  it('usuário sem senha (convite não aceito) nunca entra', async () => {
    expect(await conferirSenha('qualquer-coisa', null)).toBe(false)
  })

  it('recusa senha curta', async () => {
    await expect(gerarHashSenha('curta')).rejects.toThrow()
  })
})

describe('token de sessão', () => {
  it('é aleatório e o hash não revela o token', () => {
    const a = novoToken()
    expect(a).not.toBe(novoToken())
    expect(a.length).toBeGreaterThanOrEqual(40)
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(a)).not.toContain(a)
  })
})
