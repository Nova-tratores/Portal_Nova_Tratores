'use client'

import { useActionState } from 'react'
import { pedirRecuperacao, type EstadoEsqueci } from './actions'

export function FormEsqueci() {
  const [estado, enviar, enviando] = useActionState<EstadoEsqueci, FormData>(pedirRecuperacao, {})

  if (estado.enviado) {
    return (
      <div className="aviso-ok" role="status">
        <p>
          <strong>Pronto.</strong> Se esse e-mail estiver cadastrado, chega em alguns minutos um link para criar uma nova senha.
        </p>
        <p>Não chegou? Olhe a caixa de spam.</p>
      </div>
    )
  }

  return (
    <form action={enviar} className="form">
      <label>
        Seu e-mail
        <input name="email" type="email" autoComplete="username" inputMode="email" required />
      </label>
      {estado.erro && (
        <p className="erro" role="alert">
          {estado.erro}
        </p>
      )}
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? 'Enviando…' : 'Enviar link'}
      </button>
    </form>
  )
}
