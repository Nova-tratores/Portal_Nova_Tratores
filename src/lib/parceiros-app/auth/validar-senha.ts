import { SENHA_MIN } from './senha'

/** Devolve a mensagem de erro, ou null se a senha serve. */
export function problemaNaSenha(senha: unknown, confirmar: unknown, email?: string): string | null {
  if (typeof senha !== 'string' || typeof confirmar !== 'string') return 'Preencha a senha.'
  if (senha.length < SENHA_MIN) return `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`
  if (senha.length > 200) return 'Senha longa demais.'
  if (senha !== confirmar) return 'As duas senhas não são iguais.'
  if (email && senha.toLowerCase().includes(email.split('@')[0].toLowerCase())) return 'A senha não pode conter o seu e-mail.'
  if (/^(.)\1+$/.test(senha) || /^(0123456789|1234567890|senhasenha)/i.test(senha)) return 'Essa senha é fácil demais de adivinhar.'
  return null
}
