import { describe, expect, it } from 'vitest'
import { problemaNaSenha } from '@/lib/parceiros-app/auth/validar-senha'

describe('regras da senha nova', () => {
  it('aceita senha boa', () => {
    expect(problemaNaSenha('trator azul na roça', 'trator azul na roça', 'joao@oficina.com')).toBeNull()
  })
  it('recusa curta, diferente, com o e-mail e óbvia', () => {
    expect(problemaNaSenha('curta', 'curta')).toMatch(/10 caracteres/)
    expect(problemaNaSenha('trator-azul-1', 'trator-azul-2')).toMatch(/não são iguais/)
    expect(problemaNaSenha('joao12345678', 'joao12345678', 'joao@oficina.com')).toMatch(/e-mail/)
    expect(problemaNaSenha('aaaaaaaaaaaa', 'aaaaaaaaaaaa')).toMatch(/fácil/)
    expect(problemaNaSenha('1234567890', '1234567890')).toMatch(/fácil/)
  })
})
