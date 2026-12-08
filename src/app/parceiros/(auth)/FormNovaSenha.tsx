'use client'

import { useActionState } from 'react'

export type EstadoSenha = { erro?: string }

type Props = {
  acao: (prev: EstadoSenha, form: FormData) => Promise<EstadoSenha>
  token: string
  pedirTermos: boolean
  botao: string
}

export function FormNovaSenha({ acao, token, pedirTermos, botao }: Props) {
  const [estado, enviar, enviando] = useActionState<EstadoSenha, FormData>(acao, {})
  return (
    <form action={enviar} className="form">
      <input type="hidden" name="t" value={token} />
      <label>
        Nova senha
        <input name="senha" type="password" autoComplete="new-password" minLength={10} required />
      </label>
      <label>
        Repita a senha
        <input name="confirmar" type="password" autoComplete="new-password" minLength={10} required />
      </label>
      <p className="dica">Pelo menos 10 caracteres. Uma frase curta é mais fácil de lembrar e mais segura.</p>
      {pedirTermos && (
        <label className="check">
          <input name="termos" type="checkbox" required />
          <span>
            Li e aceito os{' '}
            <a href="/parceiros/termos" target="_blank" rel="noopener">
              termos de uso
            </a>
          </span>
        </label>
      )}
      {estado.erro && (
        <p className="erro" role="alert">
          {estado.erro}
        </p>
      )}
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? 'Salvando…' : botao}
      </button>
    </form>
  )
}
