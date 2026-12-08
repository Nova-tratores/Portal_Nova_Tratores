'use client'

import { useActionState } from 'react'
import { entrar, type EstadoEntrar } from './actions'

export function FormEntrar() {
  const [estado, acao, enviando] = useActionState<EstadoEntrar, FormData>(entrar, {})

  return (
    <form action={acao} className="form">
      <label>
        E-mail
        <input name="email" type="email" autoComplete="username" inputMode="email" required />
      </label>
      <label>
        Senha
        <input name="senha" type="password" autoComplete="current-password" required />
      </label>
      {estado.erro && (
        <p className="erro" role="alert">
          {estado.erro}
        </p>
      )}
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>
      <a className="link" href="/parceiros/esqueci-senha">
        Esqueci a senha
      </a>
    </form>
  )
}
