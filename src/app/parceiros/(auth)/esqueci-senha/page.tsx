import { connection } from 'next/server'
import { FormEsqueci } from './FormEsqueci'

export default async function PaginaEsqueci() {
  await connection() // gera a cada pedido (a CSP com nonce não funciona em página estática)
  return (
    <main className="entrar">
      <div className="cartao">
        <p className="marca">NOVA TRATORES</p>
        <h1>Esqueci a senha</h1>
        <p className="sub">Digite o e-mail que você usa para entrar. Vamos mandar um link para criar uma nova senha.</p>
        <FormEsqueci />
        <a className="link" href="/parceiros/entrar">
          Voltar para entrar
        </a>
      </div>
    </main>
  )
}
